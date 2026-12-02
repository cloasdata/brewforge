from datetime import date, timedelta
from typing import Any, ClassVar

from litestar import Controller, HttpMethod, Request, Response, get, post, route
from litestar.exceptions import (
    ClientException,
    NotFoundException,
    PermissionDeniedException,
    TooManyRequestsException,
)
from litestar.status_codes import HTTP_200_OK, HTTP_201_CREATED
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.api.system import get_or_create_app_settings
from brewforge.models import Brew, BreweryProfile, TastingEntry, TastingSession
from brewforge.schemas import (
    ProfileAttributeSchema,
    PublicBeerProfileRead,
    PublicBeerRatingInput,
    PublicBeerVerifyInput,
    PublicLandingBreweryInfo,
    PublicLandingBrewItem,
    PublicLandingRead,
    PublicTastingSampleSlot,
    PublicTastingSessionRead,
    PublicTastingSubmitInput,
)
from brewforge.services.calculation_service import compute_calculations
from brewforge.services.og_preview import decode_raster_data_url, load_fallback_logo
from brewforge.services.profile_syntax import extract_profile_attributes, strip_profile_syntax
from brewforge.services.rating_guard import (
    build_challenge_prompt,
    extract_client_ip,
    is_valid_qr_key,
    rating_limiter,
    verify_bottle_challenge,
)


def _serving_temp_label(style: str, abv_pct: float) -> str:
    s = style.lower()
    if any(k in s for k in ("pils", "helles", "lager", "kölsch", "export")):
        return "6–8 °C"
    if any(k in s for k in ("stout", "porter", "bock", "barley", "imperial")) or abv_pct >= 7.0:
        return "10–13 °C"
    if any(k in s for k in ("weizen", "weißbier", "wit")):
        return "7–9 °C"
    return "8–10 °C"


class PublicController(Controller):
    """Public endpoints without login (QR beer profile & guest tasting ratings)."""

    path = "/api/public"
    tags: ClassVar[list[str]] = ["Public (QR Profile & Tasting)"]

    @get("/landing")
    async def get_public_landing(self, session: AsyncSession) -> PublicLandingRead:
        """Configurable public welcome page data shown before brewer sign-in."""
        app_settings = await get_or_create_app_settings(session)
        brewery_info: PublicLandingBreweryInfo | None = None
        if app_settings.landing_show_brewery:
            brewery = (
                await session.execute(
                    select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1)
                )
            ).scalar_one_or_none()
            if brewery is not None:
                brewery_info = PublicLandingBreweryInfo(
                    name=brewery.name,
                    tagline=brewery.tagline,
                    location=brewery.location,
                    website=brewery.website,
                    logo_data_url=brewery.logo_data_url,
                    founded_year=brewery.founded_year,
                    notes=brewery.notes,
                )

        ready_brews: list[PublicLandingBrewItem] = []
        upcoming_brews: list[PublicLandingBrewItem] = []
        historical_brews: list[PublicLandingBrewItem] = []
        if app_settings.landing_show_brews or app_settings.landing_show_historical_brews:
            brews = list(
                (
                    await session.execute(
                        select(Brew)
                        .where(Brew.is_public_profile.is_(True))
                        .order_by(Brew.brew_number.desc())
                    )
                )
                .scalars()
                .all()
            )
            for b in brews:
                is_ready = b.status == "abgefuellt"
                is_upcoming = b.status in ("geplant", "brautag", "gaerung", "reifung")
                is_historical = b.status == "verbraucht"
                if (is_ready or is_upcoming) and not app_settings.landing_show_brews:
                    continue
                if is_historical and not app_settings.landing_show_historical_brews:
                    continue
                if not (is_ready or is_upcoming or is_historical):
                    continue
                calc = compute_calculations(b)
                abv = calc.actual_abv_pct if calc.actual_abv_pct is not None else calc.expected_abv_pct
                item = PublicLandingBrewItem(
                    public_token=b.public_token,
                    brew_number=b.brew_number,
                    name=b.name,
                    style=b.style,
                    status=b.status,
                    abv_pct=abv,
                    total_ibu=calc.total_ibu,
                    color_ebc=calc.color_ebc,
                    color_ebc_min=calc.color_ebc_min,
                    color_ebc_max=calc.color_ebc_max,
                    brewed_at=b.brewed_at,
                    bottled_at=b.bottled_at,
                )
                if is_ready and len(ready_brews) < 12:
                    ready_brews.append(item)
                elif is_upcoming and len(upcoming_brews) < 12:
                    upcoming_brews.append(item)
                elif is_historical and len(historical_brews) < 50:
                    historical_brews.append(item)

        return PublicLandingRead(
            show_brewery=app_settings.landing_show_brewery,
            show_about=app_settings.landing_show_about,
            show_brews=app_settings.landing_show_brews,
            show_historical_brews=app_settings.landing_show_historical_brews,
            github_url="https://github.com/cloasdata/brewforge",
            brewery=brewery_info,
            ready_brews=ready_brews,
            upcoming_brews=upcoming_brews,
            historical_brews=historical_brews,
        )

    @route("/landing/og-image", http_method=[HttpMethod.GET, HttpMethod.HEAD])
    async def get_landing_og_image(self, session: AsyncSession) -> Response[bytes]:
        """Serve a real raster image (JPEG/PNG/WebP) for WhatsApp / Open Graph landing previews."""
        app_settings = await get_or_create_app_settings(session)
        if app_settings.landing_show_brewery:
            brewery = (
                await session.execute(
                    select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1)
                )
            ).scalar_one_or_none()
            if brewery and brewery.logo_data_url:
                decoded = decode_raster_data_url(brewery.logo_data_url)
                if decoded is not None:
                    raw, mime = decoded
                    return Response(
                        content=raw,
                        media_type=mime,
                        headers={"Cache-Control": "public, max-age=3600"},
                    )
        fallback = load_fallback_logo()
        if fallback is None:
            raise NotFoundException(detail="Vorschaubild nicht verfügbar.")
        raw, mime = fallback
        return Response(
            content=raw,
            media_type=mime,
            headers={"Cache-Control": "public, max-age=3600"},
        )

    @route("/brews/{public_token:str}/og-image", http_method=[HttpMethod.GET, HttpMethod.HEAD])
    async def get_public_beer_og_image(
        self,
        session: AsyncSession,
        public_token: str,
    ) -> Response[bytes]:
        """Serve the beer label (or brewery/default logo) as a raster image for WhatsApp previews."""
        brew = (
            await session.execute(select(Brew).where(Brew.public_token == public_token))
        ).scalar_one_or_none()
        if brew is None or not brew.is_public_profile:
            raise NotFoundException(detail="Öffentlicher Bier-Steckbrief nicht gefunden oder deaktiviert.")

        if brew.label_image_url:
            decoded = decode_raster_data_url(brew.label_image_url)
            if decoded is not None:
                raw, mime = decoded
                return Response(
                    content=raw,
                    media_type=mime,
                    headers={"Cache-Control": "public, max-age=3600"},
                )

        brewery = (
            await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
        ).scalar_one_or_none()
        if brewery and brewery.logo_data_url:
            decoded = decode_raster_data_url(brewery.logo_data_url)
            if decoded is not None:
                raw, mime = decoded
                return Response(
                    content=raw,
                    media_type=mime,
                    headers={"Cache-Control": "public, max-age=3600"},
                )

        fallback = load_fallback_logo()
        if fallback is None:
            raise NotFoundException(detail="Vorschaubild nicht verfügbar.")
        raw, mime = fallback
        return Response(
            content=raw,
            media_type=mime,
            headers={"Cache-Control": "public, max-age=3600"},
        )

    @get("/brews/{public_token:str}")
    async def get_public_beer_profile(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        public_token: str,
        qr: str = "",
    ) -> PublicBeerProfileRead:
        brew = (
            await session.execute(select(Brew).where(Brew.public_token == public_token))
        ).scalar_one_or_none()
        if brew is None or not brew.is_public_profile:
            raise NotFoundException(detail="Öffentlicher Bier-Steckbrief nicht gefunden oder deaktiviert.")

        brewery = (
            await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
        ).scalar_one_or_none()
        calc = compute_calculations(brew)

        # Rating statistics for this brew across all tasting entries
        scores = list(
            (await session.execute(select(TastingEntry.overall_score).where(TastingEntry.brew_id == brew.id)))
            .scalars()
            .all()
        )
        rating_count = len(scores)
        avg_overall = round(sum(scores) / rating_count, 1) if rating_count > 0 else None

        # Extract aroma profile keywords only – never expose hop amounts or grain bill shares!
        aroma_tags: list[str] = []
        seen: set[str] = set()
        for h in brew.hops:
            for part in strip_profile_syntax(h.aroma_notes).split(","):
                tag = part.strip()
                if tag and tag.lower() not in seen:
                    seen.add(tag.lower())
                    aroma_tags.append(tag)

        # Extract explicitly opted-in [[...]] / [[Label: Value]] Beer Profile attributes
        # (never exposes surrounding private brewing notes, grain bills, or hop weights!)
        opt_in_sources: list[str] = [
            brew.notes,
            brew.tasting_notes,
            brew.water_description,
            *(y.aroma_profile for y in brew.yeasts),
            *(y.notes for y in brew.yeasts),
            *(h.aroma_notes for h in brew.hops),
            *(m.notes for m in brew.miscs),
        ]
        profile_attributes = [
            ProfileAttributeSchema(label=a.label, value=a.value)
            for a in extract_profile_attributes(opt_in_sources)
        ]

        # Compute planned bottling & readiness dates from brew/bottling date + fermentation plan
        fp = calc.fermentation_plan
        planned_bottling_date: date | None = None
        planned_ready_date: date | None = None
        if brew.bottled_at:
            planned_ready_date = brew.bottled_at.date() + timedelta(days=fp.effective_maturation_days)
        elif brew.brewed_at:
            planned_bottling_date = brew.brewed_at.date() + timedelta(
                days=fp.effective_fermentation_days
            )
            planned_ready_date = planned_bottling_date + timedelta(days=fp.effective_maturation_days)

        abv = calc.actual_abv_pct if calc.actual_abv_pct is not None else calc.expected_abv_pct
        og = calc.actual_og_plato if calc.actual_og_plato is not None else calc.og_plato

        client_ip = extract_client_ip(request)
        attempt_status = rating_limiter.get_status(client_ip, brew.public_token)
        eff_type, prompt_de, prompt_en = build_challenge_prompt(brew)
        is_closed = (brew.rating_verification_mode or "").strip().lower() == "closed"
        unlocked_by_qr = False if is_closed else is_valid_qr_key(brew, qr)

        return PublicBeerProfileRead(
            public_token=brew.public_token,
            brew_number=brew.brew_number,
            name=brew.name,
            style=brew.style,
            status=brew.status,  # type: ignore[arg-type]
            label_image_url=brew.label_image_url,
            brewery_name=brewery.name if brewery else "Hausbrauerei",
            brewery_tagline=brewery.tagline if brewery else "",
            brewery_location=brewery.location if brewery else "",
            brewery_logo_url=brewery.logo_data_url if brewery else "",
            brewed_at=brew.brewed_at,
            bottled_at=brew.bottled_at,
            planned_bottling_date=planned_bottling_date,
            planned_ready_date=planned_ready_date,
            best_before_date=brew.best_before_date,
            og_plato=og,
            abv_pct=abv,
            kcal_per_100ml=calc.expected_kcal_per_100ml,
            total_ibu=calc.total_ibu,
            color_ebc=calc.color_ebc,
            color_ebc_min=calc.color_ebc_min,
            color_ebc_max=calc.color_ebc_max,
            target_co2_g_l=brew.target_co2_g_l,
            aroma_tags=aroma_tags[:8],
            profile_attributes=profile_attributes,
            water_balance_label=None,
            water_description=strip_profile_syntax(brew.water_description),
            tasting_notes=strip_profile_syntax(brew.tasting_notes),
            serving_temp_label=_serving_temp_label(brew.style, abv),
            rating_count=rating_count,
            avg_overall_score=avg_overall,
            rating_verification_mode=brew.rating_verification_mode,  # type: ignore[arg-type]
            rating_challenge_type=eff_type,  # type: ignore[arg-type]
            rating_challenge_prompt_de=prompt_de,
            rating_challenge_prompt_en=prompt_en,
            rating_unlocked_by_qr=unlocked_by_qr,
            rating_attempts_remaining=attempt_status.attempts_remaining,
            rating_locked_seconds=attempt_status.locked_seconds,
        )

    @post("/brews/{public_token:str}/verify", status_code=HTTP_200_OK)
    async def verify_public_beer_bottle(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        public_token: str,
        data: PublicBeerVerifyInput,
    ) -> dict[str, object]:
        """Step 1 verification gate: validate bottle label code or QR key before showing rating UI."""
        brew = (
            await session.execute(select(Brew).where(Brew.public_token == public_token))
        ).scalar_one_or_none()
        if brew is None or not brew.is_public_profile:
            raise NotFoundException(detail="Öffentlicher Bier-Steckbrief nicht gefunden oder deaktiviert.")
        if (brew.rating_verification_mode or "").strip().lower() == "closed":
            raise PermissionDeniedException(
                detail="Bewertungen sind für diesen Sud derzeit geschlossen."
            )

        client_ip = extract_client_ip(request)
        status_before = rating_limiter.get_status(client_ip, brew.public_token)
        if status_before.locked_seconds > 0:
            mins = max(1, (status_before.locked_seconds + 59) // 60)
            raise TooManyRequestsException(
                detail=f"Zu viele Fehlversuche. Bitte in ca. {mins} Minute(n) erneut versuchen.",
                extra={
                    "attempts_remaining": 0,
                    "locked_seconds": status_before.locked_seconds,
                },
            )

        if not rating_limiter.check_rating_quota(client_ip, brew.public_token):
            raise TooManyRequestsException(
                detail="Du hast dieses Bier kürzlich bereits bewertet. Bitte später erneut versuchen."
            )

        ok, reason = verify_bottle_challenge(brew, data.qr_key, data.challenge_answer)
        if not ok:
            after = rating_limiter.record_failure(client_ip, brew.public_token)
            if after.locked_seconds > 0:
                mins = max(1, (after.locked_seconds + 59) // 60)
                raise TooManyRequestsException(
                    detail=f"Zu viele Fehlversuche – Bewertungen für ca. {mins} Minute(n) gesperrt.",
                    extra={
                        "attempts_remaining": 0,
                        "locked_seconds": after.locked_seconds,
                    },
                )
            if reason == "qr_only":
                raise PermissionDeniedException(
                    detail="Bewertungen sind für diesen Sud nur per QR-Code-Scan direkt von der Flasche möglich.",
                    extra={"attempts_remaining": after.attempts_remaining, "locked_seconds": 0},
                )
            raise PermissionDeniedException(
                detail=f"Etiketten-Prüfung nicht korrekt. Noch {after.attempts_remaining} Versuch(e) übrig.",
                extra={"attempts_remaining": after.attempts_remaining, "locked_seconds": 0},
            )

        rating_limiter.clear_failures(client_ip, brew.public_token)
        return {"verified": True, "method": reason}

    @post("/brews/{public_token:str}/rate", status_code=HTTP_201_CREATED)
    async def rate_public_beer(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        public_token: str,
        data: PublicBeerRatingInput,
    ) -> dict[str, object]:
        brew = (
            await session.execute(select(Brew).where(Brew.public_token == public_token))
        ).scalar_one_or_none()
        if brew is None or not brew.is_public_profile:
            raise NotFoundException(detail="Öffentlicher Bier-Steckbrief nicht gefunden oder deaktiviert.")
        if (brew.rating_verification_mode or "").strip().lower() == "closed":
            raise PermissionDeniedException(
                detail="Bewertungen sind für diesen Sud derzeit geschlossen."
            )

        client_ip = extract_client_ip(request)
        status_before = rating_limiter.get_status(client_ip, brew.public_token)
        if status_before.locked_seconds > 0:
            mins = max(1, (status_before.locked_seconds + 59) // 60)
            raise TooManyRequestsException(
                detail=f"Zu viele Fehlversuche. Bitte in ca. {mins} Minute(n) erneut versuchen.",
                extra={
                    "attempts_remaining": 0,
                    "locked_seconds": status_before.locked_seconds,
                },
            )

        if not rating_limiter.check_rating_quota(client_ip, brew.public_token):
            raise TooManyRequestsException(
                detail="Du hast dieses Bier kürzlich bereits bewertet. Bitte später erneut versuchen."
            )

        ok, reason = verify_bottle_challenge(brew, data.qr_key, data.challenge_answer)
        if not ok:
            after = rating_limiter.record_failure(client_ip, brew.public_token)
            if after.locked_seconds > 0:
                mins = max(1, (after.locked_seconds + 59) // 60)
                raise TooManyRequestsException(
                    detail=f"Zu viele Fehlversuche – Bewertungen für ca. {mins} Minute(n) gesperrt.",
                    extra={
                        "attempts_remaining": 0,
                        "locked_seconds": after.locked_seconds,
                    },
                )
            if reason == "qr_only":
                raise PermissionDeniedException(
                    detail="Bewertungen sind für diesen Sud nur per QR-Code-Scan direkt von der Flasche möglich.",
                    extra={"attempts_remaining": after.attempts_remaining, "locked_seconds": 0},
                )
            raise PermissionDeniedException(
                detail=f"Etiketten-Prüfung nicht korrekt. Noch {after.attempts_remaining} Versuch(e) übrig.",
                extra={"attempts_remaining": after.attempts_remaining, "locked_seconds": 0},
            )

        rating_limiter.record_success(client_ip, brew.public_token)

        # Store uniformly in an automatic tasting session for this brew
        session_title = f"Steckbrief-Bewertungen · Sud #{brew.brew_number} {brew.name}"
        ts = (
            await session.execute(select(TastingSession).where(TastingSession.title == session_title).limit(1))
        ).scalar_one_or_none()
        if ts is None:
            ts = TastingSession(
                title=session_title,
                tasted_at=date.today(),
                is_blind=False,
                is_revealed=True,
                allow_public_submissions=True,
                location="QR-Steckbrief",
                notes="Automatisch gesammelte Gäste-Bewertungen über den öffentlichen Bier-Steckbrief.",
            )
            session.add(ts)
            await session.flush()

        entry = TastingEntry(
            session_id=ts.id,
            sample_code=f"Sud #{brew.brew_number}",
            brew_id=brew.id,
            beer_name=brew.name,
            beer_style=brew.style,
            taster_name=data.taster_name.strip() or "Gast",
            appearance_score=data.appearance_score,
            aroma_score=data.aroma_score,
            taste_score=data.taste_score,
            mouthfeel_score=data.mouthfeel_score,
            overall_score=data.overall_score,
            aroma_notes=data.aroma_notes.strip(),
            notes=data.notes.strip(),
        )
        session.add(entry)
        await session.flush()

        scores = list(
            (await session.execute(select(TastingEntry.overall_score).where(TastingEntry.brew_id == brew.id)))
            .scalars()
            .all()
        )
        return {
            "status": "ok",
            "message": "Vielen Dank für deine Bewertung!",
            "rating_count": len(scores),
            "avg_overall_score": round(sum(scores) / len(scores), 1) if scores else None,
        }

    @get("/tastings/{public_token:str}")
    async def get_public_tasting(
        self,
        session: AsyncSession,
        public_token: str,
    ) -> PublicTastingSessionRead:
        ts = (
            await session.execute(
                select(TastingSession).where(TastingSession.public_token == public_token)
            )
        ).scalar_one_or_none()
        if ts is None or not ts.allow_public_submissions:
            raise NotFoundException(detail="Öffentliche Verkostung nicht gefunden oder geschlossen.")

        brewery = (
            await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
        ).scalar_one_or_none()

        # Extract unique sample codes; in blind mode NEVER reveal beer names!
        hide = ts.is_blind and not ts.is_revealed
        seen_codes: dict[str, PublicTastingSampleSlot] = {}
        for e in ts.entries:
            code = e.sample_code.strip() or "Probe A"
            if code not in seen_codes:
                seen_codes[code] = PublicTastingSampleSlot(
                    sample_code=code,
                    label=code if hide else (e.beer_name or (e.brew.name if e.brew else code)),
                    style="" if hide else (e.beer_style or (e.brew.style if e.brew else "")),
                )

        return PublicTastingSessionRead(
            public_token=ts.public_token,
            title=ts.title,
            tasted_at=ts.tasted_at,
            is_blind=ts.is_blind,
            is_revealed=ts.is_revealed,
            allow_public_submissions=ts.allow_public_submissions,
            location=ts.location,
            notes=ts.notes,
            brewery_name=brewery.name if brewery else "BrewForge",
            samples=list(seen_codes.values()),
            entry_count=len(ts.entries),
        )

    @post("/tastings/{public_token:str}/entries", status_code=HTTP_201_CREATED)
    async def submit_public_tasting_entry(
        self,
        session: AsyncSession,
        public_token: str,
        data: PublicTastingSubmitInput,
    ) -> dict[str, object]:
        ts = (
            await session.execute(
                select(TastingSession).where(TastingSession.public_token == public_token)
            )
        ).scalar_one_or_none()
        if ts is None:
            raise NotFoundException(detail="Öffentliche Verkostung nicht gefunden.")
        if not ts.allow_public_submissions:
            raise ClientException(detail="Diese Verkostung nimmt aktuell keine neuen Bewertungen an.")

        code = data.sample_code.strip() or "Probe A"
        # If the sample code is already linked to a brew/beer, copy it automatically (for reveal)
        ref_entry = next((e for e in ts.entries if e.sample_code.strip().lower() == code.lower()), None)

        entry = TastingEntry(
            session_id=ts.id,
            sample_code=code,
            brew_id=ref_entry.brew_id if ref_entry else None,
            beer_name=ref_entry.beer_name if ref_entry else "",
            beer_style=ref_entry.beer_style if ref_entry else "",
            taster_name=data.taster_name.strip() or "Gast",
            appearance_score=data.appearance_score,
            aroma_score=data.aroma_score,
            taste_score=data.taste_score,
            mouthfeel_score=data.mouthfeel_score,
            overall_score=data.overall_score,
            aroma_notes=data.aroma_notes.strip(),
            off_flavors=data.off_flavors.strip(),
            notes=data.notes.strip(),
        )
        session.add(entry)
        await session.flush()

        return {
            "status": "ok",
            "message": f"Bewertung für {code} gespeichert – Prost!",
            "entry_id": entry.id,
        }

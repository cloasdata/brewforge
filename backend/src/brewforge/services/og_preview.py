"""Server-side Open Graph / WhatsApp link preview metadata & raster image helpers."""

from __future__ import annotations

import base64
import binascii
import html
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.api.system import get_or_create_app_settings
from brewforge.config import settings
from brewforge.models import Brew, BreweryProfile, TastingSession
from brewforge.services.calculation_service import compute_calculations
from brewforge.services.profile_syntax import strip_profile_syntax

_DATA_URL_RE = re.compile(
    r"^data:(image/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$",
    re.IGNORECASE,
)

_REMOVE_EXISTING_META_RE = re.compile(
    r'<meta\s+(?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+")[^>]*>\s*',
    re.IGNORECASE,
)
_TITLE_RE = re.compile(r"<title>.*?</title>", re.IGNORECASE | re.DOTALL)


@dataclass(frozen=True)
class OgMeta:
    title: str
    description: str
    url: str
    image_url: str
    image_alt: str
    site_name: str
    og_type: str = "website"


def _fmt_de(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def _truncate(text: str, max_len: int = 160) -> str:
    clean = " ".join(text.split())
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 1].rstrip(" ,.;:-") + "…"


def resolve_public_origin(request: Any) -> str:
    """Resolve the absolute public origin (scheme://host) for Open Graph URLs."""
    configured = (settings.public_base_url or "").strip().rstrip("/")
    if configured:
        return configured

    proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip()
    if not proto:
        proto = getattr(request.url, "scheme", None) or "http"
    host = request.headers.get("x-forwarded-host", "").split(",")[0].strip()
    if not host:
        host = request.headers.get("host", "").strip()
    if not host:
        host = getattr(request.url, "netloc", None) or "localhost:8000"
    return f"{proto}://{host}".rstrip("/")


def decode_raster_data_url(data_url: str) -> tuple[bytes, str] | None:
    """Decode a raster image Data URL (JPEG/PNG/WebP/GIF) for WhatsApp / OG crawlers."""
    if not data_url:
        return None
    m = _DATA_URL_RE.match(data_url.strip())
    if not m:
        return None
    mime = m.group(1).lower()
    if mime == "image/jpg":
        mime = "image/jpeg"
    try:
        raw = base64.b64decode(m.group(2), validate=False)
    except (ValueError, binascii.Error):
        return None
    if not raw:
        return None
    return raw, mime


def load_fallback_logo(static_dir: Path | None = None) -> tuple[bytes, str] | None:
    """Load the shipped BrewForge raster JPEG logo as a guaranteed WhatsApp-safe fallback."""
    candidates: list[Path] = []
    if static_dir is not None:
        candidates.append(static_dir / "brewforge-logo.jpg")
    if settings.static_dir:
        candidates.append(Path(settings.static_dir) / "brewforge-logo.jpg")
    # Local development fallback relative to backend/src/brewforge/services/og_preview.py
    parents = Path(__file__).resolve().parents
    if len(parents) > 4:
        repo_root = parents[4]
        candidates.append(repo_root / "frontend" / "public" / "brewforge-logo.jpg")
        candidates.append(repo_root / "frontend" / "dist" / "brewforge-logo.jpg")

    for path in candidates:
        if path.is_file():
            return path.read_bytes(), "image/jpeg"
    return None


async def build_og_metadata(
    session: AsyncSession,
    request: Any,
    clean_path: str,
) -> OgMeta | None:
    """Build route-aware Open Graph metadata for public beer profiles, tastings & landing page."""
    origin = resolve_public_origin(request)
    brewery = (
        await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
    ).scalar_one_or_none()
    brewery_name = brewery.name.strip() if (brewery and brewery.name.strip()) else "BrewForge"

    # 1. Public Beer Profile: /p/{token}
    if clean_path.startswith("p/"):
        token = clean_path.split("/", 2)[1].strip()
        if not token:
            return None
        brew = (
            await session.execute(select(Brew).where(Brew.public_token == token))
        ).scalar_one_or_none()
        if brew is None or not brew.is_public_profile:
            return None

        calc = compute_calculations(brew)
        abv = calc.actual_abv_pct if calc.actual_abv_pct is not None else calc.expected_abv_pct
        og = calc.actual_og_plato if calc.actual_og_plato is not None else calc.og_plato

        style_part = f" ({brew.style.strip()})" if brew.style.strip() else ""
        title = f"{brew.name}{style_part} · {brewery_name}"

        metrics = (
            f"{_fmt_de(abv, 1)} % vol. · {_fmt_de(og, 1)} °P · "
            f"{_fmt_de(calc.total_ibu, 0)} IBU · {_fmt_de(brew.target_co2_g_l, 1)} g/L CO₂"
        )
        extra = strip_profile_syntax(brew.tasting_notes) or strip_profile_syntax(brew.water_description)
        if extra:
            description = _truncate(f"{metrics} — {extra}", 220)
        else:
            description = _truncate(
                f"{metrics} · Bier-Steckbrief Sud #{brew.brew_number} von {brewery_name}",
                220,
            )

        if brew.label_image_url.startswith(("http://", "https://")):
            image_url = brew.label_image_url
        else:
            image_url = f"{origin}/api/public/brews/{brew.public_token}/og-image"

        # Canonical URL NEVER includes ?qr=... so sharing links never leaks the bottle QR key
        return OgMeta(
            title=title,
            description=description,
            url=f"{origin}/p/{brew.public_token}",
            image_url=image_url,
            image_alt=f"{brew.name} – {brewery_name}",
            site_name=brewery_name,
        )

    # 2. Public Tasting: /t/{token} (strictly respects blind mode!)
    if clean_path.startswith("t/"):
        token = clean_path.split("/", 2)[1].strip()
        if not token:
            return None
        ts = (
            await session.execute(select(TastingSession).where(TastingSession.public_token == token))
        ).scalar_one_or_none()
        if ts is None or not ts.allow_public_submissions:
            return None

        mode_label = "Blindverkostung" if (ts.is_blind and not ts.is_revealed) else "Verkostung"
        title = f"{mode_label}: {ts.title} · {brewery_name}"
        date_str = ts.tasted_at.strftime("%d.%m.%Y")
        loc_part = f" · {ts.location.strip()}" if ts.location.strip() else ""
        description = _truncate(
            f"{mode_label} am {date_str}{loc_part}. Bewerte die Bierproben direkt per Smartphone – ohne Anmeldung.",
            200,
        )
        return OgMeta(
            title=title,
            description=description,
            url=f"{origin}/t/{ts.public_token}",
            image_url=f"{origin}/api/public/landing/og-image",
            image_alt=title,
            site_name=brewery_name,
        )

    # 3. Landing Page / Login Page: / or /login
    if clean_path in ("", "login"):
        app_settings = await get_or_create_app_settings(session)
        if app_settings.landing_show_brewery and brewery is not None:
            tagline = brewery.tagline.strip()
            title = (
                f"{brewery_name} – {tagline}"
                if tagline
                else f"{brewery_name} · Hausbrauerei & Bier-Steckbriefe"
            )
            parts: list[str] = []
            if tagline:
                parts.append(tagline)
            if brewery.location.strip():
                parts.append(brewery.location.strip())
            if app_settings.landing_show_brews:
                ready = list(
                    (
                        await session.execute(
                            select(Brew.name)
                            .where(Brew.is_public_profile.is_(True), Brew.status == "abgefuellt")
                            .order_by(Brew.brew_number.desc())
                            .limit(4)
                        )
                    )
                    .scalars()
                    .all()
                )
                if ready:
                    parts.append(f"Aktuell abgefüllt: {', '.join(ready)}")
            if brewery.notes.strip():
                parts.append(brewery.notes.strip())
            description = _truncate(
                " · ".join(parts)
                if parts
                else f"Willkommen bei {brewery_name} – handwerklich gebraute Biere & digitale Steckbriefe.",
                220,
            )
            site_name = brewery_name
        else:
            title = "BrewForge – Open-Source Brau-Workbench"
            description = (
                "Unabhängige Self-Hosted Brau-Workbench für Rezepte, Sude, Braukalender, "
                "Blindverkostungen & QR-Bier-Steckbriefe."
            )
            site_name = "BrewForge"

        return OgMeta(
            title=title,
            description=description,
            url=f"{origin}/",
            image_url=f"{origin}/api/public/landing/og-image",
            image_alt=site_name,
            site_name=site_name,
        )

    return None


def inject_og_tags(base_html: str, meta: OgMeta) -> str:
    """Replace title and inject HTML-escaped Open Graph / Twitter Card tags into index.html."""
    esc_title = html.escape(meta.title, quote=True)
    esc_desc = html.escape(meta.description, quote=True)
    esc_url = html.escape(meta.url, quote=True)
    esc_img = html.escape(meta.image_url, quote=True)
    esc_alt = html.escape(meta.image_alt, quote=True)
    esc_site = html.escape(meta.site_name, quote=True)
    esc_type = html.escape(meta.og_type, quote=True)

    cleaned = _REMOVE_EXISTING_META_RE.sub("", base_html)
    if _TITLE_RE.search(cleaned):
        cleaned = _TITLE_RE.sub(f"<title>{esc_title}</title>", cleaned, count=1)

    og_block = (
        f'    <meta name="description" content="{esc_desc}" />\n'
        f'    <meta property="og:type" content="{esc_type}" />\n'
        f'    <meta property="og:site_name" content="{esc_site}" />\n'
        f'    <meta property="og:title" content="{esc_title}" />\n'
        f'    <meta property="og:description" content="{esc_desc}" />\n'
        f'    <meta property="og:url" content="{esc_url}" />\n'
        f'    <meta property="og:image" content="{esc_img}" />\n'
        f'    <meta property="og:image:alt" content="{esc_alt}" />\n'
        f'    <meta name="twitter:card" content="summary_large_image" />\n'
        f'    <meta name="twitter:title" content="{esc_title}" />\n'
        f'    <meta name="twitter:description" content="{esc_desc}" />\n'
        f'    <meta name="twitter:image" content="{esc_img}" />\n'
    )

    if "</head>" in cleaned:
        return cleaned.replace("</head>", f"{og_block}  </head>", 1)
    return cleaned + og_block

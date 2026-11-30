import asyncio
import csv
import io
import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, ClassVar

from litestar import Controller, delete, get, patch, post
from litestar.exceptions import ClientException, NotFoundException
from litestar.status_codes import HTTP_201_CREATED, HTTP_409_CONFLICT
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import BreweryProfile, Supplier
from brewforge.schemas import (
    BreweryProfileRead,
    BreweryProfileUpdate,
    OpenBreweryDbSubmissionRead,
    SupplierCreate,
    SupplierRead,
    SupplierUpdate,
)

OBDB_COLUMNS = [
    "name",
    "brewery_type",
    "address_1",
    "city",
    "state_province",
    "postal_code",
    "country",
    "phone",
    "website_url",
]


def _lookup_openbrewerydb_sync(query: str) -> list[dict[str, Any]]:
    url = f"https://api.openbrewerydb.org/v1/breweries/search?query={urllib.parse.quote(query)}&per_page=5"
    req = urllib.request.Request(url, headers={"User-Agent": "BrewForge/0.4"})
    with urllib.request.urlopen(req, timeout=4) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return data if isinstance(data, list) else []


def _build_obdb_submission(profile: BreweryProfile) -> OpenBreweryDbSubmissionRead:
    missing: list[str] = []
    if not profile.name.strip():
        missing.append("Brauereiname")
    if not profile.location.strip():
        missing.append("Ort / Stadt")
    if not profile.country.strip():
        missing.append("Land")

    record: dict[str, object] = {
        "name": profile.name.strip(),
        "brewery_type": (profile.brewery_type or "nano").strip(),
        "address_1": profile.street.strip(),
        "city": profile.location.strip(),
        "state_province": profile.state_province.strip(),
        "postal_code": profile.postal_code.strip(),
        "country": (profile.country or "Germany").strip(),
        "phone": profile.phone.strip(),
        "website_url": profile.website.strip(),
    }

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(OBDB_COLUMNS)
    header_line = buf.getvalue().strip()

    buf2 = io.StringIO()
    writer2 = csv.writer(buf2)
    writer2.writerow([str(record[col]) for col in OBDB_COLUMNS])
    row_line = buf2.getvalue().strip()

    country_slug = (profile.country or "germany").strip().lower().replace(" ", "-")
    target_csv = f"data/{country_slug}/breweries.csv"
    issue_title = f"Add brewery: {profile.name.strip()} ({profile.location.strip() or profile.country})"
    issue_body = (
        "Bitte folgenden neuen Brauerei-Eintrag in Open Brewery DB aufnehmen (generiert mit BrewForge):\n\n"
        f"**Zieldatei:** `{target_csv}`\n\n"
        "```csv\n"
        f"{header_line}\n"
        f"{row_line}\n"
        "```\n"
    )
    github_issue_url = (
        "https://github.com/openbrewerydb/openbrewerydb/issues/new?"
        + urllib.parse.urlencode({"title": issue_title, "body": issue_body})
    )
    search_api_url = (
        f"https://api.openbrewerydb.org/v1/breweries/search?query={urllib.parse.quote(profile.name.strip())}"
    )

    return OpenBreweryDbSubmissionRead(
        ready=len(missing) == 0,
        missing_fields=missing,
        target_csv_path=target_csv,
        csv_header=header_line,
        csv_row=row_line,
        json_record=record,
        github_issue_url=github_issue_url,
        github_repo_url="https://github.com/openbrewerydb/openbrewerydb",
        search_api_url=search_api_url,
    )


class BreweryController(Controller):
    path = "/api/brewery"
    tags: ClassVar[list[str]] = ["Brewery"]

    @get("/")
    async def get_profile(self, session: AsyncSession) -> BreweryProfileRead:
        profile = (
            await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
        ).scalar_one_or_none()
        if profile is None:
            profile = BreweryProfile()
            session.add(profile)
            await session.flush()
            await session.refresh(profile)
        return BreweryProfileRead.model_validate(profile)

    @patch("/")
    async def update_profile(
        self, session: AsyncSession, data: BreweryProfileUpdate
    ) -> BreweryProfileRead:
        profile = (
            await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
        ).scalar_one_or_none()
        if profile is None:
            profile = BreweryProfile()
            session.add(profile)
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(profile, k, v)
        await session.flush()
        await session.refresh(profile)
        return BreweryProfileRead.model_validate(profile)

    @get("/openbrewerydb")
    async def openbrewerydb_submission(
        self,
        session: AsyncSession,
        check_remote: bool = False,
    ) -> OpenBreweryDbSubmissionRead:
        profile = (
            await session.execute(select(BreweryProfile).order_by(BreweryProfile.id.asc()).limit(1))
        ).scalar_one_or_none()
        if profile is None:
            profile = BreweryProfile()
            session.add(profile)
            await session.flush()

        sub = _build_obdb_submission(profile)
        if check_remote and profile.name.strip():
            try:
                matches = await asyncio.to_thread(_lookup_openbrewerydb_sync, profile.name.strip())
                sub.existing_matches = [
                    {
                        "id": m.get("id", ""),
                        "name": m.get("name", ""),
                        "city": m.get("city", ""),
                        "country": m.get("country", ""),
                        "brewery_type": m.get("brewery_type", ""),
                        "website_url": m.get("website_url", ""),
                    }
                    for m in matches
                ]
            except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
                sub.lookup_error = f"Online-Abgleich aktuell nicht möglich ({exc}). CSV & GitHub-Einreichung sind dennoch bereit."
        return sub


class SuppliersController(Controller):
    path = "/api/suppliers"
    tags: ClassVar[list[str]] = ["Suppliers"]

    @get("/")
    async def list_suppliers(self, session: AsyncSession) -> list[SupplierRead]:
        res = await session.execute(select(Supplier).order_by(Supplier.name.asc()))
        return [SupplierRead.model_validate(s) for s in res.scalars().all()]

    @post("/", status_code=HTTP_201_CREATED)
    async def create_supplier(self, session: AsyncSession, data: SupplierCreate) -> SupplierRead:
        item = Supplier(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Lieferant mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        await session.refresh(item)
        return SupplierRead.model_validate(item)

    @patch("/{supplier_id:int}")
    async def update_supplier(
        self, session: AsyncSession, supplier_id: int, data: SupplierUpdate
    ) -> SupplierRead:
        item = await session.get(Supplier, supplier_id)
        if item is None:
            raise NotFoundException(detail="Lieferant nicht gefunden.")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(item, k, v)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Lieferant mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        await session.refresh(item)
        return SupplierRead.model_validate(item)

    @delete("/{supplier_id:int}")
    async def delete_supplier(self, session: AsyncSession, supplier_id: int) -> None:
        item = await session.get(Supplier, supplier_id)
        if item is None:
            raise NotFoundException(detail="Lieferant nicht gefunden.")
        await session.delete(item)
        await session.flush()

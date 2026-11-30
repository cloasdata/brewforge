from typing import Any, ClassVar

from litestar import Controller, get, patch, post
from litestar.exceptions import ClientException
from litestar.status_codes import HTTP_200_OK, HTTP_409_CONFLICT
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.db.seed import clear_demo_and_domain_data, seed_demo_data_if_empty
from brewforge.models import AppSettings
from brewforge.schemas import AppSettingsRead, AppSettingsUpdate


async def get_or_create_app_settings(session: AsyncSession) -> AppSettings:
    row = (await session.execute(select(AppSettings).limit(1))).scalar_one_or_none()
    if row is None:
        row = AppSettings(crm_enabled=False, mcp_enabled=False, wizard_completed=False)
        session.add(row)
        await session.flush()
        await session.refresh(row)
    return row


class SystemController(Controller):
    path = "/api/system"
    tags: ClassVar[list[str]] = ["System"]

    @get("/settings")
    async def get_settings(self, session: AsyncSession) -> AppSettingsRead:
        row = await get_or_create_app_settings(session)
        return AppSettingsRead.model_validate(row)

    @patch("/settings")
    async def update_settings(
        self, session: AsyncSession, data: AppSettingsUpdate
    ) -> AppSettingsRead:
        row = await get_or_create_app_settings(session)
        updates = data.model_dump(exclude_unset=True)
        if "brew_number_start" in updates and updates["brew_number_start"] is not None:
            requested = int(updates.pop("brew_number_start"))
            if row.brew_number_start_locked:
                if requested != row.brew_number_start:
                    raise ClientException(
                        status_code=HTTP_409_CONFLICT,
                        detail="Die Start-Sudnummer wurde bereits einmalig festgelegt und kann nicht erneut geändert werden.",
                    )
            else:
                row.brew_number_start = requested
                row.brew_number_start_locked = True
        for k, v in updates.items():
            setattr(row, k, v)
        await session.flush()
        await session.refresh(row)
        return AppSettingsRead.model_validate(row)

    @post("/demo-data/load", status_code=HTTP_200_OK)
    async def load_demo_data(self, session: AsyncSession) -> dict[str, Any]:
        seeded = await seed_demo_data_if_empty(session)
        if not seeded:
            return {
                "seeded": False,
                "message": "Es sind bereits Rezepte oder Brauanlagen vorhanden. Bitte zuerst zurücksetzen, um Beispieldaten neu zu laden.",
            }
        return {
            "seeded": True,
            "message": "Beispieldaten (Brauanlagen, Lieferanten, Rohstoffe, Rezepte, Sude, Braukalender & Verkostung) wurden geladen.",
        }

    @post("/demo-data/reset", status_code=HTTP_200_OK)
    async def reset_demo_data(self, session: AsyncSession) -> dict[str, Any]:
        await clear_demo_and_domain_data(session)
        return {
            "reset": True,
            "message": "Alle Braudaten wurden gelöscht (Benutzerkonto, Einstellungen & Brauerei-Profil blieben erhalten).",
        }

from typing import Any, ClassVar

from litestar import Controller, Request, delete, get, patch, post
from litestar.exceptions import NotFoundException
from litestar.status_codes import HTTP_200_OK, HTTP_201_CREATED
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.db.base import utc_now
from brewforge.models import Brew, FermentationEntry
from brewforge.schemas import (
    BrewCreate,
    BrewDetailRead,
    BrewSummaryRead,
    BrewUpdate,
    FermentationEntryCreate,
    RecipeDetailRead,
)
from brewforge.services import brew_service, recipe_service


class BrewsController(Controller):
    path = "/api/brews"
    tags: ClassVar[list[str]] = ["Brews"]

    @get("/")
    async def list_brews(
        self,
        session: AsyncSession,
        status: str | None = None,
        recipe_id: int | None = None,
        search: str | None = None,
    ) -> list[BrewSummaryRead]:
        stmt = select(Brew).order_by(Brew.brew_number.desc())
        if status and status != "alle":
            stmt = stmt.where(Brew.status == status)
        if recipe_id is not None:
            stmt = stmt.where(Brew.recipe_id == recipe_id)
        brews = list((await session.execute(stmt)).scalars().all())
        if search:
            q = search.strip().lower()
            brews = [
                b
                for b in brews
                if q in b.name.lower() or q in b.style.lower() or q in f"#{b.brew_number}"
            ]
        return [brew_service.to_brew_summary(b) for b in brews]

    @post("/", status_code=HTTP_201_CREATED)
    async def create_brew(self, session: AsyncSession, data: BrewCreate) -> BrewDetailRead:
        brew = await brew_service.create_brew(session, data)
        return brew_service.to_brew_detail(brew)

    @get("/{brew_id:int}")
    async def get_brew(
        self,
        request: Request[Any, Any, Any],
        session: AsyncSession,
        brew_id: int,
    ) -> BrewDetailRead:
        brew = await session.get(Brew, brew_id)
        if brew is None:
            raise NotFoundException(detail="Sud nicht gefunden.")
        detail = brew_service.to_brew_detail(brew)
        if getattr(request.state, "auth_role", "braumeister") != "braumeister":
            # Never expose bottle QR bypass keys or secret rating answers to non-master roles
            detail.rating_qr_key = ""
            detail.rating_challenge_answer = ""
        return detail

    @patch("/{brew_id:int}")
    async def update_brew(
        self, session: AsyncSession, brew_id: int, data: BrewUpdate
    ) -> BrewDetailRead:
        brew = await session.get(Brew, brew_id)
        if brew is None:
            raise NotFoundException(detail="Sud nicht gefunden.")
        updated = await brew_service.update_brew(session, brew, data)
        return brew_service.to_brew_detail(updated)

    @delete("/{brew_id:int}")
    async def delete_brew(self, session: AsyncSession, brew_id: int) -> None:
        brew = await session.get(Brew, brew_id)
        if brew is None:
            raise NotFoundException(detail="Sud nicht gefunden.")
        await session.delete(brew)
        await session.flush()

    @post("/{brew_id:int}/deduct-inventory", status_code=HTTP_200_OK)
    async def deduct_inventory(self, session: AsyncSession, brew_id: int) -> BrewDetailRead:
        brew = await session.get(Brew, brew_id)
        if brew is None:
            raise NotFoundException(detail="Sud nicht gefunden.")
        updated = await brew_service.deduct_inventory_for_brew(session, brew)
        return brew_service.to_brew_detail(updated)

    @post("/{brew_id:int}/promote-to-recipe", status_code=HTTP_201_CREATED)
    async def promote_to_recipe(self, session: AsyncSession, brew_id: int) -> RecipeDetailRead:
        brew = await session.get(Brew, brew_id)
        if brew is None:
            raise NotFoundException(detail="Sud nicht gefunden.")
        recipe = await brew_service.promote_brew_to_recipe(session, brew)
        return recipe_service.to_recipe_detail(recipe)

    @post("/{brew_id:int}/fermentation", status_code=HTTP_201_CREATED)
    async def add_fermentation_entry(
        self,
        session: AsyncSession,
        brew_id: int,
        data: FermentationEntryCreate,
    ) -> BrewDetailRead:
        brew = await session.get(Brew, brew_id)
        if brew is None:
            raise NotFoundException(detail="Sud nicht gefunden.")
        entry = FermentationEntry(
            brew_id=brew.id,
            measured_at=data.measured_at or utc_now(),
            reading_type=data.reading_type,
            raw_value=data.raw_value,
            temp_c=data.temp_c,
            notes=data.notes,
        )
        session.add(entry)
        await session.flush()
        reloaded = await brew_service.reload_brew(session, brew.id)
        return brew_service.to_brew_detail(reloaded)

    @delete("/{brew_id:int}/fermentation/{entry_id:int}")
    async def delete_fermentation_entry(
        self,
        session: AsyncSession,
        brew_id: int,
        entry_id: int,
    ) -> None:
        entry = await session.get(FermentationEntry, entry_id)
        if entry is None or entry.brew_id != brew_id:
            raise NotFoundException(detail="Messwert nicht gefunden.")
        await session.delete(entry)
        await session.flush()

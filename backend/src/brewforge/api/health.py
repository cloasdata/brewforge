from typing import Any, ClassVar

from litestar import Controller, get
from litestar.datastructures import State
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.config import settings
from brewforge.models import (
    Brew,
    Equipment,
    Hop,
    Malt,
    MiscIngredient,
    Recipe,
    Supplier,
    WaterProfile,
    Yeast,
)


class HealthController(Controller):
    path = "/api/health"
    tags: ClassVar[list[str]] = ["System"]

    @get("/")
    async def health_check(self, session: AsyncSession, state: State) -> dict[str, Any]:
        await session.execute(text("SELECT 1"))
        db_mgr = state.db_manager
        counts = {
            "recipes": int((await session.execute(select(func.count(Recipe.id)))).scalar_one() or 0),
            "brews": int((await session.execute(select(func.count(Brew.id)))).scalar_one() or 0),
            "equipment": int((await session.execute(select(func.count(Equipment.id)))).scalar_one() or 0),
            "suppliers": int((await session.execute(select(func.count(Supplier.id)))).scalar_one() or 0),
            "malts": int((await session.execute(select(func.count(Malt.id)))).scalar_one() or 0),
            "hops": int((await session.execute(select(func.count(Hop.id)))).scalar_one() or 0),
            "yeasts": int((await session.execute(select(func.count(Yeast.id)))).scalar_one() or 0),
            "misc": int((await session.execute(select(func.count(MiscIngredient.id)))).scalar_one() or 0),
            "water_profiles": int((await session.execute(select(func.count(WaterProfile.id)))).scalar_one() or 0),
        }
        return {
            "status": "ok",
            "app": settings.app_name,
            "version": settings.app_version,
            "database_dialect": db_mgr.dialect_name,
            "counts": counts,
        }

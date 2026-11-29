from typing import ClassVar

from litestar import Controller, get
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.schemas import DashboardStatsRead
from brewforge.services.dashboard_service import get_dashboard_stats


class DashboardController(Controller):
    path = "/api/dashboard"
    tags: ClassVar[list[str]] = ["Dashboard"]

    @get("/")
    async def dashboard(self, session: AsyncSession) -> DashboardStatsRead:
        return await get_dashboard_stats(session)

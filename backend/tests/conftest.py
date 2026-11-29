from __future__ import annotations

from collections.abc import AsyncIterator

import pytest
from litestar.testing import AsyncTestClient

from brewforge.main import create_app


@pytest.fixture
async def client() -> AsyncIterator[AsyncTestClient]:
    app = create_app(
        database_url="sqlite+aiosqlite:///:memory:",
        seed_demo_data=True,
        auth_enabled=False,
    )
    async with AsyncTestClient(app=app) as test_client:
        yield test_client


@pytest.fixture
async def auth_client() -> AsyncIterator[AsyncTestClient]:
    app = create_app(
        database_url="sqlite+aiosqlite:///:memory:",
        seed_demo_data=False,
        auth_enabled=True,
    )
    async with AsyncTestClient(app=app) as test_client:
        yield test_client

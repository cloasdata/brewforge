from typing import ClassVar

from litestar import Controller, delete, get, patch, post
from litestar.exceptions import NotFoundException
from litestar.status_codes import HTTP_201_CREATED
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import Brew, TastingEntry, TastingSession
from brewforge.schemas import (
    TastingEntryInput,
    TastingEntryRead,
    TastingSessionCreate,
    TastingSessionRead,
    TastingSessionUpdate,
)


def _to_entry_read(e: TastingEntry) -> TastingEntryRead:
    total = e.appearance_score + e.aroma_score + e.taste_score + e.mouthfeel_score + e.overall_score
    return TastingEntryRead(
        id=e.id,
        sample_code=e.sample_code,
        brew_id=e.brew_id,
        brew_number=e.brew.brew_number if e.brew else None,
        brew_name=e.brew.name if e.brew else None,
        beer_name=e.beer_name or (e.brew.name if e.brew else ""),
        beer_style=e.beer_style or (e.brew.style if e.brew else ""),
        taster_name=e.taster_name,
        appearance_score=e.appearance_score,
        aroma_score=e.aroma_score,
        taste_score=e.taste_score,
        mouthfeel_score=e.mouthfeel_score,
        overall_score=e.overall_score,
        aroma_notes=e.aroma_notes,
        off_flavors=e.off_flavors,
        notes=e.notes,
        total_points=total,
        created_at=e.created_at,
    )


def _to_session_read(s: TastingSession) -> TastingSessionRead:
    entries = [_to_entry_read(e) for e in s.entries]
    avg = round(sum(e.overall_score for e in entries) / len(entries), 1) if entries else None
    return TastingSessionRead(
        id=s.id,
        public_token=s.public_token,
        allow_public_submissions=s.allow_public_submissions,
        title=s.title,
        tasted_at=s.tasted_at,
        is_blind=s.is_blind,
        is_revealed=s.is_revealed,
        location=s.location,
        notes=s.notes,
        entries=entries,
        avg_overall_score=avg,
        created_at=s.created_at,
        updated_at=s.updated_at,
    )


async def _reload_session(session: AsyncSession, session_id: int) -> TastingSession:
    stmt = (
        select(TastingSession)
        .where(TastingSession.id == session_id)
        .execution_options(populate_existing=True)
    )
    return (await session.execute(stmt)).scalar_one()


class TastingsController(Controller):
    path = "/api/tastings"
    tags: ClassVar[list[str]] = ["Tastings"]

    @get("/")
    async def list_sessions(self, session: AsyncSession) -> list[TastingSessionRead]:
        res = await session.execute(
            select(TastingSession).order_by(TastingSession.tasted_at.desc(), TastingSession.id.desc())
        )
        return [_to_session_read(s) for s in res.scalars().all()]

    @post("/", status_code=HTTP_201_CREATED)
    async def create_session(
        self, session: AsyncSession, data: TastingSessionCreate
    ) -> TastingSessionRead:
        obj = TastingSession(**data.model_dump())
        session.add(obj)
        await session.flush()
        reloaded = await _reload_session(session, obj.id)
        return _to_session_read(reloaded)

    @patch("/{session_id:int}")
    async def update_session(
        self, session: AsyncSession, session_id: int, data: TastingSessionUpdate
    ) -> TastingSessionRead:
        obj = await session.get(TastingSession, session_id)
        if obj is None:
            raise NotFoundException(detail="Verkostung nicht gefunden.")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(obj, k, v)
        await session.flush()
        reloaded = await _reload_session(session, obj.id)
        return _to_session_read(reloaded)

    @delete("/{session_id:int}")
    async def delete_session(self, session: AsyncSession, session_id: int) -> None:
        obj = await session.get(TastingSession, session_id)
        if obj is None:
            raise NotFoundException(detail="Verkostung nicht gefunden.")
        await session.delete(obj)
        await session.flush()

    @post("/{session_id:int}/entries", status_code=HTTP_201_CREATED)
    async def add_entry(
        self, session: AsyncSession, session_id: int, data: TastingEntryInput
    ) -> TastingSessionRead:
        obj = await session.get(TastingSession, session_id)
        if obj is None:
            raise NotFoundException(detail="Verkostung nicht gefunden.")

        payload = data.model_dump()
        if data.brew_id:
            brew = await session.get(Brew, data.brew_id)
            if brew:
                if not payload["beer_name"]:
                    payload["beer_name"] = brew.name
                if not payload["beer_style"]:
                    payload["beer_style"] = brew.style

        entry = TastingEntry(session_id=session_id, **payload)
        session.add(entry)
        await session.flush()
        reloaded = await _reload_session(session, session_id)
        return _to_session_read(reloaded)

    @delete("/{session_id:int}/entries/{entry_id:int}")
    async def delete_entry(
        self, session: AsyncSession, session_id: int, entry_id: int
    ) -> None:
        entry = await session.get(TastingEntry, entry_id)
        if entry is None or entry.session_id != session_id:
            raise NotFoundException(detail="Verkostungseintrag nicht gefunden.")
        await session.delete(entry)
        await session.flush()

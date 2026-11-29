from typing import ClassVar

from litestar import Controller, delete, get, patch, post
from litestar.exceptions import ClientException, NotFoundException
from litestar.status_codes import HTTP_201_CREATED, HTTP_409_CONFLICT
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import Equipment
from brewforge.schemas import EquipmentCreate, EquipmentRead, EquipmentUpdate


class EquipmentController(Controller):
    path = "/api/equipment"
    tags: ClassVar[list[str]] = ["Equipment"]

    @get("/")
    async def list_equipment(self, session: AsyncSession) -> list[EquipmentRead]:
        res = await session.execute(
            select(Equipment).order_by(Equipment.is_default.desc(), Equipment.name.asc())
        )
        return [EquipmentRead.model_validate(item) for item in res.scalars().all()]

    @post("/", status_code=HTTP_201_CREATED)
    async def create_equipment(
        self, session: AsyncSession, data: EquipmentCreate
    ) -> EquipmentRead:
        if data.is_default:
            await session.execute(update(Equipment).values(is_default=False))
        item = Equipment(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Eine Brauanlage mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        await session.refresh(item)
        return EquipmentRead.model_validate(item)

    @patch("/{equipment_id:int}")
    async def update_equipment(
        self, session: AsyncSession, equipment_id: int, data: EquipmentUpdate
    ) -> EquipmentRead:
        item = await session.get(Equipment, equipment_id)
        if item is None:
            raise NotFoundException(detail="Brauanlage nicht gefunden.")
        updates = data.model_dump(exclude_unset=True)
        if updates.get("is_default"):
            await session.execute(
                update(Equipment).where(Equipment.id != equipment_id).values(is_default=False)
            )
        for key, value in updates.items():
            setattr(item, key, value)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Eine Brauanlage mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        await session.refresh(item)
        return EquipmentRead.model_validate(item)

    @delete("/{equipment_id:int}")
    async def delete_equipment(self, session: AsyncSession, equipment_id: int) -> None:
        item = await session.get(Equipment, equipment_id)
        if item is None:
            raise NotFoundException(detail="Brauanlage nicht gefunden.")
        await session.delete(item)
        await session.flush()

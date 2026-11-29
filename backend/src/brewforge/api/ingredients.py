from typing import Any, ClassVar

from litestar import Controller, delete, get, patch, post
from litestar.exceptions import ClientException, NotFoundException
from litestar.status_codes import HTTP_201_CREATED, HTTP_409_CONFLICT
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import Hop, Malt, MiscIngredient, WaterProfile, Yeast
from brewforge.schemas import (
    HopCreate,
    HopRead,
    HopUpdate,
    MaltCreate,
    MaltRead,
    MaltUpdate,
    MiscIngredientCreate,
    MiscIngredientRead,
    MiscIngredientUpdate,
    WaterProfileCreate,
    WaterProfileRead,
    WaterProfileUpdate,
    YeastCreate,
    YeastRead,
    YeastUpdate,
)
from brewforge.services.brewing_math import calculate_residual_alkalinity_dh


def _serialize_water_profile(wp: WaterProfile) -> WaterProfileRead:
    kh, ra = calculate_residual_alkalinity_dh(
        wp.bicarbonate_mg_l, wp.calcium_mg_l, wp.magnesium_mg_l
    )
    dto = WaterProfileRead.model_validate(wp)
    dto.carbonate_hardness_dh = kh
    dto.residual_alkalinity_dh = ra
    return dto


def _with_supplier(dto: object, entity: object) -> Any:
    sup = getattr(entity, "supplier", None)
    dto.supplier_name = sup.name if sup else ""  # type: ignore[attr-defined]
    return dto


class IngredientsController(Controller):
    path = "/api/ingredients"
    tags: ClassVar[list[str]] = ["Ingredients"]

    # ---------------- Malts ----------------
    @get("/malts")
    async def list_malts(self, session: AsyncSession) -> list[MaltRead]:
        res = await session.execute(select(Malt).order_by(Malt.name.asc()))
        return [_with_supplier(MaltRead.model_validate(m), m) for m in res.scalars().all()]

    @post("/malts", status_code=HTTP_201_CREATED)
    async def create_malt(self, session: AsyncSession, data: MaltCreate) -> MaltRead:
        item = Malt(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Malz mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(Malt).where(Malt.id == item.id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(MaltRead.model_validate(reloaded), reloaded)

    @patch("/malts/{malt_id:int}")
    async def update_malt(
        self, session: AsyncSession, malt_id: int, data: MaltUpdate
    ) -> MaltRead:
        item = await session.get(Malt, malt_id)
        if item is None:
            raise NotFoundException(detail="Malz nicht gefunden.")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(item, k, v)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Malz mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(Malt).where(Malt.id == item.id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(MaltRead.model_validate(reloaded), reloaded)

    @delete("/malts/{malt_id:int}")
    async def delete_malt(self, session: AsyncSession, malt_id: int) -> None:
        item = await session.get(Malt, malt_id)
        if item is None:
            raise NotFoundException(detail="Malz nicht gefunden.")
        await session.delete(item)
        await session.flush()

    # ---------------- Hops ----------------
    @get("/hops")
    async def list_hops(self, session: AsyncSession) -> list[HopRead]:
        res = await session.execute(select(Hop).order_by(Hop.name.asc()))
        return [_with_supplier(HopRead.model_validate(h), h) for h in res.scalars().all()]

    @post("/hops", status_code=HTTP_201_CREATED)
    async def create_hop(self, session: AsyncSession, data: HopCreate) -> HopRead:
        item = Hop(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Hopfen mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(Hop).where(Hop.id == item.id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(HopRead.model_validate(reloaded), reloaded)

    @patch("/hops/{hop_id:int}")
    async def update_hop(self, session: AsyncSession, hop_id: int, data: HopUpdate) -> HopRead:
        item = await session.get(Hop, hop_id)
        if item is None:
            raise NotFoundException(detail="Hopfen nicht gefunden.")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(item, k, v)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Hopfen mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(Hop).where(Hop.id == item.id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(HopRead.model_validate(reloaded), reloaded)

    @delete("/hops/{hop_id:int}")
    async def delete_hop(self, session: AsyncSession, hop_id: int) -> None:
        item = await session.get(Hop, hop_id)
        if item is None:
            raise NotFoundException(detail="Hopfen nicht gefunden.")
        await session.delete(item)
        await session.flush()

    # ---------------- Yeasts ----------------
    @get("/yeasts")
    async def list_yeasts(self, session: AsyncSession) -> list[YeastRead]:
        res = await session.execute(select(Yeast).order_by(Yeast.name.asc()))
        return [_with_supplier(YeastRead.model_validate(y), y) for y in res.scalars().all()]

    @post("/yeasts", status_code=HTTP_201_CREATED)
    async def create_yeast(self, session: AsyncSession, data: YeastCreate) -> YeastRead:
        item = Yeast(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Eine Hefe mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(Yeast).where(Yeast.id == item.id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(YeastRead.model_validate(reloaded), reloaded)

    @patch("/yeasts/{yeast_id:int}")
    async def update_yeast(
        self, session: AsyncSession, yeast_id: int, data: YeastUpdate
    ) -> YeastRead:
        item = await session.get(Yeast, yeast_id)
        if item is None:
            raise NotFoundException(detail="Hefe nicht gefunden.")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(item, k, v)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Eine Hefe mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(Yeast).where(Yeast.id == item.id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(YeastRead.model_validate(reloaded), reloaded)

    @delete("/yeasts/{yeast_id:int}")
    async def delete_yeast(self, session: AsyncSession, yeast_id: int) -> None:
        item = await session.get(Yeast, yeast_id)
        if item is None:
            raise NotFoundException(detail="Hefe nicht gefunden.")
        await session.delete(item)
        await session.flush()

    # ---------------- Misc Ingredients ----------------
    @get("/misc")
    async def list_misc(self, session: AsyncSession) -> list[MiscIngredientRead]:
        res = await session.execute(select(MiscIngredient).order_by(MiscIngredient.name.asc()))
        return [_with_supplier(MiscIngredientRead.model_validate(m), m) for m in res.scalars().all()]

    @post("/misc", status_code=HTTP_201_CREATED)
    async def create_misc(
        self, session: AsyncSession, data: MiscIngredientCreate
    ) -> MiscIngredientRead:
        item = MiscIngredient(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Eine Zutat mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(MiscIngredient)
                .where(MiscIngredient.id == item.id)
                .execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(MiscIngredientRead.model_validate(reloaded), reloaded)

    @patch("/misc/{misc_id:int}")
    async def update_misc(
        self, session: AsyncSession, misc_id: int, data: MiscIngredientUpdate
    ) -> MiscIngredientRead:
        item = await session.get(MiscIngredient, misc_id)
        if item is None:
            raise NotFoundException(detail="Zutat nicht gefunden.")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(item, k, v)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Eine Zutat mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        reloaded = (
            await session.execute(
                select(MiscIngredient)
                .where(MiscIngredient.id == item.id)
                .execution_options(populate_existing=True)
            )
        ).scalar_one()
        return _with_supplier(MiscIngredientRead.model_validate(reloaded), reloaded)

    @delete("/misc/{misc_id:int}")
    async def delete_misc(self, session: AsyncSession, misc_id: int) -> None:
        item = await session.get(MiscIngredient, misc_id)
        if item is None:
            raise NotFoundException(detail="Zutat nicht gefunden.")
        await session.delete(item)
        await session.flush()

    # ---------------- Water Profiles ----------------
    @get("/water-profiles")
    async def list_water_profiles(self, session: AsyncSession) -> list[WaterProfileRead]:
        res = await session.execute(
            select(WaterProfile).order_by(WaterProfile.is_default.desc(), WaterProfile.name.asc())
        )
        return [_serialize_water_profile(wp) for wp in res.scalars().all()]

    @post("/water-profiles", status_code=HTTP_201_CREATED)
    async def create_water_profile(
        self, session: AsyncSession, data: WaterProfileCreate
    ) -> WaterProfileRead:
        if data.is_default:
            await session.execute(update(WaterProfile).values(is_default=False))
        item = WaterProfile(**data.model_dump())
        session.add(item)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Wasserprofil mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        await session.refresh(item)
        return _serialize_water_profile(item)

    @patch("/water-profiles/{profile_id:int}")
    async def update_water_profile(
        self, session: AsyncSession, profile_id: int, data: WaterProfileUpdate
    ) -> WaterProfileRead:
        item = await session.get(WaterProfile, profile_id)
        if item is None:
            raise NotFoundException(detail="Wasserprofil nicht gefunden.")
        updates = data.model_dump(exclude_unset=True)
        if updates.get("is_default"):
            await session.execute(
                update(WaterProfile).where(WaterProfile.id != profile_id).values(is_default=False)
            )
        for k, v in updates.items():
            setattr(item, k, v)
        try:
            await session.flush()
        except IntegrityError as exc:
            raise ClientException(
                detail="Ein Wasserprofil mit diesem Namen existiert bereits.",
                status_code=HTTP_409_CONFLICT,
            ) from exc
        await session.refresh(item)
        return _serialize_water_profile(item)

    @delete("/water-profiles/{profile_id:int}")
    async def delete_water_profile(self, session: AsyncSession, profile_id: int) -> None:
        item = await session.get(WaterProfile, profile_id)
        if item is None:
            raise NotFoundException(detail="Wasserprofil nicht gefunden.")
        await session.delete(item)
        await session.flush()

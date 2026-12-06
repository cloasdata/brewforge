"""Service layer for concrete brews including inventory deduction & promoting back to recipes."""

from __future__ import annotations

from litestar.exceptions import ClientException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import (
    Brew,
    BrewHop,
    BrewMalt,
    BrewMashStep,
    BrewMisc,
    BrewWaterAddition,
    BrewYeast,
    Equipment,
    Hop,
    Malt,
    MiscIngredient,
    Recipe,
    RecipeHop,
    RecipeMalt,
    RecipeMashStep,
    RecipeMisc,
    RecipeWaterAddition,
    RecipeYeast,
    WaterProfile,
    Yeast,
)
from brewforge.schemas.brew import BrewCreate, BrewDetailRead, BrewSummaryRead, BrewUpdate
from brewforge.services.calculation_service import compute_calculations
from brewforge.services.rating_guard import generate_lot_code


async def reload_brew(session: AsyncSession, brew_id: int) -> Brew:
    stmt = select(Brew).where(Brew.id == brew_id).execution_options(populate_existing=True)
    return (await session.execute(stmt)).scalar_one()


async def next_brew_number(session: AsyncSession) -> int:
    from brewforge.api.system import get_or_create_app_settings

    result = await session.execute(select(func.coalesce(func.max(Brew.brew_number), 0)))
    max_existing = int(result.scalar_one())
    app_settings = await get_or_create_app_settings(session)
    return max(max_existing + 1, int(app_settings.brew_number_start or 1))


async def validate_unique_brew_number(
    session: AsyncSession,
    brew_number: int,
    *,
    exclude_brew_id: int | None = None,
) -> None:
    """Ensure manually chosen brew numbers do not collide with existing brews."""
    stmt = select(Brew.id).where(Brew.brew_number == brew_number)
    if exclude_brew_id is not None:
        stmt = stmt.where(Brew.id != exclude_brew_id)
    existing_id = (await session.execute(stmt.limit(1))).scalar_one_or_none()
    if existing_id is not None:
        raise ClientException(
            status_code=409,
            detail=f"Sudnummer #{brew_number} ist bereits vergeben.",
        )


def to_brew_summary(brew: Brew) -> BrewSummaryRead:
    calc = compute_calculations(brew)
    return BrewSummaryRead(
        id=brew.id,
        brew_number=brew.brew_number,
        public_token=brew.public_token,
        is_public_profile=brew.is_public_profile,
        recipe_id=brew.recipe_id,
        recipe_name=brew.recipe.name if brew.recipe else None,
        name=brew.name,
        style=brew.style,
        label_image_url=brew.label_image_url,
        status=brew.status,  # type: ignore[arg-type]
        target_volume_l=brew.target_volume_l,
        og_plato=brew.measured_og_plato or calc.og_plato,
        ibu=calc.total_ibu,
        color_ebc=calc.color_ebc,
        color_ebc_min=calc.color_ebc_min,
        color_ebc_max=calc.color_ebc_max,
        abv_pct=calc.actual_abv_pct if calc.actual_abv_pct is not None else calc.expected_abv_pct,
        cost_per_liter_eur=calc.costs.cost_per_liter_eur,
        review_score=calc.review.score,
        brewed_at=brew.brewed_at,
        bottled_at=brew.bottled_at,
        rating=brew.rating,
        inventory_deducted=brew.inventory_deducted,
        equipment_name=brew.equipment.name if brew.equipment else None,
        created_at=brew.created_at,
        updated_at=brew.updated_at,
    )


def to_brew_detail(brew: Brew) -> BrewDetailRead:
    calc = compute_calculations(brew)
    return BrewDetailRead.model_validate(
        {
            **{col.key: getattr(brew, col.key) for col in Brew.__table__.columns},
            "recipe_name": brew.recipe.name if brew.recipe else None,
            "malts": brew.malts,
            "hops": brew.hops,
            "yeasts": brew.yeasts,
            "miscs": brew.miscs,
            "mash_steps": brew.mash_steps,
            "water_additions": brew.water_additions,
            "fermentation_entries": brew.fermentation_entries,
            "calculations": calc,
        }
    )


async def create_brew(session: AsyncSession, payload: BrewCreate) -> Brew:
    eq: Equipment | None = None
    if payload.equipment_id is not None:
        eq = await session.get(Equipment, payload.equipment_id)
    if eq is None:
        eq = (
            await session.execute(
                select(Equipment).order_by(Equipment.is_default.desc(), Equipment.id.asc()).limit(1)
            )
        ).scalar_one_or_none()

    wp: WaterProfile | None = None
    if payload.water_profile_id is not None:
        wp = await session.get(WaterProfile, payload.water_profile_id)
    if wp is None:
        wp = (
            await session.execute(
                select(WaterProfile)
                .order_by(WaterProfile.is_default.desc(), WaterProfile.id.asc())
                .limit(1)
            )
        ).scalar_one_or_none()

    if payload.brew_number is not None:
        await validate_unique_brew_number(session, payload.brew_number)
        brew_num = payload.brew_number
    else:
        brew_num = await next_brew_number(session)
    brew = Brew(
        brew_number=brew_num,
        bottle_lot_code=generate_lot_code(brew_num),
        recipe_id=payload.recipe_id,
        name=payload.name,
        style=payload.style,
        status="geplant",
        equipment_id=eq.id if eq else None,
        water_profile_id=wp.id if wp else None,
        secondary_water_profile_id=payload.secondary_water_profile_id,
        water_blend_ratio_pct=payload.water_blend_ratio_pct,
        water_description=payload.water_description,
        target_volume_l=payload.target_volume_l,
        og_mode=payload.og_mode,
        target_og_plato=payload.target_og_plato,
        ibu_mode=payload.ibu_mode,
        target_ibu=payload.target_ibu,
        boil_time_min=payload.boil_time_min,
        mash_water_ratio_l_per_kg=(
            payload.mash_water_ratio_l_per_kg
            if "mash_water_ratio_l_per_kg" in payload.model_fields_set or eq is None
            else eq.mash_water_ratio_l_per_kg
        ),
        mash_efficiency_pct=eq.mash_efficiency_pct if eq else 65.0,
        efficiency_mode=payload.efficiency_mode,
        lauter_method=(
            payload.lauter_method
            if "lauter_method" in payload.model_fields_set or eq is None
            else eq.lauter_method
        ),
        evaporation_rate_l_per_h=eq.evaporation_rate_l_per_h if eq else 3.0,
        trub_loss_l=eq.trub_loss_l if eq else 1.5,
        underlet_water_l=eq.underlet_water_l if eq else 0.0,
        grain_absorption_l_per_kg=eq.grain_absorption_l_per_kg if eq else 0.96,
        cooling_shrinkage_pct=eq.cooling_shrinkage_pct if eq else 4.0,
        whirlpool_isomerization_min=eq.whirlpool_isomerization_min if eq else 10.0,
        heating_rate_c_per_min=eq.heating_rate_c_per_min if eq else 1.0,
        energy_cost=eq.energy_cost_per_brew if eq else 4.5,
        target_co2_g_l=payload.target_co2_g_l,
        priming_agent=payload.priming_agent,
        fermentation_days=payload.fermentation_days,
        fermentation_temp_c=payload.fermentation_temp_c,
        maturation_days=payload.maturation_days,
        maturation_temp_c=payload.maturation_temp_c,
        brewed_at=payload.brewed_at,
        notes=payload.notes,
        mash_steps=[
            BrewMashStep(name="Einmaischen", step_type="einmaischen", temp_c=57.0, duration_min=0, sort_order=0),
            BrewMashStep(name="Maltoserast", step_type="temperatur", temp_c=63.0, duration_min=35, sort_order=1),
            BrewMashStep(name="Verzuckerungsrast", step_type="temperatur", temp_c=72.0, duration_min=20, sort_order=2),
            BrewMashStep(name="Abmaischen", step_type="temperatur", temp_c=78.0, duration_min=5, sort_order=3),
        ],
    )
    session.add(brew)
    await session.flush()
    return await reload_brew(session, brew.id)


async def update_brew(session: AsyncSession, brew: Brew, payload: BrewUpdate) -> Brew:
    update_data = payload.model_dump(exclude_unset=True)
    list_fields = {"malts", "hops", "yeasts", "miscs", "mash_steps", "water_additions"}

    if "brew_number" in update_data:
        new_num = update_data["brew_number"]
        if new_num is None:
            update_data.pop("brew_number")
        elif new_num != brew.brew_number:
            await validate_unique_brew_number(session, new_num, exclude_brew_id=brew.id)

    if "equipment_id" in update_data and update_data["equipment_id"] != brew.equipment_id:
        new_eq = (
            await session.get(Equipment, update_data["equipment_id"])
            if update_data["equipment_id"]
            else None
        )
        if new_eq:
            update_data.setdefault("mash_water_ratio_l_per_kg", new_eq.mash_water_ratio_l_per_kg)
            update_data.setdefault("mash_efficiency_pct", new_eq.mash_efficiency_pct)
            update_data.setdefault("lauter_method", new_eq.lauter_method)
            update_data.setdefault("evaporation_rate_l_per_h", new_eq.evaporation_rate_l_per_h)
            update_data.setdefault("trub_loss_l", new_eq.trub_loss_l)
            update_data.setdefault("underlet_water_l", new_eq.underlet_water_l)
            update_data.setdefault("grain_absorption_l_per_kg", new_eq.grain_absorption_l_per_kg)
            update_data.setdefault("cooling_shrinkage_pct", new_eq.cooling_shrinkage_pct)
            update_data.setdefault("whirlpool_isomerization_min", new_eq.whirlpool_isomerization_min)
            update_data.setdefault("heating_rate_c_per_min", new_eq.heating_rate_c_per_min)
            update_data.setdefault("energy_cost", new_eq.energy_cost_per_brew)

    for key, value in update_data.items():
        if key not in list_fields:
            setattr(brew, key, value)

    if "malts" in update_data and payload.malts is not None:
        brew.malts = [
            BrewMalt(
                malt_id=m.malt_id,
                name=m.name,
                category=m.category,
                share_pct=m.share_pct,
                amount_kg=m.amount_kg,
                color_ebc=m.color_ebc,
                color_ebc_min=m.color_ebc_min,
                color_ebc_max=m.color_ebc_max,
                extract_potential_pct=m.extract_potential_pct,
                max_share_pct=m.max_share_pct,
                price_per_kg=m.price_per_kg,
                mash_step_index=m.mash_step_index,
                sort_order=idx,
            )
            for idx, m in enumerate(payload.malts)
        ]

    if "hops" in update_data and payload.hops is not None:
        brew.hops = [
            BrewHop(
                hop_id=h.hop_id,
                name=h.name,
                alpha_acid_pct=h.alpha_acid_pct,
                alpha_acid_min=h.alpha_acid_min,
                alpha_acid_max=h.alpha_acid_max,
                hop_form=h.hop_form,
                amount_g=h.amount_g,
                ibu_share_pct=h.ibu_share_pct,
                dosage_g_per_l=h.dosage_g_per_l,
                use_ratio_dosage=h.use_ratio_dosage,
                boil_time_min=h.boil_time_min,
                whirlpool_temp_c=h.whirlpool_temp_c,
                addition_stage=h.addition_stage,
                dry_hop_days=h.dry_hop_days,
                aroma_notes=h.aroma_notes,
                price_per_100g=h.price_per_100g,
                sort_order=idx,
            )
            for idx, h in enumerate(payload.hops)
        ]

    if "yeasts" in update_data and payload.yeasts is not None:
        brew.yeasts = [
            BrewYeast(
                yeast_id=y.yeast_id,
                name=y.name,
                yeast_type=y.yeast_type,
                yeast_form=y.yeast_form,
                attenuation_pct=y.attenuation_pct,
                attenuation_min_pct=y.attenuation_min_pct,
                attenuation_max_pct=y.attenuation_max_pct,
                units=y.units,
                units_per_20l=y.units_per_20l,
                use_ratio_dosage=y.use_ratio_dosage,
                price_per_unit=y.price_per_unit,
                aroma_profile=y.aroma_profile,
                notes=y.notes,
            )
            for y in payload.yeasts
        ]

    if "miscs" in update_data and payload.miscs is not None:
        brew.miscs = [
            BrewMisc(
                misc_id=m.misc_id,
                name=m.name,
                category=m.category,
                unit=m.unit,
                amount=m.amount,
                amount_per_l=m.amount_per_l,
                use_ratio_dosage=m.use_ratio_dosage,
                addition_stage=m.addition_stage,
                addition_time_min=m.addition_time_min,
                extract_potential_pct=m.extract_potential_pct,
                color_ebc=m.color_ebc,
                price_per_unit=m.price_per_unit,
                notes=m.notes,
            )
            for m in payload.miscs
        ]

    if "mash_steps" in update_data and payload.mash_steps is not None:
        brew.mash_steps = [
            BrewMashStep(
                name=s.name,
                step_type=s.step_type,
                temp_c=s.temp_c,
                duration_min=s.duration_min,
                ramp_rate_c_per_min=s.ramp_rate_c_per_min,
                infusion_water_temp_c=s.infusion_water_temp_c,
                infusion_water_l_override=s.infusion_water_l_override,
                decoction_boil_min=s.decoction_boil_min,
                decoction_rest_temp_c=s.decoction_rest_temp_c,
                decoction_rest_min=s.decoction_rest_min,
                decoction_form=s.decoction_form,
                decoction_share_override_pct=s.decoction_share_override_pct,
                grain_share_pct=s.grain_share_pct,
                malt_target=s.malt_target,
                notes=s.notes,
                sort_order=idx,
            )
            for idx, s in enumerate(payload.mash_steps)
        ]
        # Keep mash_in_target_temp_c synchronized with the mash schedule's mash-in step
        first_mash_in = next(
            (s.temp_c for s in payload.mash_steps if s.step_type == "einmaischen"),
            payload.mash_steps[0].temp_c if payload.mash_steps else None,
        )
        if first_mash_in is not None:
            brew.mash_in_target_temp_c = first_mash_in

    if "water_additions" in update_data and payload.water_additions is not None:
        brew.water_additions = [
            BrewWaterAddition(
                agent=w.agent,
                amount=w.amount,
                amount_per_10l=w.amount_per_10l,
                use_ratio_dosage=w.use_ratio_dosage,
                target_water=w.target_water,
                notes=w.notes,
            )
            for w in payload.water_additions
        ]

    await session.flush()
    return await reload_brew(session, brew.id)


async def promote_brew_to_recipe(session: AsyncSession, brew: Brew) -> Recipe:
    """Saves a brew as a new recipe template in the recipe library."""
    recipe = Recipe(
        name=f"{brew.name} (aus Sud #{brew.brew_number})",
        style=brew.style,
        version="1.0",
        label_image_url=brew.label_image_url,
        description=f"Erstellt aus Sud #{brew.brew_number}",
        notes=brew.notes,
        equipment_id=brew.equipment_id,
        water_profile_id=brew.water_profile_id,
        secondary_water_profile_id=brew.secondary_water_profile_id,
        water_blend_ratio_pct=brew.water_blend_ratio_pct,
        water_description=brew.water_description,
        target_volume_l=brew.target_volume_l,
        og_mode=brew.og_mode,
        target_og_plato=brew.target_og_plato,
        ibu_mode=brew.ibu_mode,
        target_ibu=brew.target_ibu,
        ibu_formula=brew.ibu_formula,
        boil_time_min=brew.boil_time_min,
        mash_water_ratio_l_per_kg=brew.mash_water_ratio_l_per_kg,
        mash_efficiency_pct=brew.mash_efficiency_pct,
        efficiency_mode=brew.efficiency_mode,
        lauter_method=brew.lauter_method,
        evaporation_rate_l_per_h=brew.evaporation_rate_l_per_h,
        trub_loss_l=brew.trub_loss_l,
        underlet_water_l=brew.underlet_water_l,
        grain_absorption_l_per_kg=brew.grain_absorption_l_per_kg,
        cooling_shrinkage_pct=brew.cooling_shrinkage_pct,
        whirlpool_isomerization_min=brew.whirlpool_isomerization_min,
        heating_rate_c_per_min=brew.heating_rate_c_per_min,
        energy_cost=brew.energy_cost,
        target_co2_g_l=brew.target_co2_g_l,
        priming_agent=brew.priming_agent,
        carbonation_temp_c=brew.bottling_temp_c,
        fermentation_days=brew.fermentation_days,
        fermentation_temp_c=brew.fermentation_temp_c,
        maturation_days=brew.maturation_days,
        maturation_temp_c=brew.maturation_temp_c,
        grain_temp_c=brew.grain_temp_c,
        mash_in_target_temp_c=brew.mash_in_target_temp_c,
        malts=[
            RecipeMalt(
                malt_id=m.malt_id,
                name=m.name,
                category=m.category,
                share_pct=m.share_pct,
                amount_kg=m.amount_kg,
                color_ebc=m.color_ebc,
                color_ebc_min=m.color_ebc_min,
                color_ebc_max=m.color_ebc_max,
                extract_potential_pct=m.extract_potential_pct,
                max_share_pct=m.max_share_pct,
                price_per_kg=m.price_per_kg,
                mash_step_index=m.mash_step_index,
                sort_order=m.sort_order,
            )
            for m in brew.malts
        ],
        hops=[
            RecipeHop(
                hop_id=h.hop_id,
                name=h.name,
                alpha_acid_pct=h.alpha_acid_pct,
                alpha_acid_min=h.alpha_acid_min,
                alpha_acid_max=h.alpha_acid_max,
                hop_form=h.hop_form,
                amount_g=h.amount_g,
                ibu_share_pct=h.ibu_share_pct,
                dosage_g_per_l=h.dosage_g_per_l,
                use_ratio_dosage=h.use_ratio_dosage,
                boil_time_min=h.boil_time_min,
                whirlpool_temp_c=h.whirlpool_temp_c,
                addition_stage=h.addition_stage,
                dry_hop_days=h.dry_hop_days,
                aroma_notes=h.aroma_notes,
                price_per_100g=h.price_per_100g,
                sort_order=h.sort_order,
            )
            for h in brew.hops
        ],
        yeasts=[
            RecipeYeast(
                yeast_id=y.yeast_id,
                name=y.name,
                yeast_type=y.yeast_type,
                yeast_form=y.yeast_form,
                attenuation_pct=y.attenuation_pct,
                attenuation_min_pct=y.attenuation_min_pct,
                attenuation_max_pct=y.attenuation_max_pct,
                units=y.units,
                units_per_20l=y.units_per_20l,
                use_ratio_dosage=y.use_ratio_dosage,
                price_per_unit=y.price_per_unit,
                aroma_profile=y.aroma_profile,
                notes=y.notes,
            )
            for y in brew.yeasts
        ],
        miscs=[
            RecipeMisc(
                misc_id=m.misc_id,
                name=m.name,
                category=m.category,
                unit=m.unit,
                amount=m.amount,
                amount_per_l=m.amount_per_l,
                use_ratio_dosage=m.use_ratio_dosage,
                addition_stage=m.addition_stage,
                addition_time_min=m.addition_time_min,
                extract_potential_pct=m.extract_potential_pct,
                color_ebc=m.color_ebc,
                price_per_unit=m.price_per_unit,
                notes=m.notes,
            )
            for m in brew.miscs
        ],
        mash_steps=[
            RecipeMashStep(
                name=s.name,
                step_type=s.step_type,
                temp_c=s.temp_c,
                duration_min=s.duration_min,
                ramp_rate_c_per_min=s.ramp_rate_c_per_min,
                infusion_water_temp_c=s.infusion_water_temp_c,
                infusion_water_l_override=s.infusion_water_l_override,
                decoction_boil_min=s.decoction_boil_min,
                decoction_rest_temp_c=s.decoction_rest_temp_c,
                decoction_rest_min=s.decoction_rest_min,
                decoction_form=s.decoction_form,
                decoction_share_override_pct=s.decoction_share_override_pct,
                grain_share_pct=s.grain_share_pct,
                malt_target=s.malt_target,
                notes=s.notes,
                sort_order=s.sort_order,
            )
            for s in brew.mash_steps
        ],
        water_additions=[
            RecipeWaterAddition(
                agent=w.agent,
                amount=w.amount,
                amount_per_10l=w.amount_per_10l,
                use_ratio_dosage=w.use_ratio_dosage,
                target_water=w.target_water,
                notes=w.notes,
            )
            for w in brew.water_additions
        ],
    )
    session.add(recipe)
    await session.flush()
    brew.recipe_id = recipe.id
    await session.flush()
    stmt = select(Recipe).where(Recipe.id == recipe.id).execution_options(populate_existing=True)
    return (await session.execute(stmt)).scalar_one()


async def deduct_inventory_for_brew(session: AsyncSession, brew: Brew) -> Brew:
    """Deducts the calculated ingredient amounts of a brew from inventory once."""
    if brew.inventory_deducted:
        return brew

    calc = compute_calculations(brew)
    malt_amounts = {item.id: item.amount_kg for item in calc.malts if item.id is not None}
    hop_amounts = {item.id: item.amount_g for item in calc.hops if item.id is not None}
    yeast_amounts = {item.id: item.effective_units for item in calc.yeasts if item.id is not None}
    misc_amounts = {item.id: item.effective_amount for item in calc.miscs if item.id is not None}

    for bm in brew.malts:
        if bm.malt_id:
            malt = await session.get(Malt, bm.malt_id)
            if malt:
                malt.stock_kg = round(max(0.0, malt.stock_kg - malt_amounts.get(bm.id, 0.0)), 3)

    for bh in brew.hops:
        if bh.hop_id:
            hop = await session.get(Hop, bh.hop_id)
            if hop:
                hop.stock_g = round(max(0.0, hop.stock_g - hop_amounts.get(bh.id, bh.amount_g)), 1)

    for by in brew.yeasts:
        if by.yeast_id:
            yeast = await session.get(Yeast, by.yeast_id)
            if yeast:
                yeast.stock_units = round(
                    max(0.0, yeast.stock_units - yeast_amounts.get(by.id, by.units)), 2
                )

    for bmisc in brew.miscs:
        if bmisc.misc_id:
            misc = await session.get(MiscIngredient, bmisc.misc_id)
            if misc:
                misc.stock_amount = round(
                    max(0.0, misc.stock_amount - misc_amounts.get(bmisc.id, bmisc.amount)), 2
                )

    brew.inventory_deducted = True
    await session.flush()
    return await reload_brew(session, brew.id)

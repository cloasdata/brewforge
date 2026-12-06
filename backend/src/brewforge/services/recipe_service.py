"""Service layer for normalized recipes (CRUD, cloning, deriving a brew from a recipe)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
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
from brewforge.schemas.recipe import (
    CreateBrewFromRecipeRequest,
    LinkedBrewMini,
    RecipeCreate,
    RecipeDetailRead,
    RecipeSummaryRead,
    RecipeUpdate,
)
from brewforge.services.calculation_service import compute_calculations


async def reload_recipe(session: AsyncSession, recipe_id: int) -> Recipe:
    stmt = select(Recipe).where(Recipe.id == recipe_id).execution_options(populate_existing=True)
    return (await session.execute(stmt)).scalar_one()


def to_recipe_summary(recipe: Recipe) -> RecipeSummaryRead:
    calc = compute_calculations(recipe)
    return RecipeSummaryRead(
        id=recipe.id,
        name=recipe.name,
        style=recipe.style,
        version=recipe.version,
        is_locked=recipe.is_locked,
        label_image_url=recipe.label_image_url,
        description=recipe.description,
        target_volume_l=recipe.target_volume_l,
        og_mode=recipe.og_mode,  # type: ignore[arg-type]
        og_plato=calc.og_plato,
        ibu_mode=recipe.ibu_mode,  # type: ignore[arg-type]
        ibu=calc.total_ibu,
        color_ebc=calc.color_ebc,
        color_ebc_min=calc.color_ebc_min,
        color_ebc_max=calc.color_ebc_max,
        abv_pct=calc.expected_abv_pct,
        review_score=calc.review.score,
        review_status=calc.review.status,
        brew_count=len(recipe.brews),
        created_at=recipe.created_at,
        updated_at=recipe.updated_at,
    )


def to_recipe_detail(recipe: Recipe) -> RecipeDetailRead:
    calc = compute_calculations(recipe)
    return RecipeDetailRead.model_validate(
        {
            **{col.key: getattr(recipe, col.key) for col in Recipe.__table__.columns},
            "malts": recipe.malts,
            "hops": recipe.hops,
            "yeasts": recipe.yeasts,
            "miscs": recipe.miscs,
            "mash_steps": recipe.mash_steps,
            "water_additions": recipe.water_additions,
            "brews": [
                LinkedBrewMini(
                    id=b.id,
                    brew_number=b.brew_number,
                    name=b.name,
                    status=b.status,
                    target_volume_l=b.target_volume_l,
                    brewed_at=b.brewed_at,
                    rating=b.rating,
                )
                for b in recipe.brews
            ],
            "calculations": calc,
        }
    )


async def create_recipe(session: AsyncSession, payload: RecipeCreate) -> Recipe:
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

    recipe = Recipe(
        name=payload.name,
        style=payload.style,
        version=payload.version,
        description=payload.description,
        notes=payload.notes,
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
        carbonation_temp_c=payload.carbonation_temp_c,
        fermentation_days=payload.fermentation_days,
        fermentation_temp_c=payload.fermentation_temp_c,
        maturation_days=payload.maturation_days,
        maturation_temp_c=payload.maturation_temp_c,
        mash_steps=[
            RecipeMashStep(
                name="Einmaischen",
                step_type="einmaischen",
                temp_c=57.0,
                duration_min=0,
                notes="Malz klumpenfrei einrühren",
                sort_order=0,
            ),
            RecipeMashStep(
                name="Maltoserast",
                step_type="temperatur",
                temp_c=63.0,
                duration_min=35,
                notes="Beta-Amylase (vergärbare Zucker)",
                sort_order=1,
            ),
            RecipeMashStep(
                name="Verzuckerungsrast",
                step_type="temperatur",
                temp_c=72.0,
                duration_min=20,
                notes="Alpha-Amylase – Jodprobe am Ende!",
                sort_order=2,
            ),
            RecipeMashStep(
                name="Abmaischen",
                step_type="temperatur",
                temp_c=78.0,
                duration_min=5,
                notes="Läuterruhe 10–15 min vor dem Abläutern",
                sort_order=3,
            ),
        ],
    )
    session.add(recipe)
    await session.flush()
    return await reload_recipe(session, recipe.id)


async def update_recipe(session: AsyncSession, recipe: Recipe, payload: RecipeUpdate) -> Recipe:
    update_data = payload.model_dump(exclude_unset=True)
    list_fields = {"malts", "hops", "yeasts", "miscs", "mash_steps", "water_additions"}

    # If equipment changed (and no explicit values were overridden), adopt equipment defaults
    if "equipment_id" in update_data and update_data["equipment_id"] != recipe.equipment_id:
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
            setattr(recipe, key, value)

    if "malts" in update_data and payload.malts is not None:
        recipe.malts = [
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
                sort_order=idx,
            )
            for idx, m in enumerate(payload.malts)
        ]

    if "hops" in update_data and payload.hops is not None:
        recipe.hops = [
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
                sort_order=idx,
            )
            for idx, h in enumerate(payload.hops)
        ]

    if "yeasts" in update_data and payload.yeasts is not None:
        recipe.yeasts = [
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
            for y in payload.yeasts
        ]

    if "miscs" in update_data and payload.miscs is not None:
        recipe.miscs = [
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
            for m in payload.miscs
        ]

    if "mash_steps" in update_data and payload.mash_steps is not None:
        recipe.mash_steps = [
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
            recipe.mash_in_target_temp_c = first_mash_in

    if "water_additions" in update_data and payload.water_additions is not None:
        recipe.water_additions = [
            RecipeWaterAddition(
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
    return await reload_recipe(session, recipe.id)


async def clone_recipe(session: AsyncSession, source: Recipe) -> Recipe:
    cloned = Recipe(
        name=f"{source.name} (Kopie)",
        style=source.style,
        version="1.0",
        is_locked=False,
        label_image_url=source.label_image_url,
        description=source.description,
        notes=source.notes,
        equipment_id=source.equipment_id,
        water_profile_id=source.water_profile_id,
        secondary_water_profile_id=source.secondary_water_profile_id,
        water_blend_ratio_pct=source.water_blend_ratio_pct,
        water_description=source.water_description,
        target_volume_l=source.target_volume_l,
        og_mode=source.og_mode,
        target_og_plato=source.target_og_plato,
        ibu_mode=source.ibu_mode,
        target_ibu=source.target_ibu,
        ibu_formula=source.ibu_formula,
        boil_time_min=source.boil_time_min,
        mash_water_ratio_l_per_kg=source.mash_water_ratio_l_per_kg,
        mash_efficiency_pct=source.mash_efficiency_pct,
        efficiency_mode=source.efficiency_mode,
        lauter_method=source.lauter_method,
        evaporation_rate_l_per_h=source.evaporation_rate_l_per_h,
        trub_loss_l=source.trub_loss_l,
        underlet_water_l=source.underlet_water_l,
        grain_absorption_l_per_kg=source.grain_absorption_l_per_kg,
        cooling_shrinkage_pct=source.cooling_shrinkage_pct,
        whirlpool_isomerization_min=source.whirlpool_isomerization_min,
        heating_rate_c_per_min=source.heating_rate_c_per_min,
        energy_cost=source.energy_cost,
        target_co2_g_l=source.target_co2_g_l,
        priming_agent=source.priming_agent,
        carbonation_temp_c=source.carbonation_temp_c,
        fermentation_days=source.fermentation_days,
        fermentation_temp_c=source.fermentation_temp_c,
        maturation_days=source.maturation_days,
        maturation_temp_c=source.maturation_temp_c,
        grain_temp_c=source.grain_temp_c,
        mash_in_target_temp_c=source.mash_in_target_temp_c,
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
            for m in source.malts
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
            for h in source.hops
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
            for y in source.yeasts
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
            for m in source.miscs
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
            for s in source.mash_steps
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
            for w in source.water_additions
        ],
    )
    session.add(cloned)
    await session.flush()
    return await reload_recipe(session, cloned.id)


async def create_brew_from_recipe(
    session: AsyncSession,
    recipe: Recipe,
    req: CreateBrewFromRecipeRequest,
) -> Brew:
    """Creates a new numbered brew from a recipe – including volume scaling & planned date."""
    from brewforge.services.brew_service import next_brew_number, validate_unique_brew_number
    from brewforge.services.rating_guard import generate_lot_code

    if req.brew_number is not None:
        await validate_unique_brew_number(session, req.brew_number)
        next_num = req.brew_number
    else:
        next_num = await next_brew_number(session)
    eq_id = req.equipment_id if req.equipment_id is not None else recipe.equipment_id
    eq = await session.get(Equipment, eq_id) if eq_id else None
    wp_id = req.water_profile_id if req.water_profile_id is not None else recipe.water_profile_id

    target_vol = req.target_volume_l if req.target_volume_l is not None else recipe.target_volume_l
    scale = target_vol / max(0.1, recipe.target_volume_l)

    brew = Brew(
        brew_number=next_num,
        bottle_lot_code=generate_lot_code(next_num),
        recipe_id=recipe.id,
        name=req.name or recipe.name,
        style=recipe.style,
        label_image_url=recipe.label_image_url,
        status="geplant",
        brewed_at=req.brewed_at,
        equipment_id=eq_id,
        water_profile_id=wp_id,
        secondary_water_profile_id=recipe.secondary_water_profile_id,
        water_blend_ratio_pct=recipe.water_blend_ratio_pct,
        water_description=recipe.water_description,
        target_volume_l=target_vol,
        og_mode=recipe.og_mode,
        target_og_plato=recipe.target_og_plato,
        ibu_mode=recipe.ibu_mode,
        target_ibu=recipe.target_ibu,
        ibu_formula=recipe.ibu_formula,
        boil_time_min=recipe.boil_time_min,
        mash_water_ratio_l_per_kg=(
            eq.mash_water_ratio_l_per_kg
            if eq is not None and req.equipment_id is not None and req.equipment_id != recipe.equipment_id
            else recipe.mash_water_ratio_l_per_kg
        ),
        mash_efficiency_pct=eq.mash_efficiency_pct if eq else recipe.mash_efficiency_pct,
        efficiency_mode=recipe.efficiency_mode,
        lauter_method=(
            eq.lauter_method
            if eq is not None and req.equipment_id is not None and req.equipment_id != recipe.equipment_id
            else recipe.lauter_method
        ),
        evaporation_rate_l_per_h=eq.evaporation_rate_l_per_h if eq else recipe.evaporation_rate_l_per_h,
        trub_loss_l=eq.trub_loss_l if eq else recipe.trub_loss_l,
        underlet_water_l=eq.underlet_water_l if eq else recipe.underlet_water_l,
        grain_absorption_l_per_kg=eq.grain_absorption_l_per_kg if eq else recipe.grain_absorption_l_per_kg,
        cooling_shrinkage_pct=eq.cooling_shrinkage_pct if eq else recipe.cooling_shrinkage_pct,
        whirlpool_isomerization_min=eq.whirlpool_isomerization_min if eq else recipe.whirlpool_isomerization_min,
        heating_rate_c_per_min=eq.heating_rate_c_per_min if eq else recipe.heating_rate_c_per_min,
        energy_cost=eq.energy_cost_per_brew if eq else recipe.energy_cost,
        target_co2_g_l=recipe.target_co2_g_l,
        priming_agent=recipe.priming_agent,
        bottling_temp_c=recipe.carbonation_temp_c,
        fermentation_days=recipe.fermentation_days,
        fermentation_temp_c=recipe.fermentation_temp_c,
        maturation_days=recipe.maturation_days,
        maturation_temp_c=recipe.maturation_temp_c,
        grain_temp_c=recipe.grain_temp_c,
        mash_in_target_temp_c=recipe.mash_in_target_temp_c,
        notes=recipe.notes,
        malts=[
            BrewMalt(
                malt_id=m.malt_id,
                name=m.name,
                category=m.category,
                share_pct=m.share_pct,
                amount_kg=round(m.amount_kg * scale, 3),
                color_ebc=m.color_ebc,
                color_ebc_min=m.color_ebc_min,
                color_ebc_max=m.color_ebc_max,
                extract_potential_pct=m.extract_potential_pct,
                max_share_pct=m.max_share_pct,
                price_per_kg=m.price_per_kg,
                mash_step_index=m.mash_step_index,
                sort_order=m.sort_order,
            )
            for m in recipe.malts
        ],
        hops=[
            BrewHop(
                hop_id=h.hop_id,
                name=h.name,
                alpha_acid_pct=h.alpha_acid_pct,
                alpha_acid_min=h.alpha_acid_min,
                alpha_acid_max=h.alpha_acid_max,
                hop_form=h.hop_form,
                amount_g=round(h.amount_g * scale, 1),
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
            for h in recipe.hops
        ],
        yeasts=[
            BrewYeast(
                yeast_id=y.yeast_id,
                name=y.name,
                yeast_type=y.yeast_type,
                yeast_form=y.yeast_form,
                attenuation_pct=y.attenuation_pct,
                attenuation_min_pct=y.attenuation_min_pct,
                attenuation_max_pct=y.attenuation_max_pct,
                units=round(y.units * scale, 2),
                units_per_20l=y.units_per_20l,
                use_ratio_dosage=y.use_ratio_dosage,
                price_per_unit=y.price_per_unit,
                aroma_profile=y.aroma_profile,
                notes=y.notes,
            )
            for y in recipe.yeasts
        ],
        miscs=[
            BrewMisc(
                misc_id=m.misc_id,
                name=m.name,
                category=m.category,
                unit=m.unit,
                amount=round(m.amount * scale, 2),
                amount_per_l=m.amount_per_l,
                use_ratio_dosage=m.use_ratio_dosage,
                addition_stage=m.addition_stage,
                addition_time_min=m.addition_time_min,
                extract_potential_pct=m.extract_potential_pct,
                color_ebc=m.color_ebc,
                price_per_unit=m.price_per_unit,
                notes=m.notes,
            )
            for m in recipe.miscs
        ],
        mash_steps=[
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
                sort_order=s.sort_order,
            )
            for s in recipe.mash_steps
        ],
        water_additions=[
            BrewWaterAddition(
                agent=w.agent,
                amount=round(w.amount * scale, 2),
                amount_per_10l=w.amount_per_10l,
                use_ratio_dosage=w.use_ratio_dosage,
                target_water=w.target_water,
                notes=w.notes,
            )
            for w in recipe.water_additions
        ],
    )
    session.add(brew)
    await session.flush()
    stmt = select(Brew).where(Brew.id == brew.id).execution_options(populate_existing=True)
    return (await session.execute(stmt)).scalar_one()


def export_recipe_dict(recipe: Recipe) -> dict[str, Any]:
    """Exports a recipe as a portable `.brewforge.json` interchange format (v1)."""
    return {
        "format": "brewforge-recipe",
        "schema_version": 1,
        "exported_at": datetime.now(UTC).isoformat(),
        "recipe": {
            "name": recipe.name,
            "style": recipe.style,
            "version": recipe.version,
            "description": recipe.description,
            "notes": recipe.notes,
            "label_image_url": recipe.label_image_url,
            "target_volume_l": recipe.target_volume_l,
            "og_mode": recipe.og_mode,
            "target_og_plato": recipe.target_og_plato,
            "ibu_mode": recipe.ibu_mode,
            "target_ibu": recipe.target_ibu,
            "ibu_formula": recipe.ibu_formula,
            "boil_time_min": recipe.boil_time_min,
            "mash_water_ratio_l_per_kg": recipe.mash_water_ratio_l_per_kg,
            "mash_efficiency_pct": recipe.mash_efficiency_pct,
            "efficiency_mode": recipe.efficiency_mode,
            "lauter_method": recipe.lauter_method,
            "evaporation_rate_l_per_h": recipe.evaporation_rate_l_per_h,
            "trub_loss_l": recipe.trub_loss_l,
            "underlet_water_l": recipe.underlet_water_l,
            "grain_absorption_l_per_kg": recipe.grain_absorption_l_per_kg,
            "cooling_shrinkage_pct": recipe.cooling_shrinkage_pct,
            "whirlpool_isomerization_min": recipe.whirlpool_isomerization_min,
            "heating_rate_c_per_min": recipe.heating_rate_c_per_min,
            "energy_cost": recipe.energy_cost,
            "target_co2_g_l": recipe.target_co2_g_l,
            "priming_agent": recipe.priming_agent,
            "carbonation_temp_c": recipe.carbonation_temp_c,
            "fermentation_days": recipe.fermentation_days,
            "fermentation_temp_c": recipe.fermentation_temp_c,
            "maturation_days": recipe.maturation_days,
            "maturation_temp_c": recipe.maturation_temp_c,
            "water_blend_ratio_pct": recipe.water_blend_ratio_pct,
            "water_description": recipe.water_description,
            "grain_temp_c": recipe.grain_temp_c,
            "mash_in_target_temp_c": recipe.mash_in_target_temp_c,
            "malts": [
                {
                    "name": m.name,
                    "category": m.category,
                    "share_pct": m.share_pct,
                    "amount_kg": m.amount_kg,
                    "color_ebc": m.color_ebc,
                    "color_ebc_min": m.color_ebc_min,
                    "color_ebc_max": m.color_ebc_max,
                    "extract_potential_pct": m.extract_potential_pct,
                    "max_share_pct": m.max_share_pct,
                    "price_per_kg": m.price_per_kg,
                    "mash_step_index": m.mash_step_index,
                    "sort_order": m.sort_order,
                }
                for m in recipe.malts
            ],
            "hops": [
                {
                    "name": h.name,
                    "alpha_acid_pct": h.alpha_acid_pct,
                    "alpha_acid_min": h.alpha_acid_min,
                    "alpha_acid_max": h.alpha_acid_max,
                    "hop_form": h.hop_form,
                    "amount_g": h.amount_g,
                    "ibu_share_pct": h.ibu_share_pct,
                    "dosage_g_per_l": h.dosage_g_per_l,
                    "use_ratio_dosage": h.use_ratio_dosage,
                    "boil_time_min": h.boil_time_min,
                    "whirlpool_temp_c": h.whirlpool_temp_c,
                    "addition_stage": h.addition_stage,
                    "dry_hop_days": h.dry_hop_days,
                    "aroma_notes": h.aroma_notes,
                    "price_per_100g": h.price_per_100g,
                    "sort_order": h.sort_order,
                }
                for h in recipe.hops
            ],
            "yeasts": [
                {
                    "name": y.name,
                    "yeast_type": y.yeast_type,
                    "yeast_form": y.yeast_form,
                    "attenuation_pct": y.attenuation_pct,
                    "attenuation_min_pct": y.attenuation_min_pct,
                    "attenuation_max_pct": y.attenuation_max_pct,
                    "units": y.units,
                    "units_per_20l": y.units_per_20l,
                    "use_ratio_dosage": y.use_ratio_dosage,
                    "price_per_unit": y.price_per_unit,
                    "aroma_profile": y.aroma_profile,
                    "notes": y.notes,
                }
                for y in recipe.yeasts
            ],
            "miscs": [
                {
                    "name": m.name,
                    "category": m.category,
                    "unit": m.unit,
                    "amount": m.amount,
                    "amount_per_l": m.amount_per_l,
                    "use_ratio_dosage": m.use_ratio_dosage,
                    "addition_stage": m.addition_stage,
                    "addition_time_min": m.addition_time_min,
                    "extract_potential_pct": m.extract_potential_pct,
                    "color_ebc": m.color_ebc,
                    "price_per_unit": m.price_per_unit,
                    "notes": m.notes,
                }
                for m in recipe.miscs
            ],
            "mash_steps": [
                {
                    "name": s.name,
                    "step_type": s.step_type,
                    "temp_c": s.temp_c,
                    "duration_min": s.duration_min,
                    "ramp_rate_c_per_min": s.ramp_rate_c_per_min,
                    "infusion_water_temp_c": s.infusion_water_temp_c,
                    "infusion_water_l_override": s.infusion_water_l_override,
                    "decoction_boil_min": s.decoction_boil_min,
                    "decoction_rest_temp_c": s.decoction_rest_temp_c,
                    "decoction_rest_min": s.decoction_rest_min,
                    "decoction_form": s.decoction_form,
                    "decoction_share_override_pct": s.decoction_share_override_pct,
                    "grain_share_pct": s.grain_share_pct,
                    "malt_target": s.malt_target,
                    "notes": s.notes,
                    "sort_order": s.sort_order,
                }
                for s in recipe.mash_steps
            ],
            "water_additions": [
                {
                    "agent": w.agent,
                    "amount": w.amount,
                    "amount_per_10l": w.amount_per_10l,
                    "use_ratio_dosage": w.use_ratio_dosage,
                    "target_water": w.target_water,
                    "notes": w.notes,
                }
                for w in recipe.water_additions
            ],
        },
    }


async def import_recipe_dict(session: AsyncSession, payload: dict[str, Any]) -> Recipe:
    """Imports a recipe from `.brewforge.json` and links matching ingredients from inventory."""
    raw = payload.get("recipe", payload)
    if not isinstance(raw, dict) or not str(raw.get("name", "")).strip():
        raise ValueError("Ungültiges Rezept-JSON: 'name' fehlt.")

    eq = (
        await session.execute(
            select(Equipment).order_by(Equipment.is_default.desc(), Equipment.id.asc()).limit(1)
        )
    ).scalar_one_or_none()
    wp = (
        await session.execute(
            select(WaterProfile).order_by(WaterProfile.is_default.desc(), WaterProfile.id.asc()).limit(1)
        )
    ).scalar_one_or_none()

    # Index existing ingredients by name for automatic inventory linking
    malt_map = {m.name.lower(): m.id for m in (await session.execute(select(Malt))).scalars().all()}
    hop_map = {h.name.lower(): h.id for h in (await session.execute(select(Hop))).scalars().all()}
    yeast_map = {y.name.lower(): y.id for y in (await session.execute(select(Yeast))).scalars().all()}
    misc_map = {
        m.name.lower(): m.id for m in (await session.execute(select(MiscIngredient))).scalars().all()
    }

    recipe = Recipe(
        name=str(raw["name"]).strip()[:160],
        style=str(raw.get("style", ""))[:120],
        version=str(raw.get("version", "1.0"))[:30],
        is_locked=False,
        label_image_url=str(raw.get("label_image_url", "")),
        description=str(raw.get("description", "")),
        notes=str(raw.get("notes", "")),
        equipment_id=eq.id if eq else None,
        water_profile_id=wp.id if wp else None,
        target_volume_l=float(raw.get("target_volume_l", 20.0)),
        og_mode=str(raw.get("og_mode", "target_og")),
        target_og_plato=float(raw.get("target_og_plato", 12.5)),
        ibu_mode=str(raw.get("ibu_mode", "target_ibu")),
        target_ibu=float(raw.get("target_ibu", 28.0)),
        ibu_formula=str(raw.get("ibu_formula", "tinseth")),
        boil_time_min=int(raw.get("boil_time_min", 60)),
        mash_water_ratio_l_per_kg=float(raw.get("mash_water_ratio_l_per_kg", 3.5)),
        mash_efficiency_pct=float(raw.get("mash_efficiency_pct", eq.mash_efficiency_pct if eq else 65.0)),
        efficiency_mode=str(raw.get("efficiency_mode", "manual")),
        lauter_method=str(raw.get("lauter_method", eq.lauter_method if eq else "fly_sparge")),
        evaporation_rate_l_per_h=float(
            raw.get("evaporation_rate_l_per_h", eq.evaporation_rate_l_per_h if eq else 3.0)
        ),
        trub_loss_l=float(raw.get("trub_loss_l", eq.trub_loss_l if eq else 1.5)),
        underlet_water_l=float(raw.get("underlet_water_l", eq.underlet_water_l if eq else 0.0)),
        grain_absorption_l_per_kg=float(
            raw.get("grain_absorption_l_per_kg", eq.grain_absorption_l_per_kg if eq else 0.96)
        ),
        cooling_shrinkage_pct=float(raw.get("cooling_shrinkage_pct", 4.0)),
        whirlpool_isomerization_min=float(raw.get("whirlpool_isomerization_min", 10.0)),
        heating_rate_c_per_min=float(raw.get("heating_rate_c_per_min", 1.0)),
        energy_cost=float(raw.get("energy_cost", eq.energy_cost_per_brew if eq else 4.5)),
        target_co2_g_l=float(raw.get("target_co2_g_l", 5.0)),
        priming_agent=str(raw.get("priming_agent", "haushaltszucker")),
        carbonation_temp_c=float(raw.get("carbonation_temp_c", 20.0)),
        fermentation_days=(
            int(raw["fermentation_days"]) if raw.get("fermentation_days") is not None else None
        ),
        fermentation_temp_c=(
            float(raw["fermentation_temp_c"]) if raw.get("fermentation_temp_c") is not None else None
        ),
        maturation_days=(
            int(raw["maturation_days"]) if raw.get("maturation_days") is not None else None
        ),
        maturation_temp_c=(
            float(raw["maturation_temp_c"]) if raw.get("maturation_temp_c") is not None else None
        ),
        water_blend_ratio_pct=float(raw.get("water_blend_ratio_pct", 0.0)),
        water_description=str(raw.get("water_description", ""))[:240],
        grain_temp_c=float(raw.get("grain_temp_c", 20.0)),
        mash_in_target_temp_c=float(raw.get("mash_in_target_temp_c", 57.0)),
        malts=[
            RecipeMalt(
                malt_id=malt_map.get(str(m.get("name", "")).lower()),
                name=str(m.get("name", "Malz")),
                category=str(m.get("category", "Basismalz")),
                share_pct=float(m.get("share_pct", 100.0)),
                amount_kg=float(m.get("amount_kg", 4.0)),
                color_ebc=float(m.get("color_ebc", 3.5)),
                color_ebc_min=m.get("color_ebc_min"),
                color_ebc_max=m.get("color_ebc_max"),
                extract_potential_pct=float(m.get("extract_potential_pct", 80.0)),
                max_share_pct=float(m.get("max_share_pct", 100.0)),
                price_per_kg=float(m.get("price_per_kg", 2.8)),
                mash_step_index=m.get("mash_step_index"),
                sort_order=idx,
            )
            for idx, m in enumerate(raw.get("malts", []))
        ],
        hops=[
            RecipeHop(
                hop_id=hop_map.get(str(h.get("name", "")).lower()),
                name=str(h.get("name", "Hopfen")),
                alpha_acid_pct=float(h.get("alpha_acid_pct", 6.0)),
                alpha_acid_min=h.get("alpha_acid_min"),
                alpha_acid_max=h.get("alpha_acid_max"),
                hop_form=str(h.get("hop_form", "Pellets")),
                amount_g=float(h.get("amount_g", 20.0)),
                ibu_share_pct=float(h.get("ibu_share_pct", 100.0)),
                dosage_g_per_l=float(h.get("dosage_g_per_l", 1.0)),
                use_ratio_dosage=bool(h.get("use_ratio_dosage", False)),
                boil_time_min=int(h.get("boil_time_min", 60)),
                whirlpool_temp_c=h.get("whirlpool_temp_c", 80.0),
                addition_stage=str(h.get("addition_stage", "kochen")),
                dry_hop_days=h.get("dry_hop_days"),
                aroma_notes=str(h.get("aroma_notes", "")),
                price_per_100g=float(h.get("price_per_100g", 5.5)),
                sort_order=idx,
            )
            for idx, h in enumerate(raw.get("hops", []))
        ],
        yeasts=[
            RecipeYeast(
                yeast_id=yeast_map.get(str(y.get("name", "")).lower()),
                name=str(y.get("name", "Hefe")),
                yeast_type=str(y.get("yeast_type", "Obergärig")),
                yeast_form=str(y.get("yeast_form", "Trocken")),
                attenuation_pct=float(y.get("attenuation_pct", 78.0)),
                attenuation_min_pct=y.get("attenuation_min_pct"),
                attenuation_max_pct=y.get("attenuation_max_pct"),
                units=float(y.get("units", 1.0)),
                units_per_20l=float(y.get("units_per_20l", 1.0)),
                use_ratio_dosage=bool(y.get("use_ratio_dosage", True)),
                price_per_unit=float(y.get("price_per_unit", 4.5)),
                aroma_profile=str(y.get("aroma_profile", ""))[:240],
                notes=str(y.get("notes", "")),
            )
            for y in raw.get("yeasts", [])
        ],
        miscs=[
            RecipeMisc(
                misc_id=misc_map.get(str(m.get("name", "")).lower()),
                name=str(m.get("name", "Zutat")),
                category=str(m.get("category", "Sonstiges")),
                unit=str(m.get("unit", "g")),
                amount=float(m.get("amount", 0.0)),
                amount_per_l=float(m.get("amount_per_l", 0.0)),
                use_ratio_dosage=bool(m.get("use_ratio_dosage", False)),
                addition_stage=str(m.get("addition_stage", "kochen")),
                addition_time_min=int(m.get("addition_time_min", 10)),
                extract_potential_pct=float(m.get("extract_potential_pct", 0.0)),
                color_ebc=float(m.get("color_ebc", 0.0)),
                price_per_unit=float(m.get("price_per_unit", 0.0)),
                notes=str(m.get("notes", "")),
            )
            for m in raw.get("miscs", [])
        ],
        mash_steps=[
            RecipeMashStep(
                name=str(s.get("name", "Rast")),
                step_type=str(s.get("step_type", "temperatur")),
                temp_c=float(s.get("temp_c", 63.0)),
                duration_min=int(s.get("duration_min", 30)),
                ramp_rate_c_per_min=s.get("ramp_rate_c_per_min"),
                infusion_water_temp_c=s.get("infusion_water_temp_c", 98.0),
                infusion_water_l_override=s.get("infusion_water_l_override"),
                decoction_boil_min=s.get("decoction_boil_min", 15),
                decoction_rest_temp_c=s.get("decoction_rest_temp_c"),
                decoction_rest_min=s.get("decoction_rest_min"),
                decoction_form=str(s.get("decoction_form", "dickmaische")),
                decoction_share_override_pct=s.get("decoction_share_override_pct"),
                grain_share_pct=s.get("grain_share_pct"),
                malt_target=str(s.get("malt_target", "hauptmaische")),
                notes=str(s.get("notes", "")),
                sort_order=idx,
            )
            for idx, s in enumerate(raw.get("mash_steps", []))
        ],
        water_additions=[
            RecipeWaterAddition(
                agent=str(w.get("agent", "milchsaeure_80")),
                amount=float(w.get("amount", 0.0)),
                amount_per_10l=float(w.get("amount_per_10l", 0.0)),
                use_ratio_dosage=bool(w.get("use_ratio_dosage", False)),
                target_water=str(w.get("target_water", "gesamt")),
                notes=str(w.get("notes", "")),
            )
            for w in raw.get("water_additions", [])
        ],
    )
    session.add(recipe)
    await session.flush()
    return await reload_recipe(session, recipe.id)

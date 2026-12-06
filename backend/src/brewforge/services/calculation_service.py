"""Shared calculation orchestration for normalized recipes (Recipe) and brews (Brew)."""

from __future__ import annotations

from brewforge.models import Brew, Recipe
from brewforge.schemas.calculations import (
    BrewCalculationsSchema,
    BrewDayLiveSummarySchema,
    BrewingReviewSchema,
    CarbonationSchema,
    CostBreakdownSchema,
    EfficiencyModelSchema,
    EnergyEstimateSchema,
    FermentationPlanSchema,
    FermentationPointSchema,
    HopCalculationItem,
    MaltCalculationItem,
    MashStepCalculationItem,
    MashTemperaturePointSchema,
    MiscCalculationItem,
    ReviewFindingSchema,
    VolumeTimelinePointSchema,
    WaterAdditionCalculationItem,
    WaterBalanceSchema,
    WaterChemistrySchema,
    YeastCalculationItem,
)
from brewforge.services import brewing_math as bm
from brewforge.services.brewing_review import run_brewing_review


def _effective_misc_amount(item: object, target_volume_l: float) -> float:
    use_ratio = bool(getattr(item, "use_ratio_dosage", False))
    if use_ratio:
        return round(float(getattr(item, "amount_per_l", 0.0)) * target_volume_l, 2)
    return float(getattr(item, "amount", 0.0))


def _misc_sugar_extract_kg(miscs: list[object], target_volume_l: float) -> float:
    total_kg = 0.0
    for item in miscs:
        pot = float(getattr(item, "extract_potential_pct", 0.0))
        amt = _effective_misc_amount(item, target_volume_l)
        if pot <= 0 or amt <= 0:
            continue
        unit = str(getattr(item, "unit", "g")).lower()
        if unit == "kg":
            weight_kg = amt
        elif unit == "g":
            weight_kg = amt / 1000.0
        else:
            continue
        total_kg += weight_kg * (pot / 100.0)
    return total_kg


def compute_calculations(entity: Recipe | Brew) -> BrewCalculationsSchema:
    """Calculates all brewing metrics, mash schedule, water chemistry, costs & technical review."""
    is_brew = isinstance(entity, Brew)
    eq = entity.equipment
    target_vol = max(0.1, float(entity.target_volume_l))
    sugar_extract_kg = _misc_sugar_extract_kg(list(entity.miscs), target_vol)

    # Pre-extract mash step dicts so dynamic efficiency can evaluate decoction & infusion water
    mash_steps_dicts: list[dict[str, object]] = [
        {
            "name": s.name,
            "step_type": s.step_type,
            "temp_c": s.temp_c,
            "duration_min": s.duration_min,
            "ramp_rate_c_per_min": s.ramp_rate_c_per_min,
            "infusion_water_temp_c": s.infusion_water_temp_c,
            "infusion_water_l_override": getattr(s, "infusion_water_l_override", None),
            "decoction_boil_min": s.decoction_boil_min,
            "decoction_rest_temp_c": getattr(s, "decoction_rest_temp_c", None),
            "decoction_rest_min": getattr(s, "decoction_rest_min", None),
            "decoction_form": getattr(s, "decoction_form", "dickmaische") or "dickmaische",
            "decoction_share_override_pct": getattr(s, "decoction_share_override_pct", None),
            "grain_share_pct": getattr(s, "grain_share_pct", None),
            "malt_target": getattr(s, "malt_target", "hauptmaische") or "hauptmaische",
            "notes": s.notes,
        }
        for s in entity.mash_steps
    ]
    eff_mash_in_temp = bm.effective_mash_in_target_temp(
        mash_steps_dicts, float(entity.mash_in_target_temp_c)
    )
    eff_mode = str(getattr(entity, "efficiency_mode", "manual") or "manual")
    lauter_method = str(getattr(entity, "lauter_method", "fly_sparge") or "fly_sparge")
    base_eff_pct = float(entity.mash_efficiency_pct)

    # Estimate decoction evaporation early (independent of grain mass)
    prelim_dec_boil_min = sum(
        int(s.get("decoction_boil_min") or 15)  # type: ignore[arg-type]
        for s in mash_steps_dicts
        if str(s.get("step_type", "")).lower() == "dekoktion"
    )
    prelim_dec_evap_l = (entity.evaporation_rate_l_per_h * 0.5) * (prelim_dec_boil_min / 60.0)

    # Resolve effective efficiency (damped fixed-point iteration in dynamic mode)
    effective_efficiency_pct = base_eff_pct
    if eff_mode == "dynamic":
        est_eff = base_eff_pct
        for _ in range(6):
            if entity.og_mode == "free_grain":
                est_grain = sum(max(0.0, float(m.amount_kg)) for m in entity.malts)
            else:
                est_grain = bm.calculate_total_grain_kg(
                    target_volume_l=target_vol,
                    target_og_plato=float(entity.target_og_plato),
                    mash_efficiency_pct=est_eff,
                    sugar_extract_kg=sugar_extract_kg,
                )
            est_wb = bm.calculate_water_balance(
                target_volume_l=target_vol,
                total_grain_kg=est_grain,
                mash_water_ratio_l_per_kg=entity.mash_water_ratio_l_per_kg,
                boil_time_min=entity.boil_time_min,
                evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
                trub_loss_l=entity.trub_loss_l,
                underlet_water_l=entity.underlet_water_l,
                grain_absorption_l_per_kg=entity.grain_absorption_l_per_kg,
                cooling_shrinkage_pct=entity.cooling_shrinkage_pct,
                grain_temp_c=entity.grain_temp_c,
                mash_in_target_temp_c=eff_mash_in_temp,
                decoction_evaporation_l=prelim_dec_evap_l,
            )
            est_dyn = bm.calculate_dynamic_efficiency(
                base_efficiency_pct=base_eff_pct,
                efficiency_mode="dynamic",
                lauter_method=lauter_method,
                target_volume_l=target_vol,
                total_grain_kg=est_grain,
                water_balance=est_wb,
                grain_absorption_l_per_kg=entity.grain_absorption_l_per_kg,
                trub_loss_l=entity.trub_loss_l,
                mash_steps=mash_steps_dicts,
                ref_lauter_method=eq.lauter_method if eq else lauter_method,
                ref_underlet_water_l=eq.underlet_water_l if eq else entity.underlet_water_l,
                ref_trub_loss_l=eq.trub_loss_l if eq else entity.trub_loss_l,
                ref_kettle_volume_l=eq.boil_kettle_volume_l if eq else None,
            )
            next_eff = est_dyn.effective_efficiency_pct
            if abs(next_eff - est_eff) < 0.03:
                est_eff = next_eff
                break
            est_eff = (est_eff + next_eff) / 2.0
        effective_efficiency_pct = round(est_eff, 1)

    # 1. Grain bill & original gravity (two modes: target_og vs. free_grain) + EBC color range
    malt_items: list[MaltCalculationItem] = []
    color_inputs: list[tuple[float, float]] = []
    color_inputs_min: list[tuple[float, float]] = []
    color_inputs_max: list[tuple[float, float]] = []
    malt_cost = 0.0

    if entity.og_mode == "free_grain":
        total_grain_kg = sum(max(0.0, float(m.amount_kg)) for m in entity.malts)
        effective_og_plato = bm.calculate_og_from_grain_kg(
            total_grain_kg=total_grain_kg,
            target_volume_l=target_vol,
            mash_efficiency_pct=effective_efficiency_pct,
            sugar_extract_kg=sugar_extract_kg,
        )
        malt_share_sum = 100.0 if total_grain_kg > 0 else 0.0
        for m in entity.malts:
            amt_kg = max(0.0, float(m.amount_kg))
            share_pct = (amt_kg / total_grain_kg * 100.0) if total_grain_kg > 0 else 0.0
            cost = amt_kg * m.price_per_kg
            malt_cost += cost
            c_min = m.color_ebc_min if m.color_ebc_min is not None else m.color_ebc
            c_max = m.color_ebc_max if m.color_ebc_max is not None else m.color_ebc
            color_inputs.append((amt_kg, m.color_ebc))
            color_inputs_min.append((amt_kg, min(c_min, m.color_ebc)))
            color_inputs_max.append((amt_kg, max(c_max, m.color_ebc)))
            malt_items.append(
                MaltCalculationItem(
                    id=m.id,
                    name=m.name,
                    share_pct=round(share_pct, 1),
                    amount_kg=round(amt_kg, 3),
                    color_ebc=round(m.color_ebc, 1),
                    cost_eur=round(cost, 2),
                )
            )
    else:
        effective_og_plato = float(entity.target_og_plato)
        total_grain_kg = bm.calculate_total_grain_kg(
            target_volume_l=target_vol,
            target_og_plato=effective_og_plato,
            mash_efficiency_pct=effective_efficiency_pct,
            sugar_extract_kg=sugar_extract_kg,
        )
        malt_share_sum = sum(float(m.share_pct) for m in entity.malts)
        norm_factor = malt_share_sum if malt_share_sum > 0 else 100.0
        for m in entity.malts:
            amt_kg = total_grain_kg * (m.share_pct / norm_factor) if entity.malts else 0.0
            cost = amt_kg * m.price_per_kg
            malt_cost += cost
            c_min = m.color_ebc_min if m.color_ebc_min is not None else m.color_ebc
            c_max = m.color_ebc_max if m.color_ebc_max is not None else m.color_ebc
            color_inputs.append((amt_kg, m.color_ebc))
            color_inputs_min.append((amt_kg, min(c_min, m.color_ebc)))
            color_inputs_max.append((amt_kg, max(c_max, m.color_ebc)))
            malt_items.append(
                MaltCalculationItem(
                    id=m.id,
                    name=m.name,
                    share_pct=round(m.share_pct, 1),
                    amount_kg=round(amt_kg, 3),
                    color_ebc=round(m.color_ebc, 1),
                    cost_eur=round(cost, 2),
                )
            )

    # Misc ingredients & color contribution
    misc_items: list[MiscCalculationItem] = []
    misc_cost = 0.0
    for misc in entity.miscs:
        eff_amt = _effective_misc_amount(misc, target_vol)
        cost = eff_amt * misc.price_per_unit
        misc_cost += cost
        misc_items.append(
            MiscCalculationItem(
                id=misc.id,
                name=misc.name,
                effective_amount=round(eff_amt, 2),
                unit=misc.unit,
                cost_eur=round(cost, 2),
            )
        )
        if misc.color_ebc > 0 and eff_amt > 0:
            unit = misc.unit.lower()
            if unit in ("g", "kg"):
                w_kg = eff_amt / 1000.0 if unit == "g" else eff_amt
                color_inputs.append((w_kg, misc.color_ebc))
                color_inputs_min.append((w_kg, misc.color_ebc))
                color_inputs_max.append((w_kg, misc.color_ebc))

    color_ebc = bm.calculate_beer_color_ebc(color_inputs, target_vol)
    color_ebc_min = bm.calculate_beer_color_ebc(color_inputs_min, target_vol)
    color_ebc_max = bm.calculate_beer_color_ebc(color_inputs_max, target_vol)

    # 2. Hops & bitterness (target_ibu vs. grams + g/L ratio + whirlpool temp + alpha range)
    hop_calc_raw: list[tuple[object, float, float, float, float]] = []
    fixed_ibu_sum = 0.0
    target_ibu_hops: list[object] = []

    for h in entity.hops:
        is_dry = h.addition_stage == "stopfen"
        a_min = min(h.alpha_acid_min, h.alpha_acid_pct) if h.alpha_acid_min is not None else h.alpha_acid_pct
        a_max = max(h.alpha_acid_max, h.alpha_acid_pct) if h.alpha_acid_max is not None else h.alpha_acid_pct
        if is_dry or h.use_ratio_dosage or entity.ibu_mode == "grams":
            eff_g = round(h.dosage_g_per_l * target_vol, 1) if h.use_ratio_dosage else float(h.amount_g)
            ibu = bm.calculate_hop_ibu(
                amount_g=eff_g,
                alpha_acid_pct=h.alpha_acid_pct,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            ibu_min = bm.calculate_hop_ibu(
                amount_g=eff_g,
                alpha_acid_pct=a_min,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            ibu_max = bm.calculate_hop_ibu(
                amount_g=eff_g,
                alpha_acid_pct=a_max,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            fixed_ibu_sum += ibu
            hop_calc_raw.append((h, eff_g, ibu, ibu_min, ibu_max))
        else:
            target_ibu_hops.append(h)

    if target_ibu_hops:
        remaining_ibu = max(0.0, float(entity.target_ibu) - fixed_ibu_sum)
        share_sum = sum(max(0.0, float(h.ibu_share_pct)) for h in target_ibu_hops)
        norm = share_sum if share_sum > 0 else float(len(target_ibu_hops))
        for h in target_ibu_hops:
            weight = (float(h.ibu_share_pct) / norm) if share_sum > 0 else (1.0 / norm)
            desired_ibu = remaining_ibu * weight
            eff_g = bm.calculate_hop_grams_for_target_ibu(
                target_ibu=desired_ibu,
                alpha_acid_pct=h.alpha_acid_pct,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            a_min = min(h.alpha_acid_min, h.alpha_acid_pct) if h.alpha_acid_min is not None else h.alpha_acid_pct
            a_max = max(h.alpha_acid_max, h.alpha_acid_pct) if h.alpha_acid_max is not None else h.alpha_acid_pct
            actual_ibu = bm.calculate_hop_ibu(
                amount_g=eff_g,
                alpha_acid_pct=h.alpha_acid_pct,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            ibu_min = bm.calculate_hop_ibu(
                amount_g=eff_g,
                alpha_acid_pct=a_min,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            ibu_max = bm.calculate_hop_ibu(
                amount_g=eff_g,
                alpha_acid_pct=a_max,
                boil_time_min=h.boil_time_min,
                addition_stage=h.addition_stage,
                hop_form=h.hop_form,
                target_volume_l=target_vol,
                og_plato=effective_og_plato,
                whirlpool_isomerization_min=entity.whirlpool_isomerization_min,
                formula=entity.ibu_formula,
                whirlpool_temp_c=h.whirlpool_temp_c,
            )
            hop_calc_raw.append((h, eff_g, actual_ibu, ibu_min, ibu_max))

    hop_map = {id(h): (eff_g, ibu) for h, eff_g, ibu, _, _ in hop_calc_raw}
    total_ibu = sum(ibu for _, _, ibu, _, _ in hop_calc_raw)
    total_ibu_min = sum(imn for _, _, _, imn, _ in hop_calc_raw)
    total_ibu_max = sum(imx for _, _, _, _, imx in hop_calc_raw)
    total_hop_g = sum(eff_g for _, eff_g, _, _, _ in hop_calc_raw)
    hop_cost = 0.0
    hop_items: list[HopCalculationItem] = []
    for h in entity.hops:
        eff_g, ibu = hop_map[id(h)]
        cost = (eff_g / 100.0) * h.price_per_100g
        hop_cost += cost
        hop_items.append(
            HopCalculationItem(
                id=h.id,
                name=h.name,
                addition_stage=h.addition_stage,
                amount_g=round(eff_g, 1),
                dosage_g_per_l=round(eff_g / target_vol, 2),
                ibu_contribution=round(ibu, 1),
                ibu_share_actual_pct=round((ibu / total_ibu * 100.0), 1) if total_ibu > 0 else 0.0,
                cost_eur=round(cost, 2),
            )
        )

    # 3. Yeast (incl. packs per 20 L ratio)
    yeast_items: list[YeastCalculationItem] = []
    yeast_cost = 0.0
    for y in entity.yeasts:
        eff_units = (
            round(y.units_per_20l * (target_vol / 20.0), 2) if y.use_ratio_dosage else float(y.units)
        )
        cost = eff_units * y.price_per_unit
        yeast_cost += cost
        yeast_items.append(
            YeastCalculationItem(
                id=y.id,
                name=y.name,
                effective_units=eff_units,
                cost_eur=round(cost, 2),
            )
        )

    expected_evg = (
        sum(y.attenuation_pct for y in entity.yeasts) / len(entity.yeasts) if entity.yeasts else 78.0
    )
    expected_evg_min = (
        sum(min(y.attenuation_min_pct or y.attenuation_pct, y.attenuation_pct) for y in entity.yeasts)
        / len(entity.yeasts)
        if entity.yeasts
        else 75.0
    )
    expected_evg_max = (
        sum(max(y.attenuation_max_pct or y.attenuation_pct, y.attenuation_pct) for y in entity.yeasts)
        / len(entity.yeasts)
        if entity.yeasts
        else 81.0
    )
    expected_fg = max(0.0, effective_og_plato * (1.0 - (expected_evg / 100.0)))
    expected_fg_high = max(0.0, effective_og_plato * (1.0 - (expected_evg_min / 100.0)))
    expected_fg_low = max(0.0, effective_og_plato * (1.0 - (expected_evg_max / 100.0)))
    evg_calc, _, expected_abv, expected_kcal = bm.calculate_attenuation_and_abv(
        effective_og_plato, expected_fg
    )
    _, _, expected_abv_min, _ = bm.calculate_attenuation_and_abv(effective_og_plato, expected_fg_high)
    _, _, expected_abv_max, _ = bm.calculate_attenuation_and_abv(effective_og_plato, expected_fg_low)

    og_sg = bm.plato_to_sg(effective_og_plato)
    gu = (og_sg - 1.0) * 1000.0
    bu_gu_ratio = round(total_ibu / gu, 2) if gu > 0.1 else 0.0

    # 4. Water balance (incl. underlet water & schedule-driven mash-in target temp)
    wb_initial = bm.calculate_water_balance(
        target_volume_l=target_vol,
        total_grain_kg=total_grain_kg,
        mash_water_ratio_l_per_kg=entity.mash_water_ratio_l_per_kg,
        boil_time_min=entity.boil_time_min,
        evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
        trub_loss_l=entity.trub_loss_l,
        underlet_water_l=entity.underlet_water_l,
        grain_absorption_l_per_kg=entity.grain_absorption_l_per_kg,
        cooling_shrinkage_pct=entity.cooling_shrinkage_pct,
        grain_temp_c=entity.grain_temp_c,
        mash_in_target_temp_c=eff_mash_in_temp,
    )

    # 5. Extended KBH2-style mash schedule (malt additions, infusion, decoction & partial mash curve)
    malt_step_weights: dict[int, list[tuple[str, float]]] = {}
    for idx, m in enumerate(entity.malts):
        step_idx = getattr(m, "mash_step_index", None)
        resolved_idx = int(step_idx) if step_idx is not None else 0
        amt_kg = malt_items[idx].amount_kg if idx < len(malt_items) else 0.0
        malt_step_weights.setdefault(resolved_idx, []).append((m.name, amt_kg))

    computed_mash = bm.calculate_mash_schedule(
        steps=mash_steps_dicts,
        total_grain_kg=total_grain_kg,
        mash_water_l=wb_initial.mash_water_l,
        mash_in_target_temp_c=eff_mash_in_temp,
        default_ramp_rate_c_per_min=entity.heating_rate_c_per_min,
        grain_temp_c=entity.grain_temp_c,
        malt_step_weights=malt_step_weights,
        evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
    )
    eff_strike_temp = wb_initial.strike_temp_c
    for ms in computed_mash:
        if ms.step_type == "einmaischen" and ms.strike_water_temp_c is not None:
            eff_strike_temp = ms.strike_water_temp_c
            break

    # Account for mash infusion water (reduces sparge) & decoction partial-mash boiling evaporation
    total_infusion_water_l = sum((ms.infusion_water_l or 0.0) for ms in computed_mash)
    total_decoction_boil_min = sum(
        (ms.decoction_boil_min or 0) for ms in computed_mash if ms.step_type == "dekoktion"
    )
    decoction_evap_l = (entity.evaporation_rate_l_per_h * 0.5) * (total_decoction_boil_min / 60.0)

    wb = bm.calculate_water_balance(
        target_volume_l=target_vol,
        total_grain_kg=total_grain_kg,
        mash_water_ratio_l_per_kg=entity.mash_water_ratio_l_per_kg,
        boil_time_min=entity.boil_time_min,
        evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
        trub_loss_l=entity.trub_loss_l,
        underlet_water_l=entity.underlet_water_l,
        grain_absorption_l_per_kg=entity.grain_absorption_l_per_kg,
        cooling_shrinkage_pct=entity.cooling_shrinkage_pct,
        grain_temp_c=entity.grain_temp_c,
        mash_in_target_temp_c=eff_mash_in_temp,
        infusion_water_l=total_infusion_water_l,
        decoction_evaporation_l=decoction_evap_l,
    )

    ratio_rec = bm.recommend_mash_water_ratio(
        total_grain_kg=total_grain_kg,
        total_water_l=wb.total_water_l,
        evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
        pre_boil_volume_l=wb.pre_boil_volume_l,
        current_ratio_l_per_kg=entity.mash_water_ratio_l_per_kg,
        underlet_water_l=wb.underlet_water_l,
        infusion_water_l=wb.infusion_water_l,
        mash_tun_volume_l=eq.mash_tun_volume_l if eq else None,
    )

    water_balance = WaterBalanceSchema(
        total_water_l=wb.total_water_l,
        mash_water_l=wb.mash_water_l,
        underlet_water_l=wb.underlet_water_l,
        sparge_water_l=wb.sparge_water_l,
        pre_boil_volume_l=wb.pre_boil_volume_l,
        post_boil_hot_volume_l=wb.post_boil_hot_volume_l,
        evaporation_loss_l=wb.evaporation_loss_l,
        grain_absorption_l=wb.grain_absorption_l,
        mash_volume_l=wb.mash_volume_l,
        strike_temp_c=eff_strike_temp,
        mash_in_target_temp_c=round(eff_mash_in_temp, 1),
        infusion_water_l=wb.infusion_water_l,
        decoction_evaporation_l=wb.decoction_evaporation_l,
        evaporation_pct_per_h=ratio_rec.evaporation_pct_per_h,
        recommended_mash_water_ratio_l_per_kg=ratio_rec.recommended_ratio_l_per_kg,
        mash_thickness_status=ratio_rec.mash_thickness_status,  # type: ignore[arg-type]
    )

    mash_schedule = [
        MashStepCalculationItem(
            name=ms.name,
            step_type=ms.step_type,
            temp_c=ms.temp_c,
            duration_min=ms.duration_min,
            ramp_min=ms.ramp_min,
            start_min=ms.start_min,
            end_min=ms.end_min,
            infusion_water_l=ms.infusion_water_l,
            decoction_volume_l=ms.decoction_volume_l,
            decoction_share_pct=ms.decoction_share_pct,
            strike_water_temp_c=ms.strike_water_temp_c,
            added_grain_kg=ms.added_grain_kg,
            cumulative_grain_kg=ms.cumulative_grain_kg,
            added_malt_names=list(ms.added_malt_names),
            malt_target=ms.malt_target,
            mash_volume_l=ms.mash_volume_l,
            decoction_form=ms.decoction_form,
            decoction_rest_temp_c=ms.decoction_rest_temp_c,
            decoction_rest_min=ms.decoction_rest_min,
            decoction_boil_min=ms.decoction_boil_min,
            main_mash_remaining_l=ms.main_mash_remaining_l,
            main_mash_hold_temp_c=ms.main_mash_hold_temp_c,
            main_mash_hold_min=ms.main_mash_hold_min,
            decoction_ramp_to_rest_min=ms.decoction_ramp_to_rest_min,
            decoction_ramp_to_boil_min=ms.decoction_ramp_to_boil_min,
            decoction_evaporation_l=ms.decoction_evaporation_l,
            estimated_return_temp_c=ms.estimated_return_temp_c,
            notes=ms.notes,
        )
        for ms in computed_mash
    ]
    total_mash_time_min = mash_schedule[-1].end_min if mash_schedule else 0

    mash_temp_series = [
        MashTemperaturePointSchema(
            min=p.min,
            main_temp_c=p.main_temp_c,
            decoction_temp_c=p.decoction_temp_c,
            label=p.label,
        )
        for p in bm.calculate_mash_temperature_series(
            computed_mash, default_ramp_rate_c_per_min=entity.heating_rate_c_per_min
        )
    ]

    volume_timeline = [
        VolumeTimelinePointSchema(
            time_min=vp.time_min,
            phase=vp.phase,
            label=vp.label,
            vessel=vp.vessel,
            volume_l=vp.volume_l,
            temp_c=vp.temp_c,
            fill_height_cm=vp.fill_height_cm,
            rim_distance_cm=vp.rim_distance_cm,
        )
        for vp in bm.calculate_volume_timeline(
            water_balance=wb,
            mash_schedule=computed_mash,
            boil_time_min=entity.boil_time_min,
            target_volume_l=target_vol,
            mash_tun_diameter_cm=eq.mash_tun_diameter_cm if eq else None,
            mash_tun_height_cm=eq.mash_tun_height_cm if eq else None,
            boil_kettle_diameter_cm=eq.boil_kettle_diameter_cm if eq else None,
            boil_kettle_height_cm=eq.boil_kettle_height_cm if eq else None,
        )
    ]

    if is_brew:
        kettle_dia = eq.boil_kettle_diameter_cm if eq else None
        kettle_h = eq.boil_kettle_height_cm if eq else None
        boil_start_pt = next((p for p in volume_timeline if p.phase == "pfannevoll"), None)
        boil_end_pt = next((p for p in volume_timeline if p.phase == "kochende"), None)
        pitch_pt = next((p for p in volume_timeline if p.phase == "anstellwuerze"), None)

        if boil_start_pt is not None and entity.measured_pre_boil_volume_l is not None:
            act_fill, _, _ = bm.calculate_vessel_dipstick(
                entity.measured_pre_boil_volume_l, kettle_dia, kettle_h
            )
            boil_start_pt.actual_volume_l = round(entity.measured_pre_boil_volume_l, 2)
            boil_start_pt.actual_fill_height_cm = act_fill

        if (
            boil_start_pt is not None
            and boil_end_pt is not None
            and entity.actual_mid_boil_min is not None
            and entity.actual_mid_boil_min > 0
            and entity.actual_mid_boil_volume_l is not None
        ):
            boil_span = max(1, boil_end_pt.time_min - boil_start_pt.time_min)
            frac = min(1.0, entity.actual_mid_boil_min / boil_span)
            planned_mid_vol = round(
                boil_start_pt.volume_l + (boil_end_pt.volume_l - boil_start_pt.volume_l) * frac, 2
            )
            planned_mid_fill, planned_mid_rim, _ = bm.calculate_vessel_dipstick(
                planned_mid_vol, kettle_dia, kettle_h
            )
            act_mid_fill, _, _ = bm.calculate_vessel_dipstick(
                entity.actual_mid_boil_volume_l, kettle_dia, kettle_h
            )
            mid_pt = VolumeTimelinePointSchema(
                time_min=boil_start_pt.time_min + entity.actual_mid_boil_min,
                phase="zwischenpeilung",
                label=f"Zwischenpeilung ({entity.actual_mid_boil_min} min Kochen)",
                vessel="sudpfanne",
                volume_l=planned_mid_vol,
                temp_c=100.0,
                fill_height_cm=planned_mid_fill,
                rim_distance_cm=planned_mid_rim,
                actual_volume_l=round(entity.actual_mid_boil_volume_l, 2),
                actual_fill_height_cm=act_mid_fill,
            )
            insert_idx = volume_timeline.index(boil_end_pt)
            volume_timeline.insert(insert_idx, mid_pt)

        if pitch_pt is not None and entity.measured_post_boil_volume_l is not None:
            pitch_pt.actual_volume_l = round(entity.measured_post_boil_volume_l, 2)

    # 5b. Final transparent efficiency model breakdown (with exact final water balance incl. infusion/decoction)
    dyn_eff = bm.calculate_dynamic_efficiency(
        base_efficiency_pct=base_eff_pct,
        efficiency_mode=eff_mode,
        lauter_method=lauter_method,
        target_volume_l=target_vol,
        total_grain_kg=total_grain_kg,
        water_balance=wb,
        grain_absorption_l_per_kg=entity.grain_absorption_l_per_kg,
        trub_loss_l=entity.trub_loss_l,
        mash_steps=mash_steps_dicts,
        ref_lauter_method=eq.lauter_method if eq else lauter_method,
        ref_underlet_water_l=eq.underlet_water_l if eq else entity.underlet_water_l,
        ref_trub_loss_l=eq.trub_loss_l if eq else entity.trub_loss_l,
        ref_kettle_volume_l=eq.boil_kettle_volume_l if eq else None,
    )

    # 6. Water treatment (incl. ratio per 10 L & optional 2-water blending / RO dilution)
    effective_water_adds: list[WaterAdditionCalculationItem] = []
    wc_inputs: list[tuple[str, float, str]] = []
    for wa in entity.water_additions:
        if wa.use_ratio_dosage:
            ref_vol = (
                wb.mash_water_l
                if wa.target_water == "hauptguss"
                else (wb.sparge_water_l if wa.target_water == "nachguss" else wb.total_water_l)
            )
            eff_amt = round(wa.amount_per_10l * (ref_vol / 10.0), 2)
        else:
            eff_amt = round(float(wa.amount), 2)
        effective_water_adds.append(
            WaterAdditionCalculationItem(
                agent=wa.agent, effective_amount=eff_amt, target_water=wa.target_water
            )
        )
        wc_inputs.append((wa.agent, eff_amt, wa.target_water))

    water_chemistry: WaterChemistrySchema | None = None
    if entity.water_profile is not None:
        wp = entity.water_profile
        blend_pct = max(0.0, min(100.0, float(getattr(entity, "water_blend_ratio_pct", 0.0) or 0.0)))
        sec_wp = getattr(entity, "secondary_water_profile", None)
        primary_ions = (
            wp.calcium_mg_l,
            wp.magnesium_mg_l,
            wp.sodium_mg_l,
            wp.sulfate_mg_l,
            wp.chloride_mg_l,
            wp.bicarbonate_mg_l,
        )
        if blend_pct > 0.0:
            secondary_ions = (
                (
                    sec_wp.calcium_mg_l,
                    sec_wp.magnesium_mg_l,
                    sec_wp.sodium_mg_l,
                    sec_wp.sulfate_mg_l,
                    sec_wp.chloride_mg_l,
                    sec_wp.bicarbonate_mg_l,
                )
                if sec_wp is not None
                else (0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
            )
            ca, mg, na, so4, cl, hco3 = bm.blend_water_ions(primary_ions, secondary_ions, blend_pct)
            sec_name = sec_wp.name if sec_wp is not None else "Osmosewasser / Destilliert"
        else:
            ca, mg, na, so4, cl, hco3 = primary_ions
            sec_name = None

        w2 = blend_pct / 100.0
        w1 = 1.0 - w2
        wc = bm.calculate_water_chemistry(
            calcium_mg_l=ca,
            magnesium_mg_l=mg,
            sodium_mg_l=na,
            sulfate_mg_l=so4,
            chloride_mg_l=cl,
            bicarbonate_mg_l=hco3,
            additions=wc_inputs,
            total_water_l=wb.total_water_l,
            mash_water_l=wb.mash_water_l,
            sparge_water_l=wb.sparge_water_l,
            beer_color_ebc=color_ebc,
        )
        water_chemistry = WaterChemistrySchema(
            base_residual_alkalinity_dh=wc.base_residual_alkalinity_dh,
            calcium_mg_l=wc.calcium_mg_l,
            magnesium_mg_l=wc.magnesium_mg_l,
            sodium_mg_l=wc.sodium_mg_l,
            sulfate_mg_l=wc.sulfate_mg_l,
            chloride_mg_l=wc.chloride_mg_l,
            bicarbonate_mg_l=wc.bicarbonate_mg_l,
            carbonate_hardness_dh=wc.carbonate_hardness_dh,
            residual_alkalinity_dh=wc.residual_alkalinity_dh,
            sulfate_to_chloride_ratio=wc.sulfate_to_chloride_ratio,
            estimated_mash_ph=wc.estimated_mash_ph,
            balance_label=wc.balance_label,
            blend_ratio_pct=round(blend_pct, 1),
            secondary_profile_name=sec_name,
            primary_water_l=round(wb.total_water_l * w1, 2),
            secondary_water_l=round(wb.total_water_l * w2, 2),
            primary_mash_water_l=round(wb.mash_water_l * w1, 2),
            secondary_mash_water_l=round(wb.mash_water_l * w2, 2),
            primary_sparge_water_l=round(wb.sparge_water_l * w1, 2),
            secondary_sparge_water_l=round(wb.sparge_water_l * w2, 2),
        )

    # 7. Actual measurements & fermentation log (brews only)
    fermentation_series: list[FermentationPointSchema] = []
    actual_og: float | None = None
    actual_fg: float | None = None
    actual_evg: float | None = None
    actual_abv: float | None = None
    actual_efficiency: float | None = None
    brew_day_live: BrewDayLiveSummarySchema | None = None

    if is_brew:
        live_res = bm.calculate_brew_day_live_status(
            target_volume_l=target_vol,
            target_og_plato=effective_og_plato,
            planned_grain_kg=total_grain_kg,
            water_balance=wb,
            planned_boil_time_min=entity.boil_time_min,
            planned_evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
            trub_loss_l=entity.trub_loss_l,
            cooling_shrinkage_pct=entity.cooling_shrinkage_pct,
            actual_grain_delta_kg=entity.actual_grain_delta_kg,
            actual_mash_water_l=entity.actual_mash_water_l,
            actual_extra_mash_water_l=entity.actual_extra_mash_water_l,
            actual_sparge_water_l=entity.actual_sparge_water_l,
            measured_pre_boil_volume_l=entity.measured_pre_boil_volume_l,
            measured_pre_boil_plato=entity.measured_pre_boil_plato,
            actual_mid_boil_min=entity.actual_mid_boil_min,
            actual_mid_boil_volume_l=entity.actual_mid_boil_volume_l,
            actual_mid_boil_plato=entity.actual_mid_boil_plato,
            actual_boil_time_min=entity.actual_boil_time_min,
            actual_top_up_water_l=entity.actual_top_up_water_l,
            measured_post_boil_volume_l=entity.measured_post_boil_volume_l,
        )
        brew_day_live = BrewDayLiveSummarySchema(
            expected_pre_boil_plato=live_res.expected_pre_boil_plato,
            effective_grain_kg=live_res.effective_grain_kg,
            planned_grain_kg=live_res.planned_grain_kg,
            grain_delta_kg=live_res.grain_delta_kg,
            actual_total_water_l=live_res.actual_total_water_l,
            planned_total_water_l=live_res.planned_total_water_l,
            measured_evaporation_rate_l_per_h=live_res.measured_evaporation_rate_l_per_h,
            evaporation_source=live_res.evaporation_source,  # type: ignore[arg-type]
            projected_post_boil_hot_l=live_res.projected_post_boil_hot_l,
            projected_post_boil_cold_l=live_res.projected_post_boil_cold_l,
            projected_og_plato=live_res.projected_og_plato,
            recommended_top_up_water_l=live_res.recommended_top_up_water_l,
            recommended_boil_delta_min=live_res.recommended_boil_delta_min,
            status=live_res.status,  # type: ignore[arg-type]
        )

        effective_og_for_ferm = (
            entity.measured_og_plato if entity.measured_og_plato is not None else effective_og_plato
        )
        for entry in entity.fermentation_entries:
            if entry.reading_type == "brix":
                corr_plato = bm.refractometer_fermenting_to_plato(
                    effective_og_for_ferm, entry.raw_value
                )
            elif entry.reading_type == "sg":
                corr_plato = bm.sg_to_plato(entry.raw_value)
            else:
                corr_plato = entry.raw_value
            corr_plato = round(corr_plato, 2)
            evg_p, _, abv_p, _ = bm.calculate_attenuation_and_abv(effective_og_for_ferm, corr_plato)
            fermentation_series.append(
                FermentationPointSchema(
                    id=entry.id,
                    measured_at=entry.measured_at.isoformat(),
                    reading_type=entry.reading_type,
                    raw_value=entry.raw_value,
                    corrected_plato=corr_plato,
                    temp_c=entry.temp_c,
                    apparent_attenuation_pct=evg_p,
                    abv_pct=abv_p,
                    notes=entry.notes,
                )
            )

        actual_og = entity.measured_og_plato
        actual_fg = entity.measured_fg_plato
        if actual_fg is None and fermentation_series:
            actual_fg = fermentation_series[-1].corrected_plato

        if actual_og is not None and actual_fg is not None:
            actual_evg, _, actual_abv, _ = bm.calculate_attenuation_and_abv(actual_og, actual_fg)

        eff_grain_for_sha = live_res.effective_grain_kg
        if entity.measured_post_boil_volume_l and entity.measured_og_plato and eff_grain_for_sha > 0:
            actual_efficiency = round(
                bm.calculate_actual_efficiency_pct(
                    volume_l=entity.measured_post_boil_volume_l,
                    measured_plato=entity.measured_og_plato,
                    total_grain_kg=eff_grain_for_sha,
                    sugar_extract_kg=sugar_extract_kg,
                ),
                1,
            )

    normalized_actual_base_eff = (
        round(max(20.0, min(95.0, actual_efficiency / max(0.5, dyn_eff.combined_factor))), 1)
        if actual_efficiency is not None
        else None
    )
    efficiency_model = EfficiencyModelSchema(
        mode=dyn_eff.mode,  # type: ignore[arg-type]
        lauter_method=dyn_eff.lauter_method,  # type: ignore[arg-type]
        base_efficiency_pct=dyn_eff.base_efficiency_pct,
        predicted_efficiency_pct=dyn_eff.predicted_efficiency_pct,
        effective_efficiency_pct=effective_efficiency_pct if eff_mode == "dynamic" else dyn_eff.effective_efficiency_pct,
        lauter_efficiency_pct=dyn_eff.lauter_efficiency_pct,
        ref_lauter_efficiency_pct=dyn_eff.ref_lauter_efficiency_pct,
        lauter_factor=dyn_eff.lauter_factor,
        decoction_count=dyn_eff.decoction_count,
        decoction_factor=dyn_eff.decoction_factor,
        trub_factor=dyn_eff.trub_factor,
        combined_factor=dyn_eff.combined_factor,
        sparge_to_mash_ratio=dyn_eff.sparge_to_mash_ratio,
        normalized_actual_base_efficiency_pct=normalized_actual_base_eff,
    )

    # 8. Carbonation
    bottling_vol = (
        (entity.bottled_volume_l or entity.measured_post_boil_volume_l or target_vol)
        if is_brew
        else target_vol
    )
    bottling_temp = (
        entity.bottling_temp_c
        if is_brew
        else float(getattr(entity, "carbonation_temp_c", 20.0) or 20.0)
    )
    carb_og = (entity.speise_og_plato or actual_og or effective_og_plato) if is_brew else effective_og_plato
    carb_fg = actual_fg if actual_fg is not None else expected_fg
    carb = bm.calculate_carbonation(
        volume_l=bottling_vol,
        target_co2_g_l=entity.target_co2_g_l,
        temp_c=bottling_temp,
        og_plato=carb_og,
        fg_plato=carb_fg,
    )
    carbonation = CarbonationSchema(
        target_co2_g_l=carb.target_co2_g_l,
        residual_co2_g_l=carb.residual_co2_g_l,
        missing_co2_g_l=carb.missing_co2_g_l,
        keg_pressure_bar=carb.keg_pressure_bar,
        sugar_g_per_l=carb.sugar_g_per_l,
        sugar_total_g=carb.sugar_total_g,
        dextrose_g_per_l=carb.dextrose_g_per_l,
        dextrose_total_g=carb.dextrose_total_g,
        speise_total_l=carb.speise_total_l,
    )

    # 9. Energy demand (from vessel size, water balance & energy source) & costs
    eq = entity.equipment
    energy_res = bm.calculate_brew_energy(
        total_water_l=wb.total_water_l,
        pre_boil_volume_l=wb.pre_boil_volume_l,
        evaporation_loss_l=wb.evaporation_loss_l,
        total_mash_time_min=total_mash_time_min,
        boil_time_min=entity.boil_time_min,
        mash_tun_volume_l=eq.mash_tun_volume_l if eq else 30.0,
        boil_kettle_volume_l=eq.boil_kettle_volume_l if eq else 35.0,
        energy_source=eq.energy_source if eq else "strom",
        energy_price_per_unit=eq.energy_price_per_unit if eq else 0.35,
        thermal_efficiency_pct=eq.thermal_efficiency_pct if eq else 85.0,
        measured_fuel_amount=entity.measured_energy_amount if is_brew else None,
    )
    energy = EnergyEstimateSchema(
        energy_source=energy_res.energy_source,
        fuel_unit=energy_res.fuel_unit,
        estimated_thermal_kwh=energy_res.estimated_thermal_kwh,
        estimated_primary_kwh=energy_res.estimated_primary_kwh,
        estimated_fuel_amount=energy_res.estimated_fuel_amount,
        estimated_cost_eur=energy_res.estimated_cost_eur,
        measured_fuel_amount=energy_res.measured_fuel_amount,
        effective_cost_eur=energy_res.effective_cost_eur,
    )

    effective_energy_cost = (
        energy.effective_cost_eur if energy.effective_cost_eur > 0 else float(entity.energy_cost)
    )
    total_cost = malt_cost + hop_cost + yeast_cost + misc_cost + effective_energy_cost
    costs = CostBreakdownSchema(
        malt_cost_eur=round(malt_cost, 2),
        hop_cost_eur=round(hop_cost, 2),
        yeast_cost_eur=round(yeast_cost, 2),
        misc_cost_eur=round(misc_cost, 2),
        energy_cost_eur=round(effective_energy_cost, 2),
        total_cost_eur=round(total_cost, 2),
        cost_per_liter_eur=round(total_cost / bottling_vol, 2) if bottling_vol > 0 else 0.0,
    )

    # 9b. Fermentation & maturation guideline (from primary yeast + expected/actual ABV)
    primary_yeast = entity.yeasts[0] if entity.yeasts else None
    inv_yeast = getattr(primary_yeast, "yeast", None) if primary_yeast is not None else None
    ferm_abv = actual_abv if actual_abv is not None else expected_abv
    fm_guide = bm.estimate_fermentation_maturation_schedule(
        yeast_type=primary_yeast.yeast_type if primary_yeast is not None else None,
        abv_pct=ferm_abv,
        yeast_temp_min_c=inv_yeast.temp_min_c if inv_yeast is not None else None,
        yeast_temp_max_c=inv_yeast.temp_max_c if inv_yeast is not None else None,
    )
    fermentation_plan = FermentationPlanSchema(
        yeast_category=fm_guide.yeast_category,  # type: ignore[arg-type]
        recommended_fermentation_days=fm_guide.fermentation_days,
        recommended_fermentation_temp_c=fm_guide.fermentation_temp_c,
        recommended_maturation_days=fm_guide.maturation_days,
        recommended_maturation_temp_c=fm_guide.maturation_temp_c,
        effective_fermentation_days=(
            entity.fermentation_days
            if entity.fermentation_days is not None
            else fm_guide.fermentation_days
        ),
        effective_fermentation_temp_c=(
            round(float(entity.fermentation_temp_c), 1)
            if entity.fermentation_temp_c is not None
            else fm_guide.fermentation_temp_c
        ),
        effective_maturation_days=(
            entity.maturation_days
            if entity.maturation_days is not None
            else fm_guide.maturation_days
        ),
        effective_maturation_temp_c=(
            round(float(entity.maturation_temp_c), 1)
            if entity.maturation_temp_c is not None
            else fm_guide.maturation_temp_c
        ),
    )

    # 10. Automated brewing technical review
    review_res = run_brewing_review(
        og_mode=entity.og_mode,
        ibu_mode=entity.ibu_mode,
        og_plato=effective_og_plato,
        total_ibu=total_ibu,
        bu_gu_ratio=bu_gu_ratio,
        color_ebc=color_ebc,
        boil_time_min=entity.boil_time_min,
        target_volume_l=target_vol,
        target_co2_g_l=entity.target_co2_g_l,
        malts=[
            {
                "name": m.name,
                "category": m.category,
                "share_pct": malt_items[idx].share_pct,
                "max_share_pct": m.max_share_pct,
            }
            for idx, m in enumerate(entity.malts)
        ],
        hops=[
            {
                "name": h.name,
                "addition_stage": h.addition_stage,
                "boil_time_min": h.boil_time_min,
                "ibu_share_pct": h.ibu_share_pct,
                "use_ratio_dosage": h.use_ratio_dosage,
            }
            for h in entity.hops
        ],
        yeasts=[
            {
                "name": y.name,
                "yeast_type": y.yeast_type,
                "effective_units": yeast_items[idx].effective_units,
            }
            for idx, y in enumerate(entity.yeasts)
        ],
        mash_steps=mash_steps_dicts,
        computed_mash_steps=computed_mash,
        mash_volume_l=wb.mash_volume_l,
        pre_boil_volume_l=wb.pre_boil_volume_l,
        underlet_water_l=wb.underlet_water_l,
        sparge_water_l=wb.sparge_water_l,
        mash_tun_volume_l=entity.equipment.mash_tun_volume_l if entity.equipment else None,
        boil_kettle_volume_l=entity.equipment.boil_kettle_volume_l if entity.equipment else None,
        mash_water_ratio_l_per_kg=entity.mash_water_ratio_l_per_kg,
        recommended_mash_water_ratio_l_per_kg=ratio_rec.recommended_ratio_l_per_kg,
        mash_thickness_status=ratio_rec.mash_thickness_status,
        evaporation_rate_l_per_h=entity.evaporation_rate_l_per_h,
        water_ra_dh=water_chemistry.residual_alkalinity_dh if water_chemistry else None,
        estimated_mash_ph=water_chemistry.estimated_mash_ph if water_chemistry else None,
        calcium_mg_l=water_chemistry.calcium_mg_l if water_chemistry else None,
        actual_efficiency_pct=actual_efficiency,
        target_efficiency_pct=efficiency_model.effective_efficiency_pct if is_brew else None,
    )
    review = BrewingReviewSchema(
        score=review_res.score,
        status=review_res.status,
        ok_count=review_res.ok_count,
        hint_count=review_res.hint_count,
        warning_count=review_res.warning_count,
        findings=[
            ReviewFindingSchema(
                category=f.category,
                severity=f.severity,
                title=f.title,
                message=f.message,
            )
            for f in review_res.findings
        ],
    )

    return BrewCalculationsSchema(
        og_plato=round(effective_og_plato, 2),
        og_sg=round(og_sg, 4),
        expected_fg_plato=round(expected_fg, 2),
        expected_attenuation_pct=evg_calc,
        expected_abv_pct=expected_abv,
        expected_abv_min_pct=expected_abv_min,
        expected_abv_max_pct=expected_abv_max,
        expected_kcal_per_100ml=expected_kcal,
        total_ibu=round(total_ibu, 1),
        total_ibu_min=round(total_ibu_min, 1),
        total_ibu_max=round(total_ibu_max, 1),
        bu_gu_ratio=bu_gu_ratio,
        color_ebc=color_ebc,
        color_ebc_min=color_ebc_min,
        color_ebc_max=color_ebc_max,
        total_grain_kg=round(total_grain_kg, 3),
        malt_share_sum_pct=round(malt_share_sum, 1),
        total_hop_g=round(total_hop_g, 1),
        total_hop_g_per_l=round(total_hop_g / target_vol, 2),
        total_mash_time_min=total_mash_time_min,
        actual_og_plato=actual_og,
        actual_fg_plato=actual_fg,
        actual_attenuation_pct=actual_evg,
        actual_abv_pct=actual_abv,
        actual_efficiency_pct=actual_efficiency,
        efficiency_model=efficiency_model,
        brew_day_live=brew_day_live,
        malts=malt_items,
        hops=hop_items,
        yeasts=yeast_items,
        miscs=misc_items,
        mash_schedule=mash_schedule,
        mash_temperature_series=mash_temp_series,
        volume_timeline=volume_timeline,
        water_additions_effective=effective_water_adds,
        water_balance=water_balance,
        water_chemistry=water_chemistry,
        carbonation=carbonation,
        fermentation_plan=fermentation_plan,
        energy=energy,
        costs=costs,
        fermentation_series=fermentation_series,
        review=review,
    )

"""Brewing calculation engine (Balling, Tinseth, Rager, Morey, Terrill, Kolbach & Fabier).

Supports:
- Two OG modes: `target_og` (target °P + grain bill %) & `free_grain` (free kg -> °P)
- Two bitterness modes: `target_ibu` (target IBU + bitterness % shares) & `grams` (free g / g per L)
- Ratio scaling (%, g/L, packs/20L, per 10L brewing water)
- Underlet water (negative sparge water in the lauter tun)
- Extended mash steps including infusion water and decoction mash volume calculations
"""

from __future__ import annotations

import math
from dataclasses import dataclass

# ---------------------------------------------------------------------------
# Gravity, Plato, Brix & Refractometer Correction
# ---------------------------------------------------------------------------


def plato_to_sg(plato: float) -> float:
    if plato <= 0:
        return 1.0
    return 1.0 + (plato / (258.6 - ((plato / 258.2) * 227.1)))


def sg_to_plato(sg: float) -> float:
    if sg <= 1.0:
        return 0.0
    return (-616.868) + (1111.14 * sg) - (630.272 * sg**2) + (135.997 * sg**3)


def brix_to_plato_unfermented(brix: float, wort_correction_factor: float = 1.03) -> float:
    if brix <= 0:
        return 0.0
    return brix / wort_correction_factor


def refractometer_fermenting_to_plato(
    og_plato: float,
    current_brix: float,
    wort_correction_factor: float = 1.03,
) -> float:
    """Alcohol correction according to Sean Terrill (cubic)."""
    if current_brix <= 0:
        return 0.0
    og_b = og_plato
    fg_b = current_brix / wort_correction_factor
    if og_b <= 0:
        return fg_b

    fg_sg = (
        1.0
        - 0.0044993 * og_b
        + 0.011774 * fg_b
        + 0.00027581 * (og_b**2)
        - 0.0012717 * (fg_b**2)
        - 0.0000072800 * (og_b**3)
        + 0.000063293 * (fg_b**3)
    )
    if fg_sg <= 1.0:
        return max(0.0, (fg_sg - 1.0) * 258.0)
    return max(0.0, sg_to_plato(fg_sg))


def hydrometer_temp_correction(
    measured_plato: float,
    measured_temp_c: float,
    calibration_temp_c: float = 20.0,
) -> float:
    delta_t = measured_temp_c - calibration_temp_c
    if abs(delta_t) < 0.01:
        return measured_plato
    correction = (
        0.00079 * (measured_temp_c**2)
        + 0.025 * measured_temp_c
        - (0.00079 * (calibration_temp_c**2) + 0.025 * calibration_temp_c)
    )
    return max(0.0, measured_plato + correction)


# ---------------------------------------------------------------------------
# Alcohol, Attenuation & Caloric Value (Balling)
# ---------------------------------------------------------------------------


def calculate_attenuation_and_abv(
    og_plato: float, fg_plato: float
) -> tuple[float, float, float, float]:
    if og_plato <= 0:
        return 0.0, 0.0, 0.0, 0.0

    fg = max(0.0, min(fg_plato, og_plato))
    apparent_attenuation_pct = ((og_plato - fg) / og_plato) * 100.0
    real_extract_plato = 0.1808 * og_plato + 0.8192 * fg
    denom = 2.0665 - 0.010665 * og_plato
    abw_pct = max(0.0, (og_plato - real_extract_plato) / denom) if denom > 0 else 0.0
    fg_sg = plato_to_sg(fg)
    abv_pct = abw_pct * fg_sg / 0.7894
    kcal_per_100ml = ((abw_pct * 7.0) + (real_extract_plato * 3.8)) * fg_sg

    return (
        round(apparent_attenuation_pct, 1),
        round(real_extract_plato, 2),
        round(abv_pct, 2),
        round(kcal_per_100ml, 1),
    )


# ---------------------------------------------------------------------------
# Grain Bill & Original Gravity (both modes: target_og & free_grain)
# ---------------------------------------------------------------------------


def calculate_total_grain_kg(
    target_volume_l: float,
    target_og_plato: float,
    mash_efficiency_pct: float,
    sugar_extract_kg: float = 0.0,
) -> float:
    """Mode `target_og`: Required grain bill (kg) from target volume, target °P & efficiency."""
    if target_volume_l <= 0 or target_og_plato <= 0 or mash_efficiency_pct <= 0:
        return 0.0
    sg = plato_to_sg(target_og_plato)
    needed_extract_kg = target_volume_l * sg * (target_og_plato / 100.0)
    grain_extract_needed = max(0.0, needed_extract_kg - sugar_extract_kg)
    return grain_extract_needed / (mash_efficiency_pct / 100.0)


def calculate_og_from_grain_kg(
    total_grain_kg: float,
    target_volume_l: float,
    mash_efficiency_pct: float,
    sugar_extract_kg: float = 0.0,
) -> float:
    """Mode `free_grain`: Resulting original gravity (°P) from a free malt grain bill (kg)."""
    if target_volume_l <= 0 or (total_grain_kg <= 0 and sugar_extract_kg <= 0):
        return 0.0
    total_extract_kg = (total_grain_kg * (mash_efficiency_pct / 100.0)) + sugar_extract_kg
    if total_extract_kg <= 0:
        return 0.0

    # Fixed-point iteration for extract = V * SG(P) * (P/100)
    plato = (total_extract_kg / target_volume_l) * 100.0
    for _ in range(12):
        sg = plato_to_sg(plato)
        next_plato = (total_extract_kg / (target_volume_l * sg)) * 100.0
        if abs(next_plato - plato) < 1e-4:
            plato = next_plato
            break
        plato = next_plato
    return round(max(0.0, min(40.0, plato)), 2)


def calculate_actual_efficiency_pct(
    volume_l: float,
    measured_plato: float,
    total_grain_kg: float,
    sugar_extract_kg: float = 0.0,
) -> float:
    if volume_l <= 0 or measured_plato <= 0 or total_grain_kg <= 0:
        return 0.0
    sg = plato_to_sg(measured_plato)
    obtained_extract_kg = volume_l * sg * (measured_plato / 100.0)
    from_grain_kg = max(0.0, obtained_extract_kg - sugar_extract_kg)
    return (from_grain_kg / total_grain_kg) * 100.0


# ---------------------------------------------------------------------------
# Process-Based Dynamic Brewhouse Efficiency (Lauter Ratio, Decoction & Trub)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class DynamicEfficiencyResult:
    mode: str  # manual | dynamic
    lauter_method: str  # fly_sparge | batch_sparge_1 | batch_sparge_2 | no_sparge
    base_efficiency_pct: float
    predicted_efficiency_pct: float
    effective_efficiency_pct: float
    lauter_efficiency_pct: float
    ref_lauter_efficiency_pct: float
    lauter_factor: float
    decoction_count: int
    decoction_factor: float
    trub_factor: float
    combined_factor: float
    sparge_to_mash_ratio: float


def calculate_lauter_efficiency(
    mash_liquid_l: float,
    sparge_water_l: float,
    grain_absorption_l: float,
    lauter_method: str = "fly_sparge",
) -> float:
    """Analytical lauter efficiency (0..1) from mash/sparge liquid balance & lautering method.

    Models (after Kai Troester / Braukaiser & packed-bed displacement theory):
    - no_sparge:      1 - (V_abs / V_mash)
    - batch_sparge_1: 1 - (V_abs / V_mash) * (V_abs / (V_abs + V_sparge))
    - batch_sparge_2: 1 - (V_abs / V_mash) * (V_abs / (V_abs + V_sparge / 2))^2
    - fly_sparge:     1 - (V_abs / V_mash) * exp(-0.65 * (V_sparge / V_abs))
    """
    v_mash = max(0.1, mash_liquid_l)
    v_abs = max(0.05, grain_absorption_l)
    v_sparge = max(0.0, sparge_water_l)
    retained_first_run = min(0.95, v_abs / v_mash)

    method = (lauter_method or "fly_sparge").lower()
    if method == "no_sparge" or v_sparge <= 0.01:
        eff = 1.0 - retained_first_run
    elif method == "batch_sparge_1":
        eff = 1.0 - retained_first_run * (v_abs / (v_abs + v_sparge))
    elif method == "batch_sparge_2":
        eff = 1.0 - retained_first_run * ((v_abs / (v_abs + (v_sparge / 2.0))) ** 2)
    else:
        # Continuous fly sparge with realistic dispersion / channeling factor k = 0.65
        eff = 1.0 - retained_first_run * math.exp(-0.65 * (v_sparge / v_abs))

    return max(0.10, min(0.995, eff))


def calculate_decoction_efficiency_factor(
    mash_steps: list[dict[str, object]],
) -> tuple[int, float]:
    """Degressive conversion efficiency boost from decoction steps (capped at +5% relative).

    Thick mash (Dickmaische): +2.5% (1st), +1.2% (2nd), +0.6% (3rd+)
    Thin/liquid mash:         +1.0% (1st), +0.5% (2nd), +0.25% (3rd+)
    """
    thick_schedule = (0.025, 0.012, 0.006)
    thin_schedule = (0.010, 0.005, 0.0025)
    thick_idx = 0
    thin_idx = 0
    bonus = 0.0
    dec_count = 0

    for step in mash_steps:
        if str(step.get("step_type", "")).lower() != "dekoktion":
            continue
        dec_count += 1
        form = str(step.get("decoction_form", "dickmaische") or "dickmaische").lower()
        if form in ("duennmaische", "laeutermaische"):
            bonus += thin_schedule[min(thin_idx, len(thin_schedule) - 1)]
            thin_idx += 1
        else:
            bonus += thick_schedule[min(thick_idx, len(thick_schedule) - 1)]
            thick_idx += 1

    capped_bonus = min(0.05, bonus)
    return dec_count, round(1.0 + capped_bonus, 4)


def calculate_dynamic_efficiency(
    *,
    base_efficiency_pct: float,
    efficiency_mode: str,
    lauter_method: str,
    target_volume_l: float,
    total_grain_kg: float,
    water_balance: WaterBalance,
    grain_absorption_l_per_kg: float,
    trub_loss_l: float,
    mash_steps: list[dict[str, object]],
    ref_lauter_method: str | None = None,
    ref_underlet_water_l: float = 0.0,
    ref_trub_loss_l: float | None = None,
    ref_kettle_volume_l: float | None = None,
) -> DynamicEfficiencyResult:
    """Estimate process-adjusted brewhouse efficiency relative to a standard 12.5 °P infusion brew."""
    mode = "dynamic" if efficiency_mode == "dynamic" else "manual"
    method = lauter_method or "fly_sparge"
    ref_method = ref_lauter_method or method

    # 1. Reference standard brew on the same system scale (12.5 °P, 1:3.5 mash, 12%/h boil-off, infusion)
    ref_vol = (
        max(10.0, ref_kettle_volume_l * 0.65)
        if ref_kettle_volume_l is not None and ref_kettle_volume_l > 0
        else max(10.0, target_volume_l)
    )
    ref_trub = ref_trub_loss_l if ref_trub_loss_l is not None else trub_loss_l
    ref_grain_kg = calculate_total_grain_kg(
        target_volume_l=ref_vol,
        target_og_plato=12.5,
        mash_efficiency_pct=max(20.0, base_efficiency_pct),
    )
    ref_abs_l = max(0.05, ref_grain_kg * grain_absorption_l_per_kg)
    ref_evap_l = ref_vol * 0.12
    ref_total_water_l = ref_vol + max(0.0, ref_trub) + ref_evap_l + ref_abs_l
    ref_mash_l = min(ref_total_water_l, ref_grain_kg * 3.5)
    ref_sparge_l = max(0.0, ref_total_water_l - ref_mash_l - max(0.0, ref_underlet_water_l))
    ref_lauter = calculate_lauter_efficiency(
        mash_liquid_l=ref_mash_l,
        sparge_water_l=ref_sparge_l,
        grain_absorption_l=ref_abs_l,
        lauter_method=ref_method,
    )

    # 2. Actual brew lauter efficiency
    actual_mash_liquid_l = max(
        0.1,
        water_balance.mash_water_l + water_balance.infusion_water_l - water_balance.decoction_evaporation_l,
    )
    actual_abs_l = max(0.05, total_grain_kg * grain_absorption_l_per_kg)
    actual_lauter = (
        calculate_lauter_efficiency(
            mash_liquid_l=actual_mash_liquid_l,
            sparge_water_l=water_balance.sparge_water_l,
            grain_absorption_l=actual_abs_l,
            lauter_method=method,
        )
        if total_grain_kg > 0.05
        else ref_lauter
    )
    lauter_factor = max(0.65, min(1.18, actual_lauter / max(0.10, ref_lauter)))

    # 3. Decoction conversion bonus
    dec_count, decoction_factor = calculate_decoction_efficiency_factor(mash_steps)

    # 4. Kettle trub transfer factor (captures small batches with fixed dead space)
    ref_trub_eff = ref_vol / max(0.1, ref_vol + max(0.0, ref_trub))
    actual_trub_eff = target_volume_l / max(0.1, target_volume_l + max(0.0, trub_loss_l))
    trub_factor = max(0.80, min(1.08, actual_trub_eff / max(0.10, ref_trub_eff)))

    combined_factor = lauter_factor * decoction_factor * trub_factor
    predicted_eff = round(max(25.0, min(92.0, base_efficiency_pct * combined_factor)), 1)
    effective_eff = predicted_eff if mode == "dynamic" else round(base_efficiency_pct, 1)

    sparge_to_mash = (
        round(water_balance.sparge_water_l / water_balance.mash_water_l, 2)
        if water_balance.mash_water_l > 0.1
        else 0.0
    )

    return DynamicEfficiencyResult(
        mode=mode,
        lauter_method=method,
        base_efficiency_pct=round(base_efficiency_pct, 1),
        predicted_efficiency_pct=predicted_eff,
        effective_efficiency_pct=effective_eff,
        lauter_efficiency_pct=round(actual_lauter * 100.0, 1),
        ref_lauter_efficiency_pct=round(ref_lauter * 100.0, 1),
        lauter_factor=round(lauter_factor, 4),
        decoction_count=dec_count,
        decoction_factor=round(decoction_factor, 4),
        trub_factor=round(trub_factor, 4),
        combined_factor=round(combined_factor, 4),
        sparge_to_mash_ratio=sparge_to_mash,
    )


# ---------------------------------------------------------------------------
# Water Balance incl. Underlet Water (negative sparge water)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class WaterBalance:
    total_water_l: float
    mash_water_l: float  # Mash water (strike water)
    underlet_water_l: float  # Underlet water (lauter tun below false bottom)
    sparge_water_l: float  # Sparge water = max(0, total - mash - infusion - underlet)
    pre_boil_volume_l: float  # Pre-boil volume (hot, 100 °C)
    post_boil_hot_volume_l: float  # Post-boil volume (hot, 100 °C)
    evaporation_loss_l: float  # Main wort boil evaporation
    grain_absorption_l: float
    mash_volume_l: float  # Peak mash volume (mash water + infusion + grain displacement)
    strike_temp_c: float  # Strike water temperature
    infusion_water_l: float = 0.0  # Additional hot water added via infusion mash steps
    decoction_evaporation_l: float = 0.0  # Evaporation during decoction partial-mash boils


def calculate_water_balance(
    target_volume_l: float,
    total_grain_kg: float,
    mash_water_ratio_l_per_kg: float,
    boil_time_min: int,
    evaporation_rate_l_per_h: float,
    trub_loss_l: float,
    underlet_water_l: float,
    grain_absorption_l_per_kg: float,
    cooling_shrinkage_pct: float,
    grain_temp_c: float,
    mash_in_target_temp_c: float,
    infusion_water_l: float = 0.0,
    decoction_evaporation_l: float = 0.0,
) -> WaterBalance:
    """Calculates cold brewing water balance & hot kettle volumes (incl. boil-off, decoction & infusion).

    Cold total water (20 °C) = target_volume_l + trub_loss_l + boil evaporation
                               + decoction evaporation + grain absorption.
    Hot kettle volumes (100 °C) include thermal expansion (`1 / (1 - cooling_shrinkage_pct/100)`)
    for accurate dipstick gauging, without double-counting thermal expansion as lost cold water.
    """
    shrink_factor = max(0.85, 1.0 - (cooling_shrinkage_pct / 100.0))
    post_boil_hot_volume_l = (target_volume_l / shrink_factor) + trub_loss_l
    evaporation_loss_l = evaporation_rate_l_per_h * (boil_time_min / 60.0)
    pre_boil_volume_l = post_boil_hot_volume_l + evaporation_loss_l
    grain_absorption_l = total_grain_kg * grain_absorption_l_per_kg
    dec_evap = max(0.0, decoction_evaporation_l)
    inf_water = max(0.0, infusion_water_l)

    # Cold total water demand (20 °C): thermal expansion shrinks back during chilling and is not lost
    total_water_l = target_volume_l + trub_loss_l + evaporation_loss_l + dec_evap + grain_absorption_l
    mash_water_l = total_grain_kg * mash_water_ratio_l_per_kg
    if mash_water_l > total_water_l > 0:
        mash_water_l = total_water_l

    underlet = max(0.0, underlet_water_l)
    # Underlet water and mash infusion water both reduce sparge water directly
    sparge_water_l = max(0.0, total_water_l - mash_water_l - inf_water - underlet)
    # If mash + infusion + underlet already exceeds computed total water, adjust total water upward
    effective_total_water_l = max(total_water_l, mash_water_l + inf_water + underlet + sparge_water_l)

    mash_volume_l = max(
        mash_water_l,
        mash_water_l + inf_water - dec_evap + (total_grain_kg * 0.67),
    )

    if mash_water_ratio_l_per_kg > 0:
        strike_temp_c = (
            (0.41 / mash_water_ratio_l_per_kg) * (mash_in_target_temp_c - grain_temp_c)
            + mash_in_target_temp_c
        )
    else:
        strike_temp_c = mash_in_target_temp_c

    return WaterBalance(
        total_water_l=round(effective_total_water_l, 2),
        mash_water_l=round(mash_water_l, 2),
        underlet_water_l=round(underlet, 2),
        sparge_water_l=round(sparge_water_l, 2),
        pre_boil_volume_l=round(pre_boil_volume_l, 2),
        post_boil_hot_volume_l=round(post_boil_hot_volume_l, 2),
        evaporation_loss_l=round(evaporation_loss_l, 2),
        grain_absorption_l=round(grain_absorption_l, 2),
        mash_volume_l=round(mash_volume_l, 2),
        strike_temp_c=round(strike_temp_c, 1),
        infusion_water_l=round(inf_water, 2),
        decoction_evaporation_l=round(dec_evap, 2),
    )


@dataclass(frozen=True)
class MashRatioRecommendation:
    recommended_ratio_l_per_kg: float
    evaporation_pct_per_h: float
    mash_thickness_status: str  # thick | optimal | thin


def recommend_mash_water_ratio(
    *,
    total_grain_kg: float,
    total_water_l: float,
    evaporation_rate_l_per_h: float,
    pre_boil_volume_l: float,
    current_ratio_l_per_kg: float,
    underlet_water_l: float = 0.0,
    infusion_water_l: float = 0.0,
    mash_tun_volume_l: float | None = None,
) -> MashRatioRecommendation:
    """Recommend a practical mash water ratio (L/kg) considering grain mass, boil-off & vessel limits.

    Larger grain bills and high-power systems (high evaporation rates) benefit from thinner mashes
    (3.8-4.2 L/kg) to prevent scorching and sluggish lautering while staying within mash tun
    headspace and leaving enough sparge water.
    """
    evap_pct = (
        round((evaporation_rate_l_per_h / pre_boil_volume_l) * 100.0, 1)
        if pre_boil_volume_l > 0.1
        else 0.0
    )

    if total_grain_kg <= 0.05:
        status = "thick" if current_ratio_l_per_kg < 3.0 else ("thin" if current_ratio_l_per_kg > 4.8 else "optimal")
        return MashRatioRecommendation(
            recommended_ratio_l_per_kg=3.5,
            evaporation_pct_per_h=evap_pct,
            mash_thickness_status=status,
        )

    grain_bonus = min(0.45, max(0.0, (total_grain_kg - 4.5) * 0.05))
    evap_bonus = min(
        0.35,
        max(
            0.0,
            (evap_pct - 10.0) * 0.035,
            (evaporation_rate_l_per_h - 3.5) * 0.06,
        ),
    )
    desired = min(4.3, 3.5 + grain_bonus + evap_bonus)

    # Keep a healthy sparge share (~20% of remaining brewing water) when water budget is tight
    available_water = max(0.0, total_water_l - max(0.0, underlet_water_l) - max(0.0, infusion_water_l))
    max_by_water = max(2.8, (available_water * 0.80) / total_grain_kg) if available_water > 0 else desired

    max_by_tun = desired
    if mash_tun_volume_l is not None and mash_tun_volume_l > 0:
        safe_tun = 0.90 * mash_tun_volume_l - max(0.0, infusion_water_l) - (total_grain_kg * 0.67)
        max_by_tun = max(2.5, safe_tun / total_grain_kg)

    recommended = round(max(2.8, min(4.5, desired, max_by_water, max_by_tun)), 1)

    if current_ratio_l_per_kg < max(3.0, recommended - 0.35):
        status = "thick"
    elif current_ratio_l_per_kg > 4.8:
        status = "thin"
    else:
        status = "optimal"

    return MashRatioRecommendation(
        recommended_ratio_l_per_kg=recommended,
        evaporation_pct_per_h=evap_pct,
        mash_thickness_status=status,
    )


def calculate_expected_pre_boil_plato(
    target_og_plato: float,
    pre_boil_volume_l: float,
    post_boil_hot_volume_l: float,
) -> float:
    """Calculate expected pre-boil gravity (°P at 20 °C) from target OG and boil concentration ratio."""
    if target_og_plato <= 0 or pre_boil_volume_l <= 0.1 or post_boil_hot_volume_l <= 0.1:
        return 0.0
    ratio = post_boil_hot_volume_l / pre_boil_volume_l
    if ratio >= 1.0:
        return round(target_og_plato, 2)
    extract_per_l_pre = ratio * plato_to_sg(target_og_plato) * (target_og_plato / 100.0)
    plato = extract_per_l_pre * 100.0
    for _ in range(10):
        sg = plato_to_sg(plato)
        next_plato = (extract_per_l_pre / sg) * 100.0
        if abs(next_plato - plato) < 1e-4:
            plato = next_plato
            break
        plato = next_plato
    return round(max(0.0, min(40.0, plato)), 2)


@dataclass(frozen=True)
class BrewDayLiveStatus:
    expected_pre_boil_plato: float
    effective_grain_kg: float
    planned_grain_kg: float
    grain_delta_kg: float
    actual_total_water_l: float | None
    planned_total_water_l: float
    measured_evaporation_rate_l_per_h: float | None
    evaporation_source: str | None  # mid_boil | post_boil | None
    projected_post_boil_hot_l: float | None
    projected_post_boil_cold_l: float | None
    projected_og_plato: float | None
    recommended_top_up_water_l: float | None
    recommended_boil_delta_min: int | None
    status: str  # on_track | high_evaporation | low_evaporation | no_data


def _project_plato_by_volume_ratio(source_plato: float, source_vol_l: float, target_vol_l: float) -> float:
    """Project gravity (°P) when concentrating or diluting pure water from source_vol_l to target_vol_l."""
    if source_plato <= 0 or source_vol_l <= 0.1 or target_vol_l <= 0.1:
        return 0.0
    extract_per_l = (source_vol_l / target_vol_l) * plato_to_sg(source_plato) * (source_plato / 100.0)
    plato = extract_per_l * 100.0
    for _ in range(10):
        sg = plato_to_sg(plato)
        next_plato = (extract_per_l / sg) * 100.0
        if abs(next_plato - plato) < 1e-4:
            plato = next_plato
            break
        plato = next_plato
    return round(max(0.0, min(40.0, plato)), 2)


def calculate_brew_day_live_status(
    *,
    target_volume_l: float,
    target_og_plato: float,
    planned_grain_kg: float,
    water_balance: WaterBalance,
    planned_boil_time_min: int,
    planned_evaporation_rate_l_per_h: float,
    trub_loss_l: float,
    cooling_shrinkage_pct: float,
    actual_grain_delta_kg: float | None = None,
    actual_mash_water_l: float | None = None,
    actual_extra_mash_water_l: float | None = None,
    actual_sparge_water_l: float | None = None,
    measured_pre_boil_volume_l: float | None = None,
    measured_pre_boil_plato: float | None = None,
    actual_mid_boil_min: int | None = None,
    actual_mid_boil_volume_l: float | None = None,
    actual_mid_boil_plato: float | None = None,
    actual_boil_time_min: int | None = None,
    actual_top_up_water_l: float | None = None,
    measured_post_boil_volume_l: float | None = None,
) -> BrewDayLiveStatus:
    """Compute live brew-day actuals, real evaporation rate (L/h), end-of-boil forecast & corrections."""
    shrink_factor = max(0.85, 1.0 - (cooling_shrinkage_pct / 100.0))
    expected_pre_boil_plato = calculate_expected_pre_boil_plato(
        target_og_plato=target_og_plato,
        pre_boil_volume_l=water_balance.pre_boil_volume_l,
        post_boil_hot_volume_l=water_balance.post_boil_hot_volume_l,
    )

    grain_delta = float(actual_grain_delta_kg or 0.0)
    effective_grain_kg = round(max(0.0, planned_grain_kg + grain_delta), 3)

    has_water_actuals = any(
        v is not None
        for v in (actual_mash_water_l, actual_extra_mash_water_l, actual_sparge_water_l, actual_top_up_water_l)
    )
    actual_total_water_l: float | None = None
    if has_water_actuals:
        mash_w = actual_mash_water_l if actual_mash_water_l is not None else water_balance.mash_water_l
        extra_w = actual_extra_mash_water_l or 0.0
        sparge_w = actual_sparge_water_l if actual_sparge_water_l is not None else water_balance.sparge_water_l
        top_up_w = actual_top_up_water_l or 0.0
        actual_total_water_l = round(
            max(0.0, mash_w + extra_w + water_balance.underlet_water_l + water_balance.infusion_water_l + sparge_w + top_up_w),
            2,
        )

    eff_boil_min = actual_boil_time_min if actual_boil_time_min is not None else planned_boil_time_min
    top_up = max(0.0, float(actual_top_up_water_l or 0.0))

    # 1. Measure real evaporation rate from mid-boil gauging (preferred live) or post-boil volume
    measured_evap_rate: float | None = None
    evap_source: str | None = None
    if (
        measured_pre_boil_volume_l is not None
        and measured_pre_boil_volume_l > 0.1
        and actual_mid_boil_volume_l is not None
        and actual_mid_boil_min is not None
        and actual_mid_boil_min > 0
    ):
        evap_l_h = max(0.0, (measured_pre_boil_volume_l - actual_mid_boil_volume_l) / (actual_mid_boil_min / 60.0))
        measured_evap_rate = round(evap_l_h, 2)
        evap_source = "mid_boil"
    elif (
        measured_pre_boil_volume_l is not None
        and measured_pre_boil_volume_l > 0.1
        and measured_post_boil_volume_l is not None
        and measured_post_boil_volume_l > 0.1
        and eff_boil_min > 0
    ):
        # Back-calculate hot post-boil kettle volume before any cold top-up dilution
        cast_out_before_topup = max(0.1, measured_post_boil_volume_l - top_up)
        post_boil_hot_actual = (cast_out_before_topup / shrink_factor) + trub_loss_l
        evap_l_h = max(0.0, (measured_pre_boil_volume_l - post_boil_hot_actual) / (eff_boil_min / 60.0))
        measured_evap_rate = round(evap_l_h, 2)
        evap_source = "post_boil"

    # 2. Project end-of-boil volume & gravity
    eff_evap_rate = (
        measured_evap_rate if measured_evap_rate is not None else max(0.0, planned_evaporation_rate_l_per_h)
    )
    projected_post_boil_hot_l: float | None = None
    projected_post_boil_cold_l: float | None = None
    projected_og_plato: float | None = None
    ref_vol: float | None = None
    ref_plato: float | None = None

    if actual_mid_boil_volume_l is not None and actual_mid_boil_min is not None and actual_mid_boil_min > 0:
        remaining_min = max(0, eff_boil_min - actual_mid_boil_min)
        projected_post_boil_hot_l = round(
            max(0.1, actual_mid_boil_volume_l - eff_evap_rate * (remaining_min / 60.0)),
            2,
        )
        if actual_mid_boil_plato is not None and actual_mid_boil_plato > 0:
            ref_vol, ref_plato = actual_mid_boil_volume_l, actual_mid_boil_plato
        elif measured_pre_boil_volume_l and measured_pre_boil_plato:
            ref_vol, ref_plato = measured_pre_boil_volume_l, measured_pre_boil_plato
    elif measured_pre_boil_volume_l is not None and measured_pre_boil_volume_l > 0.1:
        projected_post_boil_hot_l = round(
            max(0.1, measured_pre_boil_volume_l - eff_evap_rate * (eff_boil_min / 60.0)),
            2,
        )
        if measured_pre_boil_plato is not None and measured_pre_boil_plato > 0:
            ref_vol, ref_plato = measured_pre_boil_volume_l, measured_pre_boil_plato

    if projected_post_boil_hot_l is not None:
        cold_before_topup = max(0.0, (projected_post_boil_hot_l - trub_loss_l) * shrink_factor)
        projected_post_boil_cold_l = round(cold_before_topup + top_up, 2)
        if ref_vol is not None and ref_plato is not None:
            og_before_topup = _project_plato_by_volume_ratio(ref_plato, ref_vol, projected_post_boil_hot_l)
            if top_up > 0 and cold_before_topup > 0.1:
                projected_og_plato = _project_plato_by_volume_ratio(
                    og_before_topup, cold_before_topup, cold_before_topup + top_up
                )
            else:
                projected_og_plato = og_before_topup

    # 3. Actionable mid-brew correction hints (water top-up OR boil-time adjustment)
    rec_top_up: float | None = None
    rec_boil_delta: int | None = None

    if projected_og_plato is not None and target_og_plato > 0 and projected_post_boil_cold_l is not None:
        if projected_og_plato > target_og_plato + 0.3 and projected_post_boil_cold_l > 0.1:
            num = projected_og_plato * plato_to_sg(projected_og_plato)
            den = target_og_plato * plato_to_sg(target_og_plato)
            if den > 0 and num > den:
                rec_top_up = round(projected_post_boil_cold_l * ((num / den) - 1.0), 1)
        elif projected_og_plato < target_og_plato - 0.3 and eff_evap_rate > 0.2 and projected_post_boil_hot_l:
            num = projected_og_plato * plato_to_sg(projected_og_plato)
            den = target_og_plato * plato_to_sg(target_og_plato)
            if den > 0 and num < den:
                target_hot = projected_post_boil_hot_l * (num / den)
                extra_boil_l = max(0.0, projected_post_boil_hot_l - target_hot)
                rec_boil_delta = round((extra_boil_l / eff_evap_rate) * 60.0)
    elif projected_post_boil_cold_l is not None:
        if projected_post_boil_cold_l < target_volume_l - 0.5:
            rec_top_up = round(target_volume_l - projected_post_boil_cold_l, 1)
        elif projected_post_boil_cold_l > target_volume_l + 0.5 and eff_evap_rate > 0.2:
            extra_hot_l = (projected_post_boil_cold_l - target_volume_l) / shrink_factor
            rec_boil_delta = round((extra_hot_l / eff_evap_rate) * 60.0)

    # 4. Overall evaporation / tracking status
    if measured_evap_rate is not None:
        if measured_evap_rate > planned_evaporation_rate_l_per_h * 1.15 + 0.3:
            live_status = "high_evaporation"
        elif measured_evap_rate < planned_evaporation_rate_l_per_h * 0.85 - 0.3:
            live_status = "low_evaporation"
        else:
            live_status = "on_track"
    elif projected_post_boil_cold_l is not None:
        live_status = "on_track"
    else:
        live_status = "no_data"

    return BrewDayLiveStatus(
        expected_pre_boil_plato=expected_pre_boil_plato,
        effective_grain_kg=effective_grain_kg,
        planned_grain_kg=round(planned_grain_kg, 3),
        grain_delta_kg=round(grain_delta, 3),
        actual_total_water_l=actual_total_water_l,
        planned_total_water_l=water_balance.total_water_l,
        measured_evaporation_rate_l_per_h=measured_evap_rate,
        evaporation_source=evap_source,
        projected_post_boil_hot_l=projected_post_boil_hot_l,
        projected_post_boil_cold_l=projected_post_boil_cold_l,
        projected_og_plato=projected_og_plato,
        recommended_top_up_water_l=rec_top_up,
        recommended_boil_delta_min=rec_boil_delta,
        status=live_status,
    )


def effective_mash_in_target_temp(
    steps: list[dict[str, object]], fallback_temp_c: float = 57.0
) -> float:
    """Derive the mash-in target temperature directly from the mash schedule (KBH2-style)."""
    for step in steps:
        if str(step.get("step_type", "")).lower() == "einmaischen":
            return float(step.get("temp_c", fallback_temp_c))  # type: ignore[arg-type]
    if steps:
        return float(steps[0].get("temp_c", fallback_temp_c))  # type: ignore[arg-type]
    return float(fallback_temp_c)


def calculate_strike_water_temp(
    mash_in_target_temp_c: float,
    grain_temp_c: float,
    mash_water_l: float,
    initial_grain_kg: float,
) -> float:
    """Calculate required strike water temperature for the grain mass added at mash-in."""
    if mash_water_l <= 0.05 or initial_grain_kg <= 0.0:
        return round(mash_in_target_temp_c, 1)
    ratio = mash_water_l / initial_grain_kg
    strike = (0.41 / ratio) * (mash_in_target_temp_c - grain_temp_c) + mash_in_target_temp_c
    return round(strike, 1)


# ---------------------------------------------------------------------------
# Extended Mash Schedule Calculation (KBH2-style: grain additions, infusion, decoction)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class MashStepComputed:
    name: str
    step_type: str
    temp_c: float
    duration_min: int
    ramp_min: int
    start_min: int
    end_min: int
    infusion_water_l: float | None
    decoction_volume_l: float | None
    decoction_share_pct: float | None
    notes: str
    strike_water_temp_c: float | None = None
    added_grain_kg: float = 0.0
    cumulative_grain_kg: float = 0.0
    added_malt_names: tuple[str, ...] = ()
    malt_target: str = "hauptmaische"
    mash_volume_l: float = 0.0
    decoction_form: str = "dickmaische"
    decoction_rest_temp_c: float | None = None
    decoction_rest_min: int | None = None
    decoction_boil_min: int | None = None
    main_mash_remaining_l: float | None = None
    main_mash_hold_temp_c: float | None = None
    main_mash_hold_min: int | None = None
    decoction_ramp_to_rest_min: int | None = None
    decoction_ramp_to_boil_min: int | None = None
    decoction_evaporation_l: float | None = None
    estimated_return_temp_c: float | None = None


@dataclass(frozen=True)
class MashTemperaturePoint:
    min: int
    main_temp_c: float
    decoction_temp_c: float | None
    label: str


def _resolve_step_grain_kg(
    steps: list[dict[str, object]],
    total_grain_kg: float,
    malt_step_weights: dict[int, list[tuple[str, float]]] | None = None,
) -> tuple[list[float], list[tuple[str, ...]]]:
    """Determine grain mass (kg) and malt names added at each mash step."""
    n = len(steps)
    if n == 0:
        return [], []

    # Priority 1: Explicit per-malt mash_step_index assignments (when any malt targets step > 0)
    has_explicit_malt_steps = bool(
        malt_step_weights and any(k > 0 and len(v) > 0 for k, v in malt_step_weights.items())
    )
    if has_explicit_malt_steps and malt_step_weights is not None:
        kg_per_step = [0.0] * n
        names_per_step: list[list[str]] = [[] for _ in range(n)]
        for step_idx, entries in malt_step_weights.items():
            clamped = max(0, min(n - 1, step_idx))
            for m_name, m_kg in entries:
                if m_kg > 0:
                    kg_per_step[clamped] += m_kg
                    names_per_step[clamped].append(m_name)
        return [round(v, 3) for v in kg_per_step], [tuple(ns) for ns in names_per_step]

    # Priority 2: Step-level manual grain_share_pct overrides
    has_step_shares = any(step.get("grain_share_pct") is not None for step in steps)
    if has_step_shares:
        shares: list[float | None] = [
            float(step["grain_share_pct"]) if step.get("grain_share_pct") is not None else None  # type: ignore[arg-type]
            for step in steps
        ]
        assigned_other = sum(s for idx, s in enumerate(shares) if idx > 0 and s is not None)
        if shares[0] is None:
            shares[0] = max(0.0, 100.0 - assigned_other)
        resolved_shares = [max(0.0, s or 0.0) for s in shares]
        total_share = sum(resolved_shares)
        norm = total_share if total_share > 0 else 100.0
        kg_per_step = [round(total_grain_kg * (s / norm), 3) for s in resolved_shares]
        return kg_per_step, [() for _ in range(n)]

    # Default: 100% grain mashed in at step 0
    default_kg = [round(total_grain_kg, 3)] + [0.0] * (n - 1)
    default_names: list[tuple[str, ...]] = [()] * n
    if malt_step_weights and 0 in malt_step_weights:
        default_names[0] = tuple(name for name, kg in malt_step_weights[0] if kg > 0)
    return default_kg, default_names


def calculate_mash_schedule(
    steps: list[dict[str, object]],
    total_grain_kg: float,
    mash_water_l: float,
    mash_in_target_temp_c: float,
    default_ramp_rate_c_per_min: float = 1.0,
    grain_temp_c: float = 20.0,
    malt_step_weights: dict[int, list[tuple[str, float]]] | None = None,
    evaporation_rate_l_per_h: float = 0.0,
) -> list[MashStepComputed]:
    """Calculates timestamps, heating ramps, grain additions, infusion water & decoction pulls."""
    results: list[MashStepComputed] = []
    eff_start_temp = effective_mash_in_target_temp(steps, mash_in_target_temp_c)
    current_temp = eff_start_temp
    current_water_l = max(0.1, mash_water_l)
    grain_kg_total = max(0.0, total_grain_kg)
    step_grain_kg, step_malt_names = _resolve_step_grain_kg(steps, grain_kg_total, malt_step_weights)
    cumulative_grain_kg = 0.0
    cursor_min = 0

    for idx, step in enumerate(steps):
        name = str(step.get("name", "Rast"))
        step_type = str(step.get("step_type", "temperatur"))
        target_temp = float(step.get("temp_c", 63.0))  # type: ignore[arg-type]
        duration = int(step.get("duration_min", 20))  # type: ignore[arg-type]
        ramp_rate = float(step.get("ramp_rate_c_per_min") or default_ramp_rate_c_per_min or 1.0)  # type: ignore[arg-type]
        infusion_temp = float(step.get("infusion_water_temp_c") or 98.0)  # type: ignore[arg-type]
        infusion_override = step.get("infusion_water_l_override")
        decoction_boil_raw = step.get("decoction_boil_min")
        decoction_boil = int(decoction_boil_raw) if decoction_boil_raw is not None else 15  # type: ignore[arg-type]
        decoction_rest_temp_raw = step.get("decoction_rest_temp_c")
        decoction_rest_temp = (
            float(decoction_rest_temp_raw) if decoction_rest_temp_raw is not None else None  # type: ignore[arg-type]
        )
        decoction_rest_min_raw = step.get("decoction_rest_min")
        decoction_rest_min = (
            int(decoction_rest_min_raw) if decoction_rest_min_raw is not None else None  # type: ignore[arg-type]
        )
        decoction_form = str(step.get("decoction_form") or "dickmaische")
        decoction_share_override = step.get("decoction_share_override_pct")
        malt_target = str(step.get("malt_target") or "hauptmaische")
        notes = str(step.get("notes", ""))

        added_grain = step_grain_kg[idx] if idx < len(step_grain_kg) else 0.0
        added_names = step_malt_names[idx] if idx < len(step_malt_names) else ()
        prev_grain_kg = cumulative_grain_kg

        strike_temp: float | None = None
        infusion_l: float | None = None
        decoction_l: float | None = None
        decoction_pct: float | None = None
        main_mash_remaining_l: float | None = None
        main_mash_hold_temp_c: float | None = None
        main_mash_hold_min: int | None = None
        dec_ramp_to_rest_min: int | None = None
        dec_ramp_to_boil_min: int | None = None
        dec_evap_l: float | None = None
        estimated_return_temp_c: float | None = None

        if step_type == "einmaischen":
            cumulative_grain_kg += added_grain
            strike_temp = calculate_strike_water_temp(
                mash_in_target_temp_c=target_temp,
                grain_temp_c=grain_temp_c,
                mash_water_l=current_water_l,
                initial_grain_kg=added_grain if added_grain > 0 else grain_kg_total,
            )
            ramp_min = 0
        elif step_type == "infusion":
            # Infusion mashing (Palmer / KBH): include thermal mass of any late grain addition
            delta = max(0.0, target_temp - current_temp)
            heat_existing = delta * (0.41 * prev_grain_kg + current_water_l)
            heat_new_grain = max(0.0, 0.41 * added_grain * (target_temp - grain_temp_c))
            denom = max(1.0, infusion_temp - target_temp)
            if infusion_override is not None and float(infusion_override) > 0:  # type: ignore[arg-type]
                infusion_l = round(float(infusion_override), 2)  # type: ignore[arg-type]
            else:
                infusion_l = round((heat_existing + heat_new_grain) / denom, 2)
            current_water_l += infusion_l
            cumulative_grain_kg += added_grain
            ramp_min = 3 if (delta > 0 or infusion_l > 0) else 0
        elif step_type == "dekoktion":
            form_factors = {
                "dickmaische": 1.15,
                "duennmaische": 1.08,
                "laeutermaische": 1.05,
            }
            form_factor = form_factors.get(decoction_form.lower(), 1.15)
            delta = max(0.0, target_temp - current_temp)
            denom = max(5.0, 100.0 - current_temp)
            # If cold malt is added into main mash at this step, slightly more decoction heat is required
            extra_share = 0.0
            total_thermal_mass = max(1.0, 0.41 * prev_grain_kg + current_water_l)
            if added_grain > 0 and malt_target != "teilmaische":
                extra_heat = 0.41 * added_grain * max(0.0, target_temp - grain_temp_c)
                extra_share = (extra_heat / (total_thermal_mass * denom)) * form_factor
            if decoction_share_override is not None and float(decoction_share_override) > 0:  # type: ignore[arg-type]
                share = min(0.85, float(decoction_share_override) / 100.0)  # type: ignore[arg-type]
            else:
                share = min(0.75, ((delta / denom) * form_factor) + extra_share)
            cumulative_grain_kg += added_grain
            mash_vol_before_evap = current_water_l + cumulative_grain_kg * 0.67
            decoction_pct = round(share * 100.0, 1)
            decoction_l = round(mash_vol_before_evap * share, 2)
            main_mash_remaining_l = round(max(0.0, mash_vol_before_evap - decoction_l), 2)
            main_mash_hold_temp_c = round(current_temp, 1)

            # Expected main-mash return temperature for the effective decoction share
            effective_share = max(0.0, share - extra_share)
            achieved_delta = (effective_share / form_factor) * denom
            estimated_return_temp_c = round(min(100.0, current_temp + achieved_delta), 1)

            # Heating partial mash (optional saccharification rest + boil at 100 °C)
            dec_rate = max(0.5, ramp_rate * 1.5)
            if (
                decoction_rest_temp is not None
                and decoction_rest_min is not None
                and decoction_rest_min > 0
                and decoction_rest_temp > current_temp
                and decoction_rest_temp < 100.0
            ):
                dec_ramp_to_rest_min = max(1, round((decoction_rest_temp - current_temp) / dec_rate))
                dec_ramp_to_boil_min = max(1, round((100.0 - decoction_rest_temp) / dec_rate))
                ramp_min = max(
                    10,
                    dec_ramp_to_rest_min + decoction_rest_min + dec_ramp_to_boil_min + decoction_boil,
                )
            else:
                dec_ramp_to_boil_min = max(1, round((100.0 - current_temp) / dec_rate))
                ramp_min = max(10, dec_ramp_to_boil_min + decoction_boil)
            main_mash_hold_min = ramp_min

            # Account for step-level decoction boil-off evaporation
            if evaporation_rate_l_per_h > 0 and decoction_boil > 0:
                dec_evap_l = round((evaporation_rate_l_per_h * 0.5) * (decoction_boil / 60.0), 2)
                current_water_l = max(0.1, current_water_l - dec_evap_l)
            else:
                dec_evap_l = 0.0
        else:
            cumulative_grain_kg += added_grain
            delta = abs(target_temp - current_temp)
            ramp_min = round(delta / max(0.2, ramp_rate)) if delta >= 0.5 else 0

        start_min = cursor_min + ramp_min
        end_min = start_min + duration
        mash_vol_now = round(current_water_l + cumulative_grain_kg * 0.67, 2)
        results.append(
            MashStepComputed(
                name=name,
                step_type=step_type,
                temp_c=round(target_temp, 1),
                duration_min=duration,
                ramp_min=ramp_min,
                start_min=start_min,
                end_min=end_min,
                infusion_water_l=infusion_l,
                decoction_volume_l=decoction_l,
                decoction_share_pct=decoction_pct,
                notes=notes,
                strike_water_temp_c=strike_temp,
                added_grain_kg=round(added_grain, 3),
                cumulative_grain_kg=round(cumulative_grain_kg, 3),
                added_malt_names=added_names,
                malt_target=malt_target,
                mash_volume_l=mash_vol_now,
                decoction_form=decoction_form,
                decoction_rest_temp_c=decoction_rest_temp,
                decoction_rest_min=decoction_rest_min,
                decoction_boil_min=decoction_boil if step_type == "dekoktion" else None,
                main_mash_remaining_l=main_mash_remaining_l,
                main_mash_hold_temp_c=main_mash_hold_temp_c,
                main_mash_hold_min=main_mash_hold_min,
                decoction_ramp_to_rest_min=dec_ramp_to_rest_min,
                decoction_ramp_to_boil_min=dec_ramp_to_boil_min,
                decoction_evaporation_l=dec_evap_l,
                estimated_return_temp_c=estimated_return_temp_c,
            )
        )
        cursor_min = end_min
        current_temp = target_temp

    return results


def calculate_mash_temperature_series(
    computed_steps: list[MashStepComputed],
    default_ramp_rate_c_per_min: float = 1.0,
) -> list[MashTemperaturePoint]:
    """Generate dual-curve mash temperature timeline (main mash + partial decoction mash)."""
    if not computed_steps:
        return []

    points: list[MashTemperaturePoint] = []
    first = computed_steps[0]
    points.append(
        MashTemperaturePoint(
            min=0,
            main_temp_c=first.temp_c,
            decoction_temp_c=None,
            label=first.name,
        )
    )

    prev_temp = first.temp_c
    prev_end = 0
    dec_rate = max(0.5, (default_ramp_rate_c_per_min or 1.0) * 1.5)

    for idx, s in enumerate(computed_steps):
        if s.step_type == "dekoktion" and s.ramp_min > 0:
            pull_start = prev_end
            boil_min = max(0, s.decoction_boil_min or 15)
            # Mark pull start: main mash stays at prev_temp, partial mash splits off
            points.append(
                MashTemperaturePoint(
                    min=pull_start,
                    main_temp_c=prev_temp,
                    decoction_temp_c=prev_temp,
                    label=f"{s.name} (Teilmaische ziehen)",
                )
            )
            cursor = pull_start
            if (
                s.decoction_rest_temp_c is not None
                and s.decoction_rest_min is not None
                and s.decoction_rest_min > 0
                and s.decoction_rest_temp_c > prev_temp
                and s.decoction_rest_temp_c < 100.0
            ):
                ramp_to_rest = max(1, round((s.decoction_rest_temp_c - prev_temp) / dec_rate))
                rest_start = min(s.start_min - boil_min - 1, cursor + ramp_to_rest)
                rest_end = min(s.start_min - boil_min - 1, rest_start + s.decoction_rest_min)
                if rest_start > cursor:
                    points.append(
                        MashTemperaturePoint(
                            min=rest_start,
                            main_temp_c=prev_temp,
                            decoction_temp_c=round(s.decoction_rest_temp_c, 1),
                            label=f"{s.name} (Teilmaische-Rast Start)",
                        )
                    )
                if rest_end > rest_start:
                    points.append(
                        MashTemperaturePoint(
                            min=rest_end,
                            main_temp_c=prev_temp,
                            decoction_temp_c=round(s.decoction_rest_temp_c, 1),
                            label=f"{s.name} (Teilmaische-Rast Ende)",
                        )
                    )
                cursor = rest_end

            boil_start = max(cursor + 1, s.start_min - boil_min)
            if boil_start < s.start_min:
                points.append(
                    MashTemperaturePoint(
                        min=boil_start,
                        main_temp_c=prev_temp,
                        decoction_temp_c=100.0,
                        label=f"{s.name} (Teilmaische kochen)",
                    )
                )
            if s.start_min - 1 > boil_start:
                points.append(
                    MashTemperaturePoint(
                        min=s.start_min - 1,
                        main_temp_c=prev_temp,
                        decoction_temp_c=100.0,
                        label=f"{s.name} (Zubrühen)",
                    )
                )
            # Rejoin main mash at target temp
            points.append(
                MashTemperaturePoint(
                    min=s.start_min,
                    main_temp_c=s.temp_c,
                    decoction_temp_c=s.temp_c,
                    label=f"{s.name} (Start)",
                )
            )
            if s.end_min > s.start_min:
                points.append(
                    MashTemperaturePoint(
                        min=s.end_min,
                        main_temp_c=s.temp_c,
                        decoction_temp_c=None,
                        label=f"{s.name} (Ende)",
                    )
                )
        else:
            if idx > 0 or s.start_min > 0:
                points.append(
                    MashTemperaturePoint(
                        min=s.start_min,
                        main_temp_c=s.temp_c,
                        decoction_temp_c=None,
                        label=f"{s.name} (Start)",
                    )
                )
            if s.end_min > s.start_min:
                points.append(
                    MashTemperaturePoint(
                        min=s.end_min,
                        main_temp_c=s.temp_c,
                        decoction_temp_c=None,
                        label=f"{s.name} (Ende)",
                    )
                )

        prev_temp = s.temp_c
        prev_end = s.end_min

    return points


# ---------------------------------------------------------------------------
# Vessel Geometry, Dipstick Fill Heights & Chronological Volume Timeline
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class VolumeTimelinePoint:
    time_min: int
    phase: str
    label: str
    vessel: str  # maischebottich | sudpfanne | gaerfass
    volume_l: float
    temp_c: float
    fill_height_cm: float | None
    rim_distance_cm: float | None


def calculate_vessel_dipstick(
    volume_l: float,
    diameter_cm: float | None,
    height_cm: float | None = None,
) -> tuple[float | None, float | None, float | None]:
    """Calculate cylindrical fill height (cm from bottom), rim distance (cm from top), and L/cm."""
    if diameter_cm is None or diameter_cm <= 0:
        return None, None, None
    radius_cm = diameter_cm / 2.0
    area_cm2 = math.pi * (radius_cm**2)
    liters_per_cm = area_cm2 / 1000.0
    if liters_per_cm <= 0:
        return None, None, None
    fill_cm = max(0.0, volume_l / liters_per_cm)
    rim_cm = (height_cm - fill_cm) if (height_cm is not None and height_cm > 0) else None
    return (
        round(fill_cm, 1),
        round(rim_cm, 1) if rim_cm is not None else None,
        round(liters_per_cm, 3),
    )


def calculate_volume_timeline(
    *,
    water_balance: WaterBalance,
    mash_schedule: list[MashStepComputed],
    boil_time_min: int,
    target_volume_l: float,
    mash_tun_diameter_cm: float | None = None,
    mash_tun_height_cm: float | None = None,
    boil_kettle_diameter_cm: float | None = None,
    boil_kettle_height_cm: float | None = None,
) -> list[VolumeTimelinePoint]:
    """Build chronological brew-day volume & dipstick fill-height timeline for easy gauging."""
    eff_mash_dia = mash_tun_diameter_cm or boil_kettle_diameter_cm
    eff_mash_h = mash_tun_height_cm if mash_tun_diameter_cm else boil_kettle_height_cm

    def _pt(
        time_min: int,
        phase: str,
        label: str,
        vessel: str,
        vol_l: float,
        temp_c: float,
    ) -> VolumeTimelinePoint:
        if vessel == "maischebottich":
            fill_cm, rim_cm, _ = calculate_vessel_dipstick(vol_l, eff_mash_dia, eff_mash_h)
        elif vessel == "sudpfanne":
            fill_cm, rim_cm, _ = calculate_vessel_dipstick(
                vol_l, boil_kettle_diameter_cm, boil_kettle_height_cm
            )
        else:
            fill_cm, rim_cm = None, None
        return VolumeTimelinePoint(
            time_min=time_min,
            phase=phase,
            label=label,
            vessel=vessel,
            volume_l=round(max(0.0, vol_l), 2),
            temp_c=round(temp_c, 1),
            fill_height_cm=fill_cm,
            rim_distance_cm=rim_cm,
        )

    pts: list[VolumeTimelinePoint] = [
        _pt(
            0,
            "hauptguss",
            "Hauptguss (Einmaischwasser)",
            "maischebottich",
            water_balance.mash_water_l,
            water_balance.strike_temp_c,
        )
    ]

    last_mash_vol = water_balance.mash_volume_l
    if mash_schedule:
        first = mash_schedule[0]
        last_mash_vol = first.mash_volume_l
        pts.append(
            _pt(
                max(1, first.start_min),
                "einmaischen",
                first.name,
                "maischebottich",
                first.mash_volume_l,
                first.temp_c,
            )
        )
        prev_step_temp = first.temp_c
        for s in mash_schedule[1:]:
            if s.step_type == "dekoktion" and s.decoction_volume_l:
                pull_min = max(pts[-1].time_min + 1, s.start_min - max(2, s.ramp_min // 2))
                remaining_vol = (
                    s.main_mash_remaining_l
                    if s.main_mash_remaining_l is not None
                    else max(0.0, last_mash_vol - s.decoction_volume_l)
                )
                hold_temp = (
                    s.main_mash_hold_temp_c
                    if s.main_mash_hold_temp_c is not None
                    else prev_step_temp
                )
                pts.append(
                    _pt(
                        pull_min,
                        "dekoktion_abzug",
                        f"{s.name} (Teilmaische gezogen)",
                        "maischebottich",
                        remaining_vol,
                        hold_temp,
                    )
                )
            if abs(s.mash_volume_l - last_mash_vol) >= 0.05 or s.step_type in ("infusion", "dekoktion"):
                pts.append(
                    _pt(
                        max(pts[-1].time_min + 1, s.start_min),
                        "maische",
                        s.name,
                        "maischebottich",
                        s.mash_volume_l,
                        s.temp_c,
                    )
                )
                last_mash_vol = s.mash_volume_l
            prev_step_temp = s.temp_c
        mash_end = max(pts[-1].time_min + 1, mash_schedule[-1].end_min)
        if mash_end > pts[-1].time_min:
            pts.append(
                _pt(
                    mash_end,
                    "maischende",
                    "Abmaischen / Maischende",
                    "maischebottich",
                    last_mash_vol,
                    mash_schedule[-1].temp_c,
                )
            )
    else:
        mash_end = 60
        pts.append(_pt(1, "einmaischen", "Maische", "maischebottich", last_mash_vol, 65.0))
        pts.append(_pt(mash_end, "maischende", "Maischende", "maischebottich", last_mash_vol, 78.0))

    # Lautering (~30 min) -> Pre-boil volume (hot, ~100 °C)
    boil_start = mash_end + 30
    pts.append(
        _pt(
            boil_start,
            "pfannevoll",
            "Pfannevoll (Kochbeginn, 100 °C)",
            "sudpfanne",
            water_balance.pre_boil_volume_l,
            100.0,
        )
    )
    # End of boil -> Post-boil hot volume
    boil_end = boil_start + max(1, boil_time_min)
    pts.append(
        _pt(
            boil_end,
            "kochende",
            "Kochende (Ausschlagwürze heiß)",
            "sudpfanne",
            water_balance.post_boil_hot_volume_l,
            100.0,
        )
    )
    # Whirlpool & chilling (~20 min) -> Cold wort into fermenter
    pts.append(
        _pt(
            boil_end + 20,
            "anstellwuerze",
            "Anstellwürze (kalt, 20 °C)",
            "gaerfass",
            target_volume_l,
            20.0,
        )
    )
    return pts


# ---------------------------------------------------------------------------
# Beer Color (Morey Formula in EBC)
# ---------------------------------------------------------------------------


def calculate_beer_color_ebc(
    malt_items: list[tuple[float, float]],
    target_volume_l: float,
) -> float:
    if target_volume_l <= 0 or not malt_items:
        return 0.0

    volume_gal = target_volume_l * 0.264172052
    mcu = 0.0
    for amount_kg, color_ebc in malt_items:
        if amount_kg <= 0 or color_ebc <= 0:
            continue
        weight_lb = amount_kg * 2.20462262
        lovibond = color_ebc / 1.97
        mcu += (weight_lb * lovibond) / volume_gal

    if mcu <= 0:
        return 0.0

    srm = 1.4922 * (mcu**0.6859)
    return round(srm * 1.97, 1)


# ---------------------------------------------------------------------------
# Bitterness / IBU (Tinseth & Rager) – Forward (g -> IBU) & Inverse (Target IBU -> g)
# ---------------------------------------------------------------------------


def hop_utilization(
    boil_time_min: int,
    addition_stage: str,
    hop_form: str,
    og_plato: float,
    whirlpool_isomerization_min: float = 10.0,
    formula: str = "tinseth",
    whirlpool_temp_c: float | None = 80.0,
) -> float:
    """Calculates hop isomerization utilization (incl. whirlpool post-isomerization & temp factor)."""
    stage = addition_stage.lower()
    if stage == "stopfen":
        return 0.0

    temp_factor = 1.0
    if stage == "whirlpool":
        # Individual whirlpool stand time, otherwise fall back to global post-isomerization time
        effective_time = float(boil_time_min) if boil_time_min > 0 else max(0.0, whirlpool_isomerization_min)
        # Temperature-dependent isomerization rate below 100 °C (Braumagazin / Arrhenius approx.):
        # 100 °C -> 100 %, 90 °C -> ~50 %, 80 °C -> ~25 %, 75 °C -> ~17 %, <= 65 °C -> ~5 %
        wp_temp = 80.0 if whirlpool_temp_c is None else max(50.0, min(100.0, whirlpool_temp_c))
        temp_factor = max(0.04, min(1.0, math.exp(-0.0693 * max(0.0, 100.0 - wp_temp))))
    else:
        effective_time = max(0.0, boil_time_min + whirlpool_isomerization_min)

    if effective_time <= 0:
        return 0.0

    sg = plato_to_sg(og_plato)
    if formula.lower() == "rager":
        utilization = (18.11 + 13.86 * math.tanh((effective_time - 31.32) / 18.27)) / 100.0
        ga = max(0.0, (sg - 1.050) / 0.2) if sg > 1.050 else 0.0
        utilization = max(0.0, utilization / (1.0 + ga))
    else:
        bigness_factor = 1.65 * (0.000125 ** (sg - 1.0))
        boil_time_factor = (1.0 - math.exp(-0.04 * effective_time)) / 4.15
        utilization = bigness_factor * boil_time_factor

    utilization *= temp_factor
    if hop_form.lower() == "pellets":
        utilization *= 1.10
    if stage == "vorderwuerze":
        utilization *= 1.10

    return max(0.0, utilization)


def calculate_hop_ibu(
    amount_g: float,
    alpha_acid_pct: float,
    boil_time_min: int,
    addition_stage: str,
    hop_form: str,
    target_volume_l: float,
    og_plato: float,
    whirlpool_isomerization_min: float = 10.0,
    formula: str = "tinseth",
    whirlpool_temp_c: float | None = 80.0,
) -> float:
    if amount_g <= 0 or alpha_acid_pct <= 0 or target_volume_l <= 0:
        return 0.0
    util = hop_utilization(
        boil_time_min=boil_time_min,
        addition_stage=addition_stage,
        hop_form=hop_form,
        og_plato=og_plato,
        whirlpool_isomerization_min=whirlpool_isomerization_min,
        formula=formula,
        whirlpool_temp_c=whirlpool_temp_c,
    )
    if util <= 0:
        return 0.0
    ibu = (amount_g * alpha_acid_pct * 10.0 * util) / target_volume_l
    return round(max(0.0, ibu), 1)


def calculate_hop_grams_for_target_ibu(
    target_ibu: float,
    alpha_acid_pct: float,
    boil_time_min: int,
    addition_stage: str,
    hop_form: str,
    target_volume_l: float,
    og_plato: float,
    whirlpool_isomerization_min: float = 10.0,
    formula: str = "tinseth",
    whirlpool_temp_c: float | None = 80.0,
) -> float:
    """Mode `target_ibu`: Calculates the required hop amount (g) for a target IBU."""
    if target_ibu <= 0 or alpha_acid_pct <= 0 or target_volume_l <= 0:
        return 0.0
    util = hop_utilization(
        boil_time_min=boil_time_min,
        addition_stage=addition_stage,
        hop_form=hop_form,
        og_plato=og_plato,
        whirlpool_isomerization_min=whirlpool_isomerization_min,
        formula=formula,
        whirlpool_temp_c=whirlpool_temp_c,
    )
    if util <= 0:
        return 0.0
    grams = (target_ibu * target_volume_l) / (alpha_acid_pct * 10.0 * util)
    return round(max(0.0, grams), 1)


# ---------------------------------------------------------------------------
# Water Chemistry & Residual Alkalinity (Kolbach / Braumagazin)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class WaterChemistryResult:
    base_residual_alkalinity_dh: float
    calcium_mg_l: float
    magnesium_mg_l: float
    sodium_mg_l: float
    sulfate_mg_l: float
    chloride_mg_l: float
    bicarbonate_mg_l: float
    carbonate_hardness_dh: float
    residual_alkalinity_dh: float
    sulfate_to_chloride_ratio: float
    estimated_mash_ph: float
    balance_label: str


def blend_water_ions(
    primary: tuple[float, float, float, float, float, float],
    secondary: tuple[float, float, float, float, float, float],
    secondary_ratio_pct: float,
) -> tuple[float, float, float, float, float, float]:
    """Linearly blend two water profiles (Ca, Mg, Na, SO4, Cl, HCO3) by secondary share (0-100%)."""
    w2 = max(0.0, min(1.0, secondary_ratio_pct / 100.0))
    w1 = 1.0 - w2
    return (
        round(primary[0] * w1 + secondary[0] * w2, 2),
        round(primary[1] * w1 + secondary[1] * w2, 2),
        round(primary[2] * w1 + secondary[2] * w2, 2),
        round(primary[3] * w1 + secondary[3] * w2, 2),
        round(primary[4] * w1 + secondary[4] * w2, 2),
        round(primary[5] * w1 + secondary[5] * w2, 2),
    )


def calculate_residual_alkalinity_dh(
    bicarbonate_mg_l: float,
    calcium_mg_l: float,
    magnesium_mg_l: float,
) -> tuple[float, float]:
    kh_dh = bicarbonate_mg_l / 21.75
    ca_dh = calcium_mg_l / 7.14
    mg_dh = magnesium_mg_l / 4.34
    ra_dh = kh_dh - (ca_dh / 3.5) - (mg_dh / 7.0)
    return round(kh_dh, 2), round(ra_dh, 2)


def calculate_water_chemistry(
    calcium_mg_l: float,
    magnesium_mg_l: float,
    sodium_mg_l: float,
    sulfate_mg_l: float,
    chloride_mg_l: float,
    bicarbonate_mg_l: float,
    additions: list[tuple[str, float, str]],
    total_water_l: float,
    mash_water_l: float,
    sparge_water_l: float,
    beer_color_ebc: float,
) -> WaterChemistryResult:
    _, base_ra = calculate_residual_alkalinity_dh(bicarbonate_mg_l, calcium_mg_l, magnesium_mg_l)

    ca, mg, na = calcium_mg_l, magnesium_mg_l, sodium_mg_l
    so4, cl, hco3 = sulfate_mg_l, chloride_mg_l, bicarbonate_mg_l

    ref_total = max(1.0, total_water_l)
    ref_mash = max(1.0, mash_water_l)
    ref_sparge = max(1.0, sparge_water_l)

    for agent, amount, target in additions:
        if amount <= 0:
            continue
        if target == "hauptguss":
            vol_l = ref_mash
        elif target == "nachguss":
            amount = amount * (ref_sparge / ref_total)
            vol_l = ref_total
        else:
            vol_l = ref_total

        a = agent.lower()
        if a == "braugips":
            ca += (amount * 232.8) / vol_l
            so4 += (amount * 557.7) / vol_l
        elif a == "calciumchlorid":
            ca += (amount * 272.6) / vol_l
            cl += (amount * 482.3) / vol_l
        elif a == "bittersalz":
            mg += (amount * 98.6) / vol_l
            so4 += (amount * 389.7) / vol_l
        elif a == "natron":
            na += (amount * 273.7) / vol_l
            hco3 += (amount * 726.3) / vol_l
        elif a == "kochsalz":
            na += (amount * 393.4) / vol_l
            cl += (amount * 606.6) / vol_l
        elif a == "milchsaeure_80":
            hco3 -= (amount * 656.0) / vol_l
        elif a == "sauermalz":
            lactic_equiv_ml = (amount / 100.0) * 2.1
            hco3 -= (lactic_equiv_ml * 656.0) / vol_l

    kh_dh, ra_dh = calculate_residual_alkalinity_dh(hco3, ca, mg)
    ratio = round(so4 / cl, 2) if cl > 0.5 else (9.99 if so4 > 0 else 1.0)
    if ratio < 0.6:
        balance_label = "Stark malzbetont & voll"
    elif ratio < 0.9:
        balance_label = "Malzbetont"
    elif ratio <= 1.3:
        balance_label = "Ausgewogen"
    elif ratio <= 2.2:
        balance_label = "Hopfenbetont"
    else:
        balance_label = "Stark hopfenbetont & trocken"

    color_drop = min(0.35, 0.0055 * max(0.0, beer_color_ebc - 6.0))
    estimated_ph = max(4.8, min(6.4, 5.65 + (0.028 * ra_dh) - color_drop))

    return WaterChemistryResult(
        base_residual_alkalinity_dh=base_ra,
        calcium_mg_l=round(max(0.0, ca), 1),
        magnesium_mg_l=round(max(0.0, mg), 1),
        sodium_mg_l=round(max(0.0, na), 1),
        sulfate_mg_l=round(max(0.0, so4), 1),
        chloride_mg_l=round(max(0.0, cl), 1),
        bicarbonate_mg_l=round(hco3, 1),
        carbonate_hardness_dh=kh_dh,
        residual_alkalinity_dh=ra_dh,
        sulfate_to_chloride_ratio=ratio,
        estimated_mash_ph=round(estimated_ph, 2),
        balance_label=balance_label,
    )


# ---------------------------------------------------------------------------
# Carbonation, Keg Pressure & Priming Sugar/Speise (Fabier / KBH)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class CarbonationResult:
    target_co2_g_l: float
    residual_co2_g_l: float
    missing_co2_g_l: float
    keg_pressure_bar: float
    sugar_g_per_l: float
    sugar_total_g: float
    dextrose_g_per_l: float
    dextrose_total_g: float
    speise_total_l: float


def calculate_residual_co2_g_l(temp_c: float) -> float:
    t = max(0.0, min(35.0, temp_c))
    return max(0.0, 1.013 * math.exp(-10.73797 + (2617.25 / (t + 273.15))) * 10.0)


def calculate_keg_pressure_bar(target_co2_g_l: float, temp_c: float) -> float:
    if target_co2_g_l <= 0:
        return 0.0
    t = max(0.0, min(35.0, temp_c))
    solubility_factor = math.exp(-10.73797 + (2617.25 / (t + 273.15))) * 10.0
    if solubility_factor <= 0:
        return 0.0
    return max(0.0, (target_co2_g_l / solubility_factor) - 1.013)


def calculate_carbonation(
    volume_l: float,
    target_co2_g_l: float,
    temp_c: float,
    og_plato: float,
    fg_plato: float,
) -> CarbonationResult:
    residual = calculate_residual_co2_g_l(temp_c)
    missing = max(0.0, target_co2_g_l - residual)
    pressure = calculate_keg_pressure_bar(target_co2_g_l, temp_c)

    sugar_g_per_l = missing / 0.49
    dextrose_g_per_l = missing / 0.445

    fermentable_extract_g_l = max(0.0, (og_plato - fg_plato) * 10.0 * plato_to_sg(og_plato) * 0.8192)
    co2_from_1l_speise = fermentable_extract_g_l * 0.49
    if co2_from_1l_speise > 1.0 and missing > 0 and volume_l > 0:
        speise_total_l = (missing * volume_l) / max(0.1, co2_from_1l_speise - missing)
    else:
        speise_total_l = 0.0

    return CarbonationResult(
        target_co2_g_l=round(target_co2_g_l, 2),
        residual_co2_g_l=round(residual, 2),
        missing_co2_g_l=round(missing, 2),
        keg_pressure_bar=round(pressure, 2),
        sugar_g_per_l=round(sugar_g_per_l, 2),
        sugar_total_g=round(sugar_g_per_l * max(0.0, volume_l), 1),
        dextrose_g_per_l=round(dextrose_g_per_l, 2),
        dextrose_total_g=round(dextrose_g_per_l * max(0.0, volume_l), 1),
        speise_total_l=round(speise_total_l, 2),
    )


# ---------------------------------------------------------------------------
# Thermal Energy & Heating Cost Estimation (based on energy source & vessel size)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class EnergyEstimateResult:
    energy_source: str  # strom | fluessiggas | festbrennstoff
    fuel_unit: str  # kWh | kg
    estimated_thermal_kwh: float  # Net thermal energy demand (kWh)
    estimated_primary_kwh: float  # Gross primary energy after efficiency (kWh)
    estimated_fuel_amount: float  # Consumption in kWh (electricity) or kg (gas/wood)
    estimated_cost_eur: float
    measured_fuel_amount: float | None
    effective_cost_eur: float


def calculate_brew_energy(
    *,
    total_water_l: float,
    pre_boil_volume_l: float,
    evaporation_loss_l: float,
    total_mash_time_min: int,
    boil_time_min: int,
    mash_tun_volume_l: float = 30.0,
    boil_kettle_volume_l: float = 35.0,
    energy_source: str = "strom",
    energy_price_per_unit: float = 0.35,
    thermal_efficiency_pct: float = 85.0,
    measured_fuel_amount: float | None = None,
) -> EnergyEstimateResult:
    """Estimates brew energy demand from vessel size, water volume, evaporation & energy source.

    Physics:
    - Specific heat capacity of water: 4.186 kJ / (kg * K) = 0.001163 kWh / (L * K)
    - Enthalpy of vaporization of water (100 °C): 2257 kJ / kg = 0.627 kWh / L
    - Heating values: electricity = 1.0 kWh/kWh, LPG (propane) = 12.87 kWh/kg, wood = 4.1 kWh/kg
    """
    cp_kwh_per_l_k = 0.001163
    latent_kwh_per_l = 0.627

    # 1. Heat total brewing water from ~12 °C to an average of 70 °C
    q_water_heat = max(0.0, total_water_l) * cp_kwh_per_l_k * 58.0
    # 2. Heat pre-boil wort from ~73 °C to 100 °C
    q_to_boil = max(0.0, pre_boil_volume_l) * cp_kwh_per_l_k * 27.0
    # 3. Evaporation energy during the boil
    q_evap = max(0.0, evaporation_loss_l) * latent_kwh_per_l
    # 4. Radiative & vessel heat losses (scales with kettle volume^(2/3) ≈ surface area and time)
    surface_factor = ((max(10.0, mash_tun_volume_l) + max(10.0, boil_kettle_volume_l)) / 60.0) ** 0.67
    q_losses = surface_factor * (
        (max(0, total_mash_time_min) / 60.0) * 0.45 + (max(0, boil_time_min) / 60.0) * 0.75
    )

    net_kwh = max(0.1, q_water_heat + q_to_boil + q_evap + q_losses)
    eff = max(0.15, min(1.0, thermal_efficiency_pct / 100.0))
    primary_kwh = net_kwh / eff

    src = energy_source.lower()
    if src == "fluessiggas":
        fuel_unit = "kg"
        fuel_amount = primary_kwh / 12.87
    elif src == "festbrennstoff":
        fuel_unit = "kg"
        fuel_amount = primary_kwh / 4.1
    else:
        src = "strom"
        fuel_unit = "kWh"
        fuel_amount = primary_kwh

    est_cost = fuel_amount * max(0.0, energy_price_per_unit)
    eff_cost = (
        measured_fuel_amount * max(0.0, energy_price_per_unit)
        if measured_fuel_amount is not None
        else est_cost
    )

    return EnergyEstimateResult(
        energy_source=src,
        fuel_unit=fuel_unit,
        estimated_thermal_kwh=round(net_kwh, 2),
        estimated_primary_kwh=round(primary_kwh, 2),
        estimated_fuel_amount=round(fuel_amount, 2),
        estimated_cost_eur=round(est_cost, 2),
        measured_fuel_amount=round(measured_fuel_amount, 2) if measured_fuel_amount is not None else None,
        effective_cost_eur=round(eff_cost, 2),
    )


# ---------------------------------------------------------------------------
# Fermentation & Maturation Guideline Estimator (derived from Yeast + ABV)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class FermentationMaturationGuideline:
    yeast_category: str  # lager | ale | wheat | kveik | sour
    fermentation_days: int
    fermentation_temp_c: float
    maturation_days: int
    maturation_temp_c: float


def estimate_fermentation_maturation_schedule(
    yeast_type: str | None,
    abv_pct: float,
    yeast_temp_min_c: float | None = None,
    yeast_temp_max_c: float | None = None,
) -> FermentationMaturationGuideline:
    """Derive brewing-practice guideline durations & temperatures from yeast type and ABV."""
    yt = (yeast_type or "").strip().lower()
    abv = max(0.0, float(abv_pct))

    if "unterg" in yt or "lager" in yt:
        cat = "lager"
        default_ferm_temp = 10.0
        ferm_days = 14 + (3 if abv >= 6.0 else 0) + (4 if abv >= 7.5 else 0)
        mat_days = 28 + (14 if abv >= 6.0 else 0) + (14 if abv >= 7.5 else 0)
        mat_temp = 2.0
    elif "kveik" in yt:
        cat = "kveik"
        default_ferm_temp = 32.0
        ferm_days = 5 + (2 if abv >= 7.0 else 0)
        mat_days = 10 + (7 if abv >= 7.0 else 0)
        mat_temp = 8.0
    elif "weizen" in yt or "wheat" in yt:
        cat = "wheat"
        default_ferm_temp = 20.0
        ferm_days = 8 + (3 if abv >= 6.0 else 0)
        mat_days = 10 + (7 if abv >= 6.0 else 0)
        mat_temp = 8.0
    elif "sauer" in yt or "brett" in yt or "spontan" in yt or "sour" in yt:
        cat = "sour"
        default_ferm_temp = 20.0
        ferm_days = 28
        mat_days = 90
        mat_temp = 12.0
    else:
        cat = "ale"
        default_ferm_temp = 19.0
        ferm_days = 10 + (4 if abv >= 6.5 else 0) + (4 if abv >= 8.0 else 0)
        mat_days = 14 + (14 if abv >= 6.0 else 0) + (14 if abv >= 7.5 else 0) + (14 if abv >= 9.0 else 0)
        mat_temp = 10.0 if abv >= 7.5 else 8.0

    if yeast_temp_min_c is not None and yeast_temp_max_c is not None and yeast_temp_max_c >= yeast_temp_min_c:
        ferm_temp = round((yeast_temp_min_c + yeast_temp_max_c) / 2.0, 1)
    elif yeast_temp_min_c is not None:
        ferm_temp = round(float(yeast_temp_min_c), 1)
    elif yeast_temp_max_c is not None:
        ferm_temp = round(float(yeast_temp_max_c), 1)
    else:
        ferm_temp = default_ferm_temp

    return FermentationMaturationGuideline(
        yeast_category=cat,
        fermentation_days=ferm_days,
        fermentation_temp_c=ferm_temp,
        maturation_days=mat_days,
        maturation_temp_c=mat_temp,
    )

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
# Water Balance incl. Underlet Water (negative sparge water)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class WaterBalance:
    total_water_l: float
    mash_water_l: float  # Mash water (strike water)
    underlet_water_l: float  # Underlet water (lauter tun below false bottom)
    sparge_water_l: float  # Sparge water = max(0, total water - mash water - underlet water)
    pre_boil_volume_l: float  # Pre-boil volume (hot)
    post_boil_hot_volume_l: float  # Post-boil volume (hot)
    evaporation_loss_l: float
    grain_absorption_l: float
    mash_volume_l: float  # Total mash volume (mash water + grain displacement)
    strike_temp_c: float  # Strike water temperature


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
) -> WaterBalance:
    """Calculates mash water, underlet water, sparge water, pre-boil volume, mash volume & strike temp."""
    shrink_factor = max(0.85, 1.0 - (cooling_shrinkage_pct / 100.0))
    post_boil_hot_volume_l = (target_volume_l / shrink_factor) + trub_loss_l
    evaporation_loss_l = evaporation_rate_l_per_h * (boil_time_min / 60.0)
    pre_boil_volume_l = post_boil_hot_volume_l + evaporation_loss_l
    grain_absorption_l = total_grain_kg * grain_absorption_l_per_kg

    total_water_l = pre_boil_volume_l + grain_absorption_l
    mash_water_l = total_grain_kg * mash_water_ratio_l_per_kg
    if mash_water_l > total_water_l > 0:
        mash_water_l = total_water_l

    underlet = max(0.0, underlet_water_l)
    # Underlet water directly reduces sparge water ("negative sparge")
    sparge_water_l = max(0.0, total_water_l - mash_water_l - underlet)
    # If mash water + underlet already exceeds computed total water, adjust total water upward
    effective_total_water_l = max(total_water_l, mash_water_l + underlet + sparge_water_l)

    mash_volume_l = mash_water_l + (total_grain_kg * 0.67)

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
    )


# ---------------------------------------------------------------------------
# Extended Mash Schedule Calculation (ramp times, infusion liters, decoction liters)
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


def calculate_mash_schedule(
    steps: list[dict[str, object]],
    total_grain_kg: float,
    mash_water_l: float,
    mash_in_target_temp_c: float,
    default_ramp_rate_c_per_min: float = 1.0,
) -> list[MashStepComputed]:
    """Calculates timestamps, heating ramp times, infusion water volumes & decoction mash pulls."""
    results: list[MashStepComputed] = []
    current_temp = mash_in_target_temp_c
    current_water_l = max(0.1, mash_water_l)
    grain_kg = max(0.0, total_grain_kg)
    cursor_min = 0

    for step in steps:
        name = str(step.get("name", "Rast"))
        step_type = str(step.get("step_type", "temperatur"))
        target_temp = float(step.get("temp_c", 63.0))  # type: ignore[arg-type]
        duration = int(step.get("duration_min", 20))  # type: ignore[arg-type]
        ramp_rate = float(step.get("ramp_rate_c_per_min") or default_ramp_rate_c_per_min or 1.0)  # type: ignore[arg-type]
        infusion_temp = float(step.get("infusion_water_temp_c") or 98.0)  # type: ignore[arg-type]
        decoction_boil = int(step.get("decoction_boil_min") or 15)  # type: ignore[arg-type]
        notes = str(step.get("notes", ""))

        infusion_l: float | None = None
        decoction_l: float | None = None
        decoction_pct: float | None = None

        if step_type == "einmaischen":
            ramp_min = 0
        elif step_type == "infusion":
            # Infusion mashing per Palmer: V_inf = (T2 - T1) * (0.41 * G + V_w) / (T_w - T2)
            delta = max(0.0, target_temp - current_temp)
            denom = max(1.0, infusion_temp - target_temp)
            infusion_l = round((delta * (0.41 * grain_kg + current_water_l)) / denom, 2)
            current_water_l += infusion_l
            ramp_min = 3 if delta > 0 else 0
        elif step_type == "dekoktion":
            # Decoction (partial mash boiled at 100 °C): share f = (T2 - T1) / (100 - T1) * 1.15
            delta = max(0.0, target_temp - current_temp)
            denom = max(5.0, 100.0 - current_temp)
            share = min(0.75, (delta / denom) * 1.15)
            mash_vol_l = current_water_l + grain_kg * 0.67
            decoction_pct = round(share * 100.0, 1)
            decoction_l = round(mash_vol_l * share, 2)
            # Heating decoction mash + boil time
            ramp_min = max(10, round((100.0 - current_temp) / max(0.5, ramp_rate * 1.5)) + decoction_boil)
        else:
            delta = abs(target_temp - current_temp)
            ramp_min = round(delta / max(0.2, ramp_rate)) if delta >= 0.5 else 0

        start_min = cursor_min + ramp_min
        end_min = start_min + duration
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
            )
        )
        cursor_min = end_min
        current_temp = target_temp

    return results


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

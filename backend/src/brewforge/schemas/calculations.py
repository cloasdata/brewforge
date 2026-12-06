from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Severity = Literal["ok", "hinweis", "warnung"]


class MaltCalculationItem(BaseModel):
    id: int | None = None
    name: str
    share_pct: float
    amount_kg: float
    color_ebc: float
    cost_eur: float


class HopCalculationItem(BaseModel):
    id: int | None = None
    name: str
    addition_stage: str
    amount_g: float
    dosage_g_per_l: float
    ibu_contribution: float
    ibu_share_actual_pct: float
    cost_eur: float


class YeastCalculationItem(BaseModel):
    id: int | None = None
    name: str
    effective_units: float
    cost_eur: float


class MiscCalculationItem(BaseModel):
    id: int | None = None
    name: str
    effective_amount: float
    unit: str
    cost_eur: float


class MashStepCalculationItem(BaseModel):
    name: str
    step_type: str
    temp_c: float
    duration_min: int
    ramp_min: int
    start_min: int
    end_min: int
    infusion_water_l: float | None = None
    decoction_volume_l: float | None = None
    decoction_share_pct: float | None = None
    strike_water_temp_c: float | None = None
    added_grain_kg: float = 0.0
    cumulative_grain_kg: float = 0.0
    added_malt_names: list[str] = Field(default_factory=list)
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
    notes: str = ""


class MashTemperaturePointSchema(BaseModel):
    min: int
    main_temp_c: float
    decoction_temp_c: float | None = None
    label: str


class VolumeTimelinePointSchema(BaseModel):
    time_min: int
    phase: str
    label: str
    vessel: str
    volume_l: float
    temp_c: float
    fill_height_cm: float | None = None
    rim_distance_cm: float | None = None
    actual_volume_l: float | None = None
    actual_fill_height_cm: float | None = None


class WaterAdditionCalculationItem(BaseModel):
    agent: str
    effective_amount: float
    target_water: str


class WaterBalanceSchema(BaseModel):
    total_water_l: float
    mash_water_l: float
    underlet_water_l: float
    sparge_water_l: float
    pre_boil_volume_l: float
    post_boil_hot_volume_l: float
    evaporation_loss_l: float
    grain_absorption_l: float
    mash_volume_l: float
    strike_temp_c: float
    mash_in_target_temp_c: float = 57.0
    infusion_water_l: float = 0.0
    decoction_evaporation_l: float = 0.0
    evaporation_pct_per_h: float = 0.0
    recommended_mash_water_ratio_l_per_kg: float = 3.5
    mash_thickness_status: Literal["thick", "optimal", "thin"] = "optimal"


class EfficiencyModelSchema(BaseModel):
    """Transparent process-based brewhouse efficiency model (lauter ratio, decoction & trub)."""

    mode: Literal["manual", "dynamic"] = "manual"
    lauter_method: Literal["fly_sparge", "batch_sparge_1", "batch_sparge_2", "no_sparge"] = "fly_sparge"
    base_efficiency_pct: float
    predicted_efficiency_pct: float
    effective_efficiency_pct: float
    lauter_efficiency_pct: float
    ref_lauter_efficiency_pct: float
    lauter_factor: float
    decoction_count: int = 0
    decoction_factor: float = 1.0
    trub_factor: float = 1.0
    combined_factor: float = 1.0
    sparge_to_mash_ratio: float = 0.0
    normalized_actual_base_efficiency_pct: float | None = None


class BrewDayLiveSummarySchema(BaseModel):
    """Live brew-day actuals vs. targets, mid-boil evaporation & mid-brew corrections."""

    expected_pre_boil_plato: float
    effective_grain_kg: float
    planned_grain_kg: float
    grain_delta_kg: float = 0.0
    actual_total_water_l: float | None = None
    planned_total_water_l: float
    measured_evaporation_rate_l_per_h: float | None = None
    evaporation_source: Literal["mid_boil", "post_boil"] | None = None
    projected_post_boil_hot_l: float | None = None
    projected_post_boil_cold_l: float | None = None
    projected_og_plato: float | None = None
    recommended_top_up_water_l: float | None = None
    recommended_boil_delta_min: int | None = None
    status: Literal["on_track", "high_evaporation", "low_evaporation", "no_data"] = "no_data"


class WaterChemistrySchema(BaseModel):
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
    # Water blend breakdown (when secondary water / RO water is mixed in)
    blend_ratio_pct: float = 0.0
    secondary_profile_name: str | None = None
    primary_water_l: float = 0.0
    secondary_water_l: float = 0.0
    primary_mash_water_l: float = 0.0
    secondary_mash_water_l: float = 0.0
    primary_sparge_water_l: float = 0.0
    secondary_sparge_water_l: float = 0.0


class CarbonationSchema(BaseModel):
    target_co2_g_l: float
    residual_co2_g_l: float
    missing_co2_g_l: float
    keg_pressure_bar: float
    sugar_g_per_l: float
    sugar_total_g: float
    dextrose_g_per_l: float
    dextrose_total_g: float
    speise_total_l: float


class EnergyEstimateSchema(BaseModel):
    energy_source: str
    fuel_unit: str
    estimated_thermal_kwh: float
    estimated_primary_kwh: float
    estimated_fuel_amount: float
    estimated_cost_eur: float
    measured_fuel_amount: float | None = None
    effective_cost_eur: float


class CostBreakdownSchema(BaseModel):
    malt_cost_eur: float
    hop_cost_eur: float
    yeast_cost_eur: float
    misc_cost_eur: float
    energy_cost_eur: float
    total_cost_eur: float
    cost_per_liter_eur: float


class FermentationPointSchema(BaseModel):
    id: int
    measured_at: str
    reading_type: str
    raw_value: float
    corrected_plato: float
    temp_c: float
    apparent_attenuation_pct: float
    abv_pct: float
    notes: str


class ReviewFindingSchema(BaseModel):
    category: str
    severity: Severity
    title: str
    message: str


class BrewingReviewSchema(BaseModel):
    score: int
    status: Severity
    ok_count: int
    hint_count: int
    warning_count: int
    findings: list[ReviewFindingSchema]


class FermentationPlanSchema(BaseModel):
    """Recommended (from yeast + ABV) and effective fermentation/maturation schedule."""

    yeast_category: Literal["lager", "ale", "wheat", "kveik", "sour"] = "ale"
    recommended_fermentation_days: int
    recommended_fermentation_temp_c: float
    recommended_maturation_days: int
    recommended_maturation_temp_c: float
    effective_fermentation_days: int
    effective_fermentation_temp_c: float
    effective_maturation_days: int
    effective_maturation_temp_c: float


class BrewCalculationsSchema(BaseModel):
    """Complete live calculation output (identical for recipes and brews)."""

    og_plato: float
    og_sg: float
    expected_fg_plato: float
    expected_attenuation_pct: float
    expected_abv_pct: float
    expected_abv_min_pct: float
    expected_abv_max_pct: float
    expected_kcal_per_100ml: float
    total_ibu: float
    total_ibu_min: float
    total_ibu_max: float
    bu_gu_ratio: float
    color_ebc: float
    color_ebc_min: float
    color_ebc_max: float
    total_grain_kg: float
    malt_share_sum_pct: float
    total_hop_g: float
    total_hop_g_per_l: float
    total_mash_time_min: int

    # Actual measured metrics (for brews)
    actual_og_plato: float | None = None
    actual_fg_plato: float | None = None
    actual_attenuation_pct: float | None = None
    actual_abv_pct: float | None = None
    actual_efficiency_pct: float | None = None
    efficiency_model: EfficiencyModelSchema | None = None
    brew_day_live: BrewDayLiveSummarySchema | None = None

    malts: list[MaltCalculationItem]
    hops: list[HopCalculationItem]
    yeasts: list[YeastCalculationItem]
    miscs: list[MiscCalculationItem]
    mash_schedule: list[MashStepCalculationItem]
    mash_temperature_series: list[MashTemperaturePointSchema] = Field(default_factory=list)
    volume_timeline: list[VolumeTimelinePointSchema] = Field(default_factory=list)
    water_additions_effective: list[WaterAdditionCalculationItem]
    water_balance: WaterBalanceSchema
    water_chemistry: WaterChemistrySchema | None = None
    carbonation: CarbonationSchema
    fermentation_plan: FermentationPlanSchema
    energy: EnergyEstimateSchema
    costs: CostBreakdownSchema
    fermentation_series: list[FermentationPointSchema]
    review: BrewingReviewSchema


# --- Standalone Brewing Calculators ---
class RefractometerCalcRequest(BaseModel):
    og_plato: float = Field(ge=0.0, le=40.0)
    current_brix: float = Field(ge=0.0, le=40.0)
    wort_correction_factor: float = Field(default=1.03, ge=0.95, le=1.15)


class RefractometerCalcResponse(BaseModel):
    apparent_fg_plato: float
    real_fg_plato: float
    apparent_attenuation_pct: float
    abv_pct: float
    kcal_per_100ml: float


class HydrometerCalcRequest(BaseModel):
    measured_plato: float = Field(ge=0.0, le=40.0)
    measured_temp_c: float = Field(ge=0.0, le=90.0)
    calibration_temp_c: float = Field(default=20.0, ge=0.0, le=40.0)


class HydrometerCalcResponse(BaseModel):
    corrected_plato: float
    corrected_sg: float


class CarbonationCalcRequest(BaseModel):
    volume_l: float = Field(default=20.0, ge=0.1, le=5000.0)
    target_co2_g_l: float = Field(default=5.0, ge=1.0, le=10.0)
    temp_c: float = Field(default=20.0, ge=0.0, le=35.0)
    og_plato: float = Field(default=12.5, ge=1.0, le=40.0)
    fg_plato: float = Field(default=2.8, ge=0.0, le=35.0)

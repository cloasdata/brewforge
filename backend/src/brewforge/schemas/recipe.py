from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from brewforge.schemas.calculations import BrewCalculationsSchema

OgMode = Literal["target_og", "free_grain"]
IbuMode = Literal["target_ibu", "grams"]
IbuFormula = Literal["tinseth", "rager"]
EfficiencyMode = Literal["manual", "dynamic"]
LauterMethod = Literal["fly_sparge", "batch_sparge_1", "batch_sparge_2", "no_sparge"]
HopStage = Literal["vorderwuerze", "kochen", "whirlpool", "stopfen"]
MiscStage = Literal["maischen", "kochen", "whirlpool", "gaerung", "abfuellung"]
MashStepType = Literal["einmaischen", "temperatur", "infusion", "dekoktion"]
DecoctionForm = Literal["dickmaische", "duennmaische", "laeutermaische"]
MaltTarget = Literal["hauptmaische", "teilmaische"]
PrimingAgent = Literal["haushaltszucker", "traubenzucker", "speise", "zwangskarbonisierung"]
WaterAgent = Literal[
    "milchsaeure_80",
    "braugips",
    "calciumchlorid",
    "bittersalz",
    "natron",
    "kochsalz",
    "sauermalz",
]
WaterTarget = Literal["gesamt", "hauptguss", "nachguss"]


# --- Shared Recipe/Brew Ingredient Schemas ---
class MaltItemInput(BaseModel):
    malt_id: int | None = None
    name: str = Field(min_length=1, max_length=140)
    category: str = Field(default="Basismalz", max_length=50)
    share_pct: float = Field(default=100.0, ge=0.0, le=100.0)
    amount_kg: float = Field(default=4.0, ge=0.0)
    color_ebc: float = Field(default=3.5, ge=0.0, le=2000.0)
    color_ebc_min: float | None = Field(default=None, ge=0.0, le=2000.0)
    color_ebc_max: float | None = Field(default=None, ge=0.0, le=2000.0)
    extract_potential_pct: float = Field(default=80.0, ge=0.0, le=100.0)
    max_share_pct: float = Field(default=100.0, ge=0.0, le=100.0)
    price_per_kg: float = Field(default=2.8, ge=0.0)
    mash_step_index: int | None = Field(default=None, ge=0, le=30)
    sort_order: int = 0


class MaltItemRead(MaltItemInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class HopItemInput(BaseModel):
    hop_id: int | None = None
    name: str = Field(min_length=1, max_length=140)
    alpha_acid_pct: float = Field(default=6.0, ge=0.0, le=35.0)
    alpha_acid_min: float | None = Field(default=None, ge=0.0, le=35.0)
    alpha_acid_max: float | None = Field(default=None, ge=0.0, le=35.0)
    hop_form: str = Field(default="Pellets", max_length=30)
    amount_g: float = Field(default=20.0, ge=0.0)
    ibu_share_pct: float = Field(default=100.0, ge=0.0, le=100.0)
    dosage_g_per_l: float = Field(default=1.0, ge=0.0)
    use_ratio_dosage: bool = False
    boil_time_min: int = Field(default=60, ge=0, le=240)
    whirlpool_temp_c: float | None = Field(default=80.0, ge=50.0, le=100.0)
    addition_stage: HopStage = "kochen"
    dry_hop_days: int | None = Field(default=None, ge=0, le=60)
    aroma_notes: str = ""
    price_per_100g: float = Field(default=5.5, ge=0.0)
    sort_order: int = 0


class HopItemRead(HopItemInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class YeastItemInput(BaseModel):
    yeast_id: int | None = None
    name: str = Field(min_length=1, max_length=140)
    yeast_type: str = Field(default="Obergärig", max_length=40)
    yeast_form: str = Field(default="Trocken", max_length=30)
    attenuation_pct: float = Field(default=78.0, ge=30.0, le=100.0)
    attenuation_min_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    attenuation_max_pct: float | None = Field(default=None, ge=30.0, le=100.0)
    units: float = Field(default=1.0, ge=0.0)
    units_per_20l: float = Field(default=1.0, ge=0.0)
    use_ratio_dosage: bool = True
    price_per_unit: float = Field(default=4.5, ge=0.0)
    aroma_profile: str = Field(default="", max_length=240)
    notes: str = ""


class YeastItemRead(YeastItemInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class MiscItemInput(BaseModel):
    misc_id: int | None = None
    name: str = Field(min_length=1, max_length=140)
    category: str = Field(default="Sonstiges", max_length=50)
    unit: str = Field(default="g", max_length=20)
    amount: float = Field(default=0.0, ge=0.0)
    amount_per_l: float = Field(default=0.0, ge=0.0)
    use_ratio_dosage: bool = False
    addition_stage: MiscStage = "kochen"
    addition_time_min: int = Field(default=10, ge=0, le=240)
    extract_potential_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    color_ebc: float = Field(default=0.0, ge=0.0, le=2000.0)
    price_per_unit: float = Field(default=0.0, ge=0.0)
    notes: str = ""


class MiscItemRead(MiscItemInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class MashStepInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    step_type: MashStepType = "temperatur"
    temp_c: float = Field(default=63.0, ge=20.0, le=100.0)
    duration_min: int = Field(default=30, ge=0, le=300)
    ramp_rate_c_per_min: float | None = Field(default=None, ge=0.1, le=10.0)
    infusion_water_temp_c: float | None = Field(default=98.0, ge=50.0, le=100.0)
    infusion_water_l_override: float | None = Field(default=None, ge=0.0, le=5000.0)
    decoction_boil_min: int | None = Field(default=15, ge=0, le=90)
    decoction_rest_temp_c: float | None = Field(default=None, ge=40.0, le=95.0)
    decoction_rest_min: int | None = Field(default=None, ge=0, le=180)
    decoction_form: DecoctionForm = "dickmaische"
    decoction_share_override_pct: float | None = Field(default=None, ge=5.0, le=85.0)
    grain_share_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    malt_target: MaltTarget = "hauptmaische"
    notes: str = ""
    sort_order: int = 0


class MashStepRead(MashStepInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class WaterAdditionInput(BaseModel):
    agent: WaterAgent
    amount: float = Field(default=0.0, ge=0.0)
    amount_per_10l: float = Field(default=0.0, ge=0.0)
    use_ratio_dosage: bool = False
    target_water: WaterTarget = "gesamt"
    notes: str = ""


class WaterAdditionRead(WaterAdditionInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


# --- Recipe (Recipe Template) ---
class RecipeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    style: str = ""
    version: str = "1.0"
    description: str = ""
    equipment_id: int | None = None
    water_profile_id: int | None = None
    secondary_water_profile_id: int | None = None
    water_blend_ratio_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    water_description: str = Field(default="", max_length=240)
    target_volume_l: float = Field(default=20.0, ge=1.0, le=5000.0)
    og_mode: OgMode = "target_og"
    target_og_plato: float = Field(default=12.5, ge=1.0, le=40.0)
    ibu_mode: IbuMode = "target_ibu"
    target_ibu: float = Field(default=28.0, ge=0.0, le=200.0)
    boil_time_min: int = Field(default=60, ge=0, le=240)
    mash_water_ratio_l_per_kg: float = Field(default=3.5, ge=1.5, le=10.0)
    efficiency_mode: EfficiencyMode = "manual"
    lauter_method: LauterMethod = "fly_sparge"
    target_co2_g_l: float = Field(default=5.0, ge=1.0, le=10.0)
    priming_agent: PrimingAgent = "haushaltszucker"
    carbonation_temp_c: float = Field(default=20.0, ge=0.0, le=35.0)
    fermentation_days: int | None = Field(default=None, ge=1, le=365)
    fermentation_temp_c: float | None = Field(default=None, ge=-2.0, le=45.0)
    maturation_days: int | None = Field(default=None, ge=0, le=730)
    maturation_temp_c: float | None = Field(default=None, ge=-2.0, le=35.0)
    notes: str = ""


class RecipeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    style: str | None = None
    version: str | None = None
    is_locked: bool | None = None
    label_image_url: str | None = None
    description: str | None = None
    notes: str | None = None
    equipment_id: int | None = None
    water_profile_id: int | None = None
    secondary_water_profile_id: int | None = None
    water_blend_ratio_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    water_description: str | None = Field(default=None, max_length=240)

    target_volume_l: float | None = Field(default=None, ge=1.0, le=5000.0)
    og_mode: OgMode | None = None
    target_og_plato: float | None = Field(default=None, ge=1.0, le=40.0)
    ibu_mode: IbuMode | None = None
    target_ibu: float | None = Field(default=None, ge=0.0, le=200.0)
    ibu_formula: IbuFormula | None = None

    boil_time_min: int | None = Field(default=None, ge=0, le=240)
    mash_water_ratio_l_per_kg: float | None = Field(default=None, ge=1.5, le=10.0)
    mash_efficiency_pct: float | None = Field(default=None, ge=20.0, le=100.0)
    efficiency_mode: EfficiencyMode | None = None
    lauter_method: LauterMethod | None = None
    evaporation_rate_l_per_h: float | None = Field(default=None, ge=0.0, le=50.0)
    trub_loss_l: float | None = Field(default=None, ge=0.0, le=50.0)
    underlet_water_l: float | None = Field(default=None, ge=0.0, le=500.0)
    grain_absorption_l_per_kg: float | None = Field(default=None, ge=0.0, le=3.0)
    cooling_shrinkage_pct: float | None = Field(default=None, ge=0.0, le=15.0)
    whirlpool_isomerization_min: float | None = Field(default=None, ge=0.0, le=120.0)
    heating_rate_c_per_min: float | None = Field(default=None, ge=0.1, le=10.0)
    energy_cost: float | None = Field(default=None, ge=0.0)
    target_co2_g_l: float | None = Field(default=None, ge=1.0, le=10.0)
    priming_agent: PrimingAgent | None = None
    carbonation_temp_c: float | None = Field(default=None, ge=0.0, le=35.0)
    fermentation_days: int | None = Field(default=None, ge=1, le=365)
    fermentation_temp_c: float | None = Field(default=None, ge=-2.0, le=45.0)
    maturation_days: int | None = Field(default=None, ge=0, le=730)
    maturation_temp_c: float | None = Field(default=None, ge=-2.0, le=35.0)
    grain_temp_c: float | None = Field(default=None, ge=-5.0, le=50.0)
    mash_in_target_temp_c: float | None = Field(default=None, ge=30.0, le=85.0)

    malts: list[MaltItemInput] | None = None
    hops: list[HopItemInput] | None = None
    yeasts: list[YeastItemInput] | None = None
    miscs: list[MiscItemInput] | None = None
    mash_steps: list[MashStepInput] | None = None
    water_additions: list[WaterAdditionInput] | None = None


class CreateBrewFromRecipeRequest(BaseModel):
    brew_number: int | None = Field(default=None, ge=1, le=999999)
    name: str | None = None
    target_volume_l: float | None = Field(default=None, ge=1.0, le=5000.0)
    equipment_id: int | None = None
    water_profile_id: int | None = None
    brewed_at: datetime | None = None


class LinkedBrewMini(BaseModel):
    id: int
    brew_number: int
    name: str
    status: str
    target_volume_l: float
    brewed_at: datetime | None
    rating: int | None


class RecipeSummaryRead(BaseModel):
    id: int
    name: str
    style: str
    version: str
    is_locked: bool
    label_image_url: str
    description: str
    target_volume_l: float
    og_mode: OgMode
    og_plato: float
    ibu_mode: IbuMode
    ibu: float
    color_ebc: float
    color_ebc_min: float
    color_ebc_max: float
    abv_pct: float
    review_score: int
    review_status: str
    brew_count: int
    created_at: datetime
    updated_at: datetime


class RecipeDetailRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    style: str
    version: str
    is_locked: bool
    label_image_url: str
    description: str
    notes: str
    equipment_id: int | None
    water_profile_id: int | None
    secondary_water_profile_id: int | None = None
    water_blend_ratio_pct: float = 0.0
    water_description: str = ""

    target_volume_l: float
    og_mode: OgMode
    target_og_plato: float
    ibu_mode: IbuMode
    target_ibu: float
    ibu_formula: IbuFormula

    boil_time_min: int
    mash_water_ratio_l_per_kg: float
    mash_efficiency_pct: float
    efficiency_mode: EfficiencyMode = "manual"
    lauter_method: LauterMethod = "fly_sparge"
    evaporation_rate_l_per_h: float
    trub_loss_l: float
    underlet_water_l: float
    grain_absorption_l_per_kg: float
    cooling_shrinkage_pct: float
    whirlpool_isomerization_min: float
    heating_rate_c_per_min: float
    energy_cost: float
    target_co2_g_l: float
    priming_agent: str = "haushaltszucker"
    carbonation_temp_c: float = 20.0
    fermentation_days: int | None = None
    fermentation_temp_c: float | None = None
    maturation_days: int | None = None
    maturation_temp_c: float | None = None
    grain_temp_c: float
    mash_in_target_temp_c: float

    created_at: datetime
    updated_at: datetime

    malts: list[MaltItemRead]
    hops: list[HopItemRead]
    yeasts: list[YeastItemRead]
    miscs: list[MiscItemRead]
    mash_steps: list[MashStepRead]
    water_additions: list[WaterAdditionRead]
    brews: list[LinkedBrewMini]

    calculations: BrewCalculationsSchema

export type BrewStatus = "geplant" | "brautag" | "gaerung" | "reifung" | "abgefuellt" | "verbraucht";
export type OgMode = "target_og" | "free_grain";
export type IbuMode = "target_ibu" | "grams";
export type IbuFormula = "tinseth" | "rager";
export type EfficiencyMode = "manual" | "dynamic";
export type LauterMethod = "fly_sparge" | "batch_sparge_1" | "batch_sparge_2" | "no_sparge";
export type HopStage = "vorderwuerze" | "kochen" | "whirlpool" | "stopfen";
export type MiscStage = "maischen" | "kochen" | "whirlpool" | "gaerung" | "abfuellung";
export type MashStepType = "einmaischen" | "temperatur" | "infusion" | "dekoktion";
export type DecoctionForm = "dickmaische" | "duennmaische" | "laeutermaische";
export type MaltTarget = "hauptmaische" | "teilmaische";
export type WaterAgent =
  | "milchsaeure_80"
  | "braugips"
  | "calciumchlorid"
  | "bittersalz"
  | "natron"
  | "kochsalz"
  | "sauermalz";
export type WaterTarget = "gesamt" | "hauptguss" | "nachguss";
export type ReadingType = "plato" | "brix" | "sg";
export type PrimingAgent =
  | "haushaltszucker"
  | "traubenzucker"
  | "speise"
  | "zwangskarbonisierung";
export type Severity = "ok" | "hinweis" | "warnung";
export type EnergySource = "strom" | "fluessiggas" | "festbrennstoff";
export type RatingVerificationMode = "label_or_qr" | "qr_only" | "open" | "closed";
export type RatingChallengeType = "lot" | "best_before" | "bottled_date" | "custom";
export type UserRole = "braumeister" | "braugeselle";

export interface UserInfo {
  id: number;
  username: string;
  display_name: string;
  is_admin: boolean;
  role: UserRole;
  created_at: string;
}

export interface AuthStatus {
  auth_enabled: boolean;
  initialized: boolean;
  authenticated: boolean;
  user: UserInfo | null;
  public_base_url: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: UserInfo;
}

export interface ProfileAttribute {
  label: string | null;
  value: string;
}

export interface PublicBeerProfile {
  public_token: string;
  brew_number: number;
  name: string;
  style: string;
  status?: BrewStatus;
  label_image_url: string;
  brewery_name: string;
  brewery_tagline: string;
  brewery_location: string;
  brewery_logo_url: string;
  brewed_at: string | null;
  bottled_at: string | null;
  planned_bottling_date: string | null;
  planned_ready_date: string | null;
  best_before_date: string | null;
  og_plato: number;
  abv_pct: number;
  kcal_per_100ml: number;
  total_ibu: number;
  color_ebc: number;
  color_ebc_min: number;
  color_ebc_max: number;
  target_co2_g_l: number;
  aroma_tags: string[];
  profile_attributes: ProfileAttribute[];
  water_balance_label: string | null;
  water_description: string;
  tasting_notes: string;
  serving_temp_label: string;
  rating_count: number;
  avg_overall_score: number | null;
  rating_verification_mode: RatingVerificationMode;
  rating_challenge_type: RatingChallengeType;
  rating_challenge_prompt_de: string;
  rating_challenge_prompt_en: string;
  rating_unlocked_by_qr: boolean;
  rating_attempts_remaining: number;
  rating_locked_seconds: number;
}

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  database_dialect: string;
  counts?: Record<string, number>;
}

export interface Supplier {
  id: number;
  name: string;
  website_url: string;
  catalog_url: string;
  country: string;
  email: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface BreweryProfile {
  id: number;
  name: string;
  tagline: string;
  brewer_name: string;
  location: string;
  street: string;
  postal_code: string;
  state_province: string;
  country: string;
  phone: string;
  brewery_type: string;
  website: string;
  founded_year: number | null;
  openbrewerydb_id: string;
  openbrewerydb_opt_in: boolean;
  logo_data_url: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface OpenBreweryDbSubmission {
  ready: boolean;
  missing_fields: string[];
  target_csv_path: string;
  csv_header: string;
  csv_row: string;
  json_record: Record<string, unknown>;
  github_issue_url: string;
  github_repo_url: string;
  search_api_url: string;
  existing_matches: Array<{
    id: string;
    name: string;
    city: string;
    country: string;
    brewery_type: string;
    website_url: string;
  }>;
  lookup_error: string | null;
}

export interface AppSettings {
  id: number;
  crm_enabled: boolean;
  mcp_enabled: boolean;
  wizard_completed: boolean;
  landing_show_brewery: boolean;
  landing_show_about: boolean;
  landing_show_brews: boolean;
  landing_show_historical_brews: boolean;
  brew_number_start: number;
  brew_number_start_locked: boolean;
}

export interface PublicLandingBreweryInfo {
  name: string;
  tagline: string;
  location: string;
  website: string;
  logo_data_url: string;
  founded_year: number | null;
  notes: string;
}

export interface PublicLandingBrewItem {
  public_token: string;
  brew_number: number;
  name: string;
  style: string;
  status: BrewStatus;
  abv_pct: number;
  total_ibu: number;
  color_ebc: number;
  color_ebc_min: number;
  color_ebc_max: number;
  brewed_at: string | null;
  bottled_at: string | null;
}

export interface PublicLanding {
  show_brewery: boolean;
  show_about: boolean;
  show_brews: boolean;
  show_historical_brews: boolean;
  github_url: string;
  brewery: PublicLandingBreweryInfo | null;
  ready_brews: PublicLandingBrewItem[];
  upcoming_brews: PublicLandingBrewItem[];
  historical_brews: PublicLandingBrewItem[];
}

export type CalendarEventType = "fest" | "verkostung" | "wettbewerb" | "lieferung" | "sonstiges";

export interface CalendarEvent {
  id: number;
  title: string;
  event_type: CalendarEventType;
  event_date: string;
  lead_time_weeks: number;
  planned_volume_l: number;
  is_recurring_yearly: boolean;
  recipe_id: number | null;
  brew_id: number | null;
  consumed_volume_l: number | null;
  guests_count: number | null;
  feedback_rating: number | null;
  feedback_notes: string;
  notes: string;
  brew_reminder_date: string;
  reminder_active: boolean;
  days_until_event: number;
  recipe_name: string | null;
  brew_name: string | null;
  brew_number: number | null;
  brew_status: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarTimelineItem {
  id: string;
  kind:
    | "event"
    | "brew_reminder"
    | "brew_day"
    | "brew_bottling"
    | "brew_ready"
    | "order_due"
    | "order_reminder";
  date: string;
  title: string;
  subtitle: string;
  status: string;
  link_path: string | null;
  volume_l: number | null;
  event_id: number | null;
  brew_id: number | null;
  order_id: number | null;
}

export interface CalendarOverview {
  events: CalendarEvent[];
  timeline: CalendarTimelineItem[];
  active_reminders: CalendarTimelineItem[];
}

export type CustomerType = "privat" | "verein" | "gastronomie" | "handel";
export type OrderStatus =
  | "offen"
  | "in_planung"
  | "gebraut"
  | "geliefert"
  | "abgeschlossen"
  | "storniert";

export interface Customer {
  id: number;
  name: string;
  customer_type: CustomerType;
  email: string;
  phone: string;
  address: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: number;
  customer_id: number | null;
  customer_name_fallback: string;
  customer_name: string;
  title: string;
  recipe_id: number | null;
  brew_id: number | null;
  recipe_name: string | null;
  brew_name: string | null;
  brew_number: number | null;
  quantity_l: number;
  unit_label: string;
  due_date: string;
  lead_time_weeks: number;
  brew_reminder_date: string;
  status: OrderStatus;
  price_eur: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface TastingEntry {
  id: number;
  sample_code: string;
  brew_id: number | null;
  brew_number: number | null;
  brew_name: string | null;
  beer_name: string;
  beer_style: string;
  taster_name: string;
  appearance_score: number;
  aroma_score: number;
  taste_score: number;
  mouthfeel_score: number;
  overall_score: number;
  aroma_notes: string;
  off_flavors: string;
  notes: string;
  total_points: number;
  created_at: string;
}

export interface TastingSession {
  id: number;
  public_token: string;
  allow_public_submissions: boolean;
  title: string;
  tasted_at: string;
  is_blind: boolean;
  is_revealed: boolean;
  location: string;
  notes: string;
  entries: TastingEntry[];
  avg_overall_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface PublicTastingSampleSlot {
  sample_code: string;
  label: string;
  style: string;
}

export interface PublicTastingSession {
  public_token: string;
  title: string;
  tasted_at: string;
  is_blind: boolean;
  is_revealed: boolean;
  allow_public_submissions: boolean;
  location: string;
  notes: string;
  brewery_name: string;
  samples: PublicTastingSampleSlot[];
  entry_count: number;
}

export interface Equipment {
  id: number;
  name: string;
  is_default: boolean;
  mash_efficiency_pct: number;
  mash_water_ratio_l_per_kg: number;
  lauter_method: LauterMethod;
  evaporation_rate_l_per_h: number;
  trub_loss_l: number;
  underlet_water_l: number;
  grain_absorption_l_per_kg: number;
  mash_tun_volume_l: number;
  boil_kettle_volume_l: number;
  mash_tun_diameter_cm: number | null;
  mash_tun_height_cm: number | null;
  boil_kettle_diameter_cm: number | null;
  boil_kettle_height_cm: number | null;
  whirlpool_isomerization_min: number;
  heating_rate_c_per_min: number;
  cooling_shrinkage_pct: number;
  energy_source: EnergySource;
  energy_price_per_unit: number;
  thermal_efficiency_pct: number;
  energy_cost_per_brew: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Malt {
  id: number;
  name: string;
  category: string;
  color_ebc: number;
  color_ebc_min: number | null;
  color_ebc_max: number | null;
  extract_potential_pct: number;
  max_share_pct: number;
  stock_kg: number;
  price_per_kg: number;
  supplier_id: number | null;
  supplier_name: string;
  notes: string;
}

export interface Hop {
  id: number;
  name: string;
  alpha_acid_pct: number;
  alpha_acid_min: number | null;
  alpha_acid_max: number | null;
  hop_form: string;
  hop_type: string;
  harvest_year: number | null;
  stock_g: number;
  price_per_100g: number;
  supplier_id: number | null;
  supplier_name: string;
  aroma_notes: string;
  notes: string;
}

export interface Yeast {
  id: number;
  name: string;
  yeast_type: string;
  yeast_form: string;
  attenuation_pct: number;
  attenuation_min_pct: number | null;
  attenuation_max_pct: number | null;
  temp_min_c: number;
  temp_max_c: number;
  flocculation: string;
  aroma_profile: string;
  stock_units: number;
  price_per_unit: number;
  supplier_id: number | null;
  supplier_name: string;
  notes: string;
}

export interface MiscIngredient {
  id: number;
  name: string;
  category: string;
  unit: string;
  extract_potential_pct: number;
  color_ebc: number;
  stock_amount: number;
  price_per_unit: number;
  supplier_id: number | null;
  supplier_name: string;
  notes: string;
}

export interface WaterProfile {
  id: number;
  name: string;
  is_default: boolean;
  calcium_mg_l: number;
  magnesium_mg_l: number;
  sodium_mg_l: number;
  sulfate_mg_l: number;
  chloride_mg_l: number;
  bicarbonate_mg_l: number;
  ph: number;
  carbonate_hardness_dh: number;
  residual_alkalinity_dh: number;
  notes: string;
}

export interface MaltItem {
  id?: number;
  malt_id: number | null;
  name: string;
  category: string;
  share_pct: number;
  amount_kg: number;
  color_ebc: number;
  color_ebc_min?: number | null;
  color_ebc_max?: number | null;
  extract_potential_pct: number;
  max_share_pct: number;
  price_per_kg: number;
  mash_step_index?: number | null;
  sort_order?: number;
}

export interface HopItem {
  id?: number;
  hop_id: number | null;
  name: string;
  alpha_acid_pct: number;
  alpha_acid_min?: number | null;
  alpha_acid_max?: number | null;
  hop_form: string;
  amount_g: number;
  ibu_share_pct: number;
  dosage_g_per_l: number;
  use_ratio_dosage: boolean;
  boil_time_min: number;
  whirlpool_temp_c?: number | null;
  addition_stage: HopStage;
  dry_hop_days: number | null;
  aroma_notes?: string;
  price_per_100g: number;
  sort_order?: number;
}

export interface YeastItem {
  id?: number;
  yeast_id: number | null;
  name: string;
  yeast_type: string;
  yeast_form: string;
  attenuation_pct: number;
  attenuation_min_pct?: number | null;
  attenuation_max_pct?: number | null;
  units: number;
  units_per_20l: number;
  use_ratio_dosage: boolean;
  price_per_unit: number;
  aroma_profile: string;
  notes: string;
}

export interface MiscItem {
  id?: number;
  misc_id: number | null;
  name: string;
  category: string;
  unit: string;
  amount: number;
  amount_per_l: number;
  use_ratio_dosage: boolean;
  addition_stage: MiscStage;
  addition_time_min: number;
  extract_potential_pct: number;
  color_ebc: number;
  price_per_unit: number;
  notes: string;
}

export interface MashStepItem {
  id?: number;
  name: string;
  step_type: MashStepType;
  temp_c: number;
  duration_min: number;
  ramp_rate_c_per_min: number | null;
  infusion_water_temp_c: number | null;
  infusion_water_l_override?: number | null;
  decoction_boil_min: number | null;
  decoction_rest_temp_c?: number | null;
  decoction_rest_min?: number | null;
  decoction_form?: DecoctionForm;
  decoction_share_override_pct?: number | null;
  grain_share_pct?: number | null;
  malt_target?: MaltTarget;
  notes: string;
  sort_order?: number;
}

export interface WaterAdditionItem {
  id?: number;
  agent: WaterAgent;
  amount: number;
  amount_per_10l: number;
  use_ratio_dosage: boolean;
  target_water: WaterTarget;
  notes: string;
}

export interface FermentationEntry {
  id: number;
  measured_at: string;
  reading_type: ReadingType;
  raw_value: number;
  temp_c: number;
  notes: string;
}

export interface ReviewFinding {
  category: string;
  severity: Severity;
  title: string;
  message: string;
}

export interface BrewingReview {
  score: number;
  status: Severity;
  ok_count: number;
  hint_count: number;
  warning_count: number;
  findings: ReviewFinding[];
}

export interface MashStepComputed {
  name: string;
  step_type: MashStepType;
  temp_c: number;
  duration_min: number;
  ramp_min: number;
  start_min: number;
  end_min: number;
  infusion_water_l: number | null;
  decoction_volume_l: number | null;
  decoction_share_pct: number | null;
  strike_water_temp_c?: number | null;
  added_grain_kg: number;
  cumulative_grain_kg: number;
  added_malt_names: string[];
  malt_target: MaltTarget;
  mash_volume_l: number;
  decoction_form: DecoctionForm;
  decoction_rest_temp_c?: number | null;
  decoction_rest_min?: number | null;
  decoction_boil_min?: number | null;
  main_mash_remaining_l?: number | null;
  main_mash_hold_temp_c?: number | null;
  main_mash_hold_min?: number | null;
  decoction_ramp_to_rest_min?: number | null;
  decoction_ramp_to_boil_min?: number | null;
  decoction_evaporation_l?: number | null;
  estimated_return_temp_c?: number | null;
  notes: string;
}

export interface MashTemperaturePoint {
  min: number;
  main_temp_c: number;
  decoction_temp_c: number | null;
  label: string;
}

export interface VolumeTimelinePoint {
  time_min: number;
  phase: string;
  label: string;
  vessel: "maischebottich" | "sudpfanne" | "gaerfass" | string;
  volume_l: number;
  temp_c: number;
  fill_height_cm: number | null;
  rim_distance_cm: number | null;
  actual_volume_l?: number | null;
  actual_fill_height_cm?: number | null;
}

export interface EfficiencyModel {
  mode: EfficiencyMode;
  lauter_method: LauterMethod;
  base_efficiency_pct: number;
  predicted_efficiency_pct: number;
  effective_efficiency_pct: number;
  lauter_efficiency_pct: number;
  ref_lauter_efficiency_pct: number;
  lauter_factor: number;
  decoction_count: number;
  decoction_factor: number;
  trub_factor: number;
  combined_factor: number;
  sparge_to_mash_ratio: number;
  normalized_actual_base_efficiency_pct: number | null;
}

export interface BrewDayLiveSummary {
  expected_pre_boil_plato: number;
  effective_grain_kg: number;
  planned_grain_kg: number;
  grain_delta_kg: number;
  actual_total_water_l: number | null;
  planned_total_water_l: number;
  measured_evaporation_rate_l_per_h: number | null;
  evaporation_source: "mid_boil" | "post_boil" | null;
  projected_post_boil_hot_l: number | null;
  projected_post_boil_cold_l: number | null;
  projected_og_plato: number | null;
  recommended_top_up_water_l: number | null;
  recommended_boil_delta_min: number | null;
  status: "on_track" | "high_evaporation" | "low_evaporation" | "no_data";
}

export interface BrewCalculations {
  og_plato: number;
  og_sg: number;
  expected_fg_plato: number;
  expected_attenuation_pct: number;
  expected_abv_pct: number;
  expected_abv_min_pct: number;
  expected_abv_max_pct: number;
  expected_kcal_per_100ml: number;
  total_ibu: number;
  total_ibu_min: number;
  total_ibu_max: number;
  bu_gu_ratio: number;
  color_ebc: number;
  color_ebc_min: number;
  color_ebc_max: number;
  total_grain_kg: number;
  malt_share_sum_pct: number;
  total_hop_g: number;
  total_hop_g_per_l: number;
  total_mash_time_min: number;

  actual_og_plato: number | null;
  actual_fg_plato: number | null;
  actual_attenuation_pct: number | null;
  actual_abv_pct: number | null;
  actual_efficiency_pct: number | null;
  efficiency_model?: EfficiencyModel | null;
  brew_day_live?: BrewDayLiveSummary | null;

  malts: Array<{
    id: number | null;
    name: string;
    share_pct: number;
    amount_kg: number;
    color_ebc: number;
    cost_eur: number;
  }>;
  hops: Array<{
    id: number | null;
    name: string;
    addition_stage: string;
    amount_g: number;
    dosage_g_per_l: number;
    ibu_contribution: number;
    ibu_share_actual_pct: number;
    cost_eur: number;
  }>;
  yeasts: Array<{
    id: number | null;
    name: string;
    effective_units: number;
    cost_eur: number;
  }>;
  miscs: Array<{
    id: number | null;
    name: string;
    effective_amount: number;
    unit: string;
    cost_eur: number;
  }>;
  mash_schedule: MashStepComputed[];
  mash_temperature_series: MashTemperaturePoint[];
  volume_timeline: VolumeTimelinePoint[];
  water_additions_effective: Array<{
    agent: WaterAgent;
    effective_amount: number;
    target_water: WaterTarget;
  }>;
  water_balance: {
    total_water_l: number;
    mash_water_l: number;
    underlet_water_l: number;
    sparge_water_l: number;
    pre_boil_volume_l: number;
    post_boil_hot_volume_l: number;
    evaporation_loss_l: number;
    grain_absorption_l: number;
    mash_volume_l: number;
    strike_temp_c: number;
    mash_in_target_temp_c: number;
    infusion_water_l: number;
    decoction_evaporation_l: number;
    evaporation_pct_per_h?: number;
    recommended_mash_water_ratio_l_per_kg?: number;
    mash_thickness_status?: "thick" | "optimal" | "thin";
  };
  water_chemistry: {
    base_residual_alkalinity_dh: number;
    calcium_mg_l: number;
    magnesium_mg_l: number;
    sodium_mg_l: number;
    sulfate_mg_l: number;
    chloride_mg_l: number;
    bicarbonate_mg_l: number;
    carbonate_hardness_dh: number;
    residual_alkalinity_dh: number;
    sulfate_to_chloride_ratio: number;
    estimated_mash_ph: number;
    balance_label: string;
    blend_ratio_pct: number;
    secondary_profile_name: string | null;
    primary_water_l: number;
    secondary_water_l: number;
    primary_mash_water_l: number;
    secondary_mash_water_l: number;
    primary_sparge_water_l: number;
    secondary_sparge_water_l: number;
  } | null;
  carbonation: {
    target_co2_g_l: number;
    residual_co2_g_l: number;
    missing_co2_g_l: number;
    keg_pressure_bar: number;
    sugar_g_per_l: number;
    sugar_total_g: number;
    dextrose_g_per_l: number;
    dextrose_total_g: number;
    speise_total_l: number;
  };
  fermentation_plan: {
    yeast_category: "lager" | "ale" | "wheat" | "kveik" | "sour";
    recommended_fermentation_days: number;
    recommended_fermentation_temp_c: number;
    recommended_maturation_days: number;
    recommended_maturation_temp_c: number;
    effective_fermentation_days: number;
    effective_fermentation_temp_c: number;
    effective_maturation_days: number;
    effective_maturation_temp_c: number;
  };
  energy: {
    energy_source: EnergySource;
    fuel_unit: string;
    estimated_thermal_kwh: number;
    estimated_primary_kwh: number;
    estimated_fuel_amount: number;
    estimated_cost_eur: number;
    measured_fuel_amount: number | null;
    effective_cost_eur: number;
  };
  costs: {
    malt_cost_eur: number;
    hop_cost_eur: number;
    yeast_cost_eur: number;
    misc_cost_eur: number;
    energy_cost_eur: number;
    total_cost_eur: number;
    cost_per_liter_eur: number;
  };
  fermentation_series: Array<{
    id: number;
    measured_at: string;
    reading_type: string;
    raw_value: number;
    corrected_plato: number;
    temp_c: number;
    apparent_attenuation_pct: number;
    abv_pct: number;
    notes: string;
  }>;
  review: BrewingReview;
}

/** Shared base for recipe & brew editor components */
export interface BrewableEntity {
  id: number;
  name: string;
  style: string;
  label_image_url: string;
  notes: string;
  equipment_id: number | null;
  water_profile_id: number | null;
  secondary_water_profile_id: number | null;
  water_blend_ratio_pct: number;
  water_description: string;

  target_volume_l: number;
  og_mode: OgMode;
  target_og_plato: number;
  ibu_mode: IbuMode;
  target_ibu: number;
  ibu_formula: IbuFormula;

  boil_time_min: number;
  mash_water_ratio_l_per_kg: number;
  mash_efficiency_pct: number;
  efficiency_mode: EfficiencyMode;
  lauter_method: LauterMethod;
  evaporation_rate_l_per_h: number;
  trub_loss_l: number;
  underlet_water_l: number;
  grain_absorption_l_per_kg: number;
  cooling_shrinkage_pct: number;
  whirlpool_isomerization_min: number;
  heating_rate_c_per_min: number;
  energy_cost: number;
  target_co2_g_l: number;
  priming_agent: PrimingAgent;
  fermentation_days: number | null;
  fermentation_temp_c: number | null;
  maturation_days: number | null;
  maturation_temp_c: number | null;
  grain_temp_c: number;
  mash_in_target_temp_c: number;

  malts: MaltItem[];
  hops: HopItem[];
  yeasts: YeastItem[];
  miscs: MiscItem[];
  mash_steps: MashStepItem[];
  water_additions: WaterAdditionItem[];
  calculations: BrewCalculations;
}

export interface LinkedBrewMini {
  id: number;
  brew_number: number;
  name: string;
  status: BrewStatus;
  target_volume_l: number;
  brewed_at: string | null;
  rating: number | null;
}

export interface RecipeSummary {
  id: number;
  name: string;
  style: string;
  version: string;
  is_locked: boolean;
  label_image_url: string;
  description: string;
  target_volume_l: number;
  og_mode: OgMode;
  og_plato: number;
  ibu_mode: IbuMode;
  ibu: number;
  color_ebc: number;
  color_ebc_min: number;
  color_ebc_max: number;
  abv_pct: number;
  review_score: number;
  review_status: Severity;
  brew_count: number;
  created_at: string;
  updated_at: string;
}

export interface RecipeDetail extends BrewableEntity {
  version: string;
  is_locked: boolean;
  description: string;
  carbonation_temp_c: number;
  created_at: string;
  updated_at: string;
  brews: LinkedBrewMini[];
}

export interface BrewSummary {
  id: number;
  brew_number: number;
  public_token: string;
  is_public_profile: boolean;
  recipe_id: number | null;
  recipe_name: string | null;
  name: string;
  style: string;
  label_image_url: string;
  status: BrewStatus;
  target_volume_l: number;
  og_plato: number;
  ibu: number;
  color_ebc: number;
  color_ebc_min: number;
  color_ebc_max: number;
  abv_pct: number;
  cost_per_liter_eur: number;
  review_score: number;
  brewed_at: string | null;
  bottled_at: string | null;
  rating: number | null;
  inventory_deducted: boolean;
  equipment_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface BrewDetail extends BrewableEntity {
  brew_number: number;
  public_token: string;
  is_public_profile: boolean;
  rating_qr_key: string;
  rating_verification_mode: RatingVerificationMode;
  rating_challenge_type: RatingChallengeType;
  bottle_lot_code: string;
  best_before_date: string | null;
  rating_challenge_prompt: string;
  rating_challenge_answer: string;
  recipe_id: number | null;
  recipe_name: string | null;
  status: BrewStatus;
  inventory_deducted: boolean;

  brewed_at: string | null;
  actual_grain_delta_kg: number | null;
  actual_grain_notes: string;
  actual_mash_water_l: number | null;
  actual_extra_mash_water_l: number | null;
  actual_sparge_water_l: number | null;
  measured_pre_boil_volume_l: number | null;
  measured_pre_boil_plato: number | null;
  actual_mid_boil_min: number | null;
  actual_mid_boil_volume_l: number | null;
  actual_mid_boil_plato: number | null;
  actual_boil_time_min: number | null;
  actual_top_up_water_l: number | null;
  measured_post_boil_volume_l: number | null;
  measured_og_plato: number | null;
  measured_mash_ph: number | null;
  measured_energy_amount: number | null;
  svp_fg_plato: number | null;
  brew_day_notes: string;
  live_checklist_json: string;

  bottled_at: string | null;
  bottled_volume_l: number | null;
  measured_fg_plato: number | null;
  bottling_temp_c: number;
  priming_agent: PrimingAgent;
  speise_og_plato: number | null;

  tasting_notes: string;
  rating: number | null;

  created_at: string;
  updated_at: string;

  fermentation_entries: FermentationEntry[];
}

export interface DashboardStats {
  total_recipes: number;
  total_brews: number;
  brews_by_status: Record<string, number>;
  total_brewed_liters: number;
  current_year: number;
  current_year_brewed_liters: number;
  current_year_brew_count: number;
  avg_efficiency_pct: number | null;
  avg_og_plato: number | null;
  avg_abv_pct: number | null;
  low_stock_items: Array<{
    category: string;
    name: string;
    stock: number;
    unit: string;
  }>;
  recent_brews: BrewSummary[];
  efficiency_history: Array<{
    brew_number: string;
    name: string;
    efficiency_pct: number;
    target_efficiency_pct: number;
    volume_l: number;
  }>;
}

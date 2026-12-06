import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  MoreVertical,
  Printer,
  QrCode,
  Ruler,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ApiError } from "../api/client";
import { useBrew, useEquipment, usePromoteBrewToRecipe, useUpdateBrew } from "../api/hooks";
import type { BrewDetail, BrewStatus } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatNum, reviewBadgeStyle, statusBadgeStyle } from "../utils/brewing";
import { BeerColorBadge, Button, Input, Modal, Select } from "../components/ui/primitives";
import { RecipeEditorTab } from "../components/workspace/RecipeEditorTab";
import { DetailsAndCostsTab } from "../components/workspace/DetailsAndCostsTab";
import { MashPlanTab } from "../components/workspace/MashPlanTab";
import { WaterTab } from "../components/workspace/WaterTab";
import { BrewDayLiveTab } from "../components/workspace/BrewDayLiveTab";
import { DipstickDrawer } from "../components/workspace/DipstickDrawer";
import { FermentationTab } from "../components/workspace/FermentationTab";
import { ReviewPanel } from "../components/workspace/ReviewPanel";

type WorkspaceTab = "brautag" | "rezept" | "details" | "maischplan" | "wasser" | "gaerung" | "review";

function serializeBrewPayload(d: BrewDetail) {
  return {
    brew_number: d.brew_number,
    name: d.name,
    style: d.style,
    label_image_url: d.label_image_url,
    is_public_profile: d.is_public_profile,
    rating_verification_mode: d.rating_verification_mode,
    rating_challenge_type: d.rating_challenge_type,
    bottle_lot_code: d.bottle_lot_code,
    best_before_date: d.best_before_date,
    rating_challenge_prompt: d.rating_challenge_prompt,
    rating_challenge_answer: d.rating_challenge_answer,
    status: d.status,
    equipment_id: d.equipment_id,
    water_profile_id: d.water_profile_id,
    secondary_water_profile_id: d.secondary_water_profile_id,
    water_blend_ratio_pct: d.water_blend_ratio_pct,
    water_description: d.water_description,
    target_volume_l: d.target_volume_l,
    og_mode: d.og_mode,
    target_og_plato: d.target_og_plato,
    ibu_mode: d.ibu_mode,
    target_ibu: d.target_ibu,
    ibu_formula: d.ibu_formula,
    boil_time_min: d.boil_time_min,
    mash_water_ratio_l_per_kg: d.mash_water_ratio_l_per_kg,
    mash_efficiency_pct: d.mash_efficiency_pct,
    efficiency_mode: d.efficiency_mode,
    lauter_method: d.lauter_method,
    evaporation_rate_l_per_h: d.evaporation_rate_l_per_h,
    trub_loss_l: d.trub_loss_l,
    underlet_water_l: d.underlet_water_l,
    grain_absorption_l_per_kg: d.grain_absorption_l_per_kg,
    cooling_shrinkage_pct: d.cooling_shrinkage_pct,
    whirlpool_isomerization_min: d.whirlpool_isomerization_min,
    heating_rate_c_per_min: d.heating_rate_c_per_min,
    energy_cost: d.energy_cost,
    target_co2_g_l: d.target_co2_g_l,
    fermentation_days: d.fermentation_days,
    fermentation_temp_c: d.fermentation_temp_c,
    maturation_days: d.maturation_days,
    maturation_temp_c: d.maturation_temp_c,
    grain_temp_c: d.grain_temp_c,
    mash_in_target_temp_c: d.mash_in_target_temp_c,
    brewed_at: d.brewed_at,
    actual_grain_delta_kg: d.actual_grain_delta_kg,
    actual_grain_notes: d.actual_grain_notes,
    actual_mash_water_l: d.actual_mash_water_l,
    actual_extra_mash_water_l: d.actual_extra_mash_water_l,
    actual_sparge_water_l: d.actual_sparge_water_l,
    measured_pre_boil_volume_l: d.measured_pre_boil_volume_l,
    measured_pre_boil_plato: d.measured_pre_boil_plato,
    actual_mid_boil_min: d.actual_mid_boil_min,
    actual_mid_boil_volume_l: d.actual_mid_boil_volume_l,
    actual_mid_boil_plato: d.actual_mid_boil_plato,
    actual_boil_time_min: d.actual_boil_time_min,
    actual_top_up_water_l: d.actual_top_up_water_l,
    measured_post_boil_volume_l: d.measured_post_boil_volume_l,
    measured_og_plato: d.measured_og_plato,
    measured_mash_ph: d.measured_mash_ph,
    measured_energy_amount: d.measured_energy_amount,
    svp_fg_plato: d.svp_fg_plato,
    brew_day_notes: d.brew_day_notes,
    live_checklist_json: d.live_checklist_json,
    bottled_at: d.bottled_at,
    bottled_volume_l: d.bottled_volume_l,
    measured_fg_plato: d.measured_fg_plato,
    bottling_temp_c: d.bottling_temp_c,
    priming_agent: d.priming_agent,
    speise_og_plato: d.speise_og_plato,
    notes: d.notes,
    tasting_notes: d.tasting_notes,
    rating: d.rating,
    malts: d.malts.map(({ id: _id, ...rest }) => rest),
    hops: d.hops.map(({ id: _id, ...rest }) => rest),
    yeasts: d.yeasts.map(({ id: _id, ...rest }) => rest),
    miscs: d.miscs.map(({ id: _id, ...rest }) => rest),
    mash_steps: d.mash_steps.map(({ id: _id, ...rest }) => rest),
    water_additions: d.water_additions.map(({ id: _id, ...rest }) => rest),
  };
}

export function BrewDetailPage() {
  const { dict, tr } = useI18n();
  const { status, isReadOnly } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const brewId = Number(id);
  const { data: brew, isLoading, isError } = useBrew(brewId);
  const { data: equipmentList = [] } = useEquipment();
  const updateBrew = useUpdateBrew(brewId);
  const promoteToRecipe = usePromoteBrewToRecipe(brewId);

  const [tab, setTab] = useState<WorkspaceTab>("brautag");
  const [draft, setDraft] = useState<BrewDetail | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [dipstickOpen, setDipstickOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileKpiExpanded, setMobileKpiExpanded] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [includeQrUnlock, setIncludeQrUnlock] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (brew) {
      setDraft((prev) => {
        if (!prev || prev.id !== brew.id) return brew;
        return {
          ...prev,
          calculations: brew.calculations,
          inventory_deducted: brew.inventory_deducted,
          fermentation_entries: brew.fermentation_entries,
        };
      });
    }
  }, [brew]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (isLoading || !draft) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        {tr("Lade Sud…", "Loading brew…")}
      </div>
    );
  }
  if (isError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {tr("Sud konnte nicht geladen werden.", "Could not load brew.")}
      </div>
    );
  }

  const handlePatch = (patch: Partial<BrewDetail>) => {
    if (isReadOnly) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    setSaveError(null);
    setSaveState("saving");
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      try {
        const updated = await updateBrew.mutateAsync(serializeBrewPayload(next));
        setDraft((cur) =>
          cur ? { ...cur, brew_number: updated.brew_number, calculations: updated.calculations } : updated
        );
        setSaveState("saved");
      } catch (err) {
        setSaveState("idle");
        if (err instanceof ApiError) {
          setSaveError(err.detail);
        }
      }
    }, 420);
  };

  const calc = draft.calculations;
  const linkedEquipment = equipmentList.find((e) => e.id === draft.equipment_id) ?? null;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Mobile Header */}
      <div className="md:hidden space-y-2">
        <div className="flex items-center gap-2">
          <Link
            to="/sude"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-300 tabular-nums shrink-0">
                #{draft.brew_number}
              </span>
              <h1 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                {draft.name}
              </h1>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-stone-500">
              <span className={`rounded px-1.5 py-0.2 font-semibold ${statusBadgeStyle(draft.status)}`}>
                {dict.status[draft.status]}
              </span>
              {!isReadOnly && (
                <span className="inline-flex items-center gap-1">
                  {saveState === "saving" ? (
                    <Loader2 className="h-3 w-3 animate-spin text-amber-600" />
                  ) : (
                    <Check className="h-3 w-3 text-emerald-600" />
                  )}
                  {saveState === "saving" ? tr("Speichert…", "Saving…") : tr("Gespeichert", "Saved")}
                </span>
              )}
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setDipstickOpen(true)}
            className="shrink-0"
          >
            <Ruler className="h-4 w-4 text-sky-600" />
            {tr("Peilen", "Gauge")}
          </Button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={tr("Weitere Aktionen", "More actions")}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 cursor-pointer"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3 space-y-2.5 shadow-sm">
            <div className="grid grid-cols-12 gap-2">
              <Input
                disabled={isReadOnly}
                value={draft.name}
                onChange={(e) => handlePatch({ name: e.target.value })}
                className="col-span-8 text-sm font-semibold"
              />
              <Input
                type="number"
                min={1}
                max={999999}
                disabled={isReadOnly}
                value={draft.brew_number}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n >= 1) handlePatch({ brew_number: n });
                }}
                className="col-span-4 text-sm font-bold tabular-nums"
              />
            </div>
            <Select
              disabled={isReadOnly}
              value={draft.status}
              onChange={(e) => handlePatch({ status: e.target.value as BrewStatus })}
              className={`w-full font-medium ${statusBadgeStyle(draft.status)}`}
            >
              {Object.entries(dict.status).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </Select>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {draft.recipe_id && (
                <Link
                  to={`/rezepte/${draft.recipe_id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200"
                >
                  <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                  {draft.recipe_name ?? `#${draft.recipe_id}`}
                </Link>
              )}
              <Link
                to={`/sude/${draft.id}/steckbrief`}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300"
              >
                <Sparkles className="h-3.5 w-3.5" /> {tr("Steckbrief", "Profile")}
              </Link>
              {!isReadOnly && draft.public_token && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCopiedUrl(false);
                    setQrModalOpen(true);
                  }}
                >
                  <QrCode className="h-3.5 w-3.5" /> QR
                </Button>
              )}
              <Link
                to={`/sude/${draft.id}/bericht`}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 dark:bg-stone-700 px-2.5 py-1.5 text-xs font-medium text-white"
              >
                <Printer className="h-3.5 w-3.5" /> {tr("Sudbericht", "Sheet")}
              </Link>
              {!isReadOnly && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const rec = await promoteToRecipe.mutateAsync();
                    navigate(`/rezepte/${rec.id}`);
                  }}
                >
                  <BookOpen className="h-3.5 w-3.5" /> {tr("Als Rezept", "Save Recipe")}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Desktop Top Bar */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Link
            to="/sude"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <label
            title={tr(
              "Sudnummer (manuell überschreibbar, z. B. für historische Sude)",
              "Brew number (manually editable, e.g. for historical brews)"
            )}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-100 dark:bg-amber-950/70 px-2 py-1 text-xs font-bold text-amber-900 dark:text-amber-300"
          >
            <span>{tr("Sud", "Brew")} #</span>
            <input
              type="number"
              min={1}
              max={999999}
              disabled={isReadOnly}
              value={draft.brew_number}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1) {
                  handlePatch({ brew_number: n });
                }
              }}
              className="w-14 rounded bg-white/80 dark:bg-stone-900/70 px-1.5 py-0.5 text-xs font-bold tabular-nums text-amber-950 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-70"
            />
          </label>
          <Input
            disabled={isReadOnly}
            value={draft.name}
            onChange={(e) => handlePatch({ name: e.target.value })}
            className="w-56 sm:w-64 font-bold text-base"
          />
          <Select
            disabled={isReadOnly}
            value={draft.status}
            onChange={(e) => handlePatch({ status: e.target.value as BrewStatus })}
            className={`w-36 font-medium ${statusBadgeStyle(draft.status)}`}
          >
            {Object.entries(dict.status).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </Select>
          {draft.recipe_id && (
            <Link
              to={`/rezepte/${draft.recipe_id}`}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-600" />
              {tr("Rezept", "Recipe")}: {draft.recipe_name ?? `#${draft.recipe_id}`}
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isReadOnly && (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 mr-1">
                {saveState === "saving" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                    {tr("Auto-Save…", "Auto-saving…")}
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    {tr("Gespeichert", "Saved")}
                  </>
                )}
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  const rec = await promoteToRecipe.mutateAsync();
                  navigate(`/rezepte/${rec.id}`);
                }}
              >
                <BookOpen className="h-3.5 w-3.5" /> {tr("Als Rezept speichern", "Save as Recipe")}
              </Button>
            </>
          )}
          <Button size="sm" variant="secondary" onClick={() => setDipstickOpen(true)}>
            <Ruler className="h-3.5 w-3.5 text-sky-600" /> {tr("Peilhilfe", "Dipstick")}
          </Button>
          <Link
            to={`/sude/${draft.id}/steckbrief`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" /> {tr("Bier-Steckbrief", "Beer Profile")}
          </Link>
          {!isReadOnly && draft.public_token && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setCopiedUrl(false);
                setQrModalOpen(true);
              }}
            >
              <QrCode className="h-3.5 w-3.5" /> {tr("QR-Link", "QR Link")}
            </Button>
          )}
          <Link
            to={`/sude/${draft.id}/bericht`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 dark:bg-stone-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:hover:bg-stone-600"
          >
            <Printer className="h-3.5 w-3.5" /> {tr("Sudbericht", "Brew Sheet")}
          </Link>
        </div>
      </div>

      {saveError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200">
          {saveError}
        </div>
      )}

      {/* Persistent Live KPI Strip (compact 4-col collapsible on mobile, full 7-col on desktop) */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3 sm:p-3.5 shadow-xs space-y-2.5">
        <div className="grid grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-2.5">
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-500">{tr("Stammw.", "OG")}</div>
            <div className="text-sm sm:text-base font-bold tabular-nums">
              {formatNum(calc.actual_og_plato ?? calc.og_plato, 1)} °P
            </div>
            <div className="hidden sm:block text-[11px] text-stone-400 tabular-nums">
              SG {formatNum(calc.og_sg, 3)}
            </div>
          </div>
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400">
              {tr("Alkohol", "ABV")}
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-amber-800 dark:text-amber-300">
              {formatNum(calc.actual_abv_pct ?? calc.expected_abv_pct, 1)} %
            </div>
            <div className="hidden sm:block text-[11px] text-stone-400">
              {formatNum(calc.expected_kcal_per_100ml, 0)} kcal/100ml
            </div>
          </div>
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400">
              {tr("Bittere", "IBU")}
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-400">
              {formatNum(calc.total_ibu, 0)}
            </div>
            <div className="hidden sm:block text-[11px] text-stone-400">
              BU/GU {formatNum(calc.bu_gu_ratio, 2)}
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[11px] text-stone-500">{tr("Farbspanne", "Color Range")}</div>
            <div className="mt-0.5">
              <BeerColorBadge
                ebc={calc.color_ebc}
                ebcMin={calc.color_ebc_min}
                ebcMax={calc.color_ebc_max}
              />
            </div>
          </div>
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-500">{tr("Schüttung", "Grain")}</div>
            <div className="text-sm sm:text-base font-bold tabular-nums">
              {formatNum(calc.brew_day_live?.effective_grain_kg ?? calc.total_grain_kg, 2)} kg
            </div>
            <div className="hidden sm:block text-[11px] text-stone-400">
              {tr("Vorlage", "Underlet")} {formatNum(calc.water_balance.underlet_water_l, 0)} L ·{" "}
              {tr("NG", "Sparge")} {formatNum(calc.water_balance.sparge_water_l, 1)} L
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[11px] text-stone-500">{tr("Kosten", "Cost")}</div>
            <div className="text-base font-bold tabular-nums">
              {formatNum(calc.costs.total_cost_eur, 2)} €
            </div>
            <div className="text-[11px] text-stone-400">
              {formatNum(calc.costs.cost_per_liter_eur, 2)} €/L
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[11px] text-stone-500">{tr("Review", "Review")}</div>
            <button
              type="button"
              onClick={() => setTab("review")}
              className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold cursor-pointer ${reviewBadgeStyle(
                calc.review.status
              )}`}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> {calc.review.score}/100
            </button>
          </div>
        </div>

        {/* Expandable extra KPIs on mobile/tablet */}
        <div className="lg:hidden">
          {mobileKpiExpanded && (
            <div className="grid grid-cols-3 gap-2 border-t border-stone-100 dark:border-stone-800 pt-2.5 text-xs">
              <div>
                <div className="text-[10px] text-stone-500">{tr("Farbe", "Color")}</div>
                <div className="mt-0.5">
                  <BeerColorBadge
                    ebc={calc.color_ebc}
                    ebcMin={calc.color_ebc_min}
                    ebcMax={calc.color_ebc_max}
                  />
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-500">{tr("Kosten", "Cost")}</div>
                <div className="font-bold tabular-nums">
                  {formatNum(calc.costs.total_cost_eur, 2)} € ({formatNum(calc.costs.cost_per_liter_eur, 2)} €/L)
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-500">{tr("Review", "Review")}</div>
                <button
                  type="button"
                  onClick={() => setTab("review")}
                  className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold cursor-pointer ${reviewBadgeStyle(
                    calc.review.status
                  )}`}
                >
                  <ShieldCheck className="h-3 w-3" /> {calc.review.score}/100
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setMobileKpiExpanded((v) => !v)}
            className="w-full flex items-center justify-center gap-1 pt-1 text-[11px] font-medium text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 cursor-pointer"
          >
            {mobileKpiExpanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> {tr("Weniger Kennwerte", "Less metrics")}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />{" "}
                {tr("Farbe, Kosten & Review", "Color, Costs & Review")} ({calc.review.score}/100)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Horizontally Swipeable Single-Row Tabs */}
      <div className="flex flex-nowrap overflow-x-auto gap-1 border-b border-stone-200 dark:border-stone-800 pb-2 -mx-1 px-1">
        {(
          [
            ["brautag", tr("Brautag Live", "Brew Day Live")],
            ["rezept", tr("Rezept & Zutaten", "Recipe & Ingredients")],
            ["maischplan", tr("Maischplan & Wasser", "Mash Plan & Water")],
            ["wasser", tr("Wasseraufbereitung", "Water Chemistry")],
            ["details", tr("Details, Kosten & QR", "Details, Costs & QR")],
            ["gaerung", tr("Gärung & Abfüllung", "Fermentation & Bottling")],
            ["review", `${tr("Review", "Review")} (${calc.review.score})`],
          ] as Array<[WorkspaceTab, string]>
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              tab === k
                ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-800"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === "brautag" && (
        <fieldset disabled={isReadOnly} className={isReadOnly ? "opacity-90" : ""}>
          <BrewDayLiveTab
            draft={draft}
            equipment={linkedEquipment}
            onChange={handlePatch}
            onOpenDipstick={() => setDipstickOpen(true)}
            readOnly={isReadOnly}
          />
        </fieldset>
      )}
      {tab === "rezept" && (
        <RecipeEditorTab draft={draft} onChange={handlePatch} readOnly={isReadOnly} />
      )}
      {tab === "details" && (
        <DetailsAndCostsTab draft={draft} onChange={handlePatch} isBrew readOnly={isReadOnly} />
      )}
      {tab === "maischplan" && (
        <fieldset disabled={isReadOnly} className={isReadOnly ? "opacity-90" : ""}>
          <MashPlanTab draft={draft} onChange={handlePatch} readOnly={isReadOnly} />
        </fieldset>
      )}
      {tab === "wasser" && (
        <fieldset disabled={isReadOnly} className={isReadOnly ? "opacity-90" : ""}>
          <WaterTab draft={draft} onChange={handlePatch} />
        </fieldset>
      )}
      {tab === "gaerung" && (
        <fieldset disabled={isReadOnly} className={isReadOnly ? "opacity-90" : ""}>
          <FermentationTab draft={draft} onChange={handlePatch} />
        </fieldset>
      )}
      {tab === "review" && <ReviewPanel review={calc.review} />}

      {/* Floating Dipstick Quick-Access Button (Mobile) */}
      <button
        type="button"
        onClick={() => setDipstickOpen(true)}
        className="md:hidden fixed bottom-5 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-[var(--bf-primary)] px-4 py-3 text-sm font-bold text-[var(--bf-primary-fg)] shadow-lg ring-2 ring-white/80 dark:ring-stone-900 cursor-pointer print:hidden"
      >
        <Ruler className="h-4 w-4" />
        {tr("Peilen", "Dipstick")}
      </button>

      {/* Dipstick & Gauging Bottom-Sheet / Drawer */}
      <DipstickDrawer
        open={dipstickOpen}
        onClose={() => setDipstickOpen(false)}
        draft={draft}
        equipment={linkedEquipment}
        onChange={handlePatch}
        readOnly={isReadOnly}
      />

      {/* Shareable Beer Profile QR-Code & Direct Link Modal */}
      {draft.public_token && (() => {
        const publicBaseUrl = status?.public_base_url?.replace(/\/$/, "") || window.location.origin;
        const plainUrl = `${publicBaseUrl}/p/${draft.public_token}`;
        const qrUrl = draft.rating_qr_key
          ? `${plainUrl}?qr=${encodeURIComponent(draft.rating_qr_key)}`
          : plainUrl;
        const shareUrl = includeQrUnlock ? qrUrl : plainUrl;
        return (
          <Modal
            open={qrModalOpen}
            title={`${tr("Steckbrief teilen", "Share Beer Profile")} – #${draft.brew_number} ${draft.name}`}
            onClose={() => setQrModalOpen(false)}
          >
            <div className="space-y-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {tr(
                  "Der Flaschen-QR-Code schaltet Bewertungen beim Scannen direkt frei. Der normale Link ohne QR-Parameter verlangt deine Flaschen-Prüfung (Lot-Code / MHD, konfigurierbar unter „Details, Kosten & QR“).",
                  "Scanning the bottle QR code unlocks ratings directly. Plain web links require your bottle label challenge (Lot / Best Before, configurable under 'Details, Costs & QR')."
                )}
              </p>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 dark:border-stone-700 bg-white p-5">
                <QRCodeSVG value={qrUrl} size={190} level="M" />
                {draft.bottle_lot_code && (
                  <div className="mt-2 rounded-full bg-stone-100 px-3 py-0.5 text-[11px] font-mono font-bold text-stone-700">
                    Lot: {draft.bottle_lot_code}
                  </div>
                )}
                <div className="mt-2 text-[11px] font-mono text-stone-600 break-all text-center select-all">
                  {shareUrl}
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeQrUnlock}
                  onChange={(e) => setIncludeQrUnlock(e.target.checked)}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "Link mit direkter Bewertungs-Freigabe (wie QR-Scan)",
                      "Share link with direct rating unlock (same as QR scan)"
                    )}
                  </strong>
                  {tr(
                    "Ohne Haken müssen Gäste erst den Etiketten-Code/MHD eingeben.",
                    "Unchecked requires guests to enter the bottle label code / best before date."
                  )}
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.rating_verification_mode === "closed"}
                  onChange={(e) =>
                    handlePatch({
                      rating_verification_mode: e.target.checked ? "closed" : "label_or_qr",
                    })
                  }
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "Bewertung temporär schließen",
                      "Temporarily close ratings"
                    )}
                  </strong>
                  {tr(
                    "Gäste sehen den Steckbrief mit dem Hinweis „Bewertung derzeit geschlossen“ (z. B. bis der Sud abgefüllt ist).",
                    "Guests can still view the profile and see 'Ratings currently closed' (e.g. until the batch is bottled)."
                  )}
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.is_public_profile}
                  onChange={(e) => handlePatch({ is_public_profile: e.target.checked })}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "Öffentlichen Bier-Steckbrief aktivieren",
                      "Enable public beer profile"
                    )}
                  </strong>
                  {tr(
                    "Deaktiviere diesen Haken, um den öffentlichen Link jederzeit zu sperren.",
                    "Uncheck anytime to disable public access to this link."
                  )}
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Link
                  to={`/sude/${draft.id}/steckbrief`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" />{" "}
                  {tr("Druck-Steckbrief öffnen", "Open printable profile")}
                </Link>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(shareUrl);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2000);
                    }}
                  >
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedUrl ? tr("Kopiert", "Copied") : tr("Link kopieren", "Copy link")}
                  </Button>
                  {draft.is_public_profile && (
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bf-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bf-primary-fg)] hover:bg-[var(--bf-primary-hover)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />{" "}
                      {tr("Vorschau öffnen", "Open preview")}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Loader2,
  Printer,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useBrew, usePromoteBrewToRecipe, useUpdateBrew } from "../api/hooks";
import type { BrewDetail, BrewStatus } from "../api/types";
import { useI18n } from "../context/I18nContext";
import { formatNum, reviewBadgeStyle, statusBadgeStyle } from "../utils/brewing";
import { BeerColorBadge, Button, Input, Select } from "../components/ui/primitives";
import { RecipeEditorTab } from "../components/workspace/RecipeEditorTab";
import { DetailsAndCostsTab } from "../components/workspace/DetailsAndCostsTab";
import { MashPlanTab } from "../components/workspace/MashPlanTab";
import { WaterTab } from "../components/workspace/WaterTab";
import { BrewDayLiveTab } from "../components/workspace/BrewDayLiveTab";
import { FermentationTab } from "../components/workspace/FermentationTab";
import { ReviewPanel } from "../components/workspace/ReviewPanel";

type WorkspaceTab = "brautag" | "rezept" | "details" | "maischplan" | "wasser" | "gaerung" | "review";

function serializeBrewPayload(d: BrewDetail) {
  return {
    name: d.name,
    style: d.style,
    label_image_url: d.label_image_url,
    is_public_profile: d.is_public_profile,
    status: d.status,
    equipment_id: d.equipment_id,
    water_profile_id: d.water_profile_id,
    target_volume_l: d.target_volume_l,
    og_mode: d.og_mode,
    target_og_plato: d.target_og_plato,
    ibu_mode: d.ibu_mode,
    target_ibu: d.target_ibu,
    ibu_formula: d.ibu_formula,
    boil_time_min: d.boil_time_min,
    mash_water_ratio_l_per_kg: d.mash_water_ratio_l_per_kg,
    mash_efficiency_pct: d.mash_efficiency_pct,
    evaporation_rate_l_per_h: d.evaporation_rate_l_per_h,
    trub_loss_l: d.trub_loss_l,
    underlet_water_l: d.underlet_water_l,
    grain_absorption_l_per_kg: d.grain_absorption_l_per_kg,
    cooling_shrinkage_pct: d.cooling_shrinkage_pct,
    whirlpool_isomerization_min: d.whirlpool_isomerization_min,
    heating_rate_c_per_min: d.heating_rate_c_per_min,
    energy_cost: d.energy_cost,
    target_co2_g_l: d.target_co2_g_l,
    grain_temp_c: d.grain_temp_c,
    mash_in_target_temp_c: d.mash_in_target_temp_c,
    brewed_at: d.brewed_at,
    measured_pre_boil_volume_l: d.measured_pre_boil_volume_l,
    measured_pre_boil_plato: d.measured_pre_boil_plato,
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
  const { id } = useParams();
  const navigate = useNavigate();
  const brewId = Number(id);
  const { data: brew, isLoading, isError } = useBrew(brewId);
  const updateBrew = useUpdateBrew(brewId);
  const promoteToRecipe = usePromoteBrewToRecipe(brewId);

  const [tab, setTab] = useState<WorkspaceTab>("brautag");
  const [draft, setDraft] = useState<BrewDetail | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("saved");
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
    const next = { ...draft, ...patch };
    setDraft(next);
    setSaveState("saving");
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      try {
        const updated = await updateBrew.mutateAsync(serializeBrewPayload(next));
        setDraft((cur) =>
          cur ? { ...cur, calculations: updated.calculations } : updated
        );
        setSaveState("saved");
      } catch {
        setSaveState("idle");
      }
    }, 420);
  };

  const calc = draft.calculations;

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Link
            to="/sude"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="rounded-lg bg-amber-100 dark:bg-amber-950/70 px-2.5 py-1 text-xs font-bold text-amber-900 dark:text-amber-300">
            {tr("Sud", "Brew")} #{draft.brew_number}
          </span>
          <Input
            value={draft.name}
            onChange={(e) => handlePatch({ name: e.target.value })}
            className="w-56 sm:w-64 font-bold text-base"
          />
          <Select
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
          <Link
            to={`/sude/${draft.id}/steckbrief`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" /> {tr("Bier-Steckbrief", "Beer Profile")}
          </Link>
          <Link
            to={`/sude/${draft.id}/bericht`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 dark:bg-stone-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:hover:bg-stone-600"
          >
            <Printer className="h-3.5 w-3.5" /> {tr("Sudbericht", "Brew Sheet")}
          </Link>
        </div>
      </div>

      {/* Persistent Live KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 shadow-xs">
        <div>
          <div className="text-[11px] text-stone-500">{tr("Stammwürze", "Original Gravity")}</div>
          <div className="text-base font-bold tabular-nums">
            {formatNum(calc.actual_og_plato ?? calc.og_plato, 1)} °P
          </div>
          <div className="text-[11px] text-stone-400 tabular-nums">SG {formatNum(calc.og_sg, 3)}</div>
        </div>
        <div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400">{tr("Alkohol", "ABV")}</div>
          <div className="text-base font-bold tabular-nums text-amber-800 dark:text-amber-300">
            {formatNum(calc.actual_abv_pct ?? calc.expected_abv_pct, 2)} %
          </div>
          <div className="text-[11px] text-stone-400">
            {formatNum(calc.expected_kcal_per_100ml, 0)} kcal/100ml
          </div>
        </div>
        <div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400">{tr("Bittere", "Bitterness")}</div>
          <div className="text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-400">
            {formatNum(calc.total_ibu, 0)} IBU
          </div>
          <div className="text-[11px] text-stone-400">BU/GU {formatNum(calc.bu_gu_ratio, 2)}</div>
        </div>
        <div>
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
          <div className="text-[11px] text-stone-500">{tr("Schüttung", "Grain Bill")}</div>
          <div className="text-base font-bold tabular-nums">
            {formatNum(calc.total_grain_kg, 2)} kg
          </div>
          <div className="text-[11px] text-stone-400">
            {tr("Vorlage", "Underlet")} {formatNum(calc.water_balance.underlet_water_l, 0)} L ·{" "}
            {tr("NG", "Sparge")} {formatNum(calc.water_balance.sparge_water_l, 1)} L
          </div>
        </div>
        <div>
          <div className="text-[11px] text-stone-500">{tr("Kosten", "Cost")}</div>
          <div className="text-base font-bold tabular-nums">
            {formatNum(calc.costs.total_cost_eur, 2)} €
          </div>
          <div className="text-[11px] text-stone-400">
            {formatNum(calc.costs.cost_per_liter_eur, 2)} €/L
          </div>
        </div>
        <div>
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-stone-200 dark:border-stone-800 pb-2">
        {(
          [
            ["brautag", tr("Brautag Live", "Brew Day Live")],
            ["rezept", tr("Rezept & Zutaten", "Recipe & Ingredients")],
            ["details", tr("Details, Kosten & QR", "Details, Costs & QR")],
            ["maischplan", tr("Maischplan & Wasser", "Mash Plan & Water")],
            ["wasser", tr("Wasseraufbereitung", "Water Chemistry")],
            ["gaerung", tr("Gärverlauf & Abfüllung", "Fermentation & Packaging")],
            ["review", `${tr("Review", "Review")} (${calc.review.score})`],
          ] as Array<[WorkspaceTab, string]>
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
              tab === k
                ? "bg-stone-900 text-white dark:bg-amber-600 shadow-xs"
                : "text-stone-600 dark:text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-800"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === "brautag" && <BrewDayLiveTab draft={draft} onChange={handlePatch} />}
      {tab === "rezept" && <RecipeEditorTab draft={draft} onChange={handlePatch} />}
      {tab === "details" && <DetailsAndCostsTab draft={draft} onChange={handlePatch} isBrew />}
      {tab === "maischplan" && <MashPlanTab draft={draft} onChange={handlePatch} />}
      {tab === "wasser" && <WaterTab draft={draft} onChange={handlePatch} />}
      {tab === "gaerung" && <FermentationTab draft={draft} onChange={handlePatch} />}
      {tab === "review" && <ReviewPanel review={calc.review} />}
    </div>
  );
}

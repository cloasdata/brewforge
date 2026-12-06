import { useState } from "react";
import { GripVertical, Plus, Sparkles, Thermometer, Trash2 } from "lucide-react";
import { useEquipment, useHops, useMalts, useMiscIngredients, useYeasts } from "../../api/hooks";
import type {
  BrewableEntity,
  EfficiencyMode,
  HopItem,
  HopStage,
  IbuFormula,
  IbuMode,
  LauterMethod,
  MaltItem,
  MiscItem,
  MiscStage,
  OgMode,
  PrimingAgent,
  YeastItem,
} from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import {
  BeerColorBadge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  ProfileFieldBadge,
  Select,
} from "../ui/primitives";
import {
  DND_MIME,
  IngredientPalette,
  type DraggedIngredientPayload,
} from "./IngredientPalette";

interface Props<T extends BrewableEntity> {
  draft: T;
  onChange: (patch: Partial<T>) => void;
  readOnly?: boolean;
}

function reorder<X>(list: X[], from: number, to: number): X[] {
  const copy = [...list];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

export function RecipeEditorTab<T extends BrewableEntity>({
  draft,
  onChange,
  readOnly = false,
}: Props<T>) {
  const { dict, tr } = useI18n();
  const { data: equipmentList = [] } = useEquipment();
  const { data: invMalts = [] } = useMalts();
  const { data: invHops = [] } = useHops();
  const { data: invYeasts = [] } = useYeasts();
  const { data: invMiscs = [] } = useMiscIngredients();

  const [dragZone, setDragZone] = useState<string | null>(null);
  const [dragRow, setDragRow] = useState<{ kind: "malt" | "hop"; index: number } | null>(null);

  const calc = draft.calculations;
  const maltShareSum = draft.malts.reduce((a, m) => a + (Number(m.share_pct) || 0), 0);

  // Seamless switch of original gravity mode: adopts the exact currently calculated values
  const handleSwitchOgMode = (nextMode: OgMode) => {
    if (readOnly || nextMode === draft.og_mode) return;
    if (nextMode === "free_grain") {
      const syncedMalts = draft.malts.map((m, idx) => ({
        ...m,
        amount_kg: calc.malts[idx] ? Number(calc.malts[idx].amount_kg.toFixed(2)) : m.amount_kg,
      }));
      onChange({ og_mode: "free_grain", malts: syncedMalts } as Partial<T>);
    } else {
      const syncedMalts = draft.malts.map((m, idx) => ({
        ...m,
        share_pct: calc.malts[idx] ? Number(calc.malts[idx].share_pct.toFixed(1)) : m.share_pct,
      }));
      onChange({
        og_mode: "target_og",
        target_og_plato: Number(calc.og_plato.toFixed(1)),
        malts: syncedMalts,
      } as Partial<T>);
    }
  };

  // Seamless switch of bitterness mode: adopts the exact currently calculated grams / IBU shares
  const handleSwitchIbuMode = (nextMode: IbuMode) => {
    if (readOnly || nextMode === draft.ibu_mode) return;
    if (nextMode === "grams") {
      const syncedHops = draft.hops.map((h, idx) => ({
        ...h,
        amount_g: calc.hops[idx] ? Number(calc.hops[idx].amount_g.toFixed(1)) : h.amount_g,
        dosage_g_per_l: calc.hops[idx]
          ? Number(calc.hops[idx].dosage_g_per_l.toFixed(2))
          : h.dosage_g_per_l,
      }));
      onChange({ ibu_mode: "grams", hops: syncedHops } as Partial<T>);
    } else {
      const syncedHops = draft.hops.map((h, idx) => ({
        ...h,
        ibu_share_pct: calc.hops[idx]
          ? Number(calc.hops[idx].ibu_share_actual_pct.toFixed(1))
          : h.ibu_share_pct,
      }));
      onChange({
        ibu_mode: "target_ibu",
        target_ibu: Math.round(calc.total_ibu),
        hops: syncedHops,
      } as Partial<T>);
    }
  };

  const handleAddFromPalette = (payload: DraggedIngredientPayload) => {
    if (readOnly) return;
    if (payload.kind === "malt") {
      const m = payload.item;
      const remaining = Math.max(0, Math.round((100 - maltShareSum) * 10) / 10);
      const next: MaltItem = {
        malt_id: m.id,
        name: m.name,
        category: m.category,
        share_pct: remaining || 10,
        amount_kg: 0.5,
        color_ebc: m.color_ebc,
        color_ebc_min: m.color_ebc_min,
        color_ebc_max: m.color_ebc_max,
        extract_potential_pct: m.extract_potential_pct,
        max_share_pct: m.max_share_pct,
        price_per_kg: m.price_per_kg,
      };
      onChange({ malts: [...draft.malts, next] } as Partial<T>);
    } else if (payload.kind === "hop") {
      const h = payload.item;
      const isAroma = h.hop_type.toLowerCase() === "aroma";
      const next: HopItem = {
        hop_id: h.id,
        name: h.name,
        alpha_acid_pct: h.alpha_acid_pct,
        alpha_acid_min: h.alpha_acid_min,
        alpha_acid_max: h.alpha_acid_max,
        hop_form: h.hop_form,
        amount_g: 20,
        ibu_share_pct: draft.hops.length === 0 ? 100 : 25,
        dosage_g_per_l: isAroma ? 2.0 : 1.0,
        use_ratio_dosage: false,
        boil_time_min: isAroma ? 10 : draft.boil_time_min,
        whirlpool_temp_c: 80,
        addition_stage: "kochen",
        dry_hop_days: null,
        aroma_notes: h.aroma_notes,
        price_per_100g: h.price_per_100g,
      };
      onChange({ hops: [...draft.hops, next] } as Partial<T>);
    } else if (payload.kind === "yeast") {
      const y = payload.item;
      const next: YeastItem = {
        yeast_id: y.id,
        name: y.name,
        yeast_type: y.yeast_type,
        yeast_form: y.yeast_form,
        attenuation_pct: y.attenuation_pct,
        attenuation_min_pct: y.attenuation_min_pct,
        attenuation_max_pct: y.attenuation_max_pct,
        units: 1,
        units_per_20l: y.yeast_type.toLowerCase().includes("unterg") ? 2.0 : 1.0,
        use_ratio_dosage: true,
        price_per_unit: y.price_per_unit,
        aroma_profile: y.aroma_profile || "",
        notes: y.notes || "",
      };
      onChange({ yeasts: [...draft.yeasts, next] } as Partial<T>);
    } else {
      const mi = payload.item;
      const next: MiscItem = {
        misc_id: mi.id,
        name: mi.name,
        category: mi.category,
        unit: mi.unit,
        amount: 5,
        amount_per_l: 0.25,
        use_ratio_dosage: true,
        addition_stage: "kochen",
        addition_time_min: 10,
        extract_potential_pct: mi.extract_potential_pct,
        color_ebc: mi.color_ebc,
        price_per_unit: mi.price_per_unit,
        notes: "",
      };
      onChange({ miscs: [...draft.miscs, next] } as Partial<T>);
    }
  };

  const handleDropOnZone = (e: React.DragEvent, expectedKind: DraggedIngredientPayload["kind"]) => {
    e.preventDefault();
    setDragZone(null);
    if (readOnly) return;
    const raw = e.dataTransfer.getData(DND_MIME);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as DraggedIngredientPayload;
      if (parsed.kind === expectedKind) {
        handleAddFromPalette(parsed);
      }
    } catch {
      // ignore invalid drag data
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Editor Column */}
      <div className={`xl:col-span-9 space-y-6 ${readOnly ? "opacity-85" : ""}`}>
        {/* Target Values & Modes */}
        <Card>
          <CardHeader
            title={tr("Brauparameter & Berechnungsmodi", "Brewing Parameters & Calculation Modes")}
            subtitle={
              readOnly
                ? tr(
                    "Rezept ist gesperrt – zum Bearbeiten oben entsperren",
                    "Recipe is locked – unlock above to edit"
                  )
                : tr(
                    "Moduswechsel übernimmt automatisch die aktuellen Mengen & Kennwerte",
                    "Switching modes automatically adopts current amounts & values"
                  )
            }
          />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Original Gravity Mode */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    {tr("Stammwürze-Modus", "Original Gravity Mode")}
                  </span>
                  <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-0.5 text-xs">
                    {(["target_og", "free_grain"] as OgMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={readOnly}
                        onClick={() => handleSwitchOgMode(mode)}
                        className={`rounded-md px-2.5 py-1 font-medium cursor-pointer disabled:cursor-not-allowed transition-colors ${
                          draft.og_mode === mode
                            ? "bg-amber-600 text-white"
                            : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                        }`}
                      >
                        {mode === "target_og"
                          ? tr("Ziel-°P (%)", "Target °P (%)")
                          : tr("Frei (kg)", "Free (kg)")}
                      </button>
                    ))}
                  </div>
                </div>
                {draft.og_mode === "target_og" ? (
                  <Field label={tr("Ziel-Stammwürze (°P)", "Target OG (°P)")}>
                    <Input
                      type="number"
                      step="0.1"
                      disabled={readOnly}
                      value={draft.target_og_plato}
                      onChange={(e) =>
                        onChange({ target_og_plato: Number(e.target.value) } as Partial<T>)
                      }
                    />
                  </Field>
                ) : (
                  <div className="text-xs text-stone-600 pt-1">
                    {tr("Schüttung wird frei in", "Grain bill is set directly in")} <strong>kg</strong>{" "}
                    {tr("vorgegeben → berechnete Stammwürze:", "→ calculated OG:")}{" "}
                    <strong className="text-amber-800 text-sm tabular-nums">
                      {formatNum(calc.og_plato, 2)} °P
                    </strong>
                  </div>
                )}
              </div>

              {/* Bitterness Mode */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    {tr("Bittere-Modus", "Bitterness Mode")}
                  </span>
                  <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-0.5 text-xs">
                    {(["target_ibu", "grams"] as IbuMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={readOnly}
                        onClick={() => handleSwitchIbuMode(mode)}
                        className={`rounded-md px-2.5 py-1 font-medium cursor-pointer disabled:cursor-not-allowed transition-colors ${
                          draft.ibu_mode === mode
                            ? "bg-emerald-600 text-white"
                            : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                        }`}
                      >
                        {mode === "target_ibu"
                          ? tr("Zielbittere (IBU)", "Target IBU")
                          : tr("Frei (g / g/L)", "Free (g / g/L)")}
                      </button>
                    ))}
                  </div>
                </div>
                {draft.ibu_mode === "target_ibu" ? (
                  <Field label={tr("Zielbittere (IBU)", "Target Bitterness (IBU)")}>
                    <Input
                      type="number"
                      step="1"
                      disabled={readOnly}
                      value={draft.target_ibu}
                      onChange={(e) =>
                        onChange({ target_ibu: Number(e.target.value) } as Partial<T>)
                      }
                    />
                  </Field>
                ) : (
                  <div className="text-xs text-stone-600 pt-1">
                    {tr("Hopfen wird frei in", "Hops are dosed directly in")} <strong>g</strong>{" "}
                    {tr("oder", "or")} <strong>g/L</strong>{" "}
                    {tr("dosiert → berechnete Bittere:", "→ calculated bitterness:")}{" "}
                    <strong className="text-emerald-800 text-sm tabular-nums">
                      {formatNum(calc.total_ibu, 1)} IBU
                    </strong>
                    {calc.total_ibu_max - calc.total_ibu_min >= 1 && (
                      <span className="text-stone-400 ml-1">
                        ({formatNum(calc.total_ibu_min, 0)}–{formatNum(calc.total_ibu_max, 0)} IBU)
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <Field label={tr("Ausschlagmenge (L)", "Batch Volume (L)")}>
                <Input
                  type="number"
                  step="0.5"
                  disabled={readOnly}
                  value={draft.target_volume_l}
                  onChange={(e) =>
                    onChange({ target_volume_l: Number(e.target.value) } as Partial<T>)
                  }
                />
              </Field>
              <Field
                label={
                  draft.efficiency_mode === "dynamic"
                    ? tr("Basis-SHA Anlage (%)", "Base Equipment Eff. (%)")
                    : tr("Sudhausausbeute (%)", "Efficiency (%)")
                }
                hint={
                  draft.efficiency_mode === "dynamic" && calc.efficiency_model
                    ? `${tr("Effektiv", "Effective")}: ${formatNum(calc.efficiency_model.effective_efficiency_pct, 1)} %`
                    : undefined
                }
              >
                <Input
                  type="number"
                  step="0.5"
                  disabled={readOnly}
                  value={draft.mash_efficiency_pct}
                  onChange={(e) =>
                    onChange({ mash_efficiency_pct: Number(e.target.value) } as Partial<T>)
                  }
                />
              </Field>
              <Field label={tr("Kochzeit (min)", "Boil Time (min)")}>
                <Input
                  type="number"
                  step="5"
                  disabled={readOnly}
                  value={draft.boil_time_min}
                  onChange={(e) =>
                    onChange({ boil_time_min: Number(e.target.value) } as Partial<T>)
                  }
                />
              </Field>
              <Field
                label={tr("Nachisomer. (min)", "Steep/Isom. (min)")}
                hint={tr("Nach Kochende >80 °C", "Post-boil >80 °C")}
              >
                <Input
                  type="number"
                  step="1"
                  disabled={readOnly}
                  value={draft.whirlpool_isomerization_min}
                  onChange={(e) =>
                    onChange({ whirlpool_isomerization_min: Number(e.target.value) } as Partial<T>)
                  }
                />
              </Field>
              <Field label={tr("IBU-Formel", "IBU Formula")}>
                <Select
                  disabled={readOnly}
                  value={draft.ibu_formula}
                  onChange={(e) =>
                    onChange({ ibu_formula: e.target.value as IbuFormula } as Partial<T>)
                  }
                >
                  <option value="tinseth">Tinseth</option>
                  <option value="rager">Rager</option>
                </Select>
              </Field>
              <Field
                label={tr("Brauanlage", "Equipment")}
                hint={tr("Wechsel übernimmt Anlagenwerte", "Switch adopts gear params")}
              >
                <Select
                  disabled={readOnly}
                  value={draft.equipment_id ?? ""}
                  onChange={(e) => {
                    const nextId = e.target.value ? Number(e.target.value) : null;
                    const sel = equipmentList.find((eq) => eq.id === nextId);
                    if (sel) {
                      onChange({
                        equipment_id: sel.id,
                        mash_water_ratio_l_per_kg: sel.mash_water_ratio_l_per_kg,
                        mash_efficiency_pct: sel.mash_efficiency_pct,
                        lauter_method: sel.lauter_method ?? "fly_sparge",
                        evaporation_rate_l_per_h: sel.evaporation_rate_l_per_h,
                        trub_loss_l: sel.trub_loss_l,
                        underlet_water_l: sel.underlet_water_l,
                        grain_absorption_l_per_kg: sel.grain_absorption_l_per_kg,
                        cooling_shrinkage_pct: sel.cooling_shrinkage_pct,
                        whirlpool_isomerization_min: sel.whirlpool_isomerization_min,
                        heating_rate_c_per_min: sel.heating_rate_c_per_min,
                        energy_cost: sel.energy_cost_per_brew,
                      } as Partial<T>);
                    } else {
                      onChange({ equipment_id: null } as Partial<T>);
                    }
                  }}
                >
                  <option value="">{tr("Individuell", "Custom")}</option>
                  {equipmentList.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {/* Process-Based Dynamic Efficiency Model Panel */}
            {calc.efficiency_model && (() => {
              const em = calc.efficiency_model;
              const diffPct = em.predicted_efficiency_pct - em.base_efficiency_pct;
              const pctDelta = (factor: number) => {
                const p = (factor - 1) * 100;
                return `${p >= 0 ? "+" : ""}${formatNum(p, 1)} %`;
              };
              return (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/45 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-200">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      {tr(
                        "Verfahrensabhängige Sudhausausbeute (Nachguss & Dekoktion)",
                        "Process-Adjusted Brewhouse Efficiency (Sparge & Decoction)"
                      )}
                    </div>
                    <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-0.5 text-xs">
                      {(["manual", "dynamic"] as EfficiencyMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          disabled={readOnly}
                          onClick={() =>
                            onChange({ efficiency_mode: mode } as Partial<T>)
                          }
                          className={`rounded-md px-2.5 py-1 font-medium cursor-pointer disabled:cursor-not-allowed transition-colors ${
                            (draft.efficiency_mode ?? "manual") === mode
                              ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                              : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                          }`}
                        >
                          {mode === "manual"
                            ? tr("Manuell", "Manual")
                            : tr("Dynamisch", "Dynamic")}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                    <div className="md:col-span-4">
                      <Field label={tr("Läuterverfahren", "Lautering Method")}>
                        <Select
                          disabled={readOnly}
                          value={draft.lauter_method ?? "fly_sparge"}
                          onChange={(e) =>
                            onChange({
                              lauter_method: e.target.value as LauterMethod,
                            } as Partial<T>)
                          }
                        >
                          <option value="fly_sparge">
                            {tr("Überschwänzen (Fly Sparge)", "Continuous / Fly Sparge")}
                          </option>
                          <option value="batch_sparge_1">
                            {tr("Batch Sparge (1× Nachguss)", "Batch Sparge (1× rinse)")}
                          </option>
                          <option value="batch_sparge_2">
                            {tr("Batch Sparge (2× Nachguss)", "Batch Sparge (2× rinses)")}
                          </option>
                          <option value="no_sparge">
                            {tr("No-Sparge / BIAB", "No-Sparge / BIAB")}
                          </option>
                        </Select>
                      </Field>
                    </div>

                    <div className="md:col-span-8 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5">
                        <span className="text-stone-400">{tr("Basis", "Base")}:</span>{" "}
                        <strong>{formatNum(em.base_efficiency_pct, 1)} %</strong>
                      </span>
                      <span className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5">
                        <span className="text-stone-400">
                          {tr("Läutern", "Lauter")} (η {formatNum(em.lauter_efficiency_pct, 0)} % · NG:HG{" "}
                          {formatNum(em.sparge_to_mash_ratio, 2)}):
                        </span>{" "}
                        <strong
                          className={
                            em.lauter_factor >= 1.005
                              ? "text-emerald-700 dark:text-emerald-400"
                              : em.lauter_factor <= 0.995
                                ? "text-amber-700 dark:text-amber-400"
                                : ""
                          }
                        >
                          {pctDelta(em.lauter_factor)}
                        </strong>
                      </span>
                      {em.decoction_count > 0 && (
                        <span className="rounded-lg border border-orange-200 dark:border-orange-800/80 bg-orange-50/70 dark:bg-orange-950/30 px-2.5 py-1.5 text-orange-900 dark:text-orange-200">
                          {tr("Dekoktion", "Decoction")} ({em.decoction_count}×):{" "}
                          <strong>{pctDelta(em.decoction_factor)}</strong>
                        </span>
                      )}
                      {Math.abs(em.trub_factor - 1) >= 0.008 && (
                        <span className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5">
                          <span className="text-stone-400">{tr("Trub", "Trub")}:</span>{" "}
                          <strong>{pctDelta(em.trub_factor)}</strong>
                        </span>
                      )}
                      <span className="ml-auto rounded-lg bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300/80 dark:border-amber-800 px-3 py-1.5 font-bold text-amber-950 dark:text-amber-200">
                        {draft.efficiency_mode === "dynamic"
                          ? tr("Aktiv", "Active")
                          : tr("Prognose", "Predicted")}
                        : {formatNum(em.predicted_efficiency_pct, 1)} %
                        {Math.abs(diffPct) >= 0.2
                          ? ` (${diffPct > 0 ? "+" : ""}${formatNum(diffPct, 1)} %-Pkt.)`
                          : ""}
                      </span>
                    </div>
                  </div>

                  {!readOnly &&
                    (draft.efficiency_mode ?? "manual") === "manual" &&
                    Math.abs(diffPct) >= 1.0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400 pt-0.5">
                        <span>
                          {tr(
                            `Durch dein Nachguss-Verhältnis${em.decoction_count > 0 ? " & Dekoktion" : ""} weicht die erwartete SHA um ${diffPct > 0 ? "+" : ""}${formatNum(diffPct, 1)} %-Pkt. von der Basis-SHA ab.`,
                            `Based on your sparge ratio${em.decoction_count > 0 ? " & decoction" : ""}, expected efficiency differs by ${diffPct > 0 ? "+" : ""}${formatNum(diffPct, 1)} pts from base SHA.`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChange({ efficiency_mode: "dynamic" } as Partial<T>)
                          }
                          className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 cursor-pointer"
                        >
                          {tr("Dynamische SHA aktivieren", "Enable Dynamic SHA")}
                        </button>
                      </div>
                    )}
                </div>
              );
            })()}

            {/* Carbonation Target & Method directly in Recipe / Brew */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 p-3.5 items-end">
              <Field
                label={tr("Ziel-Karbonisierung (g/L CO₂)", "Target Carbonation (g/L CO₂)")}
                hint={tr("Wird mit Charakter auf dem Steckbrief angezeigt", "Shown with character on the Beer Profile")}
              >
                <Input
                  type="number"
                  step="0.1"
                  min={1}
                  max={10}
                  disabled={readOnly}
                  value={draft.target_co2_g_l}
                  onChange={(e) =>
                    onChange({ target_co2_g_l: Number(e.target.value) } as Partial<T>)
                  }
                />
              </Field>
              <Field label={tr("Art der Karbonisierung", "Carbonation Method")}>
                <Select
                  disabled={readOnly}
                  value={draft.priming_agent || "haushaltszucker"}
                  onChange={(e) =>
                    onChange({ priming_agent: e.target.value as PrimingAgent } as Partial<T>)
                  }
                >
                  {Object.entries(dict.primingAgent).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-stone-400">
                    {tr("Berechnete Karbonisierung", "Calculated Priming")}
                  </span>
                  <ProfileFieldBadge label={tr("Steckbrief", "Profile")} />
                </div>
                <div className="font-bold tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                  {draft.priming_agent === "traubenzucker"
                    ? `${formatNum(calc.carbonation.dextrose_total_g, 0)} g (${formatNum(calc.carbonation.dextrose_g_per_l, 1)} g/L)`
                    : draft.priming_agent === "speise"
                      ? `${formatNum(calc.carbonation.speise_total_l, 2)} L ${tr("Speise", "Speise")}`
                      : draft.priming_agent === "zwangskarbonisierung"
                        ? `${formatNum(calc.carbonation.keg_pressure_bar, 2)} bar (${tr("Keg", "Keg")})`
                        : `${formatNum(calc.carbonation.sugar_total_g, 0)} g (${formatNum(calc.carbonation.sugar_g_per_l, 1)} g/L)`}
                </div>
              </div>
            </div>

            {/* Fermentation & Maturation Schedule (with yeast & ABV guideline) */}
            {calc.fermentation_plan && (() => {
              const fp = calc.fermentation_plan;
              const catLabel =
                fp.yeast_category === "lager"
                  ? tr("Untergärig / Lager", "Lager")
                  : fp.yeast_category === "wheat"
                    ? tr("Weizen", "Wheat")
                    : fp.yeast_category === "kveik"
                      ? "Kveik"
                      : fp.yeast_category === "sour"
                        ? tr("Sauer / Brett", "Sour / Brett")
                        : tr("Obergärig / Ale", "Ale");
              return (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-200">
                      <Thermometer className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                      {tr("Gär- & Reifedauer sowie Temperaturen", "Fermentation & Maturation Schedule")}
                      <ProfileFieldBadge
                        label={tr("Kalender & Steckbrief", "Calendar & Profile")}
                        title={tr(
                          "Berechnet Abfüll- und Trinkreif-Termine im Braukalender und auf dem öffentlichen Steckbrief",
                          "Projects bottling & ready dates in the brew calendar and public Beer Profile"
                        )}
                      />
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            fermentation_days: fp.recommended_fermentation_days,
                            fermentation_temp_c: fp.recommended_fermentation_temp_c,
                            maturation_days: fp.recommended_maturation_days,
                            maturation_temp_c: fp.recommended_maturation_temp_c,
                          } as Partial<T>)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" />
                        {tr("Richtwerte übernehmen", "Apply guidelines")}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Field
                      label={tr("Hauptgärung (Tage)", "Fermentation (days)")}
                      hint={`${tr("Richtwert", "Guide")}: ${fp.recommended_fermentation_days} T`}
                    >
                      <Input
                        type="number"
                        min={1}
                        max={365}
                        disabled={readOnly}
                        placeholder={String(fp.recommended_fermentation_days)}
                        value={draft.fermentation_days ?? ""}
                        onChange={(e) =>
                          onChange({
                            fermentation_days: e.target.value ? Number(e.target.value) : null,
                          } as Partial<T>)
                        }
                      />
                    </Field>
                    <Field
                      label={tr("Gärtemperatur (°C)", "Fermentation Temp (°C)")}
                      hint={`${tr("Richtwert", "Guide")}: ${formatNum(fp.recommended_fermentation_temp_c, 1)} °C`}
                    >
                      <Input
                        type="number"
                        step="0.5"
                        min={-2}
                        max={45}
                        disabled={readOnly}
                        placeholder={String(fp.recommended_fermentation_temp_c)}
                        value={draft.fermentation_temp_c ?? ""}
                        onChange={(e) =>
                          onChange({
                            fermentation_temp_c: e.target.value ? Number(e.target.value) : null,
                          } as Partial<T>)
                        }
                      />
                    </Field>
                    <Field
                      label={tr("Reifung / Lagerung (Tage)", "Maturation (days)")}
                      hint={`${tr("Richtwert", "Guide")}: ${fp.recommended_maturation_days} T`}
                    >
                      <Input
                        type="number"
                        min={0}
                        max={730}
                        disabled={readOnly}
                        placeholder={String(fp.recommended_maturation_days)}
                        value={draft.maturation_days ?? ""}
                        onChange={(e) =>
                          onChange({
                            maturation_days: e.target.value ? Number(e.target.value) : null,
                          } as Partial<T>)
                        }
                      />
                    </Field>
                    <Field
                      label={tr("Reifetemperatur (°C)", "Maturation Temp (°C)")}
                      hint={`${tr("Richtwert", "Guide")}: ${formatNum(fp.recommended_maturation_temp_c, 1)} °C`}
                    >
                      <Input
                        type="number"
                        step="0.5"
                        min={-2}
                        max={35}
                        disabled={readOnly}
                        placeholder={String(fp.recommended_maturation_temp_c)}
                        value={draft.maturation_temp_c ?? ""}
                        onChange={(e) =>
                          onChange({
                            maturation_temp_c: e.target.value ? Number(e.target.value) : null,
                          } as Partial<T>)
                        }
                      />
                    </Field>
                  </div>

                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {tr(
                      `Richtschnur (${catLabel}, ~${formatNum(calc.expected_abv_pct, 1)} % vol.): ${fp.recommended_fermentation_days} Tage Hauptgärung bei ${formatNum(fp.recommended_fermentation_temp_c, 1)} °C + ${fp.recommended_maturation_days} Tage Reifung bei ${formatNum(fp.recommended_maturation_temp_c, 1)} °C. Leere Felder nutzen automatisch diese Richtwerte für den Braukalender.`,
                      `Guideline (${catLabel}, ~${formatNum(calc.expected_abv_pct, 1)}% ABV): ${fp.recommended_fermentation_days} days primary at ${formatNum(fp.recommended_fermentation_temp_c, 1)} °C + ${fp.recommended_maturation_days} days maturation at ${formatNum(fp.recommended_maturation_temp_c, 1)} °C. Blank fields automatically use these guidelines in the brew calendar.`
                    )}
                  </p>
                </div>
              );
            })()}
          </div>
        </Card>

        {/* Malt Grain Bill */}
        <div
          onDragOver={(e) => {
            if (readOnly) return;
            e.preventDefault();
            setDragZone("malt");
          }}
          onDragLeave={() => setDragZone(null)}
          onDrop={(e) => handleDropOnZone(e, "malt")}
          className={`rounded-xl transition-all ${
            dragZone === "malt" ? "ring-2 ring-amber-500 ring-offset-2" : ""
          }`}
        >
          <Card>
            <CardHeader
              title={`${tr("Malzschüttung", "Grain Bill")} (${formatNum(calc.total_grain_kg, 2)} kg)`}
              subtitle={
                draft.og_mode === "target_og"
                  ? `${tr("Anteil (%) · Summe", "Share (%) · Sum")}: ${formatNum(maltShareSum, 1)} % · ${tr(
                      "Bierfarbe",
                      "Beer Color"
                    )} ${formatNum(calc.color_ebc_min, 1)}–${formatNum(calc.color_ebc_max, 1)} EBC`
                  : `${tr("Freie kg · Bierfarbe", "Free kg · Beer Color")} ${formatNum(
                      calc.color_ebc_min,
                      1
                    )}–${formatNum(calc.color_ebc_max, 1)} EBC`
              }
              action={
                !readOnly && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const first = invMalts[0];
                      if (first) handleAddFromPalette({ kind: "malt", item: first });
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> {tr("Malz", "Malt")}
                  </Button>
                )
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                    <th className="w-8 px-2 py-2.5" />
                    <th className="px-3 py-2.5">{tr("Malz", "Malt")}</th>
                    <th className="px-3 py-2.5 w-28">
                      {draft.og_mode === "target_og"
                        ? tr("Anteil (%)", "Share (%)")
                        : tr("Menge (kg)", "Amount (kg)")}
                    </th>
                    <th className="px-3 py-2.5 w-36">{tr("Farbe (EBC)", "Color (EBC)")}</th>
                    <th className="px-3 py-2.5 w-36">{tr("Zugabe (Maische)", "Mash Step")}</th>
                    <th className="px-3 py-2.5 text-right w-28">
                      {draft.og_mode === "target_og"
                        ? tr("Menge (kg)", "Amount (kg)")
                        : tr("Anteil (%)", "Share (%)")}
                    </th>
                    <th className="px-3 py-2.5 text-right w-20">{tr("Kosten", "Cost")}</th>
                    <th className="px-2 py-2.5 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {draft.malts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-7 text-center text-stone-400">
                        {tr(
                          "Ziehe Malze aus der Palette rechts hierher oder klicke auf „+ Malz“.",
                          'Drag malts from the palette on the right or click "+ Malt".'
                        )}
                      </td>
                    </tr>
                  ) : (
                    draft.malts.map((m, idx) => {
                      const calcItem = calc.malts[idx];
                      return (
                        <tr
                          key={idx}
                          draggable={!readOnly}
                          onDragStart={() => setDragRow({ kind: "malt", index: idx })}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            if (!readOnly && dragRow?.kind === "malt" && dragRow.index !== idx) {
                              e.stopPropagation();
                              onChange({
                                malts: reorder(draft.malts, dragRow.index, idx),
                              } as Partial<T>);
                              setDragRow(null);
                            }
                          }}
                          className="hover:bg-stone-50/50 dark:hover:bg-stone-800/40"
                        >
                          <td className="px-2 py-2 text-stone-300 cursor-grab">
                            <GripVertical className="h-4 w-4" />
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <Select
                                disabled={readOnly}
                                className="w-44"
                                value={m.malt_id ?? ""}
                                onChange={(e) => {
                                  const sel = invMalts.find(
                                    (im) => im.id === Number(e.target.value)
                                  );
                                  const upd = [...draft.malts];
                                  if (sel) {
                                    upd[idx] = {
                                      ...m,
                                      malt_id: sel.id,
                                      name: sel.name,
                                      category: sel.category,
                                      color_ebc: sel.color_ebc,
                                      color_ebc_min: sel.color_ebc_min,
                                      color_ebc_max: sel.color_ebc_max,
                                      extract_potential_pct: sel.extract_potential_pct,
                                      max_share_pct: sel.max_share_pct,
                                      price_per_kg: sel.price_per_kg,
                                    };
                                  } else {
                                    upd[idx] = { ...m, malt_id: null };
                                  }
                                  onChange({ malts: upd } as Partial<T>);
                                }}
                              >
                                <option value="">{tr("Frei", "Custom")}</option>
                                {invMalts.map((im) => (
                                  <option key={im.id} value={im.id}>
                                    {im.name} ({im.color_ebc} EBC)
                                  </option>
                                ))}
                              </Select>
                              <Input
                                disabled={readOnly}
                                value={m.name}
                                onChange={(e) => {
                                  const upd = [...draft.malts];
                                  upd[idx] = { ...m, name: e.target.value };
                                  onChange({ malts: upd } as Partial<T>);
                                }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {draft.og_mode === "target_og" ? (
                              <Input
                                type="number"
                                step="1"
                                disabled={readOnly}
                                value={m.share_pct}
                                onChange={(e) => {
                                  const upd = [...draft.malts];
                                  upd[idx] = { ...m, share_pct: Number(e.target.value) };
                                  onChange({ malts: upd } as Partial<T>);
                                }}
                              />
                            ) : (
                              <Input
                                type="number"
                                step="0.1"
                                disabled={readOnly}
                                value={m.amount_kg}
                                onChange={(e) => {
                                  const upd = [...draft.malts];
                                  upd[idx] = { ...m, amount_kg: Number(e.target.value) };
                                  onChange({ malts: upd } as Partial<T>);
                                }}
                              />
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="number"
                                step="0.5"
                                disabled={readOnly}
                                value={m.color_ebc}
                                onChange={(e) => {
                                  const upd = [...draft.malts];
                                  upd[idx] = { ...m, color_ebc: Number(e.target.value) };
                                  onChange({ malts: upd } as Partial<T>);
                                }}
                              />
                              <BeerColorBadge
                                ebc={m.color_ebc}
                                ebcMin={m.color_ebc_min}
                                ebcMax={m.color_ebc_max}
                                size="sm"
                              />
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <Select
                              disabled={readOnly}
                              className="text-xs"
                              value={m.mash_step_index ?? ""}
                              onChange={(e) => {
                                const upd = [...draft.malts];
                                upd[idx] = {
                                  ...m,
                                  mash_step_index:
                                    e.target.value === "" ? null : Number(e.target.value),
                                };
                                onChange({ malts: upd } as Partial<T>);
                              }}
                            >
                              <option value="">
                                {draft.mash_steps[0]
                                  ? `1. ${draft.mash_steps[0].name}`
                                  : tr("Einmaischen", "Mash-In")}
                              </option>
                              {draft.mash_steps.map((step, sIdx) =>
                                sIdx === 0 ? null : (
                                  <option key={sIdx} value={sIdx}>
                                    {sIdx + 1}. {step.name} ({step.temp_c} °C)
                                  </option>
                                )
                              )}
                            </Select>
                          </td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">
                            {draft.og_mode === "target_og"
                              ? calcItem
                                ? `${formatNum(calcItem.amount_kg, 2)} kg`
                                : "–"
                              : calcItem
                                ? `${formatNum(calcItem.share_pct, 1)} %`
                                : "–"}
                          </td>
                          <td className="px-3 py-2 text-right text-stone-600 tabular-nums">
                            {calcItem ? `${formatNum(calcItem.cost_eur, 2)} €` : "–"}
                          </td>
                          <td className="px-2 py-2 text-right">
                            {!readOnly && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  onChange({
                                    malts: draft.malts.filter((_, i) => i !== idx),
                                  } as Partial<T>)
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Hop Additions (incl. whirlpool steep time & temperature) */}
        <div
          onDragOver={(e) => {
            if (readOnly) return;
            e.preventDefault();
            setDragZone("hop");
          }}
          onDragLeave={() => setDragZone(null)}
          onDrop={(e) => handleDropOnZone(e, "hop")}
          className={`rounded-xl transition-all ${
            dragZone === "hop" ? "ring-2 ring-emerald-500 ring-offset-2" : ""
          }`}
        >
          <Card>
            <CardHeader
              title={`${tr("Hopfengaben", "Hop Additions")} (${formatNum(calc.total_ibu, 1)} IBU · ${formatNum(
                calc.total_hop_g,
                0
              )} g · ${formatNum(calc.total_hop_g_per_l, 1)} g/L)`}
              subtitle={tr(
                "Whirlpool berücksichtigt individuelle Standzeit (min) & Temperatur (°C) inkl. Nachisomerisierung",
                "Whirlpool accounts for individual steep time (min) & temperature (°C) incl. post-boil isomerization"
              )}
              action={
                !readOnly && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const first = invHops[0];
                      if (first) handleAddFromPalette({ kind: "hop", item: first });
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> {tr("Hopfen", "Hop")}
                  </Button>
                )
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                    <th className="w-8 px-2 py-2.5" />
                    <th className="px-2 py-2.5">{tr("Hopfen", "Hop")}</th>
                    <th className="px-2 py-2.5 w-32">{tr("Zeitpunkt", "Stage")}</th>
                    <th className="px-2 py-2.5 w-20">α %</th>
                    <th className="px-2 py-2.5 w-32">{tr("Zeit / WP-Temp", "Time / WP Temp")}</th>
                    <th className="px-2 py-2.5 w-40">{tr("Dosierung", "Dosage")}</th>
                    <th className="px-2 py-2.5 text-right w-20">{tr("Menge", "Amount")}</th>
                    <th className="px-2 py-2.5 text-right w-14">IBU</th>
                    <th className="px-2 py-2.5 w-9" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {draft.hops.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-7 text-center text-stone-400">
                        {tr(
                          "Ziehe Hopfen aus der Palette hierher oder klicke auf „+ Hopfen“.",
                          'Drag hops from the palette or click "+ Hop".'
                        )}
                      </td>
                    </tr>
                  ) : (
                    draft.hops.map((h, idx) => {
                      const calcHop = calc.hops[idx];
                      const isDry = h.addition_stage === "stopfen";
                      const isWp = h.addition_stage === "whirlpool";
                      const useTargetShare =
                        draft.ibu_mode === "target_ibu" && !isDry && !h.use_ratio_dosage;

                      return (
                        <tr
                          key={idx}
                          draggable={!readOnly}
                          onDragStart={() => setDragRow({ kind: "hop", index: idx })}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            if (!readOnly && dragRow?.kind === "hop" && dragRow.index !== idx) {
                              e.stopPropagation();
                              onChange({
                                hops: reorder(draft.hops, dragRow.index, idx),
                              } as Partial<T>);
                              setDragRow(null);
                            }
                          }}
                          className="hover:bg-stone-50/50 dark:hover:bg-stone-800/40"
                        >
                          <td className="px-2 py-2 text-stone-300 cursor-grab">
                            <GripVertical className="h-4 w-4" />
                          </td>
                          <td className="px-2 py-2">
                            <Select
                              disabled={readOnly}
                              value={h.hop_id ?? ""}
                              onChange={(e) => {
                                const sel = invHops.find((ih) => ih.id === Number(e.target.value));
                                const upd = [...draft.hops];
                                if (sel) {
                                  upd[idx] = {
                                    ...h,
                                    hop_id: sel.id,
                                    name: sel.name,
                                    alpha_acid_pct: sel.alpha_acid_pct,
                                    alpha_acid_min: sel.alpha_acid_min,
                                    alpha_acid_max: sel.alpha_acid_max,
                                    hop_form: sel.hop_form,
                                    aroma_notes: sel.aroma_notes,
                                    price_per_100g: sel.price_per_100g,
                                  };
                                }
                                onChange({ hops: upd } as Partial<T>);
                              }}
                            >
                              <option value="">{h.name}</option>
                              {invHops.map((ih) => (
                                <option key={ih.id} value={ih.id}>
                                  {ih.name} ({ih.alpha_acid_pct}%)
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="px-2 py-2">
                            <Select
                              disabled={readOnly}
                              value={h.addition_stage}
                              onChange={(e) => {
                                const stage = e.target.value as HopStage;
                                const upd = [...draft.hops];
                                upd[idx] = {
                                  ...h,
                                  addition_stage: stage,
                                  use_ratio_dosage:
                                    stage === "stopfen" ? true : h.use_ratio_dosage,
                                  boil_time_min:
                                    stage === "stopfen"
                                      ? 0
                                      : stage === "whirlpool"
                                        ? h.boil_time_min || 15
                                        : h.boil_time_min || draft.boil_time_min,
                                  whirlpool_temp_c:
                                    stage === "whirlpool" ? h.whirlpool_temp_c ?? 80 : h.whirlpool_temp_c,
                                };
                                onChange({ hops: upd } as Partial<T>);
                              }}
                            >
                              {Object.entries(dict.hopStage).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="px-2 py-2">
                            <Input
                              type="number"
                              step="0.1"
                              disabled={readOnly}
                              value={h.alpha_acid_pct}
                              onChange={(e) => {
                                const upd = [...draft.hops];
                                upd[idx] = { ...h, alpha_acid_pct: Number(e.target.value) };
                                onChange({ hops: upd } as Partial<T>);
                              }}
                            />
                          </td>
                          <td className="px-2 py-2">
                            {isDry ? (
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  disabled={readOnly}
                                  value={h.dry_hop_days ?? 4}
                                  title={tr("Stopfdauer (Tage)", "Dry hop duration (days)")}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, dry_hop_days: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                                <span className="text-[11px] text-stone-400">d</span>
                              </div>
                            ) : isWp ? (
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  disabled={readOnly}
                                  value={h.boil_time_min}
                                  title={tr("Whirlpool-Standzeit (min)", "Whirlpool steep time (min)")}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, boil_time_min: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                                <span className="text-[10px] text-stone-400">m</span>
                                <Input
                                  type="number"
                                  disabled={readOnly}
                                  value={h.whirlpool_temp_c ?? 80}
                                  title={tr("Whirlpool-Temperatur (°C)", "Whirlpool temperature (°C)")}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, whirlpool_temp_c: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                                <span className="text-[10px] text-stone-400">°C</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  disabled={readOnly}
                                  value={h.boil_time_min}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, boil_time_min: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                                <span className="text-[11px] text-stone-400">min</span>
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2">
                            <div className="flex items-center gap-1">
                              {useTargetShare ? (
                                <Input
                                  type="number"
                                  step="5"
                                  disabled={readOnly}
                                  value={h.ibu_share_pct}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, ibu_share_pct: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                              ) : h.use_ratio_dosage ? (
                                <Input
                                  type="number"
                                  step="0.1"
                                  disabled={readOnly}
                                  value={h.dosage_g_per_l}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, dosage_g_per_l: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                              ) : (
                                <Input
                                  type="number"
                                  step="1"
                                  disabled={readOnly}
                                  value={h.amount_g}
                                  onChange={(e) => {
                                    const upd = [...draft.hops];
                                    upd[idx] = { ...h, amount_g: Number(e.target.value) };
                                    onChange({ hops: upd } as Partial<T>);
                                  }}
                                />
                              )}
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => {
                                  const upd = [...draft.hops];
                                  upd[idx] = { ...h, use_ratio_dosage: !h.use_ratio_dosage };
                                  onChange({ hops: upd } as Partial<T>);
                                }}
                                className="rounded border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-1.5 py-1 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 whitespace-nowrap cursor-pointer"
                              >
                                {useTargetShare ? "% IBU" : h.use_ratio_dosage ? "g/L" : "g"}
                              </button>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right font-semibold tabular-nums">
                            {calcHop ? `${formatNum(calcHop.amount_g, 0)} g` : "–"}
                            {calcHop && (
                              <div className="text-[10px] font-normal text-stone-400">
                                {formatNum(calcHop.dosage_g_per_l, 1)} g/L
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2 text-right font-semibold text-emerald-700 tabular-nums">
                            {calcHop ? formatNum(calcHop.ibu_contribution, 1) : "–"}
                          </td>
                          <td className="px-2 py-2 text-right">
                            {!readOnly && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  onChange({
                                    hops: draft.hops.filter((_, i) => i !== idx),
                                  } as Partial<T>)
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Yeast & Miscellaneous Ingredients */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div
            onDragOver={(e) => {
              if (readOnly) return;
              e.preventDefault();
              setDragZone("yeast");
            }}
            onDragLeave={() => setDragZone(null)}
            onDrop={(e) => handleDropOnZone(e, "yeast")}
            className={`rounded-xl transition-all ${
              dragZone === "yeast" ? "ring-2 ring-sky-500 ring-offset-2" : ""
            }`}
          >
            <Card>
              <CardHeader
                title={tr("Hefe", "Yeast")}
                subtitle={`${tr("EVG", "Att.")} ${formatNum(calc.expected_attenuation_pct, 0)} % · ABV ${formatNum(
                  calc.expected_abv_min_pct,
                  1
                )}–${formatNum(calc.expected_abv_max_pct, 1)} %`}
                action={
                  !readOnly && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const first = invYeasts[0];
                        if (first) handleAddFromPalette({ kind: "yeast", item: first });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> {tr("Hefe", "Yeast")}
                    </Button>
                  )
                }
              />
              <div className="p-4 space-y-2.5">
                {draft.yeasts.length === 0 ? (
                  <p className="text-center text-xs text-stone-400 py-4">
                    {tr("Hefe aus der Palette hierher ziehen…", "Drag yeast from the palette here…")}
                  </p>
                ) : (
                  draft.yeasts.map((y, idx) => {
                    const cy = calc.yeasts[idx];
                    return (
                      <div
                        key={idx}
                        className="rounded-lg border border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <Select
                            disabled={readOnly}
                            className="flex-1"
                            value={y.yeast_id ?? ""}
                            onChange={(e) => {
                              const sel = invYeasts.find(
                                (iy) => iy.id === Number(e.target.value)
                              );
                              const upd = [...draft.yeasts];
                              if (sel) {
                                upd[idx] = {
                                  ...y,
                                  yeast_id: sel.id,
                                  name: sel.name,
                                  yeast_type: sel.yeast_type,
                                  yeast_form: sel.yeast_form,
                                  attenuation_pct: sel.attenuation_pct,
                                  attenuation_min_pct: sel.attenuation_min_pct,
                                  attenuation_max_pct: sel.attenuation_max_pct,
                                  price_per_unit: sel.price_per_unit,
                                  aroma_profile: sel.aroma_profile || "",
                                  notes: sel.notes || y.notes,
                                };
                              }
                              onChange({ yeasts: upd } as Partial<T>);
                            }}
                          >
                            <option value="">{y.name}</option>
                            {invYeasts.map((iy) => (
                              <option key={iy.id} value={iy.id}>
                                {iy.name} ({iy.attenuation_pct} % {tr("EVG", "Att.")})
                              </option>
                            ))}
                          </Select>
                          {!readOnly && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                onChange({
                                  yeasts: draft.yeasts.filter((_, i) => i !== idx),
                                } as Partial<T>)
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              step="0.5"
                              disabled={readOnly}
                              className="w-20"
                              value={y.use_ratio_dosage ? y.units_per_20l : y.units}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                const upd = [...draft.yeasts];
                                upd[idx] = y.use_ratio_dosage
                                  ? { ...y, units_per_20l: val }
                                  : { ...y, units: val };
                                onChange({ yeasts: upd } as Partial<T>);
                              }}
                            />
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => {
                                const upd = [...draft.yeasts];
                                upd[idx] = { ...y, use_ratio_dosage: !y.use_ratio_dosage };
                                onChange({ yeasts: upd } as Partial<T>);
                              }}
                              className="rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {y.use_ratio_dosage
                                ? tr("Pkg / 20 L", "pkg / 20 L")
                                : tr("Pkg fix", "pkg fixed")}
                            </button>
                          </div>
                          <span className="font-semibold text-stone-700 dark:text-stone-200 tabular-nums">
                            {tr("Effektiv", "Effective")}: {cy ? formatNum(cy.effective_units, 1) : y.units}{" "}
                            {tr("Pkg", "pkg")}
                          </span>
                        </div>
                        <Input
                          disabled={readOnly}
                          value={y.aroma_profile ?? ""}
                          placeholder={tr(
                            "Hefe-Details / Aromaprofil (z. B. [[Hefe: Feine Banane & Nelke]], Dosierung, Toleranz…)",
                            "Yeast details / flavor profile (e.g. [[Yeast: Subtle banana & clove]], pitching rate…)"
                          )}
                          onChange={(e) => {
                            const upd = [...draft.yeasts];
                            upd[idx] = { ...y, aroma_profile: e.target.value };
                            onChange({ yeasts: upd } as Partial<T>);
                          }}
                          className="text-xs"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>

          <div
            onDragOver={(e) => {
              if (readOnly) return;
              e.preventDefault();
              setDragZone("misc");
            }}
            onDragLeave={() => setDragZone(null)}
            onDrop={(e) => handleDropOnZone(e, "misc")}
            className={`rounded-xl transition-all ${
              dragZone === "misc" ? "ring-2 ring-amber-500 ring-offset-2" : ""
            }`}
          >
            <Card>
              <CardHeader
                title={tr("Weitere Zutaten", "Other Ingredients")}
                subtitle={tr(
                  "Zucker, Gewürze, Klärmittel – absolut oder pro Liter",
                  "Sugars, spices, finings – fixed or per liter"
                )}
                action={
                  !readOnly && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const first = invMiscs[0];
                        if (first) handleAddFromPalette({ kind: "misc", item: first });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> {tr("Zutat", "Adjunct")}
                    </Button>
                  )
                }
              />
              <div className="p-4 space-y-2.5">
                {draft.miscs.length === 0 ? (
                  <p className="text-center text-xs text-stone-400 py-4">
                    {tr(
                      "Weitere Zutaten aus der Palette hierher ziehen…",
                      "Drag other ingredients from the palette here…"
                    )}
                  </p>
                ) : (
                  draft.miscs.map((mi, idx) => {
                    const cm = calc.miscs[idx];
                    return (
                      <div
                        key={idx}
                        className="rounded-lg border border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            disabled={readOnly}
                            className="flex-1"
                            value={mi.name}
                            onChange={(e) => {
                              const upd = [...draft.miscs];
                              upd[idx] = { ...mi, name: e.target.value };
                              onChange({ miscs: upd } as Partial<T>);
                            }}
                          />
                          <Select
                            disabled={readOnly}
                            className="w-28"
                            value={mi.addition_stage}
                            onChange={(e) => {
                              const upd = [...draft.miscs];
                              upd[idx] = {
                                ...mi,
                                addition_stage: e.target.value as MiscStage,
                              };
                              onChange({ miscs: upd } as Partial<T>);
                            }}
                          >
                            {Object.entries(dict.miscStage).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </Select>
                          {!readOnly && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                onChange({
                                  miscs: draft.miscs.filter((_, i) => i !== idx),
                                } as Partial<T>)
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              step="0.05"
                              disabled={readOnly}
                              className="w-20"
                              value={mi.use_ratio_dosage ? mi.amount_per_l : mi.amount}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                const upd = [...draft.miscs];
                                upd[idx] = mi.use_ratio_dosage
                                  ? { ...mi, amount_per_l: val }
                                  : { ...mi, amount: val };
                                onChange({ miscs: upd } as Partial<T>);
                              }}
                            />
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => {
                                const upd = [...draft.miscs];
                                upd[idx] = { ...mi, use_ratio_dosage: !mi.use_ratio_dosage };
                                onChange({ miscs: upd } as Partial<T>);
                              }}
                              className="rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {mi.use_ratio_dosage
                                ? `${mi.unit} / L`
                                : `${mi.unit} ${tr("fix", "fixed")}`}
                            </button>
                          </div>
                          <span className="font-semibold text-stone-700 dark:text-stone-200 tabular-nums">
                            {tr("Gesamt", "Total")}: {cm ? formatNum(cm.effective_amount, 1) : mi.amount}{" "}
                            {mi.unit}
                          </span>
                        </div>
                        <Input
                          disabled={readOnly}
                          value={mi.notes ?? ""}
                          placeholder={tr(
                            "Notiz (optional · mit [[Besonderheit: …]] für den Steckbrief)",
                            "Note (optional · wrap in [[Highlight: …]] for Beer Profile)"
                          )}
                          onChange={(e) => {
                            const upd = [...draft.miscs];
                            upd[idx] = { ...mi, notes: e.target.value };
                            onChange({ miscs: upd } as Partial<T>);
                          }}
                          className="text-xs"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Right Sticky DnD Ingredient Palette */}
      <div className={`xl:col-span-3 ${readOnly ? "pointer-events-none opacity-50" : ""}`}>
        <IngredientPalette onQuickAdd={handleAddFromPalette} />
      </div>
    </div>
  );
}

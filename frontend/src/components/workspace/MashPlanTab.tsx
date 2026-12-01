import { useState } from "react";
import { Link } from "react-router-dom";
import { Droplets, Flame, GripVertical, Plus, Ruler, Sparkles, Trash2, Wheat } from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BrewableEntity,
  DecoctionForm,
  MaltTarget,
  MashStepItem,
  MashStepType,
} from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Button, Card, CardHeader, Field, Input, KpiTile, Select } from "../ui/primitives";

function buildMashPresets(
  tr: (deText: string, enText: string) => string
): Record<string, { label: string; steps: MashStepItem[] }> {
  return {
    kombirast: {
      label: tr("Kombirast (67 °C)", "Single Infusion (67 °C)"),
      steps: [
        {
          name: tr("Einmaischen", "Mash-In"),
          step_type: "einmaischen",
          temp_c: 67,
          duration_min: 0,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
        {
          name: tr("Kombirast", "Single Infusion"),
          step_type: "temperatur",
          temp_c: 67,
          duration_min: 60,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("Jodprobe am Ende", "Iodine test at end"),
        },
        {
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 10,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("15 min Läuterruhe", "15 min vorlauf rest"),
        },
      ],
    },
    hochkurz: {
      label: tr("Hochkurzmaische (63°/72°/78°)", "Hochkurz Step Mash (63°/72°/78°)"),
      steps: [
        {
          name: tr("Einmaischen", "Mash-In"),
          step_type: "einmaischen",
          temp_c: 63,
          duration_min: 0,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
        {
          name: tr("Maltoserast", "Maltose Rest"),
          step_type: "temperatur",
          temp_c: 63,
          duration_min: 35,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("Beta-Amylase (vergärbare Zucker)", "Beta-amylase (fermentable sugars)"),
        },
        {
          name: tr("Verzuckerungsrast", "Saccharification Rest"),
          step_type: "temperatur",
          temp_c: 72,
          duration_min: 20,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("Alpha-Amylase – Jodprobe durchführen", "Alpha-amylase – perform iodine test"),
        },
        {
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
      ],
    },
    weizen_infusion: {
      label: tr("Weißbier + Zubrühen (45°/63°/72°)", "Wheat Beer + Infusion (45°/63°/72°)"),
      steps: [
        {
          name: tr("Ferulasäurerast", "Ferulic Acid Rest"),
          step_type: "einmaischen",
          temp_c: 45,
          duration_min: 15,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("Nelkenaroma", "Clove aroma"),
        },
        {
          name: tr("Maltoserast (Zubrühen)", "Maltose Rest (Infusion)"),
          step_type: "infusion",
          temp_c: 63,
          duration_min: 30,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("Mit kochendem Wasser zubrühen", "Infuse with boiling water"),
        },
        {
          name: tr("Verzuckerungsrast", "Saccharification Rest"),
          step_type: "temperatur",
          temp_c: 72,
          duration_min: 20,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
        {
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
      ],
    },
    dekoktion: {
      label: tr("Zweimaisch-Dekoktion (55°/64°/72°)", "Double Decoction (55°/64°/72°)"),
      steps: [
        {
          name: tr("Einmaischen / Eiweißrast", "Mash-In / Protein Rest"),
          step_type: "einmaischen",
          temp_c: 55,
          duration_min: 10,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
        {
          name: tr("Maltoserast (Dickmaische)", "Maltose Rest (Thick Decoction)"),
          step_type: "dekoktion",
          temp_c: 64,
          duration_min: 25,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_rest_temp_c: 72,
          decoction_rest_min: 15,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: tr("Dickmaische 15 min bei 72 °C rasten, dann 15 min kochen", "Rest thick mash 15 min at 72 °C, then boil 15 min"),
        },
        {
          name: tr("Verzuckerung (Dünnmaische)", "Saccharification (Thin Decoction)"),
          step_type: "dekoktion",
          temp_c: 72,
          duration_min: 20,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_rest_temp_c: null,
          decoction_rest_min: null,
          decoction_boil_min: 10,
          decoction_form: "duennmaische",
          malt_target: "hauptmaische",
          notes: tr("Jodnormalität prüfen", "Check iodine conversion"),
        },
        {
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          malt_target: "hauptmaische",
          notes: "",
        },
      ],
    },
  };
}

interface Props<T extends BrewableEntity> {
  draft: T;
  onChange: (patch: Partial<T>) => void;
}

export function MashPlanTab<T extends BrewableEntity>({ draft, onChange }: Props<T>) {
  const { dict, tr } = useI18n();
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const wb = draft.calculations.water_balance;
  const schedule = draft.calculations.mash_schedule;
  const tempSeries = draft.calculations.mash_temperature_series ?? [];
  const volumeTimeline = draft.calculations.volume_timeline ?? [];
  const mashPresets = buildMashPresets(tr);

  const hasDecoction =
    draft.mash_steps.some((s) => s.step_type === "dekoktion") ||
    tempSeries.some((p) => p.decoction_temp_c !== null);

  const hasDipstickData = volumeTimeline.some((p) => p.fill_height_cm !== null);
  const hasRimData = volumeTimeline.some((p) => p.rim_distance_cm !== null);

  const hasExplicitMaltSteps = draft.malts.some(
    (m) => m.mash_step_index !== null && m.mash_step_index !== undefined && m.mash_step_index > 0
  );

  const vesselLabel = (vessel: string) => {
    if (vessel === "maischebottich") return tr("Maischebottich", "Mash Tun");
    if (vessel === "sudpfanne") return tr("Sudpfanne", "Boil Kettle");
    return tr("Gärfass", "Fermenter");
  };

  return (
    <div className="space-y-6">
      {/* Water balance incl. underlet water */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile
          label={tr("Hauptguss", "Mash Water")}
          value={`${formatNum(wb.mash_water_l, 1)} L`}
          sub={`1 : ${formatNum(draft.mash_water_ratio_l_per_kg, 1)} L/kg`}
        />
        <KpiTile
          label={tr("Vorlagewasser", "Underlet Water")}
          value={`${formatNum(wb.underlet_water_l, 1)} L`}
          sub={tr("Läuterbottich (-Nachguss)", "Lauter tun (-sparge)")}
        />
        <KpiTile
          label={tr("Nachguss", "Sparge Water")}
          value={`${formatNum(wb.sparge_water_l, 1)} L`}
          sub={`${tr("Gesamt", "Total")} ${formatNum(wb.total_water_l, 1)} L`}
        />
        <KpiTile
          label={tr("Einmaischwasser", "Strike Water")}
          value={`${formatNum(wb.strike_temp_c, 1)} °C`}
          sub={`${tr("Ziel lt. Maischplan", "Plan target")} ${formatNum(
            wb.mash_in_target_temp_c ?? draft.mash_in_target_temp_c,
            1
          )} °C`}
        />
        <KpiTile
          label={tr("Maischevolumen", "Mash Volume")}
          value={`${formatNum(wb.mash_volume_l, 1)} L`}
          sub={`${tr("Treber", "Grain abs.")} ${formatNum(wb.grain_absorption_l, 1)} L`}
        />
        <KpiTile
          label={tr("Pfannevoll (heiß)", "Pre-Boil (Hot)")}
          value={`${formatNum(wb.pre_boil_volume_l, 1)} L`}
          sub={`${tr("Verdampf.", "Boil-off")} ${formatNum(wb.evaporation_loss_l, 1)} L`}
        />
      </div>

      {/* Water & Heating Parameters (Mash-in target temp is set directly in the Mash Schedule!) */}
      <Card>
        <CardHeader
          title={tr("Wasser-, Malz- & Aufheizparameter", "Water, Grain & Heating Parameters")}
          subtitle={tr(
            "Die Einmaisch-Zieltemperatur wird direkt im Maischplan (Schritt „Einmaischen“) festgelegt – die Vorlauftemperatur berechnet sich daraus automatisch",
            'Mash-in target temperature is set directly in the Mash Schedule ("Mash-In" step) — strike water temp is computed automatically'
          )}
        />
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <Field label={tr("Hauptguss-Verh. (L/kg)", "Mash Ratio (L/kg)")}>
              <Input
                type="number"
                step="0.1"
                value={draft.mash_water_ratio_l_per_kg}
                onChange={(e) =>
                  onChange({ mash_water_ratio_l_per_kg: Number(e.target.value) } as Partial<T>)
                }
              />
            </Field>
            <Field label={tr("Vorlagewasser (L)", "Underlet Water (L)")}>
              <Input
                type="number"
                step="0.5"
                value={draft.underlet_water_l}
                onChange={(e) =>
                  onChange({ underlet_water_l: Number(e.target.value) } as Partial<T>)
                }
              />
            </Field>
            <Field label={tr("Malztemperatur (°C)", "Grain Temp. (°C)")}>
              <Input
                type="number"
                step="1"
                value={draft.grain_temp_c}
                onChange={(e) => onChange({ grain_temp_c: Number(e.target.value) } as Partial<T>)}
              />
            </Field>
            <Field label={tr("Heizrate (°C/min)", "Heating Rate (°C/min)")}>
              <Input
                type="number"
                step="0.1"
                value={draft.heating_rate_c_per_min}
                onChange={(e) =>
                  onChange({ heating_rate_c_per_min: Number(e.target.value) } as Partial<T>)
                }
              />
            </Field>
            <Field label={tr("Verdampfung (L/h)", "Evaporation (L/h)")}>
              <Input
                type="number"
                step="0.1"
                value={draft.evaporation_rate_l_per_h}
                onChange={(e) =>
                  onChange({ evaporation_rate_l_per_h: Number(e.target.value) } as Partial<T>)
                }
              />
            </Field>
          </div>

          {/* Transparent Cold-Water Balance Breakdown */}
          <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 px-4 py-3 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-sky-900 dark:text-sky-300">
              <Droplets className="h-3.5 w-3.5" />
              {tr(
                "Wasserbilanz-Aufschlüsselung (Kaltwasser 20 °C)",
                "Water Balance Breakdown (Cold Water 20 °C)"
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-stone-700 dark:text-stone-300 tabular-nums">
              <span className="font-medium text-stone-500 dark:text-stone-400">
                {tr("Bedarf:", "Demand:")}
              </span>
              <span>
                {tr("Zielmenge", "Target")} <strong>{formatNum(draft.target_volume_l, 1)} L</strong>
              </span>
              <span>+</span>
              <span>
                {tr("Trub", "Trub")} <strong>{formatNum(draft.trub_loss_l, 1)} L</strong>
              </span>
              <span>+</span>
              <span>
                {tr(`Kochen (${draft.boil_time_min} min)`, `Boil (${draft.boil_time_min} min)`)}{" "}
                <strong>{formatNum(wb.evaporation_loss_l, 1)} L</strong>
              </span>
              {(wb.decoction_evaporation_l ?? 0) > 0 && (
                <>
                  <span>+</span>
                  <span>
                    {tr("Dekoktion", "Decoction")}{" "}
                    <strong>{formatNum(wb.decoction_evaporation_l, 1)} L</strong>
                  </span>
                </>
              )}
              <span>+</span>
              <span>
                {tr("Treber", "Grain abs.")}{" "}
                <strong>{formatNum(wb.grain_absorption_l, 1)} L</strong>
              </span>
              <span>=</span>
              <span className="rounded bg-sky-100 dark:bg-sky-900/70 px-1.5 py-0.5 font-bold text-sky-950 dark:text-sky-100">
                {formatNum(wb.total_water_l, 1)} L {tr("Gesamt", "Total")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-stone-700 dark:text-stone-300 tabular-nums">
              <span className="font-medium text-stone-500 dark:text-stone-400">
                {tr("Aufteilung:", "Split:")}
              </span>
              <span>
                {tr("Hauptguss", "Mash")} <strong>{formatNum(wb.mash_water_l, 1)} L</strong>
              </span>
              {(wb.infusion_water_l ?? 0) > 0 && (
                <>
                  <span>+</span>
                  <span>
                    {tr("Zubrühen", "Infusion")}{" "}
                    <strong>{formatNum(wb.infusion_water_l, 1)} L</strong>
                  </span>
                </>
              )}
              {wb.underlet_water_l > 0 && (
                <>
                  <span>+</span>
                  <span>
                    {tr("Vorlage", "Underlet")}{" "}
                    <strong>{formatNum(wb.underlet_water_l, 1)} L</strong>
                  </span>
                </>
              )}
              <span>+</span>
              <span>
                {tr("Nachguss", "Sparge")} <strong>{formatNum(wb.sparge_water_l, 1)} L</strong>
              </span>
              <span className="text-stone-400 ml-auto text-[11px]">
                {tr(
                  `Pfannevoll ${formatNum(wb.pre_boil_volume_l, 1)} L · Kochende ${formatNum(wb.post_boil_hot_volume_l, 1)} L (100 °C heiß, inkl. +${formatNum(draft.cooling_shrinkage_pct, 0)} % Wärmeausdehnung)`,
                  `Pre-boil ${formatNum(wb.pre_boil_volume_l, 1)} L · Post-boil ${formatNum(wb.post_boil_hot_volume_l, 1)} L (100 °C hot, incl. +${formatNum(draft.cooling_shrinkage_pct, 0)}% expansion)`
                )}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* KBH2-Style Mash Schedule Editor + Presets */}
      <Card>
        <CardHeader
          title={`${tr("Maischplan", "Mash Schedule")} (${draft.calculations.total_mash_time_min} ${tr(
            "min gesamt inkl. Aufheizen",
            "min total incl. heating"
          )})`}
          subtitle={tr(
            "Nah an Kleiner Brauhelfer: Einmaischen, Temperaturrast, Zubrühen, Dekoktion (inkl. Teilmaische-Rast) & spätere Malzzugaben",
            "KBH2-style workflow: Mash-In, Temperature Rest, Infusion, Decoction (incl. partial mash rest) & staged malt additions"
          )}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="w-60 text-xs"
                value=""
                onChange={(e) => {
                  const preset = mashPresets[e.target.value];
                  if (preset) {
                    const firstTemp = preset.steps[0]?.temp_c ?? 57;
                    onChange({
                      mash_in_target_temp_c: firstTemp,
                      mash_steps: preset.steps,
                    } as Partial<T>);
                  }
                }}
              >
                <option value="">{tr("✨ Maisch-Vorlage laden…", "✨ Load mash preset…")}</option>
                {Object.entries(mashPresets).map(([k, p]) => (
                  <option key={k} value={k}>
                    {p.label}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                onClick={() =>
                  onChange({
                    mash_steps: [
                      ...draft.mash_steps,
                      {
                        name: tr("Neue Rast", "New Rest"),
                        step_type: "temperatur",
                        temp_c: 67,
                        duration_min: 20,
                        ramp_rate_c_per_min: null,
                        infusion_water_temp_c: 98,
                        infusion_water_l_override: null,
                        decoction_boil_min: 15,
                        decoction_rest_temp_c: null,
                        decoction_rest_min: null,
                        decoction_form: "dickmaische",
                        decoction_share_override_pct: null,
                        grain_share_pct: null,
                        malt_target: "hauptmaische",
                        notes: "",
                      },
                    ],
                  } as Partial<T>)
                }
              >
                <Plus className="h-3.5 w-3.5" /> {tr("Schritt", "Step")}
              </Button>
            </div>
          }
        />
        <div className="p-4 space-y-3">
          {draft.mash_steps.map((s, idx) => {
            const comp = schedule[idx];
            const updateStep = (patch: Partial<MashStepItem>) => {
              const upd = [...draft.mash_steps];
              upd[idx] = { ...s, ...patch };
              const nextPatch: Partial<T> = { mash_steps: upd } as Partial<T>;
              if (
                (patch.temp_c !== undefined || patch.step_type !== undefined) &&
                (upd[idx].step_type === "einmaischen" || idx === 0)
              ) {
                const firstMashIn = upd.find((st) => st.step_type === "einmaischen") ?? upd[0];
                if (firstMashIn) {
                  nextPatch.mash_in_target_temp_c = firstMashIn.temp_c;
                }
              }
              onChange(nextPatch);
            };

            return (
              <div
                key={idx}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    const copy = [...draft.mash_steps];
                    const [moved] = copy.splice(dragIdx, 1);
                    copy.splice(idx, 0, moved);
                    onChange({ mash_steps: copy } as Partial<T>);
                    setDragIdx(null);
                  }
                }}
                className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40 p-4 space-y-3"
              >
                {/* Row 1: Step Header (Position, Name, Step Type, Delete) */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-1.5 text-stone-400 cursor-grab shrink-0">
                    <GripVertical className="h-4 w-4" />
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/80 text-xs font-bold text-amber-800 dark:text-amber-300">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="flex-1 min-w-[180px]">
                    <Input
                      value={s.name}
                      placeholder={tr("Name des Schritts", "Step name")}
                      onChange={(e) => updateStep({ name: e.target.value })}
                    />
                  </div>
                  <div className="w-full sm:w-56">
                    <Select
                      value={s.step_type}
                      onChange={(e) => updateStep({ step_type: e.target.value as MashStepType })}
                    >
                      {Object.entries(dict.mashStepType).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    title={tr("Schritt entfernen", "Remove step")}
                    onClick={() =>
                      onChange({
                        mash_steps: draft.mash_steps.filter((_, i) => i !== idx),
                      } as Partial<T>)
                    }
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>

                {/* Row 2: Chronological Action / Preparation (Strike Water, Infusion, Decoction Pull/Rest, or Grain Addition) */}
                {s.step_type === "einmaischen" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pl-0 sm:pl-8 text-xs">
                    <div className="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-3 py-2 text-amber-950 dark:text-amber-200 tabular-nums">
                      <Flame className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        {tr("Einmaischwasser vorlegen:", "Strike water:")}{" "}
                        <strong>
                          {comp?.strike_water_temp_c != null
                            ? `${formatNum(comp.strike_water_temp_c, 1)} °C`
                            : `${formatNum(wb.strike_temp_c, 1)} °C`}
                        </strong>{" "}
                        · {formatNum(wb.mash_water_l, 1)} L
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-stone-700 dark:text-stone-300">
                      <Wheat className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      <span className="font-medium">{tr("Schüttung:", "Grain bill:")}</span>
                      {!hasExplicitMaltSteps && (
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            step="5"
                            min={0}
                            max={100}
                            placeholder="100"
                            className="w-16 py-0.5 text-xs"
                            value={s.grain_share_pct ?? ""}
                            onChange={(e) =>
                              updateStep({
                                grain_share_pct:
                                  e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                          />
                          <span>%</span>
                        </div>
                      )}
                      {comp && comp.added_grain_kg > 0 && (
                        <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                          {formatNum(comp.added_grain_kg, 2)} kg
                          {comp.added_malt_names.length > 0 && comp.added_malt_names.length <= 3
                            ? ` (${comp.added_malt_names.join(", ")})`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {s.step_type === "infusion" && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 pl-0 sm:pl-8 text-xs">
                    <div className="lg:col-span-8 flex flex-wrap items-center gap-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/80 px-3 py-2 text-sky-900 dark:text-sky-200">
                      <span className="font-medium">{tr("Zubrüh-Temp.:", "Infusion temp.:")}</span>
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          className="w-16 py-0.5 text-xs"
                          value={s.infusion_water_temp_c ?? 98}
                          onChange={(e) =>
                            updateStep({ infusion_water_temp_c: Number(e.target.value) })
                          }
                        />
                        <span>°C</span>
                      </div>
                      <span className="opacity-75">{tr("Menge (opt.):", "Volume (opt.):")}</span>
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          step="0.5"
                          placeholder={
                            comp?.infusion_water_l != null
                              ? formatNum(comp.infusion_water_l, 1)
                              : "auto"
                          }
                          className="w-16 py-0.5 text-xs"
                          value={s.infusion_water_l_override ?? ""}
                          onChange={(e) =>
                            updateStep({
                              infusion_water_l_override: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                        />
                        <span>L</span>
                      </div>
                      {comp?.infusion_water_l != null && (
                        <strong className="ml-auto tabular-nums">
                          → +{formatNum(comp.infusion_water_l, 1)} L {tr("zubrühen", "infuse")}
                        </strong>
                      )}
                    </div>
                    <div className="lg:col-span-4 flex flex-wrap items-center gap-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-stone-700 dark:text-stone-300">
                      <Wheat className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      {!hasExplicitMaltSteps ? (
                        <>
                          <span>{tr("Malzzugabe:", "Malt add:")}</span>
                          <Input
                            type="number"
                            step="5"
                            min={0}
                            max={100}
                            placeholder="0"
                            className="w-14 py-0.5 text-xs"
                            value={s.grain_share_pct ?? ""}
                            onChange={(e) =>
                              updateStep({
                                grain_share_pct:
                                  e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                          />
                          <span>%</span>
                        </>
                      ) : (
                        <span className="text-stone-500">
                          {comp && comp.added_grain_kg > 0
                            ? `+${formatNum(comp.added_grain_kg, 2)} kg`
                            : tr("Kein weiteres Malz", "No extra malt")}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {s.step_type === "dekoktion" && (
                  <>
                    {/* Row 2 (Decoction): Pull Partial Mash & Optional Partial-Mash Rest */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pl-0 sm:pl-8 text-xs">
                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800/80 px-3 py-2 text-orange-950 dark:text-orange-200">
                        <span className="font-semibold">{tr("1. Teilmaische ziehen:", "1. Pull mash:")}</span>
                        <Select
                          className="w-32 py-0.5 text-xs"
                          value={s.decoction_form ?? "dickmaische"}
                          onChange={(e) =>
                            updateStep({ decoction_form: e.target.value as DecoctionForm })
                          }
                        >
                          <option value="dickmaische">{tr("Dickmaische", "Thick Mash")}</option>
                          <option value="duennmaische">{tr("Dünnmaische", "Thin Mash")}</option>
                          <option value="laeutermaische">{tr("Läutermaische", "Liquid Mash")}</option>
                        </Select>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            step="1"
                            placeholder={
                              comp?.decoction_share_pct != null
                                ? `${formatNum(comp.decoction_share_pct, 0)}`
                                : "auto"
                            }
                            className="w-14 py-0.5 text-xs"
                            value={s.decoction_share_override_pct ?? ""}
                            onChange={(e) =>
                              updateStep({
                                decoction_share_override_pct: e.target.value
                                  ? Number(e.target.value)
                                  : null,
                              })
                            }
                          />
                          <span>%</span>
                        </div>
                        {comp?.decoction_volume_l != null && (
                          <strong className="ml-auto tabular-nums">
                            → {formatNum(comp.decoction_volume_l, 1)} L ({formatNum(comp.decoction_share_pct, 0)} %)
                          </strong>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-800/60 px-3 py-2 text-orange-950 dark:text-orange-200">
                        <span className="font-semibold">{tr("2. Teilmaische-Rast (opt.):", "2. Pull rest (opt.):")}</span>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            step="1"
                            placeholder="72"
                            className="w-14 py-0.5 text-xs"
                            value={s.decoction_rest_temp_c ?? ""}
                            onChange={(e) =>
                              updateStep({
                                decoction_rest_temp_c: e.target.value
                                  ? Number(e.target.value)
                                  : null,
                              })
                            }
                          />
                          <span>°C</span>
                        </div>
                        <span>/</span>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            step="5"
                            placeholder="0"
                            className="w-14 py-0.5 text-xs"
                            value={s.decoction_rest_min ?? ""}
                            onChange={(e) =>
                              updateStep({
                                decoction_rest_min: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                          />
                          <span>min</span>
                        </div>
                      </div>
                    </div>

                    {/* Row 3 (Decoction): Boil Partial Mash & Optional Malt Addition */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pl-0 sm:pl-8 text-xs">
                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-800/60 px-3 py-2 text-orange-950 dark:text-orange-200">
                        <Flame className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                        <span className="font-semibold">{tr("3. Teilmaische kochen (100 °C):", "3. Boil pull (100 °C):")}</span>
                        <Input
                          type="number"
                          className="w-16 py-0.5 text-xs"
                          value={s.decoction_boil_min ?? 15}
                          onChange={(e) =>
                            updateStep({ decoction_boil_min: Number(e.target.value) })
                          }
                        />
                        <span>min</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-stone-700 dark:text-stone-300">
                        <Wheat className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        {!hasExplicitMaltSteps && (
                          <>
                            <span>{tr("Malzzugabe:", "Malt add:")}</span>
                            <Input
                              type="number"
                              step="5"
                              min={0}
                              max={100}
                              placeholder="0"
                              className="w-14 py-0.5 text-xs"
                              value={s.grain_share_pct ?? ""}
                              onChange={(e) =>
                                updateStep({
                                  grain_share_pct:
                                    e.target.value === "" ? null : Number(e.target.value),
                                })
                              }
                            />
                            <span>%</span>
                          </>
                        )}
                        {comp && comp.added_grain_kg > 0 ? (
                          <>
                            <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                              +{formatNum(comp.added_grain_kg, 2)} kg
                              {comp.added_malt_names.length > 0 && comp.added_malt_names.length <= 2
                                ? ` (${comp.added_malt_names.join(", ")})`
                                : ""}
                            </span>
                            <Select
                              className="w-32 py-0.5 text-[11px] ml-auto"
                              value={s.malt_target ?? "hauptmaische"}
                              onChange={(e) =>
                                updateStep({ malt_target: e.target.value as MaltTarget })
                              }
                            >
                              <option value="hauptmaische">
                                {tr("in Hauptmaische", "into Main Mash")}
                              </option>
                              <option value="teilmaische">
                                {tr("in Teilmaische", "into Decoction")}
                              </option>
                            </Select>
                          </>
                        ) : hasExplicitMaltSteps ? (
                          <span className="text-stone-400">
                            {tr("Kein Malz in diesem Schritt zugeordnet", "No malt assigned to this step")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </>
                )}

                {s.step_type === "temperatur" && (
                  <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-8 text-xs">
                    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-stone-700 dark:text-stone-300">
                      <Wheat className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      {!hasExplicitMaltSteps ? (
                        <>
                          <span>{tr("Späte Malzzugabe (opt.):", "Late malt addition (opt.):")}</span>
                          <Input
                            type="number"
                            step="5"
                            min={0}
                            max={100}
                            placeholder="0"
                            className="w-16 py-0.5 text-xs"
                            value={s.grain_share_pct ?? ""}
                            onChange={(e) =>
                              updateStep({
                                grain_share_pct:
                                  e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                          />
                          <span>%</span>
                        </>
                      ) : null}
                      {comp && comp.added_grain_kg > 0 ? (
                        <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                          +{formatNum(comp.added_grain_kg, 2)} kg
                          {comp.added_malt_names.length > 0 && comp.added_malt_names.length <= 3
                            ? ` (${comp.added_malt_names.join(", ")})`
                            : ""}
                        </span>
                      ) : hasExplicitMaltSteps ? (
                        <span className="text-stone-400">
                          {tr("Keine weitere Malzzugabe", "No additional malt")}
                        </span>
                      ) : null}
                    </div>
                  </div>
                )}

                {/* Row 3 (or 4 for Decoction): Target Rest Temperature, Duration & Chronological Timeline */}
                <div className="flex flex-wrap items-center gap-3 pl-0 sm:pl-8 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-stone-600 dark:text-stone-300">
                      {tr("Zieltemperatur:", "Target temp.:")}
                    </span>
                    <div className="relative w-24">
                      <Input
                        type="number"
                        step="0.5"
                        className="pr-7 py-1 text-xs font-semibold tabular-nums"
                        value={s.temp_c}
                        onChange={(e) => updateStep({ temp_c: Number(e.target.value) })}
                      />
                      <span className="pointer-events-none absolute right-2 top-1.5 text-[11px] text-stone-400">
                        °C
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-stone-600 dark:text-stone-300">
                      {tr("Rastdauer:", "Duration:")}
                    </span>
                    <div className="relative w-24">
                      <Input
                        type="number"
                        step="5"
                        className="pr-8 py-1 text-xs font-semibold tabular-nums"
                        value={s.duration_min}
                        onChange={(e) => updateStep({ duration_min: Number(e.target.value) })}
                      />
                      <span className="pointer-events-none absolute right-2 top-1.5 text-[11px] text-stone-400">
                        min
                      </span>
                    </div>
                  </div>
                  {comp && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-3 py-1 text-stone-600 dark:text-stone-300 tabular-nums sm:ml-auto">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {tr("Aufheizen", "Ramp")}: <strong>{comp.ramp_min} min</strong> ·{" "}
                      {tr("Rast", "Rest")}:{" "}
                      <strong>
                        {comp.start_min}–{comp.end_min} min
                      </strong>{" "}
                      · {tr("Maische", "Mash")}: <strong>{formatNum(comp.mash_volume_l, 1)} L</strong>
                    </span>
                  )}
                </div>

                {/* Row 4 (or 5 for Decoction): Rest Notes */}
                <div className="pl-0 sm:pl-8">
                  <Input
                    placeholder={tr(
                      "Notiz zur Rast (z. B. Jodprobe, Rührwerk, Läuterruhe)…",
                      "Rest note (e.g. iodine test, stir, vorlauf rest)…"
                    )}
                    className="w-full py-1.5 text-xs"
                    value={s.notes}
                    onChange={(e) => updateStep({ notes: e.target.value })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Mash Temperature Profile Chart (Main Mash + Decoction Partial Mash + Amylase Bands) */}
      <Card>
        <CardHeader
          title={tr(
            "Temperaturverlauf (Hauptmaische, Teilmaische & Amylasebereiche)",
            "Temperature Profile (Main Mash, Decoction & Amylase Ranges)"
          )}
          subtitle={tr(
            "Inkl. Aufheizrampen, Teilmaische-Temperaturverlauf bei Dekoktion sowie Enzym-Optimalbereichen",
            "Includes heating ramps, partial mash decoction curve, and key enzyme temperature bands"
          )}
          action={
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/70 px-2 py-0.5 text-indigo-800 dark:text-indigo-300">
                45–55 °C {tr("Eiweiß / Glucan", "Protein / Glucan")}
              </span>
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-emerald-800 dark:text-emerald-300">
                60–65 °C β-Amylase
              </span>
              <span className="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-amber-900 dark:text-amber-300">
                70–75 °C α-Amylase
              </span>
            </div>
          }
        />
        <div className="p-5 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={tempSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
              <XAxis
                dataKey="min"
                type="number"
                domain={["dataMin", "dataMax"]}
                unit=" min"
                tick={{ fontSize: 12 }}
              />
              <YAxis domain={[35, hasDecoction ? 105 : 85]} unit=" °C" tick={{ fontSize: 12 }} />
              {/* Key Enzyme / Amylase Temperature Zones */}
              <ReferenceArea
                y1={45}
                y2={55}
                fill="#6366f1"
                fillOpacity={0.09}
                label={{
                  value: tr("Eiweißrast (45–55 °C)", "Protein (45–55 °C)"),
                  position: "insideTopRight",
                  fontSize: 10,
                  fill: "#4f46e5",
                }}
              />
              <ReferenceArea
                y1={60}
                y2={65}
                fill="#10b981"
                fillOpacity={0.14}
                label={{
                  value: tr("β-Amylase (60–65 °C)", "β-Amylase (60–65 °C)"),
                  position: "insideTopRight",
                  fontSize: 10,
                  fill: "#047857",
                }}
              />
              <ReferenceArea
                y1={70}
                y2={75}
                fill="#f59e0b"
                fillOpacity={0.14}
                label={{
                  value: tr("α-Amylase (70–75 °C)", "α-Amylase (70–75 °C)"),
                  position: "insideTopRight",
                  fontSize: 10,
                  fill: "#b45309",
                }}
              />
              <Tooltip
                formatter={(v: number, name: string) => [`${formatNum(v, 1)} °C`, name]}
                labelFormatter={(m, payload) =>
                  `${m} min · ${payload?.[0]?.payload?.label ?? ""}`
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="linear"
                dataKey="main_temp_c"
                name={tr("Hauptmaische (°C)", "Main Mash (°C)")}
                stroke="#d97706"
                strokeWidth={2.5}
                fill="#fef3c7"
                fillOpacity={0.45}
              />
              {hasDecoction && (
                <Line
                  type="linear"
                  dataKey="decoction_temp_c"
                  name={tr("Teilmaische / Dekoktion (°C)", "Partial Mash / Decoction (°C)")}
                  stroke="#dc2626"
                  strokeWidth={2.5}
                  strokeDasharray="6 3"
                  dot={{ r: 3 }}
                  connectNulls={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Volume & Dipstick Fill Height Timeline + Batch Dipstick Table */}
      <Card>
        <CardHeader
          title={tr(
            "Volumen- & Höhenverlauf (Peilhilfe über den Brautag)",
            "Volume & Dipstick Level Timeline (Brew Day Gauging)"
          )}
          subtitle={
            hasDipstickData
              ? tr(
                  "Zeitlicher Verlauf von Volumen (L) und Füllhöhe (cm) abgeleitet aus der Gefäß-Geometrie deiner Brauanlage",
                  "Chronological volume (L) and fill height (cm) calculated from your equipment's vessel geometry"
                )
              : tr(
                  "Hinterlege unter Brauanlagen Durchmesser & Höhe deiner Gefäße, um hier zusätzlich exakte Peil-Zentimeter zu sehen",
                  "Add vessel diameter & height under Equipment to also display exact dipstick centimeters here"
                )
          }
          action={
            !hasDipstickData ? (
              <Link
                to="/brauanlagen"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
              >
                <Ruler className="h-3.5 w-3.5 text-sky-600" />
                {tr("Geometrie eintragen", "Set Vessel Geometry")}
              </Link>
            ) : undefined
          }
        />
        <div className="p-5 space-y-5">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={volumeTimeline}
                margin={{ top: 10, right: hasDipstickData ? 16 : 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis
                  dataKey="time_min"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  unit=" min"
                  tick={{ fontSize: 12 }}
                />
                <YAxis yAxisId="vol" unit=" L" tick={{ fontSize: 12 }} />
                {hasDipstickData && (
                  <YAxis
                    yAxisId="cm"
                    orientation="right"
                    unit=" cm"
                    tick={{ fontSize: 12 }}
                  />
                )}
                <Tooltip
                  formatter={(v: number, name: string) => [
                    name.includes("cm") ? `${formatNum(v, 1)} cm` : `${formatNum(v, 1)} L`,
                    name,
                  ]}
                  labelFormatter={(m, payload) =>
                    `${m} min · ${payload?.[0]?.payload?.label ?? ""}`
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  yAxisId="vol"
                  type="monotone"
                  dataKey="volume_l"
                  name={tr("Volumen (L)", "Volume (L)")}
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fill="#e0f2fe"
                  fillOpacity={0.5}
                />
                {hasDipstickData && (
                  <Line
                    yAxisId="cm"
                    type="monotone"
                    dataKey="fill_height_cm"
                    name={tr("Füllhöhe v. Boden (cm)", "Fill Height (cm)")}
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    connectNulls
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Batch Gauging / Peiltabelle */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-3 py-2">{tr("Zeit", "Time")}</th>
                  <th className="px-3 py-2">{tr("Brauschritt", "Phase")}</th>
                  <th className="px-3 py-2">{tr("Gefäß", "Vessel")}</th>
                  <th className="px-3 py-2 text-right">{tr("Temp.", "Temp.")}</th>
                  <th className="px-3 py-2 text-right">{tr("Volumen", "Volume")}</th>
                  {hasDipstickData && (
                    <th className="px-3 py-2 text-right">{tr("Füllhöhe (v. Boden)", "Height (bottom)")}</th>
                  )}
                  {hasRimData && (
                    <th className="px-3 py-2 text-right">{tr("Abstand v. Rand", "From Top Rim")}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800 tabular-nums">
                {volumeTimeline.map((pt, i) => (
                  <tr key={i} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40">
                    <td className="px-3 py-2 text-stone-500">{pt.time_min} min</td>
                    <td className="px-3 py-2 font-medium text-stone-900 dark:text-stone-100">
                      {pt.label}
                    </td>
                    <td className="px-3 py-2 text-stone-500">{vesselLabel(pt.vessel)}</td>
                    <td className="px-3 py-2 text-right text-stone-600 dark:text-stone-300">
                      {formatNum(pt.temp_c, 0)} °C
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-sky-700 dark:text-sky-400">
                      {formatNum(pt.volume_l, 1)} L
                    </td>
                    {hasDipstickData && (
                      <td className="px-3 py-2 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                        {pt.fill_height_cm !== null ? `${formatNum(pt.fill_height_cm, 1)} cm` : "–"}
                      </td>
                    )}
                    {hasRimData && (
                      <td className="px-3 py-2 text-right font-semibold text-amber-700 dark:text-amber-400">
                        {pt.rim_distance_cm !== null
                          ? `${formatNum(pt.rim_distance_cm, 1)} cm`
                          : "–"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
}

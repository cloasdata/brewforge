import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Clock,
  CornerDownLeft,
  Droplets,
  Flame,
  GripVertical,
  Plus,
  Ruler,
  Sparkles,
  Thermometer,
  Trash2,
  Wheat,
} from "lucide-react";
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

function defaultStep(overrides: Partial<MashStepItem> = {}): MashStepItem {
  return {
    name: "",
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
    ...overrides,
  };
}

function buildMashPresets(
  tr: (deText: string, enText: string) => string
): Record<string, { label: string; steps: MashStepItem[] }> {
  return {
    kombirast: {
      label: tr("Kombirast (67 °C)", "Single Infusion (67 °C)"),
      steps: [
        defaultStep({
          name: tr("Einmaischen", "Mash-In"),
          step_type: "einmaischen",
          temp_c: 67,
          duration_min: 0,
        }),
        defaultStep({
          name: tr("Kombirast", "Single Infusion"),
          step_type: "temperatur",
          temp_c: 67,
          duration_min: 60,
          notes: tr("Jodprobe am Ende", "Iodine test at end"),
        }),
        defaultStep({
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 10,
          notes: tr("15 min Läuterruhe", "15 min vorlauf rest"),
        }),
      ],
    },
    hochkurz: {
      label: tr("Hochkurzmaische (63°/72°/78°)", "Hochkurz Step Mash (63°/72°/78°)"),
      steps: [
        defaultStep({
          name: tr("Einmaischen", "Mash-In"),
          step_type: "einmaischen",
          temp_c: 63,
          duration_min: 0,
        }),
        defaultStep({
          name: tr("Maltoserast", "Maltose Rest"),
          step_type: "temperatur",
          temp_c: 63,
          duration_min: 35,
          notes: tr("Beta-Amylase (vergärbare Zucker)", "Beta-amylase (fermentable sugars)"),
        }),
        defaultStep({
          name: tr("Verzuckerungsrast", "Saccharification Rest"),
          step_type: "temperatur",
          temp_c: 72,
          duration_min: 20,
          notes: tr("Alpha-Amylase – Jodprobe durchführen", "Alpha-amylase – perform iodine test"),
        }),
        defaultStep({
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
        }),
      ],
    },
    weizen_infusion: {
      label: tr("Weißbier + Zubrühen (45°/63°/72°)", "Wheat Beer + Infusion (45°/63°/72°)"),
      steps: [
        defaultStep({
          name: tr("Ferulasäurerast", "Ferulic Acid Rest"),
          step_type: "einmaischen",
          temp_c: 45,
          duration_min: 15,
          notes: tr("Nelkenaroma", "Clove aroma"),
        }),
        defaultStep({
          name: tr("Maltoserast (Zubrühen)", "Maltose Rest (Infusion)"),
          step_type: "infusion",
          temp_c: 63,
          duration_min: 30,
          notes: tr("Mit kochendem Wasser zubrühen", "Infuse with boiling water"),
        }),
        defaultStep({
          name: tr("Verzuckerungsrast", "Saccharification Rest"),
          step_type: "temperatur",
          temp_c: 72,
          duration_min: 20,
        }),
        defaultStep({
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
        }),
      ],
    },
    einmaisch_dekoktion: {
      label: tr("Einmaisch-Dekoktion (63°/72°/78°)", "Single Decoction (63°/72°/78°)"),
      steps: [
        defaultStep({
          name: tr("Einmaischen / Maltoserast", "Mash-In / Maltose Rest"),
          step_type: "einmaischen",
          temp_c: 63,
          duration_min: 25,
          notes: tr("Restmaische rastet während Dekoktion weiter", "Main mash continues resting during decoction"),
        }),
        defaultStep({
          name: tr("Verzuckerung (Dickmaische)", "Saccharification (Thick Decoction)"),
          step_type: "dekoktion",
          temp_c: 72,
          duration_min: 20,
          decoction_rest_temp_c: 72,
          decoction_rest_min: 15,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          notes: tr("Jodprobe vor dem Abmaischen", "Iodine test before mash-out"),
        }),
        defaultStep({
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
        }),
      ],
    },
    dekoktion: {
      label: tr("Zweimaisch-Dekoktion (55°/64°/72°)", "Double Decoction (55°/64°/72°)"),
      steps: [
        defaultStep({
          name: tr("Einmaischen / Eiweißrast", "Mash-In / Protein Rest"),
          step_type: "einmaischen",
          temp_c: 55,
          duration_min: 10,
        }),
        defaultStep({
          name: tr("Maltoserast (Dickmaische)", "Maltose Rest (Thick Decoction)"),
          step_type: "dekoktion",
          temp_c: 64,
          duration_min: 25,
          decoction_rest_temp_c: 72,
          decoction_rest_min: 15,
          decoction_boil_min: 15,
          decoction_form: "dickmaische",
          notes: tr("Dickmaische 15 min bei 72 °C rasten, dann 15 min kochen", "Rest thick mash 15 min at 72 °C, then boil 15 min"),
        }),
        defaultStep({
          name: tr("Verzuckerung (Dünnmaische)", "Saccharification (Thin Decoction)"),
          step_type: "dekoktion",
          temp_c: 72,
          duration_min: 20,
          decoction_boil_min: 10,
          decoction_form: "duennmaische",
          notes: tr("Jodnormalität prüfen", "Check iodine conversion"),
        }),
        defaultStep({
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
        }),
      ],
    },
    dreimaisch_dekoktion: {
      label: tr("Dreimaisch-Dekoktion (35°/52°/64°/72°)", "Triple Decoction (35°/52°/64°/72°)"),
      steps: [
        defaultStep({
          name: tr("Einmaischen (Gummirast)", "Mash-In (Acid / Glucan Rest)"),
          step_type: "einmaischen",
          temp_c: 35,
          duration_min: 15,
          notes: tr("Klassisch Böhmisches Pils / Märzen", "Classic Bohemian Pilsner / Märzen"),
        }),
        defaultStep({
          name: tr("Eiweißrast (1. Dickmaische)", "Protein Rest (1st Thick Decoction)"),
          step_type: "dekoktion",
          temp_c: 52,
          duration_min: 15,
          decoction_rest_temp_c: 72,
          decoction_rest_min: 10,
          decoction_boil_min: 20,
          decoction_form: "dickmaische",
        }),
        defaultStep({
          name: tr("Maltoserast (2. Dickmaische)", "Maltose Rest (2nd Thick Decoction)"),
          step_type: "dekoktion",
          temp_c: 64,
          duration_min: 25,
          decoction_rest_temp_c: 72,
          decoction_rest_min: 15,
          decoction_boil_min: 20,
          decoction_form: "dickmaische",
        }),
        defaultStep({
          name: tr("Verzuckerung (Läutermaische)", "Saccharification (Liquid Decoction)"),
          step_type: "dekoktion",
          temp_c: 72,
          duration_min: 20,
          decoction_boil_min: 10,
          decoction_form: "laeutermaische",
          notes: tr("Jodprobe durchführen", "Perform iodine test"),
        }),
        defaultStep({
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
        }),
      ],
    },
  };
}

function getEnzymeZoneBadge(
  tempC: number,
  tr: (deText: string, enText: string) => string
): { label: string; className: string } {
  if (tempC >= 76) {
    return {
      label: tr("Abmaischen", "Mash-Out"),
      className:
        "bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-200/80 dark:border-rose-900/60",
    };
  }
  if (tempC >= 69.5) {
    return {
      label: tr("α-Amylase", "α-Amylase"),
      className:
        "bg-amber-100/90 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-200/80 dark:border-amber-900/60",
    };
  }
  if (tempC > 65.5) {
    return {
      label: tr("Kombirast (α+β)", "Single Inf. (α+β)"),
      className:
        "bg-teal-100/90 dark:bg-teal-950/70 text-teal-900 dark:text-teal-300 border-teal-200/80 dark:border-teal-900/60",
    };
  }
  if (tempC >= 59) {
    return {
      label: tr("β-Amylase", "β-Amylase"),
      className:
        "bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-900/60",
    };
  }
  if (tempC >= 44) {
    return {
      label: tr("Eiweiß / Glucan", "Protein / Glucan"),
      className:
        "bg-indigo-100/90 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-900/60",
    };
  }
  return {
    label: tr("Säure- / Gummirast", "Acid / Glucan"),
    className:
      "bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-300/70 dark:border-stone-700",
  };
}

interface Props<T extends BrewableEntity> {
  draft: T;
  onChange: (patch: Partial<T>) => void;
  readOnly?: boolean;
}

export function MashPlanTab<T extends BrewableEntity>({ draft, onChange, readOnly = false }: Props<T>) {
  const { dict, tr } = useI18n();
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [openMaltRows, setOpenMaltRows] = useState<Record<number, boolean>>({});
  const [openRampRows, setOpenRampRows] = useState<Record<number, boolean>>({});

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
  const hasActualVolumes = volumeTimeline.some((p) => p.actual_volume_l != null);

  const hasExplicitMaltSteps = draft.malts.some(
    (m) => m.mash_step_index !== null && m.mash_step_index !== undefined && m.mash_step_index > 0
  );

  const vesselLabel = (vessel: string) => {
    if (vessel === "maischebottich") return tr("Maischebottich", "Mash Tun");
    if (vessel === "sudpfanne") return tr("Sudpfanne", "Boil Kettle");
    return tr("Gärfass", "Fermenter");
  };

  const decoctionFormLabel = (form: DecoctionForm | string) => {
    if (form === "duennmaische") return tr("Dünnmaische", "Thin Mash");
    if (form === "laeutermaische") return tr("Läutermaische", "Liquid Mash");
    return tr("Dickmaische", "Thick Mash");
  };

  const moveStep = (fromIdx: number, toIdx: number) => {
    if (readOnly || fromIdx === toIdx || toIdx < 0 || toIdx >= draft.mash_steps.length) return;
    const copy = [...draft.mash_steps];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    onChange({ mash_steps: copy } as Partial<T>);
  };

  const addStep = (stepType: MashStepType) => {
    if (readOnly) return;
    const lastTemp = draft.mash_steps[draft.mash_steps.length - 1]?.temp_c ?? 63;
    const nextTemp =
      stepType === "dekoktion"
        ? Math.min(78, lastTemp < 64 ? 64 : lastTemp < 72 ? 72 : 78)
        : Math.min(78, lastTemp < 63 ? 63 : lastTemp < 72 ? 72 : 78);
    const nextStep =
      stepType === "dekoktion"
        ? defaultStep({
            name: tr("Dekoktionsrast", "Decoction Rest"),
            step_type: "dekoktion",
            temp_c: nextTemp,
            duration_min: 20,
            decoction_rest_temp_c: nextTemp < 72 ? 72 : null,
            decoction_rest_min: nextTemp < 72 ? 15 : null,
            decoction_boil_min: 15,
            decoction_form: nextTemp >= 72 ? "duennmaische" : "dickmaische",
          })
        : defaultStep({
            name: tr("Neue Rast", "New Rest"),
            step_type: stepType,
            temp_c: nextTemp,
            duration_min: 20,
          });
    onChange({ mash_steps: [...draft.mash_steps, nextStep] } as Partial<T>);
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

      {/* Water & Heating Parameters */}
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
            <Field
              label={tr("Verdampfung (L/h)", "Evaporation (L/h)")}
              hint={
                wb.evaporation_pct_per_h
                  ? `≈ ${formatNum(wb.evaporation_pct_per_h, 1)} %/h ${tr("v. Pfannevoll", "of pre-boil")}`
                  : undefined
              }
            >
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

          {/* Dynamic Mash Water Ratio Recommendation & Thickness Feedback */}
          {wb.recommended_mash_water_ratio_l_per_kg != null &&
            (wb.mash_thickness_status === "thick" ||
              Math.abs(wb.recommended_mash_water_ratio_l_per_kg - draft.mash_water_ratio_l_per_kg) >= 0.3) && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  wb.mash_thickness_status === "thick"
                    ? "border-amber-300 dark:border-amber-800 bg-amber-50/75 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200"
                    : "border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 text-stone-700 dark:text-stone-300"
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  {wb.mash_thickness_status === "thick" ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                  )}
                  <span>
                    {wb.mash_thickness_status === "thick" ? (
                      <>
                        <strong>
                          {tr("Maische sehr dick", "Mash quite thick")} (1 :{" "}
                          {formatNum(draft.mash_water_ratio_l_per_kg, 1)} L/kg):
                        </strong>{" "}
                        {tr(
                          `Für ${formatNum(draft.calculations.total_grain_kg, 1)} kg Schüttung und ${formatNum(draft.evaporation_rate_l_per_h, 1)} L/h Verdampfung empfiehlt sich ca. 1 : ${formatNum(wb.recommended_mash_water_ratio_l_per_kg, 1)} L/kg.`,
                          `For ${formatNum(draft.calculations.total_grain_kg, 1)} kg grain and ${formatNum(draft.evaporation_rate_l_per_h, 1)} L/h boil-off, approx. 1 : ${formatNum(wb.recommended_mash_water_ratio_l_per_kg, 1)} L/kg is recommended.`
                        )}
                      </>
                    ) : (
                      <>
                        <strong>{tr("Hauptguss-Richtwert", "Mash Ratio Suggestion")}:</strong>{" "}
                        {tr(
                          `Bei dieser Sudgröße & Verdampfung (${formatNum(wb.evaporation_pct_per_h ?? 0, 1)} %/h) liegt der Richtwert bei ca. 1 : ${formatNum(wb.recommended_mash_water_ratio_l_per_kg, 1)} L/kg.`,
                          `For this batch size & boil-off (${formatNum(wb.evaporation_pct_per_h ?? 0, 1)}%/h), suggested ratio is approx. 1 : ${formatNum(wb.recommended_mash_water_ratio_l_per_kg, 1)} L/kg.`
                        )}
                      </>
                    )}
                  </span>
                </div>
                {!readOnly && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onChange({
                        mash_water_ratio_l_per_kg: wb.recommended_mash_water_ratio_l_per_kg,
                      } as Partial<T>)
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {tr(
                      `1 : ${formatNum(wb.recommended_mash_water_ratio_l_per_kg, 1)} übernehmen`,
                      `Apply 1 : ${formatNum(wb.recommended_mash_water_ratio_l_per_kg, 1)}`
                    )}
                  </Button>
                )}
              </div>
            )}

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

      {/* Mash Schedule Editor — Auto 2-Column Swimlane when Decoction is active */}
      <Card>
        <CardHeader
          title={`${tr("Maischplan", "Mash Schedule")} (${draft.calculations.total_mash_time_min} ${tr(
            "min gesamt inkl. Aufheizen",
            "min total incl. heating"
          )})${hasDecoction ? ` · ${tr("Dekoktion (2-Gefäß-Ansicht)", "Decoction (2-Vessel View)")}` : ""}`}
          subtitle={
            hasDecoction
              ? tr(
                  "Zweispaltige Ansicht: Links Hauptmaische (Maischebottich), rechts parallele Teilmaische (Dekoktionspfanne) inkl. Abzug, Rast, Kochen & Rückführung",
                  "Two-column view: Main mash (mash tun) on the left, parallel partial mash (decoction kettle) on the right incl. pull, rest, boil & return"
                )
              : tr(
                  "Einmaischen, Temperaturrasten & Zubrühen – sobald ein Dekoktionsschritt gewählt wird, erscheint automatisch die parallele Teilmaische-Spalte",
                  "Mash-In, temperature rests & infusions — adding a decoction step automatically enables the parallel partial-mash column"
                )
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {hasDecoction && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 dark:bg-orange-950/70 border border-orange-200 dark:border-orange-800/80 px-2.5 py-1 text-[11px] font-semibold text-orange-800 dark:text-orange-300">
                  <Flame className="h-3 w-3" />
                  {tr("2-Gefäß-Ansicht", "2-Vessel View")}
                </span>
              )}
              <Select
                className="w-64 text-xs"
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
              <Button size="sm" variant="secondary" onClick={() => addStep("dekoktion")}>
                <Flame className="h-3.5 w-3.5 text-orange-600" />{" "}
                {tr("Dekoktion", "Decoction")}
              </Button>
              <Button size="sm" onClick={() => addStep("temperatur")}>
                <Plus className="h-3.5 w-3.5" /> {tr("Rast", "Rest")}
              </Button>
            </div>
          }
        />

        <div className="p-4 space-y-3">
          {/* Column Headers in 2-Vessel Decoction Mode */}
          {hasDecoction && (
            <div className="hidden lg:grid lg:grid-cols-12 gap-3 items-center px-1">
              <div className="lg:col-span-6 flex items-center justify-between rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                <span className="inline-flex items-center gap-1.5">
                  <Thermometer className="h-3.5 w-3.5" />
                  {tr("Hauptmaische (Maischebottich)", "Main Mash (Mash Tun)")}
                </span>
                <span className="font-normal normal-case tracking-normal text-amber-800/80 dark:text-amber-400/80">
                  {tr("Gesamtschüttung & Rasten", "Main rests & holding")}
                </span>
              </div>
              <div className="lg:col-span-1 text-center text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                ⇄
              </div>
              <div className="lg:col-span-5 flex items-center justify-between rounded-lg border border-orange-200/80 dark:border-orange-900/60 bg-orange-50/70 dark:bg-orange-950/30 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-orange-900 dark:text-orange-300">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5" />
                  {tr("Teilmaische (Dekoktionspfanne)", "Partial Mash (Decoction Kettle)")}
                </span>
                <span className="font-normal normal-case tracking-normal text-orange-800/80 dark:text-orange-400/80">
                  {tr("Ziehen · Rasten · Kochen", "Pull · Rest · Boil")}
                </span>
              </div>
            </div>
          )}

          {draft.mash_steps.map((s, idx) => {
            const comp = schedule[idx];
            const isDecoction = s.step_type === "dekoktion";
            const enzymeBadge = getEnzymeZoneBadge(s.temp_c, tr);
            const hasMaltData =
              s.grain_share_pct != null ||
              (comp != null && comp.added_grain_kg > 0) ||
              Boolean(openMaltRows[idx]);
            const hasCustomRamp = s.ramp_rate_c_per_min != null || Boolean(openRampRows[idx]);
            const returnTempMismatch =
              isDecoction &&
              comp?.estimated_return_temp_c != null &&
              Math.abs(comp.estimated_return_temp_c - s.temp_c) >= 1.5;

            const updateStep = (patch: Partial<MashStepItem>) => {
              if (readOnly) return;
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

            const mainCard = (
              <div
                draggable={!readOnly}
                onDragStart={() => {
                  if (!readOnly) setDragIdx(idx);
                }}
                onDragOver={(e) => {
                  if (!readOnly) e.preventDefault();
                }}
                onDrop={() => {
                  if (!readOnly && dragIdx !== null && dragIdx !== idx) {
                    moveStep(dragIdx, idx);
                    setDragIdx(null);
                  }
                }}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  isDecoction
                    ? "border-amber-200/90 dark:border-amber-800/70 bg-amber-50/25 dark:bg-stone-800/50"
                    : "border-stone-200/80 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40"
                }`}
              >
                {/* Step Header: Position, Name, Type, Reorder, Delete */}
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className={`flex items-center gap-1 text-stone-400 shrink-0 ${
                      readOnly ? "" : "cursor-grab"
                    }`}
                  >
                    <GripVertical className="h-4 w-4" />
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/80 text-xs font-bold text-amber-800 dark:text-amber-300">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="flex-1 min-w-[150px]">
                    <Input
                      value={s.name}
                      placeholder={tr("Name des Schritts", "Step name")}
                      onChange={(e) => updateStep({ name: e.target.value })}
                    />
                  </div>
                  <div className="w-full sm:w-44">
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
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${enzymeBadge.className}`}
                  >
                    {enzymeBadge.label}
                  </span>
                  {!readOnly && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        title={tr("Nach oben", "Move up")}
                        onClick={() => moveStep(idx, idx - 1)}
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-700 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.mash_steps.length - 1}
                        title={tr("Nach unten", "Move down")}
                        onClick={() => moveStep(idx, idx + 1)}
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-700 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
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
                  )}
                </div>

                {/* Step-Specific Main Mash Content */}
                {s.step_type === "einmaischen" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-3 py-2 text-amber-950 dark:text-amber-200 tabular-nums">
                      <Flame className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        {tr("Einmaischwasser:", "Strike water:")}{" "}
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
                      <span className="font-medium">{tr("Schüttung:", "Grain:")}</span>
                      {!hasExplicitMaltSteps && (
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            step="5"
                            min={0}
                            max={100}
                            placeholder="100"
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
                        </div>
                      )}
                      {comp && comp.added_grain_kg > 0 && (
                        <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                          {formatNum(comp.added_grain_kg, 2)} kg
                          {comp.added_malt_names.length > 0 && comp.added_malt_names.length <= 2
                            ? ` (${comp.added_malt_names.join(", ")})`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {s.step_type === "infusion" && (
                  <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/80 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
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
                )}

                {/* Decoction Holding Phase inside Main Mash */}
                {isDecoction && comp && (
                  <div className="rounded-lg border border-amber-200/80 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-950 dark:text-amber-200 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        {tr("Restmaische ruht im Bottich:", "Remaining mash holds in tun:")}
                      </span>
                      <span className="font-bold">
                        {comp.main_mash_remaining_l != null
                          ? `${formatNum(comp.main_mash_remaining_l, 1)} L`
                          : "–"}{" "}
                        @{" "}
                        {comp.main_mash_hold_temp_c != null
                          ? `${formatNum(comp.main_mash_hold_temp_c, 1)} °C`
                          : "–"}{" "}
                        · ~{comp.main_mash_hold_min ?? comp.ramp_min} min
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-900/75 dark:text-amber-300/80">
                      {tr(
                        "Nach Rückführung der kochenden Teilmaische steigt die Hauptmaische auf die Zielrast:",
                        "After returning the boiling decoction, main mash reaches the target rest:"
                      )}
                    </div>
                  </div>
                )}

                {returnTempMismatch && comp && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50/80 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-900 dark:text-rose-200">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      {tr(
                        `Abweichung bei manuellem Anteil: ${formatNum(comp.decoction_share_pct ?? 0, 0)} % Teilmaische ergeben ca. ${formatNum(comp.estimated_return_temp_c ?? 0, 1)} °C statt ${formatNum(s.temp_c, 1)} °C.`,
                        `Manual share mismatch: ${formatNum(comp.decoction_share_pct ?? 0, 0)}% pull yields approx. ${formatNum(comp.estimated_return_temp_c ?? 0, 1)} °C instead of ${formatNum(s.temp_c, 1)} °C.`
                      )}
                    </span>
                  </div>
                )}

                {/* Target Temperature, Rest Duration & Timeline Summary */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-stone-600 dark:text-stone-300">
                      {isDecoction
                        ? tr("Zielrast:", "Target rest:")
                        : tr("Temperatur:", "Temp.:")}
                    </span>
                    <div className="relative w-22">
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
                      {tr("Dauer:", "Duration:")}
                    </span>
                    <div className="relative w-22">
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
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2.5 py-1 text-stone-600 dark:text-stone-300 tabular-nums sm:ml-auto">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {isDecoction ? tr("Dek.", "Dec.") : tr("Heizen", "Ramp")}:{" "}
                      <strong>{comp.ramp_min}′</strong> ·{" "}
                      <strong>
                        {comp.start_min}–{comp.end_min} min
                      </strong>{" "}
                      · <strong>{formatNum(comp.mash_volume_l, 1)} L</strong>
                    </span>
                  )}
                </div>

                {/* Optional Progressive-Disclosure Controls (Late Malt Addition & Custom Ramp Rate) */}
                {(s.step_type !== "einmaischen" && hasMaltData) || hasCustomRamp ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {s.step_type !== "einmaischen" && hasMaltData && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2.5 py-1 text-stone-700 dark:text-stone-300">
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
                        {comp && comp.added_grain_kg > 0 && (
                          <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                            +{formatNum(comp.added_grain_kg, 2)} kg
                            {comp.added_malt_names.length > 0 && comp.added_malt_names.length <= 2
                              ? ` (${comp.added_malt_names.join(", ")})`
                              : ""}
                          </span>
                        )}
                        {isDecoction && (
                          <Select
                            className="w-32 py-0.5 text-[11px]"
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
                        )}
                      </div>
                    )}

                    {hasCustomRamp && s.step_type !== "einmaischen" && (
                      <div className="flex items-center gap-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2.5 py-1 text-stone-700 dark:text-stone-300">
                        <Thermometer className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                        <span>{tr("Heizrate:", "Ramp:")}</span>
                        <Input
                          type="number"
                          step="0.1"
                          min={0.1}
                          max={10}
                          placeholder={formatNum(draft.heating_rate_c_per_min, 1)}
                          className="w-14 py-0.5 text-xs"
                          value={s.ramp_rate_c_per_min ?? ""}
                          onChange={(e) =>
                            updateStep({
                              ramp_rate_c_per_min:
                                e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                        />
                        <span>°C/min</span>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Notes + Compact Optional Action Chips */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[180px]">
                    <Input
                      placeholder={tr(
                        "Notiz zur Rast (z. B. Jodprobe, Rührwerk, Läuterruhe)…",
                        "Rest note (e.g. iodine test, stir, vorlauf rest)…"
                      )}
                      className="w-full py-1 text-xs"
                      value={s.notes}
                      onChange={(e) => updateStep({ notes: e.target.value })}
                    />
                  </div>
                  {!readOnly && s.step_type !== "einmaischen" && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!hasMaltData && !hasExplicitMaltSteps && (
                        <button
                          type="button"
                          onClick={() => setOpenMaltRows((prev) => ({ ...prev, [idx]: true }))}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-stone-300 dark:border-stone-700 px-2 py-1 text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer"
                        >
                          <Wheat className="h-3 w-3" /> {tr("+ Malz", "+ Malt")}
                        </button>
                      )}
                      {!hasCustomRamp && s.step_type !== "infusion" && (
                        <button
                          type="button"
                          onClick={() => setOpenRampRows((prev) => ({ ...prev, [idx]: true }))}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-stone-300 dark:border-stone-700 px-2 py-1 text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer"
                        >
                          <Thermometer className="h-3 w-3" /> {tr("Heizrate", "Ramp")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );

            // Single-column layout (when no decoction step is active)
            if (!hasDecoction) {
              return <div key={idx}>{mainCard}</div>;
            }

            // Two-column synchronized swimlane row (Main Mash | Flow | Partial Decoction Mash)
            return (
              <div
                key={idx}
                className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3 items-stretch"
              >
                <div className="lg:col-span-6">{mainCard}</div>

                {/* Flow Connector Column */}
                <div className="hidden lg:flex lg:col-span-1 flex-col items-center justify-center">
                  {isDecoction ? (
                    <div className="flex h-full flex-col items-center justify-between py-5 text-orange-600 dark:text-orange-400">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/80 border border-orange-200 dark:border-orange-800">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-[10px] font-semibold">
                          {tr("Abzug", "Pull")}
                        </span>
                      </div>
                      <div className="w-px flex-1 my-1.5 border-l-2 border-dashed border-orange-300/80 dark:border-orange-800/80" />
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300">
                          <CornerDownLeft className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {tr("Zurück", "Return")}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-full w-px border-l border-dashed border-stone-200 dark:border-stone-800" />
                  )}
                </div>

                {/* Right Column: Partial Mash / Decoction Kettle */}
                <div className="lg:col-span-5 flex flex-col">
                  {isDecoction ? (
                    <div className="flex-1 rounded-xl border-2 border-orange-200/90 dark:border-orange-800/80 bg-orange-50/45 dark:bg-orange-950/25 p-4 space-y-2.5 text-xs">
                      {/* Mobile Vessel Header */}
                      <div className="flex items-center justify-between gap-2 pb-1 border-b border-orange-200/70 dark:border-orange-900/60">
                        <span className="inline-flex items-center gap-1.5 font-bold text-orange-900 dark:text-orange-200">
                          <Flame className="h-3.5 w-3.5 text-orange-600" />
                          {tr("Teilmaische (Dekoktionspfanne)", "Partial Mash (Decoction Kettle)")}
                        </span>
                        {comp?.decoction_volume_l != null && (
                          <span className="rounded-full bg-orange-200/80 dark:bg-orange-900/70 px-2 py-0.5 font-bold tabular-nums text-orange-950 dark:text-orange-100">
                            {formatNum(comp.decoction_volume_l, 1)} L ({formatNum(comp.decoction_share_pct ?? 0, 0)} %)
                          </span>
                        )}
                      </div>

                      {/* 1. Pull Partial Mash */}
                      <div className="rounded-lg bg-white/85 dark:bg-stone-900/70 border border-orange-200/70 dark:border-orange-900/60 px-3 py-2 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-orange-950 dark:text-orange-200">
                            {tr("1. Ziehen:", "1. Pull:")}
                          </span>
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
                          <div className="flex items-center gap-1 ml-auto">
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
                            <span className="text-stone-500">%</span>
                          </div>
                        </div>
                        {comp && comp.added_grain_kg > 0 && s.malt_target === "teilmaische" && (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                            <Wheat className="h-3 w-3 shrink-0" />
                            {tr("Malzzugabe in Teilmaische:", "Malt into decoction:")} +
                            {formatNum(comp.added_grain_kg, 2)} kg
                          </div>
                        )}
                      </div>

                      {/* 2. Optional Partial Mash Rest */}
                      <div className="rounded-lg bg-white/85 dark:bg-stone-900/70 border border-orange-200/70 dark:border-orange-900/60 px-3 py-2 flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-orange-950 dark:text-orange-200">
                          {tr("2. Rast (opt.):", "2. Rest (opt.):")}
                        </span>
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
                          <span className="text-stone-500">°C</span>
                        </div>
                        <span className="text-stone-400">/</span>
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
                          <span className="text-stone-500">min</span>
                        </div>
                        {comp?.decoction_ramp_to_rest_min != null && (
                          <span className="ml-auto text-[11px] text-stone-500 tabular-nums">
                            +{comp.decoction_ramp_to_rest_min}′ {tr("Heizen", "ramp")}
                          </span>
                        )}
                      </div>

                      {/* 3. Boil Partial Mash */}
                      <div className="rounded-lg bg-white/85 dark:bg-stone-900/70 border border-orange-200/70 dark:border-orange-900/60 px-3 py-2 flex flex-wrap items-center gap-2">
                        <Flame className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                        <span className="font-semibold text-orange-950 dark:text-orange-200">
                          {tr("3. Kochen (100 °C):", "3. Boil (100 °C):")}
                        </span>
                        <Input
                          type="number"
                          className="w-14 py-0.5 text-xs"
                          value={s.decoction_boil_min ?? 15}
                          onChange={(e) =>
                            updateStep({ decoction_boil_min: Number(e.target.value) })
                          }
                        />
                        <span className="text-stone-500">min</span>
                        <span className="ml-auto text-[11px] text-stone-500 tabular-nums">
                          {comp?.decoction_ramp_to_boil_min != null
                            ? `+${comp.decoction_ramp_to_boil_min}′ ${tr("Aufk.", "boil-up")}`
                            : ""}
                          {(comp?.decoction_evaporation_l ?? 0) > 0
                            ? ` · −${formatNum(comp?.decoction_evaporation_l ?? 0, 2)} L`
                            : ""}
                        </span>
                      </div>

                      {/* 4. Return to Main Mash Footer */}
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-medium text-orange-900 dark:text-orange-300 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CornerDownLeft className="h-3.5 w-3.5 shrink-0" />
                          {tr(
                            `${decoctionFormLabel(s.decoction_form ?? "dickmaische")} kochend zurückbrühen`,
                            `Return boiling ${decoctionFormLabel(s.decoction_form ?? "dickmaische").toLowerCase()}`
                          )}
                        </span>
                        <span className="font-bold">
                          → {formatNum(comp?.estimated_return_temp_c ?? s.temp_c, 1)} °C
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="hidden lg:flex flex-1 items-center justify-center rounded-xl border border-dashed border-stone-200/90 dark:border-stone-800 bg-stone-50/30 dark:bg-stone-900/20 px-4 text-xs text-stone-400">
                      {!readOnly && s.step_type !== "einmaischen" ? (
                        <button
                          type="button"
                          onClick={() => updateStep({ step_type: "dekoktion" })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-stone-300 dark:border-stone-700 px-3 py-1.5 text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:border-orange-400 hover:bg-orange-50/50 dark:hover:bg-orange-950/30 hover:text-orange-700 dark:hover:text-orange-300 transition-colors cursor-pointer"
                        >
                          <Flame className="h-3.5 w-3.5" />
                          {tr("Schritt als Dekoktion ausführen", "Run step as decoction")}
                        </button>
                      ) : (
                        <span className="text-[11px] opacity-70">
                          {tr("Dekoktionspfanne im Leerlauf", "Decoction kettle idle")}
                        </span>
                      )}
                    </div>
                  )}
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
                to="/anlagen"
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
                {hasActualVolumes && (
                  <Line
                    yAxisId="vol"
                    type="monotone"
                    dataKey="actual_volume_l"
                    name={tr("Ist-Volumen gemessen (L)", "Actual Measured (L)")}
                    stroke="#e11d48"
                    strokeWidth={2.5}
                    strokeDasharray="5 3"
                    dot={{ r: 5, fill: "#e11d48" }}
                    connectNulls
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Batch Gauging / Dipstick Table */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-3 py-2">{tr("Zeit", "Time")}</th>
                  <th className="px-3 py-2">{tr("Brauschritt", "Phase")}</th>
                  <th className="px-3 py-2">{tr("Gefäß", "Vessel")}</th>
                  <th className="px-3 py-2 text-right">{tr("Temp.", "Temp.")}</th>
                  <th className="px-3 py-2 text-right">{tr("Volumen", "Volume")}</th>
                  {hasActualVolumes && (
                    <th className="px-3 py-2 text-right">{tr("Ist gemessen", "Actual")}</th>
                  )}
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
                    {hasActualVolumes && (
                      <td className="px-3 py-2 text-right font-bold text-rose-700 dark:text-rose-400">
                        {pt.actual_volume_l != null ? `${formatNum(pt.actual_volume_l, 1)} L` : "–"}
                      </td>
                    )}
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

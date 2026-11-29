import { useState } from "react";
import { GripVertical, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BrewableEntity, MashStepItem, MashStepType } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Button, Card, CardHeader, Field, Input, KpiTile, Select } from "../ui/primitives";

function buildMashPresets(
  tr: (deText: string, enText: string) => string
): Record<string, { label: string; mashIn: number; steps: MashStepItem[] }> {
  return {
    kombirast: {
      label: tr("Kombirast (67 °C)", "Single Infusion (67 °C)"),
      mashIn: 67,
      steps: [
        {
          name: tr("Einmaischen", "Mash-In"),
          step_type: "einmaischen",
          temp_c: 67,
          duration_min: 0,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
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
          notes: tr("15 min Läuterruhe", "15 min vorlauf rest"),
        },
      ],
    },
    hochkurz: {
      label: tr("Hochkurzmaische (63°/72°/78°)", "Hochkurz Step Mash (63°/72°/78°)"),
      mashIn: 63,
      steps: [
        {
          name: tr("Einmaischen", "Mash-In"),
          step_type: "einmaischen",
          temp_c: 63,
          duration_min: 0,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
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
          notes: tr("Vergärbare Zucker", "Fermentable sugars"),
        },
        {
          name: tr("Verzuckerungsrast", "Saccharification Rest"),
          step_type: "temperatur",
          temp_c: 72,
          duration_min: 20,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          notes: tr("Jodprobe durchführen", "Perform iodine test"),
        },
        {
          name: tr("Abmaischen", "Mash-Out"),
          step_type: "temperatur",
          temp_c: 78,
          duration_min: 5,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          notes: "",
        },
      ],
    },
    weizen_infusion: {
      label: tr("Weißbier + Infusion (45°/63°/72°)", "Wheat Beer + Infusion (45°/63°/72°)"),
      mashIn: 45,
      steps: [
        {
          name: tr("Ferulasäurerast", "Ferulic Acid Rest"),
          step_type: "einmaischen",
          temp_c: 45,
          duration_min: 15,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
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
          notes: "",
        },
      ],
    },
    dekoktion: {
      label: tr("Einmaisch-Dekoktion (55°/64°/72°)", "Decoction Mash (55°/64°/72°)"),
      mashIn: 55,
      steps: [
        {
          name: tr("Einmaischen / Eiweißrast", "Mash-In / Protein Rest"),
          step_type: "einmaischen",
          temp_c: 55,
          duration_min: 10,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          notes: "",
        },
        {
          name: tr("Maltoserast (Dickmaische)", "Maltose Rest (Thick Decoction)"),
          step_type: "dekoktion",
          temp_c: 64,
          duration_min: 30,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 15,
          notes: tr("Dickmaische 15 min kochen", "Boil thick mash for 15 min"),
        },
        {
          name: tr("Verzuckerung (Dünnmaische)", "Saccharification (Thin Decoction)"),
          step_type: "dekoktion",
          temp_c: 72,
          duration_min: 20,
          ramp_rate_c_per_min: null,
          infusion_water_temp_c: 98,
          decoction_boil_min: 10,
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
  const mashPresets = buildMashPresets(tr);

  const chartPoints: Array<{ min: number; temp: number; label: string }> = [
    { min: 0, temp: draft.mash_in_target_temp_c, label: tr("Start", "Start") },
  ];
  for (const s of schedule) {
    chartPoints.push({ min: s.start_min, temp: s.temp_c, label: `${s.name} (${tr("Start", "Start")})` });
    chartPoints.push({ min: s.end_min, temp: s.temp_c, label: `${s.name} (${tr("Ende", "End")})` });
  }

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
          sub={`${tr("Ziel", "Target")} ${formatNum(draft.mash_in_target_temp_c, 0)} °C`}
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

      {/* Water & Equipment Parameters */}
      <Card>
        <CardHeader
          title={tr("Einmaisch-, Vorlagewasser- & Aufheizparameter", "Mash-In, Underlet & Heating Parameters")}
          subtitle={tr(
            "Vorlagewasser im Läuterbottich wird automatisch vom Nachguss abgezogen",
            "Underlet water in the lauter tun is automatically subtracted from sparge water"
          )}
        />
        <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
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
          <Field label={tr("Einmaisch-Ziel (°C)", "Mash-In Target (°C)")}>
            <Input
              type="number"
              step="0.5"
              value={draft.mash_in_target_temp_c}
              onChange={(e) =>
                onChange({ mash_in_target_temp_c: Number(e.target.value) } as Partial<T>)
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
      </Card>

      {/* Advanced Rest Editor + Presets */}
      <Card>
        <CardHeader
          title={`${tr("Maischplan", "Mash Schedule")} (${draft.calculations.total_mash_time_min} ${tr(
            "min gesamt inkl. Aufheizen",
            "min total incl. heating"
          )})`}
          subtitle={tr(
            "Unterstützt Direktbeheizung, Infusion (berechnet Zubrüh-Liter) & Dekoktion (berechnet Teilmaische)",
            "Supports direct heat, infusion (calculates boiling water volume) & decoction (calculates pull volume)"
          )}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="w-56 text-xs"
                value=""
                onChange={(e) => {
                  const preset = mashPresets[e.target.value];
                  if (preset) {
                    onChange({
                      mash_in_target_temp_c: preset.mashIn,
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
                        decoction_boil_min: 15,
                        notes: "",
                      },
                    ],
                  } as Partial<T>)
                }
              >
                <Plus className="h-3.5 w-3.5" /> {tr("Rast", "Rest")}
              </Button>
            </div>
          }
        />
        <div className="p-4 space-y-3">
          {draft.mash_steps.map((s, idx) => {
            const comp = schedule[idx];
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
                className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40 p-3.5 space-y-2.5"
              >
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-1 flex items-center gap-1 text-stone-400 cursor-grab">
                    <GripVertical className="h-4 w-4" />
                    <span className="text-xs font-bold text-amber-700">{idx + 1}.</span>
                  </div>
                  <div className="col-span-3">
                    <Input
                      value={s.name}
                      onChange={(e) => {
                        const upd = [...draft.mash_steps];
                        upd[idx] = { ...s, name: e.target.value };
                        onChange({ mash_steps: upd } as Partial<T>);
                      }}
                    />
                  </div>
                  <div className="col-span-3">
                    <Select
                      value={s.step_type}
                      onChange={(e) => {
                        const upd = [...draft.mash_steps];
                        upd[idx] = { ...s, step_type: e.target.value as MashStepType };
                        onChange({ mash_steps: upd } as Partial<T>);
                      }}
                    >
                      {Object.entries(dict.mashStepType).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.5"
                        value={s.temp_c}
                        onChange={(e) => {
                          const upd = [...draft.mash_steps];
                          upd[idx] = { ...s, temp_c: Number(e.target.value) };
                          onChange({ mash_steps: upd } as Partial<T>);
                        }}
                      />
                      <span className="pointer-events-none absolute right-2.5 top-2 text-xs text-stone-400">
                        °C
                      </span>
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="relative">
                      <Input
                        type="number"
                        step="5"
                        value={s.duration_min}
                        onChange={(e) => {
                          const upd = [...draft.mash_steps];
                          upd[idx] = { ...s, duration_min: Number(e.target.value) };
                          onChange({ mash_steps: upd } as Partial<T>);
                        }}
                      />
                      <span className="pointer-events-none absolute right-2.5 top-2 text-xs text-stone-400">
                        min
                      </span>
                    </div>
                  </div>
                  <div className="col-span-1 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onChange({
                          mash_steps: draft.mash_steps.filter((_, i) => i !== idx),
                        } as Partial<T>)
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>

                {/* Advanced rest details by step type */}
                <div className="flex flex-wrap items-center gap-3 pl-8 text-xs">
                  {s.step_type === "infusion" && (
                    <div className="flex items-center gap-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-2.5 py-1 text-sky-900 dark:text-sky-200">
                      <span>{tr("Zubrüh-Temp.:", "Infusion temp.:")}</span>
                      <Input
                        type="number"
                        className="w-16 py-0.5 text-xs"
                        value={s.infusion_water_temp_c ?? 98}
                        onChange={(e) => {
                          const upd = [...draft.mash_steps];
                          upd[idx] = { ...s, infusion_water_temp_c: Number(e.target.value) };
                          onChange({ mash_steps: upd } as Partial<T>);
                        }}
                      />
                      <span>°C</span>
                      {comp?.infusion_water_l !== null && comp?.infusion_water_l !== undefined && (
                        <strong className="ml-1 tabular-nums">
                          → +{formatNum(comp.infusion_water_l, 1)} L{" "}
                          {tr("Wasser zubrühen", "water to infuse")}
                        </strong>
                      )}
                    </div>
                  )}

                  {s.step_type === "dekoktion" && (
                    <div className="flex items-center gap-2 rounded-lg bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 px-2.5 py-1 text-orange-900 dark:text-orange-200">
                      <span>{tr("Kochzeit Teilmaische:", "Decoction boil time:")}</span>
                      <Input
                        type="number"
                        className="w-16 py-0.5 text-xs"
                        value={s.decoction_boil_min ?? 15}
                        onChange={(e) => {
                          const upd = [...draft.mash_steps];
                          upd[idx] = { ...s, decoction_boil_min: Number(e.target.value) };
                          onChange({ mash_steps: upd } as Partial<T>);
                        }}
                      />
                      <span>min</span>
                      {comp?.decoction_volume_l !== null && comp?.decoction_volume_l !== undefined && (
                        <strong className="ml-1 tabular-nums">
                          → {formatNum(comp.decoction_volume_l, 1)} L ({formatNum(comp.decoction_share_pct, 0)} %){" "}
                          {tr("ziehen", "pull")}
                        </strong>
                      )}
                    </div>
                  )}

                  {comp && (
                    <span className="inline-flex items-center gap-1 rounded bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2 py-1 text-stone-600 dark:text-stone-300 tabular-nums">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      {tr("Aufheizen", "Ramp")}: {comp.ramp_min} min · {tr("Rast", "Rest")}: {comp.start_min}–
                      {comp.end_min} min
                    </span>
                  )}

                  <Input
                    placeholder={tr(
                      "Notiz zur Rast (z. B. Jodprobe, Rührwerk)…",
                      "Rest note (e.g. iodine test, stir)…"
                    )}
                    className="flex-1 min-w-[200px] py-1 text-xs"
                    value={s.notes}
                    onChange={(e) => {
                      const upd = [...draft.mash_steps];
                      upd[idx] = { ...s, notes: e.target.value };
                      onChange({ mash_steps: upd } as Partial<T>);
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Mash Profile Chart */}
      <Card>
        <CardHeader
          title={tr("Temperaturverlauf (Maischprofil)", "Temperature Profile (Mash Curve)")}
          subtitle={tr(
            "Exakte Zeitachse inkl. Aufheizrampen und Dekoktionszeiten",
            "Exact timeline including heating ramps and decoction steps"
          )}
        />
        <div className="p-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartPoints}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
              <XAxis dataKey="min" unit=" min" tick={{ fontSize: 12 }} />
              <YAxis domain={[35, 85]} unit=" °C" tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(v: number) => [`${v} °C`, tr("Temperatur", "Temperature")]}
                labelFormatter={(m, payload) =>
                  `${m} min · ${payload?.[0]?.payload?.label ?? ""}`
                }
              />
              <Area
                type="linear"
                dataKey="temp"
                stroke="#d97706"
                strokeWidth={2.5}
                fill="#fef3c7"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

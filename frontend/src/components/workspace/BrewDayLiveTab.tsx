import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Flame,
  PackageMinus,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
} from "lucide-react";
import { useDeductInventory } from "../../api/hooks";
import type { BrewDetail } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Button, Card, CardHeader, Field, Input, KpiTile } from "../ui/primitives";

interface Props {
  draft: BrewDetail;
  onChange: (patch: Partial<BrewDetail>) => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // ignore audio errors if browser blocks autoplay
  }
}

export function BrewDayLiveTab({ draft, onChange }: Props) {
  const { dict, tr } = useI18n();
  const deduct = useDeductInventory(draft.id);
  const calc = draft.calculations;
  const wb = calc.water_balance;

  // Persisted checklist from JSON
  const checklist: Record<string, boolean> = useMemo(() => {
    try {
      return JSON.parse(draft.live_checklist_json || "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [draft.live_checklist_json]);

  const toggleCheck = (key: string) => {
    const next = { ...checklist, [key]: !checklist[key] };
    onChange({ live_checklist_json: JSON.stringify(next) });
  };

  const decoctionFormLabel = (form: string | undefined) => {
    if (form === "duennmaische") return tr("Dünnmaische", "Thin Mash");
    if (form === "laeutermaische") return tr("Läutermaische", "Liquid Mash");
    return tr("Dickmaische", "Thick Mash");
  };

  // Interactive mash & boil timer (incl. decoction partial-mash rest & boil phases)
  const phases = useMemo(() => {
    const list: Array<{ id: string; title: string; subtitle: string; durationSec: number; isBoil?: boolean }> = [];
    calc.mash_schedule.forEach((step, idx) => {
      if (step.step_type === "dekoktion") {
        const formLbl = decoctionFormLabel(step.decoction_form);
        const volStr = step.decoction_volume_l ? `${formatNum(step.decoction_volume_l, 1)} L ` : "";
        if (step.decoction_rest_min && step.decoction_rest_min > 0 && step.decoction_rest_temp_c) {
          list.push({
            id: `mash-${idx}-dec-rest`,
            title: `${tr("Teilmaische-Rast", "Decoction Rest")}: ${step.name}`,
            subtitle: `${volStr}${formLbl} · ${formatNum(step.decoction_rest_temp_c, 1)} °C`,
            durationSec: step.decoction_rest_min * 60,
          });
        }
        if (step.decoction_boil_min && step.decoction_boil_min > 0) {
          list.push({
            id: `mash-${idx}-dec-boil`,
            title: `${tr("Teilmaische kochen", "Decoction Boil")}: ${step.name}`,
            subtitle: `${volStr}${formLbl} · 100 °C (${tr("danach zurückbrühen", "return to main mash")})`,
            durationSec: step.decoction_boil_min * 60,
          });
        }
      }
      if (step.duration_min > 0) {
        list.push({
          id: `mash-${idx}`,
          title: `${tr("Maischen", "Mash")}: ${step.name}`,
          subtitle: `${formatNum(step.temp_c, 1)} °C · ${dict.mashStepType[step.step_type] ?? step.step_type}`,
          durationSec: step.duration_min * 60,
        });
      }
    });
    if (draft.boil_time_min > 0) {
      list.push({
        id: "boil",
        title: `${tr("Würzekochen", "Wort Boil")} (${draft.boil_time_min} min)`,
        subtitle: tr("Hopfengaben gemäß Restzeit-Countdown", "Hop additions according to remaining countdown"),
        durationSec: draft.boil_time_min * 60,
        isBoil: true,
      });
    }
    if (draft.whirlpool_isomerization_min > 0) {
      list.push({
        id: "whirlpool",
        title: tr("Whirlpool / Nachisomerisierung", "Whirlpool / Steep"),
        subtitle: tr("Bei < 80 °C Whirlpool-Hopfen geben", "Add whirlpool hops below 80 °C"),
        durationSec: Math.round(draft.whirlpool_isomerization_min * 60),
      });
    }
    return list;
  }, [calc.mash_schedule, draft.boil_time_min, draft.whirlpool_isomerization_min, dict, tr]);

  const [phaseIdx, setPhaseIdx] = useState(0);
  const currentPhase = phases[phaseIdx] ?? phases[0];
  const [remainingSec, setRemainingSec] = useState(currentPhase?.durationSec ?? 0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!currentPhase) return;
    setRemainingSec(currentPhase.durationSec);
    setRunning(false);
  }, [phaseIdx, currentPhase?.id]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Next upcoming hop addition during boil
  const boilHops = draft.hops
    .map((h, idx) => ({
      ...h,
      amount_g: calc.hops[idx]?.amount_g ?? h.amount_g,
    }))
    .filter((h) => h.addition_stage === "kochen")
    .sort((a, b) => b.boil_time_min - a.boil_time_min);

  const nextBoilHop = currentPhase?.isBoil
    ? boilHops.find((h) => h.boil_time_min * 60 <= remainingSec)
    : undefined;

  const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

  return (
    <div className="space-y-6">
      {/* Live Timer Banner */}
      {currentPhase && (
        <Card className="border-amber-300 dark:border-amber-800 bg-gradient-to-r from-amber-50/80 via-white to-orange-50/60 dark:from-amber-950/50 dark:via-stone-900 dark:to-orange-950/40">
          <div className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <Timer className="h-4 w-4" />
                {tr("Brautag Live-Timer", "Brew Day Live Timer")} · {tr("Schritt", "Step")} {phaseIdx + 1} /{" "}
                {phases.length}
              </div>
              <div className="text-lg font-bold text-stone-900 dark:text-stone-100">{currentPhase.title}</div>
              <div className="text-xs text-stone-600 dark:text-stone-400">{currentPhase.subtitle}</div>
              {nextBoilHop && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-3 py-1 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                  <Flame className="h-3.5 w-3.5" />
                  {tr("Nächste Hopfengabe bei", "Next hop addition at")} {nextBoilHop.boil_time_min}{" "}
                  {tr("min Restzeit:", "min remaining:")} {formatNum(nextBoilHop.amount_g, 0)} g{" "}
                  {nextBoilHop.name}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="text-4xl sm:text-5xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
                {formatClock(remainingSec)}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  onClick={() => {
                    if (draft.status === "geplant") {
                      onChange({
                        status: "brautag",
                        brewed_at: draft.brewed_at ?? new Date().toISOString(),
                      });
                    }
                    setRunning((r) => !r);
                  }}
                >
                  {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {running ? tr("Pause", "Pause") : tr("Start", "Start")}
                </Button>
                <Button
                  variant="secondary"
                  title={tr("Timer zurücksetzen", "Reset timer")}
                  onClick={() => {
                    setRunning(false);
                    setRemainingSec(currentPhase.durationSec);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <Button
                  variant="secondary"
                  title={tr("Nächster Schritt", "Next step")}
                  disabled={phaseIdx >= phases.length - 1}
                  onClick={() => setPhaseIdx((i) => Math.min(phases.length - 1, i + 1))}
                >
                  <SkipForward className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          {/* Quick Phase Pills */}
          <div className="flex flex-wrap gap-1.5 border-t border-amber-200/60 dark:border-amber-900/60 px-5 py-2.5 bg-white/60 dark:bg-stone-900/60">
            {phases.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhaseIdx(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  idx === phaseIdx
                    ? "bg-amber-600 text-white"
                    : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
                }`}
              >
                {idx + 1}. {p.title}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Target vs Actual KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiTile
          label={tr("Ist-Sudhausausbeute", "Actual Efficiency")}
          value={
            calc.actual_efficiency_pct !== null
              ? `${formatNum(calc.actual_efficiency_pct, 1)} %`
              : "–"
          }
          sub={`${tr("Ziel", "Target")}: ${formatNum(draft.mash_efficiency_pct, 1)} %`}
        />
        <KpiTile
          label={tr("Gemessene Stammwürze", "Measured OG")}
          value={
            draft.measured_og_plato !== null ? `${formatNum(draft.measured_og_plato, 1)} °P` : "–"
          }
          sub={`${tr("Ziel", "Target")}: ${formatNum(calc.og_plato, 1)} °P`}
        />
        <KpiTile
          label={tr("Ausschlagmenge (Ist)", "Batch Volume (Actual)")}
          value={
            draft.measured_post_boil_volume_l !== null
              ? `${formatNum(draft.measured_post_boil_volume_l, 1)} L`
              : "–"
          }
          sub={`${tr("Ziel", "Target")}: ${formatNum(draft.target_volume_l, 1)} L`}
        />
        <KpiTile
          label={tr("Rohstofflager", "Inventory")}
          value={draft.inventory_deducted ? tr("Abgezogen", "Deducted") : tr("Offen", "Pending")}
          sub={
            draft.inventory_deducted
              ? tr("Bestand gebucht", "Stock deducted")
              : tr("Noch nicht abgebucht", "Not deducted yet")
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive brew day checklist */}
        <Card className="lg:col-span-5">
          <CardHeader
            title={tr("Live-Checkliste am Brautag", "Brew Day Live Checklist")}
            subtitle={tr(
              "Abgehakte Schritte werden automatisch im Sud gespeichert",
              "Checked steps are saved automatically to the brew"
            )}
          />
          <div className="p-4 space-y-2 text-sm">
            {[
              {
                key: "water_prep",
                label: tr(
                  `Hauptguss ${formatNum(wb.mash_water_l, 1)} L auf ${formatNum(wb.strike_temp_c, 1)} °C vorheizen`,
                  `Heat mash water ${formatNum(wb.mash_water_l, 1)} L to ${formatNum(wb.strike_temp_c, 1)} °C`
                ),
              },
              ...(wb.underlet_water_l > 0
                ? [
                    {
                      key: "underlet",
                      label: tr(
                        `Vorlagewasser ${formatNum(wb.underlet_water_l, 1)} L im Läuterbottich vorlegen`,
                        `Add ${formatNum(wb.underlet_water_l, 1)} L underlet water to lauter tun`
                      ),
                    },
                  ]
                : []),
              ...calc.mash_schedule.flatMap((s, idx) => {
                if (s.step_type === "dekoktion") {
                  const formLbl = decoctionFormLabel(s.decoction_form);
                  const restPart =
                    s.decoction_rest_min && s.decoction_rest_temp_c
                      ? ` · ${tr("Rast", "Rest")} ${formatNum(s.decoction_rest_temp_c, 0)} °C (${s.decoction_rest_min} min)`
                      : "";
                  const boilPart = s.decoction_boil_min
                    ? ` · ${s.decoction_boil_min} min ${tr("kochen", "boil")}`
                    : "";
                  return [
                    {
                      key: `mash_${idx}_dec`,
                      label: `${tr("Teilmaische", "Decoction")} ${idx + 1}: ${formatNum(s.decoction_volume_l ?? 0, 1)} L ${formLbl} (${formatNum(s.decoction_share_pct ?? 0, 0)} %) ${tr("ziehen", "pull")}${restPart}${boilPart}`,
                    },
                    {
                      key: `mash_${idx}`,
                      label: `${tr("Rast", "Rest")} ${idx + 1} (${tr("Zurückbrühen", "Return")}): ${s.name} – ${formatNum(s.temp_c, 1)} °C (${s.duration_min} min)`,
                    },
                  ];
                }
                return [
                  {
                    key: `mash_${idx}`,
                    label: `${tr("Rast", "Rest")} ${idx + 1}: ${s.name} – ${formatNum(s.temp_c, 1)} °C (${
                      s.duration_min
                    } min)${
                      s.infusion_water_l
                        ? ` · +${formatNum(s.infusion_water_l, 1)} L ${tr("Zubrühen", "infusion")}`
                        : ""
                    }`,
                  },
                ];
              }),
              {
                key: "iodine",
                label: tr("Jodprobe (jodnormal) durchgeführt", "Iodine conversion test passed"),
              },
              {
                key: "sparge",
                label: tr(
                  `Abläutern mit ${formatNum(wb.sparge_water_l, 1)} L Nachguss (~78 °C) → Pfannevoll ${formatNum(wb.pre_boil_volume_l, 1)} L`,
                  `Lauter & sparge with ${formatNum(wb.sparge_water_l, 1)} L (~78 °C) → Pre-boil ${formatNum(wb.pre_boil_volume_l, 1)} L`
                ),
              },
              ...draft.hops.map((h, idx) => ({
                key: `hop_${idx}`,
                label: `${tr("Hopfen", "Hop")} (${dict.hopStage[h.addition_stage]}): ${formatNum(
                  calc.hops[idx]?.amount_g ?? h.amount_g,
                  0
                )} g ${h.name}${h.addition_stage === "kochen" ? ` (${h.boil_time_min} min)` : ""}`,
              })),
              {
                key: "pitch",
                label: tr(
                  "Auf Anstelltemperatur kühlen, Stammwürze messen & Hefe anstellen",
                  "Chill to pitching temperature, measure OG & pitch yeast"
                ),
              },
            ].map((item) => {
              const checked = Boolean(checklist[item.key]);
              return (
                <label
                  key={item.key}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                    checked
                      ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/40 text-stone-500 dark:text-stone-400 line-through"
                      : "border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950 hover:bg-stone-50 dark:hover:bg-stone-800/60 text-stone-800 dark:text-stone-200"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheck(item.key)}
                    className="mt-1 accent-emerald-600"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        </Card>

        {/* Live measurement logging */}
        <Card className="lg:col-span-7">
          <CardHeader
            title={tr("Braudaten live erfassen", "Log Brew Day Measurements")}
            subtitle={tr(
              "Jeder eingetragene Messwert wird automatisch gespeichert",
              "Every entered reading is saved automatically"
            )}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {!["gaerung", "reifung", "abgefuellt", "verbraucht"].includes(draft.status) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onChange({
                        status: "gaerung",
                        brewed_at: draft.brewed_at ?? new Date().toISOString(),
                      })
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {tr("In Gärung übergeben", "Move to Fermentation")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={draft.inventory_deducted ? "secondary" : "primary"}
                  disabled={draft.inventory_deducted || deduct.isPending}
                  onClick={() => deduct.mutate()}
                >
                  <PackageMinus className="h-3.5 w-3.5" />
                  {draft.inventory_deducted
                    ? tr("Lager gebucht", "Stock Deducted")
                    : tr("Rohstoffe abbuchen", "Deduct Inventory")}
                </Button>
              </div>
            }
          />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Field label={tr("Braudatum", "Brew Date")}>
                <Input
                  type="date"
                  value={toDateInput(draft.brewed_at)}
                  onChange={(e) =>
                    onChange({
                      brewed_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Pfannevoll gemessen (L)", "Measured Pre-Boil (L)")}>
                <Input
                  type="number"
                  step="0.1"
                  placeholder={formatNum(wb.pre_boil_volume_l, 1)}
                  value={draft.measured_pre_boil_volume_l ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_pre_boil_volume_l: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Stammwürze vor Kochen (°P)", "Pre-Boil Gravity (°P)")}>
                <Input
                  type="number"
                  step="0.1"
                  value={draft.measured_pre_boil_plato ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_pre_boil_plato: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Gemessener Maische-pH", "Measured Mash pH")}>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="5.40"
                  value={draft.measured_mash_ph ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_mash_ph: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Ausschlagmenge kalt (L)", "Post-Boil Cold Volume (L)")}>
                <Input
                  type="number"
                  step="0.1"
                  placeholder={formatNum(draft.target_volume_l, 1)}
                  value={draft.measured_post_boil_volume_l ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_post_boil_volume_l: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Stammwürze angestellt (°P)", "Pitched OG (°P)")}>
                <Input
                  type="number"
                  step="0.1"
                  placeholder={formatNum(calc.og_plato, 1)}
                  value={draft.measured_og_plato ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_og_plato: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Schnellvergärungsprobe SVP (°P)", "Forced Fermentation Test (°P)")}>
                <Input
                  type="number"
                  step="0.1"
                  value={draft.svp_fg_plato ?? ""}
                  onChange={(e) =>
                    onChange({
                      svp_fg_plato: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field
                label={`${tr("Energieverbrauch Ist", "Actual Energy Used")} (${calc.energy.fuel_unit})`}
                hint={`${tr("Schätzung", "Estimate")}: ${formatNum(calc.energy.estimated_fuel_amount, 2)} ${calc.energy.fuel_unit} (${formatNum(calc.energy.estimated_cost_eur, 2)} €)`}
              >
                <Input
                  type="number"
                  step="0.1"
                  placeholder={formatNum(calc.energy.estimated_fuel_amount, 2)}
                  value={draft.measured_energy_amount ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_energy_amount: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
            </div>

            <Field label={tr("Brautag-Logbuch & Beobachtungen", "Brew Day Log & Observations")}>
              <textarea
                rows={5}
                value={draft.brew_day_notes}
                onChange={(e) => onChange({ brew_day_notes: e.target.value })}
                placeholder={tr(
                  "Läuterverhalten, Würzeklarheit, Hopfenbruch, Kühlzeit, Anstelltemperatur…",
                  "Lautering performance, wort clarity, hot break, chilling time, pitching temperature…"
                )}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-3 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </Field>
          </div>
        </Card>
      </div>
    </div>
  );
}

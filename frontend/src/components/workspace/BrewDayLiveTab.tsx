import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Gauge,
  PackageMinus,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Wheat,
} from "lucide-react";
import { useDeductInventory, useUpdateEquipment } from "../../api/hooks";
import type { BrewDetail, Equipment } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Button, Card, Field, Input, KpiTile } from "../ui/primitives";
import { GravityMeasureInput, VolumeMeasureInput } from "./BrewMeasureInputs";

interface Props {
  draft: BrewDetail;
  equipment: Equipment | null;
  onChange: (patch: Partial<BrewDetail>) => void;
  onOpenDipstick: () => void;
  readOnly?: boolean;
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

export function BrewDayLiveTab({
  draft,
  equipment,
  onChange,
  onOpenDipstick,
  readOnly = false,
}: Props) {
  const { dict, tr } = useI18n();
  const deduct = useDeductInventory(draft.id);
  const updateEq = useUpdateEquipment();
  const calc = draft.calculations;
  const wb = calc.water_balance;
  const live = calc.brew_day_live;
  const effModel = calc.efficiency_model;

  // Equipment geometry for inline cm <-> L conversions
  const kettleDia = equipment?.boil_kettle_diameter_cm ?? null;
  const kettleH = equipment?.boil_kettle_height_cm ?? null;
  const mashDia = equipment?.mash_tun_diameter_cm ?? equipment?.boil_kettle_diameter_cm ?? null;
  const mashH = equipment?.mash_tun_diameter_cm
    ? equipment.mash_tun_height_cm
    : (equipment?.boil_kettle_height_cm ?? null);

  // Persisted checklist from JSON
  const checklist: Record<string, boolean> = useMemo(() => {
    try {
      return JSON.parse(draft.live_checklist_json || "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [draft.live_checklist_json]);

  const toggleCheck = (key: string) => {
    if (readOnly) return;
    const next = { ...checklist, [key]: !checklist[key] };
    onChange({ live_checklist_json: JSON.stringify(next) });
  };

  // Collapsible phase cards (all open by default so nothing is hidden)
  const [openPhases, setOpenPhases] = useState<Record<string, boolean>>({
    mash_in: true,
    mashing: true,
    lauter: true,
    boil: true,
    finish: true,
  });
  const togglePhaseCard = (key: string) =>
    setOpenPhases((prev) => ({ ...prev, [key]: !prev[key] }));

  // Equipment calibration checkboxes
  const [calSha, setCalSha] = useState(true);
  const [calEvap, setCalEvap] = useState(true);
  const [calRatio, setCalRatio] = useState(false);
  const [calibratedOk, setCalibratedOk] = useState(false);

  const decoctionFormLabel = (form: string | undefined) => {
    if (form === "duennmaische") return tr("Dünnmaische", "Thin Mash");
    if (form === "laeutermaische") return tr("Läutermaische", "Liquid Mash");
    return tr("Dickmaische", "Thick Mash");
  };

  // Interactive mash & boil timer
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

  const elapsedBoilMin =
    currentPhase?.isBoil && currentPhase.durationSec > remainingSec
      ? Math.max(1, Math.round((currentPhase.durationSec - remainingSec) / 60))
      : null;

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

  // Target dipstick hints from timeline
  const preBoilPt = calc.volume_timeline.find((p) => p.phase === "pfannevoll");
  const mashWaterPt = calc.volume_timeline.find((p) => p.phase === "hauptguss");

  // Grouped checklist items per phase
  const phase1Checks = [
    {
      key: "water_prep",
      label: tr(
        `Hauptguss ${formatNum(wb.mash_water_l, 1)} L auf ${formatNum(wb.strike_temp_c, 1)} °C vorheizen${
          mashWaterPt?.fill_height_cm ? ` (${formatNum(mashWaterPt.fill_height_cm, 1)} cm)` : ""
        }`,
        `Heat mash water ${formatNum(wb.mash_water_l, 1)} L to ${formatNum(wb.strike_temp_c, 1)} °C${
          mashWaterPt?.fill_height_cm ? ` (${formatNum(mashWaterPt.fill_height_cm, 1)} cm)` : ""
        }`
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
  ];

  const phase2Checks = [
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
          label: `${tr("Rast", "Rest")} ${idx + 1}: ${s.name} – ${formatNum(s.temp_c, 1)} °C (${s.duration_min} min)${
            s.infusion_water_l ? ` · +${formatNum(s.infusion_water_l, 1)} L ${tr("Zubrühen", "infusion")}` : ""
          }`,
        },
      ];
    }),
    {
      key: "iodine",
      label: tr("Jodprobe (jodnormal) durchgeführt", "Iodine conversion test passed"),
    },
  ];

  const phase3Checks = [
    {
      key: "sparge",
      label: tr(
        `Abläutern mit ${formatNum(wb.sparge_water_l, 1)} L Nachguss (~78 °C) → Pfannevoll ${formatNum(wb.pre_boil_volume_l, 1)} L${
          preBoilPt?.fill_height_cm ? ` (${formatNum(preBoilPt.fill_height_cm, 1)} cm)` : ""
        }`,
        `Lauter & sparge with ${formatNum(wb.sparge_water_l, 1)} L (~78 °C) → Pre-boil ${formatNum(wb.pre_boil_volume_l, 1)} L${
          preBoilPt?.fill_height_cm ? ` (${formatNum(preBoilPt.fill_height_cm, 1)} cm)` : ""
        }`
      ),
    },
  ];

  const phase4Checks = draft.hops
    .map((h, idx) => ({
      key: `hop_${idx}`,
      stage: h.addition_stage,
      label: `${tr("Hopfen", "Hop")} (${dict.hopStage[h.addition_stage]}): ${formatNum(
        calc.hops[idx]?.amount_g ?? h.amount_g,
        0
      )} g ${h.name}${h.addition_stage === "kochen" ? ` (${h.boil_time_min} min)` : ""}`,
    }))
    .filter((h) => h.stage !== "stopfen");

  const phase5Checks = [
    {
      key: "pitch",
      label: tr(
        "Auf Anstelltemperatur kühlen, Stammwürze messen & Hefe anstellen",
        "Chill to pitching temperature, measure OG & pitch yeast"
      ),
    },
  ];

  const renderCheckList = (items: Array<{ key: string; label: string }>) => (
    <div className="space-y-1.5">
      {items.map((item) => {
        const checked = Boolean(checklist[item.key]);
        return (
          <label
            key={item.key}
            className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
              checked
                ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/40 text-stone-500 dark:text-stone-400 line-through"
                : "border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950 hover:bg-stone-50 dark:hover:bg-stone-800/60 text-stone-800 dark:text-stone-200"
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggleCheck(item.key)}
              className="mt-0.5 h-4 w-4 accent-emerald-600 shrink-0"
            />
            <span className="leading-snug">{item.label}</span>
          </label>
        );
      })}
    </div>
  );

  const countDone = (items: Array<{ key: string }>) =>
    items.filter((i) => Boolean(checklist[i.key])).length;

  const canCalibrateEquipment = Boolean(
    !readOnly &&
      equipment &&
      (calc.actual_efficiency_pct !== null ||
        (live?.measured_evaporation_rate_l_per_h !== null &&
          live?.measured_evaporation_rate_l_per_h !== undefined))
  );

  const handleApplyCalibration = async () => {
    if (!equipment) return;
    const payload: Record<string, number> = {};
    if (calSha && calc.actual_efficiency_pct !== null) {
      const targetBaseSha =
        effModel?.normalized_actual_base_efficiency_pct ?? calc.actual_efficiency_pct;
      payload.mash_efficiency_pct = Number(targetBaseSha.toFixed(1));
    }
    if (calEvap && live?.measured_evaporation_rate_l_per_h != null) {
      payload.evaporation_rate_l_per_h = Number(live.measured_evaporation_rate_l_per_h.toFixed(1));
    }
    if (calRatio) {
      payload.mash_water_ratio_l_per_kg = Number(draft.mash_water_ratio_l_per_kg.toFixed(1));
    }
    if (Object.keys(payload).length === 0) return;
    await updateEq.mutateAsync({ id: equipment.id, payload });
    setCalibratedOk(true);
    window.setTimeout(() => setCalibratedOk(false), 3500);
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-20 sm:pb-6">
      {/* Compact Live Timer Banner */}
      {currentPhase && (
        <Card className="border-amber-300 dark:border-amber-800 bg-gradient-to-r from-amber-50/80 via-white to-orange-50/60 dark:from-amber-950/50 dark:via-stone-900 dark:to-orange-950/40">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <Timer className="h-3.5 w-3.5" />
                  {tr("Schritt", "Step")} {phaseIdx + 1}/{phases.length}
                </div>
                <button
                  type="button"
                  onClick={onOpenDipstick}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 px-2.5 py-1 text-[11px] font-bold text-sky-800 dark:text-sky-300 cursor-pointer"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  {tr("Peilen", "Dipstick")}
                </button>
              </div>
              <div className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 truncate">
                {currentPhase.title}
              </div>
              <div className="text-xs text-stone-600 dark:text-stone-400">{currentPhase.subtitle}</div>
              {nextBoilHop && (
                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-3 py-1 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                  <Flame className="h-3.5 w-3.5 shrink-0" />
                  {tr("Nächste Gabe bei", "Next hop at")} {nextBoilHop.boil_time_min}′:{" "}
                  {formatNum(nextBoilHop.amount_g, 0)} g {nextBoilHop.name}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <div className="text-4xl sm:text-5xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
                {formatClock(remainingSec)}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  className="min-h-[42px] px-4"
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
                  className="min-h-[42px]"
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
                  className="min-h-[42px]"
                  title={tr("Nächster Schritt", "Next step")}
                  disabled={phaseIdx >= phases.length - 1}
                  onClick={() => setPhaseIdx((i) => Math.min(phases.length - 1, i + 1))}
                >
                  <SkipForward className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          {/* Swipeable Phase Pills */}
          <div className="flex flex-nowrap overflow-x-auto gap-1.5 border-t border-amber-200/60 dark:border-amber-900/60 px-4 py-2 bg-white/60 dark:bg-stone-900/60">
            {phases.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhaseIdx(idx)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  idx === phaseIdx
                    ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                    : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
                }`}
              >
                {idx + 1}. {p.title}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Live Target vs Actual KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <KpiTile
          label={tr("Ist-Sudhausausbeute", "Actual Efficiency")}
          value={
            calc.actual_efficiency_pct !== null ? `${formatNum(calc.actual_efficiency_pct, 1)} %` : "–"
          }
          sub={`${tr("Ziel", "Target")}: ${formatNum(
            effModel?.effective_efficiency_pct ?? draft.mash_efficiency_pct,
            1
          )} %${draft.efficiency_mode === "dynamic" ? ` (${tr("dyn.", "dyn.")})` : ""}${
            live && live.grain_delta_kg !== 0
              ? ` · ${formatNum(live.effective_grain_kg, 2)} kg`
              : ""
          }`}
        />
        <KpiTile
          label={tr("Verdampfung (Ist)", "Evaporation (Actual)")}
          value={
            live?.measured_evaporation_rate_l_per_h != null
              ? `${formatNum(live.measured_evaporation_rate_l_per_h, 1)} L/h`
              : "–"
          }
          sub={`${tr("Soll", "Target")}: ${formatNum(draft.evaporation_rate_l_per_h, 1)} L/h`}
        />
        <KpiTile
          label={tr("Stammwürze (Ist)", "Measured OG")}
          value={
            draft.measured_og_plato !== null
              ? `${formatNum(draft.measured_og_plato, 1)} °P`
              : live?.projected_og_plato != null
                ? `~${formatNum(live.projected_og_plato, 1)} °P`
                : "–"
          }
          sub={`${tr("Ziel", "Target")}: ${formatNum(calc.og_plato, 1)} °P`}
        />
        <KpiTile
          label={tr("Ausschlag (Ist)", "Batch Volume (Actual)")}
          value={
            draft.measured_post_boil_volume_l !== null
              ? `${formatNum(draft.measured_post_boil_volume_l, 1)} L`
              : live?.projected_post_boil_cold_l != null
                ? `~${formatNum(live.projected_post_boil_cold_l, 1)} L`
                : "–"
          }
          sub={`${tr("Ziel", "Target")}: ${formatNum(draft.target_volume_l, 1)} L`}
        />
      </div>

      {/* PHASE 1: Einmaischen */}
      <Card>
        <button
          type="button"
          onClick={() => togglePhaseCard("mash_in")}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left border-b border-stone-100 dark:border-stone-800 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] text-xs font-bold shrink-0">
              1
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {tr("Einmaischen & Schüttung", "Mash-In & Grain Bill")}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {tr("Soll", "Plan")}: {formatNum(wb.mash_water_l, 1)} L · {formatNum(calc.total_grain_kg, 2)} kg
                {live && live.grain_delta_kg !== 0
                  ? ` → ${tr("Ist", "Actual")} ${formatNum(live.effective_grain_kg, 2)} kg`
                  : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 tabular-nums">
              {countDone(phase1Checks)}/{phase1Checks.length}
            </span>
            {openPhases.mash_in ? (
              <ChevronUp className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            )}
          </div>
        </button>
        {openPhases.mash_in && (
          <div className="p-4 space-y-4">
            {renderCheckList(phase1Checks)}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
              <Field label={tr("Braudatum", "Brew Date")}>
                <Input
                  type="date"
                  className="min-h-[42px]"
                  value={toDateInput(draft.brewed_at)}
                  onChange={(e) =>
                    onChange({
                      brewed_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </Field>
              <Field label={tr("Tatsächlicher Hauptguss", "Actual Mash Water")}>
                <VolumeMeasureInput
                  valueL={draft.actual_mash_water_l}
                  onChangeL={(v) => onChange({ actual_mash_water_l: v })}
                  placeholderL={wb.mash_water_l}
                  diameterCm={mashDia}
                  heightCm={mashH}
                  disabled={readOnly}
                />
              </Field>
              <Field
                label={tr("Malz-Abweichung (± kg)", "Malt Adjustment (± kg)")}
                hint={
                  live && live.grain_delta_kg !== 0
                    ? `${tr("Effektive Schüttung", "Effective grain")}: ${formatNum(live.effective_grain_kg, 2)} kg`
                    : tr("z. B. +0,5 kg wenn Restmalz dazukam", "e.g. +0.5 kg for leftover malt added")
                }
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.05"
                  placeholder="0.0"
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.actual_grain_delta_kg ?? ""}
                  onChange={(e) =>
                    onChange({
                      actual_grain_delta_kg: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>
            {(draft.actual_grain_delta_kg !== null && draft.actual_grain_delta_kg !== 0) && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/60 dark:bg-amber-950/30 p-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200 shrink-0">
                  <Wheat className="h-3.5 w-3.5" />
                  {tr("Was wurde extra/weniger geschüttet?", "What malt was added/reduced?")}
                </span>
                <Input
                  placeholder={tr("z. B. +0,5 kg Pilsner Rest", "e.g. +0.5 kg leftover Pilsner")}
                  value={draft.actual_grain_notes ?? ""}
                  onChange={(e) => onChange({ actual_grain_notes: e.target.value })}
                  className="py-1.5 text-xs"
                />
              </div>
            )}
          </div>
        )}
      </Card>

      {/* PHASE 2: Maischen & Zubrühen */}
      <Card>
        <button
          type="button"
          onClick={() => togglePhaseCard("mashing")}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left border-b border-stone-100 dark:border-stone-800 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] text-xs font-bold shrink-0">
              2
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {tr("Maischen, Zubrühen & pH", "Mashing, Extra Water & pH")}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                {calc.mash_schedule.length} {tr("Schritte", "steps")} · {calc.total_mash_time_min} min
                {draft.actual_extra_mash_water_l
                  ? ` · +${formatNum(draft.actual_extra_mash_water_l, 1)} L ${tr("zugebrüht", "extra water")}`
                  : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 tabular-nums">
              {countDone(phase2Checks)}/{phase2Checks.length}
            </span>
            {openPhases.mashing ? (
              <ChevronUp className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            )}
          </div>
        </button>
        {openPhases.mashing && (
          <div className="p-4 space-y-4">
            {renderCheckList(phase2Checks)}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <Field
                label={tr("Extra zugebrühtes / nachgegebenes Wasser (L)", "Extra Mash / Infusion Water Added (L)")}
                hint={tr(
                  "Falls die Maische zu dick war oder spontan heißes Wasser zugebrüht wurde",
                  "If mash was too thick or extra hot water was infused spontaneously"
                )}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0}
                  placeholder="0.0"
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.actual_extra_mash_water_l ?? ""}
                  onChange={(e) =>
                    onChange({
                      actual_extra_mash_water_l: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
              <Field
                label={tr("Gemessener Maische-pH", "Measured Mash pH")}
                hint={
                  calc.water_chemistry
                    ? `${tr("Geschätzt", "Estimated")}: pH ${formatNum(calc.water_chemistry.estimated_mash_ph, 2)}`
                    : tr("Zielbereich: 5,2–5,5", "Target range: 5.2–5.5")
                }
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  placeholder="5.40"
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.measured_mash_ph ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_mash_ph: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>
          </div>
        )}
      </Card>

      {/* PHASE 3: Läutern & Pfannevoll */}
      <Card>
        <button
          type="button"
          onClick={() => togglePhaseCard("lauter")}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left border-b border-stone-100 dark:border-stone-800 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] text-xs font-bold shrink-0">
              3
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {tr("Läutern & Pfannevoll-Peilung", "Lautering & Pre-Boil Gauging")}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {tr("Soll", "Target")}: {formatNum(wb.pre_boil_volume_l, 1)} L
                {preBoilPt?.fill_height_cm ? ` (${formatNum(preBoilPt.fill_height_cm, 1)} cm)` : ""} ·{" "}
                {live ? `${formatNum(live.expected_pre_boil_plato, 1)} °P` : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 tabular-nums">
              {countDone(phase3Checks)}/{phase3Checks.length}
            </span>
            {openPhases.lauter ? (
              <ChevronUp className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            )}
          </div>
        </button>
        {openPhases.lauter && (
          <div className="p-4 space-y-4">
            {renderCheckList(phase3Checks)}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
              <Field
                label={tr("Tatsächlicher Nachguss (L)", "Actual Sparge Water (L)")}
                hint={`${tr("Soll", "Plan")}: ${formatNum(wb.sparge_water_l, 1)} L`}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0}
                  placeholder={formatNum(wb.sparge_water_l, 1)}
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.actual_sparge_water_l ?? ""}
                  onChange={(e) =>
                    onChange({
                      actual_sparge_water_l: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
              <Field label={tr("Pfannevoll gemessen (heiß)", "Measured Pre-Boil (hot)")}>
                <VolumeMeasureInput
                  valueL={draft.measured_pre_boil_volume_l}
                  onChangeL={(v) => onChange({ measured_pre_boil_volume_l: v })}
                  placeholderL={wb.pre_boil_volume_l}
                  diameterCm={kettleDia}
                  heightCm={kettleH}
                  disabled={readOnly}
                />
              </Field>
              <Field label={tr("Stammwürze vor Kochen", "Pre-Boil Gravity")}>
                <GravityMeasureInput
                  valuePlato={draft.measured_pre_boil_plato}
                  onChangePlato={(v) => onChange({ measured_pre_boil_plato: v })}
                  placeholderPlato={live?.expected_pre_boil_plato}
                  disabled={readOnly}
                />
              </Field>
            </div>
          </div>
        )}
      </Card>

      {/* PHASE 4: Kochen & Zwischenpeilung (Unterwegs-Korrektur) */}
      <Card className="border-sky-200/80 dark:border-sky-900/60">
        <button
          type="button"
          onClick={() => togglePhaseCard("boil")}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left border-b border-stone-100 dark:border-stone-800 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] text-xs font-bold shrink-0">
              4
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {tr("Kochen, Zwischenpeilung & Unterwegs-Korrektur", "Boil, Mid-Boil Check & Live Adjustment")}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {draft.boil_time_min} min · {tr("Soll-Verdampfung", "Plan boil-off")}{" "}
                {formatNum(draft.evaporation_rate_l_per_h, 1)} L/h
                {live?.measured_evaporation_rate_l_per_h != null
                  ? ` → ${tr("Ist", "Actual")} ${formatNum(live.measured_evaporation_rate_l_per_h, 1)} L/h`
                  : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 tabular-nums">
              {countDone(phase4Checks)}/{phase4Checks.length}
            </span>
            {openPhases.boil ? (
              <ChevronUp className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            )}
          </div>
        </button>
        {openPhases.boil && (
          <div className="p-4 space-y-4">
            {phase4Checks.length > 0 && renderCheckList(phase4Checks)}

            {/* Mid-Boil Gauging & Evaporation Check Box */}
            <div className="rounded-xl border border-sky-200 dark:border-sky-800/80 bg-sky-50/45 dark:bg-sky-950/20 p-3.5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900 dark:text-sky-300">
                  <Gauge className="h-4 w-4" />
                  {tr("Zwischenpeilung beim Kochen (Verdampfungs-Check)", "Mid-Boil Gauging (Evaporation Check)")}
                </div>
                {!readOnly && elapsedBoilMin !== null && (
                  <button
                    type="button"
                    onClick={() => onChange({ actual_mid_boil_min: elapsedBoilMin })}
                    className="rounded-md border border-sky-300 dark:border-sky-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300 cursor-pointer"
                  >
                    {tr(`Timer-Stand übernehmen (${elapsedBoilMin} min)`, `Use timer (${elapsedBoilMin} min)`)}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field
                  label={tr("Vergangene Kochzeit (min)", "Elapsed Boil Time (min)")}
                  hint={tr("z. B. nach 30 min peilen", "e.g. gauge at 30 min")}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={240}
                    placeholder={String(Math.max(15, Math.round(draft.boil_time_min / 2)))}
                    className="min-h-[42px] text-base sm:text-sm tabular-nums"
                    value={draft.actual_mid_boil_min ?? ""}
                    onChange={(e) =>
                      onChange({
                        actual_mid_boil_min: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </Field>
                <Field label={tr("Volumen Zwischenpeilung (heiß)", "Mid-Boil Volume (hot)")}>
                  <VolumeMeasureInput
                    valueL={draft.actual_mid_boil_volume_l}
                    onChangeL={(v) => onChange({ actual_mid_boil_volume_l: v })}
                    diameterCm={kettleDia}
                    heightCm={kettleH}
                    disabled={readOnly}
                  />
                </Field>
                <Field label={tr("Stammwürze opt. (Zwischenmessung)", "Mid-Boil Gravity (opt.)")}>
                  <GravityMeasureInput
                    valuePlato={draft.actual_mid_boil_plato}
                    onChangePlato={(v) => onChange({ actual_mid_boil_plato: v })}
                    disabled={readOnly}
                  />
                </Field>
              </div>

              {/* Live Forecast & Actionable Correction Box */}
              {live && live.status !== "no_data" && (
                <div
                  className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${
                    live.status === "high_evaporation"
                      ? "border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200"
                      : live.status === "low_evaporation"
                        ? "border-sky-300 dark:border-sky-800 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200"
                        : "border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold inline-flex items-center gap-1.5">
                      {live.status === "high_evaporation" ? (
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      ) : (
                        <Droplets className="h-4 w-4 text-sky-600 shrink-0" />
                      )}
                      {live.status === "high_evaporation"
                        ? tr("Stärkere Verdampfung als geplant!", "Higher evaporation than planned!")
                        : live.status === "low_evaporation"
                          ? tr("Geringere Verdampfung als geplant", "Lower evaporation than planned")
                          : tr("Prognose Kochende im grünen Bereich", "End-of-boil forecast on track")}
                    </span>
                    {live.measured_evaporation_rate_l_per_h !== null && (
                      <span className="rounded-full bg-white/80 dark:bg-stone-900/80 border border-current/20 px-2.5 py-0.5 font-bold tabular-nums">
                        {tr("Real", "Actual")}: {formatNum(live.measured_evaporation_rate_l_per_h, 1)} L/h (
                        {tr("Soll", "Plan")}: {formatNum(draft.evaporation_rate_l_per_h, 1)} L/h)
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 tabular-nums">
                    {live.projected_post_boil_cold_l !== null && (
                      <div className="rounded-lg bg-white/85 dark:bg-stone-900/70 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-wider text-stone-500">
                          {tr("Prognose Ausschlag (kalt)", "Projected Cast-Out (cold)")}
                        </div>
                        <div className="text-sm font-extrabold">
                          {formatNum(live.projected_post_boil_cold_l, 1)} L{" "}
                          <span className="font-normal text-stone-500">
                            / {formatNum(draft.target_volume_l, 1)} L
                          </span>
                        </div>
                      </div>
                    )}
                    {live.projected_og_plato !== null && (
                      <div className="rounded-lg bg-white/85 dark:bg-stone-900/70 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-wider text-stone-500">
                          {tr("Prognose Stammwürze", "Projected OG")}
                        </div>
                        <div className="text-sm font-extrabold">
                          {formatNum(live.projected_og_plato, 1)} °P{" "}
                          <span className="font-normal text-stone-500">
                            / {formatNum(calc.og_plato, 1)} °P
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {(live.recommended_top_up_water_l || live.recommended_boil_delta_min) && (
                    <div className="rounded-lg bg-white/90 dark:bg-stone-900/90 border border-stone-200/80 dark:border-stone-700 px-3 py-2 font-semibold space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-stone-500">
                        {tr("Unterwegs-Korrektur:", "Mid-brew adjustment:")}
                      </div>
                      {live.recommended_top_up_water_l != null && live.recommended_top_up_water_l > 0 && (
                        <div>
                          💧{" "}
                          {tr(
                            `Ca. +${formatNum(live.recommended_top_up_water_l, 1)} L Wasser zugeben (oder Kochleistung etwas drosseln), um das Ziel zu treffen.`,
                            `Add approx. +${formatNum(live.recommended_top_up_water_l, 1)} L water (or lower boil intensity) to hit target.`
                          )}
                        </div>
                      )}
                      {live.recommended_boil_delta_min != null && live.recommended_boil_delta_min > 0 && (
                        <div>
                          ⏱️{" "}
                          {tr(
                            `Ca. +${live.recommended_boil_delta_min} min länger kochen (oder Heizleistung erhöhen), um auf Zielwert einzukochen.`,
                            `Boil approx. +${live.recommended_boil_delta_min} min longer (or increase heat) to concentrate to target.`
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Field
                label={tr("Tatsächliche Kochdauer (min)", "Actual Boil Time (min)")}
                hint={`${tr("Geplant", "Planned")}: ${draft.boil_time_min} min`}
              >
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={300}
                  placeholder={String(draft.boil_time_min)}
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.actual_boil_time_min ?? ""}
                  onChange={(e) =>
                    onChange({
                      actual_boil_time_min: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
              <Field
                label={tr("Verdünnungs- / Auffüllwasser (L)", "Top-Up / Dilution Water (L)")}
                hint={tr(
                  "Falls zum Ausgleich Wasser zugegeben wurde",
                  "If water was added to compensate evaporation/OG"
                )}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0}
                  placeholder="0.0"
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.actual_top_up_water_l ?? ""}
                  onChange={(e) =>
                    onChange({
                      actual_top_up_water_l: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>
          </div>
        )}
      </Card>

      {/* PHASE 5: Kochende, Anstellen & Abschluss */}
      <Card>
        <button
          type="button"
          onClick={() => togglePhaseCard("finish")}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left border-b border-stone-100 dark:border-stone-800 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] text-xs font-bold shrink-0">
              5
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {tr("Ausschlag, Anstellen & Abschluss", "Cast-Out, Pitching & Wrap-Up")}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {tr("Ziel", "Target")}: {formatNum(draft.target_volume_l, 1)} L · {formatNum(calc.og_plato, 1)} °P
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 tabular-nums">
              {countDone(phase5Checks)}/{phase5Checks.length}
            </span>
            {openPhases.finish ? (
              <ChevronUp className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            )}
          </div>
        </button>
        {openPhases.finish && (
          <div className="p-4 space-y-4">
            {renderCheckList(phase5Checks)}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
              <Field label={tr("Ausschlagmenge kalt", "Post-Boil Cold Volume")}>
                <VolumeMeasureInput
                  valueL={draft.measured_post_boil_volume_l}
                  onChangeL={(v) => onChange({ measured_post_boil_volume_l: v })}
                  placeholderL={draft.target_volume_l}
                  diameterCm={kettleDia}
                  heightCm={kettleH}
                  hotKettleToCold
                  coolingShrinkagePct={draft.cooling_shrinkage_pct}
                  trubLossL={draft.trub_loss_l}
                  disabled={readOnly}
                />
              </Field>
              <Field label={tr("Stammwürze angestellt", "Pitched OG")}>
                <GravityMeasureInput
                  valuePlato={draft.measured_og_plato}
                  onChangePlato={(v) => onChange({ measured_og_plato: v })}
                  placeholderPlato={calc.og_plato}
                  disabled={readOnly}
                />
              </Field>
              <Field label={tr("Schnellvergärungsprobe SVP", "Forced Fermentation Test")}>
                <GravityMeasureInput
                  valuePlato={draft.svp_fg_plato}
                  onChangePlato={(v) => onChange({ svp_fg_plato: v })}
                  disabled={readOnly}
                />
              </Field>
              <Field
                label={`${tr("Energieverbrauch Ist", "Actual Energy")} (${calc.energy.fuel_unit})`}
                hint={`${tr("Schätzung", "Est.")}: ${formatNum(calc.energy.estimated_fuel_amount, 2)} ${calc.energy.fuel_unit}`}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder={formatNum(calc.energy.estimated_fuel_amount, 2)}
                  className="min-h-[42px] text-base sm:text-sm tabular-nums"
                  value={draft.measured_energy_amount ?? ""}
                  onChange={(e) =>
                    onChange({
                      measured_energy_amount: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>

            {live && live.actual_total_water_l !== null && (
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <span className="text-stone-600 dark:text-stone-400">
                  {tr("Tatsächliches Gesamtwasser:", "Actual total brewing water:")}{" "}
                  <strong className="text-stone-900 dark:text-stone-100">
                    {formatNum(live.actual_total_water_l, 1)} L
                  </strong>{" "}
                  ({tr("Soll", "Plan")}: {formatNum(live.planned_total_water_l, 1)} L)
                </span>
                <span className="text-stone-600 dark:text-stone-400">
                  {tr("Effektive Schüttung:", "Effective grain bill:")}{" "}
                  <strong className="text-stone-900 dark:text-stone-100">
                    {formatNum(live.effective_grain_kg, 2)} kg
                  </strong>
                </span>
              </div>
            )}

            {/* 1-Click Equipment Calibration Preview Card */}
            {canCalibrateEquipment && equipment && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-200">
                    <SlidersHorizontal className="h-4 w-4 text-amber-600" />
                    {tr(
                      `Brauanlage „${equipment.name}“ aus diesem Sud kalibrieren?`,
                      `Calibrate system "${equipment.name}" from this brew?`
                    )}
                  </div>
                  {calibratedOk && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      <Check className="h-3.5 w-3.5" />
                      {tr("Anlage aktualisiert", "System updated")}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 text-xs tabular-nums">
                  {calc.actual_efficiency_pct !== null && (() => {
                    const normBase =
                      effModel?.normalized_actual_base_efficiency_pct ?? calc.actual_efficiency_pct;
                    const hasProcFactor =
                      effModel != null && Math.abs(effModel.combined_factor - 1) >= 0.01;
                    return (
                      <label className="flex flex-col gap-1 rounded-lg bg-white/85 dark:bg-stone-900/80 px-3 py-2 cursor-pointer">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={calSha}
                              onChange={(e) => setCalSha(e.target.checked)}
                              className="accent-amber-600"
                            />
                            <span className="font-medium">
                              {hasProcFactor
                                ? tr("Normierte Anlagen-Basis-SHA", "Normalized Base Equipment Eff.")
                                : tr("Sudhausausbeute", "Brewhouse Efficiency")}
                            </span>
                          </span>
                          <span>
                            <span className="text-stone-400">
                              {formatNum(equipment.mash_efficiency_pct, 1)} %
                            </span>{" "}
                            →{" "}
                            <strong className="text-amber-800 dark:text-amber-300">
                              {formatNum(normBase, 1)} %
                            </strong>
                          </span>
                        </div>
                        {hasProcFactor && effModel && (
                          <div className="pl-6 text-[11px] text-stone-500 dark:text-stone-400">
                            {tr(
                              `Gemessene Sud-SHA ${formatNum(calc.actual_efficiency_pct, 1)} % ÷ Verfahrensfaktor ×${formatNum(effModel.combined_factor, 2)} (Läutern${effModel.decoction_count > 0 ? " + Dekoktion" : ""}) herausgerechnet`,
                              `Measured brew SHA ${formatNum(calc.actual_efficiency_pct, 1)}% ÷ process factor ×${formatNum(effModel.combined_factor, 2)} (lautering${effModel.decoction_count > 0 ? " + decoction" : ""}) normalized`
                            )}
                          </div>
                        )}
                      </label>
                    );
                  })()}
                  {live?.measured_evaporation_rate_l_per_h != null && (
                    <label className="flex items-center justify-between gap-2 rounded-lg bg-white/85 dark:bg-stone-900/80 px-3 py-2 cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={calEvap}
                          onChange={(e) => setCalEvap(e.target.checked)}
                          className="accent-amber-600"
                        />
                        <span className="font-medium">{tr("Verdampfungsrate", "Evaporation Rate")}</span>
                      </span>
                      <span>
                        <span className="text-stone-400">
                          {formatNum(equipment.evaporation_rate_l_per_h, 1)} L/h
                        </span>{" "}
                        →{" "}
                        <strong className="text-amber-800 dark:text-amber-300">
                          {formatNum(live.measured_evaporation_rate_l_per_h, 1)} L/h
                        </strong>
                      </span>
                    </label>
                  )}
                  {Math.abs(draft.mash_water_ratio_l_per_kg - equipment.mash_water_ratio_l_per_kg) >= 0.05 && (
                    <label className="flex items-center justify-between gap-2 rounded-lg bg-white/85 dark:bg-stone-900/80 px-3 py-2 cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={calRatio}
                          onChange={(e) => setCalRatio(e.target.checked)}
                          className="accent-amber-600"
                        />
                        <span className="font-medium">{tr("Standard-Hauptgussfaktor", "Default Mash Ratio")}</span>
                      </span>
                      <span>
                        <span className="text-stone-400">
                          1 : {formatNum(equipment.mash_water_ratio_l_per_kg, 1)}
                        </span>{" "}
                        →{" "}
                        <strong className="text-amber-800 dark:text-amber-300">
                          1 : {formatNum(draft.mash_water_ratio_l_per_kg, 1)} L/kg
                        </strong>
                      </span>
                    </label>
                  )}
                </div>

                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={updateEq.isPending}
                    onClick={handleApplyCalibration}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {tr("Ausgewählte Werte in Anlage übernehmen", "Apply selected to equipment")}
                  </Button>
                </div>
              </div>
            )}

            <Field label={tr("Brautag-Logbuch & Beobachtungen", "Brew Day Log & Observations")}>
              <textarea
                rows={4}
                value={draft.brew_day_notes}
                onChange={(e) => onChange({ brew_day_notes: e.target.value })}
                placeholder={tr(
                  "Läuterverhalten, Würzeklarheit, Hopfenbruch, Kühlzeit, Anstelltemperatur…",
                  "Lautering performance, wort clarity, hot break, chilling time, pitching temperature…"
                )}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-3 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                variant={draft.inventory_deducted ? "secondary" : "primary"}
                disabled={draft.inventory_deducted || deduct.isPending || readOnly}
                onClick={() => deduct.mutate()}
                className="min-h-[42px]"
              >
                <PackageMinus className="h-4 w-4" />
                {draft.inventory_deducted
                  ? tr("Rohstoffe gebucht", "Stock Deducted")
                  : tr("Rohstoffe abbuchen", "Deduct Inventory")}
              </Button>
              {!["gaerung", "reifung", "abgefuellt", "verbraucht"].includes(draft.status) && (
                <Button
                  variant="secondary"
                  disabled={readOnly}
                  className="min-h-[42px]"
                  onClick={() =>
                    onChange({
                      status: "gaerung",
                      brewed_at: draft.brewed_at ?? new Date().toISOString(),
                    })
                  }
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {tr("In Gärung übergeben", "Move to Fermentation")}
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

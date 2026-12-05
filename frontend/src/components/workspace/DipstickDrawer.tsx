import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, Ruler, X } from "lucide-react";
import type { BrewDetail, Equipment } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Button, Input } from "../ui/primitives";

type DrawerTab = "calc" | "batch" | "table";

interface Props {
  open: boolean;
  onClose: () => void;
  draft: BrewDetail;
  equipment: Equipment | null;
  onChange: (patch: Partial<BrewDetail>) => void;
  readOnly?: boolean;
}

export function DipstickDrawer({
  open,
  onClose,
  draft,
  equipment,
  onChange,
  readOnly = false,
}: Props) {
  const { tr } = useI18n();
  const [tab, setTab] = useState<DrawerTab>("calc");
  const [vessel, setVessel] = useState<"kettle" | "mash">("kettle");
  const [refMode, setRefMode] = useState<"bottom" | "rim">("bottom");
  const [tempMode, setTempMode] = useState<"hot" | "cold">("hot");
  const [cmInput, setCmInput] = useState<string>("");
  const [stepL, setStepL] = useState<number>(2);
  const [fallbackDia, setFallbackDia] = useState<string>("");
  const [appliedLabel, setAppliedLabel] = useState<string | null>(null);

  const hasKettleGeo = Boolean(equipment?.boil_kettle_diameter_cm);
  const hasMashGeo = Boolean(equipment?.mash_tun_diameter_cm);

  const activeDia = useMemo(() => {
    if (vessel === "mash" && equipment?.mash_tun_diameter_cm) {
      return equipment.mash_tun_diameter_cm;
    }
    if (equipment?.boil_kettle_diameter_cm) return equipment.boil_kettle_diameter_cm;
    if (equipment?.mash_tun_diameter_cm) return equipment.mash_tun_diameter_cm;
    const parsed = Number(fallbackDia.replace(",", "."));
    return parsed > 5 ? parsed : null;
  }, [vessel, equipment, fallbackDia]);

  const activeHeight = useMemo(() => {
    if (vessel === "mash" && equipment?.mash_tun_diameter_cm) {
      return equipment.mash_tun_height_cm;
    }
    if (equipment?.boil_kettle_diameter_cm) return equipment.boil_kettle_height_cm;
    return equipment?.mash_tun_height_cm ?? null;
  }, [vessel, equipment]);

  const activeNetVol = useMemo(() => {
    if (!equipment) return Math.max(30, draft.calculations.water_balance.pre_boil_volume_l * 1.2);
    return vessel === "mash" ? equipment.mash_tun_volume_l : equipment.boil_kettle_volume_l;
  }, [vessel, equipment, draft.calculations.water_balance.pre_boil_volume_l]);

  const lPerCm = activeDia ? (Math.PI * (activeDia / 2) ** 2) / 1000 : null;
  const grossVol = lPerCm && activeHeight ? lPerCm * activeHeight : null;
  const shrink = Math.max(0.85, 1 - draft.cooling_shrinkage_pct / 100);

  const parsedCm = useMemo(() => {
    const n = Number(cmInput.trim().replace(",", "."));
    return cmInput.trim() !== "" && !Number.isNaN(n) && n >= 0 ? n : null;
  }, [cmInput]);

  const converted = useMemo(() => {
    if (!lPerCm || parsedCm === null) return null;
    const fillCm =
      refMode === "rim" && activeHeight && activeHeight > 0
        ? Math.max(0, activeHeight - parsedCm)
        : parsedCm;
    const rawL = fillCm * lPerCm;
    const hotL = tempMode === "hot" ? rawL : rawL / shrink;
    const coldL = tempMode === "cold" ? rawL : rawL * shrink;
    const castOutColdL = Math.max(0, (hotL - draft.trub_loss_l) * shrink);
    const rimCm = activeHeight && activeHeight > 0 ? activeHeight - fillCm : null;
    return {
      fillCm,
      rimCm,
      hotL,
      coldL,
      castOutColdL,
      aboveNet: rawL > activeNetVol + 0.05,
    };
  }, [lPerCm, parsedCm, refMode, activeHeight, tempMode, shrink, draft.trub_loss_l, activeNetVol]);

  const tableRows = useMemo(() => {
    if (!lPerCm) return [];
    const maxVol = grossVol !== null ? Math.max(activeNetVol, grossVol) : activeNetVol;
    const rows: Array<{
      vol: number;
      hCold: number;
      rimCold: number | null;
      hHot: number;
      rimHot: number | null;
      aboveNet: boolean;
    }> = [];
    for (let v = stepL; v <= maxVol + 0.01; v += stepL) {
      const hCold = v / lPerCm;
      const hHot = v / shrink / lPerCm;
      rows.push({
        vol: v,
        hCold,
        rimCold: activeHeight ? activeHeight - hCold : null,
        hHot,
        rimHot: activeHeight ? activeHeight - hHot : null,
        aboveNet: v > activeNetVol + 0.01,
      });
    }
    return rows;
  }, [lPerCm, grossVol, activeNetVol, stepL, shrink, activeHeight]);

  if (!open) return null;

  const applyReading = (label: string, patch: Partial<BrewDetail>) => {
    if (readOnly) return;
    onChange(patch);
    setAppliedLabel(label);
    window.setTimeout(() => setAppliedLabel(null), 2200);
  };

  const vesselLabel = (v: string) => {
    if (v === "maischebottich") return tr("Maische", "Mash Tun");
    if (v === "sudpfanne") return tr("Pfanne", "Kettle");
    return tr("Gärfass", "Fermenter");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/55 backdrop-blur-[2px] p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle (mobile) + Header */}
        <div className="sm:hidden flex justify-center pt-2">
          <div className="h-1 w-10 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] shrink-0">
              <Ruler className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                {tr("Peilhilfe & Peiltabelle", "Dipstick & Gauging")}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {equipment ? equipment.name : tr("Keine Anlage verknüpft", "No system linked")}
                {lPerCm ? ` · ${formatNum(lPerCm, 2)} L/cm` : ""}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Schließen", "Close")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Mode Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 p-1.5 text-xs font-semibold">
          {(
            [
              ["calc", tr("cm ↔ Liter", "cm ↔ Liters")],
              ["batch", tr("Sud-Peilwerte", "Batch Targets")],
              ["table", tr("Peiltabelle", "Full Table")],
            ] as Array<[DrawerTab, string]>
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-lg py-2 transition-colors cursor-pointer ${
                tab === k
                  ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] shadow-xs"
                  : "text-stone-600 dark:text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-800"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!hasKettleGeo && !hasMashGeo && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 p-3 space-y-2 text-xs text-amber-950 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>
                    {tr("Gefäß-Durchmesser fehlt noch", "Vessel diameter not configured yet")}
                  </strong>
                  <p className="mt-0.5 text-amber-900/80 dark:text-amber-300/80">
                    {tr(
                      "Trage unter Anlagen Ø & Höhe ein oder gib hier vorübergehend den Topfdurchmesser ein:",
                      "Configure vessel Ø & height under Equipment or enter a quick kettle diameter below:"
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  placeholder={tr("z. B. 40 cm Ø", "e.g. 40 cm Ø")}
                  value={fallbackDia}
                  onChange={(e) => setFallbackDia(e.target.value)}
                  className="w-36"
                />
                <Link
                  to="/anlagen"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-stone-900 px-3 py-2 font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-stone-800"
                >
                  {tr("Zu Anlagen", "Open Equipment")}
                </Link>
              </div>
            </div>
          )}

          {/* Vessel switcher when both exist */}
          {(hasKettleGeo || hasMashGeo) && tab !== "batch" && (
            <div className="flex flex-wrap items-center gap-2">
              {hasKettleGeo && (
                <button
                  type="button"
                  onClick={() => setVessel("kettle")}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                    vessel === "kettle"
                      ? "border-[var(--bf-primary)] bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                      : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300"
                  }`}
                >
                  {tr("Sudpfanne", "Boil Kettle")} (Ø {formatNum(equipment?.boil_kettle_diameter_cm ?? 0, 1)} cm)
                </button>
              )}
              {hasMashGeo && (
                <button
                  type="button"
                  onClick={() => setVessel("mash")}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                    vessel === "mash"
                      ? "border-[var(--bf-primary)] bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                      : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300"
                  }`}
                >
                  {tr("Maischebottich", "Mash Tun")} (Ø {formatNum(equipment?.mash_tun_diameter_cm ?? 0, 1)} cm)
                </button>
              )}
            </div>
          )}

          {/* TAB 1: Live cm <-> Liter Calculator */}
          {tab === "calc" && lPerCm && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    {tr("Messbezug", "Reference")}
                  </div>
                  <div className="grid grid-cols-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setRefMode("bottom")}
                      className={`rounded-md py-1.5 cursor-pointer ${
                        refMode === "bottom"
                          ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs"
                          : "text-stone-500"
                      }`}
                    >
                      {tr("v. Boden", "Bottom")}
                    </button>
                    <button
                      type="button"
                      disabled={!activeHeight}
                      onClick={() => setRefMode("rim")}
                      className={`rounded-md py-1.5 cursor-pointer disabled:opacity-40 ${
                        refMode === "rim"
                          ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs"
                          : "text-stone-500"
                      }`}
                    >
                      {tr("v. Rand", "Top Rim")}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    {tr("Würze-Temperatur", "Wort Temp.")}
                  </div>
                  <div className="grid grid-cols-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setTempMode("hot")}
                      className={`rounded-md py-1.5 cursor-pointer ${
                        tempMode === "hot"
                          ? "bg-amber-600 text-white shadow-xs"
                          : "text-stone-500"
                      }`}
                    >
                      {tr("Heiß (100°)", "Hot (100°)")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTempMode("cold")}
                      className={`rounded-md py-1.5 cursor-pointer ${
                        tempMode === "cold"
                          ? "bg-sky-600 text-white shadow-xs"
                          : "text-stone-500"
                      }`}
                    >
                      {tr("Kalt (20°)", "Cold (20°)")}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {refMode === "rim"
                    ? tr("Abstand vom oberen Rand (cm)", "Distance from top rim (cm)")
                    : tr("Füllhöhe vom Boden (cm)", "Fill height from bottom (cm)")}
                </label>
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  placeholder={refMode === "rim" ? "12.5" : "24.0"}
                  value={cmInput}
                  onChange={(e) => setCmInput(e.target.value)}
                  className="text-2xl font-bold h-14 text-center tabular-nums"
                />
              </div>

              {converted && (
                <div className="rounded-xl border border-sky-200 dark:border-sky-800/80 bg-sky-50/60 dark:bg-sky-950/30 p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 p-2.5">
                      <div className="text-[11px] text-stone-500">
                        {tr("Pfannen-Volumen (heiß)", "Kettle Volume (hot)")}
                      </div>
                      <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                        {formatNum(converted.hotL, 1)} L
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 p-2.5">
                      <div className="text-[11px] text-stone-500">
                        {tr("Kalt-Äquivalent (20 °C)", "Cold Equivalent (20 °C)")}
                      </div>
                      <div className="text-2xl font-extrabold text-sky-700 dark:text-sky-400 tabular-nums">
                        {formatNum(converted.coldL, 1)} L
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-300 tabular-nums">
                    <span>
                      {tr("Füllhöhe", "Height")}: <strong>{formatNum(converted.fillCm, 1)} cm</strong>
                      {converted.rimCm !== null && (
                        <>
                          {" · "}
                          {tr("Freibord", "Rim")}:{" "}
                          <strong>{formatNum(converted.rimCm, 1)} cm</strong>
                        </>
                      )}
                    </span>
                    {converted.aboveNet && (
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        ⚠ {tr("Über Netto-Volumen", "Above net vol.")} ({formatNum(activeNetVol, 0)} L)
                      </span>
                    )}
                  </div>

                  {!readOnly && (
                    <div className="space-y-1.5 pt-1 border-t border-sky-200/70 dark:border-sky-900/60">
                      <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                        {tr("Direkt als Messwert im Sud speichern:", "Save directly as brew reading:")}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            applyReading(tr("Pfannevoll gespeichert", "Pre-boil saved"), {
                              measured_pre_boil_volume_l: Number(converted.hotL.toFixed(2)),
                            })
                          }
                        >
                          {tr("Pfannevoll", "Pre-Boil")} ({formatNum(converted.hotL, 1)} L)
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            applyReading(tr("Zwischenpeilung gespeichert", "Mid-boil saved"), {
                              actual_mid_boil_volume_l: Number(converted.hotL.toFixed(2)),
                              actual_mid_boil_min:
                                draft.actual_mid_boil_min ?? Math.max(15, Math.round(draft.boil_time_min / 2)),
                            })
                          }
                        >
                          {tr("Zwischenpeilung", "Mid-Boil")} ({formatNum(converted.hotL, 1)} L)
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            applyReading(tr("Ausschlag gespeichert", "Post-boil saved"), {
                              measured_post_boil_volume_l: Number(
                                (tempMode === "hot" ? converted.castOutColdL : converted.coldL).toFixed(2)
                              ),
                            })
                          }
                        >
                          {tr("Ausschlag kalt", "Cast-Out")} (
                          {formatNum(tempMode === "hot" ? converted.castOutColdL : converted.coldL, 1)} L)
                        </Button>
                      </div>
                      {appliedLabel && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check className="h-3.5 w-3.5" /> {appliedLabel}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Batch Gauging Milestones */}
          {tab === "batch" && (
            <div className="space-y-2.5">
              {draft.calculations.volume_timeline.map((pt, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/60 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                      {pt.label}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                      {vesselLabel(pt.vessel)} · {formatNum(pt.temp_c, 0)} °C · {pt.time_min} min
                    </div>
                    {pt.actual_volume_l != null && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                        {tr("Ist", "Actual")}: {formatNum(pt.actual_volume_l, 1)} L
                        {pt.actual_fill_height_cm != null
                          ? ` (${formatNum(pt.actual_fill_height_cm, 1)} cm)`
                          : ""}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-base font-extrabold text-sky-700 dark:text-sky-400">
                      {formatNum(pt.volume_l, 1)} L
                    </div>
                    {pt.fill_height_cm != null && (
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        ↑ {formatNum(pt.fill_height_cm, 1)} cm
                      </div>
                    )}
                    {pt.rim_distance_cm != null && (
                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        ↓ {formatNum(pt.rim_distance_cm, 1)} cm {tr("v. Rand", "rim")}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: Full Vessel Dipstick Table */}
          {tab === "table" && lPerCm && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                  Ø {formatNum(activeDia ?? 0, 1)} cm
                  {activeHeight ? ` × H ${formatNum(activeHeight, 1)} cm` : ""} ·{" "}
                  <strong>{formatNum(lPerCm, 2)} L/cm</strong>
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 5, 10].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStepL(s)}
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        stepL === s
                          ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                          : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                      }`}
                    >
                      {s} L
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800 max-h-[48vh]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-stone-50 dark:bg-stone-800 text-left font-semibold text-stone-500 dark:text-stone-400">
                    <tr className="border-b border-stone-200 dark:border-stone-700">
                      <th className="px-3 py-2">{tr("Vol.", "Vol.")}</th>
                      <th className="px-3 py-2 text-right">{tr("Kalt Boden", "Cold Btm")}</th>
                      {activeHeight && (
                        <th className="px-3 py-2 text-right">{tr("Kalt Rand", "Cold Rim")}</th>
                      )}
                      <th className="px-3 py-2 text-right">{tr("Heiß Boden", "Hot Btm")}</th>
                      {activeHeight && (
                        <th className="px-3 py-2 text-right">{tr("Heiß Rand", "Hot Rim")}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 tabular-nums">
                    {tableRows.map((r) => (
                      <tr
                        key={r.vol}
                        className={
                          r.aboveNet
                            ? "bg-amber-50/50 dark:bg-amber-950/20 text-stone-500"
                            : "hover:bg-stone-50 dark:hover:bg-stone-800/50"
                        }
                      >
                        <td className="px-3 py-1.5 font-bold text-stone-900 dark:text-stone-100">
                          {formatNum(r.vol, 0)} L
                        </td>
                        <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400 font-semibold">
                          {formatNum(r.hCold, 1)} cm
                        </td>
                        {activeHeight && (
                          <td className="px-3 py-1.5 text-right text-stone-600 dark:text-stone-300">
                            {r.rimCold !== null ? `${formatNum(r.rimCold, 1)} cm` : "–"}
                          </td>
                        )}
                        <td className="px-3 py-1.5 text-right text-amber-700 dark:text-amber-400 font-semibold">
                          {formatNum(r.hHot, 1)} cm
                        </td>
                        {activeHeight && (
                          <td className="px-3 py-1.5 text-right text-stone-600 dark:text-stone-300">
                            {r.rimHot !== null ? `${formatNum(r.rimHot, 1)} cm` : "–"}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

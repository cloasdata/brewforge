import { useEffect, useState } from "react";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Input } from "../ui/primitives";

type VolumeMode = "l" | "cm_bottom" | "cm_rim";
type GravityMode = "plato" | "brix";

const WORT_CORRECTION_FACTOR = 1.03;

function calcLitersPerCm(diameterCm: number | null | undefined): number | null {
  if (!diameterCm || diameterCm <= 0) return null;
  const r = diameterCm / 2;
  return (Math.PI * r * r) / 1000;
}

interface VolumeMeasureInputProps {
  valueL: number | null;
  onChangeL: (val: number | null) => void;
  placeholderL?: number;
  diameterCm?: number | null;
  heightCm?: number | null;
  /** If true, cm readings refer to hot kettle wort (100 °C) and convert to cold cast-out volume (-trub, *shrink). */
  hotKettleToCold?: boolean;
  coolingShrinkagePct?: number;
  trubLossL?: number;
  disabled?: boolean;
}

export function VolumeMeasureInput({
  valueL,
  onChangeL,
  placeholderL,
  diameterCm,
  heightCm,
  hotKettleToCold = false,
  coolingShrinkagePct = 4.0,
  trubLossL = 0.0,
  disabled = false,
}: VolumeMeasureInputProps) {
  const { tr } = useI18n();
  const lPerCm = calcLitersPerCm(diameterCm);
  const hasRim = Boolean(lPerCm && heightCm && heightCm > 0);
  const shrink = Math.max(0.85, 1 - coolingShrinkagePct / 100);

  const [mode, setMode] = useState<VolumeMode>("l");
  const [rawInput, setRawInput] = useState<string>("");

  const litersToDisplayValue = (liters: number | null, m: VolumeMode): string => {
    if (liters === null || Number.isNaN(liters)) return "";
    if (m === "l" || !lPerCm) return String(Number(liters.toFixed(2)));
    const vesselL = hotKettleToCold ? liters / shrink + trubLossL : liters;
    const fillCm = vesselL / lPerCm;
    if (m === "cm_rim" && heightCm) {
      return String(Number(Math.max(0, heightCm - fillCm).toFixed(1)));
    }
    return String(Number(fillCm.toFixed(1)));
  };

  useEffect(() => {
    setRawInput(litersToDisplayValue(valueL, mode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueL, mode, diameterCm, heightCm]);

  const handleTextChange = (text: string) => {
    setRawInput(text);
    const trimmed = text.trim().replace(",", ".");
    if (trimmed === "") {
      onChangeL(null);
      return;
    }
    const num = Number(trimmed);
    if (Number.isNaN(num) || num < 0) return;

    if (mode === "l" || !lPerCm) {
      onChangeL(Number(num.toFixed(2)));
      return;
    }

    const fillCm = mode === "cm_rim" && heightCm ? Math.max(0, heightCm - num) : num;
    const vesselL = fillCm * lPerCm;
    const finalL = hotKettleToCold ? Math.max(0, (vesselL - trubLossL) * shrink) : vesselL;
    onChangeL(Number(finalL.toFixed(2)));
  };

  const placeholderText =
    placeholderL !== undefined ? litersToDisplayValue(placeholderL, mode) : "";

  const effectiveL = valueL ?? placeholderL ?? null;
  const previewFillCm =
    lPerCm && effectiveL !== null
      ? (hotKettleToCold ? effectiveL / shrink + trubLossL : effectiveL) / lPerCm
      : null;
  const previewRimCm =
    previewFillCm !== null && heightCm && heightCm > 0 ? heightCm - previewFillCm : null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Input
          type="number"
          inputMode="decimal"
          step={mode === "l" ? "0.1" : "0.5"}
          disabled={disabled}
          placeholder={placeholderText}
          value={rawInput}
          onChange={(e) => handleTextChange(e.target.value)}
          className="min-h-[42px] text-base sm:text-sm tabular-nums"
        />
        {lPerCm && (
          <div className="inline-flex shrink-0 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 p-0.5 text-[11px] font-semibold">
            {(
              [
                ["l", "L"],
                ["cm_bottom", tr("cm B", "cm B")],
                ...(hasRim ? [["cm_rim", tr("cm R", "cm R")]] : []),
              ] as Array<[VolumeMode, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                disabled={disabled}
                title={
                  k === "l"
                    ? tr("Direkt in Litern", "Direct in liters")
                    : k === "cm_bottom"
                      ? tr("Peilstab: cm vom Boden", "Dipstick: cm from bottom")
                      : tr("Peilstab: cm vom oberen Rand", "Dipstick: cm from top rim")
                }
                onClick={() => setMode(k)}
                className={`rounded-md px-2 py-1.5 cursor-pointer transition-colors ${
                  mode === k
                    ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                    : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>

      {lPerCm && (
        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
          {valueL !== null ? (
            <span>
              {mode !== "l" && (
                <>
                  <strong className="text-sky-700 dark:text-sky-400">
                    {formatNum(valueL, 1)} L{hotKettleToCold ? ` ${tr("kalt", "cold")}` : ""}
                  </strong>
                  {" · "}
                </>
              )}
              {previewFillCm !== null && (
                <span>
                  {tr("Boden", "Bottom")} {formatNum(previewFillCm, 1)} cm
                </span>
              )}
              {previewRimCm !== null && (
                <span>
                  {" · "}
                  {tr("Rand", "Rim")} {formatNum(previewRimCm, 1)} cm
                </span>
              )}
            </span>
          ) : (
            <span>
              {placeholderL !== undefined && previewFillCm !== null
                ? `${tr("Soll", "Target")}: ${formatNum(placeholderL, 1)} L (${formatNum(previewFillCm, 1)} cm${
                    previewRimCm !== null ? ` / ${tr("Rand", "Rim")} ${formatNum(previewRimCm, 1)} cm` : ""
                  })`
                : `${formatNum(lPerCm, 2)} L/cm`}
            </span>
          )}
          {mode !== "l" && hotKettleToCold && (
            <span className="text-[10px] text-amber-700 dark:text-amber-400">
              {tr("Heiß → Kalt inkl. Trub", "Hot → Cold incl. trub")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface GravityMeasureInputProps {
  valuePlato: number | null;
  onChangePlato: (val: number | null) => void;
  placeholderPlato?: number;
  disabled?: boolean;
}

export function GravityMeasureInput({
  valuePlato,
  onChangePlato,
  placeholderPlato,
  disabled = false,
}: GravityMeasureInputProps) {
  const { tr } = useI18n();
  const [mode, setMode] = useState<GravityMode>("plato");
  const [rawInput, setRawInput] = useState<string>("");

  const platoToDisplay = (p: number | null, m: GravityMode): string => {
    if (p === null || Number.isNaN(p)) return "";
    if (m === "brix") return String(Number((p * WORT_CORRECTION_FACTOR).toFixed(1)));
    return String(Number(p.toFixed(2)));
  };

  useEffect(() => {
    setRawInput(platoToDisplay(valuePlato, mode));
  }, [valuePlato, mode]);

  const handleTextChange = (text: string) => {
    setRawInput(text);
    const trimmed = text.trim().replace(",", ".");
    if (trimmed === "") {
      onChangePlato(null);
      return;
    }
    const num = Number(trimmed);
    if (Number.isNaN(num) || num < 0) return;
    if (mode === "brix") {
      onChangePlato(Number((num / WORT_CORRECTION_FACTOR).toFixed(2)));
    } else {
      onChangePlato(Number(num.toFixed(2)));
    }
  };

  const placeholderText =
    placeholderPlato !== undefined ? platoToDisplay(placeholderPlato, mode) : "";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Input
          type="number"
          inputMode="decimal"
          step="0.1"
          disabled={disabled}
          placeholder={placeholderText}
          value={rawInput}
          onChange={(e) => handleTextChange(e.target.value)}
          className="min-h-[42px] text-base sm:text-sm tabular-nums"
        />
        <div className="inline-flex shrink-0 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 p-0.5 text-[11px] font-semibold">
          {(
            [
              ["plato", "°P"],
              ["brix", "°Brix"],
            ] as Array<[GravityMode, string]>
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              disabled={disabled}
              onClick={() => setMode(k)}
              className={`rounded-md px-2 py-1.5 cursor-pointer transition-colors ${
                mode === k
                  ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                  : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>
      <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
        {valuePlato !== null ? (
          mode === "brix" ? (
            <span>
              <strong className="text-amber-700 dark:text-amber-300">
                {formatNum(valuePlato, 1)} °P
              </strong>{" "}
              ({tr("WCF 1,03 korrigiert", "WCF 1.03 adjusted")})
            </span>
          ) : (
            <span>≈ {formatNum(valuePlato * WORT_CORRECTION_FACTOR, 1)} °Brix</span>
          )
        ) : placeholderPlato !== undefined ? (
          <span>
            {tr("Soll", "Target")}: {formatNum(placeholderPlato, 1)} °P (
            {formatNum(placeholderPlato * WORT_CORRECTION_FACTOR, 1)} °Brix)
          </span>
        ) : null}
      </div>
    </div>
  );
}

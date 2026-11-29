import { useState } from "react";
import { apiRequest } from "../api/client";
import { useI18n } from "../context/I18nContext";
import { formatNum } from "../utils/brewing";
import { Button, Card, CardHeader, Field, Input } from "../components/ui/primitives";

export function CalculatorsPage() {
  const { dict, tr } = useI18n();

  // 1. Refractometer
  const [refIn, setRefIn] = useState({ og_plato: 12.5, current_brix: 6.5, wort_correction_factor: 1.03 });
  const [refOut, setRefOut] = useState<{
    apparent_fg_plato: number;
    real_fg_plato: number;
    apparent_attenuation_pct: number;
    abv_pct: number;
    kcal_per_100ml: number;
  } | null>(null);

  // 2. Hydrometer Temperature Correction
  const [hydIn, setHydIn] = useState({ measured_plato: 11.8, measured_temp_c: 28, calibration_temp_c: 20 });
  const [hydOut, setHydOut] = useState<{ corrected_plato: number; corrected_sg: number } | null>(null);

  // 3. Carbonation / Spunding
  const [carbIn, setCarbIn] = useState({
    volume_l: 20,
    target_co2_g_l: 5.0,
    temp_c: 20,
    og_plato: 12.5,
    fg_plato: 2.5,
  });
  const [carbOut, setCarbOut] = useState<{
    residual_co2_g_l: number;
    keg_pressure_bar: number;
    sugar_g_per_l: number;
    sugar_total_g: number;
    dextrose_g_per_l: number;
    dextrose_total_g: number;
    speise_total_l: number;
  } | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          {dict.nav.calculators}
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
          {tr(
            "Schnelle Hilfsrechner für Refraktometer, Spindel-Temperaturkorrektur und Karbonisierung.",
            "Quick helper calculators for refractometer correction, hydrometer temperature adjustment, and carbonation."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Refractometer */}
        <Card>
          <CardHeader
            title={tr("Refraktometer (Alkoholfehler)", "Refractometer (Alcohol Correction)")}
            subtitle={tr(
              "Korrektur nach Sean Terrill während/nach der Gärung",
              "Sean Terrill correction during/after fermentation"
            )}
          />
          <div className="p-5 space-y-3">
            <Field label={tr("Stammwürze (°P)", "Original Gravity (°P)")}>
              <Input
                type="number"
                step="0.1"
                value={refIn.og_plato}
                onChange={(e) => setRefIn({ ...refIn, og_plato: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Aktueller Messwert (°Brix)", "Current Reading (°Brix)")}>
              <Input
                type="number"
                step="0.1"
                value={refIn.current_brix}
                onChange={(e) => setRefIn({ ...refIn, current_brix: Number(e.target.value) })}
              />
            </Field>
            <Field
              label={tr(
                "Würzekorrekturfaktor (Standard 1,03)",
                "Wort Correction Factor (Default 1.03)"
              )}
            >
              <Input
                type="number"
                step="0.01"
                value={refIn.wort_correction_factor}
                onChange={(e) =>
                  setRefIn({ ...refIn, wort_correction_factor: Number(e.target.value) })
                }
              />
            </Field>
            <Button
              className="w-full"
              onClick={async () => {
                const res = await apiRequest<typeof refOut>("/api/calculators/refractometer", {
                  method: "POST",
                  body: JSON.stringify(refIn),
                });
                setRefOut(res);
              }}
            >
              {tr("Berechnen", "Calculate")}
            </Button>

            {refOut && (
              <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/70 p-3.5 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Scheinb. Restextrakt:", "Apparent Final Gravity:")}
                  </span>
                  <strong className="tabular-nums">{formatNum(refOut.apparent_fg_plato, 2)} °P</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Wirklicher Restextrakt:", "Real Final Gravity:")}
                  </span>
                  <strong className="tabular-nums">{formatNum(refOut.real_fg_plato, 2)} °P</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Vergärungsgrad (sEVG):", "Apparent Attenuation:")}
                  </span>
                  <strong className="tabular-nums">
                    {formatNum(refOut.apparent_attenuation_pct, 1)} %
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Alkoholgehalt:", "Alcohol (ABV):")}
                  </span>
                  <strong className="tabular-nums text-amber-800 dark:text-amber-300">
                    {formatNum(refOut.abv_pct, 2)} % {tr("vol", "ABV")}
                  </strong>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Hydrometer Correction */}
        <Card>
          <CardHeader
            title={tr("Spindel-Temperaturkorrektur", "Hydrometer Temp. Correction")}
            subtitle={tr(
              "Korrigiert Spindelmessungen außerhalb der Eichtemperatur",
              "Adjusts hydrometer readings taken away from calibration temperature"
            )}
          />
          <div className="p-5 space-y-3">
            <Field label={tr("Abgelesener Wert (°P)", "Measured Reading (°P)")}>
              <Input
                type="number"
                step="0.1"
                value={hydIn.measured_plato}
                onChange={(e) => setHydIn({ ...hydIn, measured_plato: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Messtemperatur (°C)", "Sample Temperature (°C)")}>
              <Input
                type="number"
                step="0.5"
                value={hydIn.measured_temp_c}
                onChange={(e) => setHydIn({ ...hydIn, measured_temp_c: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Eichtemperatur der Spindel (°C)", "Hydrometer Calibration Temp. (°C)")}>
              <Input
                type="number"
                step="1"
                value={hydIn.calibration_temp_c}
                onChange={(e) =>
                  setHydIn({ ...hydIn, calibration_temp_c: Number(e.target.value) })
                }
              />
            </Field>
            <Button
              className="w-full"
              onClick={async () => {
                const res = await apiRequest<typeof hydOut>("/api/calculators/hydrometer", {
                  method: "POST",
                  body: JSON.stringify(hydIn),
                });
                setHydOut(res);
              }}
            >
              {tr("Berechnen", "Calculate")}
            </Button>

            {hydOut && (
              <div className="rounded-lg bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/70 p-3.5 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Korrigierte Stammwürze:", "Corrected Gravity:")}
                  </span>
                  <strong className="tabular-nums text-sky-900 dark:text-sky-300">
                    {formatNum(hydOut.corrected_plato, 2)} °P
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Spezifische Dichte (SG):", "Specific Gravity (SG):")}
                  </span>
                  <strong className="tabular-nums">{formatNum(hydOut.corrected_sg, 4)}</strong>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Carbonation */}
        <Card>
          <CardHeader
            title={tr("Karbonisierung & Spundung", "Carbonation & Spunding")}
            subtitle={tr(
              "Zucker, Traubenzucker, Speise & Keg-Spundungsdruck",
              "Table sugar, dextrose, speise & keg spunding pressure"
            )}
          />
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("Jungbiermenge (L)", "Beer Volume (L)")}>
                <Input
                  type="number"
                  step="0.5"
                  value={carbIn.volume_l}
                  onChange={(e) => setCarbIn({ ...carbIn, volume_l: Number(e.target.value) })}
                />
              </Field>
              <Field label={tr("Ziel-CO₂ (g/L)", "Target CO₂ (g/L)")}>
                <Input
                  type="number"
                  step="0.1"
                  value={carbIn.target_co2_g_l}
                  onChange={(e) =>
                    setCarbIn({ ...carbIn, target_co2_g_l: Number(e.target.value) })
                  }
                />
              </Field>
              <Field label={tr("Jungbiertemp. (°C)", "Beer Temp. (°C)")}>
                <Input
                  type="number"
                  step="0.5"
                  value={carbIn.temp_c}
                  onChange={(e) => setCarbIn({ ...carbIn, temp_c: Number(e.target.value) })}
                />
              </Field>
              <Field label={tr("Stammwürze / FG (°P)", "OG / FG (°P)")}>
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    step="0.1"
                    value={carbIn.og_plato}
                    onChange={(e) => setCarbIn({ ...carbIn, og_plato: Number(e.target.value) })}
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={carbIn.fg_plato}
                    onChange={(e) => setCarbIn({ ...carbIn, fg_plato: Number(e.target.value) })}
                  />
                </div>
              </Field>
            </div>
            <Button
              className="w-full"
              onClick={async () => {
                const res = await apiRequest<typeof carbOut>("/api/calculators/carbonation", {
                  method: "POST",
                  body: JSON.stringify(carbIn),
                });
                setCarbOut(res);
              }}
            >
              {tr("Berechnen", "Calculate")}
            </Button>

            {carbOut && (
              <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/70 p-3.5 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Rest-CO₂ im Jungbier:", "Residual CO₂ in Beer:")}
                  </span>
                  <strong className="tabular-nums">{formatNum(carbOut.residual_co2_g_l, 2)} g/L</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Spundungsdruck:", "Keg / Spunding Pressure:")}
                  </span>
                  <strong className="tabular-nums">{formatNum(carbOut.keg_pressure_bar, 2)} bar</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Haushaltszucker:", "Table Sugar:")}
                  </span>
                  <strong className="tabular-nums text-emerald-900 dark:text-emerald-300">
                    {formatNum(carbOut.sugar_total_g, 0)} g ({formatNum(carbOut.sugar_g_per_l, 1)} g/L)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Traubenzucker:", "Dextrose (Corn Sugar):")}
                  </span>
                  <strong className="tabular-nums">
                    {formatNum(carbOut.dextrose_total_g, 0)} g ({formatNum(carbOut.dextrose_g_per_l, 1)} g/L)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {tr("Speisemenge:", "Speise Volume:")}
                  </span>
                  <strong className="tabular-nums">{formatNum(carbOut.speise_total_l, 2)} L</strong>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

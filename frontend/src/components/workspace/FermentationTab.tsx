import { useState } from "react";
import { Archive, CheckCircle2, Hourglass, Plus, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAddFermentationEntry, useDeleteFermentationEntry } from "../../api/hooks";
import type { BrewDetail, PrimingAgent, ReadingType } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatDate, formatNum } from "../../utils/brewing";
import { Button, Card, CardHeader, Field, Input, KpiTile, Select } from "../ui/primitives";

interface Props {
  draft: BrewDetail;
  onChange: (patch: Partial<BrewDetail>) => void;
}

function toLocalDateTimeInput(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function FermentationTab({ draft, onChange }: Props) {
  const { dict, tr } = useI18n();
  const addEntry = useAddFermentationEntry(draft.id);
  const delEntry = useDeleteFermentationEntry(draft.id);

  const defaultTemp = draft.calculations.fermentation_plan
    ? String(draft.calculations.fermentation_plan.effective_fermentation_temp_c)
    : "19.5";

  const [newEntry, setNewEntry] = useState({
    measured_at: toLocalDateTimeInput(),
    reading_type: "plato" as ReadingType,
    raw_value: "",
    temp_c: defaultTemp,
    notes: "",
  });

  const calc = draft.calculations;
  const carb = calc.carbonation;

  const chartData = calc.fermentation_series.map((p) => ({
    date: formatDate(p.measured_at),
    plato: p.corrected_plato,
    temp: p.temp_c,
    abv: p.abv_pct,
  }));

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntry.raw_value) return;
    const parsedDate = newEntry.measured_at ? new Date(newEntry.measured_at) : null;
    await addEntry.mutateAsync({
      measured_at:
        parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : undefined,
      reading_type: newEntry.reading_type,
      raw_value: Number(newEntry.raw_value),
      temp_c: Number(newEntry.temp_c) || 20,
      notes: newEntry.notes,
    });
    setNewEntry({ ...newEntry, raw_value: "", notes: "" });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title={tr("Gärverlauf (Restextrakt & Temperatur)", "Fermentation Curve (Gravity & Temperature)")}
            subtitle={tr(
              "Refraktometer-Werte (°Brix) werden automatisch nach Sean Terrill alkoholfehler-korrigiert",
              "Refractometer readings (°Brix) are automatically alcohol-corrected via Sean Terrill"
            )}
          />
          <div className="p-5 h-72">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-stone-400">
                {tr("Noch keine Gärmessungen eingetragen.", "No fermentation readings logged yet.")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="left" unit=" °P" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" unit=" °C" tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="plato"
                    name={tr("Restextrakt (°P)", "Gravity (°P)")}
                    stroke="#d97706"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="temp"
                    name={tr("Temperatur (°C)", "Temperature (°C)")}
                    stroke="#0284c7"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title={tr("Messwert hinzufügen", "Add Reading")} />
          <form onSubmit={handleAddMeasurement} className="p-5 space-y-3">
            <Field label={tr("Datum & Uhrzeit", "Date & Time")}>
              <Input
                type="datetime-local"
                value={newEntry.measured_at}
                onChange={(e) => setNewEntry({ ...newEntry, measured_at: e.target.value })}
              />
            </Field>
            <Field label={tr("Messart", "Measurement Type")}>
              <Select
                value={newEntry.reading_type}
                onChange={(e) =>
                  setNewEntry({ ...newEntry, reading_type: e.target.value as ReadingType })
                }
              >
                <option value="plato">{tr("Spindel (°Plato)", "Hydrometer (°Plato)")}</option>
                <option value="brix">
                  {tr("Refraktometer (°Brix – Auto-Korrektur)", "Refractometer (°Brix – Auto-corrected)")}
                </option>
                <option value="sg">
                  {tr("Spezifische Dichte (SG, z. B. 1.012)", "Specific Gravity (SG, e.g. 1.012)")}
                </option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("Messwert *", "Reading *")}>
                <Input
                  type="number"
                  step="0.01"
                  required
                  placeholder={newEntry.reading_type === "sg" ? "1.012" : "5.4"}
                  value={newEntry.raw_value}
                  onChange={(e) => setNewEntry({ ...newEntry, raw_value: e.target.value })}
                />
              </Field>
              <Field label={tr("Temp. (°C)", "Temp. (°C)")}>
                <Input
                  type="number"
                  step="0.5"
                  value={newEntry.temp_c}
                  onChange={(e) => setNewEntry({ ...newEntry, temp_c: e.target.value })}
                />
              </Field>
            </div>
            <Field label={tr("Bemerkung", "Note")}>
              <Input
                placeholder={tr("z. B. Hochkräusen, Diacetylrast…", "e.g. High krausen, diacetyl rest…")}
                value={newEntry.notes}
                onChange={(e) => setNewEntry({ ...newEntry, notes: e.target.value })}
              />
            </Field>
            <Button type="submit" className="w-full" disabled={addEntry.isPending}>
              <Plus className="h-4 w-4" /> {tr("Messpunkt erfassen", "Log Reading")}
            </Button>
          </form>
        </Card>
      </div>

      <Card>
        <CardHeader title={tr("Gärprotokoll", "Fermentation Log")} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                <th className="px-5 py-2.5">{tr("Datum", "Date")}</th>
                <th className="px-4 py-2.5">{tr("Rohwert", "Raw Reading")}</th>
                <th className="px-4 py-2.5 text-right">{tr("Korrigiert (°P)", "Corrected (°P)")}</th>
                <th className="px-4 py-2.5 text-right">{tr("Temp.", "Temp.")}</th>
                <th className="px-4 py-2.5 text-right">{tr("sEVG", "App. Att.")}</th>
                <th className="px-4 py-2.5 text-right">{tr("Alkohol", "ABV")}</th>
                <th className="px-4 py-2.5">{tr("Notiz", "Note")}</th>
                <th className="px-4 py-2.5 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {calc.fermentation_series.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-6 text-center text-stone-400">
                    {tr("Noch keine Messwerte gespeichert.", "No readings saved yet.")}
                  </td>
                </tr>
              ) : (
                calc.fermentation_series.map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-2.5 tabular-nums">{formatDate(row.measured_at)}</td>
                    <td className="px-4 py-2.5 tabular-nums text-stone-600">
                      {row.raw_value}{" "}
                      {row.reading_type === "brix" ? "°Brix" : row.reading_type === "sg" ? "SG" : "°P"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                      {formatNum(row.corrected_plato, 2)} °P
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatNum(row.temp_c, 1)} °C
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatNum(row.apparent_attenuation_pct, 1)} %
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-amber-800 tabular-nums">
                      {formatNum(row.abv_pct, 2)} %
                    </td>
                    <td className="px-4 py-2.5 text-stone-500">{row.notes}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Button size="sm" variant="ghost" onClick={() => delEntry.mutate(row.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={tr("Abfüllung, Reifung & Karbonisierung", "Packaging, Maturation & Carbonation")}
          subtitle={tr(
            "Automatische Berechnung von Zucker, Traubenzucker, Speise und Spundungsdruck",
            "Automatic calculation of table sugar, dextrose, speise, and keg pressure"
          )}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {draft.status === "gaerung" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onChange({ status: "reifung" })}
                >
                  <Hourglass className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                  {tr("In Reifung übergeben", "Move to Maturation")}
                </Button>
              )}
              {draft.status === "reifung" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onChange({
                      status: "abgefuellt",
                      bottled_at: draft.bottled_at ?? new Date().toISOString(),
                    })
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  {tr("Als abgefüllt markieren", "Mark as Packaged")}
                </Button>
              )}
              {draft.status === "abgefuellt" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onChange({ status: "verbraucht" })}
                >
                  <Archive className="h-3.5 w-3.5 text-stone-500" />
                  {tr("Als verbraucht archivieren", "Archive as Consumed")}
                </Button>
              )}
            </div>
          }
        />
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <Field label={tr("Abfülldatum", "Packaging Date")}>
              <Input
                type="date"
                value={draft.bottled_at ? draft.bottled_at.slice(0, 10) : ""}
                onChange={(e) =>
                  onChange({
                    bottled_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
              />
            </Field>
            <Field label={tr("Jungbiermenge (L)", "Packaged Volume (L)")}>
              <Input
                type="number"
                step="0.1"
                value={draft.bottled_volume_l ?? ""}
                placeholder={String(draft.target_volume_l)}
                onChange={(e) =>
                  onChange({
                    bottled_volume_l: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
            </Field>
            <Field label={tr("Restextrakt Abfüllung (°P)", "Final Gravity (°P)")}>
              <Input
                type="number"
                step="0.1"
                value={draft.measured_fg_plato ?? ""}
                onChange={(e) =>
                  onChange({
                    measured_fg_plato: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
            </Field>
            <Field label={tr("Ziel-CO₂ (g/L)", "Target CO₂ (g/L)")}>
              <Input
                type="number"
                step="0.1"
                value={draft.target_co2_g_l}
                onChange={(e) => onChange({ target_co2_g_l: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Jungbiertemp. (°C)", "Beer Temp. (°C)")}>
              <Input
                type="number"
                step="0.5"
                value={draft.bottling_temp_c}
                onChange={(e) => onChange({ bottling_temp_c: Number(e.target.value) })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiTile
              label={tr("Haushaltszucker", "Table Sugar (Sucrose)")}
              value={`${formatNum(carb.sugar_total_g, 0)} g`}
              sub={`${formatNum(carb.sugar_g_per_l, 1)} g/L · ${tr("Rest-CO₂", "Residual CO₂")} ${formatNum(
                carb.residual_co2_g_l,
                2
              )} g/L`}
            />
            <KpiTile
              label={tr("Traubenzucker (Dextrose)", "Corn Sugar (Dextrose)")}
              value={`${formatNum(carb.dextrose_total_g, 0)} g`}
              sub={`${formatNum(carb.dextrose_g_per_l, 1)} g/L`}
            />
            <KpiTile
              label={tr("Speisemenge", "Speise Volume")}
              value={`${formatNum(carb.speise_total_l, 2)} L`}
              sub={tr("aus eigener Würze", "from unfermented wort")}
            />
            <KpiTile
              label={tr("Spundungsdruck (Keg)", "Keg Pressure")}
              value={`${formatNum(carb.keg_pressure_bar, 2)} bar`}
              sub={`${tr("bei", "at")} ${formatNum(draft.bottling_temp_c, 1)} °C`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-stone-100 pt-4">
            <Field label={tr("Karbonisierungsart", "Carbonation Method")}>
              <Select
                value={draft.priming_agent}
                onChange={(e) => onChange({ priming_agent: e.target.value as PrimingAgent })}
              >
                {Object.entries(dict.primingAgent).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Verkostungs-Bewertung", "Tasting Rating")}>
              <Select
                value={draft.rating ?? ""}
                onChange={(e) =>
                  onChange({ rating: e.target.value ? Number(e.target.value) : null })
                }
              >
                <option value="">{tr("Noch nicht bewertet", "Not rated yet")}</option>
                <option value="5">{tr("★★★★★ (5 – Hervorragend)", "★★★★★ (5 – Outstanding)")}</option>
                <option value="4">{tr("★★★★☆ (4 – Sehr gut)", "★★★★☆ (4 – Very good)")}</option>
                <option value="3">{tr("★★★☆☆ (3 – Solide)", "★★★☆☆ (3 – Solid)")}</option>
                <option value="2">{tr("★★☆☆☆ (2 – Ausbaufähig)", "★★☆☆☆ (2 – Needs work)")}</option>
                <option value="1">{tr("★☆☆☆☆ (1 – Fehlgeschlagen)", "★☆☆☆☆ (1 – Flawed)")}</option>
              </Select>
            </Field>
            <Field
              label={tr("Verkostungsnotizen (Steckbrief)", "Tasting Notes (Beer Profile)")}
              hint={tr(
                "Erscheint direkt auf dem Bier-Steckbrief (unterstützt zusätzlich [[Titel: Wert]])",
                "Shown directly on the Beer Profile (also supports [[Label: Value]])"
              )}
            >
              <Input
                value={draft.tasting_notes}
                placeholder={tr("Schaum, Aroma, Bittere, Trinkfluss…", "Head, aroma, bitterness, drinkability…")}
                onChange={(e) => onChange({ tasting_notes: e.target.value })}
              />
            </Field>
          </div>
        </div>
      </Card>
    </div>
  );
}

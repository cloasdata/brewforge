import { useState } from "react";
import { AlertTriangle, Check, Flame, Pencil, Plus, Ruler, Trash2, Zap } from "lucide-react";
import {
  useCreateEquipment,
  useDeleteEquipment,
  useEquipment,
  useUpdateEquipment,
} from "../api/hooks";
import type { EnergySource, Equipment, LauterMethod } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatNum } from "../utils/brewing";
import { Button, Card, CardHeader, Field, Input, Modal, Select } from "../components/ui/primitives";

const ENERGY_DEFAULTS: Record<EnergySource, { price: number; eff: number; unit: string }> = {
  strom: { price: 0.35, eff: 85, unit: "€/kWh" },
  fluessiggas: { price: 2.8, eff: 55, unit: "€/kg" },
  festbrennstoff: { price: 0.45, eff: 35, unit: "€/kg" },
};

const EMPTY_EQ = {
  name: "",
  is_default: false,
  mash_efficiency_pct: 65,
  mash_water_ratio_l_per_kg: 3.5,
  lauter_method: "fly_sparge" as LauterMethod,
  evaporation_rate_l_per_h: 3.0,
  trub_loss_l: 1.5,
  underlet_water_l: 0.0,
  grain_absorption_l_per_kg: 0.96,
  mash_tun_volume_l: 30,
  boil_kettle_volume_l: 35,
  mash_tun_diameter_cm: null as number | null,
  mash_tun_height_cm: null as number | null,
  boil_kettle_diameter_cm: null as number | null,
  boil_kettle_height_cm: null as number | null,
  whirlpool_isomerization_min: 10,
  heating_rate_c_per_min: 1.0,
  cooling_shrinkage_pct: 4.0,
  energy_source: "strom" as EnergySource,
  energy_price_per_unit: 0.35,
  thermal_efficiency_pct: 85.0,
  energy_cost_per_brew: 4.5,
  notes: "",
};

export function EquipmentPage() {
  const { dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const { data: items = [], isLoading } = useEquipment();
  const createEq = useCreateEquipment();
  const updateEq = useUpdateEquipment();
  const deleteEq = useDeleteEquipment();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_EQ);
  const [dipstickEq, setDipstickEq] = useState<Equipment | null>(null);
  const [dipstickVessel, setDipstickVessel] = useState<"kettle" | "mash">("kettle");
  const [dipstickStepL, setDipstickStepL] = useState(5);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_EQ);
    setModalOpen(true);
  };

  const openEdit = (eq: Equipment) => {
    setEditingId(eq.id);
    setForm({
      name: eq.name,
      is_default: eq.is_default,
      mash_efficiency_pct: eq.mash_efficiency_pct,
      mash_water_ratio_l_per_kg: eq.mash_water_ratio_l_per_kg ?? 3.5,
      lauter_method: eq.lauter_method ?? "fly_sparge",
      evaporation_rate_l_per_h: eq.evaporation_rate_l_per_h,
      trub_loss_l: eq.trub_loss_l,
      underlet_water_l: eq.underlet_water_l,
      grain_absorption_l_per_kg: eq.grain_absorption_l_per_kg,
      mash_tun_volume_l: eq.mash_tun_volume_l,
      boil_kettle_volume_l: eq.boil_kettle_volume_l,
      mash_tun_diameter_cm: eq.mash_tun_diameter_cm,
      mash_tun_height_cm: eq.mash_tun_height_cm,
      boil_kettle_diameter_cm: eq.boil_kettle_diameter_cm,
      boil_kettle_height_cm: eq.boil_kettle_height_cm,
      whirlpool_isomerization_min: eq.whirlpool_isomerization_min,
      heating_rate_c_per_min: eq.heating_rate_c_per_min,
      cooling_shrinkage_pct: eq.cooling_shrinkage_pct,
      energy_source: eq.energy_source,
      energy_price_per_unit: eq.energy_price_per_unit,
      thermal_efficiency_pct: eq.thermal_efficiency_pct,
      energy_cost_per_brew: eq.energy_cost_per_brew,
      notes: eq.notes,
    });
    setModalOpen(true);
  };

  const lauterLabel = (m: LauterMethod | string | undefined) => {
    if (m === "batch_sparge_1") return tr("Batch Sparge (1×)", "Batch Sparge (1×)");
    if (m === "batch_sparge_2") return tr("Batch Sparge (2×)", "Batch Sparge (2×)");
    if (m === "no_sparge") return tr("No-Sparge / BIAB", "No-Sparge / BIAB");
    return tr("Überschwänzen (Fly)", "Fly Sparge");
  };

  const handleEnergySourceChange = (nextSource: EnergySource) => {
    const def = ENERGY_DEFAULTS[nextSource];
    setForm((prev) => ({
      ...prev,
      energy_source: nextSource,
      energy_price_per_unit: def.price,
      thermal_efficiency_pct: def.eff,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      await updateEq.mutateAsync({ id: editingId, payload: form });
    } else {
      await createEq.mutateAsync(form);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.equipment}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Anlagenparameter inkl. Kubatur, Vorlagewasser, Heizenergieträger (Strom, Gas, Holz) und Verlusten.",
              "System parameters incl. vessel volumes, underlet water, heating source (electric, gas, wood), and losses."
            )}
          </p>
        </div>
        {!isReadOnly && (
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> {tr("Neue Anlage", "New System")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-stone-500">
          {tr("Lade Anlagen…", "Loading equipment…")}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {items.map((eq) => {
            const unitLabel = eq.energy_source === "strom" ? "€/kWh" : "€/kg";
            return (
              <Card key={eq.id}>
                <CardHeader
                  title={eq.name}
                  subtitle={`${dict.energySource[eq.energy_source]} · ${formatNum(eq.energy_price_per_unit, 2)} ${unitLabel} · ${tr("Wirkungsgrad", "Efficiency")} ${formatNum(eq.thermal_efficiency_pct, 0)} %`}
                  action={
                    <div className="flex items-center gap-1.5">
                      {eq.is_default && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                          <Check className="h-3 w-3" /> {tr("Standard", "Default")}
                        </span>
                      )}
                      {(eq.boil_kettle_diameter_cm || eq.mash_tun_diameter_cm) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          title={tr("Peiltabelle anzeigen", "Show dipstick table")}
                          onClick={() => {
                            setDipstickVessel(eq.boil_kettle_diameter_cm ? "kettle" : "mash");
                            setDipstickStepL(eq.boil_kettle_volume_l > 60 ? 5 : 2);
                            setDipstickEq(eq);
                          }}
                        >
                          <Ruler className="h-3.5 w-3.5" /> {tr("Peiltabelle", "Dipstick")}
                        </Button>
                      )}
                      {!isReadOnly && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => openEdit(eq)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (
                                window.confirm(
                                  tr(
                                    `Anlage "${eq.name}" wirklich löschen?`,
                                    `Really delete system "${eq.name}"?`
                                  )
                                )
                              ) {
                                deleteEq.mutate(eq.id);
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </>
                      )}
                    </div>
                  }
                />
                <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Sudhausausbeute", "Brewhouse Eff.")}
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatNum(eq.mash_efficiency_pct, 1)} %
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Hauptgussfaktor", "Mash Ratio")}
                    </div>
                    <div className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                      1 : {formatNum(eq.mash_water_ratio_l_per_kg ?? 3.5, 1)} L/kg
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Läuterverfahren", "Lautering")}
                    </div>
                    <div className="font-semibold text-stone-800 dark:text-stone-200">
                      {lauterLabel(eq.lauter_method)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Vorlagewasser", "Underlet Water")}
                    </div>
                    <div className="font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                      {formatNum(eq.underlet_water_l, 1)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Verdampfung", "Boil-Off")}
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatNum(eq.evaporation_rate_l_per_h, 1)} L/h
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Trubverlust", "Trub Loss")}
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatNum(eq.trub_loss_l, 1)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Maische / Pfanne", "Mash / Kettle")}
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatNum(eq.mash_tun_volume_l, 0)} / {formatNum(eq.boil_kettle_volume_l, 0)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Heizrate", "Heating Rate")}
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatNum(eq.heating_rate_c_per_min, 1)} °C/min
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Nachisomer.", "Post-Boil Iso.")}
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatNum(eq.whirlpool_isomerization_min, 0)} min
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Heizenergie", "Heating Energy")}
                    </div>
                    <div className="font-semibold inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      {eq.energy_source === "strom" ? (
                        <Zap className="h-3.5 w-3.5" />
                      ) : (
                        <Flame className="h-3.5 w-3.5" />
                      )}
                      {eq.energy_source === "strom"
                        ? tr("Strom", "Electric")
                        : eq.energy_source === "fluessiggas"
                          ? tr("Gas", "Gas")
                          : tr("Holz", "Wood")}
                    </div>
                  </div>
                </div>
                {(eq.boil_kettle_diameter_cm || eq.mash_tun_diameter_cm) && (
                  <div className="border-t border-stone-100 dark:border-stone-800 px-5 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
                    {eq.boil_kettle_diameter_cm && (() => {
                      const lPerCm = (Math.PI * (eq.boil_kettle_diameter_cm / 2) ** 2) / 1000;
                      const grossL = eq.boil_kettle_height_cm ? lPerCm * eq.boil_kettle_height_cm : null;
                      return (
                        <span className="tabular-nums">
                          <strong>{tr("Sudpfanne", "Kettle")}:</strong> Ø{" "}
                          {formatNum(eq.boil_kettle_diameter_cm, 1)} cm
                          {eq.boil_kettle_height_cm
                            ? ` × H ${formatNum(eq.boil_kettle_height_cm, 1)} cm`
                            : ""}{" "}
                          · {formatNum(lPerCm, 2)} L/cm
                          {grossL !== null && (
                            <>
                              {" "}
                              · <strong>{formatNum(grossL, 1)} L</strong>{" "}
                              {tr("Brutto", "gross")} / {formatNum(eq.boil_kettle_volume_l, 1)} L{" "}
                              {tr("Netto", "net")}
                            </>
                          )}
                        </span>
                      );
                    })()}
                    {eq.mash_tun_diameter_cm && (() => {
                      const lPerCm = (Math.PI * (eq.mash_tun_diameter_cm / 2) ** 2) / 1000;
                      const grossL = eq.mash_tun_height_cm ? lPerCm * eq.mash_tun_height_cm : null;
                      return (
                        <span className="tabular-nums">
                          <strong>{tr("Maischebottich", "Mash Tun")}:</strong> Ø{" "}
                          {formatNum(eq.mash_tun_diameter_cm, 1)} cm
                          {eq.mash_tun_height_cm
                            ? ` × H ${formatNum(eq.mash_tun_height_cm, 1)} cm`
                            : ""}{" "}
                          · {formatNum(lPerCm, 2)} L/cm
                          {grossL !== null && (
                            <>
                              {" "}
                              · <strong>{formatNum(grossL, 1)} L</strong>{" "}
                              {tr("Brutto", "gross")} / {formatNum(eq.mash_tun_volume_l, 1)} L{" "}
                              {tr("Netto", "net")}
                            </>
                          )}
                        </span>
                      );
                    })()}
                  </div>
                )}
                {eq.notes && (
                  <div className="border-t border-stone-100 dark:border-stone-800 px-5 py-3 text-xs text-stone-500 dark:text-stone-400">
                    {eq.notes}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={
          editingId
            ? tr("Brauanlage bearbeiten", "Edit Brewing System")
            : tr("Neue Brauanlage", "New Brewing System")
        }
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <Field label={tr("Anlagenname *", "System Name *")}>
            <Input
              required
              placeholder={tr("z. B. Sudwerk 50 L (Gas)", "e.g. 50 L Brewhouse (Gas)")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label={tr("Sudhausausbeute (%)", "Brewhouse Efficiency (%)")}>
              <Input
                type="number"
                step="0.5"
                value={form.mash_efficiency_pct}
                onChange={(e) =>
                  setForm({ ...form, mash_efficiency_pct: Number(e.target.value) })
                }
              />
            </Field>
            <Field
              label={tr("Hauptgussfaktor (L/kg)", "Default Mash Ratio (L/kg)")}
              hint={tr("Große Sude/Leistung: 3,8–4,2", "Large/high-power: 3.8–4.2")}
            >
              <Input
                type="number"
                step="0.1"
                min={1.5}
                max={10}
                value={form.mash_water_ratio_l_per_kg}
                onChange={(e) =>
                  setForm({ ...form, mash_water_ratio_l_per_kg: Number(e.target.value) })
                }
              />
            </Field>
            <Field
              label={tr("Vorlagewasser (L)", "Underlet Water (L)")}
              hint={tr("Reduziert den Nachguss", "Reduces sparge volume")}
            >
              <Input
                type="number"
                step="0.5"
                value={form.underlet_water_l}
                onChange={(e) =>
                  setForm({ ...form, underlet_water_l: Number(e.target.value) })
                }
              />
            </Field>
            <Field label={tr("Verdampfung (L/h)", "Boil-Off (L/h)")}>
              <Input
                type="number"
                step="0.1"
                value={form.evaporation_rate_l_per_h}
                onChange={(e) =>
                  setForm({ ...form, evaporation_rate_l_per_h: Number(e.target.value) })
                }
              />
            </Field>
          </div>

          <Field
            label={tr("Standard-Läuterverfahren", "Default Lautering Method")}
            hint={tr(
              "Steuert das dynamische Ausbeute-Modell für Nachguss- & Auswascheffekte",
              "Drives the dynamic efficiency model for sparge & rinse behavior"
            )}
          >
            <Select
              value={form.lauter_method}
              onChange={(e) =>
                setForm({ ...form, lauter_method: e.target.value as LauterMethod })
              }
            >
              <option value="fly_sparge">
                {tr("Kontinuierlich / Überschwänzen (Fly Sparge)", "Continuous / Fly Sparge")}
              </option>
              <option value="batch_sparge_1">
                {tr("Batch Sparge (1× Nachguss)", "Batch Sparge (1× rinse)")}
              </option>
              <option value="batch_sparge_2">
                {tr("Batch Sparge (2× Nachguss)", "Batch Sparge (2× rinses)")}
              </option>
              <option value="no_sparge">
                {tr("No-Sparge / BIAB (ohne Nachguss)", "No-Sparge / BIAB")}
              </option>
            </Select>
          </Field>

          <div className="grid grid-cols-3 gap-3">
            <Field
              label={tr("Maischebottich Netto (L)", "Mash Tun Net (L)")}
              hint={tr("Nutzvolumen (mit Freibord)", "Working volume (excl. headspace)")}
            >
              <Input
                type="number"
                step="0.5"
                value={form.mash_tun_volume_l}
                onChange={(e) =>
                  setForm({ ...form, mash_tun_volume_l: Number(e.target.value) })
                }
              />
            </Field>
            <Field
              label={tr("Sudpfanne Netto (L)", "Boil Kettle Net (L)")}
              hint={tr("Nutzvolumen (mit Freibord)", "Working volume (excl. headspace)")}
            >
              <Input
                type="number"
                step="0.5"
                value={form.boil_kettle_volume_l}
                onChange={(e) =>
                  setForm({ ...form, boil_kettle_volume_l: Number(e.target.value) })
                }
              />
            </Field>
            <Field label={tr("Trubverlust (L)", "Trub Loss (L)")}>
              <Input
                type="number"
                step="0.1"
                value={form.trub_loss_l}
                onChange={(e) => setForm({ ...form, trub_loss_l: Number(e.target.value) })}
              />
            </Field>
          </div>

          {(() => {
            const kettleLcm = form.boil_kettle_diameter_cm
              ? (Math.PI * (form.boil_kettle_diameter_cm / 2) ** 2) / 1000
              : null;
            const kettleGross =
              kettleLcm && form.boil_kettle_height_cm
                ? kettleLcm * form.boil_kettle_height_cm
                : null;
            const effMashDia = form.mash_tun_diameter_cm ?? form.boil_kettle_diameter_cm;
            const effMashH = form.mash_tun_diameter_cm
              ? form.mash_tun_height_cm
              : form.boil_kettle_height_cm;
            const mashLcm = effMashDia ? (Math.PI * (effMashDia / 2) ** 2) / 1000 : null;
            const mashGross = mashLcm && effMashH ? mashLcm * effMashH : null;

            const kettleOverflow = kettleGross !== null && form.boil_kettle_volume_l > kettleGross + 0.05;
            const mashOverflow = mashGross !== null && form.mash_tun_volume_l > mashGross + 0.05;

            return (
              <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-900 dark:text-sky-300">
                    <Ruler className="h-3.5 w-3.5" />
                    {tr(
                      "Gefäß-Geometrie & Brutto/Netto-Abgleich (Peilung)",
                      "Vessel Geometry & Gross/Net Volume Sync (Dipstick)"
                    )}
                  </div>
                  {kettleLcm ? (
                    <span className="text-[11px] font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                      {tr("Pfanne", "Kettle")}: {formatNum(kettleLcm, 2)} L/cm
                      {kettleGross !== null ? ` · ${formatNum(kettleGross, 1)} L ${tr("Brutto", "gross")}` : ""}
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <Field label={tr("Sudpfanne Ø (cm)", "Kettle Ø (cm)")}>
                    <Input
                      type="number"
                      step="0.5"
                      placeholder="35"
                      value={form.boil_kettle_diameter_cm ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          boil_kettle_diameter_cm: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    />
                  </Field>
                  <Field
                    label={tr("Sudpfanne H (cm)", "Kettle H (cm)")}
                    hint={tr("Ergibt Brutto-Vol.", "Defines gross vol.")}
                  >
                    <Input
                      type="number"
                      step="0.5"
                      placeholder="36"
                      value={form.boil_kettle_height_cm ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          boil_kettle_height_cm: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    />
                  </Field>
                  <Field
                    label={tr("Maische Ø (cm)", "Mash Tun Ø (cm)")}
                    hint={tr("Leer = Pfanne", "Empty = Kettle")}
                  >
                    <Input
                      type="number"
                      step="0.5"
                      placeholder={
                        form.boil_kettle_diameter_cm ? String(form.boil_kettle_diameter_cm) : "35"
                      }
                      value={form.mash_tun_diameter_cm ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          mash_tun_diameter_cm: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    />
                  </Field>
                  <Field label={tr("Maische H (cm)", "Mash Tun H (cm)")}>
                    <Input
                      type="number"
                      step="0.5"
                      placeholder={
                        form.boil_kettle_height_cm ? String(form.boil_kettle_height_cm) : "36"
                      }
                      value={form.mash_tun_height_cm ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          mash_tun_height_cm: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    />
                  </Field>
                </div>

                {/* Live Gross vs Net Summary & One-Click Sync Buttons */}
                {(kettleLcm || mashLcm) && (
                  <div className="space-y-2 pt-1">
                    {(kettleGross !== null || mashGross !== null) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-600 dark:text-stone-300 tabular-nums">
                        {kettleGross !== null && (
                          <span>
                            <strong>{tr("Sudpfanne", "Kettle")}:</strong>{" "}
                            {formatNum(kettleGross, 1)} L {tr("Brutto", "gross")} ·{" "}
                            {formatNum(form.boil_kettle_volume_l, 1)} L {tr("Netto", "net")} (
                            {tr("Freibord", "headspace")}{" "}
                            {formatNum(Math.max(0, kettleGross - form.boil_kettle_volume_l), 1)} L)
                          </span>
                        )}
                        {mashGross !== null && (
                          <span>
                            <strong>{tr("Maische", "Mash Tun")}:</strong>{" "}
                            {formatNum(mashGross, 1)} L {tr("Brutto", "gross")} ·{" "}
                            {formatNum(form.mash_tun_volume_l, 1)} L {tr("Netto", "net")} (
                            {tr("Freibord", "headspace")}{" "}
                            {formatNum(Math.max(0, mashGross - form.mash_tun_volume_l), 1)} L)
                          </span>
                        )}
                      </div>
                    )}

                    {(kettleOverflow || mashOverflow) && (
                      <div className="flex items-start gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                        <span>
                          {tr(
                            "Das eingetragene Netto-Nutzvolumen ist größer als das geometrische Brutto-Volumen (Ø × H). Passe das Nutzvolumen oder die Gefäßhöhe unten mit einem Klick an.",
                            "Net working volume exceeds the geometric gross volume (Ø × H). Adjust net volume or height with one click below."
                          )}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {(kettleGross !== null || mashGross !== null) && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              boil_kettle_volume_l:
                                kettleGross !== null
                                  ? Math.round(kettleGross * 0.85 * 2) / 2
                                  : prev.boil_kettle_volume_l,
                              mash_tun_volume_l:
                                mashGross !== null
                                  ? Math.round(mashGross * 0.85 * 2) / 2
                                  : prev.mash_tun_volume_l,
                            }))
                          }
                          className="rounded-md border border-sky-300 dark:border-sky-800 bg-white dark:bg-stone-900 px-2 py-1 text-[11px] font-medium text-sky-800 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/60 cursor-pointer"
                        >
                          {tr("Netto = 85 % Brutto übernehmen", "Set Net = 85% of Gross")}
                        </button>
                      )}
                      {kettleLcm && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              boil_kettle_height_cm:
                                Math.round(((prev.boil_kettle_volume_l / 0.85) / kettleLcm) * 2) / 2,
                              mash_tun_height_cm:
                                prev.mash_tun_diameter_cm && mashLcm
                                  ? Math.round(((prev.mash_tun_volume_l / 0.85) / mashLcm) * 2) / 2
                                  : prev.mash_tun_height_cm,
                            }))
                          }
                          className="rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-[11px] font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          {tr("Höhe aus Netto (+15 % Freibord)", "Calc Height from Net (+15% headspace)")}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-3">
            <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
              {tr(
                "Heizenergie & automatische Verbrauchsschätzung",
                "Heating Energy & Automatic Consumption Estimate"
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label={tr("Energieträger", "Energy Source")}>
                <Select
                  value={form.energy_source}
                  onChange={(e) => handleEnergySourceChange(e.target.value as EnergySource)}
                >
                  <option value="strom">{dict.energySource.strom}</option>
                  <option value="fluessiggas">{dict.energySource.fluessiggas}</option>
                  <option value="festbrennstoff">{dict.energySource.festbrennstoff}</option>
                </Select>
              </Field>
              <Field
                label={`${tr("Preis", "Price")} (${ENERGY_DEFAULTS[form.energy_source].unit})`}
              >
                <Input
                  type="number"
                  step="0.01"
                  value={form.energy_price_per_unit}
                  onChange={(e) =>
                    setForm({ ...form, energy_price_per_unit: Number(e.target.value) })
                  }
                />
              </Field>
              <Field
                label={tr("Wirkungsgrad (%)", "Thermal Eff. (%)")}
                hint={tr("Strom ~85, Gas ~55, Holz ~35", "Electric ~85, Gas ~55, Wood ~35")}
              >
                <Input
                  type="number"
                  step="1"
                  min={15}
                  max={100}
                  value={form.thermal_efficiency_pct}
                  onChange={(e) =>
                    setForm({ ...form, thermal_efficiency_pct: Number(e.target.value) })
                  }
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Heizrate (°C/min)", "Heating Rate (°C/min)")}>
              <Input
                type="number"
                step="0.1"
                value={form.heating_rate_c_per_min}
                onChange={(e) =>
                  setForm({ ...form, heating_rate_c_per_min: Number(e.target.value) })
                }
              />
            </Field>
            <Field label={tr("Nachisomerisierung (min)", "Post-Boil Isomerization (min)")}>
              <Input
                type="number"
                value={form.whirlpool_isomerization_min}
                onChange={(e) =>
                  setForm({ ...form, whirlpool_isomerization_min: Number(e.target.value) })
                }
              />
            </Field>
          </div>

          <Field label={tr("Notizen", "Notes")}>
            <Input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
            />
            {tr(
              "Als Standard-Anlage für neue Rezepte & Sude verwenden",
              "Use as default system for new recipes & brews"
            )}
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{dict.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Dipstick / Peiltabelle Modal */}
      {dipstickEq && (() => {
        const useMash =
          dipstickVessel === "mash" && Boolean(dipstickEq.mash_tun_diameter_cm);
        const dia = useMash
          ? dipstickEq.mash_tun_diameter_cm!
          : (dipstickEq.boil_kettle_diameter_cm ?? dipstickEq.mash_tun_diameter_cm ?? 35);
        const height = useMash
          ? dipstickEq.mash_tun_height_cm
          : dipstickEq.boil_kettle_height_cm;
        const netVol = useMash ? dipstickEq.mash_tun_volume_l : dipstickEq.boil_kettle_volume_l;
        const lPerCm = (Math.PI * (dia / 2) ** 2) / 1000;
        const grossVol = height ? lPerCm * height : null;
        const maxVol = grossVol !== null ? Math.max(netVol, grossVol) : netVol;
        const shrinkFactor = Math.max(0.85, 1 - dipstickEq.cooling_shrinkage_pct / 100);
        const rows: Array<{
          vol: number;
          hCold: number;
          rimCold: number | null;
          hHot: number;
          rimHot: number | null;
          aboveNet: boolean;
        }> = [];
        for (let v = dipstickStepL; v <= maxVol + 0.01; v += dipstickStepL) {
          const hCold = v / lPerCm;
          const hHot = (v / shrinkFactor) / lPerCm;
          rows.push({
            vol: v,
            hCold,
            rimCold: height ? height - hCold : null,
            hHot,
            rimHot: height ? height - hHot : null,
            aboveNet: v > netVol + 0.01,
          });
        }
        return (
          <Modal
            open={Boolean(dipstickEq)}
            title={`${tr("Peiltabelle", "Dipstick Table")} – ${dipstickEq.name}`}
            onClose={() => setDipstickEq(null)}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  {dipstickEq.boil_kettle_diameter_cm && (
                    <Button
                      size="sm"
                      variant={dipstickVessel === "kettle" ? "primary" : "secondary"}
                      onClick={() => setDipstickVessel("kettle")}
                    >
                      {tr("Sudpfanne", "Boil Kettle")} (Ø {formatNum(dipstickEq.boil_kettle_diameter_cm, 1)} cm)
                    </Button>
                  )}
                  {dipstickEq.mash_tun_diameter_cm && (
                    <Button
                      size="sm"
                      variant={dipstickVessel === "mash" ? "primary" : "secondary"}
                      onClick={() => setDipstickVessel("mash")}
                    >
                      {tr("Maischebottich", "Mash Tun")} (Ø {formatNum(dipstickEq.mash_tun_diameter_cm, 1)} cm)
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-stone-500">{tr("Schritt:", "Step:")}</span>
                  {[1, 2, 5, 10].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDipstickStepL(s)}
                      className={`rounded px-2 py-0.5 font-semibold cursor-pointer ${
                        dipstickStepL === s
                          ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                          : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                      }`}
                    >
                      {s} L
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs text-stone-500 dark:text-stone-400">
                Ø {formatNum(dia, 1)} cm
                {height ? ` × H ${formatNum(height, 1)} cm` : ""} ·{" "}
                <strong>{formatNum(lPerCm, 3)} L/cm</strong> ({formatNum(1 / lPerCm, 2)} cm/L) ·{" "}
                {grossVol !== null
                  ? `${tr("Brutto", "Gross")} ${formatNum(grossVol, 1)} L / ${tr("Netto", "Net")} ${formatNum(netVol, 1)} L · `
                  : `${tr("Netto", "Net")} ${formatNum(netVol, 1)} L · `}
                {tr(
                  `Wärmeausdehnung 100 °C (+${formatNum(dipstickEq.cooling_shrinkage_pct, 1)} %)`,
                  `Thermal expansion at 100 °C (+${formatNum(dipstickEq.cooling_shrinkage_pct, 1)}%)`
                )}
              </div>

              <div className="max-h-80 overflow-y-auto rounded-lg border border-stone-200 dark:border-stone-800">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                    <tr>
                      <th className="px-3 py-2 text-left">{tr("Volumen (20 °C)", "Volume (20 °C)")}</th>
                      <th className="px-3 py-2 text-right">{tr("Höhe 20 °C", "Height 20 °C")}</th>
                      {height && (
                        <th className="px-3 py-2 text-right">{tr("v. Rand 20 °C", "From Rim 20 °C")}</th>
                      )}
                      <th className="px-3 py-2 text-right">{tr("Höhe 100 °C", "Height 100 °C")}</th>
                      {height && (
                        <th className="px-3 py-2 text-right">{tr("v. Rand 100 °C", "From Rim 100 °C")}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 tabular-nums">
                    {rows.map((r) => (
                      <tr
                        key={r.vol}
                        className={
                          r.aboveNet
                            ? "bg-amber-50/40 dark:bg-amber-950/20 text-stone-500"
                            : "hover:bg-stone-50 dark:hover:bg-stone-800/40"
                        }
                      >
                        <td className="px-3 py-1.5 font-semibold">
                          {formatNum(r.vol, 0)} L
                          {r.aboveNet && (
                            <span className="ml-1.5 text-[10px] font-normal text-amber-700 dark:text-amber-400">
                              ({tr("Freibord", "headspace")})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right">{formatNum(r.hCold, 1)} cm</td>
                        {height && (
                          <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">
                            {r.rimCold !== null ? `${formatNum(r.rimCold, 1)} cm` : "–"}
                          </td>
                        )}
                        <td className="px-3 py-1.5 text-right text-amber-700 dark:text-amber-400">
                          {formatNum(r.hHot, 1)} cm
                        </td>
                        {height && (
                          <td className="px-3 py-1.5 text-right text-amber-700 dark:text-amber-400">
                            {r.rimHot !== null ? `${formatNum(r.rimHot, 1)} cm` : "–"}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

import { useState } from "react";
import { Check, Flame, Pencil, Plus, Trash2, Zap } from "lucide-react";
import {
  useCreateEquipment,
  useDeleteEquipment,
  useEquipment,
  useUpdateEquipment,
} from "../api/hooks";
import type { EnergySource, Equipment } from "../api/types";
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
  evaporation_rate_l_per_h: 3.0,
  trub_loss_l: 1.5,
  underlet_water_l: 0.0,
  grain_absorption_l_per_kg: 0.96,
  mash_tun_volume_l: 30,
  boil_kettle_volume_l: 35,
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
  const { data: items = [], isLoading } = useEquipment();
  const createEq = useCreateEquipment();
  const updateEq = useUpdateEquipment();
  const deleteEq = useDeleteEquipment();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_EQ);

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
      evaporation_rate_l_per_h: eq.evaporation_rate_l_per_h,
      trub_loss_l: eq.trub_loss_l,
      underlet_water_l: eq.underlet_water_l,
      grain_absorption_l_per_kg: eq.grain_absorption_l_per_kg,
      mash_tun_volume_l: eq.mash_tun_volume_l,
      boil_kettle_volume_l: eq.boil_kettle_volume_l,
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
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" /> {tr("Neue Anlage", "New System")}
        </Button>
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

          <div className="grid grid-cols-3 gap-3">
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

          <div className="grid grid-cols-3 gap-3">
            <Field
              label={tr("Maischebottich (L)", "Mash Tun (L)")}
              hint={tr("Für Energie-Kubatur", "For energy sizing")}
            >
              <Input
                type="number"
                value={form.mash_tun_volume_l}
                onChange={(e) =>
                  setForm({ ...form, mash_tun_volume_l: Number(e.target.value) })
                }
              />
            </Field>
            <Field
              label={tr("Sudpfanne (L)", "Boil Kettle (L)")}
              hint={tr("Für Energie-Kubatur", "For energy sizing")}
            >
              <Input
                type="number"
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
    </div>
  );
}

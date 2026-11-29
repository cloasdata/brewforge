import { useState } from "react";
import { Beer, Building2, Check, Factory, Sparkles } from "lucide-react";
import {
  useBrewery,
  useCreateEquipment,
  useEquipment,
  useLoadDemoData,
  useUpdateAppSettings,
  useUpdateBrewery,
} from "../api/hooks";
import type { EnergySource } from "../api/types";
import { useI18n, type Language } from "../context/I18nContext";
import { COLOR_PALETTES, useTheme, type ColorPalette, type ThemeMode } from "../context/ThemeContext";
import { Button, Field, Input, Select } from "./ui/primitives";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SetupWizardModal({ open, onClose }: Props) {
  const { data: brewery } = useBrewery();
  const { data: equipment = [] } = useEquipment();
  const updateBrewery = useUpdateBrewery();
  const createEquipment = useCreateEquipment();
  const updateSettings = useUpdateAppSettings();
  const loadDemo = useLoadDemoData();
  const { lang, setLang, dict, tr } = useI18n();
  const { mode, setMode, palette, setPalette } = useTheme();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [breweryForm, setBreweryForm] = useState({
    name: brewery?.name || tr("Meine Hausbrauerei", "My Home Brewery"),
    location: brewery?.location || "",
    brewer_name: brewery?.brewer_name || "",
    openbrewerydb_opt_in: brewery?.openbrewerydb_opt_in || false,
  });

  const [eqForm, setEqForm] = useState({
    create_new: equipment.length === 0,
    name: tr("Einkocher 27 L", "27 L Electric Kettle"),
    mash_tun_volume_l: 27,
    boil_kettle_volume_l: 29,
    underlet_water_l: 4,
    energy_source: "strom" as EnergySource,
  });

  const [opts, setOpts] = useState({
    crm_enabled: false,
    mcp_enabled: false,
    load_demo_data: equipment.length === 0,
  });

  if (!open) return null;

  const handleSkip = async () => {
    await updateSettings.mutateAsync({ wizard_completed: true });
    onClose();
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await updateBrewery.mutateAsync({
        name: breweryForm.name.trim() || tr("Meine Hausbrauerei", "My Home Brewery"),
        location: breweryForm.location.trim(),
        brewer_name: breweryForm.brewer_name.trim(),
        openbrewerydb_opt_in: breweryForm.openbrewerydb_opt_in,
      });

      if (opts.load_demo_data) {
        await loadDemo.mutateAsync();
      } else if (eqForm.create_new && eqForm.name.trim()) {
        const eff = eqForm.energy_source === "strom" ? 85 : eqForm.energy_source === "fluessiggas" ? 55 : 35;
        const price = eqForm.energy_source === "strom" ? 0.35 : eqForm.energy_source === "fluessiggas" ? 2.8 : 0.45;
        await createEquipment.mutateAsync({
          name: eqForm.name.trim(),
          is_default: true,
          mash_tun_volume_l: eqForm.mash_tun_volume_l,
          boil_kettle_volume_l: eqForm.boil_kettle_volume_l,
          underlet_water_l: eqForm.underlet_water_l,
          energy_source: eqForm.energy_source,
          thermal_efficiency_pct: eff,
          energy_price_per_unit: price,
        });
      }

      await updateSettings.mutateAsync({
        crm_enabled: opts.crm_enabled,
        mcp_enabled: opts.mcp_enabled,
        wizard_completed: true,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 bg-amber-50/70 dark:bg-amber-950/30 px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/brewforge-logo.jpg"
              alt="BrewForge"
              className="h-10 w-10 rounded-xl object-cover border border-[#c87035]/60"
            />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {tr(
                  "Willkommen bei BrewForge (Optionaler Einrichtungs-Wizard)",
                  "Welcome to BrewForge (Optional Setup Wizard)"
                )}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {tr(
                  `Schritt ${step} von 3 – alles lässt sich später jederzeit in den Einstellungen ändern`,
                  `Step ${step} of 3 – everything can be changed anytime in Settings`
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="text-xs font-medium text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100 cursor-pointer"
          >
            {tr("Überspringen", "Skip")}
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 border-b border-stone-100 dark:border-stone-800 text-xs font-medium">
          {[
            [1, tr("1. Brauerei", "1. Brewery"), Building2],
            [2, tr("2. Brauanlage", "2. Equipment"), Factory],
            [3, tr("3. Module & Start", "3. Modules & Start"), Sparkles],
          ].map(([num, lbl, Icon]) => {
            const Ic = Icon as typeof Beer;
            const active = step === num;
            const done = step > (num as number);
            return (
              <button
                key={String(num)}
                type="button"
                onClick={() => setStep(num as number)}
                className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 cursor-pointer transition-colors ${
                  active
                    ? "border-amber-600 text-amber-800 dark:text-amber-300 font-semibold"
                    : done
                      ? "border-emerald-500 text-emerald-700 dark:text-emerald-400"
                      : "border-transparent text-stone-400"
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : <Ic className="h-3.5 w-3.5" />}
                {lbl as string}
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-4">
          {step === 1 && (
            <div className="space-y-3.5">
              <Field label={tr("Name deiner Brauerei", "Brewery Name")}>
                <Input
                  value={breweryForm.name}
                  onChange={(e) => setBreweryForm({ ...breweryForm, name: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={tr("Brauer / Braumeister", "Brewer / Head Brewer")}>
                  <Input
                    placeholder={tr("z. B. Max", "e.g. Max")}
                    value={breweryForm.brewer_name}
                    onChange={(e) => setBreweryForm({ ...breweryForm, brewer_name: e.target.value })}
                  />
                </Field>
                <Field label={tr("Ort / Stadt", "Location / City")}>
                  <Input
                    placeholder={tr("z. B. Bamberg", "e.g. Bamberg")}
                    value={breweryForm.location}
                    onChange={(e) => setBreweryForm({ ...breweryForm, location: e.target.value })}
                  />
                </Field>
              </div>
              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={breweryForm.openbrewerydb_opt_in}
                  onChange={(e) =>
                    setBreweryForm({ ...breweryForm, openbrewerydb_opt_in: e.target.checked })
                  }
                  className="mt-0.5 accent-amber-600"
                />
                <span className="text-stone-600 dark:text-stone-300">
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "Eintrag für Open Brewery DB vorbereiten",
                      "Prepare Open Brewery DB listing"
                    )}
                  </strong>
                  {tr(
                    "Erzeugt in den Einstellungen automatisch den passenden Datensatz & Einreichungslink für openbrewerydb.org.",
                    "Automatically generates the matching dataset & submission link for openbrewerydb.org in Settings."
                  )}
                </span>
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3.5">
              <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={eqForm.create_new}
                  onChange={(e) => setEqForm({ ...eqForm, create_new: e.target.checked })}
                  className="accent-amber-600"
                />
                {tr("Eigene Brauanlage direkt anlegen", "Create your own brewing system right away")}
              </label>
              {eqForm.create_new && (
                <>
                  <Field label={tr("Anlagenname", "System Name")}>
                    <Input
                      value={eqForm.name}
                      onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
                    />
                  </Field>
                  <div className="grid grid-cols-3 gap-3">
                    <Field label={tr("Maischebottich (L)", "Mash Tun (L)")}>
                      <Input
                        type="number"
                        value={eqForm.mash_tun_volume_l}
                        onChange={(e) =>
                          setEqForm({ ...eqForm, mash_tun_volume_l: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Field label={tr("Sudpfanne (L)", "Boil Kettle (L)")}>
                      <Input
                        type="number"
                        value={eqForm.boil_kettle_volume_l}
                        onChange={(e) =>
                          setEqForm({ ...eqForm, boil_kettle_volume_l: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Field label={tr("Vorlagewasser (L)", "Underlet Water (L)")}>
                      <Input
                        type="number"
                        step="0.5"
                        value={eqForm.underlet_water_l}
                        onChange={(e) =>
                          setEqForm({ ...eqForm, underlet_water_l: Number(e.target.value) })
                        }
                      />
                    </Field>
                  </div>
                  <Field label={tr("Heizenergieträger", "Heating Energy Source")}>
                    <Select
                      value={eqForm.energy_source}
                      onChange={(e) =>
                        setEqForm({ ...eqForm, energy_source: e.target.value as EnergySource })
                      }
                    >
                      <option value="strom">{dict.energySource.strom}</option>
                      <option value="fluessiggas">{dict.energySource.fluessiggas}</option>
                      <option value="festbrennstoff">{dict.energySource.festbrennstoff}</option>
                    </Select>
                  </Field>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label={tr("Sprache", "Language")}>
                  <Select value={lang} onChange={(e) => setLang(e.target.value as Language)}>
                    <option value="de">Deutsch</option>
                    <option value="en">English</option>
                  </Select>
                </Field>
                <Field label={tr("Helligkeit", "Brightness")}>
                  <Select value={mode} onChange={(e) => setMode(e.target.value as ThemeMode)}>
                    <option value="system">{tr("Automatisch (System)", "Automatic (System)")}</option>
                    <option value="light">{tr("Hell", "Light")}</option>
                    <option value="dark">{tr("Dunkel", "Dark")}</option>
                  </Select>
                </Field>
                <Field label={tr("Farbpalette", "Color Palette")}>
                  <Select
                    value={palette}
                    onChange={(e) => setPalette(e.target.value as ColorPalette)}
                  >
                    {COLOR_PALETTES.map((pal) => (
                      <option key={pal.id} value={pal.id}>
                        {lang === "en" ? pal.labelEn : pal.label}
                        {pal.id === "mono" ? tr(" (Standard)", " (Default)") : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-800 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={opts.crm_enabled}
                  onChange={(e) => setOpts({ ...opts, crm_enabled: e.target.checked })}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "Einfaches CRM & Bestellungen aktivieren",
                      "Enable Simple CRM & Orders"
                    )}
                  </strong>
                  {tr(
                    "Blendet Kontakte & Bestellungen (verknüpft mit dem Braukalender) in der Seitenleiste ein.",
                    "Shows Contacts & Orders (linked with the Brew Calendar) in the sidebar."
                  )}
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-800 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={opts.mcp_enabled}
                  onChange={(e) => setOpts({ ...opts, mcp_enabled: e.target.checked })}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "MCP-Schnittstelle für KI-Assistenten freischalten",
                      "Enable MCP Interface for AI Assistants"
                    )}
                  </strong>
                  {tr(
                    "Standardmäßig aus Sicherheitsgründen deaktiviert – nur einschalten, wenn du KI-Agenten verbinden möchtest.",
                    "Disabled by default for security – only enable if you want to connect AI agents."
                  )}
                </span>
              </label>

              {equipment.length === 0 && (
                <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 p-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opts.load_demo_data}
                    onChange={(e) => setOpts({ ...opts, load_demo_data: e.target.checked })}
                    className="mt-0.5 accent-amber-600"
                  />
                  <span>
                    <strong className="block text-stone-900 dark:text-stone-100">
                      {tr(
                        "Beispiel-Rezepte, Rohstoffe & Kalender-Termine laden",
                        "Load sample recipes, ingredients & calendar events"
                      )}
                    </strong>
                    {tr(
                      "Ideal zum sofortigen Kennenlernen – jederzeit in den Einstellungen löschbar.",
                      "Ideal for getting started right away – can be deleted anytime in Settings."
                    )}
                  </span>
                </label>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-stone-100 dark:border-stone-800 px-6 py-4">
          <Button
            type="button"
            variant="secondary"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            {dict.common.back}
          </Button>
          <div className="flex items-center gap-2">
            {step < 3 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>
                {tr("Weiter", "Next")}
              </Button>
            ) : (
              <Button type="button" disabled={saving} onClick={handleFinish}>
                <Check className="h-4 w-4" />{" "}
                {tr("Einrichtung abschließen", "Finish Setup")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

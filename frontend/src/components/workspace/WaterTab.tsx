import { Plus, Trash2 } from "lucide-react";
import { useWaterProfiles } from "../../api/hooks";
import type {
  BrewableEntity,
  WaterAdditionItem,
  WaterAgent,
  WaterTarget,
} from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { Button, Card, CardHeader, Field, Input, KpiTile, ProfileFieldBadge, Select } from "../ui/primitives";

interface Props<T extends BrewableEntity> {
  draft: T;
  onChange: (patch: Partial<T>) => void;
}

export function WaterTab<T extends BrewableEntity>({ draft, onChange }: Props<T>) {
  const { dict, tr } = useI18n();
  const { data: profiles = [] } = useWaterProfiles();
  const wc = draft.calculations.water_chemistry;
  const effAdds = draft.calculations.water_additions_effective;

  const addWaterAddition = () => {
    const next: WaterAdditionItem = {
      agent: "milchsaeure_80",
      amount: 5.0,
      amount_per_10l: 2.0,
      use_ratio_dosage: true,
      target_water: "gesamt",
      notes: "",
    };
    onChange({ water_additions: [...draft.water_additions, next] } as Partial<T>);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title={tr("Ausgangswasser & Wassermischung", "Source Water & Water Blending")}
          subtitle={tr(
            "Wähle dein Ausgangswasser und mische es optional mit Osmosewasser oder einem zweiten Wasserprofil",
            "Choose your source water and optionally blend it with RO/distilled water or a second water profile"
          )}
        />
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <Field label={tr("Hauptwasser (Ausgangsprofil)", "Primary Source Water")}>
              <Select
                value={draft.water_profile_id ?? ""}
                onChange={(e) =>
                  onChange({
                    water_profile_id: e.target.value ? Number(e.target.value) : null,
                  } as Partial<T>)
                }
              >
                <option value="">{tr("Kein Wasserprofil ausgewählt", "No water profile selected")}</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (RA {formatNum(p.residual_alkalinity_dh, 1)} °dH)
                  </option>
                ))}
              </Select>
            </Field>
            {wc && (
              <div className="rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-4 py-2.5 text-sm text-sky-900 dark:text-sky-200">
                {tr("Geschmacksprofil", "Flavor Balance")}: <strong>{wc.balance_label}</strong> (SO₄:Cl ={" "}
                <span className="tabular-nums">{formatNum(wc.sulfate_to_chloride_ratio, 2)}</span>)
              </div>
            )}
          </div>

          {draft.water_profile_id && (
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <Field
                  label={tr("2. Mischwasser (Verschnitt)", "Secondary Blend Water")}
                  hint={tr(
                    "Standard: Osmosewasser / Destilliert (0 °dH, 0 mg/L)",
                    "Default: RO / Distilled Water (0 °dH, 0 mg/L)"
                  )}
                >
                  <Select
                    value={draft.secondary_water_profile_id ?? ""}
                    onChange={(e) =>
                      onChange({
                        secondary_water_profile_id: e.target.value ? Number(e.target.value) : null,
                      } as Partial<T>)
                    }
                  >
                    <option value="">
                      {tr("Osmosewasser / Destilliert (0 mg/L)", "RO / Distilled Water (0 mg/L)")}
                    </option>
                    {profiles
                      .filter((p) => p.id !== draft.water_profile_id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (RA {formatNum(p.residual_alkalinity_dh, 1)} °dH)
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field
                  label={`${tr("Anteil 2. Wasser", "Secondary Water Share")}: ${formatNum(
                    draft.water_blend_ratio_pct ?? 0,
                    0
                  )} %`}
                  hint={tr(
                    `Hauptwasser ${formatNum(100 - (draft.water_blend_ratio_pct ?? 0), 0)} % · Mischwasser ${formatNum(
                      draft.water_blend_ratio_pct ?? 0,
                      0
                    )} %`,
                    `Primary ${formatNum(100 - (draft.water_blend_ratio_pct ?? 0), 0)}% · Secondary ${formatNum(
                      draft.water_blend_ratio_pct ?? 0,
                      0
                    )}%`
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={draft.water_blend_ratio_pct ?? 0}
                      onChange={(e) =>
                        onChange({ water_blend_ratio_pct: Number(e.target.value) } as Partial<T>)
                      }
                      className="flex-1 accent-sky-600 cursor-pointer"
                    />
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      className="w-20 tabular-nums"
                      value={draft.water_blend_ratio_pct ?? 0}
                      onChange={(e) =>
                        onChange({
                          water_blend_ratio_pct: Math.max(
                            0,
                            Math.min(100, Number(e.target.value) || 0)
                          ),
                        } as Partial<T>)
                      }
                    />
                  </div>
                </Field>
              </div>

              {wc && wc.blend_ratio_pct > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                  <div className="rounded-lg border border-sky-200/80 dark:border-sky-900 bg-white dark:bg-stone-900 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">
                      {tr("Gesamtwasser", "Total Water")}
                    </div>
                    <div className="font-semibold tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                      {formatNum(wc.primary_water_l, 1)} L +{" "}
                      <span className="text-sky-700 dark:text-sky-400">
                        {formatNum(wc.secondary_water_l, 1)} L
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-sky-200/80 dark:border-sky-900 bg-white dark:bg-stone-900 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">
                      {tr("Hauptguss", "Mash Water")}
                    </div>
                    <div className="font-semibold tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                      {formatNum(wc.primary_mash_water_l, 1)} L +{" "}
                      <span className="text-sky-700 dark:text-sky-400">
                        {formatNum(wc.secondary_mash_water_l, 1)} L
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-sky-200/80 dark:border-sky-900 bg-white dark:bg-stone-900 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">
                      {tr("Nachguss", "Sparge Water")}
                    </div>
                    <div className="font-semibold tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                      {formatNum(wc.primary_sparge_water_l, 1)} L +{" "}
                      <span className="text-sky-700 dark:text-sky-400">
                        {formatNum(wc.secondary_sparge_water_l, 1)} L
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Brewer's Custom Water Description for Beer Profile */}
      <Card>
        <CardHeader
          title={tr("Wasserbeschreibung für den Bier-Steckbrief", "Water Description for Beer Profile")}
          subtitle={tr(
            "Beschreibe dein Brauwasser in eigenen Worten für den Steckbrief – das technische SO₄:Cl-Profil wird dort nicht automatisch übernommen",
            "Describe your brewing water in your own words for the Beer Profile — the technical SO₄:Cl label is not copied automatically"
          )}
          action={<ProfileFieldBadge label={tr("Steckbrief", "Profile")} />}
        />
        <div className="p-5 space-y-3">
          <Field
            label={tr("Eigene Wasserbeschreibung (optional)", "Custom Water Description (optional)")}
            hint={tr(
              "Leer lassen, wenn kein Wasserhinweis im Steckbrief erscheinen soll",
              "Leave blank to omit water info on the Beer Profile"
            )}
          >
            <Input
              maxLength={240}
              placeholder={tr(
                "z. B. Weiches, fein mineralisiertes Brauwasser oder Osmose-Verschnitt aus regionalem Quellwasser…",
                "e.g. Soft, lightly mineralized brewing water or RO-blended local spring water…"
              )}
              value={draft.water_description ?? ""}
              onChange={(e) =>
                onChange({ water_description: e.target.value } as Partial<T>)
              }
            />
          </Field>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-stone-400 mr-1">{tr("Vorschläge:", "Suggestions:")}</span>
            {[
              tr("Weiches, fein aufbereitetes Brauwasser", "Soft, gently adjusted brewing water"),
              tr(
                "Mineralisch-ausgewogenes Brauwasser",
                "Balanced mineral brewing water"
              ),
              tr(
                "Mit Osmosewasser weich verschnittenes Brauwasser",
                "Soft RO-blended brewing water"
              ),
              tr(
                "Regionales Quell- & Leitungswasser",
                "Regional spring & tap water"
              ),
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChange({ water_description: preset } as Partial<T>)}
                className="rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2.5 py-0.5 text-stone-600 dark:text-stone-300 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {wc && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiTile
            label={tr("Restalkalität (nachher)", "Residual Alkalinity (Adjusted)")}
            value={`${formatNum(wc.residual_alkalinity_dh, 1)} °dH`}
            sub={`${tr("Ausgangswasser", "Source water")}: ${formatNum(wc.base_residual_alkalinity_dh, 1)} °dH`}
          />
          <KpiTile
            label={tr("Geschätzter Maische-pH", "Estimated Mash pH")}
            value={formatNum(wc.estimated_mash_ph, 2)}
            sub={tr("Optimalbereich: 5,2 – 5,6", "Optimal range: 5.2 – 5.6")}
          />
          <KpiTile
            label={tr("Calcium / Magnesium", "Calcium / Magnesium")}
            value={`${formatNum(wc.calcium_mg_l, 0)} / ${formatNum(wc.magnesium_mg_l, 0)} mg/L`}
            sub={`${tr("Natrium", "Sodium")}: ${formatNum(wc.sodium_mg_l, 0)} mg/L`}
          />
          <KpiTile
            label={tr("Sulfat / Chlorid", "Sulfate / Chloride")}
            value={`${formatNum(wc.sulfate_mg_l, 0)} / ${formatNum(wc.chloride_mg_l, 0)} mg/L`}
            sub={`HCO₃: ${formatNum(wc.bicarbonate_mg_l, 0)} mg/L`}
          />
        </div>
      )}

      <Card>
        <CardHeader
          title={tr("Wasseraufbereitung (Säuren & Brausalze)", "Water Treatment (Acids & Brewing Salts)")}
          subtitle={tr(
            "Wahlweise absolut oder skalierbar pro 10 L Brauwasser – automatische Neuberechnung",
            "Fixed or scalable per 10 L brewing water – recalculates automatically"
          )}
          action={
            <Button size="sm" onClick={addWaterAddition}>
              <Plus className="h-3.5 w-3.5" /> {tr("Zugabe hinzufügen", "Add Treatment")}
            </Button>
          }
        />
        <div className="p-4 space-y-2.5">
          {draft.water_additions.length === 0 ? (
            <p className="py-5 text-center text-sm text-stone-400">
              {tr("Keine Wasseraufbereitung konfiguriert.", "No water treatment configured.")}
            </p>
          ) : (
            draft.water_additions.map((w, idx) => {
              const eff = effAdds[idx];
              const unit = w.agent === "milchsaeure_80" ? "ml" : "g";
              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center rounded-lg border border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 p-2.5"
                >
                  <div className="col-span-3">
                    <Select
                      value={w.agent}
                      onChange={(e) => {
                        const upd = [...draft.water_additions];
                        upd[idx] = { ...w, agent: e.target.value as WaterAgent };
                        onChange({ water_additions: upd } as Partial<T>);
                      }}
                    >
                      {Object.entries(dict.waterAgent).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="col-span-3 flex items-center gap-1.5">
                    <Input
                      type="number"
                      step="0.2"
                      value={w.use_ratio_dosage ? w.amount_per_10l : w.amount}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        const upd = [...draft.water_additions];
                        upd[idx] = w.use_ratio_dosage
                          ? { ...w, amount_per_10l: val }
                          : { ...w, amount: val };
                        onChange({ water_additions: upd } as Partial<T>);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const upd = [...draft.water_additions];
                        upd[idx] = { ...w, use_ratio_dosage: !w.use_ratio_dosage };
                        onChange({ water_additions: upd } as Partial<T>);
                      }}
                      className="rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap cursor-pointer"
                    >
                      {w.use_ratio_dosage ? `${unit}/10L` : `${unit} ${tr("fix", "fixed")}`}
                    </button>
                  </div>
                  <div className="col-span-2">
                    <Select
                      value={w.target_water}
                      onChange={(e) => {
                        const upd = [...draft.water_additions];
                        upd[idx] = { ...w, target_water: e.target.value as WaterTarget };
                        onChange({ water_additions: upd } as Partial<T>);
                      }}
                    >
                      {Object.entries(dict.waterTarget).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="col-span-2 text-right text-xs font-semibold tabular-nums text-sky-800">
                    {eff ? `${formatNum(eff.effective_amount, 1)} ${unit}` : "–"}
                  </div>
                  <div className="col-span-1">
                    <Input
                      placeholder={tr("Notiz", "Note")}
                      className="text-xs"
                      value={w.notes}
                      onChange={(e) => {
                        const upd = [...draft.water_additions];
                        upd[idx] = { ...w, notes: e.target.value };
                        onChange({ water_additions: upd } as Partial<T>);
                      }}
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onChange({
                          water_additions: draft.water_additions.filter((_, i) => i !== idx),
                        } as Partial<T>)
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}

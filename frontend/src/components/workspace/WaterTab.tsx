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
import { Button, Card, CardHeader, Field, Input, KpiTile, Select } from "../ui/primitives";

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
          title={tr("Ausgangswasser-Profil", "Source Water Profile")}
          subtitle={tr(
            "Wähle dein Leitungswasser- oder Zielprofil aus dem Rohstofflager",
            "Choose your tap water or target profile from your inventory"
          )}
        />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <Field label={tr("Wasserprofil", "Water Profile")}>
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

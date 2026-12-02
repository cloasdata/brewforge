import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Beer, Copy, Lock, Plus, Search, ShieldCheck, Trash2, Upload } from "lucide-react";
import {
  useCloneRecipe,
  useCreateBrewFromRecipe,
  useCreateRecipe,
  useDeleteRecipe,
  useEquipment,
  useImportRecipe,
  useRecipes,
  useWaterProfiles,
} from "../api/hooks";
import type { IbuMode, OgMode, RecipeSummary } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatNum, reviewBadgeStyle } from "../utils/brewing";
import {
  BeerColorBadge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
} from "../components/ui/primitives";

export function RecipesPage() {
  const { dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [brewModalRecipe, setBrewModalRecipe] = useState<RecipeSummary | null>(null);

  const { data: recipes = [], isLoading } = useRecipes(search);
  const { data: equipment = [] } = useEquipment();
  const { data: waterProfiles = [] } = useWaterProfiles();
  const createRecipe = useCreateRecipe();
  const cloneRecipe = useCloneRecipe();
  const deleteRecipe = useDeleteRecipe();
  const createBrewFromRecipe = useCreateBrewFromRecipe();
  const importRecipe = useImportRecipe();
  const [importError, setImportError] = useState(false);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(false);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const imported = await importRecipe.mutateAsync(parsed);
      navigate(`/rezepte/${imported.id}`);
    } catch {
      setImportError(true);
    }
  };

  const [newForm, setNewForm] = useState({
    name: "",
    style: "",
    version: "1.0",
    target_volume_l: "20",
    og_mode: "target_og" as OgMode,
    target_og_plato: "12.5",
    ibu_mode: "target_ibu" as IbuMode,
    target_ibu: "28",
  });

  const [brewForm, setBrewForm] = useState({
    name: "",
    target_volume_l: "20",
    equipment_id: "",
    water_profile_id: "",
    planned_date: "",
  });

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    const created = await createRecipe.mutateAsync({
      name: newForm.name.trim(),
      style: newForm.style.trim(),
      version: newForm.version || "1.0",
      target_volume_l: Number(newForm.target_volume_l) || 20,
      og_mode: newForm.og_mode,
      target_og_plato: Number(newForm.target_og_plato) || 12.5,
      ibu_mode: newForm.ibu_mode,
      target_ibu: Number(newForm.target_ibu) || 28,
    });
    setCreateOpen(false);
    navigate(`/rezepte/${created.id}`);
  };

  const openBrewFromRecipe = (r: RecipeSummary) => {
    setBrewModalRecipe(r);
    setBrewForm({
      name: r.name,
      target_volume_l: String(r.target_volume_l),
      equipment_id: "",
      water_profile_id: "",
      planned_date: new Date().toISOString().slice(0, 10),
    });
  };

  const handleStartBrew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brewModalRecipe) return;
    const created = await createBrewFromRecipe.mutateAsync({
      recipeId: brewModalRecipe.id,
      payload: {
        name: brewForm.name.trim() || brewModalRecipe.name,
        target_volume_l: Number(brewForm.target_volume_l) || brewModalRecipe.target_volume_l,
        equipment_id: brewForm.equipment_id ? Number(brewForm.equipment_id) : null,
        water_profile_id: brewForm.water_profile_id ? Number(brewForm.water_profile_id) : null,
        brewed_at: brewForm.planned_date
          ? new Date(`${brewForm.planned_date}T09:00:00`).toISOString()
          : null,
      },
    });
    setBrewModalRecipe(null);
    navigate(`/sude/${created.id}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.recipes}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Eigene Braurezepte entwickeln, anpassen und jederzeit für neue Sude verwenden.",
              "Develop and refine your brewing recipes and launch new batches anytime."
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-60">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <Input
              placeholder={tr("Rezept oder Stil suchen…", "Search recipe or style…")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          {!isReadOnly && (
            <>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 cursor-pointer">
                <Upload className="h-4 w-4" /> {tr("Import (.json)", "Import (.json)")}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> {tr("Neues Rezept", "New Recipe")}
              </Button>
            </>
          )}
        </div>
      </div>

      {importError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          {tr(
            "Die ausgewählte Datei konnte nicht als BrewForge-Rezept (.json) importiert werden.",
            "The selected file could not be imported as a BrewForge recipe (.json)."
          )}
        </div>
      )}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-stone-500">
          {tr("Lade Rezepte…", "Loading recipes…")}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {recipes.map((r) => (
            <Card
              key={r.id}
              className="flex flex-col justify-between hover:border-amber-300 dark:hover:border-amber-700 transition-colors"
            >
              <div className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                        v{r.version}
                      </span>
                      {r.is_locked && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300">
                          <Lock className="h-2.5 w-2.5" /> {tr("Gesperrt", "Locked")}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${reviewBadgeStyle(
                          r.review_status
                        )}`}
                      >
                        <ShieldCheck className="h-3 w-3" /> {r.review_score}/100
                      </span>
                    </div>
                    <Link
                      to={`/rezepte/${r.id}`}
                      className="mt-1 block truncate text-base font-bold text-stone-900 dark:text-stone-100 hover:text-amber-700 dark:hover:text-amber-400"
                    >
                      {r.name}
                    </Link>
                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                      {r.style || tr("Kein Stil", "No style")} · {r.brew_count}{" "}
                      {r.brew_count === 1 ? tr("Sud", "batch") : tr("Sude", "batches")}{" "}
                      {tr("gebraut", "brewed")}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {r.label_image_url && (
                      <img
                        src={r.label_image_url}
                        alt={r.name}
                        className="h-10 w-10 rounded-lg object-contain border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-0.5"
                      />
                    )}
                    <BeerColorBadge
                      ebc={r.color_ebc}
                      ebcMin={r.color_ebc_min}
                      ebcMax={r.color_ebc_max}
                    />
                  </div>
                </div>

                {r.description && (
                  <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2">{r.description}</p>
                )}

                <div className="grid grid-cols-4 gap-2 rounded-lg bg-stone-50 dark:bg-stone-800/70 p-2.5 text-center border border-stone-100 dark:border-stone-800">
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Basis", "Base")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(r.target_volume_l, 0)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Stammw.", "OG")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(r.og_plato, 1)} °P
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Bittere", "Bitter")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(r.ibu, 0)} IBU
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Alkohol", "ABV")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(r.abv_pct, 1)} %
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-stone-100 dark:border-stone-800 px-5 py-3">
                {!isReadOnly ? (
                  <Button size="sm" onClick={() => openBrewFromRecipe(r)}>
                    <Beer className="h-3.5 w-3.5" /> {tr("Sud brauen", "Brew Batch")}
                  </Button>
                ) : (
                  <span className="text-xs text-stone-400">
                    {tr("Nur Lesen", "Read-only")}
                  </span>
                )}
                <div className="flex items-center gap-1">
                  {!isReadOnly && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={tr("Rezept duplizieren", "Duplicate recipe")}
                        onClick={async () => {
                          const copy = await cloneRecipe.mutateAsync(r.id);
                          navigate(`/rezepte/${copy.id}`);
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={tr("Rezept löschen", "Delete recipe")}
                        onClick={() => {
                          if (
                            window.confirm(
                              tr(
                                `Rezept "${r.name}" löschen? (Bestehende Sude bleiben erhalten.)`,
                                `Delete recipe "${r.name}"? (Existing brews will be preserved.)`
                              )
                            )
                          ) {
                            deleteRecipe.mutate(r.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </>
                  )}
                  <Link
                    to={`/rezepte/${r.id}`}
                    className="rounded-lg bg-stone-900 dark:bg-stone-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:hover:bg-stone-600"
                  >
                    {isReadOnly ? dict.common.open : dict.common.edit}
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* New Recipe Modal */}
      <Modal
        open={createOpen}
        title={tr("Neues Rezept anlegen", "Create New Recipe")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateRecipe} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Field label={tr("Rezeptname *", "Recipe Name *")} className="col-span-2">
              <Input
                required
                placeholder={tr("z. B. Böhmisches Pilsner", "e.g. Bohemian Pilsner")}
                value={newForm.name}
                onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
              />
            </Field>
            <Field label={tr("Version", "Version")}>
              <Input
                value={newForm.version}
                onChange={(e) => setNewForm({ ...newForm, version: e.target.value })}
              />
            </Field>
          </div>
          <Field label={tr("Bierstil", "Beer Style")}>
            <Input
              placeholder={tr("z. B. Böhmisches Pilsner", "e.g. Bohemian Pilsner")}
              value={newForm.style}
              onChange={(e) => setNewForm({ ...newForm, style: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label={tr("Basis-Menge (L)", "Base Volume (L)")}>
              <Input
                type="number"
                value={newForm.target_volume_l}
                onChange={(e) => setNewForm({ ...newForm, target_volume_l: e.target.value })}
              />
            </Field>
            <Field label={tr("Ziel-Stammwürze (°P)", "Target OG (°P)")}>
              <Input
                type="number"
                step="0.1"
                value={newForm.target_og_plato}
                onChange={(e) => setNewForm({ ...newForm, target_og_plato: e.target.value })}
              />
            </Field>
            <Field label={tr("Zielbittere (IBU)", "Target IBU")}>
              <Input
                type="number"
                value={newForm.target_ibu}
                onChange={(e) => setNewForm({ ...newForm, target_ibu: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{tr("Rezept erstellen", "Create Recipe")}</Button>
          </div>
        </form>
      </Modal>

      {/* Create Brew from Recipe Modal */}
      <Modal
        open={Boolean(brewModalRecipe)}
        title={tr(
          `Neuen Sud aus „${brewModalRecipe?.name ?? ""}“ brauen`,
          `Brew New Batch from "${brewModalRecipe?.name ?? ""}"`
        )}
        onClose={() => setBrewModalRecipe(null)}
      >
        <form onSubmit={handleStartBrew} className="space-y-4">
          <p className="text-xs text-stone-500">
            {tr(
              "Alle Verhältnis-Angaben (%, Zielbittere, g/L, Päckchen/20 L, Wasserzusätze pro 10 L) werden automatisch auf deine Zielmenge und Brauanlage skaliert.",
              "All ratio-based settings (%, target IBU, g/L, packs/20 L, water additions per 10 L) are automatically scaled to your target batch volume and equipment."
            )}
          </p>
          <Field label={tr("Sudname", "Brew Name")}>
            <Input
              value={brewForm.name}
              onChange={(e) => setBrewForm({ ...brewForm, name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Ziel-Ausschlagmenge (L)", "Target Batch Volume (L)")}>
              <Input
                type="number"
                step="1"
                value={brewForm.target_volume_l}
                onChange={(e) => setBrewForm({ ...brewForm, target_volume_l: e.target.value })}
              />
            </Field>
            <Field label={tr("Brauanlage", "Equipment")}>
              <Select
                value={brewForm.equipment_id}
                onChange={(e) => setBrewForm({ ...brewForm, equipment_id: e.target.value })}
              >
                <option value="">{tr("Vom Rezept übernehmen", "Inherit from recipe")}</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.name} ({eq.underlet_water_l} L {tr("Vorlage", "underlet")})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Wasserprofil", "Water Profile")}>
              <Select
                value={brewForm.water_profile_id}
                onChange={(e) => setBrewForm({ ...brewForm, water_profile_id: e.target.value })}
              >
                <option value="">{tr("Vom Rezept übernehmen", "Inherit from recipe")}</option>
                {waterProfiles.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={tr("Geplanter Brautermin", "Planned Brew Date")}
              hint={tr("Erscheint im Braukalender", "Appears in the brew calendar")}
            >
              <Input
                type="date"
                value={brewForm.planned_date}
                onChange={(e) => setBrewForm({ ...brewForm, planned_date: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBrewModalRecipe(null)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit" disabled={createBrewFromRecipe.isPending}>
              <Beer className="h-4 w-4" /> {tr("Sud anlegen & starten", "Create & Start Brew")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

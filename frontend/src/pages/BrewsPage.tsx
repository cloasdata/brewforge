import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, Plus, Printer, Search, Star, Trash2 } from "lucide-react";
import { ApiError } from "../api/client";
import {
  useBrews,
  useCreateBrew,
  useDeleteBrew,
  useEquipment,
  useWaterProfiles,
} from "../api/hooks";
import type { BrewStatus } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatDate, formatNum, statusBadgeStyle } from "../utils/brewing";
import {
  BeerColorBadge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
} from "../components/ui/primitives";

export function BrewsPage() {
  const { dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("alle");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const statusTabs: Array<{ key: string; label: string }> = [
    { key: "alle", label: tr("Alle Sude", "All Brews") },
    { key: "geplant", label: dict.status.geplant },
    { key: "brautag", label: dict.status.brautag },
    { key: "gaerung", label: dict.status.gaerung },
    { key: "reifung", label: dict.status.reifung },
    { key: "abgefuellt", label: dict.status.abgefuellt },
    { key: "verbraucht", label: dict.status.verbraucht },
  ];

  const { data: brews = [], isLoading } = useBrews(statusFilter, search);
  const { data: equipment = [] } = useEquipment();
  const { data: waterProfiles = [] } = useWaterProfiles();
  const createBrew = useCreateBrew();
  const deleteBrew = useDeleteBrew();

  const [createError, setCreateError] = useState<string | null>(null);
  const [form, setForm] = useState({
    brew_number: "",
    name: "",
    style: "",
    equipment_id: "",
    water_profile_id: "",
    target_volume_l: "20",
    target_og_plato: "12.5",
    target_ibu: "28",
    planned_date: new Date().toISOString().slice(0, 10),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreateError(null);
    try {
      const created = await createBrew.mutateAsync({
        brew_number: form.brew_number.trim() ? Number(form.brew_number) : null,
        name: form.name.trim(),
        style: form.style.trim(),
        equipment_id: form.equipment_id ? Number(form.equipment_id) : null,
        water_profile_id: form.water_profile_id ? Number(form.water_profile_id) : null,
        target_volume_l: Number(form.target_volume_l) || 20,
        target_og_plato: Number(form.target_og_plato) || 12.5,
        target_ibu: Number(form.target_ibu) || 28,
        brewed_at: form.planned_date
          ? new Date(`${form.planned_date}T09:00:00`).toISOString()
          : null,
      });
      setCreateOpen(false);
      navigate(`/sude/${created.id}`);
    } catch (err) {
      setCreateError(
        err instanceof ApiError
          ? err.detail
          : tr("Sud konnte nicht angelegt werden.", "Could not create brew.")
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {tr("Sudauswahl", "Brews")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Deine Sude mit Live-Brautag, Gärverlauf, Abfüllung, QR-Steckbrief und Sudbericht.",
              "Your brews with live brew day, fermentation tracking, packaging, QR beer profile, and brew sheet."
            )}
          </p>
        </div>
        {!isReadOnly && (
          <div className="flex items-center gap-2">
            <Link
              to="/rezepte"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3.5 py-2 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-700"
            >
              <BookOpen className="h-4 w-4 text-amber-600" /> {tr("Aus Rezept brauen", "Brew from Recipe")}
            </Link>
            <Button onClick={() => { setCreateError(null); setCreateOpen(true); }}>
              <Plus className="h-4 w-4" /> {tr("Freier Sud", "Custom Brew")}
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1">
          {statusTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === t.key
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <Input
            placeholder={tr("Sudname, Stil oder #Nr suchen…", "Search brew name, style, or #No…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-stone-500">
          {tr("Lade Sude…", "Loading brews…")}
        </div>
      ) : brews.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm text-stone-500">
            {tr("Keine Sude für diesen Filter gefunden.", "No brews found for this filter.")}
          </p>
          <Link
            to="/rezepte"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white"
          >
            <BookOpen className="h-4 w-4" /> {tr("Sud aus Rezept starten", "Start Brew from Recipe")}
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {brews.map((b) => (
            <Card
              key={b.id}
              className="flex flex-col justify-between hover:border-amber-300 dark:hover:border-amber-700 transition-colors"
            >
              <div className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-400">#{b.brew_number}</span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusBadgeStyle(
                          b.status as BrewStatus
                        )}`}
                      >
                        {dict.status[b.status]}
                      </span>
                    </div>
                    <Link
                      to={`/sude/${b.id}`}
                      className="mt-1 block truncate text-base font-bold text-stone-900 dark:text-stone-100 hover:text-amber-700 dark:hover:text-amber-400"
                    >
                      {b.name}
                    </Link>
                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                      {b.recipe_name
                        ? `${tr("Rezept", "Recipe")}: ${b.recipe_name}`
                        : b.style || tr("Freier Sud", "Custom brew")}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {b.label_image_url && (
                      <img
                        src={b.label_image_url}
                        alt={b.name}
                        className="h-10 w-10 rounded-lg object-contain border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-0.5"
                      />
                    )}
                    <BeerColorBadge
                      ebc={b.color_ebc}
                      ebcMin={b.color_ebc_min}
                      ebcMax={b.color_ebc_max}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 rounded-lg bg-stone-50 dark:bg-stone-800/70 p-2.5 text-center border border-stone-100 dark:border-stone-800">
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Menge", "Volume")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(b.target_volume_l, 0)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Stammw.", "OG")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(b.og_plato, 1)} °P
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Bittere", "Bitter")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(b.ibu, 0)} IBU
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-stone-400">{tr("Alkohol", "ABV")}</div>
                    <div className="text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {formatNum(b.abv_pct, 1)} %
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-stone-100 dark:border-stone-800 px-5 py-3 text-xs text-stone-500 dark:text-stone-400">
                <div className="flex items-center gap-2.5">
                  <span>{formatNum(b.cost_per_liter_eur, 2)} €/L</span>
                  {b.brewed_at && <span>{formatDate(b.brewed_at)}</span>}
                  {b.rating && (
                    <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                      <Star className="h-3.5 w-3.5 fill-amber-500" />
                      {b.rating}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    to={`/sude/${b.id}/bericht`}
                    title={tr("Sudbericht drucken", "Print brew sheet")}
                    className="rounded-lg p-1.5 text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </Link>
                  {!isReadOnly && (
                    <Button
                      size="sm"
                      variant="ghost"
                      title={tr("Sud löschen", "Delete brew")}
                      onClick={() => {
                        if (
                          window.confirm(
                            tr(
                              `Sud #${b.brew_number} „${b.name}“ wirklich löschen?`,
                              `Really delete brew #${b.brew_number} "${b.name}"?`
                            )
                          )
                        ) {
                          deleteBrew.mutate(b.id);
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  )}
                  <Link
                    to={`/sude/${b.id}`}
                    className="rounded-lg bg-stone-900 dark:bg-stone-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:hover:bg-stone-600"
                  >
                    {dict.common.open}
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        title={tr("Neuen freien Sud anlegen", "Create New Custom Brew")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label={tr("Sudname *", "Brew Name *")}>
            <Input
              required
              placeholder={tr("z. B. Fränkisches Kellerbier", "e.g. Franconian Kellerbier")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label={tr("Bierstil", "Beer Style")}>
            <Input
              value={form.style}
              onChange={(e) => setForm({ ...form, style: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label={tr("Menge (L)", "Volume (L)")}>
              <Input
                type="number"
                value={form.target_volume_l}
                onChange={(e) => setForm({ ...form, target_volume_l: e.target.value })}
              />
            </Field>
            <Field label={tr("Stammwürze (°P)", "OG (°P)")}>
              <Input
                type="number"
                step="0.1"
                value={form.target_og_plato}
                onChange={(e) => setForm({ ...form, target_og_plato: e.target.value })}
              />
            </Field>
            <Field label={tr("Ziel-IBU", "Target IBU")}>
              <Input
                type="number"
                value={form.target_ibu}
                onChange={(e) => setForm({ ...form, target_ibu: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Brauanlage", "Equipment")}>
              <Select
                value={form.equipment_id}
                onChange={(e) => setForm({ ...form, equipment_id: e.target.value })}
              >
                <option value="">{tr("Standard-Anlage", "Default equipment")}</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Wasserprofil", "Water Profile")}>
              <Select
                value={form.water_profile_id}
                onChange={(e) => setForm({ ...form, water_profile_id: e.target.value })}
              >
                <option value="">{tr("Standard-Wasserprofil", "Default water profile")}</option>
                {waterProfiles.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={tr("Geplanter Brautermin (optional)", "Planned Brew Date (optional)")}
              hint={tr("Wird automatisch im Braukalender eingetragen", "Automatically added to the brew calendar")}
            >
              <Input
                type="date"
                value={form.planned_date}
                onChange={(e) => setForm({ ...form, planned_date: e.target.value })}
              />
            </Field>
            <Field
              label={tr("Sudnummer (optional)", "Brew Number (optional)")}
              hint={tr("Leer = automatisch · z. B. für historische Sude", "Blank = auto · e.g. for historical brews")}
            >
              <Input
                type="number"
                min={1}
                placeholder={tr("Automatisch", "Automatic")}
                value={form.brew_number}
                onChange={(e) => setForm({ ...form, brew_number: e.target.value })}
              />
            </Field>
          </div>
          {createError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
              {createError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{tr("Sud erstellen", "Create Brew")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

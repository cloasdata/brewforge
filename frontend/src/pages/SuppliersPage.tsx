import { useState } from "react";
import { ExternalLink, Globe, Mail, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import { useSupplierMutations, useSuppliers } from "../api/hooks";
import type { Supplier } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { Button, Card, Field, Input, Modal } from "../components/ui/primitives";

const EMPTY_SUPPLIER = {
  name: "",
  website_url: "",
  catalog_url: "",
  country: "Deutschland",
  email: "",
  notes: "",
};

export function SuppliersPage() {
  const { dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const { data: suppliers = [], isLoading } = useSuppliers();
  const supplierMut = useSupplierMutations();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_SUPPLIER);

  const filtered = suppliers.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.country.toLowerCase().includes(q) ||
      s.notes.toLowerCase().includes(q)
    );
  });

  const openNew = () => {
    setEditId(null);
    setForm({ ...EMPTY_SUPPLIER, country: tr("Deutschland", "Germany") });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditId(s.id);
    setForm({
      name: s.name,
      website_url: s.website_url,
      catalog_url: s.catalog_url,
      country: s.country,
      email: s.email,
      notes: s.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editId) {
      await supplierMut.update.mutateAsync({ id: editId, payload: form });
    } else {
      await supplierMut.create.mutateAsync(form);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.suppliers}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Mälzereien, Hopfenhändler und Braushops verwalten (inkl. Shop- & Katalog-URLs für spätere Preis- oder Datenabgleiche).",
              "Manage maltsters, hop merchants, and homebrew shops (incl. shop & catalog URLs for future price or catalog lookups)."
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-60">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <Input
              placeholder={tr("Lieferant suchen…", "Search suppliers…")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          {!isReadOnly && (
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> {tr("Neuer Lieferant", "New Supplier")}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-stone-500">
          {tr("Lade Lieferanten…", "Loading suppliers…")}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <Truck className="h-8 w-8 text-stone-300 dark:text-stone-600 mx-auto" />
          <div className="text-sm font-medium text-stone-600 dark:text-stone-300">
            {tr("Noch keine Lieferanten vorhanden", "No suppliers yet")}
          </div>
          <p className="text-xs text-stone-400">
            {tr(
              "Lege deine bevorzugten Braushops an und ordne sie im Rohstofflager zu.",
              "Add your preferred brewing shops and link them in the ingredient inventory."
            )}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <Card key={s.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      {s.name}
                    </h2>
                    {s.country && (
                      <div className="text-xs text-stone-500 dark:text-stone-400">{s.country}</div>
                    )}
                  </div>
                  {!isReadOnly && (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (
                            window.confirm(
                              tr(
                                `Lieferant "${s.name}" wirklich löschen?`,
                                `Really delete supplier "${s.name}"?`
                              )
                            )
                          ) {
                            supplierMut.remove.mutate(s.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  )}
                </div>

                {s.notes && (
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {s.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 dark:border-stone-800 pt-3 text-xs">
                {s.website_url && (
                  <a
                    href={s.website_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" /> {tr("Shop", "Shop")}{" "}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {s.catalog_url && (
                  <a
                    href={s.catalog_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    {tr("Katalog / Produktliste", "Catalog / Product List")}{" "}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {s.email && (
                  <a
                    href={`mailto:${s.email}`}
                    className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-800 dark:text-stone-400"
                  >
                    <Mail className="h-3.5 w-3.5" /> {s.email}
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={
          editId
            ? tr("Lieferant bearbeiten", "Edit Supplier")
            : tr("Neuer Lieferant", "New Supplier")
        }
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Field label={tr("Name *", "Name *")}>
            <Input
              required
              placeholder={tr("z. B. Weyermann Spezialmalze", "e.g. Weyermann Specialty Malts")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Land", "Country")}>
              <Input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </Field>
            <Field label={tr("E-Mail", "Email")}>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
          </div>
          <Field label={tr("Shop / Website-URL", "Shop / Website URL")}>
            <Input
              type="url"
              placeholder="https://…"
              value={form.website_url}
              onChange={(e) => setForm({ ...form, website_url: e.target.value })}
            />
          </Field>
          <Field
            label={tr(
              "Katalog- / Produkt-URL (optional für späteren Datenabgleich)",
              "Catalog / Product URL (optional for future catalog sync)"
            )}
          >
            <Input
              type="url"
              placeholder={tr("https://…/produkte", "https://…/products")}
              value={form.catalog_url}
              onChange={(e) => setForm({ ...form, catalog_url: e.target.value })}
            />
          </Field>
          <Field label={tr("Notizen", "Notes")}>
            <Input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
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

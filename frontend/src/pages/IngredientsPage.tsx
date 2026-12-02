import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Filter, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import {
  useHops,
  useIngredientMutations,
  useMalts,
  useMiscIngredients,
  useSuppliers,
  useWaterProfiles,
  useYeasts,
} from "../api/hooks";
import type { Hop, Malt, MiscIngredient, WaterProfile, Yeast } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatNum } from "../utils/brewing";
import {
  BeerColorBadge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  ProfileFieldBadge,
  ProfileSyntaxHint,
  Select,
} from "../components/ui/primitives";

type TabKey = "malts" | "hops" | "yeasts" | "misc" | "water";
type StockFilter = "all" | "empty" | "low" | "in_stock";

function matchesStockFilter(stock: number, lowThreshold: number, filter: StockFilter): boolean {
  if (filter === "empty") return stock <= 0;
  if (filter === "low") return stock > 0 && stock < lowThreshold;
  if (filter === "in_stock") return stock > 0;
  return true;
}

export function IngredientsPage() {
  const { lang, dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const [tab, setTab] = useState<TabKey>("malts");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [supplierFilter, setSupplierFilter] = useState<string>("");

  const { data: malts = [] } = useMalts();
  const { data: hops = [] } = useHops();
  const { data: yeasts = [] } = useYeasts();
  const { data: miscs = [] } = useMiscIngredients();
  const { data: waters = [] } = useWaterProfiles();
  const { data: suppliers = [] } = useSuppliers();

  const maltMut = useIngredientMutations<Malt>("malts", "malts");
  const hopMut = useIngredientMutations<Hop>("hops", "hops");
  const yeastMut = useIngredientMutations<Yeast>("yeasts", "yeasts");
  const miscMut = useIngredientMutations<MiscIngredient>("misc", "misc");
  const waterMut = useIngredientMutations<WaterProfile>("water-profiles", "water-profiles");

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, string | number | boolean | null>>({});

  const q = search.trim().toLowerCase();
  const supIdFilter = supplierFilter ? Number(supplierFilter) : null;

  const filteredMalts = useMemo(
    () =>
      malts.filter((m) => {
        if (q && !m.name.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
        if (supIdFilter !== null && m.supplier_id !== supIdFilter) return false;
        return matchesStockFilter(m.stock_kg, 2.0, stockFilter);
      }),
    [malts, q, supIdFilter, stockFilter]
  );

  const filteredHops = useMemo(
    () =>
      hops.filter((h) => {
        if (
          q &&
          !h.name.toLowerCase().includes(q) &&
          !h.aroma_notes.toLowerCase().includes(q) &&
          !h.hop_type.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (supIdFilter !== null && h.supplier_id !== supIdFilter) return false;
        return matchesStockFilter(h.stock_g, 50.0, stockFilter);
      }),
    [hops, q, supIdFilter, stockFilter]
  );

  const filteredYeasts = useMemo(
    () =>
      yeasts.filter((y) => {
        if (
          q &&
          !y.name.toLowerCase().includes(q) &&
          !y.yeast_type.toLowerCase().includes(q) &&
          !(y.aroma_profile || "").toLowerCase().includes(q) &&
          !(y.notes || "").toLowerCase().includes(q)
        ) {
          return false;
        }
        if (supIdFilter !== null && y.supplier_id !== supIdFilter) return false;
        return matchesStockFilter(y.stock_units, 1.0, stockFilter);
      }),
    [yeasts, q, supIdFilter, stockFilter]
  );

  const filteredMiscs = useMemo(
    () =>
      miscs.filter((m) => {
        if (q && !m.name.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
        if (supIdFilter !== null && m.supplier_id !== supIdFilter) return false;
        return matchesStockFilter(m.stock_amount, 10.0, stockFilter);
      }),
    [miscs, q, supIdFilter, stockFilter]
  );

  const filteredWaters = useMemo(
    () => waters.filter((w) => !q || w.name.toLowerCase().includes(q)),
    [waters, q]
  );

  const openCreate = () => {
    setEditId(null);
    if (tab === "malts") {
      setForm({
        name: "",
        category: "Basismalz",
        color_ebc: 3.5,
        color_ebc_min: 2.5,
        color_ebc_max: 4.5,
        extract_potential_pct: 80,
        max_share_pct: 100,
        stock_kg: 5,
        price_per_kg: 2.6,
        supplier_id: null,
        notes: "",
      });
    } else if (tab === "hops") {
      setForm({
        name: "",
        alpha_acid_pct: 6.5,
        alpha_acid_min: 5.5,
        alpha_acid_max: 7.5,
        hop_form: "Pellets",
        hop_type: "Aroma",
        harvest_year: 2025,
        stock_g: 100,
        price_per_100g: 6.0,
        supplier_id: null,
        aroma_notes: "",
        notes: "",
      });
    } else if (tab === "yeasts") {
      setForm({
        name: "",
        yeast_type: "Obergärig",
        yeast_form: "Trocken",
        attenuation_pct: 78,
        attenuation_min_pct: 75,
        attenuation_max_pct: 81,
        temp_min_c: 18,
        temp_max_c: 22,
        flocculation: "Mittel",
        aroma_profile: "",
        stock_units: 2,
        price_per_unit: 4.5,
        supplier_id: null,
        notes: "",
      });
    } else if (tab === "misc") {
      setForm({
        name: "",
        category: "Sonstiges",
        unit: "g",
        extract_potential_pct: 0,
        color_ebc: 0,
        stock_amount: 100,
        price_per_unit: 0.05,
        supplier_id: null,
        notes: "",
      });
    } else {
      setForm({
        name: "",
        is_default: false,
        calcium_mg_l: 60,
        magnesium_mg_l: 12,
        sodium_mg_l: 10,
        sulfate_mg_l: 40,
        chloride_mg_l: 25,
        bicarbonate_mg_l: 180,
        ph: 7.4,
        notes: "",
      });
    }
    setModalOpen(true);
  };

  const openEdit = (item: Record<string, unknown> & { id: number }) => {
    setEditId(item.id);
    setForm({ ...(item as Record<string, string | number | boolean | null>) });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...form };
    delete payload.id;
    delete payload.created_at;
    delete payload.updated_at;
    delete payload.carbonate_hardness_dh;
    delete payload.residual_alkalinity_dh;
    delete payload.supplier_name;

    const mut =
      tab === "malts"
        ? maltMut
        : tab === "hops"
          ? hopMut
          : tab === "yeasts"
            ? yeastMut
            : tab === "misc"
              ? miscMut
              : waterMut;

    if (editId) {
      await mut.update.mutateAsync({ id: editId, payload: payload as never });
    } else {
      await mut.create.mutateAsync(payload as never);
    }
    setModalOpen(false);
  };

  const tabs: Array<{ key: TabKey; label: string; count: number; total: number }> = [
    { key: "malts", label: tr("Malz", "Malts"), count: filteredMalts.length, total: malts.length },
    { key: "hops", label: tr("Hopfen", "Hops"), count: filteredHops.length, total: hops.length },
    { key: "yeasts", label: tr("Hefe", "Yeasts"), count: filteredYeasts.length, total: yeasts.length },
    { key: "misc", label: tr("Weitere Zutaten", "Other Ingredients"), count: filteredMiscs.length, total: miscs.length },
    { key: "water", label: tr("Wasserprofile", "Water Profiles"), count: filteredWaters.length, total: waters.length },
  ];

  const supplierSelect = (
    <Field label={tr("Lieferant", "Supplier")}>
      <Select
        value={form.supplier_id ? String(form.supplier_id) : ""}
        onChange={(e) =>
          setForm({ ...form, supplier_id: e.target.value ? Number(e.target.value) : null })
        }
      >
        <option value="">{tr("Kein Lieferant", "No supplier")}</option>
        {suppliers.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
    </Field>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.ingredients}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Bestände, Preise, Min/Max-Spannen, Zugabelimits und Wasserprofile – filterbar nach Bestand & Lieferant.",
              "Stock levels, prices, min/max ranges, usage limits, and water profiles – filterable by stock & supplier."
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/lieferanten"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
          >
            <Truck className="h-3.5 w-3.5" /> {dict.nav.suppliers} ({suppliers.length})
          </Link>
          {!isReadOnly && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {tr("Eintrag hinzufügen", "Add Entry")}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs + Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === t.key
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
              }`}
            >
              {t.label}{" "}
              <span className="opacity-75">
                ({t.count === t.total ? t.total : `${t.count}/${t.total}`})
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-400" />
            <Input
              placeholder={dict.common.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>

          {tab !== "water" && (
            <>
              <div className="flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-0.5 text-xs">
                <Filter className="h-3.5 w-3.5 text-stone-400 ml-2 mr-1" />
                {(
                  [
                    ["all", dict.common.all],
                    ["empty", tr("Leer (= 0)", "Empty (= 0)")],
                    ["low", tr("Niedrig", "Low")],
                    ["in_stock", tr("Vorrätig", "In Stock")],
                  ] as Array<[StockFilter, string]>
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setStockFilter(k)}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                      stockFilter === k
                        ? k === "empty"
                          ? "bg-rose-600 text-white"
                          : "bg-stone-900 text-white dark:bg-amber-600"
                        : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <Select
                className="w-44 text-xs"
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
              >
                <option value="">{tr("Alle Lieferanten", "All Suppliers")}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {tab === "malts" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-5 py-3">{tr("Malz & Lieferant", "Malt & Supplier")}</th>
                  <th className="px-4 py-3">{tr("Kategorie", "Category")}</th>
                  <th className="px-4 py-3">{tr("Farbe (Spanne)", "Color (Range)")}</th>
                  <th className="px-4 py-3 text-right">{tr("Zugabelimit", "Usage Limit")}</th>
                  <th className="px-4 py-3 text-right">{tr("Bestand", "Stock")}</th>
                  <th className="px-4 py-3 text-right">{tr("Preis / kg", "Price / kg")}</th>
                  <th className="px-4 py-3 text-right">{tr("Aktionen", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredMalts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-stone-400">
                      {tr(
                        "Keine Malze für den gewählten Filter gefunden.",
                        "No malts match the selected filter."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredMalts.map((m) => (
                    <tr key={m.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40">
                      <td className="px-5 py-3 font-medium text-stone-900 dark:text-stone-100">
                        {m.name}
                        {m.supplier_name && (
                          <div className="text-xs text-stone-400">{m.supplier_name}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{m.category}</td>
                      <td className="px-4 py-3">
                        <BeerColorBadge
                          ebc={m.color_ebc}
                          ebcMin={m.color_ebc_min}
                          ebcMax={m.color_ebc_max}
                          size="sm"
                        />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-stone-700 dark:text-stone-300">
                        max. {formatNum(m.max_share_pct, 0)} %
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          m.stock_kg <= 0
                            ? "text-rose-600 dark:text-rose-400"
                            : m.stock_kg < 2
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-stone-900 dark:text-stone-100"
                        }`}
                      >
                        {formatNum(m.stock_kg, 2)} kg
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNum(m.price_per_kg, 2)} €
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isReadOnly && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(m as unknown as Record<string, unknown> & { id: number })}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => maltMut.remove.mutate(m.id)}>
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "hops" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-5 py-3">{tr("Hopfen & Aroma", "Hop & Aroma")}</th>
                  <th className="px-4 py-3">{tr("Lieferant", "Supplier")}</th>
                  <th className="px-4 py-3">{tr("Typ / Form", "Type / Form")}</th>
                  <th className="px-4 py-3 text-right">{tr("Alphasäure (Spanne)", "Alpha Acid (Range)")}</th>
                  <th className="px-4 py-3 text-right">{tr("Bestand", "Stock")}</th>
                  <th className="px-4 py-3 text-right">{tr("Preis / 100 g", "Price / 100 g")}</th>
                  <th className="px-4 py-3 text-right">{tr("Aktionen", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredHops.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-stone-400">
                      {tr(
                        "Kein Hopfen für den gewählten Filter gefunden.",
                        "No hops match the selected filter."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredHops.map((h) => (
                    <tr key={h.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40">
                      <td className="px-5 py-3">
                        <div className="font-medium text-stone-900 dark:text-stone-100">{h.name}</div>
                        {h.aroma_notes && (
                          <div className="text-xs text-stone-400">{h.aroma_notes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300 text-xs">
                        {h.supplier_name || "–"}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {h.hop_type} · {h.hop_form}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatNum(h.alpha_acid_pct, 1)} %
                        {h.alpha_acid_min !== null && h.alpha_acid_max !== null && (
                          <div className="text-[11px] font-normal text-stone-400">
                            ({formatNum(h.alpha_acid_min, 1)}–{formatNum(h.alpha_acid_max, 1)} %)
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          h.stock_g <= 0
                            ? "text-rose-600 dark:text-rose-400"
                            : h.stock_g < 50
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-stone-900 dark:text-stone-100"
                        }`}
                      >
                        {formatNum(h.stock_g, 0)} g
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNum(h.price_per_100g, 2)} €
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isReadOnly && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(h as unknown as Record<string, unknown> & { id: number })}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => hopMut.remove.mutate(h.id)}>
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "yeasts" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-5 py-3">{tr("Hefe & Lieferant", "Yeast & Supplier")}</th>
                  <th className="px-4 py-3">{tr("Typ / Form", "Type / Form")}</th>
                  <th className="px-4 py-3 text-right">{tr("EVG (Spanne)", "Attenuation (Range)")}</th>
                  <th className="px-4 py-3 text-right">{tr("Temp.", "Temp.")}</th>
                  <th className="px-4 py-3 text-right">{tr("Bestand", "Stock")}</th>
                  <th className="px-4 py-3 text-right">{tr("Preis / Pkg", "Price / Pack")}</th>
                  <th className="px-4 py-3 text-right">{tr("Aktionen", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredYeasts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-stone-400">
                      {tr(
                        "Keine Hefen für den gewählten Filter gefunden.",
                        "No yeasts match the selected filter."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredYeasts.map((y) => (
                    <tr key={y.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40">
                      <td className="px-5 py-3 font-medium text-stone-900 dark:text-stone-100">
                        <div>{y.name}</div>
                        {y.aroma_profile && (
                          <div className="text-xs font-normal text-stone-500 dark:text-stone-400">
                            {y.aroma_profile}
                          </div>
                        )}
                        {y.supplier_name && (
                          <div className="text-[11px] font-normal text-stone-400">
                            {y.supplier_name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {y.yeast_type} · {y.yeast_form}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNum(y.attenuation_pct, 0)} %
                        {y.attenuation_min_pct !== null && y.attenuation_max_pct !== null && (
                          <div className="text-[11px] text-stone-400">
                            ({formatNum(y.attenuation_min_pct, 0)}–{formatNum(y.attenuation_max_pct, 0)} %)
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-stone-600 dark:text-stone-300">
                        {y.temp_min_c}–{y.temp_max_c} °C
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          y.stock_units <= 0
                            ? "text-rose-600 dark:text-rose-400"
                            : y.stock_units < 1
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-stone-900 dark:text-stone-100"
                        }`}
                      >
                        {formatNum(y.stock_units, 1)} {tr("Pkg", "pk")}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNum(y.price_per_unit, 2)} €
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isReadOnly && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(y as unknown as Record<string, unknown> & { id: number })}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => yeastMut.remove.mutate(y.id)}>
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "misc" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-5 py-3">{tr("Zutat & Lieferant", "Ingredient & Supplier")}</th>
                  <th className="px-4 py-3">{tr("Kategorie", "Category")}</th>
                  <th className="px-4 py-3 text-right">{tr("Extrakt", "Extract")}</th>
                  <th className="px-4 py-3 text-right">{tr("Bestand", "Stock")}</th>
                  <th className="px-4 py-3 text-right">{tr("Preis / Einheit", "Price / Unit")}</th>
                  <th className="px-4 py-3 text-right">{tr("Aktionen", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredMiscs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-xs text-stone-400">
                      {tr(
                        "Keine weiteren Zutaten für den gewählten Filter gefunden.",
                        "No other ingredients match the selected filter."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredMiscs.map((m) => (
                    <tr key={m.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40">
                      <td className="px-5 py-3 font-medium text-stone-900 dark:text-stone-100">
                        {m.name}
                        {m.supplier_name && (
                          <div className="text-xs text-stone-400">{m.supplier_name}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{m.category}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNum(m.extract_potential_pct, 0)} %
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          m.stock_amount <= 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-stone-900 dark:text-stone-100"
                        }`}
                      >
                        {formatNum(m.stock_amount, 1)} {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNum(m.price_per_unit, 3)} €/{m.unit}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isReadOnly && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(m as unknown as Record<string, unknown> & { id: number })}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => miscMut.remove.mutate(m.id)}>
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "water" && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-5 py-3">{tr("Profil", "Profile")}</th>
                  <th className="px-3 py-3 text-right">Ca</th>
                  <th className="px-3 py-3 text-right">Mg</th>
                  <th className="px-3 py-3 text-right">SO₄</th>
                  <th className="px-3 py-3 text-right">Cl</th>
                  <th className="px-3 py-3 text-right">HCO₃</th>
                  <th className="px-3 py-3 text-right">RA (°dH)</th>
                  <th className="px-4 py-3 text-right">{tr("Aktionen", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredWaters.map((w) => (
                  <tr key={w.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40">
                    <td className="px-5 py-3 font-medium text-stone-900 dark:text-stone-100">
                      {w.name}{" "}
                      {w.is_default && (
                        <span className="ml-1 rounded bg-amber-100 dark:bg-amber-950 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                          {tr("Standard", "Default")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{w.calcium_mg_l}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{w.magnesium_mg_l}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{w.sulfate_mg_l}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{w.chloride_mg_l}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{w.bicarbonate_mg_l}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                      {formatNum(w.residual_alkalinity_dh, 1)} °dH
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isReadOnly && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openEdit(w as unknown as Record<string, unknown> & { id: number })}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => waterMut.remove.mutate(w.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Dynamic Modal */}
      <Modal
        open={modalOpen}
        title={editId ? tr("Eintrag bearbeiten", "Edit Entry") : tr("Neuer Eintrag", "New Entry")}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Field label={tr("Name *", "Name *")}>
            <Input
              required
              value={String(form.name ?? "")}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>

          {tab === "malts" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label={tr("Kategorie", "Category")}>
                  <Select
                    value={String(form.category ?? "Basismalz")}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="Basismalz">{tr("Basismalz", "Base Malt")}</option>
                    <option value="Karamellmalz">{tr("Karamellmalz", "Caramel / Crystal Malt")}</option>
                    <option value="Röstmalz">{tr("Röstmalz", "Roasted Malt")}</option>
                    <option value="Spezialmalz">{tr("Spezialmalz", "Specialty Malt")}</option>
                    <option value="Rohfrucht">{tr("Rohfrucht", "Adjunct / Unmalted Grain")}</option>
                  </Select>
                </Field>
                {supplierSelect}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={tr("Farbe Min (EBC)", "Color Min (EBC)")}>
                  <Input
                    type="number"
                    step="0.5"
                    value={form.color_ebc_min === null || form.color_ebc_min === undefined ? "" : String(form.color_ebc_min)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        color_ebc_min: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </Field>
                <Field label={tr("Farbe Standard (EBC)", "Default Color (EBC)")}>
                  <Input
                    type="number"
                    step="0.5"
                    value={Number(form.color_ebc ?? 0)}
                    onChange={(e) => setForm({ ...form, color_ebc: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Farbe Max (EBC)", "Color Max (EBC)")}>
                  <Input
                    type="number"
                    step="0.5"
                    value={form.color_ebc_max === null || form.color_ebc_max === undefined ? "" : String(form.color_ebc_max)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        color_ebc_max: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={tr("Zugabelimit max. (%)", "Max Usage Limit (%)")}>
                  <Input
                    type="number"
                    value={Number(form.max_share_pct ?? 100)}
                    onChange={(e) => setForm({ ...form, max_share_pct: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Bestand (kg)", "Stock (kg)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number(form.stock_kg ?? 0)}
                    onChange={(e) => setForm({ ...form, stock_kg: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Preis (€/kg)", "Price (€/kg)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number(form.price_per_kg ?? 0)}
                    onChange={(e) => setForm({ ...form, price_per_kg: Number(e.target.value) })}
                  />
                </Field>
              </div>
            </>
          )}

          {tab === "hops" && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Field label={tr("Alpha Min (%)", "Alpha Min (%)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={form.alpha_acid_min === null || form.alpha_acid_min === undefined ? "" : String(form.alpha_acid_min)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        alpha_acid_min: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </Field>
                <Field label={tr("Alpha Ist (%)", "Alpha Actual (%)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number(form.alpha_acid_pct ?? 0)}
                    onChange={(e) => setForm({ ...form, alpha_acid_pct: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Alpha Max (%)", "Alpha Max (%)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={form.alpha_acid_max === null || form.alpha_acid_max === undefined ? "" : String(form.alpha_acid_max)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        alpha_acid_max: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={tr("Form", "Form")}>
                  <Select
                    value={String(form.hop_form ?? "Pellets")}
                    onChange={(e) => setForm({ ...form, hop_form: e.target.value })}
                  >
                    <option value="Pellets">{tr("Pellets", "Pellets")}</option>
                    <option value="Dolden">{tr("Dolden", "Whole Cone")}</option>
                  </Select>
                </Field>
                <Field label={tr("Typ", "Type")}>
                  <Select
                    value={String(form.hop_type ?? "Universal")}
                    onChange={(e) => setForm({ ...form, hop_type: e.target.value })}
                  >
                    <option value="Aroma">{tr("Aroma", "Aroma")}</option>
                    <option value="Bitter">{tr("Bitter", "Bittering")}</option>
                    <option value="Universal">{tr("Universal", "Dual-Purpose")}</option>
                  </Select>
                </Field>
                {supplierSelect}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={tr("Bestand (g)", "Stock (g)")}>
                  <Input
                    type="number"
                    step="5"
                    value={Number(form.stock_g ?? 0)}
                    onChange={(e) => setForm({ ...form, stock_g: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Preis (€/100 g)", "Price (€/100 g)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number(form.price_per_100g ?? 0)}
                    onChange={(e) => setForm({ ...form, price_per_100g: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                    {tr("Aromanoten", "Aroma Notes")}
                  </span>
                  <ProfileFieldBadge label={tr("Steckbrief", "Profile")} />
                </div>
                <Input
                  value={String(form.aroma_notes ?? "")}
                  placeholder={tr("z. B. Zitrus, Maracuja, Grapefruit", "e.g. Citrus, passion fruit, grapefruit")}
                  onChange={(e) => setForm({ ...form, aroma_notes: e.target.value })}
                />
              </div>
            </>
          )}

          {tab === "yeasts" && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Field label={tr("Typ", "Type")}>
                  <Select
                    value={String(form.yeast_type ?? "Obergärig")}
                    onChange={(e) => setForm({ ...form, yeast_type: e.target.value })}
                  >
                    <option value="Obergärig">{tr("Obergärig", "Ale (Top-Fermenting)")}</option>
                    <option value="Untergärig">{tr("Untergärig", "Lager (Bottom-Fermenting)")}</option>
                    <option value="Weizen">{tr("Weizen", "Wheat")}</option>
                    <option value="Kveik">Kveik</option>
                    <option value="Sauer/Brett">{tr("Sauer/Brett", "Sour / Brett")}</option>
                  </Select>
                </Field>
                <Field label={tr("Form", "Form")}>
                  <Select
                    value={String(form.yeast_form ?? "Trocken")}
                    onChange={(e) => setForm({ ...form, yeast_form: e.target.value })}
                  >
                    <option value="Trocken">{tr("Trocken", "Dry")}</option>
                    <option value="Flüssig">{tr("Flüssig", "Liquid")}</option>
                  </Select>
                </Field>
                {supplierSelect}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={tr("EVG Min (%)", "Attenuation Min (%)")}>
                  <Input
                    type="number"
                    value={form.attenuation_min_pct === null || form.attenuation_min_pct === undefined ? "" : String(form.attenuation_min_pct)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        attenuation_min_pct: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </Field>
                <Field label={tr("EVG Standard (%)", "Default Attenuation (%)")}>
                  <Input
                    type="number"
                    value={Number(form.attenuation_pct ?? 78)}
                    onChange={(e) => setForm({ ...form, attenuation_pct: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("EVG Max (%)", "Attenuation Max (%)")}>
                  <Input
                    type="number"
                    value={form.attenuation_max_pct === null || form.attenuation_max_pct === undefined ? "" : String(form.attenuation_max_pct)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        attenuation_max_pct: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-4 gap-3">
                <Field label="Min °C">
                  <Input
                    type="number"
                    value={Number(form.temp_min_c ?? 18)}
                    onChange={(e) => setForm({ ...form, temp_min_c: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Max °C">
                  <Input
                    type="number"
                    value={Number(form.temp_max_c ?? 22)}
                    onChange={(e) => setForm({ ...form, temp_max_c: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Bestand", "Stock")}>
                  <Input
                    type="number"
                    step="0.5"
                    value={Number(form.stock_units ?? 0)}
                    onChange={(e) => setForm({ ...form, stock_units: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Preis (€)", "Price (€)")}>
                  <Input
                    type="number"
                    step="0.1"
                    value={Number(form.price_per_unit ?? 0)}
                    onChange={(e) => setForm({ ...form, price_per_unit: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label={tr("Sedimentation", "Flocculation")}>
                  <Select
                    value={String(form.flocculation ?? "Mittel")}
                    onChange={(e) => setForm({ ...form, flocculation: e.target.value })}
                  >
                    <option value="Niedrig">{tr("Niedrig", "Low")}</option>
                    <option value="Mittel">{tr("Mittel", "Medium")}</option>
                    <option value="Hoch">{tr("Hoch", "High")}</option>
                  </Select>
                </Field>
                <div className="sm:col-span-2">
                  <Field
                    label={tr("Weitere Hefe-Details / Aromaprofil", "Yeast Details / Flavor Profile")}
                    hint={tr(
                      "z. B. Esterprofil, Alkoholtoleranz, Dosierung oder [[Hefe: Banane & Nelke]]",
                      "e.g. Ester profile, alcohol tolerance, pitching rate, or [[Yeast: Banana & Clove]]"
                    )}
                  >
                    <Input
                      maxLength={240}
                      value={String(form.aroma_profile ?? "")}
                      placeholder={tr(
                        "z. B. Neutral, sauber, Alkoholtoleranz 11 %, Dosierung 50–80 g/hL",
                        "e.g. Clean, neutral, 11% ABV tolerance, 50–80 g/hL pitching rate"
                      )}
                      onChange={(e) => setForm({ ...form, aroma_profile: e.target.value })}
                    />
                  </Field>
                </div>
              </div>
              <Field label={tr("Notizen / Verarbeitungshinweise", "Notes / Pitching Instructions")}>
                <textarea
                  rows={2}
                  value={String(form.notes ?? "")}
                  placeholder={tr(
                    "Rehydrierung, Starter, Lagerung… Optional [[Titel: Text]] für den Steckbrief",
                    "Rehydration, starter, storage… Optional [[Label: Text]] for Beer Profile"
                  )}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-2.5 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
                <ProfileSyntaxHint
                  text={`${String(form.aroma_profile ?? "")} ${String(form.notes ?? "")}`}
                  lang={lang}
                />
              </Field>
            </>
          )}

          {tab === "misc" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("Kategorie", "Category")}>
                <Select
                  value={String(form.category ?? "Sonstiges")}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="Zucker/Honig">{tr("Zucker/Honig", "Sugar / Honey")}</option>
                  <option value="Gewürz">{tr("Gewürz", "Spice")}</option>
                  <option value="Frucht">{tr("Frucht", "Fruit")}</option>
                  <option value="Klärmittel">{tr("Klärmittel", "Fining Agent")}</option>
                  <option value="Sonstiges">{tr("Sonstiges", "Other")}</option>
                </Select>
              </Field>
              {supplierSelect}
              <Field label={tr("Einheit", "Unit")}>
                <Select
                  value={String(form.unit ?? "g")}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                >
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="L">L</option>
                  <option value="Stk">{tr("Stk", "pcs")}</option>
                </Select>
              </Field>
              <Field label={tr("Bestand", "Stock")}>
                <Input
                  type="number"
                  step="0.1"
                  value={Number(form.stock_amount ?? 0)}
                  onChange={(e) => setForm({ ...form, stock_amount: Number(e.target.value) })}
                />
              </Field>
              <Field label={tr("Preis / Einheit (€)", "Price / Unit (€)")}>
                <Input
                  type="number"
                  step="0.01"
                  value={Number(form.price_per_unit ?? 0)}
                  onChange={(e) => setForm({ ...form, price_per_unit: Number(e.target.value) })}
                />
              </Field>
              <Field label={tr("Extraktpotential (%)", "Extract Potential (%)")}>
                <Input
                  type="number"
                  value={Number(form.extract_potential_pct ?? 0)}
                  onChange={(e) =>
                    setForm({ ...form, extract_potential_pct: Number(e.target.value) })
                  }
                />
              </Field>
            </div>
          )}

          {tab === "water" && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Calcium Ca (mg/L)">
                  <Input
                    type="number"
                    value={Number(form.calcium_mg_l ?? 0)}
                    onChange={(e) => setForm({ ...form, calcium_mg_l: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Magnesium Mg (mg/L)">
                  <Input
                    type="number"
                    value={Number(form.magnesium_mg_l ?? 0)}
                    onChange={(e) => setForm({ ...form, magnesium_mg_l: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Natrium Na (mg/L)", "Sodium Na (mg/L)")}>
                  <Input
                    type="number"
                    value={Number(form.sodium_mg_l ?? 0)}
                    onChange={(e) => setForm({ ...form, sodium_mg_l: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Sulfat SO₄ (mg/L)", "Sulfate SO₄ (mg/L)")}>
                  <Input
                    type="number"
                    value={Number(form.sulfate_mg_l ?? 0)}
                    onChange={(e) => setForm({ ...form, sulfate_mg_l: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Chlorid Cl (mg/L)", "Chloride Cl (mg/L)")}>
                  <Input
                    type="number"
                    value={Number(form.chloride_mg_l ?? 0)}
                    onChange={(e) => setForm({ ...form, chloride_mg_l: Number(e.target.value) })}
                  />
                </Field>
                <Field label={tr("Hydrogencarb. HCO₃", "Bicarbonate HCO₃")}>
                  <Input
                    type="number"
                    value={Number(form.bicarbonate_mg_l ?? 0)}
                    onChange={(e) => setForm({ ...form, bicarbonate_mg_l: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_default)}
                  onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                />
                {tr("Als Standard-Wasserprofil setzen", "Set as default water profile")}
              </label>
            </>
          )}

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

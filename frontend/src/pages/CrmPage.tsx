import { useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Pencil, Plus, ShoppingBag, Trash2, Users } from "lucide-react";
import {
  useAppSettings,
  useBrews,
  useCustomerMutations,
  useCustomers,
  useOrderMutations,
  useOrders,
  useRecipes,
  useUpdateAppSettings,
} from "../api/hooks";
import type { Customer, CustomerType, Order, OrderStatus } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatDate, formatNum } from "../utils/brewing";
import { Button, Card, Field, Input, Modal, Select } from "../components/ui/primitives";

function defaultDueDate(): string {
  return new Date(Date.now() + 45 * 86400 * 1000).toISOString().slice(0, 10);
}

export function CrmPage() {
  const { dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const { data: appSettings } = useAppSettings();
  const updateSettings = useUpdateAppSettings();
  const crmEnabled = !isReadOnly && Boolean(appSettings?.crm_enabled);

  const [tab, setTab] = useState<"orders" | "customers">("orders");
  const { data: customers = [] } = useCustomers(crmEnabled);
  const { data: orders = [] } = useOrders(crmEnabled);
  const { data: recipes = [] } = useRecipes();
  const { data: brews = [] } = useBrews();

  const custMut = useCustomerMutations();
  const orderMut = useOrderMutations();

  const [custModalOpen, setCustModalOpen] = useState(false);
  const [editCustId, setEditCustId] = useState<number | null>(null);
  const [custForm, setCustForm] = useState({
    name: "",
    customer_type: "privat" as CustomerType,
    email: "",
    phone: "",
    address: "",
    notes: "",
  });

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editOrderId, setEditOrderId] = useState<number | null>(null);
  const [orderForm, setOrderForm] = useState({
    customer_id: "",
    customer_name_fallback: "",
    title: "",
    recipe_id: "",
    brew_id: "",
    quantity_l: "20",
    unit_label: "L",
    due_date: defaultDueDate(),
    lead_time_weeks: "6",
    status: "offen" as OrderStatus,
    price_eur: "0",
    notes: "",
  });

  if (isReadOnly) {
    return (
      <Card className="p-8 text-center space-y-2 max-w-lg mx-auto my-8">
        <Users className="h-9 w-9 text-stone-400 mx-auto" />
        <h1 className="text-lg font-bold text-stone-900 dark:text-stone-100">
          {tr("CRM nur für Braumeister", "CRM Restricted to Master Brewer")}
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {tr(
            "Kunden- und Bestelldaten sind im Braugesellen-Modus ausgeblendet.",
            "Customer and order data are hidden in Apprentice mode."
          )}
        </p>
      </Card>
    );
  }

  if (appSettings && !crmEnabled) {
    return (
      <Card className="p-10 text-center max-w-lg mx-auto space-y-4">
        <Users className="h-10 w-10 text-amber-600 mx-auto" />
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {tr("CRM & Bestellungen ist deaktiviert", "CRM & Orders is Disabled")}
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {tr(
            "Du kannst das optionale CRM jederzeit aktivieren, um Kontakte (Freunde, Vereine, Gastronomie) und Bestellungen zu verwalten – automatisch verknüpft mit deinem Braukalender.",
            "You can enable the optional CRM anytime to manage contacts (friends, clubs, hospitality) and orders – automatically linked with your Brew Calendar."
          )}
        </p>
        <Button onClick={() => updateSettings.mutate({ crm_enabled: true })}>
          {tr("CRM & Bestellungen jetzt aktivieren", "Enable CRM & Orders Now")}
        </Button>
      </Card>
    );
  }

  const openNewCust = () => {
    setEditCustId(null);
    setCustForm({ name: "", customer_type: "privat", email: "", phone: "", address: "", notes: "" });
    setCustModalOpen(true);
  };

  const openEditCust = (c: Customer) => {
    setEditCustId(c.id);
    setCustForm({
      name: c.name,
      customer_type: c.customer_type,
      email: c.email,
      phone: c.phone,
      address: c.address,
      notes: c.notes,
    });
    setCustModalOpen(true);
  };

  const handleSaveCust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editCustId) {
      await custMut.update.mutateAsync({ id: editCustId, payload: custForm });
    } else {
      await custMut.create.mutateAsync(custForm);
    }
    setCustModalOpen(false);
  };

  const openNewOrder = () => {
    setEditOrderId(null);
    setOrderForm({
      customer_id: customers[0] ? String(customers[0].id) : "",
      customer_name_fallback: "",
      title: "",
      recipe_id: "",
      brew_id: "",
      quantity_l: "20",
      unit_label: "L",
      due_date: defaultDueDate(),
      lead_time_weeks: "6",
      status: "offen",
      price_eur: "0",
      notes: "",
    });
    setOrderModalOpen(true);
  };

  const openEditOrder = (o: Order) => {
    setEditOrderId(o.id);
    setOrderForm({
      customer_id: o.customer_id ? String(o.customer_id) : "",
      customer_name_fallback: o.customer_name_fallback,
      title: o.title,
      recipe_id: o.recipe_id ? String(o.recipe_id) : "",
      brew_id: o.brew_id ? String(o.brew_id) : "",
      quantity_l: String(o.quantity_l),
      unit_label: o.unit_label,
      due_date: o.due_date,
      lead_time_weeks: String(o.lead_time_weeks),
      status: o.status,
      price_eur: String(o.price_eur),
      notes: o.notes,
    });
    setOrderModalOpen(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      customer_id: orderForm.customer_id ? Number(orderForm.customer_id) : null,
      customer_name_fallback: orderForm.customer_name_fallback.trim(),
      title: orderForm.title.trim(),
      recipe_id: orderForm.recipe_id ? Number(orderForm.recipe_id) : null,
      brew_id: orderForm.brew_id ? Number(orderForm.brew_id) : null,
      quantity_l: Number(orderForm.quantity_l) || 20,
      unit_label: orderForm.unit_label || "L",
      due_date: orderForm.due_date,
      lead_time_weeks: Number(orderForm.lead_time_weeks) || 0,
      status: orderForm.status,
      price_eur: Number(orderForm.price_eur) || 0,
      notes: orderForm.notes,
    };
    if (editOrderId) {
      await orderMut.update.mutateAsync({ id: editOrderId, payload });
    } else {
      await orderMut.create.mutateAsync(payload);
    }
    setOrderModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.crm}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Einfache Kontakt- und Bestellverwaltung – alle Liefertermine erscheinen automatisch im Braukalender.",
              "Simple contact and order management – all due dates appear automatically in the Brew Calendar."
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/kalender"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
          >
            <Calendar className="h-3.5 w-3.5 text-amber-600" />{" "}
            {tr("Zum Braukalender", "Open Brew Calendar")}
          </Link>
          <Button onClick={tab === "orders" ? openNewOrder : openNewCust}>
            <Plus className="h-4 w-4" />{" "}
            {tab === "orders"
              ? tr("Neue Bestellung", "New Order")
              : tr("Neuer Kontakt", "New Contact")}
          </Button>
        </div>
      </div>

      <div className="flex gap-1 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
            tab === "orders"
              ? "bg-amber-600 text-white shadow-xs"
              : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5" /> {tr("Bestellungen", "Orders")} ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("customers")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
            tab === "customers"
              ? "bg-amber-600 text-white shadow-xs"
              : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
          }`}
        >
          <Users className="h-3.5 w-3.5" /> {tr("Kontakte", "Contacts")} ({customers.length})
        </button>
      </div>

      {tab === "orders" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                  <th className="px-5 py-3">{tr("Bestellung & Kunde", "Order & Customer")}</th>
                  <th className="px-4 py-3">{tr("Rezept / Sud", "Recipe / Brew")}</th>
                  <th className="px-4 py-3 text-right">{tr("Menge", "Quantity")}</th>
                  <th className="px-4 py-3">{tr("Liefertermin", "Due Date")}</th>
                  <th className="px-4 py-3">{tr("Brau-Start", "Brew Start")}</th>
                  <th className="px-4 py-3">{tr("Status", "Status")}</th>
                  <th className="px-4 py-3 text-right">{tr("Betrag", "Amount")}</th>
                  <th className="px-4 py-3 text-right">{tr("Aktionen", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-xs text-stone-400">
                      {tr("Noch keine Bestellungen erfasst.", "No orders recorded yet.")}
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/40">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-stone-900 dark:text-stone-100">{o.title}</div>
                        <div className="text-xs text-stone-400">{o.customer_name}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600 dark:text-stone-300">
                        {o.brew_name ? (
                          <Link
                            to={`/sude/${o.brew_id}`}
                            className="text-amber-700 dark:text-amber-400 hover:underline font-medium"
                          >
                            {tr(`Sud #${o.brew_number}`, `Batch #${o.brew_number}`)} {o.brew_name}
                          </Link>
                        ) : (
                          o.recipe_name || "–"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">
                        {formatNum(o.quantity_l, 0)} {o.unit_label}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium">{formatDate(o.due_date)}</td>
                      <td className="px-4 py-3 tabular-nums text-xs text-rose-700 dark:text-rose-400">
                        {formatDate(o.brew_reminder_date)}
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          className="w-36 text-xs py-1"
                          value={o.status}
                          onChange={(e) =>
                            orderMut.update.mutate({
                              id: o.id,
                              payload: { status: e.target.value as OrderStatus },
                            })
                          }
                        >
                          {Object.entries(dict.orderStatus).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {o.price_eur > 0 ? `${formatNum(o.price_eur, 2)} €` : "–"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="ghost" onClick={() => openEditOrder(o)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => orderMut.remove.mutate(o.id)}>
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
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {customers.length === 0 ? (
            <Card className="col-span-full p-8 text-center text-xs text-stone-400">
              {tr("Noch keine Kontakte angelegt.", "No contacts created yet.")}
            </Card>
          ) : (
            customers.map((c) => (
              <Card key={c.id} className="p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-stone-900 dark:text-stone-100">
                        {c.name}
                      </div>
                      <span className="inline-block mt-0.5 rounded bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] text-stone-600 dark:text-stone-300">
                        {dict.customerType[c.customer_type]}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEditCust(c)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => custMut.remove.mutate(c.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-stone-500 dark:text-stone-400">
                    {c.email && (
                      <div>
                        {tr("E-Mail:", "Email:")} {c.email}
                      </div>
                    )}
                    {c.phone && (
                      <div>
                        {tr("Telefon:", "Phone:")} {c.phone}
                      </div>
                    )}
                    {c.address && (
                      <div>
                        {tr("Adresse:", "Address:")} {c.address}
                      </div>
                    )}
                    {c.notes && <div className="pt-1 text-stone-600 dark:text-stone-300">{c.notes}</div>}
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Modal: Contact */}
      <Modal
        open={custModalOpen}
        title={editCustId ? tr("Kontakt bearbeiten", "Edit Contact") : tr("Neuer Kontakt", "New Contact")}
        onClose={() => setCustModalOpen(false)}
      >
        <form onSubmit={handleSaveCust} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Name *", "Name *")}>
              <Input
                required
                value={custForm.name}
                onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
              />
            </Field>
            <Field label={tr("Typ", "Type")}>
              <Select
                value={custForm.customer_type}
                onChange={(e) =>
                  setCustForm({ ...custForm, customer_type: e.target.value as CustomerType })
                }
              >
                {Object.entries(dict.customerType).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("E-Mail", "Email")}>
              <Input
                type="email"
                value={custForm.email}
                onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
              />
            </Field>
            <Field label={tr("Telefon", "Phone")}>
              <Input
                value={custForm.phone}
                onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
              />
            </Field>
          </div>
          <Field label={tr("Adresse", "Address")}>
            <Input
              value={custForm.address}
              onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
            />
          </Field>
          <Field label={tr("Notizen", "Notes")}>
            <Input
              value={custForm.notes}
              onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCustModalOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{dict.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Order */}
      <Modal
        open={orderModalOpen}
        title={
          editOrderId
            ? tr("Bestellung bearbeiten", "Edit Order")
            : tr("Neue Bestellung (mit Braukalender-Erinnerung)", "New Order (with Calendar Reminder)")
        }
        onClose={() => setOrderModalOpen(false)}
      >
        <form onSubmit={handleSaveOrder} className="space-y-3.5">
          <Field label={tr("Bezeichnung *", "Title *")}>
            <Input
              required
              placeholder={tr(
                "z. B. 2 Fässer Helles für Vereinsfest",
                "e.g. 2 Kegs Helles for Club Party"
              )}
              value={orderForm.title}
              onChange={(e) => setOrderForm({ ...orderForm, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Kontakt", "Contact")}>
              <Select
                value={orderForm.customer_id}
                onChange={(e) => setOrderForm({ ...orderForm, customer_id: e.target.value })}
              >
                <option value="">{tr("Freitext-Name verwenden", "Use custom name")}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Name (falls kein Kontakt)", "Name (if no contact)")}>
              <Input
                placeholder={tr("z. B. Nachbar Thomas", "e.g. Neighbor Thomas")}
                value={orderForm.customer_name_fallback}
                onChange={(e) =>
                  setOrderForm({ ...orderForm, customer_name_fallback: e.target.value })
                }
              />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={tr("Menge", "Quantity")}>
              <Input
                type="number"
                step="0.5"
                value={orderForm.quantity_l}
                onChange={(e) => setOrderForm({ ...orderForm, quantity_l: e.target.value })}
              />
            </Field>
            <Field label={tr("Einheit", "Unit")}>
              <Input
                value={orderForm.unit_label}
                onChange={(e) => setOrderForm({ ...orderForm, unit_label: e.target.value })}
              />
            </Field>
            <Field label={tr("Betrag (€)", "Amount (€)")}>
              <Input
                type="number"
                step="0.5"
                value={orderForm.price_eur}
                onChange={(e) => setOrderForm({ ...orderForm, price_eur: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Liefer-/Abholdatum *", "Delivery / Pickup Date *")}>
              <Input
                type="date"
                required
                value={orderForm.due_date}
                onChange={(e) => setOrderForm({ ...orderForm, due_date: e.target.value })}
              />
            </Field>
            <Field
              label={tr("Vorlaufzeit (Wochen)", "Lead Time (Weeks)")}
              hint={tr("Erscheint im Braukalender", "Appears in Brew Calendar")}
            >
              <Input
                type="number"
                min={0}
                max={52}
                value={orderForm.lead_time_weeks}
                onChange={(e) => setOrderForm({ ...orderForm, lead_time_weeks: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Rezept", "Recipe")}>
              <Select
                value={orderForm.recipe_id}
                onChange={(e) => setOrderForm({ ...orderForm, recipe_id: e.target.value })}
              >
                <option value="">{tr("Optional wählen", "Select optional")}</option>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Sud", "Brew")}>
              <Select
                value={orderForm.brew_id}
                onChange={(e) => setOrderForm({ ...orderForm, brew_id: e.target.value })}
              >
                <option value="">{tr("Optional wählen", "Select optional")}</option>
                {brews.map((b) => (
                  <option key={b.id} value={b.id}>
                    #{b.brew_number} {b.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={tr("Notizen", "Notes")}>
            <Input
              value={orderForm.notes}
              onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOrderModalOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{dict.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

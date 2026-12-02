import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MessageSquareHeart,
  Pencil,
  Plus,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { useBrews, useCalendar, useCalendarMutations, useRecipes } from "../api/hooks";
import type { CalendarEvent, CalendarEventType, CalendarTimelineItem } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatDate, formatNum } from "../utils/brewing";
import { Button, Card, CardHeader, Field, Input, Modal, Select } from "../components/ui/primitives";

const KIND_BADGE: Record<CalendarTimelineItem["kind"], string> = {
  event:
    "bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
  brew_reminder:
    "bg-rose-100 text-rose-900 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800",
  brew_day:
    "bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800",
  brew_bottling:
    "bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800",
  brew_ready:
    "bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
  order_due:
    "bg-violet-100 text-violet-900 border-violet-200 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-800",
  order_reminder:
    "bg-orange-100 text-orange-900 border-orange-200 dark:bg-orange-950/70 dark:text-orange-300 dark:border-orange-800",
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CalendarPage() {
  const { lang, dict, tr } = useI18n();
  const { isReadOnly } = useAuth();
  const { data, isLoading } = useCalendar();
  const { data: recipes = [] } = useRecipes();
  const { data: brews = [] } = useBrews();
  const calMut = useCalendarMutations();

  const kindLabel: Record<CalendarTimelineItem["kind"], string> = {
    event: tr("Termin / Fest", "Event / Celebration"),
    brew_reminder: tr("Brau-Erinnerung", "Brew Reminder"),
    brew_day: tr("Brautag", "Brew Day"),
    brew_bottling: tr("Abfüllung", "Bottling"),
    brew_ready: tr("Trinkreif", "Ready to Drink"),
    order_due: tr("Bestellung", "Order Due"),
    order_reminder: tr("Bestell-Braustart", "Order Brew Start"),
  };

  const weekdays =
    lang === "en"
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [feedbackEvent, setFeedbackEvent] = useState<CalendarEvent | null>(null);

  const [form, setForm] = useState({
    title: "",
    event_type: "fest" as CalendarEventType,
    event_date: toIsoDate(new Date(Date.now() + 90 * 86400 * 1000)),
    lead_time_weeks: "12",
    planned_volume_l: "20",
    is_recurring_yearly: false,
    recipe_id: "",
    brew_id: "",
    notes: "",
  });

  const [fbForm, setFbForm] = useState({
    consumed_volume_l: "",
    guests_count: "",
    feedback_rating: "",
    feedback_notes: "",
  });

  const timelineByDate = useMemo(() => {
    const map = new Map<string, CalendarTimelineItem[]>();
    for (const item of data?.timeline ?? []) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [data?.timeline]);

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date | null; iso: string }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ date: null, iso: `empty-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ date: dt, iso: toIsoDate(dt) });
    }
    return cells;
  }, [cursor]);

  const openNewEvent = () => {
    setEditingId(null);
    setForm({
      title: "",
      event_type: "fest",
      event_date: toIsoDate(new Date(Date.now() + 90 * 86400 * 1000)),
      lead_time_weeks: "12",
      planned_volume_l: "20",
      is_recurring_yearly: false,
      recipe_id: "",
      brew_id: "",
      notes: "",
    });
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      event_type: ev.event_type,
      event_date: ev.event_date,
      lead_time_weeks: String(ev.lead_time_weeks),
      planned_volume_l: String(ev.planned_volume_l),
      is_recurring_yearly: ev.is_recurring_yearly,
      recipe_id: ev.recipe_id ? String(ev.recipe_id) : "",
      brew_id: ev.brew_id ? String(ev.brew_id) : "",
      notes: ev.notes,
    });
    setEventModalOpen(true);
  };

  const openFeedback = (ev: CalendarEvent) => {
    setFeedbackEvent(ev);
    setFbForm({
      consumed_volume_l: ev.consumed_volume_l !== null ? String(ev.consumed_volume_l) : "",
      guests_count: ev.guests_count !== null ? String(ev.guests_count) : "",
      feedback_rating: ev.feedback_rating !== null ? String(ev.feedback_rating) : "",
      feedback_notes: ev.feedback_notes,
    });
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: form.title.trim(),
      event_type: form.event_type,
      event_date: form.event_date,
      lead_time_weeks: Number(form.lead_time_weeks) || 0,
      planned_volume_l: Number(form.planned_volume_l) || 20,
      is_recurring_yearly: form.is_recurring_yearly,
      recipe_id: form.recipe_id ? Number(form.recipe_id) : null,
      brew_id: form.brew_id ? Number(form.brew_id) : null,
      notes: form.notes,
    };
    if (editingId) {
      await calMut.update.mutateAsync({ id: editingId, payload });
    } else {
      await calMut.create.mutateAsync(payload);
    }
    setEventModalOpen(false);
  };

  const handleSaveFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackEvent) return;
    await calMut.update.mutateAsync({
      id: feedbackEvent.id,
      payload: {
        consumed_volume_l: fbForm.consumed_volume_l ? Number(fbForm.consumed_volume_l) : null,
        guests_count: fbForm.guests_count ? Number(fbForm.guests_count) : null,
        feedback_rating: fbForm.feedback_rating ? Number(fbForm.feedback_rating) : null,
        feedback_notes: fbForm.feedback_notes,
      },
    });
    setFeedbackEvent(null);
  };

  const monthTitle = cursor.toLocaleDateString(lang === "en" ? "en-US" : "de-DE", {
    month: "long",
    year: "numeric",
  });
  const todayIso = toIsoDate(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.calendar}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Feste & Verkostungen mit rechtzeitigen Brau-Erinnerungen, fertige Sude, Bestellungen sowie Verbrauch & Feedback.",
              "Events & tastings with timely brew reminders, ready batches, orders, plus consumption & feedback."
            )}
          </p>
        </div>
        {!isReadOnly && (
          <Button onClick={openNewEvent}>
            <Plus className="h-4 w-4" /> {tr("Termin / Fest eintragen", "Add Event / Celebration")}
          </Button>
        )}
      </div>

      {/* Active Brew Reminders */}
      {data && data.active_reminders.length > 0 && (
        <Card className="border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30">
          <div className="p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
              <Bell className="h-4 w-4" />
              {tr("Anstehende Brau-Erinnerungen", "Upcoming Brew Reminders")} (
              {data.active_reminders.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {data.active_reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-white dark:bg-stone-900 px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {rem.title}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {tr("Brau-Start:", "Brew Start:")} <strong>{formatDate(rem.date)}</strong> ·{" "}
                      {rem.subtitle}
                    </div>
                  </div>
                  {rem.link_path && (
                    <Link
                      to={rem.link_path}
                      className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                    >
                      {tr("Ansehen", "View")}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Monthly Calendar */}
      <Card>
        <CardHeader
          title={monthTitle}
          subtitle={tr(
            "Sude (Brautag & Trinkreife), Feste, Brau-Erinnerungen und Bestellungen im Überblick",
            "Brews (brew day & ready date), events, brew reminders, and orders at a glance"
          )}
          action={
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const now = new Date();
                  setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
              >
                {tr("Heute", "Today")}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          }
        />

        {/* Legend */}
        <div className="flex flex-wrap gap-2 border-b border-stone-100 dark:border-stone-800 px-5 py-2.5 text-[11px]">
          {(Object.keys(KIND_BADGE) as CalendarTimelineItem["kind"][]).map((k) => (
            <span key={k} className={`rounded-full border px-2.5 py-0.5 font-medium ${KIND_BADGE[k]}`}>
              {kindLabel[k]}
            </span>
          ))}
        </div>

        <div className="p-4">
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
            {weekdays.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              if (!cell.date) {
                return <div key={cell.iso} className="min-h-24 rounded-lg bg-stone-50/40 dark:bg-stone-950/30" />;
              }
              const items = timelineByDate.get(cell.iso) ?? [];
              const isToday = cell.iso === todayIso;
              return (
                <div
                  key={cell.iso}
                  className={`min-h-24 rounded-lg border p-1.5 flex flex-col gap-1 ${
                    isToday
                      ? "border-amber-500 bg-amber-50/40 dark:bg-amber-950/20"
                      : "border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-950/60"
                  }`}
                >
                  <div
                    className={`text-[11px] font-bold tabular-nums ${
                      isToday ? "text-amber-700 dark:text-amber-400" : "text-stone-500 dark:text-stone-400"
                    }`}
                  >
                    {cell.date.getDate()}
                  </div>
                  <div className="space-y-1">
                    {items.map((it) => {
                      const badge = KIND_BADGE[it.kind];
                      const chip = (
                        <div
                          className={`truncate rounded border px-1.5 py-0.5 text-[10px] font-medium ${badge}`}
                          title={`${it.title}${it.subtitle ? ` – ${it.subtitle}` : ""}`}
                        >
                          {it.title}
                        </div>
                      );
                      return it.link_path ? (
                        <Link key={it.id} to={it.link_path} className="block hover:opacity-85">
                          {chip}
                        </Link>
                      ) : (
                        <div key={it.id}>{chip}</div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Events, Lead-Time Reminders, Consumption & Feedback */}
      <Card>
        <CardHeader
          title={tr("Geplante & vergangene Veranstaltungen", "Planned & Past Events")}
          subtitle={tr(
            "Vorlaufzeit erinnert rechtzeitig ans Brauen – nach dem Fest lassen sich Verbrauch & Gäste-Feedback erfassen",
            "Lead time reminds you when to start brewing – after the event you can log consumption & guest feedback"
          )}
        />
        {isLoading ? (
          <div className="p-8 text-center text-sm text-stone-500">
            {tr("Lade Kalender…", "Loading calendar…")}
          </div>
        ) : (data?.events.length ?? 0) === 0 ? (
          <div className="p-8 text-center text-sm text-stone-400">
            {tr(
              "Noch keine Feste oder Verkostungen eingetragen.",
              "No events or tastings scheduled yet."
            )}
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {data!.events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-stone-50/50 dark:hover:bg-stone-800/30"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/70 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                      <CalendarIcon className="h-3 w-3" /> {formatDate(ev.event_date)}
                    </span>
                    <span className="rounded bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:text-stone-300">
                      {dict.eventType[ev.event_type]}
                    </span>
                    {ev.lead_time_weeks > 0 && (
                      <span className="rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2 py-0.5 text-[11px] font-medium text-rose-800 dark:text-rose-300">
                        {tr(
                          `Brau-Start: ${formatDate(ev.brew_reminder_date)} (${ev.lead_time_weeks} Wo. Vorlauf)`,
                          `Brew Start: ${formatDate(ev.brew_reminder_date)} (${ev.lead_time_weeks} wk lead)`
                        )}
                      </span>
                    )}
                    {ev.is_recurring_yearly && (
                      <span className="text-[11px] text-stone-400">
                        {tr("Jährlich", "Yearly")}
                      </span>
                    )}
                  </div>
                  <div className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {ev.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
                    <span>
                      {tr("Geplant:", "Planned:")} {formatNum(ev.planned_volume_l, 0)} L
                    </span>
                    {ev.recipe_name && (
                      <span>
                        {tr("Rezept:", "Recipe:")} {ev.recipe_name}
                      </span>
                    )}
                    {ev.brew_name && (
                      <Link
                        to={`/sude/${ev.brew_id}`}
                        className="text-amber-700 dark:text-amber-400 font-medium hover:underline"
                      >
                        {tr(`Sud #${ev.brew_number}`, `Batch #${ev.brew_number}`)} {ev.brew_name}
                      </Link>
                    )}
                    {ev.consumed_volume_l !== null && (
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {tr("Verbrauch:", "Consumed:")} {formatNum(ev.consumed_volume_l, 1)} L
                      </span>
                    )}
                    {ev.guests_count !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {ev.guests_count} {tr("Gäste", "Guests")}
                      </span>
                    )}
                    {ev.feedback_rating !== null && (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-500" /> {ev.feedback_rating}/5
                      </span>
                    )}
                  </div>
                  {ev.feedback_notes && (
                    <p className="text-xs italic text-stone-600 dark:text-stone-300 mt-1">
                      „{ev.feedback_notes}“
                    </p>
                  )}
                </div>

                {!isReadOnly && (
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => openFeedback(ev)}>
                      <MessageSquareHeart className="h-3.5 w-3.5 text-amber-600" />{" "}
                      {tr("Verbrauch & Feedback", "Consumption & Feedback")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEditEvent(ev)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (
                          window.confirm(
                            tr(
                              `Termin „${ev.title}“ wirklich löschen?`,
                              `Really delete event "${ev.title}"?`
                            )
                          )
                        ) {
                          calMut.remove.mutate(ev.id);
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modal: Create / Edit Event */}
      <Modal
        open={eventModalOpen}
        title={
          editingId
            ? tr("Termin bearbeiten", "Edit Event")
            : tr("Neuer Termin im Braukalender", "New Calendar Event")
        }
        onClose={() => setEventModalOpen(false)}
      >
        <form onSubmit={handleSaveEvent} className="space-y-3.5">
          <Field label={tr("Bezeichnung *", "Title *")}>
            <Input
              required
              placeholder={tr(
                "z. B. Starkbierverkostung, Sommerfest, Oktoberfest…",
                "e.g. Bock Tasting, Summer Party, Oktoberfest…"
              )}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Art", "Type")}>
              <Select
                value={form.event_type}
                onChange={(e) => setForm({ ...form, event_type: e.target.value as CalendarEventType })}
              >
                {Object.entries(dict.eventType).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Datum der Veranstaltung *", "Event Date *")}>
              <Input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={tr("Vorlaufzeit (Wochen)", "Lead Time (Weeks)")}
              hint={tr("Wann soll ans Brauen erinnert werden?", "When should the brew reminder fire?")}
            >
              <Input
                type="number"
                min={0}
                max={52}
                value={form.lead_time_weeks}
                onChange={(e) => setForm({ ...form, lead_time_weeks: e.target.value })}
              />
            </Field>
            <Field label={tr("Geplante Menge (L)", "Planned Volume (L)")}>
              <Input
                type="number"
                step="1"
                value={form.planned_volume_l}
                onChange={(e) => setForm({ ...form, planned_volume_l: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              [tr("Ale / IPA (5 Wo.)", "Ale / IPA (5 wk)"), "5"],
              [tr("Pils / Helles (8 Wo.)", "Pilsner / Helles (8 wk)"), "8"],
              [tr("Märzen / Festbier (12 Wo.)", "Märzen / Festbier (12 wk)"), "12"],
              [tr("Starkbier / Bock (16 Wo.)", "Strong Beer / Bock (16 wk)"), "16"],
            ].map(([lbl, wks]) => (
              <button
                key={wks}
                type="button"
                onClick={() => setForm({ ...form, lead_time_weeks: wks })}
                className="rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2.5 py-0.5 text-stone-600 dark:text-stone-300 hover:border-amber-400 cursor-pointer"
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Geplantes Rezept", "Planned Recipe")}>
              <Select
                value={form.recipe_id}
                onChange={(e) => setForm({ ...form, recipe_id: e.target.value })}
              >
                <option value="">{tr("Noch kein Rezept", "No recipe yet")}</option>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Verknüpfter Sud", "Linked Brew")}>
              <Select
                value={form.brew_id}
                onChange={(e) => setForm({ ...form, brew_id: e.target.value })}
              >
                <option value="">{tr("Noch kein Sud", "No brew yet")}</option>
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
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={form.is_recurring_yearly}
              onChange={(e) => setForm({ ...form, is_recurring_yearly: e.target.checked })}
            />
            {tr(
              "Jährlich wiederkehrende Veranstaltung (z. B. Starkbierfest)",
              "Recurring annual event (e.g. seasonal tasting)"
            )}
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEventModalOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{dict.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Log Consumption & Feedback */}
      <Modal
        open={Boolean(feedbackEvent)}
        title={`${tr("Verbrauch & Feedback", "Consumption & Feedback")} – ${feedbackEvent?.title ?? ""}`}
        onClose={() => setFeedbackEvent(null)}
      >
        <form onSubmit={handleSaveFeedback} className="space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <Field label={tr("Verbrauch (Liter)", "Consumed (Liters)")}>
              <Input
                type="number"
                step="0.5"
                placeholder={tr("z. B. 18.5", "e.g. 18.5")}
                value={fbForm.consumed_volume_l}
                onChange={(e) => setFbForm({ ...fbForm, consumed_volume_l: e.target.value })}
              />
            </Field>
            <Field label={tr("Gäste (ca.)", "Guests (approx.)")}>
              <Input
                type="number"
                placeholder={tr("z. B. 15", "e.g. 15")}
                value={fbForm.guests_count}
                onChange={(e) => setFbForm({ ...fbForm, guests_count: e.target.value })}
              />
            </Field>
            <Field label={tr("Bewertung (1–5)", "Rating (1–5)")}>
              <Select
                value={fbForm.feedback_rating}
                onChange={(e) => setFbForm({ ...fbForm, feedback_rating: e.target.value })}
              >
                <option value="">–</option>
                <option value="5">★★★★★ (5)</option>
                <option value="4">★★★★☆ (4)</option>
                <option value="3">★★★☆☆ (3)</option>
                <option value="2">★★☆☆☆ (2)</option>
                <option value="1">★☆☆☆☆ (1)</option>
              </Select>
            </Field>
          </div>
          <Field
            label={tr(
              "Gäste-Feedback & Erkenntnisse fürs nächste Mal",
              "Guest Feedback & Takeaways for Next Time"
            )}
          >
            <textarea
              rows={4}
              value={fbForm.feedback_notes}
              onChange={(e) => setFbForm({ ...fbForm, feedback_notes: e.target.value })}
              placeholder={tr(
                "Wie kam das Bier an? War die Menge ausreichend? Was beim nächsten Sud anpassen?",
                "How was the beer received? Was the volume enough? What would you tweak next batch?"
              )}
              className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-3 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-500 focus:outline-none"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFeedbackEvent(null)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{dict.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

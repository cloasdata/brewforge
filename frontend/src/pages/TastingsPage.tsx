import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Printer,
  QrCode,
  Trash2,
  Wine,
} from "lucide-react";
import { useBrews, useTastingMutations, useTastings } from "../api/hooks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import type { TastingSession } from "../api/types";
import { formatDate, formatNum } from "../utils/brewing";
import { Button, Card, CardHeader, Field, Input, Modal, Select } from "../components/ui/primitives";

const OFF_FLAVOR_OPTIONS: Array<{ value: string; de: string; en: string }> = [
  { value: "Diacetyl (Butter)", de: "Diacetyl (Butter)", en: "Diacetyl (Butter)" },
  { value: "DMS (Mais/Gemüse)", de: "DMS (Mais/Gemüse)", en: "DMS (Cooked Corn / Veg)" },
  { value: "Oxidation (Pappe)", de: "Oxidation (Pappe)", en: "Oxidation (Cardboard)" },
  { value: "Acetaldehyd (Grüner Apfel)", de: "Acetaldehyd (Grüner Apfel)", en: "Acetaldehyde (Green Apple)" },
  { value: "Lösungsmittel", de: "Lösungsmittel", en: "Solvent / Fusel" },
  { value: "Sauer / Infektion", de: "Sauer / Infektion", en: "Sour / Infection" },
  { value: "Lichtgeschmack", de: "Lichtgeschmack", en: "Lightstruck / Skunky" },
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function TastingsPage() {
  const { lang, dict, tr } = useI18n();
  const { data: sessions = [], isLoading } = useTastings();
  const { data: brews = [] } = useBrews();
  const { status, isReadOnly } = useAuth();
  const mut = useTastingMutations();

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [entrySession, setEntrySession] = useState<TastingSession | null>(null);
  const [qrSessionId, setQrSessionId] = useState<number | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const qrSession = sessions.find((s) => s.id === qrSessionId) ?? null;
  const publicBaseUrl = (status?.public_base_url || window.location.origin).replace(/\/$/, "");

  const [sessionForm, setSessionForm] = useState({
    title: "",
    tasted_at: todayIso(),
    is_blind: true,
    location: "",
    notes: "",
  });

  const [entryForm, setEntryForm] = useState({
    sample_code: "Probe A",
    brew_id: "",
    beer_name: "",
    beer_style: "",
    taster_name: "",
    appearance_score: 4,
    aroma_score: 4,
    taste_score: 4,
    mouthfeel_score: 4,
    overall_score: 8,
    aroma_notes: "",
    off_flavors: [] as string[],
    notes: "",
  });

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    await mut.createSession.mutateAsync({
      title: sessionForm.title.trim(),
      tasted_at: sessionForm.tasted_at,
      is_blind: sessionForm.is_blind,
      is_revealed: !sessionForm.is_blind,
      location: sessionForm.location,
      notes: sessionForm.notes,
    });
    setSessionModalOpen(false);
    setSessionForm({ title: "", tasted_at: todayIso(), is_blind: true, location: "", notes: "" });
  };

  const openAddEntry = (s: TastingSession) => {
    const nextLetter = String.fromCharCode(65 + (s.entries.length % 26));
    setEntrySession(s);
    setEntryForm({
      sample_code: `${tr("Probe", "Sample")} ${nextLetter}`,
      brew_id: "",
      beer_name: "",
      beer_style: "",
      taster_name: "",
      appearance_score: 4,
      aroma_score: 4,
      taste_score: 4,
      mouthfeel_score: 4,
      overall_score: 8,
      aroma_notes: "",
      off_flavors: [],
      notes: "",
    });
  };

  const toggleOffFlavor = (tag: string) => {
    setEntryForm((prev) => ({
      ...prev,
      off_flavors: prev.off_flavors.includes(tag)
        ? prev.off_flavors.filter((t) => t !== tag)
        : [...prev.off_flavors, tag],
    }));
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entrySession) return;
    await mut.addEntry.mutateAsync({
      sessionId: entrySession.id,
      payload: {
        sample_code: entryForm.sample_code.trim() || tr("Probe A", "Sample A"),
        brew_id: entryForm.brew_id ? Number(entryForm.brew_id) : null,
        beer_name: entryForm.beer_name.trim(),
        beer_style: entryForm.beer_style.trim(),
        taster_name: entryForm.taster_name.trim(),
        appearance_score: Number(entryForm.appearance_score),
        aroma_score: Number(entryForm.aroma_score),
        taste_score: Number(entryForm.taste_score),
        mouthfeel_score: Number(entryForm.mouthfeel_score),
        overall_score: Number(entryForm.overall_score),
        aroma_notes: entryForm.aroma_notes,
        off_flavors: entryForm.off_flavors.join(", "),
        notes: entryForm.notes,
      },
    });
    setEntrySession(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {tr("Verkostungsberichte", "Tasting Reports")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Strukturierte Verkostungen für eigene Sude & Vergleichsbiere – offen oder als Blindverkostung mit späterer Auflösung.",
              "Structured tastings for your own brews & commercial benchmarks – open or blind with a reveal toggle."
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> {tr("Bericht drucken", "Print Report")}
          </Button>
          {!isReadOnly && (
            <Button onClick={() => setSessionModalOpen(true)}>
              <Plus className="h-4 w-4" /> {tr("Neue Verkostung", "New Tasting")}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-stone-500">
          {tr("Lade Verkostungen…", "Loading tastings…")}
        </div>
      ) : sessions.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <Wine className="h-8 w-8 text-stone-300 dark:text-stone-600 mx-auto" />
          <div className="text-sm font-medium text-stone-700 dark:text-stone-300">
            {tr("Noch keine Verkostungsberichte angelegt", "No tasting sessions yet")}
          </div>
          <p className="text-xs text-stone-400">
            {tr(
              "Starte eine offene oder anonyme Blindverkostung und bewerte Optik, Aroma, Geschmack & Mundgefühl.",
              "Start an open or anonymous blind tasting and score appearance, aroma, flavor & mouthfeel."
            )}
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {sessions.map((s) => {
            const hideIdentity = s.is_blind && !s.is_revealed;
            const sortedEntries = [...s.entries].sort((a, b) => b.total_points - a.total_points);
            return (
              <Card key={s.id} className="overflow-hidden">
                <CardHeader
                  title={s.title}
                  subtitle={`${formatDate(s.tasted_at)}${s.location ? ` · ${s.location}` : ""} · ${
                    s.entries.length
                  } ${
                    s.entries.length === 1
                      ? tr("Bewertung", "Rating")
                      : tr("Bewertungen", "Ratings")
                  }${s.avg_overall_score !== null ? ` · Ø ${formatNum(s.avg_overall_score, 1)}/10` : ""}`}
                  action={
                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          s.is_blind
                            ? hideIdentity
                              ? "border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/70 dark:text-violet-300"
                              : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                            : "border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                        }`}
                      >
                        {s.is_blind ? (
                          hideIdentity ? (
                            <>
                              <EyeOff className="h-3 w-3" /> {tr("Blind (verdeckt)", "Blind (hidden)")}
                            </>
                          ) : (
                            <>
                              <Eye className="h-3 w-3" /> {tr("Blind (aufgelöst)", "Blind (revealed)")}
                            </>
                          )
                        ) : (
                          tr("Offene Verkostung", "Open Tasting")
                        )}
                      </span>
                      {!isReadOnly && s.is_blind && (
                        <Button
                          size="sm"
                          variant={hideIdentity ? "primary" : "secondary"}
                          onClick={() =>
                            mut.updateSession.mutate({
                              id: s.id,
                              payload: { is_revealed: !s.is_revealed },
                            })
                          }
                        >
                          {hideIdentity ? (
                            <>
                              <Eye className="h-3.5 w-3.5" /> {tr("Auflösen", "Reveal")}
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5" /> {tr("Wieder verdecken", "Hide Again")}
                            </>
                          )}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCopiedUrl(false);
                          setQrSessionId(s.id);
                        }}
                      >
                        <QrCode className="h-3.5 w-3.5" /> {tr("QR-Code", "QR Code")}
                      </Button>
                      <Link
                        to={`/verkostungen/${s.id}/zettel`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5" /> {tr("Zettel drucken", "Print Ballots")}
                      </Link>
                      {!isReadOnly && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => openAddEntry(s)}>
                            <Plus className="h-3.5 w-3.5" /> {tr("Bewertung", "Rating")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (
                                window.confirm(
                                  tr(
                                    `Verkostung „${s.title}“ wirklich löschen?`,
                                    `Really delete tasting "${s.title}"?`
                                  )
                                )
                              ) {
                                mut.deleteSession.mutate(s.id);
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </>
                      )}
                    </div>
                  }
                />

                {s.notes && (
                  <div className="border-b border-stone-100 dark:border-stone-800 px-5 py-2.5 text-xs text-stone-500 dark:text-stone-400">
                    {s.notes}
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                        <th className="px-5 py-2.5">{tr("Probe / Bier", "Sample / Beer")}</th>
                        <th className="px-3 py-2.5">{tr("Verkoster", "Taster")}</th>
                        <th className="px-3 py-2.5 text-center">{tr("Optik", "Appear.")}</th>
                        <th className="px-3 py-2.5 text-center">{tr("Aroma", "Aroma")}</th>
                        <th className="px-3 py-2.5 text-center">{tr("Geschm.", "Flavor")}</th>
                        <th className="px-3 py-2.5 text-center">{tr("Mundg.", "Mouthf.")}</th>
                        <th className="px-3 py-2.5 text-center">{tr("Gesamt", "Overall")}</th>
                        <th className="px-3 py-2.5 text-right">{tr("Punkte", "Points")}</th>
                        <th className="px-4 py-2.5">{tr("Notizen & Fehlaromen", "Notes & Off-Flavors")}</th>
                        <th className="px-3 py-2.5 w-10 print:hidden" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {sortedEntries.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="px-5 py-6 text-center text-xs text-stone-400">
                            {tr(
                              "Noch keine Bewertungen erfasst. Klicke oben auf „+ Bewertung“.",
                              'No ratings recorded yet. Click "+ Rating" above.'
                            )}
                          </td>
                        </tr>
                      ) : (
                        sortedEntries.map((e, idx) => (
                          <tr key={e.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/40">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2">
                                {idx === 0 && sortedEntries.length > 1 && (
                                  <Award className="h-4 w-4 text-amber-500 shrink-0" />
                                )}
                                <div>
                                  <div className="font-semibold text-stone-900 dark:text-stone-100">
                                    {hideIdentity
                                      ? e.sample_code
                                      : `${e.beer_name || e.sample_code}${
                                          e.brew_number
                                            ? ` (${tr(`Sud #${e.brew_number}`, `Batch #${e.brew_number}`)})`
                                            : ""
                                        }`}
                                  </div>
                                  <div className="text-[11px] text-stone-400">
                                    {hideIdentity
                                      ? tr(
                                          "Identität verdeckt (Blindverkostung)",
                                          "Identity hidden (blind tasting)"
                                        )
                                      : [e.sample_code, e.beer_style].filter(Boolean).join(" · ")}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-xs text-stone-600 dark:text-stone-300">
                              {e.taster_name || "–"}
                            </td>
                            <td className="px-3 py-3 text-center tabular-nums">{e.appearance_score}/5</td>
                            <td className="px-3 py-3 text-center tabular-nums">{e.aroma_score}/5</td>
                            <td className="px-3 py-3 text-center tabular-nums">{e.taste_score}/5</td>
                            <td className="px-3 py-3 text-center tabular-nums">{e.mouthfeel_score}/5</td>
                            <td className="px-3 py-3 text-center font-bold tabular-nums text-amber-700 dark:text-amber-400">
                              {e.overall_score}/10
                            </td>
                            <td className="px-3 py-3 text-right font-extrabold tabular-nums">
                              {e.total_points}/30
                            </td>
                            <td className="px-4 py-3 text-xs space-y-1 max-w-xs">
                              {e.aroma_notes && (
                                <div className="text-stone-700 dark:text-stone-300">
                                  <strong>{tr("Aroma:", "Aroma:")}</strong> {e.aroma_notes}
                                </div>
                              )}
                              {e.off_flavors && (
                                <div className="text-rose-600 dark:text-rose-400 font-medium">
                                  {tr("Fehlaromen:", "Off-flavors:")} {e.off_flavors}
                                </div>
                              )}
                              {e.notes && <div className="text-stone-500 dark:text-stone-400">{e.notes}</div>}
                            </td>
                            <td className="px-3 py-3 text-right print:hidden">
                              {!isReadOnly && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => mut.deleteEntry.mutate({ sessionId: s.id, entryId: e.id })}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* New Tasting Session */}
      <Modal
        open={sessionModalOpen}
        title={tr("Neue Verkostung anlegen", "Create New Tasting Session")}
        onClose={() => setSessionModalOpen(false)}
      >
        <form onSubmit={handleCreateSession} className="space-y-3.5">
          <Field label={tr("Titel *", "Title *")}>
            <Input
              required
              placeholder={tr(
                "z. B. Starkbier-Blindverkostung, IPA-Vergleich…",
                "e.g. Bock Blind Tasting, IPA Comparison…"
              )}
              value={sessionForm.title}
              onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Datum", "Date")}>
              <Input
                type="date"
                required
                value={sessionForm.tasted_at}
                onChange={(e) => setSessionForm({ ...sessionForm, tasted_at: e.target.value })}
              />
            </Field>
            <Field label={tr("Ort", "Location")}>
              <Input
                placeholder={tr("z. B. Braukeller", "e.g. Brew Cellar")}
                value={sessionForm.location}
                onChange={(e) => setSessionForm({ ...sessionForm, location: e.target.value })}
              />
            </Field>
          </div>
          <label className="flex items-start gap-2.5 rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/70 dark:bg-violet-950/30 p-3 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={sessionForm.is_blind}
              onChange={(e) => setSessionForm({ ...sessionForm, is_blind: e.target.checked })}
              className="mt-0.5 accent-violet-600"
            />
            <span>
              <strong className="block text-stone-900 dark:text-stone-100">
                {tr("Als Blindverkostung durchführen", "Run as blind tasting")}
              </strong>
              {tr(
                "Biernamen und Sudnummern bleiben verborgen (nur Proben-Codes wie „Probe A“ sichtbar), bis du die Verkostung per Klick auflöst.",
                'Beer names and batch numbers stay hidden (only sample codes like "Sample A" are shown) until you click Reveal.'
              )}
            </span>
          </label>
          <Field label={tr("Notizen", "Notes")}>
            <Input
              value={sessionForm.notes}
              onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSessionModalOpen(false)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{tr("Verkostung starten", "Start Tasting")}</Button>
          </div>
        </form>
      </Modal>

      {/* Record Tasting Note */}
      <Modal
        open={Boolean(entrySession)}
        title={`${tr("Bewertung hinzufügen", "Add Rating")} – ${entrySession?.title ?? ""}`}
        onClose={() => setEntrySession(null)}
      >
        <form onSubmit={handleAddEntry} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={tr("Proben-Code *", "Sample Code *")}
              hint={tr("Wird bei Blindverkostung angezeigt", "Shown during blind tastings")}
            >
              <Input
                required
                value={entryForm.sample_code}
                onChange={(e) => setEntryForm({ ...entryForm, sample_code: e.target.value })}
              />
            </Field>
            <Field label={tr("Verkoster", "Taster")}>
              <Input
                placeholder={tr("z. B. Max", "e.g. Max")}
                value={entryForm.taster_name}
                onChange={(e) => setEntryForm({ ...entryForm, taster_name: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Eigener Sud (optional)", "Own Brew (optional)")}>
              <Select
                value={entryForm.brew_id}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = brews.find((b) => String(b.id) === id);
                  setEntryForm({
                    ...entryForm,
                    brew_id: id,
                    beer_name: found ? found.name : entryForm.beer_name,
                    beer_style: found ? found.style : entryForm.beer_style,
                  });
                }}
              >
                <option value="">
                  {tr("Externes Vergleichsbier / frei", "External / commercial beer")}
                </option>
                {brews.map((b) => (
                  <option key={b.id} value={b.id}>
                    #{b.brew_number} {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={tr("Biername (für Auflösung / offen)", "Beer Name (for reveal / open)")}>
              <Input
                placeholder={tr("z. B. Kaufbier XY oder Sudname", "e.g. Commercial beer or brew name")}
                value={entryForm.beer_name}
                onChange={(e) => setEntryForm({ ...entryForm, beer_name: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <Field label={tr("Optik (1–5)", "Appear. (1–5)")}>
              <Input
                type="number"
                min={1}
                max={5}
                value={entryForm.appearance_score}
                onChange={(e) => setEntryForm({ ...entryForm, appearance_score: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Aroma (1–5)", "Aroma (1–5)")}>
              <Input
                type="number"
                min={1}
                max={5}
                value={entryForm.aroma_score}
                onChange={(e) => setEntryForm({ ...entryForm, aroma_score: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Geschm. (1–5)", "Flavor (1–5)")}>
              <Input
                type="number"
                min={1}
                max={5}
                value={entryForm.taste_score}
                onChange={(e) => setEntryForm({ ...entryForm, taste_score: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Mundg. (1–5)", "Mouthf. (1–5)")}>
              <Input
                type="number"
                min={1}
                max={5}
                value={entryForm.mouthfeel_score}
                onChange={(e) => setEntryForm({ ...entryForm, mouthfeel_score: Number(e.target.value) })}
              />
            </Field>
            <Field label={tr("Gesamt (1–10)", "Overall (1–10)")}>
              <Input
                type="number"
                min={1}
                max={10}
                value={entryForm.overall_score}
                onChange={(e) => setEntryForm({ ...entryForm, overall_score: Number(e.target.value) })}
              />
            </Field>
          </div>

          <Field label={tr("Aromaeindrücke", "Aroma Notes")}>
            <Input
              placeholder={tr(
                "z. B. Honig, Grapefruit, feine Hopfenblume, röstig…",
                "e.g. honey, grapefruit, floral hops, roasty…"
              )}
              value={entryForm.aroma_notes}
              onChange={(e) => setEntryForm({ ...entryForm, aroma_notes: e.target.value })}
            />
          </Field>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-400">
              {tr("Erkannte Fehlaromen (optional)", "Detected Off-Flavors (optional)")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {OFF_FLAVOR_OPTIONS.map((opt) => {
                const active = entryForm.off_flavors.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleOffFlavor(opt.value)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? "border-rose-500 bg-rose-600 text-white"
                        : "border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                    }`}
                  >
                    {lang === "en" ? opt.en : opt.de}
                  </button>
                );
              })}
            </div>
          </div>

          <Field label={tr("Freie Verkostungsnotiz", "Free Tasting Note")}>
            <Input
              value={entryForm.notes}
              onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEntrySession(null)}>
              {dict.common.cancel}
            </Button>
            <Button type="submit">{tr("Bewertung speichern", "Save Rating")}</Button>
          </div>
        </form>
      </Modal>

      {/* QR Code & Public Guest Link */}
      <Modal
        open={Boolean(qrSession)}
        title={`${tr("Gäste-QR-Code", "Guest QR Code")} – ${qrSession?.title ?? ""}`}
        onClose={() => setQrSessionId(null)}
      >
        {qrSession && (() => {
          const publicUrl = `${publicBaseUrl}/t/${qrSession.public_token}`;
          return (
            <div className="space-y-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {tr(
                  "Gäste können diesen QR-Code mit dem Smartphone scannen und ihre Bewertung ohne Login abgeben.",
                  "Guests can scan this QR code with their smartphone and submit their rating without logging in."
                )}
                {qrSession.is_blind && !qrSession.is_revealed
                  ? tr(
                      " Im Blindmodus sehen Gäste ausschließlich die Proben-Codes (z. B. Probe A) – keine Biernamen.",
                      " In blind mode, guests only see the sample codes (e.g. Sample A) – no beer names."
                    )
                  : ""}
              </p>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 dark:border-stone-700 bg-white p-5">
                <QRCodeSVG value={publicUrl} size={190} level="M" />
                <div className="mt-3 text-[11px] font-mono text-stone-600 break-all text-center">
                  {publicUrl}
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={qrSession.allow_public_submissions}
                  onChange={(e) =>
                    mut.updateSession.mutate({
                      id: qrSession.id,
                      payload: { allow_public_submissions: e.target.checked },
                    })
                  }
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <strong className="block text-stone-900 dark:text-stone-100">
                    {tr(
                      "Öffentliche Gäste-Bewertungen über QR-Code erlauben",
                      "Allow public guest ratings via QR code"
                    )}
                  </strong>
                  {tr(
                    "Deaktiviere diesen Haken, sobald die Verkostungsrunde abgeschlossen ist.",
                    "Uncheck this box once the tasting session has ended."
                  )}
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Link
                  to={`/verkostungen/${qrSession.id}/zettel`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                >
                  <FileText className="h-3.5 w-3.5" />{" "}
                  {tr("Papier-Zettel (mit QR) drucken", "Print Paper Ballots (with QR)")}
                </Link>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(publicUrl);
                      setCopiedUrl(true);
                    }}
                  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedUrl ? dict.common.copied : tr("Link kopieren", "Copy Link")}
                  </Button>
                  <a
                    href={`/t/${qrSession.public_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bf-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bf-primary-fg)] hover:bg-[var(--bf-primary-hover)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> {tr("Vorschau öffnen", "Open Preview")}
                  </a>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

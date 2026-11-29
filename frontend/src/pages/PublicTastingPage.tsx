import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, EyeOff, Languages, MapPin, Send, Star, Wine } from "lucide-react";
import { usePublicTasting, useSubmitPublicTasting } from "../api/hooks";
import { useI18n } from "../context/I18nContext";
import { formatDate } from "../utils/brewing";
import { Button, Field, Input } from "../components/ui/primitives";

const OFF_FLAVOR_OPTIONS: Array<{ value: string; de: string; en: string }> = [
  { value: "Diacetyl (Butter)", de: "Diacetyl (Butter)", en: "Diacetyl (Butter)" },
  { value: "DMS (Mais/Gemüse)", de: "DMS (Mais/Gemüse)", en: "DMS (Cooked Corn / Veg)" },
  { value: "Oxidation (Pappe)", de: "Oxidation (Pappe)", en: "Oxidation (Cardboard)" },
  { value: "Acetaldehyd (Grüner Apfel)", de: "Acetaldehyd (Grüner Apfel)", en: "Acetaldehyde (Green Apple)" },
  { value: "Lösungsmittel", de: "Lösungsmittel", en: "Solvent / Fusel" },
  { value: "Sauer / Infektion", de: "Sauer / Infektion", en: "Sour / Infection" },
  { value: "Lichtgeschmack", de: "Lichtgeschmack", en: "Lightstruck / Skunky" },
];

function ScoreRow({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-200">
        <span>{label}</span>
        <span className="tabular-nums text-[var(--bf-accent)] font-bold">
          {value} / {max}
        </span>
      </div>
      <div className={`grid gap-1.5 ${max === 10 ? "grid-cols-5 sm:grid-cols-10" : "grid-cols-5"}`}>
        {Array.from({ length: max }, (_, idx) => idx + 1).map((n) => {
          const active = value === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className={`h-10 rounded-xl border text-sm font-bold tabular-nums transition-all cursor-pointer ${
                active
                  ? "border-[var(--bf-primary)] bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] shadow-sm scale-[1.03]"
                  : "border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 hover:border-stone-400"
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PublicTastingPage() {
  const { token } = useParams();
  const { lang, toggleLang, tr } = useI18n();
  const { data: session, isLoading, isError } = usePublicTasting(token);
  const submitMut = useSubmitPublicTasting(token);

  const [sampleCode, setSampleCode] = useState("Probe A");
  const [customSample, setCustomSample] = useState(false);
  const [tasterName, setTasterName] = useState("");
  const [appearance, setAppearance] = useState(4);
  const [aroma, setAroma] = useState(4);
  const [taste, setTaste] = useState(4);
  const [mouthfeel, setMouthfeel] = useState(4);
  const [overall, setOverall] = useState(8);
  const [aromaNotes, setAromaNotes] = useState("");
  const [offFlavors, setOffFlavors] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [ratedSamples, setRatedSamples] = useState<string[]>([]);

  useEffect(() => {
    if (session && session.samples.length > 0) {
      setSampleCode((prev) =>
        session.samples.some((s) => s.sample_code === prev) ? prev : session.samples[0].sample_code
      );
      setCustomSample(false);
    } else if (session && session.samples.length === 0) {
      setCustomSample(true);
    }
  }, [session]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex items-center justify-center p-6 text-sm text-stone-500">
        {tr("Lade Verkostungsbogen…", "Loading tasting sheet…")}
      </div>
    );
  }

  if (isError || !session) {
    return (
      <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex items-center justify-center p-6">
        <div className="fixed top-4 right-4">
          <Button size="sm" variant="secondary" onClick={toggleLang}>
            <Languages className="h-3.5 w-3.5" />
            {lang === "de" ? "DE / EN" : "EN / DE"}
          </Button>
        </div>
        <div className="max-w-md rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3 shadow-sm">
          <Wine className="h-10 w-10 text-teal-700 mx-auto" />
          <h1 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {tr("Verkostung nicht verfügbar", "Tasting Not Available")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {tr(
              "Dieser QR-Code ist ungültig oder die Verkostung nimmt derzeit keine Gäste-Bewertungen mehr an.",
              "This QR code is invalid or the tasting session is no longer accepting guest ratings."
            )}
          </p>
        </div>
      </div>
    );
  }

  const toggleOffFlavor = (tag: string) => {
    setOffFlavors((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = sampleCode.trim() || tr("Probe A", "Sample A");
    const res = await submitMut.mutateAsync({
      sample_code: code,
      taster_name: tasterName.trim() || tr("Gast", "Guest"),
      appearance_score: appearance,
      aroma_score: aroma,
      taste_score: taste,
      mouthfeel_score: mouthfeel,
      overall_score: overall,
      aroma_notes: aromaNotes,
      off_flavors: offFlavors.join(", "),
      notes,
    });
    setRatedSamples((prev) => (prev.includes(code) ? prev : [...prev, code]));
    setSubmittedMsg(res.message);
  };

  const resetForNextSample = () => {
    setSubmittedMsg(null);
    setAromaNotes("");
    setOffFlavors([]);
    setNotes("");
    setAppearance(4);
    setAroma(4);
    setTaste(4);
    setMouthfeel(4);
    setOverall(8);
    if (session.samples.length > 0) {
      const nextUnrated = session.samples.find((s) => !ratedSamples.includes(s.sample_code));
      if (nextUnrated) {
        setSampleCode(nextUnrated.sample_code);
        setCustomSample(false);
      }
    }
  };

  const hideIdentity = session.is_blind && !session.is_revealed;
  const totalPoints = appearance + aroma + taste + mouthfeel + overall;

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 py-6 px-4">
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="secondary"
            onClick={toggleLang}
            title={tr("Sprache wechseln (DE / EN)", "Switch language (DE / EN)")}
          >
            <Languages className="h-3.5 w-3.5" />
            {lang === "de" ? "DE / EN" : "EN / DE"}
          </Button>
        </div>

        {/* Header matching the active palette */}
        <header className="overflow-hidden rounded-3xl bg-[var(--bf-banner-bg)] text-[var(--bf-banner-fg)] shadow-md">
          <div className="p-5 sm:p-6 flex items-center gap-4">
            <img
              src="/brewforge-logo.jpg"
              alt="BrewForge"
              className="h-14 w-14 rounded-2xl object-cover ring-2 ring-white/20 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[var(--bf-banner-accent)]">
                {session.brewery_name} · {tr("Gäste-Verkostung", "Guest Tasting")}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                {session.title}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs opacity-80">
                <span>{formatDate(session.tasted_at)}</span>
                {session.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {session.location}
                  </span>
                )}
                {hideIdentity && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold">
                    <EyeOff className="h-3 w-3" /> {tr("Blindverkostung", "Blind Tasting")}
                  </span>
                )}
              </div>
            </div>
          </div>
          {session.notes && (
            <div className="border-t border-white/10 px-5 sm:px-6 py-2.5 text-xs opacity-80">
              {session.notes}
            </div>
          )}
        </header>

        {submittedMsg ? (
          <div className="rounded-3xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-stone-900 p-7 text-center space-y-4 shadow-sm">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {submittedMsg}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {tr(
                  `Deine Punkte (${totalPoints}/30) wurden direkt an das Verkostungsprotokoll übertragen.`,
                  `Your score (${totalPoints}/30) has been sent directly to the tasting log.`
                )}
              </p>
            </div>
            {ratedSamples.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5">
                {ratedSamples.map((code) => (
                  <span
                    key={code}
                    className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300"
                  >
                    ✓ {code}
                  </span>
                ))}
              </div>
            )}
            <div className="pt-2">
              <Button onClick={resetForNextSample} className="w-full sm:w-auto">
                {tr("Weitere Probe bewerten", "Rate Another Sample")}
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5 shadow-sm"
          >
            {/* Select Sample */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  {tr("Welche Probe verkostest du?", "Which sample are you tasting?")}
                </label>
                {session.samples.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomSample((v) => !v)}
                    className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    {customSample
                      ? tr("Aus Probenliste wählen", "Choose from sample list")
                      : tr("Eigenen Code eingeben", "Enter custom code")}
                  </button>
                )}
              </div>

              {session.samples.length > 0 && !customSample ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {session.samples.map((slot) => {
                    const active = sampleCode === slot.sample_code;
                    const done = ratedSamples.includes(slot.sample_code);
                    return (
                      <button
                        key={slot.sample_code}
                        type="button"
                        onClick={() => setSampleCode(slot.sample_code)}
                        className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? "border-[#c86b2d] bg-[#c86b2d]/10 dark:bg-[#c86b2d]/20 ring-1 ring-[#c86b2d]"
                            : "border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/60 hover:border-teal-500"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                            {hideIdentity ? slot.sample_code : slot.label}
                          </span>
                          {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        </div>
                        {!hideIdentity && (
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                            {[slot.sample_code, slot.style].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Input
                  required
                  placeholder={tr("z. B. Probe A, Glas 1…", "e.g. Sample A, Glass 1…")}
                  value={sampleCode}
                  onChange={(e) => setSampleCode(e.target.value)}
                />
              )}
            </div>

            <Field label={tr("Dein Name (oder Kürzel)", "Your Name (or Initials)")}>
              <Input
                placeholder={tr("z. B. Lukas, Anna oder Gast", "e.g. Lukas, Anna, or Guest")}
                value={tasterName}
                onChange={(e) => setTasterName(e.target.value)}
              />
            </Field>

            <div className="space-y-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/30 p-4">
              <ScoreRow
                label={tr("Optik & Schaum", "Appearance & Foam")}
                value={appearance}
                max={5}
                onChange={setAppearance}
              />
              <ScoreRow
                label={tr("Geruch & Aroma", "Aroma & Nose")}
                value={aroma}
                max={5}
                onChange={setAroma}
              />
              <ScoreRow
                label={tr("Geschmack & Balance", "Flavor & Balance")}
                value={taste}
                max={5}
                onChange={setTaste}
              />
              <ScoreRow
                label={tr("Mundgefühl & Rezenz", "Mouthfeel & Carbonation")}
                value={mouthfeel}
                max={5}
                onChange={setMouthfeel}
              />
              <div className="border-t border-stone-200 dark:border-stone-700 pt-3">
                <ScoreRow
                  label={tr(
                    "Gesamteindruck (1 = schwach · 10 = herausragend)",
                    "Overall Impression (1 = weak · 10 = outstanding)"
                  )}
                  value={overall}
                  max={10}
                  onChange={setOverall}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--bf-banner-bg)] px-3.5 py-2 text-xs text-[var(--bf-banner-fg)]">
                <span className="inline-flex items-center gap-1.5 font-medium opacity-90">
                  <Star className="h-3.5 w-3.5 text-[var(--bf-banner-accent)]" />{" "}
                  {tr("Gesamtpunktzahl", "Total Score")}
                </span>
                <span className="text-sm font-black tabular-nums">{totalPoints} / 30</span>
              </div>
            </div>

            <Field label={tr("Aromaeindrücke (optional)", "Aroma Notes (optional)")}>
              <Input
                placeholder={tr(
                  "z. B. Zitrus, Karamell, blumig, malzig, fruchtig…",
                  "e.g. citrus, caramel, floral, malty, fruity…"
                )}
                value={aromaNotes}
                onChange={(e) => setAromaNotes(e.target.value)}
              />
            </Field>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-stone-600 dark:text-stone-400">
                {tr("Auffälligkeiten / Fehlaromen (optional)", "Off-Flavors / Notes (optional)")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {OFF_FLAVOR_OPTIONS.map((opt) => {
                  const active = offFlavors.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleOffFlavor(opt.value)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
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

            <Field label={tr("Kurze Notiz / Kommentar (optional)", "Short Note / Comment (optional)")}>
              <Input
                placeholder={tr(
                  "Was gefällt dir besonders? Was könnte besser sein?",
                  "What do you like best? What could be improved?"
                )}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>

            {submitMut.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {tr(
                  "Bewertung konnte nicht gesendet werden. Bitte versuche es erneut.",
                  "Rating could not be submitted. Please try again."
                )}
              </div>
            )}

            <Button type="submit" disabled={submitMut.isPending} className="w-full py-3 text-sm">
              <Send className="h-4 w-4" />
              {submitMut.isPending
                ? tr("Wird gesendet…", "Submitting…")
                : tr("Bewertung absenden", "Submit Rating")}
            </Button>
          </form>
        )}

        <footer className="text-center text-[11px] text-stone-400">
          {tr(
            "BrewForge Verkostungsbogen · Kein Account erforderlich",
            "BrewForge Tasting Sheet · No account required"
          )}
        </footer>
      </div>
    </div>
  );
}

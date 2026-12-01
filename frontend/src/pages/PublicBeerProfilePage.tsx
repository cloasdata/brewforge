import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Beer,
  Calendar,
  CheckCircle2,
  Droplets,
  Flame,
  Languages,
  Lock,
  MessageSquareHeart,
  Printer,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Thermometer,
} from "lucide-react";
import { ApiError } from "../api/client";
import {
  usePublicBeerProfile,
  useRatePublicBeer,
  useVerifyPublicBeer,
} from "../api/hooks";
import { useI18n } from "../context/I18nContext";
import { ebcToHex, formatDate, formatNum } from "../utils/brewing";
import { Button, Field, Input } from "../components/ui/primitives";

function bitternessLabel(
  ibu: number,
  tr: (deText: string, enText: string) => string
): { label: string; pct: number } {
  const pct = Math.max(8, Math.min(100, Math.round((ibu / 80) * 100)));
  if (ibu < 18) return { label: tr("Sehr mild & weich", "Very mild & smooth"), pct };
  if (ibu < 28) return { label: tr("Mild & ausgewogen", "Mild & balanced"), pct };
  if (ibu < 42) return { label: tr("Feinherb & harmonisch", "Crisp & harmonious"), pct };
  if (ibu < 60) return { label: tr("Kräftig hopfenherb", "Assertively hop-bitter"), pct };
  return { label: tr("Intensiv bitter", "Intensely bitter"), pct };
}

function carbonationLabel(
  co2: number,
  tr: (deText: string, enText: string) => string
): string {
  if (co2 < 4.2) return tr("Sanft & cremig", "Soft & creamy");
  if (co2 < 5.3) return tr("Feinperlig & ausgewogen", "Fine-beaded & balanced");
  if (co2 < 6.2) return tr("Lebendig & frisch", "Lively & crisp");
  return tr("Sehr spritzig", "Very sparkling");
}

export function PublicBeerProfilePage() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const qrKey = searchParams.get("qr") ?? "";
  const { lang, toggleLang, dict, tr } = useI18n();
  const { data: profile, isLoading, isError } = usePublicBeerProfile(token, qrKey);
  const verifyMut = useVerifyPublicBeer(token);
  const rateMut = useRatePublicBeer(token);

  const [ratingOpen, setRatingOpen] = useState(Boolean(qrKey));
  const [verifiedByChallenge, setVerifiedByChallenge] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [tasterName, setTasterName] = useState("");
  const [challengeAnswer, setChallengeAnswer] = useState("");
  const [appearance, setAppearance] = useState(4);
  const [aroma, setAroma] = useState(4);
  const [taste, setTaste] = useState(4);
  const [mouthfeel, setMouthfeel] = useState(4);
  const [overall, setOverall] = useState(8);
  const [aromaNotes, setAromaNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [ratingSuccess, setRatingSuccess] = useState<string | null>(null);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    try {
      await verifyMut.mutateAsync({
        qr_key: qrKey,
        challenge_answer: challengeAnswer.trim(),
      });
      setVerifiedByChallenge(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setVerifyError(err.detail);
      } else {
        setVerifyError(
          tr(
            "Prüfung fehlgeschlagen. Bitte erneut versuchen.",
            "Verification failed. Please try again."
          )
        );
      }
    }
  };

  const handleRateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError(null);
    try {
      const res = await rateMut.mutateAsync({
        taster_name: tasterName.trim() || tr("Gast", "Guest"),
        appearance_score: appearance,
        aroma_score: aroma,
        taste_score: taste,
        mouthfeel_score: mouthfeel,
        overall_score: overall,
        aroma_notes: aromaNotes,
        notes,
        qr_key: qrKey,
        challenge_answer: challengeAnswer.trim(),
      });
      setRatingSuccess(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setRatingError(err.detail);
      } else {
        setRatingError(
          tr(
            "Bewertung konnte nicht gespeichert werden. Bitte erneut versuchen.",
            "Could not save rating. Please try again."
          )
        );
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex items-center justify-center p-6 text-sm text-stone-500">
        {tr("Lade Bier-Steckbrief…", "Loading beer profile…")}
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex items-center justify-center p-6">
        <div className="fixed top-4 right-4">
          <Button size="sm" variant="secondary" onClick={toggleLang}>
            <Languages className="h-3.5 w-3.5" />
            {lang === "de" ? "DE / EN" : "EN / DE"}
          </Button>
        </div>
        <div className="max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3">
          <Beer className="h-10 w-10 text-amber-600 mx-auto" />
          <h1 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {tr("Steckbrief nicht gefunden", "Beer Profile Not Found")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {tr(
              "Dieser QR-Code ist ungültig oder der öffentliche Bier-Steckbrief wurde vom Brauer deaktiviert.",
              "This QR code is invalid or the public beer profile has been disabled by the brewer."
            )}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-4 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {tr("Zurück zur Startseite", "Back to home")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const bitter = bitternessLabel(profile.total_ibu, tr);
  const carbLabel = carbonationLabel(profile.target_co2_g_l, tr);
  const colorGrad = `linear-gradient(135deg, ${ebcToHex(profile.color_ebc_min)} 0%, ${ebcToHex(
    profile.color_ebc
  )} 50%, ${ebcToHex(profile.color_ebc_max)} 100%)`;

  const descriptionText =
    profile.tasting_notes.trim() ||
    tr(
      `Handwerklich gebrautes ${profile.style || "Bier"} mit ${bitter.label.toLowerCase()}er Hopfenbittere und ${carbLabel.toLowerCase()}er Rezenz.`,
      `Craft-brewed ${profile.style || "beer"} with ${bitter.label.toLowerCase()} hop bitterness and ${carbLabel.toLowerCase()} carbonation.`
    );

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 py-6 px-4 print:bg-white print:p-0">
      <div className="mx-auto max-w-[185mm] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors shadow-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {tr("Zurück zur Übersicht", "Back to overview")}
          </Link>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={toggleLang}
              title={tr("Sprache wechseln (DE / EN)", "Switch language (DE / EN)")}
            >
              <Languages className="h-3.5 w-3.5" />
              {lang === "de" ? "DE / EN" : "EN / DE"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> {dict.common.print}
            </Button>
          </div>
        </div>

        <article className="overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-md print:shadow-none print:border-stone-300">
          <div style={{ background: colorGrad }} className="h-5 w-full" />

          <div className="p-6 sm:p-10 space-y-7">
            {/* Brewery Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-5">
              <Link
                to="/"
                className="flex items-center gap-3.5 group print:pointer-events-none"
                title={tr("Zur Brauerei-Übersicht", "Go to brewery landing page")}
              >
                {profile.brewery_logo_url ? (
                  <img
                    src={profile.brewery_logo_url}
                    alt={profile.brewery_name}
                    className="h-14 w-14 rounded-2xl object-contain border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-1"
                  />
                ) : (
                  <img
                    src="/brewforge-logo.jpg"
                    alt="BrewForge"
                    className="h-14 w-14 rounded-2xl object-cover border border-[#c86b2d]/40"
                  />
                )}
                <div>
                  <div className="text-sm font-extrabold uppercase tracking-widest text-amber-800 dark:text-amber-400 group-hover:underline">
                    {profile.brewery_name}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {[profile.brewery_tagline, profile.brewery_location].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </Link>
              <div className="text-right text-xs text-stone-500 dark:text-stone-400 space-y-0.5">
                <div className="font-bold uppercase tracking-wider text-stone-700 dark:text-stone-200">
                  {tr("Bier-Steckbrief", "Beer Profile")}
                </div>
                <div>{tr(`Sud #${profile.brew_number}`, `Batch #${profile.brew_number}`)}</div>
                {profile.brewed_at && (
                  <div>
                    {profile.status === "geplant"
                      ? tr("Geplanter Brautag:", "Planned Brew Day:")
                      : tr("Gebraut:", "Brewed:")}{" "}
                    {formatDate(profile.brewed_at)}
                  </div>
                )}
                {profile.bottled_at ? (
                  <div>
                    {tr("Abgefüllt:", "Bottled:")} {formatDate(profile.bottled_at)}
                  </div>
                ) : (
                  profile.planned_bottling_date && (
                    <div>
                      {tr("Geplante Abfüllung:", "Planned Bottling:")} ~
                      {formatDate(profile.planned_bottling_date)}
                    </div>
                  )
                )}
                {profile.planned_ready_date && (
                  <div className="font-medium text-emerald-700 dark:text-emerald-400">
                    {tr("Trinkreif ab ca.:", "Ready approx.:")} {formatDate(profile.planned_ready_date)}
                  </div>
                )}
                {profile.best_before_date && (
                  <div>
                    {tr("MHD:", "Best before:")} {formatDate(profile.best_before_date)}
                  </div>
                )}
              </div>
            </div>

            {/* Hero */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {profile.label_image_url && (
                <div className="sm:col-span-4 flex justify-center">
                  <img
                    src={profile.label_image_url}
                    alt={profile.name}
                    className="max-h-52 w-full rounded-2xl border border-stone-200 dark:border-stone-700 object-contain bg-stone-50 dark:bg-stone-800 p-2"
                  />
                </div>
              )}
              <div className={profile.label_image_url ? "sm:col-span-8 space-y-3" : "sm:col-span-12 space-y-3"}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-full bg-amber-100 dark:bg-amber-950 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-300">
                    {profile.style || "Craft Beer"}
                  </span>
                  {profile.rating_count > 0 && profile.avg_overall_score !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#c86b2d]/40 bg-[#c86b2d]/10 px-3 py-1 text-xs font-bold text-[#9a4d19] dark:text-[#e69253]">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {formatNum(profile.avg_overall_score, 1)} / 10 ({profile.rating_count}{" "}
                      {profile.rating_count === 1
                        ? tr("Bewertung", "Rating")
                        : tr("Bewertungen", "Ratings")}
                      )
                    </span>
                  )}
                </div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-stone-900 dark:text-stone-100">
                  {profile.name}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-stone-600 dark:text-stone-300">
                  {descriptionText}
                </p>
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              <div className="sm:col-span-2 min-w-0 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/60 p-3.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                  {tr("Alkohol", "Alcohol")}
                </div>
                <div className="mt-1 text-2xl font-black text-stone-900 dark:text-stone-100 tabular-nums whitespace-nowrap">
                  {formatNum(profile.abv_pct, 1)} %
                </div>
                <div className="text-[11px] text-stone-500">{tr("vol.", "ABV")}</div>
              </div>

              <div className="sm:col-span-2 min-w-0 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/60 p-3.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                  {tr("Stammwürze", "Original Gravity")}
                </div>
                <div className="mt-1 text-2xl font-black text-stone-900 dark:text-stone-100 tabular-nums whitespace-nowrap">
                  {formatNum(profile.og_plato, 1)} °P
                </div>
                <div className="text-[11px] text-stone-500">
                  ~{formatNum(profile.kcal_per_100ml, 0)} kcal / 100 ml
                </div>
              </div>

              <div className="col-span-2 sm:col-span-2 min-w-0 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/60 p-3.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                  {tr("Bittere", "Bitterness")}
                </div>
                <div className="mt-1 text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                  {formatNum(profile.total_ibu, 0)} IBU
                </div>
                <div className="text-[11px] text-stone-500">{bitter.label}</div>
              </div>

              <div className="col-span-2 sm:col-span-3 min-w-0 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/60 p-3.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                  {tr("Karbonisierung", "Carbonation")}
                </div>
                <div className="mt-1 text-xl font-black text-amber-800 dark:text-amber-300 tabular-nums whitespace-nowrap">
                  {formatNum(profile.target_co2_g_l, 1)} g/L CO₂
                </div>
                <div className="text-[11px] text-stone-500">{carbLabel}</div>
              </div>

              <div className="col-span-2 sm:col-span-3 min-w-0 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/60 p-3.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                  {tr("Trinktemperatur", "Serving Temp")}
                </div>
                <div className="mt-1 text-xl font-black text-sky-800 dark:text-sky-400 flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <Thermometer className="h-5 w-5 text-sky-600 shrink-0" />
                  {profile.serving_temp_label}
                </div>
                <div className="text-[11px] text-stone-500">{tr("Empfohlen", "Recommended")}</div>
              </div>
            </div>

            {/* Sensory */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 rounded-2xl border border-stone-200 dark:border-stone-800 p-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                  <span>{tr("Bierfarbe im Glas", "Beer Color in Glass")}</span>
                  <span className="tabular-nums text-stone-500">
                    {profile.color_ebc_max - profile.color_ebc_min >= 1
                      ? `${formatNum(profile.color_ebc_min, 0)}–${formatNum(profile.color_ebc_max, 0)} EBC`
                      : `${formatNum(profile.color_ebc, 0)} EBC`}
                  </span>
                </div>
                <div
                  style={{ background: colorGrad }}
                  className="h-6 w-full rounded-full border border-black/10 shadow-inner"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                  <span className="flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-emerald-600" />
                    {tr("Bittere-Eindruck", "Bitterness Impression")}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">{bitter.label}</span>
                </div>
                <div className="h-6 w-full rounded-full bg-stone-100 dark:bg-stone-800 p-1">
                  <div
                    style={{ width: `${bitter.pct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-600"
                  />
                </div>
              </div>
            </div>

            {/* Aromas */}
            {profile.aroma_tags.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  {tr("Aromaprofil & Charakter", "Aroma Profile & Character")}
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile.aroma_tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/60 px-3.5 py-1 text-xs font-semibold text-amber-950 dark:text-amber-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Optional Brewer-Authored Water Description */}
            {profile.water_description?.trim() && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200/80 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/40 px-4 py-3 text-xs text-sky-950 dark:text-sky-100">
                <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-sky-700 dark:text-sky-300 block">
                    {tr("Brauwasser", "Brewing Water")}
                  </span>
                  <span className="leading-relaxed">{profile.water_description.trim()}</span>
                </div>
              </div>
            )}

            {/* Explicitly Opted-In Brewer Highlights ([[Text]] / [[Label: Value]]) */}
            {profile.profile_attributes && profile.profile_attributes.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
                  <Calendar className="h-3.5 w-3.5 text-amber-600" />
                  {tr("Besondere Merkmale", "Special Highlights")}
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile.profile_attributes.map((attr, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/70 px-3 py-1.5 text-xs text-stone-800 dark:text-stone-200"
                    >
                      {attr.label && (
                        <strong className="font-bold text-amber-800 dark:text-amber-300">
                          {attr.label}:
                        </strong>
                      )}
                      <span>{attr.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 dark:border-stone-800 pt-4 text-[11px] text-stone-400">
              <span>
                {profile.brewery_name}
                {profile.brewery_location ? ` · ${profile.brewery_location}` : ""}
              </span>
              <span>
                {tr(
                  "Unfiltriert & handwerklich gebraut · Bereitgestellt über BrewForge",
                  "Unfiltered & craft-brewed · Powered by BrewForge"
                )}
              </span>
            </footer>
          </div>
        </article>

        {/* Guest Rating directly via the Beer Profile (Bottle-in-Hand 2-Step Gate) */}
        {(() => {
          const isClosed = profile.rating_verification_mode === "closed";
          const isNotBottledYet =
            profile.status === "geplant" ||
            profile.status === "brautag" ||
            profile.status === "gaerung";
          const isQrUnlocked = !isClosed && profile.rating_unlocked_by_qr;
          const isOpenMode = profile.rating_verification_mode === "open";
          const isQrOnly = profile.rating_verification_mode === "qr_only";
          const canShowRatingForm = !isClosed && (isOpenMode || isQrUnlocked || verifiedByChallenge);
          const isLockedOut = profile.rating_locked_seconds > 0;
          const challengePrompt =
            lang === "en"
              ? profile.rating_challenge_prompt_en
              : profile.rating_challenge_prompt_de;

          return (
            <section className="overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-sm print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bf-banner-bg)] px-6 py-4 text-[var(--bf-banner-fg)]">
                <div className="flex items-center gap-2.5">
                  {isClosed ? (
                    <Lock className="h-5 w-5 text-[var(--bf-banner-accent)] shrink-0" />
                  ) : (
                    <MessageSquareHeart className="h-5 w-5 text-[var(--bf-banner-accent)] shrink-0" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold">
                        {isClosed
                          ? tr("Bewertung derzeit geschlossen", "Ratings currently closed")
                          : tr("Wie schmeckt dir dieses Bier?", "How do you like this beer?")}
                      </h2>
                      {isClosed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          <Lock className="h-3 w-3" /> {tr("Geschlossen", "Closed")}
                        </span>
                      )}
                      {!isClosed && (isQrUnlocked || verifiedByChallenge) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                          <ShieldCheck className="h-3 w-3" />{" "}
                          {isQrUnlocked
                            ? tr("Per Flaschen-QR verifiziert", "Verified via Bottle QR")
                            : tr("Etikett verifiziert", "Bottle verified")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs opacity-80">
                      {isClosed
                        ? isNotBottledYet
                          ? tr(
                              "Dieser Sud ist noch nicht abgefüllt.",
                              "This batch has not been bottled yet."
                            )
                          : tr(
                              "Bewertungen sind für diesen Sud vorübergehend deaktiviert.",
                              "Ratings are temporarily paused for this batch."
                            )
                        : canShowRatingForm
                          ? tr(
                              "Gib dem Brauer direkt Feedback – ohne Anmeldung.",
                              "Give the brewer direct feedback – no login required."
                            )
                          : isQrOnly
                            ? tr(
                                "Geschützt: Bewertung nur durch Scannen des Flaschen-QR-Codes.",
                                "Protected: Rating unlocked by scanning the bottle QR code."
                              )
                            : tr(
                                "Flaschen-Prüfung aktiv: Erst Code vom Etikett prüfen, dann bewerten.",
                                "Bottle check active: Verify the label code first, then rate."
                              )}
                    </p>
                  </div>
                </div>
                {!isClosed && !ratingOpen && !ratingSuccess && !(isQrOnly && !isQrUnlocked) && (
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyError(null);
                      setRatingError(null);
                      setRatingOpen(true);
                    }}
                    className="rounded-xl bg-[var(--bf-primary)] px-4 py-2 text-xs font-bold text-[var(--bf-primary-fg)] hover:bg-[var(--bf-primary-hover)] border border-white/15 transition-colors cursor-pointer"
                  >
                    {canShowRatingForm
                      ? tr("Jetzt bewerten", "Rate now")
                      : tr("Flasche prüfen & bewerten", "Verify Bottle & Rate")}
                  </button>
                )}
              </div>

              {isClosed ? (
                <div className="p-6 flex items-start gap-3 text-xs text-stone-600 dark:text-stone-300">
                  <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {isNotBottledYet
                      ? tr(
                          `Bewertung derzeit geschlossen – dieser Sud befindet sich noch in der Entstehung bzw. Reifung.${
                            profile.planned_ready_date
                              ? ` Voraussichtlich trinkreif ab ca. ${formatDate(profile.planned_ready_date)}.`
                              : profile.planned_bottling_date
                                ? ` Geplante Abfüllung ca. ${formatDate(profile.planned_bottling_date)}.`
                                : ""
                          } Sobald das Bier abgefüllt ist, wird die Bewertung hier freigeschaltet.`,
                          `Ratings currently closed — this batch is still being brewed or conditioning.${
                            profile.planned_ready_date
                              ? ` Expected ready around ${formatDate(profile.planned_ready_date)}.`
                              : profile.planned_bottling_date
                                ? ` Planned bottling around ${formatDate(profile.planned_bottling_date)}.`
                                : ""
                          } Once bottled, ratings will open here.`
                        )
                      : tr(
                          "Bewertung derzeit geschlossen – die Brauerei hat Bewertungen für diesen Sud vorübergehend pausiert. Der Steckbrief bleibt weiterhin einsehbar.",
                          "Ratings currently closed — the brewery has temporarily paused ratings for this batch. The beer profile remains viewable."
                        )}
                  </p>
                </div>
              ) : isQrOnly && !isQrUnlocked ? (
                <div className="p-6 flex items-start gap-3 text-xs text-stone-600 dark:text-stone-300">
                  <QrCode className="h-5 w-5 text-stone-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {tr(
                      "Für diesen Sud sind Bewertungen ausschließlich durch Scannen des QR-Codes direkt auf der Flasche freigeschaltet.",
                      "For this batch, ratings are exclusively unlocked by scanning the QR code printed directly on the bottle."
                    )}
                  </p>
                </div>
              ) : ratingSuccess ? (
                <div className="p-6 text-center space-y-2">
                  <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                  <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {ratingSuccess}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {tr(
                      `Deine Bewertung wurde im Verkostungsprotokoll von ${profile.brewery_name} gespeichert.`,
                      `Your rating has been saved to ${profile.brewery_name}'s tasting log.`
                    )}
                  </p>
                </div>
              ) : ratingOpen && !canShowRatingForm ? (
                /* Step 1: Bottle-in-hand secret verification gate */
                <form onSubmit={handleVerifySubmit} className="p-6 space-y-4">
                  <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950 dark:text-amber-200">
                        <Lock className="h-3.5 w-3.5" />
                        {tr(
                          "Schritt 1 von 2 · Flaschen-Prüfung",
                          "Step 1 of 2 · Bottle Verification"
                        )}
                      </span>
                      <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                        {isLockedOut
                          ? tr(
                              `Gesperrt (~${Math.max(1, Math.ceil(profile.rating_locked_seconds / 60))} Min.)`,
                              `Locked (~${Math.max(1, Math.ceil(profile.rating_locked_seconds / 60))} min)`
                            )
                          : tr(
                              `${profile.rating_attempts_remaining} Versuch(e) übrig`,
                              `${profile.rating_attempts_remaining} attempt(s) left`
                            )}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                      {challengePrompt}
                    </p>
                    <Input
                      required
                      autoFocus
                      disabled={isLockedOut || verifyMut.isPending}
                      placeholder={
                        profile.rating_challenge_type === "best_before" ||
                        profile.rating_challenge_type === "bottled_date"
                          ? tr("z. B. 15.08.2027 oder 08/2027", "e.g. 15.08.2027 or 08/2027")
                          : tr("Code vom Flaschenetikett eingeben…", "Enter code from bottle label…")
                      }
                      value={challengeAnswer}
                      onChange={(e) => setChallengeAnswer(e.target.value)}
                    />
                  </div>

                  {verifyError && (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
                      {verifyError}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setVerifyError(null);
                        setRatingOpen(false);
                      }}
                    >
                      {dict.common.cancel}
                    </Button>
                    <Button type="submit" disabled={verifyMut.isPending || isLockedOut}>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {verifyMut.isPending
                        ? tr("Prüfe…", "Verifying…")
                        : tr("Prüfen & freischalten", "Verify & Unlock")}
                    </Button>
                  </div>
                </form>
              ) : ratingOpen ? (
                /* Step 2: Unlocked Rating Form */
                <form onSubmit={handleRateSubmit} className="p-6 space-y-4">
                  <Field label={tr("Dein Name (optional)", "Your Name (optional)")}>
                    <Input
                      placeholder={tr("z. B. Thomas oder Gast", "e.g. Thomas or Guest")}
                      value={tasterName}
                      onChange={(e) => setTasterName(e.target.value)}
                    />
                  </Field>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      { label: tr("Optik & Schaum", "Appearance & Foam"), val: appearance, set: setAppearance },
                      { label: tr("Geruch & Aroma", "Aroma & Nose"), val: aroma, set: setAroma },
                      { label: tr("Geschmack", "Flavor"), val: taste, set: setTaste },
                      { label: tr("Mundgefühl", "Mouthfeel"), val: mouthfeel, set: setMouthfeel },
                    ].map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                          <span>{item.label}</span>
                          <span className="tabular-nums text-[var(--bf-accent)]">{item.val}/5</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => item.set(n)}
                              className={`h-9 rounded-lg border text-xs font-bold tabular-nums cursor-pointer ${
                                item.val === n
                                  ? "border-[var(--bf-primary)] bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                                  : "border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200"
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                      <span>{tr("Gesamteindruck (1–10)", "Overall Impression (1–10)")}</span>
                      <span className="tabular-nums font-bold text-[var(--bf-accent)]">
                        {overall} / 10
                      </span>
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setOverall(n)}
                          className={`h-9 rounded-lg border text-xs font-bold tabular-nums cursor-pointer ${
                            overall === n
                              ? "border-[var(--bf-primary)] bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                              : "border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200"
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label={tr("Aromaeindrücke (optional)", "Aroma Notes (optional)")}>
                      <Input
                        placeholder={tr("z. B. fruchtig, hopfig, malzig…", "e.g. fruity, hoppy, malty…")}
                        value={aromaNotes}
                        onChange={(e) => setAromaNotes(e.target.value)}
                      />
                    </Field>
                    <Field label={tr("Kurzer Kommentar (optional)", "Short Comment (optional)")}>
                      <Input
                        placeholder={tr("Dein Eindruck zum Bier…", "Your impression of the beer…")}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </Field>
                  </div>

                  {ratingError && (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
                      {ratingError}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" variant="secondary" onClick={() => setRatingOpen(false)}>
                      {dict.common.cancel}
                    </Button>
                    <Button type="submit" disabled={rateMut.isPending || isLockedOut}>
                      <Send className="h-3.5 w-3.5" />
                      {rateMut.isPending
                        ? dict.common.saving
                        : tr("Bewertung absenden", "Submit Rating")}
                    </Button>
                  </div>
                </form>
              ) : null}
            </section>
          );
        })()}
      </div>
    </div>
  );
}

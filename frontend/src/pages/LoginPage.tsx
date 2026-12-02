import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Beer,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Github,
  Globe,
  History,
  Languages,
  Lock,
  LogIn,
  MapPin,
  Moon,
  Sparkles,
  Sun,
  UserPlus,
} from "lucide-react";
import { ApiError } from "../api/client";
import { usePublicLanding } from "../api/hooks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { useTheme } from "../context/ThemeContext";
import { formatDate, formatNum, statusBadgeStyle } from "../utils/brewing";
import { BeerColorBadge, Button, Card, Field, Input, Modal } from "../components/ui/primitives";

export function LoginPage() {
  const { status, login, setup } = useAuth();
  const { lang, toggleLang, dict, tr } = useI18n();
  const { resolvedTheme, toggleDark } = useTheme();
  const isSetup = status ? !status.initialized : false;
  const { data: landing } = usePublicLanding();

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [showAllArchive, setShowAllArchive] = useState(false);
  const [username, setUsername] = useState(isSetup ? "braumeister" : "");
  const [displayName, setDisplayName] = useState(tr("Braumeister", "Head Brewer"));
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loadDemoData, setLoadDemoData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSetup && password !== passwordConfirm) {
      setError(
        tr(
          "Die beiden Passwörter stimmen nicht überein.",
          "The two passwords do not match."
        )
      );
      return;
    }
    setSubmitting(true);
    try {
      if (isSetup) {
        await setup({
          username: username.trim(),
          password,
          display_name: displayName.trim() || username.trim(),
          load_demo_data: loadDemoData,
        });
      } else {
        await login(username.trim(), password);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError(
          tr(
            "Anmeldung fehlgeschlagen. Bitte überprüfe deine Eingaben.",
            "Sign-in failed. Please check your credentials."
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const showBrewery = landing ? landing.show_brewery : true;
  const showAbout = landing ? landing.show_about : true;
  const showBrews = landing ? landing.show_brews : false;
  const showHistoricalBrews = landing ? landing.show_historical_brews : false;
  const hasLandingContent =
    !isSetup && (showBrewery || showAbout || showBrews || showHistoricalBrews);
  const githubUrl = landing?.github_url || "https://github.com/cloasdata/brewforge";

  const authForm = (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          {error}
        </div>
      )}

      <Field label={tr("Benutzername", "Username")}>
        <Input
          required
          autoFocus
          autoComplete="username"
          placeholder={tr("z. B. braumeister", "e.g. brewmaster")}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </Field>

      {isSetup && (
        <Field label={tr("Anzeigename", "Display Name")}>
          <Input
            placeholder={tr("z. B. Max Braumeister", "e.g. Max Brewmaster")}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </Field>
      )}

      <Field
        label={tr("Passwort", "Password")}
        hint={isSetup ? tr("Mindestens 6 Zeichen", "At least 6 characters") : undefined}
      >
        <Input
          required
          type="password"
          minLength={isSetup ? 6 : 1}
          autoComplete={isSetup ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>

      {isSetup && (
        <>
          <Field label={tr("Passwort bestätigen", "Confirm Password")}>
            <Input
              required
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
            />
          </Field>

          <label className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={loadDemoData}
              onChange={(e) => setLoadDemoData(e.target.checked)}
              className="mt-0.5 accent-amber-600"
            />
            <span>
              <strong className="block text-stone-900 dark:text-stone-100">
                {tr(
                  "Beispiel-Rezepte, Anlagen & Rohstoffe laden",
                  "Load sample recipes, equipment & ingredients"
                )}
              </strong>
              {tr(
                "Ideal zum sofortigen Ausprobieren – kann jederzeit in den Einstellungen gelöscht oder neu geladen werden.",
                "Great for trying everything right away – can be deleted or reloaded anytime in Settings."
              )}
            </span>
          </label>
        </>
      )}

      <Button type="submit" className="w-full" disabled={submitting}>
        {isSetup ? (
          <>
            <UserPlus className="h-4 w-4" />{" "}
            {tr("Konto anlegen & starten", "Create account & get started")}
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" /> {tr("Anmelden", "Sign in")}
          </>
        )}
      </Button>
    </form>
  );

  // First-run initial setup OR all landing sections disabled -> direct form
  if (!hasLandingContent) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex flex-col items-center justify-center p-4">
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={toggleLang}
            title={tr("Sprache wechseln (DE / EN)", "Switch language (DE / EN)")}
          >
            <Languages className="h-4 w-4" />
            <span className="text-xs font-bold uppercase">
              {lang === "de" ? "DE / EN" : "EN / DE"}
            </span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={toggleDark}
            title={tr("Erscheinungsbild wechseln", "Toggle appearance")}
          >
            {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        <div className="w-full max-w-md space-y-5">
          <div className="flex flex-col items-center text-center">
            <img
              src="/brewforge-logo.jpg"
              alt="BrewForge Logo"
              className="h-18 w-18 rounded-2xl object-cover border border-stone-200 dark:border-stone-700 shadow-lg"
            />
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
              BrewForge
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              {isSetup
                ? tr(
                    "Ersteinrichtung – Admin-Konto für deine Brauerei anlegen",
                    "Initial Setup – Create the admin account for your brewery"
                  )
                : tr(
                    "Bitte melde dich an, um auf deine Rezepte & Sude zuzugreifen",
                    "Please sign in to access your recipes & brews"
                  )}
            </p>
          </div>

          <Card className="p-6">{authForm}</Card>

          <div className="text-center">
            <a
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
            >
              <Github className="h-3.5 w-3.5" /> BrewForge on GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  const brewery = landing?.brewery;
  const readyBrews = landing?.ready_brews ?? [];
  const upcomingBrews = landing?.upcoming_brews ?? [];
  const historicalBrews = landing?.historical_brews ?? [];
  const hasCurrentBrews = showBrews && (readyBrews.length > 0 || upcomingBrews.length > 0);
  const isArchiveExpanded = archiveOpen || !hasCurrentBrews;
  const visibleHistoricalBrews = showAllArchive ? historicalBrews : historicalBrews.slice(0, 6);
  const brandLogo = (showBrewery && brewery?.logo_data_url) || "/brewforge-logo.jpg";
  const brandTitle = (showBrewery && brewery?.name) || "BrewForge";

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col">
      {/* Clean top bar with targeted Brewer Login button */}
      <header className="border-b border-stone-200 dark:border-stone-800 bg-white/85 dark:bg-stone-900/85 backdrop-blur-sm sticky top-0 z-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={brandLogo}
              alt={brandTitle}
              className="h-9 w-9 rounded-xl object-cover border border-stone-200 dark:border-stone-700 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight truncate">{brandTitle}</div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {showBrewery && brewery?.tagline
                  ? brewery.tagline
                  : tr("Self-Hosted Brau-Workbench", "Self-Hosted Brewing Workbench")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleLang}
              title={tr("Sprache wechseln (DE / EN)", "Switch language (DE / EN)")}
            >
              <Languages className="h-4 w-4" />
              <span className="text-xs font-bold uppercase">{lang}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleDark}
              title={tr("Erscheinungsbild wechseln", "Toggle appearance")}
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setError(null);
                setLoginModalOpen(true);
              }}
            >
              <LogIn className="h-3.5 w-3.5" />
              {tr("Brauer-Login", "Brewer Login")}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* 1. Brewery Showcase Hero */}
        {showBrewery && (
          <section className="overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs">
            <div className="p-6 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <img
                src={brandLogo}
                alt={brandTitle}
                className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-contain border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-1.5 shrink-0"
              />
              <div className="flex-1 space-y-2.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                  <Beer className="h-3.5 w-3.5 text-[var(--bf-accent)]" />
                  {tr("Handwerkliche Brauerei", "Craft Brewery")}
                  {brewery?.founded_year ? ` · ${tr("Seit", "Est.")} ${brewery.founded_year}` : ""}
                </div>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-stone-900 dark:text-stone-100">
                  {brewery?.name || "BrewForge"}
                </h1>
                {brewery?.tagline && (
                  <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300">
                    {brewery.tagline}
                  </p>
                )}
                {brewery?.notes && (
                  <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 leading-relaxed max-w-2xl">
                    {brewery.notes}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-stone-500 dark:text-stone-400">
                  {brewery?.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {brewery.location}
                    </span>
                  )}
                  {brewery?.website && (
                    <a
                      href={brewery.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-stone-700 dark:text-stone-200 hover:underline"
                    >
                      <Globe className="h-3.5 w-3.5" /> {brewery.website.replace(/^https?:\/\//, "")}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 2. Optional Minimal Brew Showcase (Ready & Upcoming — zero recipe secrets!) */}
        {showBrews && (readyBrews.length > 0 || upcomingBrews.length > 0) && (
          <section className="space-y-6">
            {readyBrews.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[var(--bf-accent)]" />
                    {tr("Aktuell & Abgefüllt", "On Tap & Packaged")}
                  </h2>
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    {tr("Klicken für Bier-Steckbrief & Bewertung", "Click for beer profile & rating")}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {readyBrews.map((b) => (
                    <Link
                      key={b.public_token}
                      to={`/p/${b.public_token}`}
                      className="group rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 shadow-xs hover:border-stone-400 dark:hover:border-stone-600 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400 truncate">
                            {b.style || tr("Craft Beer", "Craft Beer")}
                          </span>
                          <BeerColorBadge
                            ebc={b.color_ebc}
                            ebcMin={b.color_ebc_min}
                            ebcMax={b.color_ebc_max}
                            size="sm"
                          />
                        </div>
                        <div className="font-bold text-stone-900 dark:text-stone-100 group-hover:underline">
                          {b.name}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 border-t border-stone-100 dark:border-stone-800 pt-2.5 tabular-nums">
                        <span>
                          {formatNum(b.abv_pct, 1)} % vol · {formatNum(b.total_ibu, 0)} IBU
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-stone-700 dark:text-stone-200">
                          {tr("Steckbrief", "Profile")} <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {upcomingBrews.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  {tr("Kommende & laufende Sude", "Upcoming & In Progress")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {upcomingBrews.map((b) => (
                    <Link
                      key={b.public_token}
                      to={`/p/${b.public_token}`}
                      className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 shadow-xs hover:border-stone-400 dark:hover:border-stone-600 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeStyle(
                              b.status
                            )}`}
                          >
                            {dict.status[b.status]}
                          </span>
                          <BeerColorBadge
                            ebc={b.color_ebc}
                            ebcMin={b.color_ebc_min}
                            ebcMax={b.color_ebc_max}
                            size="sm"
                          />
                        </div>
                        <div className="font-bold text-stone-900 dark:text-stone-100">{b.name}</div>
                        {b.style && (
                          <div className="text-xs text-stone-500 dark:text-stone-400">{b.style}</div>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 border-t border-stone-100 dark:border-stone-800 pt-2.5 tabular-nums">
                        <span>
                          ~{formatNum(b.abv_pct, 1)} % vol · {formatNum(b.total_ibu, 0)} IBU
                        </span>
                        {b.brewed_at && <span>{formatDate(b.brewed_at)}</span>}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 2b. Optional Historical Brews Archive (Consumed — zero recipe secrets!) */}
        {showHistoricalBrews && historicalBrews.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {tr("Historische Sude", "Historical Brews")}
                </h2>
                <span className="rounded-full bg-stone-200/80 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300 tabular-nums">
                  {historicalBrews.length}
                </span>
              </div>
              {hasCurrentBrews && (
                <button
                  type="button"
                  onClick={() => setArchiveOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  {isArchiveExpanded ? (
                    <>
                      {tr("Archiv ausblenden", "Hide archive")}
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      {tr("Historische Sude anzeigen", "Show historical brews")}
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>

            {isArchiveExpanded && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {visibleHistoricalBrews.map((b) => (
                    <Link
                      key={b.public_token}
                      to={`/p/${b.public_token}`}
                      className="group rounded-2xl border border-stone-200/80 dark:border-stone-800 bg-white/80 dark:bg-stone-900/75 p-4 shadow-xs hover:border-stone-400 dark:hover:border-stone-600 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-bold text-stone-400 dark:text-stone-500 tabular-nums shrink-0">
                              #{b.brew_number}
                            </span>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${statusBadgeStyle(
                                b.status
                              )}`}
                            >
                              {dict.status[b.status]}
                            </span>
                          </div>
                          <BeerColorBadge
                            ebc={b.color_ebc}
                            ebcMin={b.color_ebc_min}
                            ebcMax={b.color_ebc_max}
                            size="sm"
                          />
                        </div>
                        <div className="font-bold text-stone-800 dark:text-stone-200 group-hover:underline">
                          {b.name}
                        </div>
                        {b.style && (
                          <div className="text-xs text-stone-500 dark:text-stone-400">{b.style}</div>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 border-t border-stone-100 dark:border-stone-800 pt-2.5 tabular-nums">
                        <span>
                          {formatNum(b.abv_pct, 1)} % vol · {formatNum(b.total_ibu, 0)} IBU
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-stone-600 dark:text-stone-300">
                          {b.brewed_at ? formatDate(b.brewed_at) : tr("Steckbrief", "Profile")}
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                {historicalBrews.length > 6 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAllArchive((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                    >
                      {showAllArchive ? (
                        <>
                          {tr("Weniger anzeigen", "Show fewer")}
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          {tr(
                            `Alle ${historicalBrews.length} historischen Sude anzeigen`,
                            `Show all ${historicalBrews.length} historical brews`
                          )}
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* 3. General BrewForge Info + GitHub Repository Link */}
        {showAbout && (
          <Card className="p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  <img
                    src="/brewforge-logo.jpg"
                    alt="BrewForge"
                    className="h-5 w-5 rounded-md object-cover"
                  />
                  {tr("Über diese Instanz · Open Source", "About This Instance · Open Source")}
                </div>
                <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                  {tr(
                    "Betrieben mit BrewForge – der selbst-gehosteten Brau-Workbench",
                    "Powered by BrewForge — the Self-Hosted Brewing Workbench"
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  {tr(
                    "BrewForge ist eine offene, moderne Client/Server-Software für Hobby-, Vereins- und Kleinbrauer – mit Rezeptentwicklung, Brauphysik, Maisch- & Wasserplanung, Braukalender, Blindverkostungen und QR-Bier-Steckbriefen. Der interne Bereich ist geschützt; den kompletten Quellcode findest du auf GitHub.",
                    "BrewForge is an open-source Client/Server workbench for homebrewers, brew clubs, and nanobreweries — featuring recipe design, brewing physics, mash & water chemistry, seasonal calendar, blind tastings, and public QR beer profiles. The brewer workspace is private; grab the full source code on GitHub."
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-4 py-2.5 text-xs font-semibold text-stone-900 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors"
                >
                  <Github className="h-4 w-4" />
                  {tr("Auf GitHub ansehen", "View on GitHub")}
                  <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                </a>
                <Button
                  onClick={() => {
                    setError(null);
                    setLoginModalOpen(true);
                  }}
                >
                  <Lock className="h-3.5 w-3.5" />
                  {tr("Zum Login", "Sign In")}
                </Button>
              </div>
            </div>
          </Card>
        )}
      </main>

      <footer className="border-t border-stone-200 dark:border-stone-800 py-4 px-4 text-center text-[11px] text-stone-400">
        <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2">
          <span>{brandTitle}</span>
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-stone-700 dark:hover:text-stone-200"
          >
            <Github className="h-3 w-3" /> github.com/cloasdata/brewforge
          </a>
        </div>
      </footer>

      {/* Targeted Brewer Login Modal */}
      <Modal
        open={loginModalOpen}
        title={tr("Brauer-Anmeldung", "Brewer Sign In")}
        onClose={() => setLoginModalOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {tr(
              "Melde dich mit deinem Brauer-Konto an, um Rezepte, Sude, Rohstoffe und Einstellungen zu verwalten.",
              "Sign in with your brewer account to manage recipes, batches, ingredients, and settings."
            )}
          </p>
          {authForm}
        </div>
      </Modal>
    </div>
  );
}

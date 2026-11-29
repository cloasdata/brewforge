import { useState } from "react";
import { Languages, Lock, Moon, Sun, UserPlus } from "lucide-react";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { useTheme } from "../context/ThemeContext";
import { Button, Card, Field, Input } from "../components/ui/primitives";

export function LoginPage() {
  const { status, login, setup } = useAuth();
  const { lang, toggleLang, tr } = useI18n();
  const { resolvedTheme, toggleDark } = useTheme();
  const isSetup = status ? !status.initialized : false;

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
          <span className="text-xs font-bold uppercase">{lang === "de" ? "DE / EN" : "EN / DE"}</span>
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
            className="h-18 w-18 rounded-2xl object-cover border-2 border-[#c87035]/70 shadow-lg"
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

        <Card className="p-6">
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
        </Card>
      </div>
    </div>
  );
}

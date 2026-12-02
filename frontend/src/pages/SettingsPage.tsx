import { useEffect, useState } from "react";
import {
  Bot,
  Building2,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Globe,
  Hash,
  KeyRound,
  Languages,
  Lock,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wand2,
} from "lucide-react";
import {
  useAppSettings,
  useBrewery,
  useChangePassword,
  useCreateUser,
  useDeleteUser,
  useHealth,
  useLoadDemoData,
  useOpenBreweryDb,
  useResetDemoData,
  useUpdateAppSettings,
  useUpdateBrewery,
  useUpdateUser,
  useUsers,
} from "../api/hooks";
import type { UserRole } from "../api/types";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useI18n, type Language } from "../context/I18nContext";
import { usePwa } from "../context/PwaContext";
import { COLOR_PALETTES, useTheme, type ThemeMode } from "../context/ThemeContext";
import { fileToResizedDataUrl } from "../utils/image";
import { Button, Card, CardHeader, Field, Input, Select } from "../components/ui/primitives";
import { SetupWizardModal } from "../components/SetupWizardModal";

type SettingsTab = "appearance" | "brewery" | "modules" | "security" | "system";

export function SettingsPage() {
  const { data: health, isError } = useHealth();
  const { data: brewery } = useBrewery();
  const { data: appSettings } = useAppSettings();
  const updateBrewery = useUpdateBrewery();
  const updateAppSettings = useUpdateAppSettings();
  const loadDemo = useLoadDemoData();
  const resetDemo = useResetDemoData();
  const changePw = useChangePassword();

  const { mode, setMode, palette, setPalette } = useTheme();
  const { lang, setLang, tr } = useI18n();
  const { canInstall, isStandalone, install } = usePwa();
  const { status, token, isMaster, isReadOnly } = useAuth();

  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");
  const [checkObdbRemote, setCheckObdbRemote] = useState(false);
  const {
    data: obdb,
    refetch: refetchObdb,
    isFetching: obdbLoading,
  } = useOpenBreweryDb(checkObdbRemote, isMaster);
  const { data: users = [] } = useUsers(isMaster && Boolean(status?.auth_enabled));
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const [newUserForm, setNewUserForm] = useState({
    username: "",
    display_name: "",
    password: "",
    role: "braugeselle" as UserRole,
  });
  const [userFeedback, setUserFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [resetPwUserId, setResetPwUserId] = useState<number | null>(null);
  const [resetPwValue, setResetPwValue] = useState("");

  const [wizardOpen, setWizardOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState<string | null>(null);
  const [mcpCopied, setMcpCopied] = useState(false);
  const [obdbCopied, setObdbCopied] = useState(false);

  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "", confirm: "" });
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [brewStartInput, setBrewStartInput] = useState("1");
  const [brewStartFeedback, setBrewStartFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  useEffect(() => {
    if (appSettings) {
      setBrewStartInput(String(appSettings.brew_number_start ?? 1));
    }
  }, [appSettings]);

  const [form, setForm] = useState({
    name: "",
    tagline: "",
    brewer_name: "",
    location: "",
    street: "",
    postal_code: "",
    state_province: "",
    country: "Germany",
    phone: "",
    brewery_type: "nano",
    website: "",
    founded_year: "",
    openbrewerydb_opt_in: false,
    logo_data_url: "",
    notes: "",
  });

  useEffect(() => {
    if (brewery) {
      setForm({
        name: brewery.name,
        tagline: brewery.tagline,
        brewer_name: brewery.brewer_name,
        location: brewery.location,
        street: brewery.street,
        postal_code: brewery.postal_code,
        state_province: brewery.state_province,
        country: brewery.country || "Germany",
        phone: brewery.phone,
        brewery_type: brewery.brewery_type || "nano",
        website: brewery.website,
        founded_year: brewery.founded_year ? String(brewery.founded_year) : "",
        openbrewerydb_opt_in: brewery.openbrewerydb_opt_in,
        logo_data_url: brewery.logo_data_url,
        notes: brewery.notes,
      });
    }
  }, [brewery]);

  const handleSaveBrewery = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBrewery.mutateAsync({
      name: form.name.trim() || tr("Meine Hausbrauerei", "My Home Brewery"),
      tagline: form.tagline,
      brewer_name: form.brewer_name,
      location: form.location,
      street: form.street,
      postal_code: form.postal_code,
      state_province: form.state_province,
      country: form.country || "Germany",
      phone: form.phone,
      brewery_type: form.brewery_type,
      website: form.website,
      founded_year: form.founded_year ? Number(form.founded_year) : null,
      openbrewerydb_opt_in: form.openbrewerydb_opt_in,
      logo_data_url: form.logo_data_url,
      notes: form.notes,
    });
    setSavedFlash(true);
    refetchObdb();
    setTimeout(() => setSavedFlash(false), 2500);
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToResizedDataUrl(file, 512);
    setForm((prev) => ({ ...prev, logo_data_url: dataUrl }));
    await updateBrewery.mutateAsync({ logo_data_url: dataUrl });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2500);
  };

  const handleRemoveLogo = async () => {
    setForm((prev) => ({ ...prev, logo_data_url: "" }));
    await updateBrewery.mutateAsync({ logo_data_url: "" });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2500);
  };

  const handleLoadDemo = async () => {
    const res = await loadDemo.mutateAsync();
    setDemoFeedback(res.message);
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        tr(
          "Wirklich alle Rezepte, Sude, Rohstoffe, Anlagen, Kalender-Termine, Verkostungen & CRM-Daten löschen? (Benutzerkonto, Einstellungen & Brauerei-Profil bleiben erhalten.)",
          "Really delete all recipes, brews, ingredients, equipment, calendar events, tastings & CRM records? (Your user account, settings & brewery profile remain intact.)"
        )
      )
    ) {
      return;
    }
    const res = await resetDemo.mutateAsync();
    setDemoFeedback(res.message);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (pwForm.new_password !== pwForm.confirm) {
      setPwFeedback({
        ok: false,
        msg: tr(
          "Die neuen Passwörter stimmen nicht überein.",
          "The new passwords do not match."
        ),
      });
      return;
    }
    try {
      const res = await changePw.mutateAsync({
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwFeedback({ ok: true, msg: res.message });
      setPwForm({ current_password: "", new_password: "", confirm: "" });
    } catch (err) {
      setPwFeedback({
        ok: false,
        msg:
          err instanceof ApiError
            ? err.detail
            : tr("Passwortänderung fehlgeschlagen.", "Password change failed."),
      });
    }
  };

  const origin = status?.public_base_url || window.location.origin;
  const mcpUrl = `${origin}/mcp`;
  const mcpConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        brewforge: {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token ? `${token.slice(0, 14)}…` : "<YOUR_JWT_TOKEN>"}`,
          },
        },
      },
    },
    null,
    2
  );

  const copyMcpConfig = async () => {
    const fullSnippet = JSON.stringify(
      {
        mcpServers: {
          brewforge: {
            url: mcpUrl,
            headers: {
              Authorization: `Bearer ${token ?? "<YOUR_JWT_TOKEN>"}`,
            },
          },
        },
      },
      null,
      2
    );
    await navigator.clipboard.writeText(fullSnippet);
    setMcpCopied(true);
    setTimeout(() => setMcpCopied(false), 2000);
  };

  const themeOptions: Array<{ key: ThemeMode; label: string; icon: typeof Sun }> = [
    { key: "light", label: tr("Hell", "Light"), icon: Sun },
    { key: "dark", label: tr("Dunkel", "Dark"), icon: Moon },
    { key: "system", label: tr("System", "System"), icon: Monitor },
  ];

  const languageOptions: Array<{ key: Language; label: string; sub: string }> = [
    { key: "de", label: "Deutsch", sub: "DE · °P, EBC, DD.MM.YYYY" },
    { key: "en", label: "English", sub: "EN · °P, EBC, MM/DD/YYYY" },
  ];

  const allTabs: Array<{ id: SettingsTab; label: string; icon: typeof Palette; masterOnly?: boolean }> = [
    { id: "appearance", label: tr("Design & Sprache", "Appearance & Language"), icon: Palette },
    { id: "brewery", label: tr("Brauerei & Verzeichnis", "Brewery & Directory"), icon: Building2, masterOnly: true },
    { id: "modules", label: tr("Module & Integrationen", "Modules & Integrations"), icon: Sliders, masterOnly: true },
    { id: "security", label: tr("Konto & Sicherheit", "Account & Security"), icon: Shield },
    { id: "system", label: tr("Datenbank & System", "Database & System"), icon: Database, masterOnly: true },
  ];
  const tabs = allTabs.filter((t) => !t.masterOnly || isMaster);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFeedback(null);
    try {
      const created = await createUser.mutateAsync({
        username: newUserForm.username.trim(),
        display_name: newUserForm.display_name.trim() || newUserForm.username.trim(),
        password: newUserForm.password,
        role: newUserForm.role,
      });
      setNewUserForm({ username: "", display_name: "", password: "", role: "braugeselle" });
      setUserFeedback({
        ok: true,
        msg: tr(
          `Benutzer „${created.username}“ (${created.role === "braumeister" ? "Braumeister" : "Braugeselle"}) wurde angelegt.`,
          `User "${created.username}" (${created.role === "braumeister" ? "Master Brewer" : "Apprentice"}) created.`
        ),
      });
    } catch (err) {
      setUserFeedback({
        ok: false,
        msg: err instanceof ApiError ? err.detail : tr("Benutzer konnte nicht angelegt werden.", "Could not create user."),
      });
    }
  };

  const handleResetUserPassword = async (userId: number) => {
    if (resetPwValue.length < 6) {
      setUserFeedback({
        ok: false,
        msg: tr("Passwort muss mindestens 6 Zeichen lang sein.", "Password must be at least 6 characters."),
      });
      return;
    }
    setUserFeedback(null);
    try {
      await updateUser.mutateAsync({ id: userId, payload: { password: resetPwValue } });
      setResetPwUserId(null);
      setResetPwValue("");
      setUserFeedback({
        ok: true,
        msg: tr("Passwort wurde zurückgesetzt.", "Password has been reset."),
      });
    } catch (err) {
      setUserFeedback({
        ok: false,
        msg: err instanceof ApiError ? err.detail : tr("Fehler beim Zurücksetzen.", "Failed to reset password."),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {isReadOnly
              ? tr("Einstellungen (Design & Konto)", "Settings (Appearance & Account)")
              : tr("Einstellungen & System", "Settings & System")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {isReadOnly
              ? tr(
                  "Als Braugeselle kannst du dein persönliches Frontend-Aussehen, die Sprache und dein eigenes Passwort anpassen.",
                  "As an Apprentice, you can customize your personal theme, language, and own password."
                )
              : tr(
                  "Übersichtlich gruppiert nach Design, Brauerei, Modulen, Sicherheit und Datenbank.",
                  "Organized by appearance, brewery profile, modules, security, and database."
                )}
          </p>
        </div>
        {isMaster && (
          <Button variant="secondary" onClick={() => setWizardOpen(true)}>
            <Wand2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />{" "}
            {tr("Einrichtungs-Wizard", "Setup Wizard")}
          </Button>
        )}
      </div>

      {/* Grouped Settings Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-stone-200 dark:border-stone-800 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] shadow-xs"
                  : "border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Appearance & Language */}
      {activeTab === "appearance" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <Card>
              <CardHeader
                title={tr("Sprache", "Language")}
                subtitle={tr(
                  "Benutzeroberfläche sofort zwischen Deutsch und Englisch umschalten",
                  "Switch the user interface immediately between German and English"
                )}
              />
              <div className="p-5 grid grid-cols-2 gap-2.5">
                {languageOptions.map((opt) => {
                  const active = lang === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setLang(opt.key)}
                      className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--bf-primary)] bg-amber-50/80 dark:bg-amber-950/50 ring-1 ring-[var(--bf-primary)]"
                          : "border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/60"
                      }`}
                    >
                      <Languages className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                          {opt.label}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {opt.sub}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card>
              <CardHeader
                title={tr("Helligkeit", "Brightness")}
                subtitle={tr(
                  "Wähle zwischen hellem, dunklem oder automatischem Design",
                  "Choose between light, dark, or automatic system appearance"
                )}
              />
              <div className="p-5 grid grid-cols-3 gap-2.5">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = mode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setMode(opt.key)}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--bf-primary)] bg-amber-50/80 text-stone-900 dark:bg-amber-950/50 dark:text-stone-100 ring-1 ring-[var(--bf-primary)]"
                          : "border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800/60"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title={tr("Farbpalette (5 Designs)", "Color Palette (5 Themes)")}
              subtitle={tr(
                "Sofortige Live-Vorschau für Hell- und Dunkelmodus",
                "Instant live switching across both light and dark modes"
              )}
            />
            <div className="p-5 space-y-2.5">
              {COLOR_PALETTES.map((pal) => {
                const active = palette === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => setPalette(pal.id)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--bf-primary)] bg-amber-50/80 dark:bg-amber-950/50 ring-1 ring-[var(--bf-primary)]"
                        : "border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-stone-100">
                        {lang === "en" ? pal.labelEn : pal.label}
                        {pal.id === "mono" && (
                          <span className="rounded-full bg-stone-200 dark:bg-stone-700 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 dark:text-stone-200">
                            {tr("Standard", "Default")}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate mt-0.5">
                        {lang === "en" ? pal.descriptionEn : pal.description}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {pal.swatches.map((hex) => (
                        <span
                          key={hex}
                          style={{ backgroundColor: hex }}
                          className="h-4 w-4 rounded-full border border-black/20 dark:border-white/20"
                        />
                      ))}
                      {active && (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 ml-1" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: Brewery & Open Brewery DB */}
      {activeTab === "brewery" && (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={tr(
                "Meine Brauerei (Branding & Adresse)",
                "My Brewery (Branding & Address)"
              )}
              subtitle={tr(
                "Erscheint in der Seitenleiste, auf Sudberichten, Bier-Steckbriefen und für openbrewerydb.org",
                "Displayed in the sidebar, brew sheets, public beer profiles, and Open Brewery DB exports"
              )}
              action={
                savedFlash && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Check className="h-4 w-4" /> {tr("Gespeichert", "Saved")}
                  </span>
                )
              }
            />
            <form onSubmit={handleSaveBrewery} className="p-5 space-y-5">
              <div className="flex flex-wrap items-center gap-5">
                <div className="h-24 w-24 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={form.logo_data_url || "/brewforge-logo.jpg"}
                    alt={tr("Brauerei-Logo", "Brewery Logo")}
                    className="h-full w-full object-contain p-1"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-stone-800 dark:text-stone-200">
                    {tr("Brauerei-Logo", "Brewery Logo")}
                    {!form.logo_data_url && (
                      <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[10px] font-medium text-stone-500 dark:text-stone-400">
                        {tr("Standard-Logo", "Default Logo")}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {tr(
                      "PNG, JPG, WebP oder SVG – wird direkt gespeichert und erscheint auf Startseite, Sidebar, Sudberichten & Steckbriefen.",
                      "PNG, JPG, WebP, or SVG — saved immediately and shown on landing page, sidebar, brew sheets & beer profiles."
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" /> {tr("Eigenes Logo hochladen", "Upload custom logo")}
                      <input type="file" accept="image/*" onChange={handleLogoFile} className="hidden" />
                    </label>
                    {form.logo_data_url && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleRemoveLogo}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />{" "}
                        {tr("Auf Standard zurücksetzen", "Reset to default")}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Field label={tr("Name der Brauerei *", "Brewery Name *")}>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </Field>
                <Field label={tr("Slogan / Untertitel", "Tagline / Subtitle")}>
                  <Input
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  />
                </Field>
                <Field label={tr("Brauer / Braumeister", "Head Brewer")}>
                  <Input
                    value={form.brewer_name}
                    onChange={(e) => setForm({ ...form, brewer_name: e.target.value })}
                  />
                </Field>
                <Field label={tr("Ort / Stadt", "City")}>
                  <Input
                    placeholder={tr("z. B. Bamberg", "e.g. Bamberg")}
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </Field>
                <Field label={tr("Straße & Hausnummer (optional)", "Street Address (optional)")}>
                  <Input
                    placeholder={tr("z. B. Braugasse 12", "e.g. 12 Brew Lane")}
                    value={form.street}
                    onChange={(e) => setForm({ ...form, street: e.target.value })}
                  />
                </Field>
                <Field label={tr("PLZ & Bundesland", "Postal Code & State")}>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="96047"
                      value={form.postal_code}
                      onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                    />
                    <Input
                      placeholder={tr("Bayern", "Bavaria")}
                      value={form.state_province}
                      onChange={(e) => setForm({ ...form, state_province: e.target.value })}
                    />
                  </div>
                </Field>
                <Field label={tr("Land", "Country")}>
                  <Input
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                  />
                </Field>
                <Field label={tr("Brauereityp (Open Brewery DB)", "Brewery Type (Open Brewery DB)")}>
                  <Select
                    value={form.brewery_type}
                    onChange={(e) => setForm({ ...form, brewery_type: e.target.value })}
                  >
                    <option value="nano">{tr("Nano / Kleinbrauerei", "Nano Brewery")}</option>
                    <option value="micro">{tr("Mikrobrauerei", "Microbrewery")}</option>
                    <option value="brewpub">{tr("Gasthausbrauerei (Brewpub)", "Brewpub")}</option>
                    <option value="planning">{tr("In Planung", "Planning")}</option>
                    <option value="contract">{tr("Lohnbrauerei / Gypsy", "Contract / Gypsy")}</option>
                  </Select>
                </Field>
                <Field label="Website">
                  <Input
                    placeholder="https://…"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.openbrewerydb_opt_in}
                    onChange={(e) => setForm({ ...form, openbrewerydb_opt_in: e.target.checked })}
                    className="accent-amber-600"
                  />
                  {tr(
                    "Eintrag für openbrewerydb.org aktiv vorbereiten",
                    "Actively prepare listing for openbrewerydb.org"
                  )}
                </label>
                <Button type="submit" disabled={updateBrewery.isPending}>
                  {tr("Brauerei-Profil speichern", "Save Brewery Profile")}
                </Button>
              </div>
            </form>
          </Card>

          {/* One-Time Starting Brew Number Configuration */}
          <Card>
            <CardHeader
              title={tr("Sudnummerierung (einmalig einstellbar)", "Brew Numbering (One-Time Setup)")}
              subtitle={tr(
                "Ideal beim Umstieg aus z. B. Kleiner Brauhelfer: Lege einmalig fest, ab welcher Sudnummer BrewForge weiterzählt.",
                "Ideal when migrating from another brewing tool: set the starting brew number once."
              )}
              action={
                appSettings?.brew_number_start_locked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/70 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
                    <Lock className="h-3 w-3" /> {tr("Einmalig festgelegt", "Locked")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    <Hash className="h-3 w-3" /> {tr("Noch konfigurierbar", "Configurable once")}
                  </span>
                )
              }
            />
            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <Field
                  label={tr("Start-Sudnummer für den nächsten Sud", "Starting Brew Number for Next Batch")}
                  hint={
                    appSettings?.brew_number_start_locked
                      ? tr(
                          `Festgelegt auf #${appSettings.brew_number_start}. Neue Sude zählen automatisch fortlaufend weiter.`,
                          `Locked at #${appSettings.brew_number_start}. New brews continue sequentially.`
                        )
                      : tr(
                          "Achtung: Nach dem Speichern wird diese Einstellung gesperrt.",
                          "Warning: Once saved, this setting is permanently locked."
                        )
                  }
                  className="max-w-xs"
                >
                  <Input
                    type="number"
                    min={1}
                    max={999999}
                    disabled={Boolean(appSettings?.brew_number_start_locked)}
                    value={brewStartInput}
                    onChange={(e) => setBrewStartInput(e.target.value)}
                  />
                </Field>
                {!appSettings?.brew_number_start_locked && (
                  <Button
                    type="button"
                    disabled={updateAppSettings.isPending}
                    onClick={async () => {
                      const num = Math.max(1, Math.floor(Number(brewStartInput) || 1));
                      if (
                        !window.confirm(
                          tr(
                            `Start-Sudnummer einmalig auf #${num} festlegen? Diese Einstellung kann danach nicht mehr geändert werden.`,
                            `Permanently set starting brew number to #${num}? This setting cannot be changed afterwards.`
                          )
                        )
                      ) {
                        return;
                      }
                      setBrewStartFeedback(null);
                      try {
                        await updateAppSettings.mutateAsync({ brew_number_start: num });
                        setBrewStartFeedback({
                          ok: true,
                          msg: tr(
                            `Start-Sudnummer erfolgreich auf #${num} festgelegt.`,
                            `Starting brew number locked to #${num}.`
                          ),
                        });
                      } catch (err) {
                        setBrewStartFeedback({
                          ok: false,
                          msg:
                            err instanceof ApiError
                              ? err.detail
                              : tr("Konnte nicht gespeichert werden.", "Could not save setting."),
                        });
                      }
                    }}
                  >
                    <Lock className="h-3.5 w-3.5" />{" "}
                    {tr("Einmalig festlegen", "Set Permanently")}
                  </Button>
                )}
              </div>
              {brewStartFeedback && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    brewStartFeedback.ok
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                      : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
                  }`}
                >
                  {brewStartFeedback.msg}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Open Brewery DB (openbrewerydb.org)"
              subtitle={tr(
                "Öffentliches Brauerei-Verzeichnis – prüfe auf vorhandene Einträge und erstelle einen fertigen Eintrag",
                "Open community directory — check for duplicates and generate a ready-to-submit entry"
              )}
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={obdbLoading}
                  onClick={() => {
                    setCheckObdbRemote(true);
                    setTimeout(() => refetchObdb(), 50);
                  }}
                >
                  <Search className="h-3.5 w-3.5" />{" "}
                  {tr("Auf openbrewerydb.org prüfen", "Check openbrewerydb.org")}
                </Button>
              }
            />
            <div className="p-5 space-y-4 text-xs">
              <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
                {tr(
                  "Open Brewery DB ist ein offenes Community-Verzeichnis ohne direkte POST-API – neue Brauereien werden per CSV/Issue über GitHub eingereicht. BrewForge formatiert deine Brauereidaten exakt nach dem offiziellen Schema und erstellt einen vorbefüllten Einreichungslink.",
                  "Open Brewery DB is an open community directory without a direct POST API — new breweries are submitted via CSV/GitHub Issue. BrewForge formats your brewery data to match the official schema and builds a pre-filled submission link."
                )}
              </p>

              {obdb && !obdb.ready && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-amber-900 dark:text-amber-200">
                  {tr(
                    "Für einen vollständigen Eintrag bitte oben noch ausfüllen:",
                    "To complete your submission, please fill in:"
                  )}{" "}
                  <strong>{obdb.missing_fields.join(", ")}</strong>.
                </div>
              )}

              {obdb?.lookup_error && (
                <div className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-stone-600 dark:text-stone-300">
                  {obdb.lookup_error}
                </div>
              )}

              {obdb && obdb.existing_matches.length > 0 && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-300">
                    {tr(
                      "Mögliche vorhandene Treffer auf Open Brewery DB:",
                      "Possible existing matches on Open Brewery DB:"
                    )}
                  </div>
                  {obdb.existing_matches.map((m) => (
                    <div key={m.id} className="text-stone-700 dark:text-stone-300">
                      • <strong>{m.name}</strong> ({m.city}, {m.country}) – {m.brewery_type}
                    </div>
                  ))}
                </div>
              )}

              {obdb && (
                <>
                  <div className="space-y-1">
                    <div className="text-[11px] text-stone-400">
                      {tr("Zieldatei:", "Target file:")}{" "}
                      <code className="font-mono">{obdb.target_csv_path}</code>
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-950 p-3 text-[11px] text-amber-100">
                      {obdb.csv_header}
                      {"\n"}
                      {obdb.csv_row}
                    </pre>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${obdb.csv_header}\n${obdb.csv_row}`);
                        setObdbCopied(true);
                        setTimeout(() => setObdbCopied(false), 2000);
                      }}
                    >
                      {obdbCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {obdbCopied
                        ? tr("CSV kopiert", "CSV copied")
                        : tr("CSV-Zeile kopieren", "Copy CSV row")}
                    </Button>
                    <a
                      href={obdb.github_issue_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bf-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bf-primary-fg)] hover:bg-[var(--bf-primary-hover)]"
                    >
                      <Globe className="h-3.5 w-3.5" />{" "}
                      {tr("Auf Open Brewery DB einreichen", "Submit to Open Brewery DB")}{" "}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Modules, MCP & PWA App Install */}
      {activeTab === "modules" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <Card>
              <CardHeader
                title={tr("Optionale Module", "Optional Modules")}
                subtitle={tr(
                  "Aktiviere nur die Bereiche, die du wirklich brauchst",
                  "Enable only the modules you actually need"
                )}
              />
              <div className="p-5 space-y-3">
                <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 p-3.5 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <Sliders className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {tr("Einfaches CRM & Bestellungen", "Lightweight CRM & Orders")}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {tr(
                          "Kontakte (Freunde, Vereine, Gastronomie) & Bestellungen inkl. Braukalender-Verknüpfung.",
                          "Contacts (friends, clubs, taprooms) & orders linked to your Brew Calendar."
                        )}
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(appSettings?.crm_enabled)}
                    onChange={(e) => updateAppSettings.mutate({ crm_enabled: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-amber-600"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 p-3.5 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <Bot className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {tr(
                          "MCP-Schnittstelle für KI-Agenten (Standard: Aus)",
                          "MCP Interface for AI Agents (Default: Off)"
                        )}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {tr(
                          "Gibt den Endpunkt /mcp explizit frei. Im ausgeschalteten Zustand werden alle MCP-Anfragen abgelehnt.",
                          "Explicitly enables the /mcp endpoint. When disabled, all MCP requests are rejected."
                        )}
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(appSettings?.mcp_enabled)}
                    onChange={(e) => updateAppSettings.mutate({ mcp_enabled: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-amber-600"
                  />
                </label>
              </div>
            </Card>

            <Card>
              <CardHeader
                title={tr("Als App installieren", "Install as App")}
                subtitle={tr(
                  "BrewForge wie eine normale App auf Smartphone, Tablet oder PC öffnen",
                  "Launch BrewForge like a native app on phone, tablet, or desktop"
                )}
              />
              <div className="p-5 space-y-3.5 text-sm text-stone-600 dark:text-stone-300">
                {isStandalone ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
                    <Check className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>{tr("Bereits installiert:", "Already installed:")}</strong>{" "}
                      {tr(
                        "Du nutzt BrewForge bereits im App-Modus!",
                        "You are already running BrewForge in standalone app mode."
                      )}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 p-3.5">
                      <Smartphone className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                        {tr(
                          "Lege BrewForge direkt auf deinem Startbildschirm oder Desktop ab – ganz ohne App-Store. So öffnest du deine Rezepte und den Live-Brautag im Vollbild.",
                          "Add BrewForge directly to your home screen or desktop — no app store needed. Great for full-screen recipe planning and brew day."
                        )}
                      </p>
                    </div>

                    {canInstall ? (
                      <Button onClick={() => install()}>
                        <Download className="h-4 w-4" />{" "}
                        {tr("Jetzt als App installieren", "Install App Now")}
                      </Button>
                    ) : (
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        <strong>{tr("So geht’s:", "How to install:")}</strong>{" "}
                        {tr(
                          "Im Browser-Menü auf „Zum Startbildschirm hinzufügen“ tippen (iPhone/iPad: Teilen → „Zum Home-Bildschirm“; PC: Installieren-Symbol in der Adressleiste).",
                          "Tap 'Add to Home Screen' in your browser menu (iPhone/iPad: Share → 'Add to Home Screen'; Desktop: Install icon in the address bar)."
                        )}
                      </p>
                    )}
                  </>
                )}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title={tr("KI & MCP-Schnittstelle", "AI & MCP Interface")}
              subtitle={
                appSettings?.mcp_enabled
                  ? tr(
                      "Aktiviert – bereit für Claude, Cursor, Antigravity & eigene Agenten",
                      "Enabled — ready for Claude, Cursor, Antigravity & custom agents"
                    )
                  : tr(
                      "Deaktiviert – Anfragen an /mcp werden abgelehnt",
                      "Disabled — requests to /mcp are rejected"
                    )
              }
              action={
                appSettings?.mcp_enabled && (
                  <Button size="sm" variant="secondary" onClick={copyMcpConfig}>
                    {mcpCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {mcpCopied ? tr("Kopiert", "Copied") : tr("Konfig kopieren", "Copy config")}
                  </Button>
                )
              }
            />
            <div className="p-5 space-y-3">
              {appSettings?.mcp_enabled ? (
                <>
                  <div className="flex items-start gap-2.5 text-xs text-stone-600 dark:text-stone-300">
                    <Bot className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {tr("Endpunkt aktiv:", "Active endpoint:")}{" "}
                      <code className="font-mono font-semibold">{mcpUrl}</code>{" "}
                      {tr(
                        "(Streamable HTTP JSON-RPC 2.0, JWT-geschützt).",
                        "(Streamable HTTP JSON-RPC 2.0, JWT-protected)."
                      )}
                    </span>
                  </div>
                  <pre className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-950 p-3.5 text-[11px] leading-relaxed text-amber-100">
                    {mcpConfigSnippet}
                  </pre>
                </>
              ) : (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 p-4 text-xs text-stone-500 dark:text-stone-400 space-y-2.5">
                  <p>
                    {tr(
                      "Die MCP-Schnittstelle ist aus Sicherheitsgründen standardmäßig ausgeschaltet. Aktiviere links den Schalter, um KI-Assistenten Zugriff zu gewähren.",
                      "The MCP interface is disabled by default for security. Toggle it on to grant AI assistants authenticated access."
                    )}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => updateAppSettings.mutate({ mcp_enabled: true })}
                  >
                    <Bot className="h-3.5 w-3.5" />{" "}
                    {tr("MCP-Schnittstelle jetzt aktivieren", "Enable MCP interface now")}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: Account & Security */}
      {activeTab === "security" && (
        <div className="space-y-6">
          <div className={`grid grid-cols-1 ${isMaster ? "lg:grid-cols-2" : ""} gap-6`}>
            <Card>
              <CardHeader
                title={tr("Benutzerkonto & Anmeldung", "User Account & Authentication")}
                subtitle={tr(
                  "Geschützter Zugriff für LAN- und VPS-Betrieb",
                  "Protected access for both LAN and public VPS hosting"
                )}
              />
              <div className="p-5 space-y-4 text-sm">
                <div className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 p-3.5">
                  <div className="flex items-center gap-2.5">
                    <Shield className="h-5 w-5 text-emerald-600" />
                    <div>
                      <div className="font-semibold text-stone-900 dark:text-stone-100">
                        {status?.user
                          ? `${status.user.display_name} (@${status.user.username})`
                          : tr("Authentifizierung deaktiviert", "Authentication disabled")}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {status?.auth_enabled && status.user
                          ? isReadOnly
                            ? tr("Rolle: Braugeselle (Lesezugriff)", "Role: Apprentice (Read-only)")
                            : tr("Rolle: Braumeister (Vollzugriff)", "Role: Master Brewer (Full access)")
                          : tr("Lokaler Modus ohne Login", "Local mode without login")}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      status?.auth_enabled
                        ? isReadOnly
                          ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"
                          : "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                        : "bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300"
                    }`}
                  >
                    {status?.auth_enabled
                      ? isReadOnly
                        ? tr("Braugeselle", "Apprentice")
                        : tr("Braumeister", "Master")
                      : tr("Aus", "Off")}
                  </span>
                </div>

                {status?.auth_enabled && status.user ? (
                  <form onSubmit={handleChangePassword} className="space-y-3 pt-1">
                    <div className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                      {tr("Eigenes Passwort ändern", "Change Own Password")}
                    </div>
                    {pwFeedback && (
                      <div
                        className={`rounded-lg border px-3 py-2 text-xs ${
                          pwFeedback.ok
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                            : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
                        }`}
                      >
                        {pwFeedback.msg}
                      </div>
                    )}
                    <Field label={tr("Aktuelles Passwort", "Current Password")}>
                      <Input
                        required
                        type="password"
                        value={pwForm.current_password}
                        onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label={tr("Neues Passwort", "New Password")}>
                        <Input
                          required
                          minLength={6}
                          type="password"
                          value={pwForm.new_password}
                          onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                        />
                      </Field>
                      <Field label={tr("Bestätigen", "Confirm")}>
                        <Input
                          required
                          minLength={6}
                          type="password"
                          value={pwForm.confirm}
                          onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                        />
                      </Field>
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" disabled={changePw.isPending}>
                        <KeyRound className="h-3.5 w-3.5" />{" "}
                        {tr("Passwort ändern", "Update Password")}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {tr(
                      "Setze BREWFORGE_AUTH_ENABLED=true in deiner .env-Datei, um die Benutzeranmeldung zu aktivieren.",
                      "Set BREWFORGE_AUTH_ENABLED=true in your .env file to enable user authentication."
                    )}
                  </p>
                )}
              </div>
            </Card>

            {isMaster && (
              <div className="space-y-6">
                <Card>
                  <CardHeader
                    title={tr("Öffentliche Startseite (Vor dem Login)", "Public Welcome Page (Before Sign-In)")}
                    subtitle={tr(
                      "Bestimme, was unangemeldete Besucher beim Aufruf deiner Domain sehen",
                      "Control what unauthenticated visitors see when opening your domain"
                    )}
                  />
                  <div className="p-5 space-y-3">
                    <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 p-3.5 cursor-pointer">
                      <div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {tr("Brauerei-Informationen anzeigen", "Show Brewery Info")}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {tr(
                            "Logo, Brauereiname, Slogan, Ort & Website – statt direkt auf eine leere Login-Maske zu fallen.",
                            "Logo, brewery name, tagline, city & website — welcoming visitors instead of a bare login wall."
                          )}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={appSettings?.landing_show_brewery ?? true}
                        onChange={(e) =>
                          updateAppSettings.mutate({ landing_show_brewery: e.target.checked })
                        }
                        className="mt-1 h-4 w-4 accent-amber-600"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 p-3.5 cursor-pointer">
                      <div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {tr(
                            "Allgemeine BrewForge-Info & GitHub-Link",
                            "General BrewForge Info & GitHub Link"
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {tr(
                            "Erklärt kurz das Projekt und verlinkt direkt auf das Open-Source-Repository auf GitHub.",
                            "Briefly introduces BrewForge and links directly to the open-source GitHub repository."
                          )}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={appSettings?.landing_show_about ?? true}
                        onChange={(e) =>
                          updateAppSettings.mutate({ landing_show_about: e.target.checked })
                        }
                        className="mt-1 h-4 w-4 accent-amber-600"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 p-3.5 cursor-pointer">
                      <div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {tr(
                            "Minimal-Übersicht der Sude (kommend & fertig)",
                            "Minimal Brew Showcase (Upcoming & Ready)"
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {tr(
                            "Zeigt nur Sude mit freigegebenem Steckbrief (Name, Stil, Farbe, ABV, IBU) – niemals Rezepte, Zutaten oder Kosten.",
                            "Displays only brews with public profiles enabled (name, style, EBC, ABV, IBU) — never recipes, ingredients, or costs."
                          )}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={appSettings?.landing_show_brews ?? false}
                        onChange={(e) =>
                          updateAppSettings.mutate({ landing_show_brews: e.target.checked })
                        }
                        className="mt-1 h-4 w-4 accent-amber-600"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 p-3.5 cursor-pointer">
                      <div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {tr(
                            "Historische Sude anzeigen (Archiv / Verbraucht)",
                            "Show Historical Brews (Archive / Consumed)"
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {tr(
                            "Ermöglicht Besuchern auf der Startseite zusätzlich die Ansicht bereits verbrauchter Sude mit freigegebenem Steckbrief.",
                            "Allows visitors on the landing page to also browse consumed historical brews with public profiles enabled."
                          )}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={appSettings?.landing_show_historical_brews ?? false}
                        onChange={(e) =>
                          updateAppSettings.mutate({
                            landing_show_historical_brews: e.target.checked,
                          })
                        }
                        className="mt-1 h-4 w-4 accent-amber-600"
                      />
                    </label>
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title={tr("Öffentliche QR-Links", "Public QR Links")}
                    subtitle={tr(
                      "Basis-URL für Bier-Steckbriefe & Verkostungs-QR-Codes",
                      "Base URL used in generated Beer Profile & Tasting QR codes"
                    )}
                  />
                  <div className="p-5 space-y-3 text-xs text-stone-600 dark:text-stone-300">
                    <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 p-3.5 font-mono text-stone-800 dark:text-stone-200 break-all">
                      {origin}
                    </div>
                    <p className="leading-relaxed text-stone-500 dark:text-stone-400">
                      {tr(
                        "Öffentliche Seiten unter /p/<token> (Steckbriefe) und /t/<token> (Gäste-Verkostungen) sind bewusst ohne Login abrufbar und verraten niemals Rezeptmengen. Für andere Geräte im WLAN oder auf einem VPS setze BREWFORGE_PUBLIC_BASE_URL in deiner .env.",
                        "Public pages at /p/<token> (beer profiles) and /t/<token> (guest tastings) work without login and never leak recipe secrets. Set BREWFORGE_PUBLIC_BASE_URL in .env for LAN devices or VPS domains."
                      )}
                    </p>
                  </div>
                </Card>
              </div>
            )}
          </div>

          {/* User & Role Management (Braumeister only) */}
          {isMaster && (
            <Card>
              <CardHeader
                title={tr("Benutzer & Rollen (Braumeister & Braugesellen)", "Users & Roles (Master Brewers & Apprentices)")}
                subtitle={tr(
                  "Braugesellen haben strikten Lesezugriff auf Rezepte, Sude, Zutaten, Anlagen, Kalender, Verkostungen & Braurechner (ohne CRM, MCP, JSON-Export oder Admin-Einstellungen)",
                  "Apprentices have read-only access to recipes, brews, ingredients, equipment, calendar, tastings & calculators (no CRM, MCP, JSON export, or admin settings)"
                )}
                action={
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 dark:bg-stone-800 px-3 py-1 text-xs font-semibold text-stone-600 dark:text-stone-300">
                    <Users className="h-3.5 w-3.5" /> {users.length}
                  </span>
                }
              />
              <div className="p-5 space-y-5">
                {!status?.auth_enabled ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {tr(
                      "Aktiviere BREWFORGE_AUTH_ENABLED=true, um Braugesellen-Zugänge zu erstellen und zu verwalten.",
                      "Enable BREWFORGE_AUTH_ENABLED=true to create and manage Apprentice accounts."
                    )}
                  </p>
                ) : (
                  <>
                    {userFeedback && (
                      <div
                        className={`rounded-lg border px-3.5 py-2 text-xs ${
                          userFeedback.ok
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                            : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
                        }`}
                      >
                        {userFeedback.msg}
                      </div>
                    )}

                    {/* Create new user form */}
                    <form
                      onSubmit={handleCreateUser}
                      className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-stone-200">
                        <UserPlus className="h-4 w-4 text-amber-600" />
                        {tr("Neuen Zugang anlegen", "Create New Account")}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <Field label={tr("Benutzername *", "Username *")}>
                          <Input
                            required
                            minLength={2}
                            placeholder={tr("z. B. geselle", "e.g. apprentice")}
                            value={newUserForm.username}
                            onChange={(e) =>
                              setNewUserForm({ ...newUserForm, username: e.target.value })
                            }
                          />
                        </Field>
                        <Field label={tr("Anzeigename", "Display Name")}>
                          <Input
                            placeholder={tr("z. B. Max (Braugeselle)", "e.g. Alex (Apprentice)")}
                            value={newUserForm.display_name}
                            onChange={(e) =>
                              setNewUserForm({ ...newUserForm, display_name: e.target.value })
                            }
                          />
                        </Field>
                        <Field label={tr("Rolle", "Role")}>
                          <Select
                            value={newUserForm.role}
                            onChange={(e) =>
                              setNewUserForm({
                                ...newUserForm,
                                role: e.target.value as UserRole,
                              })
                            }
                          >
                            <option value="braugeselle">
                              {tr("Braugeselle (Nur Lesen)", "Apprentice (Read-Only)")}
                            </option>
                            <option value="braumeister">
                              {tr("Braumeister (Vollzugriff)", "Master Brewer (Full Access)")}
                            </option>
                          </Select>
                        </Field>
                        <Field label={tr("Start-Passwort *", "Initial Password *")}>
                          <Input
                            required
                            minLength={6}
                            type="password"
                            placeholder={tr("Mind. 6 Zeichen", "Min. 6 chars")}
                            value={newUserForm.password}
                            onChange={(e) =>
                              setNewUserForm({ ...newUserForm, password: e.target.value })
                            }
                          />
                        </Field>
                      </div>
                      <div className="flex justify-end">
                        <Button type="submit" size="sm" disabled={createUser.isPending}>
                          <UserPlus className="h-3.5 w-3.5" />{" "}
                          {tr("Benutzer anlegen", "Add User")}
                        </Button>
                      </div>
                    </form>

                    {/* Existing users table */}
                    <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                            <th className="px-4 py-2.5">{tr("Benutzer", "User")}</th>
                            <th className="px-4 py-2.5">{tr("Rolle", "Role")}</th>
                            <th className="px-4 py-2.5 text-right">{tr("Aktionen", "Actions")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                          {users.map((u) => {
                            const isSelf = status?.user?.id === u.id;
                            const isUserMaster = u.role === "braumeister" || u.is_admin;
                            return (
                              <tr key={u.id}>
                                <td className="px-4 py-3">
                                  <div className="font-semibold text-stone-900 dark:text-stone-100">
                                    {u.display_name}{" "}
                                    {isSelf && (
                                      <span className="ml-1 rounded bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                                        {tr("Du", "You")}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs font-mono text-stone-400">@{u.username}</div>
                                </td>
                                <td className="px-4 py-3">
                                  <Select
                                    className="w-48 text-xs"
                                    value={isUserMaster ? "braumeister" : "braugeselle"}
                                    disabled={isSelf || updateUser.isPending}
                                    onChange={async (e) => {
                                      setUserFeedback(null);
                                      try {
                                        await updateUser.mutateAsync({
                                          id: u.id,
                                          payload: { role: e.target.value as UserRole },
                                        });
                                        setUserFeedback({
                                          ok: true,
                                          msg: tr("Rolle aktualisiert.", "Role updated."),
                                        });
                                      } catch (err) {
                                        setUserFeedback({
                                          ok: false,
                                          msg:
                                            err instanceof ApiError
                                              ? err.detail
                                              : tr("Rolle konnte nicht geändert werden.", "Could not update role."),
                                        });
                                      }
                                    }}
                                  >
                                    <option value="braugeselle">
                                      {tr("Braugeselle (Nur Lesen)", "Apprentice (Read-Only)")}
                                    </option>
                                    <option value="braumeister">
                                      {tr("Braumeister (Vollzugriff)", "Master Brewer (Full Access)")}
                                    </option>
                                  </Select>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                                    {resetPwUserId === u.id ? (
                                      <>
                                        <Input
                                          type="password"
                                          minLength={6}
                                          placeholder={tr("Neues Passwort…", "New password…")}
                                          value={resetPwValue}
                                          onChange={(e) => setResetPwValue(e.target.value)}
                                          className="w-36 text-xs"
                                        />
                                        <Button
                                          size="sm"
                                          type="button"
                                          onClick={() => handleResetUserPassword(u.id)}
                                        >
                                          {tr("Setzen", "Set")}
                                        </Button>
                                        <Button
                                          size="sm"
                                          type="button"
                                          variant="ghost"
                                          onClick={() => {
                                            setResetPwUserId(null);
                                            setResetPwValue("");
                                          }}
                                        >
                                          ✕
                                        </Button>
                                      </>
                                    ) : (
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        type="button"
                                        onClick={() => {
                                          setResetPwUserId(u.id);
                                          setResetPwValue("");
                                        }}
                                      >
                                        <KeyRound className="h-3.5 w-3.5" />{" "}
                                        {tr("Passwort setzen", "Reset Password")}
                                      </Button>
                                    )}
                                    {!isSelf && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        type="button"
                                        title={tr("Benutzer löschen", "Delete user")}
                                        onClick={async () => {
                                          if (
                                            !window.confirm(
                                              tr(
                                                `Benutzer „${u.username}“ wirklich löschen?`,
                                                `Really delete user "${u.username}"?`
                                              )
                                            )
                                          ) {
                                            return;
                                          }
                                          setUserFeedback(null);
                                          try {
                                            await deleteUser.mutateAsync(u.id);
                                            setUserFeedback({
                                              ok: true,
                                              msg: tr("Benutzer gelöscht.", "User deleted."),
                                            });
                                          } catch (err) {
                                            setUserFeedback({
                                              ok: false,
                                              msg:
                                                err instanceof ApiError
                                                  ? err.detail
                                                  : tr("Löschen fehlgeschlagen.", "Delete failed."),
                                            });
                                          }
                                        }}
                                      >
                                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 5: Database & System */}
      {activeTab === "system" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader
              title={tr("Datenbank & API-Status", "Database & API Status")}
              subtitle="SQLAlchemy 2.0 Async – SQLite, PostgreSQL & MariaDB/MySQL"
            />
            <div className="p-5 space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 p-3.5">
                <div className="flex items-center gap-2.5">
                  <Database className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">
                      {tr("Aktiver SQL-Dialekt", "Active SQL Dialect")}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {health
                        ? `BrewForge API v${health.version}`
                        : tr("Verbinde…", "Connecting…")}
                    </div>
                  </div>
                </div>
                {isError ? (
                  <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
                    Offline
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-3 py-1 text-xs font-bold uppercase text-emerald-800 dark:text-emerald-300">
                    {health?.database_dialect ?? "..."}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="/schema/swagger"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
                >
                  OpenAPI / Swagger <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href="/schema/scalar"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
                >
                  Scalar API Docs <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title={tr("Beispieldaten & Datenbank zurücksetzen", "Sample Data & Database Reset")}
              subtitle={tr(
                "Beispiel-Rezepte, Anlagen, Kalender & Rohstoffe optional laden oder komplett leeren",
                "Optionally load sample recipes, equipment, calendar & stock or clear all brew data"
              )}
            />
            <div className="p-5 space-y-4">
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                {tr(
                  "Beim Zurücksetzen bleiben dein Benutzerkonto, deine Moduleinstellungen und dein Brauerei-Profil erhalten.",
                  "Resetting keeps your user account, module toggles, and brewery profile intact."
                )}
              </p>
              {demoFeedback && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                  {demoFeedback}
                </div>
              )}
              <div className="flex flex-wrap gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loadDemo.isPending}
                  onClick={handleLoadDemo}
                >
                  <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />{" "}
                  {tr("Beispieldaten laden", "Load Sample Data")}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={resetDemo.isPending}
                  onClick={handleResetDemo}
                >
                  <RotateCcw className="h-4 w-4" />{" "}
                  {tr("Alle Braudaten löschen", "Delete All Brew Data")}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      <SetupWizardModal open={wizardOpen} onClose={() => setWizardOpen(false)} />
    </div>
  );
}

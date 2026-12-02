import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import {
  Beer,
  BookOpen,
  Calculator,
  Calendar,
  Factory,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Settings,
  Sun,
  Truck,
  Users,
  Wine,
} from "lucide-react";
import { useAppSettings, useBrewery } from "../api/hooks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { useTheme } from "../context/ThemeContext";
import { cn } from "./ui/primitives";
import { SetupWizardModal } from "./SetupWizardModal";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export function Layout({ children }: { children: ReactNode }) {
  const { data: brewery } = useBrewery();
  const { data: appSettings } = useAppSettings();
  const { resolvedTheme, toggleDark } = useTheme();
  const { lang, toggleLang, dict, tr } = useI18n();
  const { status, logout, isReadOnly } = useAuth();
  const [wizardDismissedLocally, setWizardDismissedLocally] = useState(false);

  const navGroups: NavGroup[] = [
    {
      id: "overview",
      label: dict.navGroups.overview,
      items: [
        { to: "/", label: dict.nav.dashboard, icon: LayoutDashboard, end: true },
        { to: "/kalender", label: dict.nav.calendar, icon: Calendar, end: false },
      ],
    },
    {
      id: "brewing",
      label: dict.navGroups.brewing,
      items: [
        { to: "/rezepte", label: dict.nav.recipes, icon: BookOpen, end: false },
        { to: "/sude", label: dict.nav.brews, icon: Beer, end: false },
        { to: "/verkostungen", label: dict.nav.tastings, icon: Wine, end: false },
        { to: "/rechner", label: dict.nav.calculators, icon: Calculator, end: false },
      ],
    },
    {
      id: "inventory",
      label: dict.navGroups.inventory,
      items: [
        { to: "/rohstoffe", label: dict.nav.ingredients, icon: Package, end: false },
        { to: "/lieferanten", label: dict.nav.suppliers, icon: Truck, end: false },
        { to: "/anlagen", label: dict.nav.equipment, icon: Factory, end: false },
      ],
    },
    ...(appSettings?.crm_enabled && !isReadOnly
      ? [
          {
            id: "sales",
            label: dict.navGroups.sales,
            items: [{ to: "/crm", label: dict.nav.crm, icon: Users, end: false }],
          },
        ]
      : []),
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const showWizard = Boolean(
    !isReadOnly && appSettings && !appSettings.wizard_completed && !wizardDismissedLocally
  );
  const logoSrc = brewery?.logo_data_url || "/brewforge-logo.jpg";

  return (
    <div className="flex min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100 print:bg-white print:text-stone-900">
      {/* Grouped palette-driven sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col border-r border-[var(--bf-sidebar-border)] bg-[var(--bf-sidebar-bg)] text-[var(--bf-sidebar-text)] transition-colors print:hidden">
        <div className="flex items-center gap-3 border-b border-[var(--bf-sidebar-border)] px-5 py-4">
          <img
            src={logoSrc}
            alt={brewery?.name || dict.appName}
            className="h-11 w-11 rounded-xl object-cover border border-[var(--bf-sidebar-border)] shadow-xs shrink-0 bg-[var(--bf-sidebar-card)]"
          />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-[var(--bf-sidebar-text)] truncate">
              {brewery?.name || dict.appName}
            </div>
            <div className="text-[11px] font-medium text-[var(--bf-sidebar-muted)] truncate">
              {dict.appSubtitle}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-4 px-3 py-3.5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              <div className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--bf-sidebar-muted)]">
                {group.label}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-[var(--bf-sidebar-active-bg)] text-[var(--bf-sidebar-active-fg)] shadow-xs"
                          : "text-[var(--bf-sidebar-text)]/80 hover:bg-[var(--bf-sidebar-hover)] hover:text-[var(--bf-sidebar-text)]"
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom-left: Settings, Language Switcher, Theme Toggle & Logout */}
        <div className="border-t border-[var(--bf-sidebar-border)] p-3 space-y-1.5">
          <div className="flex items-center gap-1">
            <NavLink
              to="/einstellungen"
              className={({ isActive }) =>
                cn(
                  "flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[var(--bf-sidebar-active-bg)] text-[var(--bf-sidebar-active-fg)] shadow-xs"
                    : "text-[var(--bf-sidebar-text)]/80 hover:bg-[var(--bf-sidebar-hover)] hover:text-[var(--bf-sidebar-text)]"
                )
              }
            >
              <Settings className="h-4 w-4 shrink-0" />
              {dict.nav.settings}
            </NavLink>
            <button
              type="button"
              onClick={toggleLang}
              title={tr("Sprache auf Englisch umschalten", "Switch language to German")}
              className="rounded-lg px-2 py-1.5 text-[11px] font-bold tracking-wider text-[var(--bf-sidebar-muted)] hover:bg-[var(--bf-sidebar-hover)] hover:text-[var(--bf-sidebar-text)] cursor-pointer uppercase"
            >
              {lang}
            </button>
            <button
              type="button"
              onClick={toggleDark}
              title={
                resolvedTheme === "dark"
                  ? tr("Helles Design aktivieren", "Switch to light mode")
                  : tr("Dunkles Design aktivieren", "Switch to dark mode")
              }
              className="rounded-lg p-2 text-[var(--bf-sidebar-muted)] hover:bg-[var(--bf-sidebar-hover)] hover:text-[var(--bf-sidebar-text)] cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          {status?.auth_enabled && status.user && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bf-sidebar-card)] border border-[var(--bf-sidebar-border)] px-3 py-1.5 text-xs">
              <div className="min-w-0">
                <div className="truncate font-medium text-[var(--bf-sidebar-text)]">
                  {status.user.display_name}
                </div>
                <div className="text-[10px] font-semibold text-[var(--bf-sidebar-muted)] truncate">
                  {isReadOnly
                    ? tr("Braugeselle · Nur Lesen", "Apprentice · Read-only")
                    : tr("Braumeister", "Master Brewer")}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                title={dict.common.logout}
                className="inline-flex items-center gap-1 text-[var(--bf-sidebar-muted)] hover:text-rose-500 cursor-pointer shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Nav + Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex md:hidden items-center justify-between border-b border-[var(--bf-sidebar-border)] bg-[var(--bf-sidebar-bg)] text-[var(--bf-sidebar-text)] px-4 py-3 print:hidden">
          <div className="flex items-center gap-2 font-bold">
            <img
              src={logoSrc}
              alt={dict.appName}
              className="h-7 w-7 rounded-lg object-cover border border-[var(--bf-sidebar-border)]"
            />
            {dict.appName}
          </div>
          <nav className="flex items-center gap-1 overflow-x-auto">
            {allNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap",
                    isActive
                      ? "bg-[var(--bf-sidebar-active-bg)] text-[var(--bf-sidebar-active-fg)]"
                      : "text-[var(--bf-sidebar-text)]/80"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={toggleLang}
              className="rounded-md px-1.5 py-1 text-[11px] font-bold uppercase text-[var(--bf-sidebar-muted)]"
              title={tr("Sprache wechseln", "Switch language")}
            >
              {lang}
            </button>
            <button
              type="button"
              onClick={toggleDark}
              className="rounded-md p-1.5 text-[var(--bf-sidebar-muted)]"
              title={tr("Design wechseln", "Toggle theme")}
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <NavLink
              to="/einstellungen"
              className={({ isActive }) =>
                cn(
                  "rounded-md p-1.5",
                  isActive
                    ? "bg-[var(--bf-sidebar-active-bg)] text-[var(--bf-sidebar-active-fg)]"
                    : "text-[var(--bf-sidebar-muted)]"
                )
              }
              title={dict.nav.settings}
            >
              <Settings className="h-4 w-4" />
            </NavLink>
          </nav>
        </header>

        <main className="flex-1 p-4 md:p-7 max-w-[1480px] w-full mx-auto print:p-0 print:max-w-none">
          {isReadOnly && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-2 text-xs text-amber-950 dark:text-amber-200 print:hidden">
              <span>
                <strong>{tr("Braugesellen-Modus (Lesezugriff):", "Apprentice Mode (Read-Only):")}</strong>{" "}
                {tr(
                  "Du kannst alle Braudaten, Rezepte, Sude, Kalender, Verkostungen & Braurechner ansehen. Änderungen sind dem Braumeister vorbehalten (Design, Sprache & eigenes Passwort kannst du in den Einstellungen anpassen).",
                  "You can view brewing data, recipes, brews, calendar, tastings & calculators. Editing is reserved for the Master Brewer (you can customize theme, language & your own password in Settings)."
                )}
              </span>
            </div>
          )}
          {children}
        </main>
      </div>

      <SetupWizardModal open={showWizard} onClose={() => setWizardDismissedLocally(true)} />
    </div>
  );
}

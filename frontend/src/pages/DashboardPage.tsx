import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Beer, Bell, BookOpen, Droplets, Flame, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCalendar, useDashboard } from "../api/hooks";
import { useI18n } from "../context/I18nContext";
import { formatDate, formatNum, statusBadgeStyle } from "../utils/brewing";
import { BeerColorBadge, Card, CardHeader, KpiTile } from "../components/ui/primitives";

export function DashboardPage() {
  const { dict, tr } = useI18n();
  const { data, isLoading, isError } = useDashboard();
  const { data: calendar } = useCalendar();

  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        {tr("Lade Brauübersicht…", "Loading dashboard…")}
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {tr("Backend nicht erreichbar. Starte BrewForge mit", "Backend unreachable. Start BrewForge with")}{" "}
        <code className="font-mono">.\start.ps1</code>.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {dict.nav.dashboard}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {tr(
              "Rezepte, Sude, Braukalender-Erinnerungen, Sudhausausbeute und Lagerwarnungen auf einen Blick.",
              "Recipes, brews, brew calendar reminders, brewhouse efficiency, and inventory alerts at a glance."
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/rezepte"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-4 py-2 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-700"
          >
            <BookOpen className="h-4 w-4 text-amber-600" />
            {dict.nav.recipes} ({data.total_recipes})
          </Link>
          <Link
            to="/sude"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bf-primary)] px-4 py-2 text-sm font-medium text-[var(--bf-primary-fg)] shadow-xs hover:bg-[var(--bf-primary-hover)]"
          >
            <Beer className="h-4 w-4" />
            {dict.nav.brews} ({data.total_brews})
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiTile
          label={tr("Rezepte & Sude", "Recipes & Brews")}
          value={`${data.total_recipes} / ${data.total_brews}`}
          sub={`${data.brews_by_status.gaerung ?? 0} ${tr("Gärung", "fermenting")} · ${data.brews_by_status.reifung ?? 0} ${tr("Reifung", "maturing")} · ${data.brews_by_status.abgefuellt ?? 0} ${tr("abgefüllt", "packaged")}`}
          accent={<Beer className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
        />
        <KpiTile
          label={`${tr("Jahresmenge", "Annual Volume")} ${data.current_year}`}
          value={`${formatNum(data.current_year_brewed_liters, 1)} L`}
          sub={`${data.current_year_brew_count} ${
            data.current_year_brew_count === 1 ? tr("Sud", "brew") : tr("Sude", "brews")
          } ${tr("in", "in")} ${data.current_year}`}
          accent={<Droplets className="h-4 w-4 text-[var(--bf-accent)]" />}
        />
        <KpiTile
          label={tr("Gesamtmenge", "Total Volume")}
          value={`${formatNum(data.total_brewed_liters, 1)} L`}
          sub={`${data.brews_by_status.geplant ?? 0} ${tr("geplant", "planned")}`}
          accent={<Droplets className="h-4 w-4 text-sky-600" />}
        />
        <KpiTile
          label={tr("Ø Sudhausausbeute", "Avg. Efficiency")}
          value={data.avg_efficiency_pct ? `${formatNum(data.avg_efficiency_pct, 1)} %` : "–"}
          sub={tr("aus gemessenen Suden", "from measured brews")}
          accent={<TrendingUp className="h-4 w-4 text-emerald-600" />}
        />
        <KpiTile
          label={tr("Ø Stammwürze / Alkohol", "Avg. OG / ABV")}
          value={data.avg_og_plato ? `${formatNum(data.avg_og_plato, 1)} °P` : "–"}
          sub={data.avg_abv_pct ? `Ø ${formatNum(data.avg_abv_pct, 2)} ${tr("% vol", "% ABV")}` : "–"}
          accent={<Flame className="h-4 w-4 text-[var(--bf-accent)]" />}
        />
      </div>

      {/* Brew Calendar Reminders */}
      {calendar && calendar.active_reminders.length > 0 && (
        <Card className="border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30">
          <div className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Bell className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <div className="font-bold text-amber-950 dark:text-amber-200">
                  {tr("Braukalender-Erinnerung", "Brew Calendar Reminder")}: {calendar.active_reminders[0].title}
                </div>
                <div className="text-stone-600 dark:text-stone-300">
                  {tr("Brau-Start ab", "Brew start from")} {formatDate(calendar.active_reminders[0].date)} ·{" "}
                  {calendar.active_reminders[0].subtitle}
                  {calendar.active_reminders.length > 1
                    ? ` (+${calendar.active_reminders.length - 1} ${tr("weitere", "more")})`
                    : ""}
                </div>
              </div>
            </div>
            <Link
              to="/kalender"
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              {tr("Braukalender öffnen", "Open Brew Calendar")}
            </Link>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title={tr("Sudhausausbeute-Verlauf (Ist vs. Ziel)", "Brewhouse Efficiency Trend (Actual vs. Target)")}
            subtitle={tr(
              "Gemessene Ausbeute in % über die letzten Sude",
              "Measured efficiency in % across recent brews"
            )}
          />
          <div className="p-5 h-72">
            {data.efficiency_history.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-stone-400">
                {tr("Noch keine gemessenen Braudaten vorhanden.", "No measured brew data yet.")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.efficiency_history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="brew_number" tick={{ fontSize: 12 }} />
                  <YAxis domain={[40, 85]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      `${val} %`,
                      name === "efficiency_pct"
                        ? tr("Ist-SHA", "Actual Eff.")
                        : tr("Ziel-SHA", "Target Eff."),
                    ]}
                  />
                  <Bar dataKey="target_efficiency_pct" fill="var(--bf-chart-target)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="efficiency_pct" fill="var(--bf-chart-bar)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title={tr("Niedriger Lagerbestand", "Low Inventory")}
            subtitle={tr("Rohstoffe unter Mindestmenge", "Ingredients below minimum stock")}
            action={
              <Link to="/rohstoffe" className="text-xs font-medium text-amber-700 hover:underline">
                {tr("Lager öffnen", "Open Inventory")}
              </Link>
            }
          />
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {data.low_stock_items.length === 0 ? (
              <div className="p-6 text-center text-sm text-stone-400">
                {tr("Alle Rohstoffe ausreichend vorrätig.", "All ingredients are sufficiently stocked.")}
              </div>
            ) : (
              data.low_stock_items.map((item, idx) => (
                <div
                  key={`${item.category}-${item.name}-${idx}`}
                  className="flex items-center justify-between px-5 py-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    <div className="truncate">
                      <div className="font-medium text-stone-900 dark:text-stone-100 truncate">{item.name}</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">{item.category}</div>
                    </div>
                  </div>
                  <span className="font-semibold text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap">
                    {formatNum(item.stock, item.unit === "kg" ? 2 : 0)} {item.unit}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={tr("Aktuelle Sude", "Recent Brews")}
          action={
            <Link
              to="/sude"
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
            >
              {tr("Alle anzeigen", "View all")} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/60 text-left text-xs font-semibold text-stone-500 dark:text-stone-400">
                <th className="px-5 py-3">{tr("Sud", "Brew")}</th>
                <th className="px-4 py-3">{tr("Status", "Status")}</th>
                <th className="px-4 py-3 text-right">{tr("Menge", "Volume")}</th>
                <th className="px-4 py-3 text-right">{tr("Stammwürze", "OG")}</th>
                <th className="px-4 py-3 text-right">IBU</th>
                <th className="px-4 py-3 text-right">{tr("Alkohol", "ABV")}</th>
                <th className="px-4 py-3">{tr("Farbe", "Color")}</th>
                <th className="px-4 py-3">{tr("Braudatum", "Brew Date")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {data.recent_brews.map((b) => (
                <tr key={b.id} className="hover:bg-amber-50/30 dark:hover:bg-stone-800/50 transition-colors">
                  <td className="px-5 py-3">
                    <Link
                      to={`/sude/${b.id}`}
                      className="font-semibold text-stone-900 dark:text-stone-100 hover:text-amber-700 dark:hover:text-amber-400"
                    >
                      #{b.brew_number} {b.name}
                    </Link>
                    {b.recipe_name && (
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {tr("Rezept", "Recipe")}: {b.recipe_name}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeStyle(
                        b.status
                      )}`}
                    >
                      {dict.status[b.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNum(b.target_volume_l, 1)} L
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNum(b.og_plato, 1)} °P
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNum(b.ibu, 0)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNum(b.abv_pct, 1)} %
                  </td>
                  <td className="px-4 py-3">
                    <BeerColorBadge ebc={b.color_ebc} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-stone-500 tabular-nums">
                    {formatDate(b.brewed_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

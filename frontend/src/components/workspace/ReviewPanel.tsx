import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from "lucide-react";
import type { BrewingReview } from "../../api/types";
import { useI18n } from "../../context/I18nContext";
import { reviewBadgeStyle } from "../../utils/brewing";
import { Card, CardHeader } from "../ui/primitives";

export function ReviewPanel({ review }: { review: BrewingReview }) {
  const { tr } = useI18n();

  return (
    <div className="space-y-5">
      {/* Score Header */}
      <Card>
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 font-bold ${reviewBadgeStyle(
                review.status
              )}`}
            >
              <span className="text-2xl leading-none tabular-nums">{review.score}</span>
              <span className="text-[10px] uppercase tracking-wider">/ 100</span>
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-amber-600" />
                {tr("Brautechnisches Review", "Brewing Review")}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
                {tr(
                  "Automatische Prüfung von Schüttung, Enzymatik, Anlagengrenzen, Wasser-pH, Hopfung, Hefe-Anstellrate und Karbonisierungssicherheit.",
                  "Automatic check of grain bill, diastatic power, equipment limits, mash pH, hopping, yeast pitching rate, and carbonation safety."
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-emerald-800 dark:text-emerald-300">
              {review.ok_count} OK
            </span>
            <span className="rounded-full bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800 px-3 py-1 text-amber-800 dark:text-amber-300">
              {review.hint_count} {tr("Hinweise", "Hints")}
            </span>
            <span className="rounded-full bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 px-3 py-1 text-rose-800 dark:text-rose-300">
              {review.warning_count} {tr("Warnungen", "Warnings")}
            </span>
          </div>
        </div>
      </Card>

      {/* Findings List */}
      <Card>
        <CardHeader title={tr("Prüfergebnisse & Empfehlungen", "Findings & Recommendations")} />
        <div className="divide-y divide-stone-100 dark:divide-stone-800">
          {review.findings.map((f, idx) => (
            <div key={idx} className="flex items-start gap-3.5 px-5 py-4">
              {f.severity === "ok" && (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              )}
              {f.severity === "hinweis" && (
                <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              {f.severity === "warnung" && (
                <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                    {f.category}
                  </span>
                  <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">{f.title}</span>
                </div>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{f.message}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { clsx } from "clsx";
import { Sparkles } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { ebcToHex, isLightEbc } from "../../utils/brewing";
import { extractProfileAttributes } from "../../utils/profileSyntax";

export function cn(...inputs: Array<string | undefined | null | false>) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800 px-5 py-3.5",
        className
      )}
    >
      <div>
        <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">{title}</h3>
        {subtitle && <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
        variant === "primary" &&
          "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)] hover:bg-[var(--bf-primary-hover)] shadow-xs",
        variant === "secondary" &&
          "bg-white text-stone-800 border border-stone-200 hover:bg-stone-50 dark:bg-stone-800 dark:text-stone-100 dark:border-stone-700 dark:hover:bg-stone-700",
        variant === "ghost" &&
          "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100",
        variant === "danger" &&
          "bg-rose-600 text-white hover:bg-rose-700 shadow-xs",
        className
      )}
    />
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500",
        className
      )}
    />
  );
}

export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100",
        className
      )}
    />
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="text-xs font-medium text-stone-600 dark:text-stone-400">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-stone-400 dark:text-stone-500">{hint}</span>}
    </label>
  );
}

export function BeerColorBadge({
  ebc,
  ebcMin,
  ebcMax,
  size = "md",
}: {
  ebc: number;
  ebcMin?: number | null;
  ebcMax?: number | null;
  size?: "sm" | "md";
}) {
  const hasRange =
    ebcMin !== null &&
    ebcMin !== undefined &&
    ebcMax !== null &&
    ebcMax !== undefined &&
    Math.abs(ebcMax - ebcMin) >= 0.5;
  const bg = hasRange
    ? `linear-gradient(90deg, ${ebcToHex(ebcMin!)} 0%, ${ebcToHex(ebcMax!)} 100%)`
    : ebcToHex(ebc);
  const light = isLightEbc(ebc);
  return (
    <span
      style={hasRange ? { background: bg } : { backgroundColor: bg }}
      className={cn(
        "inline-flex items-center justify-center rounded-md border border-black/10 font-semibold tabular-nums whitespace-nowrap",
        light ? "text-stone-900" : "text-amber-50",
        size === "sm" ? "px-1.5 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      )}
      title={
        hasRange
          ? `Bierfarbe: ${ebc.toFixed(1)} EBC (Spanne ${ebcMin!.toFixed(1)}–${ebcMax!.toFixed(1)} EBC)`
          : `Bierfarbe: ${ebc.toFixed(1)} EBC`
      }
    >
      {hasRange ? `${ebcMin!.toFixed(0)}–${ebcMax!.toFixed(0)} EBC` : `${ebc.toFixed(0)} EBC`}
    </span>
  );
}

export function KpiTile({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-xs dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</span>
        {accent}
      </div>
      <div className="mt-1 text-xl font-bold text-stone-900 dark:text-stone-100 tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400 tabular-nums">{sub}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 px-5 py-3.5">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/** Visual indicator badge marking fields that appear on the public/printable Beer Profile. */
export function ProfileFieldBadge({
  label = "Steckbrief",
  title,
}: {
  label?: string;
  title?: string;
}) {
  return (
    <span
      title={title ?? "Erscheint auf dem Bier-Steckbrief"}
      className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300 leading-none align-middle"
    >
      <Sparkles className="h-2.5 w-2.5 shrink-0" />
      {label}
    </span>
  );
}

/** Inline hint + live preview of `[[Text]]` / `[[Label: Value]]` tags extracted for the Beer Profile. */
export function ProfileSyntaxHint({
  text,
  lang = "de",
}: {
  text?: string | null;
  lang?: "de" | "en";
}) {
  const attrs = extractProfileAttributes([text]);
  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
        <ProfileFieldBadge label={lang === "en" ? "Profile Syntax" : "Steckbrief-Syntax"} />
        <span>
          {lang === "en" ? (
            <>
              Wrap highlights in <code className="font-mono text-amber-700 dark:text-amber-300">[[Text]]</code> or{" "}
              <code className="font-mono text-amber-700 dark:text-amber-300">[[Label: Value]]</code> to show them on the Beer Profile.
            </>
          ) : (
            <>
              Markiere besondere Angaben mit{" "}
              <code className="font-mono text-amber-700 dark:text-amber-300">[[Text]]</code> oder{" "}
              <code className="font-mono text-amber-700 dark:text-amber-300">[[Titel: Wert]]</code>, damit sie im Bier-Steckbrief erscheinen.
            </>
          )}
        </span>
      </div>
      {attrs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
            {lang === "en" ? "On Beer Profile:" : "Im Steckbrief:"}
          </span>
          {attrs.map((a, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 rounded-full border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] text-amber-950 dark:text-amber-200"
            >
              {a.label && <strong className="font-bold">{a.label}:</strong>}
              <span>{a.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

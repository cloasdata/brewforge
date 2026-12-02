import type { BrewStatus, Severity } from "../api/types";

export function ebcToHex(ebc: number): string {
  const srm = Math.max(0, ebc / 1.97);
  const stops: Array<[number, string]> = [
    [1, "#FFE699"],
    [2, "#FFD878"],
    [3, "#FFCA5A"],
    [4, "#FFBF42"],
    [6, "#FBB123"],
    [8, "#F8A600"],
    [10, "#E58500"],
    [13, "#CF6900"],
    [17, "#BB5100"],
    [20, "#A63E00"],
    [24, "#8D2A00"],
    [29, "#6E1D00"],
    [35, "#4E1200"],
    [40, "#330B00"],
    [55, "#1A0602"],
  ];

  for (const [limit, hex] of stops) {
    if (srm <= limit) return hex;
  }
  return "#120402";
}

export function isLightEbc(ebc: number): boolean {
  return ebc < 22;
}

function activeLocale(): string {
  if (typeof document !== "undefined" && document.documentElement.lang === "en") {
    return "en-US";
  }
  return "de-DE";
}

export function formatNum(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "–";
  return val.toLocaleString(activeLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString(activeLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function statusBadgeStyle(status: BrewStatus): string {
  switch (status) {
    case "geplant":
      return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800";
    case "brautag":
      return "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/70 dark:text-orange-300 dark:border-orange-800";
    case "gaerung":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800";
    case "reifung":
      return "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-800";
    case "abgefuellt":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800";
    case "verbraucht":
      return "bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700";
  }
}

export function reviewBadgeStyle(status: Severity): string {
  switch (status) {
    case "ok":
      return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800";
    case "hinweis":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800";
    case "warnung":
      return "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800";
  }
}

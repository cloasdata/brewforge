import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ColorPalette = "mono" | "copper" | "nordic" | "bordeaux" | "sage";

export interface PaletteOption {
  id: ColorPalette;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
  swatches: [string, string, string];
  themeColorLight: string;
  themeColorDark: string;
}

export const COLOR_PALETTES: PaletteOption[] = [
  {
    id: "mono",
    label: "Edelstahl Monochrom",
    labelEn: "Stainless Monochrome",
    description: "Neutrales Schwarz/Weiß/Grau – nur echte Bierfarbe (EBC) & Status setzen Akzente.",
    descriptionEn: "Neutral black/white/gray — only real beer color (EBC) & status badges pop.",
    swatches: ["#ffffff", "#18181b", "#d97706"],
    themeColorLight: "#18181b",
    themeColorDark: "#09090b",
  },
  {
    id: "copper",
    label: "Graphit & Kupfer",
    labelEn: "Graphite & Copper",
    description: "Warmes Anthrazit mit sattem Sudhaus-Kupfer – handwerklich & zeitlos.",
    descriptionEn: "Warm charcoal paired with burnished brewhouse copper — timeless & crafted.",
    swatches: ["#18181b", "#b85c29", "#f6f5f2"],
    themeColorLight: "#18181b",
    themeColorDark: "#111114",
  },
  {
    id: "nordic",
    label: "Stahlblau & Malzgold",
    labelEn: "Nordic Steel & Gold",
    description: "Klares Kobalt-/Laborblau auf kühlem Schiefer – modern & technisch.",
    descriptionEn: "Crisp cobalt lab blue on cool slate with malt-gold highlights.",
    swatches: ["#0f172a", "#2563eb", "#d49b27"],
    themeColorLight: "#0f172a",
    themeColorDark: "#090f1d",
  },
  {
    id: "bordeaux",
    label: "Bordeaux & Schiefer",
    labelEn: "Bordeaux & Slate",
    description: "Tiefes Röstmalz-Burgund mit Steingrau – edel wie Fasslager & Starkbier.",
    descriptionEn: "Deep roasted-malt burgundy with stone slate — rich barrel-room feel.",
    swatches: ["#23151a", "#9f1239", "#f8f6f6"],
    themeColorLight: "#23151a",
    themeColorDark: "#140c0f",
  },
  {
    id: "sage",
    label: "Salbei & Kalkstein",
    labelEn: "Sage & Limestone",
    description: "Helle Sidebar im Light-Mode, warmes Pergament & gedecktes Hopfen-Salbei.",
    descriptionEn: "Light sidebar in light mode, warm parchment & soft hop-sage greens.",
    swatches: ["#efede6", "#4a6b4e", "#b5692d"],
    themeColorLight: "#4a6b4e",
    themeColorDark: "#111512",
  },
];

const VALID_PALETTES = new Set<ColorPalette>(["mono", "copper", "nordic", "bordeaux", "sage"]);

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
  toggleDark: () => void;
  palette: ColorPalette;
  setPalette: (palette: ColorPalette) => void;
}

const STORAGE_KEY = "brewforge_theme";
const PALETTE_STORAGE_KEY = "brewforge_palette";

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
    return "system";
  });

  const [palette, setPaletteState] = useState<ColorPalette>(() => {
    const saved = localStorage.getItem(PALETTE_STORAGE_KEY) as ColorPalette | null;
    if (saved && VALID_PALETTES.has(saved)) return saved;
    return "mono";
  });

  const [systemDark, setSystemDark] = useState<boolean>(getSystemDark);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const resolvedTheme: "light" | "dark" =
    mode === "system" ? (systemDark ? "dark" : "light") : mode;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    document.documentElement.setAttribute("data-palette", palette);
    const meta = document.querySelector('meta[name="theme-color"]');
    const info = COLOR_PALETTES.find((p) => p.id === palette);
    if (meta && info) {
      meta.setAttribute("content", resolvedTheme === "dark" ? info.themeColorDark : info.themeColorLight);
    }
  }, [resolvedTheme, palette]);

  const setMode = (next: ThemeMode) => {
    localStorage.setItem(STORAGE_KEY, next);
    setModeState(next);
  };

  const setPalette = (next: ColorPalette) => {
    localStorage.setItem(PALETTE_STORAGE_KEY, next);
    setPaletteState(next);
  };

  const toggleDark = () => {
    setMode(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <ThemeContext.Provider
      value={{ mode, resolvedTheme, setMode, toggleDark, palette, setPalette }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

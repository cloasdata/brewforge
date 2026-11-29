import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { de, type I18nDictionary } from "../i18n/de";
import { en } from "../i18n/en";

export type Language = "de" | "en";

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  dict: I18nDictionary;
  /** Inline bilingual helper: returns German text when `lang === "de"`, English otherwise. */
  tr: (deText: string, enText: string) => string;
}

const STORAGE_KEY = "brewforge_lang";

const I18nContext = createContext<I18nContextValue | null>(null);

function detectInitialLang(): Language {
  if (typeof window === "undefined") return "de";
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === "de" || saved === "en") return saved;
  const nav = (navigator.language || "de").toLowerCase();
  return nav.startsWith("de") ? "de" : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(detectInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    localStorage.setItem(STORAGE_KEY, next);
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: Language = prev === "de" ? "en" : "de";
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const tr = useCallback(
    (deText: string, enText: string) => (lang === "en" ? enText : deText),
    [lang]
  );

  const dict: I18nDictionary = lang === "en" ? en : de;

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, dict, tr }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}

export const de = {
  appName: "BrewForge",
  appSubtitle: "Brau-Workbench",
  navGroups: {
    overview: "Übersicht",
    brewing: "Brauen",
    inventory: "Lager & Anlage",
    sales: "Vertrieb",
  },
  nav: {
    dashboard: "Brauübersicht",
    recipes: "Rezepte",
    brews: "Sude",
    calendar: "Braukalender",
    tastings: "Verkostungen",
    crm: "CRM & Bestellungen",
    ingredients: "Rohstofflager",
    suppliers: "Lieferanten",
    equipment: "Brauanlagen",
    calculators: "Braurechner",
    settings: "Einstellungen",
  },
  common: {
    save: "Speichern",
    saving: "Speichere…",
    cancel: "Abbrechen",
    delete: "Löschen",
    edit: "Bearbeiten",
    open: "Öffnen",
    create: "Anlegen",
    add: "Hinzufügen",
    close: "Schließen",
    print: "Drucken / PDF",
    back: "Zurück",
    search: "Suchen…",
    loading: "Lade…",
    yes: "Ja",
    no: "Nein",
    optional: "optional",
    all: "Alle",
    none: "Keine",
    copied: "Kopiert",
    copy: "Kopieren",
    logout: "Abmelden",
  },
  eventType: {
    fest: "Fest / Feier",
    verkostung: "Verkostung",
    wettbewerb: "Wettbewerb",
    lieferung: "Lieferung / Ausschank",
    sonstiges: "Sonstiges",
  },
  orderStatus: {
    offen: "Offen",
    in_planung: "In Planung",
    gebraut: "Gebraut",
    geliefert: "Geliefert",
    abgeschlossen: "Abgeschlossen",
    storniert: "Storniert",
  },
  customerType: {
    privat: "Privat",
    verein: "Verein / Club",
    gastronomie: "Gastronomie",
    handel: "Handel",
  },
  energySource: {
    strom: "Strom (Elektrisch)",
    fluessiggas: "Flüssiggas (Propan/Butan)",
    festbrennstoff: "Festbrennstoff (Holz/Kohle)",
  },
  status: {
    geplant: "Geplant",
    brautag: "Brautag",
    gaerung: "In Gärung",
    reifung: "In Reifung",
    abgefuellt: "Abgefüllt",
    verbraucht: "Verbraucht",
  },
  ogMode: {
    target_og: "Ziel-Stammwürze (°P & %)",
    free_grain: "Freie Schüttung (kg → °P)",
  },
  ibuMode: {
    target_ibu: "Zielbittere (IBU & %)",
    grams: "Freie Dosierung (g / g pro L)",
  },
  hopStage: {
    vorderwuerze: "Vorderwürze",
    kochen: "Kochen",
    whirlpool: "Whirlpool",
    stopfen: "Stopfen (Dry Hop)",
  },
  miscStage: {
    maischen: "Maischen",
    kochen: "Kochen",
    whirlpool: "Whirlpool",
    gaerung: "Gärung",
    abfuellung: "Abfüllung",
  },
  mashStepType: {
    einmaischen: "Einmaischen",
    temperatur: "Temperaturrast",
    infusion: "Infusion (Zubrühen)",
    dekoktion: "Dekoktion (Teilmaische)",
  },
  waterAgent: {
    milchsaeure_80: "Milchsäure 80 % (ml)",
    braugips: "Braugips CaSO₄ (g)",
    calciumchlorid: "Calciumchlorid CaCl₂ (g)",
    bittersalz: "Bittersalz MgSO₄ (g)",
    natron: "Natron NaHCO₃ (g)",
    kochsalz: "Kochsalz NaCl (g)",
    sauermalz: "Sauermalz (g)",
  },
  waterTarget: {
    gesamt: "Gesamtwasser",
    hauptguss: "Hauptguss",
    nachguss: "Nachguss",
  },
  primingAgent: {
    haushaltszucker: "Haushaltszucker",
    traubenzucker: "Traubenzucker (Dextrose)",
    speise: "Speise",
    zwangskarbonisierung: "Zwangskarbonisierung (CO₂ / Keg)",
  },
  severity: {
    ok: "OK",
    hinweis: "Hinweis",
    warnung: "Warnung",
  },
} as const;

export interface I18nDictionary {
  appName: string;
  appSubtitle: string;
  navGroups: { overview: string; brewing: string; inventory: string; sales: string };
  nav: {
    dashboard: string;
    recipes: string;
    brews: string;
    calendar: string;
    tastings: string;
    crm: string;
    ingredients: string;
    suppliers: string;
    equipment: string;
    calculators: string;
    settings: string;
  };
  common: {
    save: string;
    saving: string;
    cancel: string;
    delete: string;
    edit: string;
    open: string;
    create: string;
    add: string;
    close: string;
    print: string;
    back: string;
    search: string;
    loading: string;
    yes: string;
    no: string;
    optional: string;
    all: string;
    none: string;
    copied: string;
    copy: string;
    logout: string;
  };
  eventType: Record<"fest" | "verkostung" | "wettbewerb" | "lieferung" | "sonstiges", string>;
  orderStatus: Record<
    "offen" | "in_planung" | "gebraut" | "geliefert" | "abgeschlossen" | "storniert",
    string
  >;
  customerType: Record<"privat" | "verein" | "gastronomie" | "handel", string>;
  energySource: Record<"strom" | "fluessiggas" | "festbrennstoff", string>;
  status: Record<"geplant" | "brautag" | "gaerung" | "reifung" | "abgefuellt" | "verbraucht", string>;
  ogMode: Record<"target_og" | "free_grain", string>;
  ibuMode: Record<"target_ibu" | "grams", string>;
  hopStage: Record<"vorderwuerze" | "kochen" | "whirlpool" | "stopfen", string>;
  miscStage: Record<"maischen" | "kochen" | "whirlpool" | "gaerung" | "abfuellung", string>;
  mashStepType: Record<"einmaischen" | "temperatur" | "infusion" | "dekoktion", string>;
  waterAgent: Record<
    "milchsaeure_80" | "braugips" | "calciumchlorid" | "bittersalz" | "natron" | "kochsalz" | "sauermalz",
    string
  >;
  waterTarget: Record<"gesamt" | "hauptguss" | "nachguss", string>;
  primingAgent: Record<"haushaltszucker" | "traubenzucker" | "speise" | "zwangskarbonisierung", string>;
  severity: Record<"ok" | "hinweis" | "warnung", string>;
}

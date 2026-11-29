import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Flame, Printer, Sparkles, Thermometer } from "lucide-react";
import { useBrew, useBrewery, useRecipe } from "../api/hooks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import type { BrewDetail, RecipeDetail } from "../api/types";
import { ebcToHex, formatDate, formatNum } from "../utils/brewing";
import { Button } from "../components/ui/primitives";

function recommendedServingTemp(style: string, yeastTypes: string[], abv: number): string {
  const s = style.toLowerCase();
  const isLager = yeastTypes.some((t) => t.toLowerCase().includes("unterg"));
  if (s.includes("bock") || s.includes("stout") || s.includes("porter") || abv >= 7.0) {
    return "10 – 12 °C";
  }
  if (s.includes("ipa") || s.includes("pale ale") || s.includes("ale")) {
    return "7 – 9 °C";
  }
  if (s.includes("weizen") || s.includes("weißbier") || isLager || s.includes("pils") || s.includes("helles")) {
    return "5 – 7 °C";
  }
  return "6 – 8 °C";
}

function bitternessLabel(
  ibu: number,
  tr: (deText: string, enText: string) => string
): { label: string; pct: number } {
  const pct = Math.max(8, Math.min(100, Math.round((ibu / 80) * 100)));
  if (ibu < 18) return { label: tr("Sehr mild & weich", "Very mild & smooth"), pct };
  if (ibu < 28) return { label: tr("Mild & ausgewogen", "Mild & balanced"), pct };
  if (ibu < 42) return { label: tr("Feinherb & harmonisch", "Crisp & harmonious"), pct };
  if (ibu < 60) return { label: tr("Kräftig hopfenherb", "Assertively hop-bitter"), pct };
  return { label: tr("Intensiv bitter", "Intensely bitter"), pct };
}

function carbonationLabel(
  co2: number,
  tr: (deText: string, enText: string) => string
): string {
  if (co2 < 4.2) return tr("Sanft & cremig", "Soft & creamy");
  if (co2 < 5.3) return tr("Feinperlig & ausgewogen", "Fine-beaded & balanced");
  if (co2 < 6.2) return tr("Lebendig & frisch", "Lively & crisp");
  return tr("Sehr spritzig", "Very sparkling");
}

export function BeerProfilePage({ mode }: { mode: "brew" | "recipe" }) {
  const { id } = useParams();
  const numId = Number(id);
  const { status } = useAuth();
  const { tr } = useI18n();
  const { data: brewery } = useBrewery();
  const brewQuery = useBrew(mode === "brew" ? numId : 0);
  const recipeQuery = useRecipe(mode === "recipe" ? numId : 0);

  const entity: BrewDetail | RecipeDetail | undefined =
    mode === "brew" ? brewQuery.data : recipeQuery.data;
  const isLoading = mode === "brew" ? brewQuery.isLoading : recipeQuery.isLoading;

  if (isLoading || !entity) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        {tr("Lade Bier-Steckbrief…", "Loading beer profile…")}
      </div>
    );
  }

  const calc = entity.calculations;
  const isBrew = mode === "brew";
  const brew = isBrew ? (entity as BrewDetail) : null;
  const recipe = !isBrew ? (entity as RecipeDetail) : null;

  const abv = calc.actual_abv_pct ?? calc.expected_abv_pct;
  const og = calc.actual_og_plato ?? calc.og_plato;
  const ibu = calc.total_ibu;
  const bitter = bitternessLabel(ibu, tr);
  const carbLabel = carbonationLabel(entity.target_co2_g_l, tr);
  const servingTemp = recommendedServingTemp(
    entity.style,
    entity.yeasts.map((y) => y.yeast_type),
    abv
  );

  // Derive aroma profile without revealing recipe quantities
  const aromaSet = new Set<string>();
  entity.hops.forEach((h) => {
    if (h.aroma_notes) {
      h.aroma_notes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((tag) => aromaSet.add(tag));
    }
  });
  if (entity.malts.some((m) => m.category === "Karamellmalz")) {
    aromaSet.add(tr("Feine Karamellnote", "Subtle Caramel Notes"));
  }
  if (entity.malts.some((m) => m.category === "Röstmalz")) {
    aromaSet.add(tr("Röst- & Kaffeeanklänge", "Roast & Coffee Hints"));
  }
  if (entity.malts.some((m) => m.name.toLowerCase().includes("weizen"))) {
    aromaSet.add(tr("Samtiges Weizenmundgefühl", "Silky Wheat Mouthfeel"));
  }
  if (entity.hops.some((h) => h.addition_stage === "stopfen")) {
    aromaSet.add(tr("Kaltgehopft (Dry Hopped)", "Dry Hopped"));
  }
  const aromaTags = Array.from(aromaSet).slice(0, 8);

  const colorGrad = `linear-gradient(135deg, ${ebcToHex(calc.color_ebc_min)} 0%, ${ebcToHex(
    calc.color_ebc
  )} 50%, ${ebcToHex(calc.color_ebc_max)} 100%)`;

  const descriptionText =
    (brew?.tasting_notes || recipe?.description || "").trim() ||
    tr(
      `Handwerklich gebrautes ${entity.style || "Bier"} mit ${bitter.label.toLowerCase()}er Hopfenbittere und ${carbLabel.toLowerCase()}er Rezenz.`,
      `Craft-brewed ${entity.style || "beer"} with ${bitter.label.toLowerCase()} hop bitterness and ${carbLabel.toLowerCase()} carbonation.`
    );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex items-center justify-between print:hidden">
        <Link
          to={isBrew ? `/sude/${entity.id}` : `/rezepte/${entity.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" /> {tr("Zurück zu", "Back to")} {entity.name}
        </Link>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" />{" "}
          {tr("Steckbrief drucken / als PDF speichern", "Print Profile / Save as PDF")}
        </Button>
      </div>

      {/* Elegant tasting / beer profile card (without recipe secrets) */}
      <article className="mx-auto max-w-[185mm] overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-md print:shadow-none print:border-stone-300">
        {/* Color bar matching actual beer color */}
        <div style={{ background: colorGrad }} className="h-5 w-full" />

        <div className="p-8 sm:p-10 space-y-7">
          {/* Brewery Header */}
          <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-5">
            <div className="flex items-center gap-3.5">
              {brewery?.logo_data_url ? (
                <img
                  src={brewery.logo_data_url}
                  alt={brewery.name}
                  className="h-14 w-14 rounded-2xl object-contain border border-stone-200 bg-stone-50 p-1"
                />
              ) : (
                <img
                  src="/brewforge-logo.jpg"
                  alt="BrewForge"
                  className="h-14 w-14 rounded-2xl object-cover border border-[#c86b2d]/40"
                />
              )}
              <div>
                <div className="text-sm font-extrabold uppercase tracking-widest text-amber-800">
                  {brewery?.name || tr("Hausbrauerei", "Home Brewery")}
                </div>
                <div className="text-xs text-stone-500">
                  {[brewery?.tagline, brewery?.location].filter(Boolean).join(" · ")}
                </div>
              </div>
            </div>
            <div className="text-right text-xs text-stone-500">
              <div className="font-bold uppercase tracking-wider text-stone-700">
                {tr("Bier-Steckbrief", "Beer Profile")}
              </div>
              {brew && <div>{tr(`Sud #${brew.brew_number}`, `Batch #${brew.brew_number}`)}</div>}
              {brew?.bottled_at && (
                <div>
                  {tr("Abgefüllt:", "Bottled:")} {formatDate(brew.bottled_at)}
                </div>
              )}
            </div>
          </div>

          {/* Hero: Label + Beer Name + Character */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            {entity.label_image_url && (
              <div className="sm:col-span-4 flex justify-center">
                <img
                  src={entity.label_image_url}
                  alt={entity.name}
                  className="max-h-52 w-full rounded-2xl border border-stone-200 object-contain bg-stone-50 p-2 shadow-xs"
                />
              </div>
            )}
            <div className={entity.label_image_url ? "sm:col-span-8 space-y-3" : "sm:col-span-12 space-y-3"}>
              <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-900">
                {entity.style || "Craft Beer"}
              </span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-stone-900">
                {entity.name}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-stone-600">
                {descriptionText}
              </p>
            </div>
          </div>

          {/* Tasting Metrics (without recipe details) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                {tr("Alkohol", "Alcohol")}
              </div>
              <div className="mt-1 text-2xl font-black text-stone-900 tabular-nums">
                {formatNum(abv, 1)} %
              </div>
              <div className="text-[11px] text-stone-500">{tr("vol.", "ABV")}</div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                {tr("Stammwürze", "Original Gravity")}
              </div>
              <div className="mt-1 text-2xl font-black text-stone-900 tabular-nums">
                {formatNum(og, 1)} °P
              </div>
              <div className="text-[11px] text-stone-500">
                ~{formatNum(calc.expected_kcal_per_100ml, 0)} kcal / 100 ml
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                {tr("Bittere", "Bitterness")}
              </div>
              <div className="mt-1 text-2xl font-black text-emerald-800 tabular-nums">
                {formatNum(ibu, 0)} IBU
              </div>
              <div className="text-[11px] text-stone-500">{bitter.label}</div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                {tr("Trinktemperatur", "Serving Temp")}
              </div>
              <div className="mt-1 text-xl font-black text-sky-900 flex items-center justify-center gap-1">
                <Thermometer className="h-5 w-5 text-sky-600" />
                {servingTemp}
              </div>
              <div className="text-[11px] text-stone-500">{carbLabel}</div>
            </div>
          </div>

          {/* Visual Sensory Bars: Beer Color & Bitterness */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 rounded-2xl border border-stone-200 p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
                <span>{tr("Bierfarbe im Glas", "Beer Color in Glass")}</span>
                <span className="tabular-nums text-stone-500">
                  {calc.color_ebc_max - calc.color_ebc_min >= 1
                    ? `${formatNum(calc.color_ebc_min, 0)}–${formatNum(calc.color_ebc_max, 0)} EBC`
                    : `${formatNum(calc.color_ebc, 0)} EBC`}
                </span>
              </div>
              <div
                style={{ background: colorGrad }}
                className="h-6 w-full rounded-full border border-black/10 shadow-inner"
              />
              <div className="flex justify-between text-[10px] text-stone-400">
                <span>{tr("Hellgold", "Pale Gold")}</span>
                <span>{tr("Bernstein", "Amber")}</span>
                <span>{tr("Kupfer", "Copper")}</span>
                <span>{tr("Tiefschwarz", "Pitch Black")}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
                <span className="flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-emerald-600" />
                  {tr("Bittere-Eindruck", "Bitterness Impression")}
                </span>
                <span className="text-emerald-800">{bitter.label}</span>
              </div>
              <div className="h-6 w-full rounded-full bg-stone-100 p-1">
                <div
                  style={{ width: `${bitter.pct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-600"
                />
              </div>
              <div className="flex justify-between text-[10px] text-stone-400">
                <span>{tr("Mild", "Mild")}</span>
                <span>{tr("Ausgewogen", "Balanced")}</span>
                <span>{tr("Feinherb", "Crisp")}</span>
                <span>{tr("Kräftig bitter", "Boldly Bitter")}</span>
              </div>
            </div>
          </div>

          {/* Aroma Profile & Character */}
          {aromaTags.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                {tr("Aromaprofil & Charakter", "Aroma Profile & Character")}
              </div>
              <div className="flex flex-wrap gap-2">
                {aromaTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-amber-200 bg-amber-50/80 px-3.5 py-1 text-xs font-semibold text-amber-950"
                  >
                    {tag}
                  </span>
                ))}
                {calc.water_chemistry && (
                  <span className="rounded-full border border-sky-200 bg-sky-50/80 px-3.5 py-1 text-xs font-semibold text-sky-900">
                    {calc.water_chemistry.balance_label}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Footer incl. optional QR code for brews */}
          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-4 text-[11px] text-stone-400">
            <div className="space-y-0.5">
              <div>
                {tr("Gebraut von", "Brewed by")}{" "}
                {brewery?.brewer_name || brewery?.name || tr("Hausbrauerei", "Home Brewery")}
                {brewery?.location ? ` · ${brewery.location}` : ""}
              </div>
              <div>
                {tr(
                  "Zutaten: Brauwasser, Gersten-/Weizenmalz, Hopfen, Hefe · Unfiltriert & handwerklich gebraut",
                  "Ingredients: Brewing water, barley/wheat malt, hops, yeast · Unfiltered & craft-brewed"
                )}
              </div>
            </div>
            {brew?.is_public_profile && brew.public_token && (
              <div className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white p-2">
                <QRCodeSVG
                  value={`${status?.public_base_url?.replace(/\/$/, "") || window.location.origin}/p/${brew.public_token}`}
                  size={54}
                  level="M"
                />
                <div className="text-[10px] leading-tight text-stone-500">
                  <div className="font-bold text-stone-700">
                    {tr("Digitaler Steckbrief", "Digital Profile")}
                  </div>
                  <div>{tr("Scannen zum Teilen", "Scan to share")}</div>
                </div>
              </div>
            )}
          </footer>
        </div>
      </article>
    </div>
  );
}

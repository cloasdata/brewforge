import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Printer, Scissors } from "lucide-react";
import { useBrewery, useTastings } from "../api/hooks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatDate } from "../utils/brewing";
import { Button } from "../components/ui/primitives";

const OFF_FLAVOR_ITEMS: Array<{ de: string; en: string }> = [
  { de: "Diacetyl (Butter)", en: "Diacetyl (Butter)" },
  { de: "DMS (Mais)", en: "DMS (Corn)" },
  { de: "Oxidation (Pappe)", en: "Oxidation (Cardboard)" },
  { de: "Grüner Apfel", en: "Green Apple" },
  { de: "Lösungsmittel", en: "Solvent" },
  { de: "Sauer / Infektion", en: "Sour / Infection" },
  { de: "Lichtgeschmack", en: "Lightstruck" },
];

function RatingCircles({ max }: { max: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: max }, (_, idx) => idx + 1).map((n) => (
        <span
          key={n}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-stone-400 text-[11px] font-semibold text-stone-700"
        >
          {n}
        </span>
      ))}
    </div>
  );
}

export function TastingBallotsPage() {
  const { id } = useParams();
  const { lang, tr } = useI18n();
  const { data: sessions = [], isLoading } = useTastings();
  const { data: brewery } = useBrewery();
  const { status } = useAuth();
  const [ballotCount, setBallotCount] = useState<2 | 4>(2);

  const session = sessions.find((s) => String(s.id) === id);

  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        {tr("Lade Verkostungszettel…", "Loading tasting ballots…")}
      </div>
    );
  }

  if (!session) {
    return (
      <div className="py-12 text-center space-y-3">
        <div className="text-sm text-stone-600">
          {tr("Verkostung nicht gefunden.", "Tasting session not found.")}
        </div>
        <Link to="/verkostungen" className="text-sm font-medium text-teal-700 hover:underline">
          {tr("Zurück zu den Verkostungen", "Back to Tastings")}
        </Link>
      </div>
    );
  }

  const baseUrl = (status?.public_base_url || window.location.origin).replace(/\/$/, "");
  const publicUrl = `${baseUrl}/t/${session.public_token}`;
  const uniqueSampleCodes = Array.from(
    new Set(session.entries.map((e) => e.sample_code.trim()).filter(Boolean))
  );

  // Group ballots into pages of 2 (2 A5-landscape tasting ballots per A4 sheet)
  const sheets = Array.from({ length: ballotCount / 2 }, (_, sheetIdx) => [
    sheetIdx * 2,
    sheetIdx * 2 + 1,
  ]);

  return (
    <div className="space-y-5">
      {/* Toolbar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/verkostungen"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100"
        >
          <ArrowLeft className="h-4 w-4" /> {tr("Zurück zu Verkostungen", "Back to Tastings")}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-0.5 text-xs">
            {([2, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setBallotCount(cnt)}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  ballotCount === cnt
                    ? "bg-[var(--bf-primary)] text-[var(--bf-primary-fg)]"
                    : "text-stone-600 dark:text-stone-300"
                }`}
              >
                {tr(
                  `${cnt} Zettel (${cnt / 2} A4-Blatt)`,
                  `${cnt} Ballots (${cnt / 2} A4 ${cnt / 2 === 1 ? "sheet" : "sheets"})`
                )}
              </button>
            ))}
          </div>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> {tr("Zettel drucken / PDF", "Print Ballots / PDF")}
          </Button>
        </div>
      </div>

      {/* Printable A4 Sheets (always light paper design) */}
      <div className="space-y-6 print:space-y-0">
        {sheets.map((pair, sheetIdx) => (
          <div
            key={sheetIdx}
            className="mx-auto max-w-[200mm] rounded-2xl border border-stone-200 bg-white text-stone-900 shadow-sm print:shadow-none print:border-0 print:rounded-none print:break-after-page overflow-hidden"
          >
            {pair.map((ballotIdx, pos) => (
              <div key={ballotIdx}>
                {pos === 1 && (
                  <div className="flex items-center gap-2 border-y border-dashed border-stone-400 bg-stone-50/70 px-6 py-1 text-[10px] text-stone-500">
                    <Scissors className="h-3 w-3" />
                    <span>
                      {tr(
                        `Hier ausschneiden · Bewertungszettel #${ballotIdx + 1}`,
                        `Cut here · Tasting Ballot #${ballotIdx + 1}`
                      )}
                    </span>
                  </div>
                )}
                <section className="p-6 space-y-4">
                  {/* Ballot Header */}
                  <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={brewery?.logo_data_url || "/brewforge-logo.jpg"}
                        alt={brewery?.name || "BrewForge"}
                        className="h-11 w-11 rounded-xl object-contain border border-stone-200 bg-stone-50 p-0.5"
                      />
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-teal-800">
                          {brewery?.name || tr("Hausbrauerei", "Home Brewery")} ·{" "}
                          {tr("Verkostungszettel", "Tasting Ballot")}
                          {session.is_blind ? tr(" (Blindverkostung)", " (Blind Tasting)") : ""}
                        </div>
                        <h2 className="text-lg font-extrabold text-stone-900 leading-tight">
                          {session.title}
                        </h2>
                        <div className="text-[11px] text-stone-500">
                          {formatDate(session.tasted_at)}
                          {session.location ? ` · ${session.location}` : ""}
                        </div>
                      </div>
                    </div>

                    {session.allow_public_submissions && (
                      <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-1.5 shrink-0">
                        <QRCodeSVG value={publicUrl} size={48} level="M" />
                        <div className="text-[9px] leading-tight text-stone-600 max-w-[26mm]">
                          <strong className="block text-stone-900">
                            {tr("Oder digital:", "Or digitally:")}
                          </strong>
                          {tr(
                            "QR scannen & direkt am Handy bewerten",
                            "Scan QR & rate on your phone"
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sample & Taster Fields */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-stone-700">
                        {tr("Proben-Code / Bier:", "Sample Code / Beer:")}
                      </div>
                      {uniqueSampleCodes.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {uniqueSampleCodes.slice(0, 6).map((code) => (
                            <span
                              key={code}
                              className="inline-flex items-center gap-1 rounded border border-stone-400 px-2 py-0.5 text-[11px] font-semibold"
                            >
                              <span className="inline-block h-2.5 w-2.5 rounded-xs border border-stone-500" />
                              {code}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="h-6 border-b border-stone-400" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-stone-700">
                        {tr("Name / Kürzel:", "Name / Initials:")}
                      </div>
                      <div className="h-6 border-b border-stone-400" />
                    </div>
                  </div>

                  {/* Rating Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 rounded-xl border border-stone-200 bg-stone-50/50 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-800">
                        {tr("Optik & Schaum", "Appearance & Foam")}
                      </span>
                      <RatingCircles max={5} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-800">
                        {tr("Geruch & Aroma", "Aroma & Nose")}
                      </span>
                      <RatingCircles max={5} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-800">
                        {tr("Geschmack", "Flavor")}
                      </span>
                      <RatingCircles max={5} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-800">
                        {tr("Mundgefühl", "Mouthfeel")}
                      </span>
                      <RatingCircles max={5} />
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-2.5">
                      <span className="font-bold text-stone-900">
                        {tr("Gesamteindruck (1–10):", "Overall Impression (1–10):")}
                      </span>
                      <RatingCircles max={10} />
                    </div>
                  </div>

                  {/* Off-Flavors + Notes */}
                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-stone-700">
                        {tr("Fehlaromen:", "Off-Flavors:")}
                      </span>
                      {OFF_FLAVOR_ITEMS.map((tag) => (
                        <span
                          key={tag.de}
                          className="inline-flex items-center gap-1 text-[11px] text-stone-700"
                        >
                          <span className="inline-block h-2.5 w-2.5 rounded-xs border border-stone-500" />
                          {lang === "en" ? tag.en : tag.de}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <span className="font-semibold text-stone-700">
                          {tr("Aromaeindrücke:", "Aroma Notes:")}
                        </span>
                        <div className="mt-4 border-b border-stone-400" />
                      </div>
                      <div>
                        <span className="font-semibold text-stone-700">
                          {tr("Kommentar / Notizen:", "Comments / Notes:")}
                        </span>
                        <div className="mt-4 border-b border-stone-400" />
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

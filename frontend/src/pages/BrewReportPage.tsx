import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Printer, Sparkles } from "lucide-react";
import { useBrew, useBrewery } from "../api/hooks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { formatDate, formatNum } from "../utils/brewing";
import { BeerColorBadge, Button } from "../components/ui/primitives";

export function BrewReportPage() {
  const { dict, tr } = useI18n();
  const { id } = useParams();
  const { status } = useAuth();
  const { data: brew, isLoading } = useBrew(Number(id));
  const { data: brewery } = useBrewery();

  if (isLoading || !brew) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        {tr("Lade Sudbericht…", "Loading brew sheet…")}
      </div>
    );
  }

  const calc = brew.calculations;
  const wb = calc.water_balance;
  const wc = calc.water_chemistry;
  const carb = calc.carbonation;
  const live = calc.brew_day_live;
  const hasDecoction = calc.mash_schedule.some((s) => s.step_type === "dekoktion");
  const mashWaterPt = calc.volume_timeline.find((p) => p.phase === "hauptguss");
  const preBoilPt = calc.volume_timeline.find((p) => p.phase === "pfannevoll");
  const postBoilPt = calc.volume_timeline.find((p) => p.phase === "kochende");

  const decoctionFormLabel = (form: string | undefined) => {
    if (form === "duennmaische") return tr("Dünnmaische", "Thin Mash");
    if (form === "laeutermaische") return tr("Läutermaische", "Liquid Mash");
    return tr("Dickmaische", "Thick Mash");
  };

  return (
    <div className="space-y-4">
      {/* Toolbar (hidden when printing) */}
      <div className="flex items-center justify-between print:hidden">
        <Link
          to={`/sude/${brew.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" /> {tr("Zurück zum Sud", "Back to Brew")} #{brew.brew_number}
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to={`/sude/${brew.id}/steckbrief`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-600" /> {tr("Bier-Steckbrief", "Beer Profile")}
          </Link>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> {tr("Als PDF speichern / Drucken", "Save as PDF / Print")}
          </Button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <article className="mx-auto max-w-[210mm] rounded-xl border border-stone-200 bg-white p-8 shadow-sm print:border-0 print:shadow-none print:p-0 text-stone-900 space-y-6">
        {/* Header */}
        <header className="flex items-start justify-between border-b-2 border-stone-900 pb-4">
          <div className="flex items-center gap-3.5">
            <img
              src={brew.label_image_url || brewery?.logo_data_url || "/brewforge-logo.jpg"}
              alt={brew.name}
              className="h-14 w-14 rounded-xl object-contain border border-stone-200 p-1"
            />
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-700">
                {brewery?.name || "BrewForge"} · {tr("Sudbericht", "Brew Sheet")} #{brew.brew_number}
              </div>
              <h1 className="text-2xl font-extrabold mt-0.5">{brew.name}</h1>
              <p className="text-sm text-stone-600">
                {brew.style || tr("Eigenkreation", "House Creation")} · {tr("Status", "Status")}:{" "}
                {dict.status[brew.status]} · {tr("Braudatum", "Brew Date")}:{" "}
                {formatDate(brew.brewed_at)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-right">
            <div className="space-y-1">
              <BeerColorBadge
                ebc={calc.color_ebc}
                ebcMin={calc.color_ebc_min}
                ebcMax={calc.color_ebc_max}
              />
              <div className="text-xs text-stone-500">
                {tr("Review-Score", "Review Score")}: <strong>{calc.review.score}/100</strong>
              </div>
            </div>
            {brew.is_public_profile && brew.public_token && (
              <div className="rounded-lg border border-stone-200 bg-white p-1">
                <QRCodeSVG
                  value={`${status?.public_base_url?.replace(/\/$/, "") || window.location.origin}/p/${brew.public_token}${brew.rating_qr_key ? `?qr=${encodeURIComponent(brew.rating_qr_key)}` : ""}`}
                  size={52}
                  level="M"
                />
              </div>
            )}
          </div>
        </header>

        {/* Metrics Bar */}
        <section className="grid grid-cols-6 gap-2 rounded-lg border border-stone-200 bg-stone-50 p-3 text-center text-xs">
          <div>
            <div className="text-stone-500">{tr("Ausschlag", "Batch Vol.")}</div>
            <div className="font-bold text-sm tabular-nums">{formatNum(brew.target_volume_l, 1)} L</div>
          </div>
          <div>
            <div className="text-stone-500">{tr("Stammwürze", "OG")}</div>
            <div className="font-bold text-sm tabular-nums">{formatNum(calc.og_plato, 1)} °P</div>
          </div>
          <div>
            <div className="text-stone-500">{tr("Bittere", "Bitterness")}</div>
            <div className="font-bold text-sm tabular-nums">{formatNum(calc.total_ibu, 0)} IBU</div>
          </div>
          <div>
            <div className="text-stone-500">{tr("Alkohol", "ABV")}</div>
            <div className="font-bold text-sm tabular-nums">
              {formatNum(calc.actual_abv_pct ?? calc.expected_abv_pct, 2)} %
            </div>
          </div>
          <div>
            <div className="text-stone-500">{tr("Kochzeit", "Boil Time")}</div>
            <div className="font-bold text-sm tabular-nums">{brew.boil_time_min} min</div>
          </div>
          <div>
            <div className="text-stone-500">{tr("Ziel-CO₂", "Target CO₂")}</div>
            <div className="font-bold text-sm tabular-nums">{formatNum(brew.target_co2_g_l, 1)} g/L</div>
          </div>
        </section>

        {/* Water Balance & Grain Bill */}
        <section className="grid grid-cols-2 gap-6">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 pb-1 mb-2">
              {tr("Schüttung", "Grain Bill")} ({tr("Gesamt", "Total")}: {formatNum(calc.total_grain_kg, 2)} kg)
            </h2>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-100">
                  <th className="py-1">{tr("Malz", "Malt")}</th>
                  <th className="py-1 text-right">{tr("Anteil", "Share")}</th>
                  <th className="py-1 text-right">{tr("Menge", "Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {calc.malts.map((m, idx) => (
                  <tr key={idx}>
                    <td className="py-1 font-medium">{m.name}</td>
                    <td className="py-1 text-right tabular-nums">{formatNum(m.share_pct, 1)} %</td>
                    <td className="py-1 text-right font-bold tabular-nums">
                      {formatNum(m.amount_kg, 2)} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 pb-1 mb-2">
              {tr("Wasserbilanz & Aufbereitung", "Water Balance & Chemistry")}
            </h2>
            <dl className="grid grid-cols-2 gap-y-1 text-xs">
              <dt className="text-stone-600">
                {tr("Hauptguss (Einmaischtemp.", "Mash water (strike temp.")} {formatNum(wb.strike_temp_c, 1)} °C):
              </dt>
              <dd className="text-right font-bold tabular-nums">
                {formatNum(wb.mash_water_l, 1)} L
                {mashWaterPt?.fill_height_cm != null ? ` (${formatNum(mashWaterPt.fill_height_cm, 1)} cm)` : ""}
              </dd>
              <dt className="text-stone-600">
                {tr("Vorlagewasser (Läuterbottich):", "Underlet water (lauter tun):")}
              </dt>
              <dd className="text-right font-bold tabular-nums">{formatNum(wb.underlet_water_l, 1)} L</dd>
              <dt className="text-stone-600">{tr("Nachguss (~78 °C):", "Sparge water (~78 °C):")}</dt>
              <dd className="text-right font-bold tabular-nums">{formatNum(wb.sparge_water_l, 1)} L</dd>
              <dt className="text-stone-600">
                {tr("Gesamtwasser / Pfannevoll:", "Total water / Pre-boil:")}
              </dt>
              <dd className="text-right font-semibold tabular-nums">
                {formatNum(wb.total_water_l, 1)} L / {formatNum(wb.pre_boil_volume_l, 1)} L
                {preBoilPt?.fill_height_cm != null ? ` (${formatNum(preBoilPt.fill_height_cm, 1)} cm)` : ""}
              </dd>
              {postBoilPt?.fill_height_cm != null && (
                <>
                  <dt className="text-stone-600">
                    {tr("Peil-Soll Kochende (heiß):", "Target Post-Boil Gauge (hot):")}
                  </dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {formatNum(postBoilPt.volume_l, 1)} L · {formatNum(postBoilPt.fill_height_cm, 1)} cm
                    {postBoilPt.rim_distance_cm != null
                      ? ` (${tr("Rand", "Rim")} ${formatNum(postBoilPt.rim_distance_cm, 1)} cm)`
                      : ""}
                  </dd>
                </>
              )}
              {wc && (
                <>
                  <dt className="text-stone-600">
                    {tr("Restalkalität / gesch. pH:", "Residual alkalinity / est. pH:")}
                  </dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {formatNum(wc.residual_alkalinity_dh, 1)} °dH · pH {formatNum(wc.estimated_mash_ph, 2)}
                  </dd>
                </>
              )}
            </dl>
            {calc.water_additions_effective.length > 0 && (
              <div className="mt-2 pt-2 border-t border-stone-100 text-xs">
                <strong>{tr("Zugaben:", "Additions:")}</strong>{" "}
                {calc.water_additions_effective
                  .map(
                    (w) =>
                      `${dict.waterAgent[w.agent].split(" (")[0]}: ${formatNum(w.effective_amount, 1)} ${
                        w.agent === "milchsaeure_80" ? "ml" : "g"
                      }`
                  )
                  .join(" · ")}
              </div>
            )}
          </div>
        </section>

        {/* Mash Schedule */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 pb-1 mb-2">
            {tr("Maischplan", "Mash Schedule")} ({tr("Gesamtdauer ca.", "Total duration approx.")}{" "}
            {calc.total_mash_time_min} min{hasDecoction ? ` · ${tr("Dekoktionsverfahren", "Decoction")}` : ""})
          </h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-stone-500 border-b border-stone-100">
                <th className="py-1 w-6">☐</th>
                <th className="py-1">{tr("Hauptmaische / Rast", "Main Mash / Rest")}</th>
                <th className="py-1">{tr("Typ", "Type")}</th>
                <th className="py-1 text-right">{tr("Temperatur", "Temp.")}</th>
                <th className="py-1 text-right">{tr("Dauer", "Duration")}</th>
                {hasDecoction && (
                  <th className="py-1 pl-3">{tr("Teilmaische (Dekoktion)", "Partial Mash (Decoction)")}</th>
                )}
                <th className="py-1 pl-2">{tr("Details / Notiz", "Details / Notes")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {calc.mash_schedule.map((s, idx) => (
                <tr key={idx}>
                  <td className="py-1.5 align-top">☐</td>
                  <td className="py-1.5 align-top font-semibold">
                    <div>{s.name}</div>
                    {s.step_type === "dekoktion" && s.main_mash_remaining_l != null && (
                      <div className="text-[10px] font-normal text-stone-500 tabular-nums">
                        {tr("Restmaische", "Holding")}: {formatNum(s.main_mash_remaining_l, 1)} L @{" "}
                        {formatNum(s.main_mash_hold_temp_c ?? s.temp_c, 0)} °C (~{s.main_mash_hold_min ?? s.ramp_min}′)
                      </div>
                    )}
                  </td>
                  <td className="py-1.5 align-top">{dict.mashStepType[s.step_type]}</td>
                  <td className="py-1.5 align-top text-right font-bold tabular-nums">
                    {formatNum(s.temp_c, 1)} °C
                  </td>
                  <td className="py-1.5 align-top text-right tabular-nums">{s.duration_min} min</td>
                  {hasDecoction && (
                    <td className="py-1.5 pl-3 align-top text-stone-700 tabular-nums">
                      {s.step_type === "dekoktion" && s.decoction_volume_l ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold">
                            {decoctionFormLabel(s.decoction_form)}: {formatNum(s.decoction_volume_l, 1)} L (
                            {formatNum(s.decoction_share_pct ?? 0, 0)} %)
                          </div>
                          <div className="text-[10px] text-stone-600">
                            {s.decoction_rest_min && s.decoction_rest_temp_c
                              ? `${tr("Rast", "Rest")} ${formatNum(s.decoction_rest_temp_c, 0)} °C / ${s.decoction_rest_min} min · `
                              : ""}
                            {tr("Kochen", "Boil")} {s.decoction_boil_min ?? 15} min (100 °C)
                          </div>
                        </div>
                      ) : (
                        <span className="text-stone-400">–</span>
                      )}
                    </td>
                  )}
                  <td className="py-1.5 pl-2 align-top text-stone-600">
                    {s.infusion_water_l
                      ? `+${formatNum(s.infusion_water_l, 1)} L ${tr("Zubrühen", "infusion")} · `
                      : ""}
                    {s.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Hops & Yeast */}
        <section className="grid grid-cols-2 gap-6">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 pb-1 mb-2">
              {tr("Hopfengaben", "Hop Additions")} ({formatNum(calc.total_hop_g, 0)} g · {formatNum(calc.total_ibu, 1)} IBU)
            </h2>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-100">
                  <th className="py-1 w-5">☐</th>
                  <th className="py-1">{tr("Hopfen", "Hop")}</th>
                  <th className="py-1">{tr("Gabe", "Addition")}</th>
                  <th className="py-1 text-right">{tr("Menge", "Amount")}</th>
                  <th className="py-1 text-right">IBU</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {brew.hops.map((h, idx) => {
                  const ch = calc.hops[idx];
                  return (
                    <tr key={idx}>
                      <td className="py-1">☐</td>
                      <td className="py-1 font-medium">
                        {h.name} ({formatNum(h.alpha_acid_pct, 1)} %)
                      </td>
                      <td className="py-1">
                        {dict.hopStage[h.addition_stage]}
                        {h.addition_stage === "kochen" ? ` ${h.boil_time_min}'` : ""}
                      </td>
                      <td className="py-1 text-right font-bold tabular-nums">
                        {formatNum(ch?.amount_g ?? h.amount_g, 0)} g
                      </td>
                      <td className="py-1 text-right tabular-nums">
                        {formatNum(ch?.ibu_contribution ?? 0, 1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 pb-1 mb-2">
              {tr("Hefe, Zusätze & Abfüllung", "Yeast, Adjuncts & Packaging")}
            </h2>
            <div className="space-y-1.5 text-xs">
              {brew.yeasts.map((y, idx) => (
                <div key={idx}>
                  <strong>{tr("Hefe:", "Yeast:")}</strong> {y.name} (
                  {formatNum(calc.yeasts[idx]?.effective_units ?? y.units, 1)} {tr("Pkg", "pkg")} ·{" "}
                  {tr("EVG", "Att.")} {y.attenuation_pct} %)
                </div>
              ))}
              {calc.miscs.map((m, idx) => (
                <div key={idx}>
                  <strong>{tr("Zusatz:", "Adjunct:")}</strong> {m.name} – {formatNum(m.effective_amount, 1)} {m.unit}
                </div>
              ))}
              <div className="pt-2 border-t border-stone-100">
                <strong>
                  {tr("Karbonisierung", "Carbonation")} ({formatNum(carb.target_co2_g_l, 1)} g/L):
                </strong>{" "}
                {tr("Zucker", "Sugar")} {formatNum(carb.sugar_total_g, 0)} g ({formatNum(carb.sugar_g_per_l, 1)} g/L) ·{" "}
                {tr("Speise", "Speise")} {formatNum(carb.speise_total_l, 2)} L ·{" "}
                {tr("Spundung", "Keg pressure")} {formatNum(carb.keg_pressure_bar, 2)} bar
              </div>
            </div>
          </div>
        </section>

        {/* Brew Data Log (Actual values & fillable fields) */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 pb-1 mb-2">
            {tr("Brautag-Messprotokoll (Ist-Werte)", "Brew Day Measurement Log (Actuals)")}
          </h2>
          <div className="grid grid-cols-4 gap-3 text-xs">
            <div className="rounded border border-stone-200 p-2">
              <div className="text-stone-500">{tr("Pfannevoll (L)", "Pre-Boil Vol. (L)")}</div>
              <div className="font-bold text-sm mt-1">
                {brew.measured_pre_boil_volume_l ? `${formatNum(brew.measured_pre_boil_volume_l, 1)} L` : "_________ L"}
              </div>
            </div>
            <div className="rounded border border-stone-200 p-2">
              <div className="text-stone-500">{tr("Maische-pH", "Mash pH")}</div>
              <div className="font-bold text-sm mt-1">
                {brew.measured_mash_ph ? formatNum(brew.measured_mash_ph, 2) : "_________"}
              </div>
            </div>
            <div className="rounded border border-stone-200 p-2">
              <div className="text-stone-500">{tr("Ausschlag kalt (L)", "Post-Boil Cold (L)")}</div>
              <div className="font-bold text-sm mt-1">
                {brew.measured_post_boil_volume_l ? `${formatNum(brew.measured_post_boil_volume_l, 1)} L` : "_________ L"}
              </div>
            </div>
            <div className="rounded border border-stone-200 p-2">
              <div className="text-stone-500">{tr("Stammwürze Ist (°P)", "Actual OG (°P)")}</div>
              <div className="font-bold text-sm mt-1">
                {brew.measured_og_plato ? `${formatNum(brew.measured_og_plato, 1)} °P` : "_________ °P"}
              </div>
            </div>
          </div>
          {live &&
            (live.grain_delta_kg !== 0 ||
              brew.actual_extra_mash_water_l ||
              brew.actual_top_up_water_l ||
              live.measured_evaporation_rate_l_per_h != null) && (
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 rounded border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700 tabular-nums">
                {live.grain_delta_kg !== 0 && (
                  <span>
                    <strong>{tr("Malz-Abweichung:", "Grain delta:")}</strong>{" "}
                    {live.grain_delta_kg > 0 ? "+" : ""}
                    {formatNum(live.grain_delta_kg, 2)} kg ({tr("Eff.", "Eff.")}{" "}
                    {formatNum(live.effective_grain_kg, 2)} kg)
                    {brew.actual_grain_notes ? ` – ${brew.actual_grain_notes}` : ""}
                  </span>
                )}
                {brew.actual_extra_mash_water_l ? (
                  <span>
                    <strong>{tr("Extra Maischewasser:", "Extra mash water:")}</strong> +
                    {formatNum(brew.actual_extra_mash_water_l, 1)} L
                  </span>
                ) : null}
                {brew.actual_top_up_water_l ? (
                  <span>
                    <strong>{tr("Verdünnung:", "Top-up:")}</strong> +
                    {formatNum(brew.actual_top_up_water_l, 1)} L
                  </span>
                ) : null}
                {live.measured_evaporation_rate_l_per_h != null && (
                  <span>
                    <strong>{tr("Verdampfung Ist:", "Actual boil-off:")}</strong>{" "}
                    {formatNum(live.measured_evaporation_rate_l_per_h, 1)} L/h
                  </span>
                )}
              </div>
            )}
          {(brew.brew_day_notes || brew.notes) && (
            <div className="mt-3 rounded border border-stone-200 p-2.5 text-xs text-stone-700 whitespace-pre-wrap">
              <strong>{tr("Notizen:", "Notes:")}</strong> {[brew.notes, brew.brew_day_notes].filter(Boolean).join("\n")}
            </div>
          )}
        </section>
      </article>
    </div>
  );
}

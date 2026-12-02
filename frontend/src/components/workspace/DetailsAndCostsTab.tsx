import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Lock,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import type {
  BrewableEntity,
  BrewDetail,
  RatingChallengeType,
  RatingVerificationMode,
} from "../../api/types";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { formatNum } from "../../utils/brewing";
import { fileToResizedDataUrl } from "../../utils/image";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  ProfileFieldBadge,
  ProfileSyntaxHint,
  Select,
} from "../ui/primitives";

interface Props<T extends BrewableEntity> {
  draft: T;
  onChange: (patch: Partial<T>) => void;
  readOnly?: boolean;
  isBrew?: boolean;
}

export function DetailsAndCostsTab<T extends BrewableEntity>({
  draft,
  onChange,
  readOnly = false,
  isBrew = false,
}: Props<T>) {
  const { lang, dict, tr } = useI18n();
  const { status } = useAuth();
  const [copied, setCopied] = useState(false);
  const [includeQrUnlockInLink, setIncludeQrUnlockInLink] = useState(false);

  const calc = draft.calculations;
  const energy = calc.energy;
  const brew = isBrew ? (draft as unknown as BrewDetail) : null;

  const baseUrl =
    status?.public_base_url?.replace(/\/$/, "") ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const plainPublicUrl = brew ? `${baseUrl}/p/${brew.public_token}` : "";
  const qrPublicUrl =
    brew && brew.rating_qr_key
      ? `${plainPublicUrl}?qr=${encodeURIComponent(brew.rating_qr_key)}`
      : plainPublicUrl;
  const shareLinkUrl = includeQrUnlockInLink ? qrPublicUrl : plainPublicUrl;

  const handleLabelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToResizedDataUrl(file, 640);
    onChange({ label_image_url: dataUrl } as Partial<T>);
  };

  const handleCopyLink = async () => {
    if (!shareLinkUrl) return;
    await navigator.clipboard.writeText(shareLinkUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Label / Beer Logo */}
        <Card>
          <CardHeader
            title={tr("Etikett / Bier-Logo", "Label / Beer Logo")}
            subtitle={tr(
              "Für Karten, Sudbericht & öffentlichen Bier-Steckbrief",
              "Used on cards, brew sheet & public beer profile"
            )}
            action={<ProfileFieldBadge label={tr("Steckbrief", "Profile")} />}
          />
          <div className="p-5 flex flex-col items-center gap-3.5">
            <div className="h-44 w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 flex items-center justify-center overflow-hidden">
              {draft.label_image_url ? (
                <img
                  src={draft.label_image_url}
                  alt={draft.name}
                  className="h-full w-full object-contain p-2"
                />
              ) : (
                <div className="text-center text-xs text-stone-400">
                  <ImageIcon className="h-8 w-8 mx-auto mb-1.5 text-stone-300 dark:text-stone-600" />
                  {tr("Kein Etikett hinterlegt", "No label uploaded")}
                </div>
              )}
            </div>
            {!readOnly && (
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> {tr("Bild wählen", "Choose Image")}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLabelUpload}
                    className="hidden"
                  />
                </label>
                {draft.label_image_url && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onChange({ label_image_url: "" } as Partial<T>)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" /> {tr("Entfernen", "Remove")}
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Energy Consumption & Heating Costs */}
        <Card>
          <CardHeader
            title={tr("Energieverbrauch (Schätzung & Ist)", "Energy Consumption (Estimate & Actual)")}
            subtitle={tr(
              "Abgeleitet aus Anlagen-Kubatur, Wassermenge, Kochzeit & Energieträger",
              "Derived from equipment volume, water amount, boil time & energy source"
            )}
          />
          <div className="p-5 space-y-3.5 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
                {energy.energy_source === "strom" ? (
                  <Zap className="h-4 w-4" />
                ) : (
                  <Flame className="h-4 w-4" />
                )}
                {dict.energySource[energy.energy_source]}
              </span>
              <span className="font-bold tabular-nums text-amber-900 dark:text-amber-200">
                {formatNum(energy.effective_cost_eur, 2)} €
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-stone-400">
                  {tr("Netto-Wärmebedarf", "Net Thermal Demand")}
                </span>
                <span className="tabular-nums font-medium">
                  {formatNum(energy.estimated_thermal_kwh, 2)} kWh
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-stone-400">
                  {tr("Brutto-Primärenergie", "Gross Primary Energy")}
                </span>
                <span className="tabular-nums font-medium">
                  {formatNum(energy.estimated_primary_kwh, 2)} kWh
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-stone-400">
                  {tr("Geschätzter Verbrauch", "Estimated Consumption")}
                </span>
                <span className="tabular-nums font-semibold">
                  {formatNum(energy.estimated_fuel_amount, 2)} {energy.fuel_unit} (
                  {formatNum(energy.estimated_cost_eur, 2)} €)
                </span>
              </div>
            </div>

            {brew && !readOnly && (
              <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                <Field
                  label={`${tr("Gemessener Ist-Verbrauch", "Measured Actual Consumption")} (${energy.fuel_unit})`}
                  hint={tr(
                    "Optional: überschreibt die geschätzten Energiekosten für diesen Sud",
                    "Optional: overrides the estimated energy cost for this batch"
                  )}
                >
                  <Input
                    type="number"
                    step="0.1"
                    placeholder={formatNum(energy.estimated_fuel_amount, 2)}
                    value={brew.measured_energy_amount ?? ""}
                    onChange={(e) =>
                      onChange({
                        measured_energy_amount: e.target.value ? Number(e.target.value) : null,
                      } as unknown as Partial<T>)
                    }
                  />
                </Field>
              </div>
            )}
          </div>
        </Card>

        {/* Cost Summary */}
        <Card>
          <CardHeader
            title={tr("Kostenübersicht", "Cost Summary")}
            subtitle={tr("Rohstoffe + berechnete/gemessene Energie", "Ingredients + estimated/actual energy")}
          />
          <div className="p-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">{tr("Malz", "Malt")}</span>
              <span className="tabular-nums">{formatNum(calc.costs.malt_cost_eur, 2)} €</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">{tr("Hopfen", "Hops")}</span>
              <span className="tabular-nums">{formatNum(calc.costs.hop_cost_eur, 2)} €</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">{tr("Hefe", "Yeast")}</span>
              <span className="tabular-nums">{formatNum(calc.costs.yeast_cost_eur, 2)} €</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">
                {tr("Weitere Zutaten", "Other Ingredients")}
              </span>
              <span className="tabular-nums">{formatNum(calc.costs.misc_cost_eur, 2)} €</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">
                {tr("Energie", "Energy")} (
                {energy.measured_fuel_amount !== null
                  ? tr("Ist", "Actual")
                  : tr("Schätzung", "Estimate")}
                )
              </span>
              <span className="tabular-nums">{formatNum(calc.costs.energy_cost_eur, 2)} €</span>
            </div>
            <div className="flex justify-between border-t border-stone-200 dark:border-stone-800 pt-2.5 font-bold text-base">
              <span>{tr("Gesamtkosten", "Total Cost")}</span>
              <span className="tabular-nums text-amber-800 dark:text-amber-400">
                {formatNum(calc.costs.total_cost_eur, 2)} €
              </span>
            </div>
            <div className="flex justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>{tr("Preis pro Liter", "Cost per Liter")}</span>
              <span className="tabular-nums font-semibold">
                {formatNum(calc.costs.cost_per_liter_eur, 2)} €/L
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Second Row: Notes & (for brews) QR Code */}
      <div className={`grid grid-cols-1 ${brew ? "lg:grid-cols-2" : ""} gap-6`}>
        <Card>
          <CardHeader
            title={tr("Notizen & Beschreibung", "Notes & Description")}
            subtitle={tr("Brauhinweise, Zielaromatik, Ideen", "Brewing notes, target aroma, ideas")}
          />
          <div className="p-5">
            <textarea
              rows={6}
              disabled={readOnly}
              value={draft.notes}
              onChange={(e) => onChange({ notes: e.target.value } as Partial<T>)}
              placeholder={tr(
                "Brauhinweise, Zielaromatik, Ideen… Besondere Hinweise für den Steckbrief in [[Text]] oder [[Titel: Wert]] schreiben.",
                "Brewing notes, target aroma, ideas… Wrap public Beer Profile highlights in [[Text]] or [[Label: Value]]."
              )}
              className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-3 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
            />
            <ProfileSyntaxHint text={draft.notes} lang={lang} />
          </div>
        </Card>

        {brew && (
          <Card>
            <CardHeader
              title={tr("QR-Code & Öffentlicher Bier-Steckbrief", "QR Code & Public Beer Profile")}
              subtitle={tr(
                "Scannbar auf Flaschenetikett oder Zapfhahn – ohne Login und ohne Rezeptgeheimnisse",
                "Scannable on bottle labels or tap handles – no login required and keeps recipe details private"
              )}
              action={
                !readOnly ? (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={brew.is_public_profile}
                      onChange={(e) =>
                        onChange({ is_public_profile: e.target.checked } as unknown as Partial<T>)
                      }
                      className="accent-amber-600"
                    />
                    {tr("Öffentlich freigeben", "Share publicly")}
                  </label>
                ) : undefined
              }
            />
            <div className="p-5 space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white p-3 shrink-0 shadow-xs">
                  {brew.is_public_profile ? (
                    <QRCodeSVG value={qrPublicUrl} size={136} level="M" includeMargin={false} />
                  ) : (
                    <div className="h-[136px] w-[136px] flex flex-col items-center justify-center text-stone-400 text-xs text-center">
                      <QrCode className="h-8 w-8 mb-1 opacity-40" />
                      {tr("Deaktiviert", "Disabled")}
                    </div>
                  )}
                </div>

                <div className="space-y-3 min-w-0 flex-1">
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    {tr(
                      "Der Flaschen-QR-Code schaltet Bewertungen direkt beim Scannen frei. Über den normalen Link ohne QR-Parameter greift dagegen automatisch deine Flaschen-Prüfung (Etiketten-Code / MHD).",
                      "Scanning the bottle QR code automatically unlocks ratings. Regular web links without the QR key require your configured bottle label challenge (Lot / Best Before)."
                    )}
                  </p>
                  <div className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs font-mono text-stone-600 dark:text-stone-300 truncate">
                    {shareLinkUrl}
                  </div>
                  {!readOnly && (
                    <label className="inline-flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeQrUnlockInLink}
                        onChange={(e) => setIncludeQrUnlockInLink(e.target.checked)}
                        className="accent-amber-600"
                      />
                      {tr(
                        "Link mit direkter Bewertungs-Freigabe (wie QR-Scan)",
                        "Include direct rating unlock in link (same as QR scan)"
                      )}
                    </label>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!brew.is_public_profile}
                      onClick={handleCopyLink}
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />{" "}
                          {tr("Link kopiert", "Link copied")}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> {tr("Link kopieren", "Copy link")}
                        </>
                      )}
                    </Button>
                    {brew.is_public_profile && (
                      <a
                        href={shareLinkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
                      >
                        {tr("Vorschau öffnen", "Open preview")}{" "}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottle-in-hand Rating Verification Config */}
              {!readOnly && (
                <div className="border-t border-stone-100 dark:border-stone-800 pt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-stone-200">
                      {brew.rating_verification_mode === "closed" ? (
                        <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      )}
                      {tr(
                        "Bewertungsschutz (Flasche in der Hand · max. 5 Fehlversuche)",
                        "Rating Protection (Bottle-in-Hand · max. 5 failed attempts)"
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={brew.rating_verification_mode === "closed" ? "primary" : "secondary"}
                      onClick={() =>
                        onChange({
                          rating_verification_mode:
                            brew.rating_verification_mode === "closed" ? "label_or_qr" : "closed",
                        } as unknown as Partial<T>)
                      }
                    >
                      {brew.rating_verification_mode === "closed" ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {tr("Bewertung wieder öffnen", "Reopen ratings")}
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          {tr("Bewertung pausieren", "Pause ratings")}
                        </>
                      )}
                    </Button>
                  </div>

                  {brew.rating_verification_mode === "closed" && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                      {tr(
                        "Bewertung derzeit geschlossen: Gäste können den Steckbrief lesen, aber noch nicht bewerten (auch nicht per QR-Scan). Ideal, bis der Sud abgefüllt ist – deine Etiketten- & QR-Einstellungen bleiben gespeichert.",
                        "Ratings currently closed: Guests can still read the Beer Profile, but cannot submit ratings (even via QR scan). Ideal until the batch is bottled — your label & QR settings remain saved."
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label={tr("Prüfmodus", "Verification Mode")}>
                      <Select
                        value={brew.rating_verification_mode}
                        onChange={(e) =>
                          onChange({
                            rating_verification_mode: e.target.value as RatingVerificationMode,
                          } as unknown as Partial<T>)
                        }
                      >
                        <option value="label_or_qr">
                          {tr("Etiketten-Prüfung oder QR-Scan", "Label check or QR scan")}
                        </option>
                        <option value="qr_only">
                          {tr("Nur per Flaschen-QR-Scan", "Bottle QR scan only")}
                        </option>
                        <option value="open">
                          {tr("Offen (ohne Prüfung)", "Open (no verification)")}
                        </option>
                        <option value="closed">
                          {tr("Geschlossen (Bewertung pausiert)", "Closed (ratings paused)")}
                        </option>
                      </Select>
                    </Field>

                    {brew.rating_verification_mode === "label_or_qr" && (
                      <Field label={tr("Dynamische Etiketten-Abfrage", "Dynamic Label Challenge")}>
                        <Select
                          value={brew.rating_challenge_type}
                          onChange={(e) =>
                            onChange({
                              rating_challenge_type: e.target.value as RatingChallengeType,
                            } as unknown as Partial<T>)
                          }
                        >
                          <option value="lot">
                            {tr("Lot- / Flaschen-Code", "Lot / Bottle Code")}
                          </option>
                          <option value="best_before">
                            {tr("Mindesthaltbarkeitsdatum (MHD)", "Best Before Date")}
                          </option>
                          <option value="bottled_date">
                            {tr("Abfülldatum", "Bottling Date")}
                          </option>
                          <option value="custom">
                            {tr("Eigene Etiketten-Frage & Antwort", "Custom Label Question & Answer")}
                          </option>
                        </Select>
                      </Field>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field
                      label={tr("Lot- / Etiketten-Code", "Lot / Label Code")}
                      hint={tr(
                        "Wird auf dem Druck-Steckbrief neben dem QR-Code angezeigt",
                        "Printed next to the QR code on the Beer Profile"
                      )}
                    >
                      <Input
                        value={brew.bottle_lot_code}
                        placeholder={`BF-0${brew.brew_number}-XXXX`}
                        onChange={(e) =>
                          onChange({ bottle_lot_code: e.target.value } as unknown as Partial<T>)
                        }
                      />
                    </Field>
                    <Field
                      label={tr("Mindesthaltbarkeitsdatum (MHD)", "Best Before Date")}
                      hint={tr(
                        "Optional – kann dynamisch als Etiketten-Prüfung genutzt werden",
                        "Optional — can be used dynamically as the label challenge"
                      )}
                    >
                      <Input
                        type="date"
                        value={brew.best_before_date ?? ""}
                        onChange={(e) =>
                          onChange({
                            best_before_date: e.target.value || null,
                          } as unknown as Partial<T>)
                        }
                      />
                    </Field>
                  </div>

                  {brew.rating_verification_mode === "label_or_qr" &&
                    brew.rating_challenge_type === "custom" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Field label={tr("Eigene Frage an den Trinker", "Custom Prompt for Drinker")}>
                          <Input
                            placeholder={tr(
                              "z. B. Welches Wort steht unten links auf dem Etikett?",
                              "e.g. Which word is printed bottom-left on the label?"
                            )}
                            value={brew.rating_challenge_prompt}
                            onChange={(e) =>
                              onChange({
                                rating_challenge_prompt: e.target.value,
                              } as unknown as Partial<T>)
                            }
                          />
                        </Field>
                        <Field label={tr("Erwartete Antwort (geheim)", "Expected Answer (secret)")}>
                          <Input
                            placeholder={tr("z. B. Hopfenherz", "e.g. HopHeart")}
                            value={brew.rating_challenge_answer}
                            onChange={(e) =>
                              onChange({
                                rating_challenge_answer: e.target.value,
                              } as unknown as Partial<T>)
                            }
                          />
                        </Field>
                      </div>
                    )}
                </div>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

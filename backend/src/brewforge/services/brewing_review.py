"""Automated brewing technical review for recipes and brews.

Checks brewing plausibility, equipment limits, water chemistry, enzymatic activity,
mashing schedule, hopping, yeast pitching rate, and carbonation safety.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

Severity = Literal["ok", "hinweis", "warnung"]


@dataclass(frozen=True)
class ReviewFinding:
    category: str
    severity: Severity
    title: str
    message: str


@dataclass(frozen=True)
class BrewingReviewSummary:
    score: int  # 0..100
    status: Severity
    ok_count: int
    hint_count: int
    warning_count: int
    findings: list[ReviewFinding]


def run_brewing_review(
    *,
    og_mode: str,
    ibu_mode: str,
    og_plato: float,
    total_ibu: float,
    bu_gu_ratio: float,
    color_ebc: float,
    boil_time_min: int,
    target_volume_l: float,
    target_co2_g_l: float,
    malts: list[dict[str, object]],
    hops: list[dict[str, object]],
    yeasts: list[dict[str, object]],
    mash_steps: list[dict[str, object]],
    mash_volume_l: float,
    pre_boil_volume_l: float,
    underlet_water_l: float,
    sparge_water_l: float,
    computed_mash_steps: list[object] | None = None,
    mash_tun_volume_l: float | None = None,
    boil_kettle_volume_l: float | None = None,
    mash_water_ratio_l_per_kg: float | None = None,
    recommended_mash_water_ratio_l_per_kg: float | None = None,
    mash_thickness_status: str | None = None,
    evaporation_rate_l_per_h: float | None = None,
    water_ra_dh: float | None = None,
    estimated_mash_ph: float | None = None,
    calcium_mg_l: float | None = None,
    actual_efficiency_pct: float | None = None,
    target_efficiency_pct: float | None = None,
) -> BrewingReviewSummary:
    findings: list[ReviewFinding] = []

    # 1. Grain bill & enzymatic power
    if not malts:
        findings.append(
            ReviewFinding(
                category="Schüttung",
                severity="warnung",
                title="Keine Malze definiert",
                message="Füge mindestens ein Basismalz zur Schüttung hinzu.",
            )
        )
    else:
        share_sum = sum(float(m.get("share_pct", 0.0)) for m in malts)  # type: ignore[arg-type]
        if og_mode == "target_og" and abs(share_sum - 100.0) > 0.5:
            findings.append(
                ReviewFinding(
                    category="Schüttung",
                    severity="warnung",
                    title=f"Schüttungsanteile ergeben {share_sum:.1f} %",
                    message="Im Modus Ziel-Stammwürze sollten die Malzanteile genau 100 % ergeben.",
                )
            )
        else:
            findings.append(
                ReviewFinding(
                    category="Schüttung",
                    severity="ok",
                    title="Schüttungsanteile plausibel",
                    message=f"Alle {len(malts)} Malze sind sauber gewichtet.",
                )
            )

        base_share = sum(
            float(m.get("share_pct", 0.0))  # type: ignore[arg-type]
            for m in malts
            if str(m.get("category", "Basismalz")).lower() == "basismalz"
        )
        if share_sum > 0 and (base_share / share_sum) < 0.55:
            findings.append(
                ReviewFinding(
                    category="Schüttung",
                    severity="warnung",
                    title="Geringer Basismalz-Anteil (Enzymkraft)",
                    message=(
                        f"Nur {(base_share / share_sum) * 100:.0f} % Basismalz. "
                        "Für sichere Verzuckerung werden mindestens 55–60 % enzymstarke Basismalze empfohlen."
                    ),
                )
            )

        for m in malts:
            s = float(m.get("share_pct", 0.0))  # type: ignore[arg-type]
            mx = float(m.get("max_share_pct", 100.0))  # type: ignore[arg-type]
            if mx < 100.0 and s > mx + 0.1:
                findings.append(
                    ReviewFinding(
                        category="Schüttung",
                        severity="hinweis",
                        title=f"Max.-Anteil bei {m.get('name')} überschritten",
                        message=f"Geplant sind {s:.1f} %, empfohlen sind maximal {mx:.0f} %.",
                    )
                )

    # 2. Hops & bitterness
    if not hops:
        findings.append(
            ReviewFinding(
                category="Hopfung",
                severity="warnung",
                title="Keine Hopfengaben vorhanden",
                message="Ergänze mindestens eine Bitter- oder Aromahopfengabe.",
            )
        )
    else:
        if ibu_mode == "target_ibu":
            bittering_hops = [
                h
                for h in hops
                if str(h.get("addition_stage", "kochen")) != "stopfen"
                and not bool(h.get("use_ratio_dosage", False))
            ]
            ibu_sum = sum(float(h.get("ibu_share_pct", 0.0)) for h in bittering_hops)  # type: ignore[arg-type]
            if bittering_hops and abs(ibu_sum - 100.0) > 0.5:
                findings.append(
                    ReviewFinding(
                        category="Hopfung",
                        severity="hinweis",
                        title=f"IBU-Anteile summieren sich auf {ibu_sum:.0f} %",
                        message="Die Bittere-Anteile werden automatisch normiert; ideal sind 100 %.",
                    )
                )

        over_boil = [
            h
            for h in hops
            if str(h.get("addition_stage")) == "kochen"
            and int(h.get("boil_time_min", 0)) > boil_time_min  # type: ignore[arg-type]
        ]
        if over_boil:
            findings.append(
                ReviewFinding(
                    category="Hopfung",
                    severity="warnung",
                    title="Hopfenkochzeit länger als Gesamtkochen",
                    message=f"Mindestens eine Hopfengabe kocht länger als {boil_time_min} min.",
                )
            )
        elif bu_gu_ratio < 0.25 and total_ibu > 0:
            findings.append(
                ReviewFinding(
                    category="Hopfung",
                    severity="hinweis",
                    title=f"Sehr malzbetonte Balance (BU/GU {bu_gu_ratio:.2f})",
                    message="Für Weißbier/Bock passend – für Pils oder Pale Ale ggf. Bittere erhöhen.",
                )
            )
        elif bu_gu_ratio > 1.15:
            findings.append(
                ReviewFinding(
                    category="Hopfung",
                    severity="hinweis",
                    title=f"Sehr hohe Bittere (BU/GU {bu_gu_ratio:.2f})",
                    message="Ausgeprägt herb – prüfe, ob dies zum gewünschten Bierstil passt.",
                )
            )
        else:
            findings.append(
                ReviewFinding(
                    category="Hopfung",
                    severity="ok",
                    title=f"Ausgewogene Hopfung ({total_ibu:.0f} IBU · BU/GU {bu_gu_ratio:.2f})",
                    message="Kochzeiten und Bittere-Stammwürze-Verhältnis sind stimmig.",
                )
            )

    # 3. Mash schedule
    if not mash_steps:
        findings.append(
            ReviewFinding(
                category="Maischplan",
                severity="warnung",
                title="Kein Maischplan hinterlegt",
                message="Lege mindestens eine Verzuckerungs- oder Kombirast an.",
            )
        )
    else:
        has_sacc = any(
            62.0 <= float(s.get("temp_c", 0.0)) <= 73.5 and int(s.get("duration_min", 0)) >= 15  # type: ignore[arg-type]
            for s in mash_steps
        )
        max_temp = max(float(s.get("temp_c", 0.0)) for s in mash_steps)  # type: ignore[arg-type]
        total_rest = sum(int(s.get("duration_min", 0)) for s in mash_steps)  # type: ignore[arg-type]

        if not has_sacc:
            findings.append(
                ReviewFinding(
                    category="Maischplan",
                    severity="warnung",
                    title="Keine ausreichende Verzuckerungsrast",
                    message="Zwischen 62 °C und 73 °C sollte mindestens 15–45 min gerastet werden.",
                )
            )
        elif max_temp > 79.0:
            findings.append(
                ReviewFinding(
                    category="Maischplan",
                    severity="warnung",
                    title=f"Temperatur über 78 °C ({max_temp:.1f} °C)",
                    message="Über 78–79 °C lösen sich vermehrt Gerbstoffe (Tannine) aus den Spelzen.",
                )
            )
        elif total_rest < 45:
            findings.append(
                ReviewFinding(
                    category="Maischplan",
                    severity="hinweis",
                    title=f"Kurze Gesamtrastzeit ({total_rest} min)",
                    message="Unbedingt Jodprobe vor dem Abmaischen durchführen.",
                )
            )
        else:
            findings.append(
                ReviewFinding(
                    category="Maischplan",
                    severity="ok",
                    title=f"Maischplan stimmig ({len(mash_steps)} Rasten · {total_rest} min)",
                    message="Verzuckerungsbereich und Abmaischtemperatur liegen im optimalen Fenster.",
                )
            )

        # Decoction-specific checks (form ordering, high pull share, manual share temperature mismatch)
        dec_steps = [s for s in mash_steps if str(s.get("step_type", "")) == "dekoktion"]
        if len(dec_steps) >= 2:
            seen_thin = False
            for ds in dec_steps:
                form = str(ds.get("decoction_form", "dickmaische") or "dickmaische").lower()
                if form in ("duennmaische", "laeutermaische"):
                    seen_thin = True
                elif form == "dickmaische" and seen_thin:
                    findings.append(
                        ReviewFinding(
                            category="Maischplan",
                            severity="hinweis",
                            title="Dünnmaische vor Dickmaische geplant",
                            message=(
                                "Klassisch wird zuerst Dickmaische gekocht (Enzyme bleiben in der "
                                "flüssigen Hauptmaische) und erst zuletzt Dünn- oder Läutermaische."
                            ),
                        )
                    )
                    break

        if computed_mash_steps:
            for cs in computed_mash_steps:
                if getattr(cs, "step_type", "") != "dekoktion":
                    continue
                cs_name = str(getattr(cs, "name", "Dekoktion"))
                share_pct = getattr(cs, "decoction_share_pct", None)
                est_ret = getattr(cs, "estimated_return_temp_c", None)
                target_t = float(getattr(cs, "temp_c", 0.0))
                if share_pct is not None and share_pct > 55.0:
                    findings.append(
                        ReviewFinding(
                            category="Maischplan",
                            severity="hinweis",
                            title=f"Hoher Teilmaische-Anteil bei „{cs_name}“ ({share_pct:.0f} %)",
                            message=(
                                "Über 55 % Teilmaische kocht einen Großteil der Enzyme ab und "
                                "erfordert einen ausreichend großen Dekoktionstopf."
                            ),
                        )
                    )
                if est_ret is not None and abs(est_ret - target_t) >= 2.0:
                    findings.append(
                        ReviewFinding(
                            category="Maischplan",
                            severity="hinweis",
                            title=f"Dekoktions-Mischtemperatur weicht ab („{cs_name}“)",
                            message=(
                                f"Mit {share_pct:.0f} % Teilmaische erreicht die Hauptmaische ca. "
                                f"{est_ret:.1f} °C statt geplant {target_t:.1f} °C. "
                                "Anteil anpassen oder auf Automatik stellen."
                            ),
                        )
                    )

    # 4. Equipment, volumes & underlet water
    if mash_tun_volume_l and mash_volume_l > mash_tun_volume_l * 0.95:
        findings.append(
            ReviewFinding(
                category="Anlage",
                severity="warnung",
                title="Maischebottich zu klein",
                message=(
                    f"Maischevolumen ({mash_volume_l:.1f} L) überschreitet 95 % des "
                    f"Maischebottichs ({mash_tun_volume_l:.0f} L). Einmaischverhältnis oder Menge reduzieren."
                ),
            )
        )
    if boil_kettle_volume_l and pre_boil_volume_l > boil_kettle_volume_l * 0.90:
        findings.append(
            ReviewFinding(
                category="Anlage",
                severity="warnung",
                title="Überkochgefahr in der Sudpfanne",
                message=(
                    f"Pfannevoll ({pre_boil_volume_l:.1f} L) liegt über 90 % der Sudpfanne "
                    f"({boil_kettle_volume_l:.0f} L). Weniger als 10 % Freibord."
                ),
            )
        )
    if underlet_water_l > 0 and sparge_water_l <= 0.5:
        findings.append(
            ReviewFinding(
                category="Anlage",
                severity="hinweis",
                title="Kein Nachguss mehr durch hohes Vorlagewasser",
                message=(
                    f"Durch {underlet_water_l:.1f} L Vorlagewasser sinkt der Nachguss auf {sparge_water_l:.1f} L. "
                    "Prüfe das Hauptguss-Verhältnis, um die Ausbeute nicht zu verlieren."
                ),
            )
        )
    if (
        mash_thickness_status == "thick"
        and mash_water_ratio_l_per_kg is not None
        and recommended_mash_water_ratio_l_per_kg is not None
    ):
        evap_hint = (
            f" und {evaporation_rate_l_per_h:.1f} L/h Verdampfung"
            if evaporation_rate_l_per_h is not None and evaporation_rate_l_per_h >= 4.0
            else ""
        )
        findings.append(
            ReviewFinding(
                category="Anlage",
                severity="hinweis",
                title=f"Maische recht dick (1 : {mash_water_ratio_l_per_kg:.1f} L/kg)",
                message=(
                    f"Bei dieser Schüttungsmenge{evap_hint} empfiehlt sich ein dünneres Einmaischen "
                    f"(Richtwert ca. 1 : {recommended_mash_water_ratio_l_per_kg:.1f} L/kg) gegen Anbrennen "
                    "und für saubereres Rühren & Läutern."
                ),
            )
        )

    # 5. Water chemistry & mash pH
    if estimated_mash_ph is not None and water_ra_dh is not None:
        if 5.20 <= estimated_mash_ph <= 5.60:
            findings.append(
                ReviewFinding(
                    category="Wasser",
                    severity="ok",
                    title=f"Maische-pH optimal ({estimated_mash_ph:.2f})",
                    message=f"Restalkalität liegt bei {water_ra_dh:.1f} °dH – ideal für Enzymarbeit & Geschmack.",
                )
            )
        elif estimated_mash_ph > 5.65:
            findings.append(
                ReviewFinding(
                    category="Wasser",
                    severity="warnung",
                    title=f"Maische-pH zu hoch ({estimated_mash_ph:.2f})",
                    message=(
                        f"Restalkalität ({water_ra_dh:.1f} °dH) ist für {color_ebc:.0f} EBC zu hoch. "
                        "Mit Milchsäure (80 %) oder Sauermalz auf pH 5,3–5,5 absenken."
                    ),
                )
            )
        else:
            findings.append(
                ReviewFinding(
                    category="Wasser",
                    severity="hinweis",
                    title=f"Maische-pH recht niedrig ({estimated_mash_ph:.2f})",
                    message="Prüfe die Säurezugabe – unter pH 5,2 kann die Beta-Amylase gebremst werden.",
                )
            )
        if calcium_mg_l is not None and calcium_mg_l < 40.0:
            findings.append(
                ReviewFinding(
                    category="Wasser",
                    severity="hinweis",
                    title=f"Wenig Calcium ({calcium_mg_l:.0f} mg/L)",
                    message="Für Enzymstabilität und Hefeklärung sind 40–100 mg/L Calcium vorteilhaft.",
                )
            )

    # 6. Yeast & pitching rate
    if not yeasts:
        findings.append(
            ReviewFinding(
                category="Hefe",
                severity="warnung",
                title="Keine Hefe zugeordnet",
                message="Wähle eine passende Hefe, um EVG, Alkoholgehalt und Anstellmenge zu berechnen.",
            )
        )
    else:
        total_units = sum(float(y.get("effective_units", 0.0)) for y in yeasts)  # type: ignore[arg-type]
        is_lager = any("unterg" in str(y.get("yeast_type", "")).lower() for y in yeasts)
        # Rule of thumb for dry yeast: ale ~0.5 pack/10L (at >14°P ~0.75), lager ~1.0 pack/10L
        factor = (1.0 if is_lager else 0.5) * (1.3 if og_plato >= 14.5 else 1.0)
        recommended_units = max(0.5, round((target_volume_l / 10.0) * factor, 1))
        if total_units + 0.15 < recommended_units:
            findings.append(
                ReviewFinding(
                    category="Hefe",
                    severity="hinweis",
                    title="Mögliches Underpitching",
                    message=(
                        f"Geplant: {total_units:.1f} Einheiten für {target_volume_l:.0f} L bei {og_plato:.1f} °P. "
                        f"Empfohlen ({'UG' if is_lager else 'OG'}): ca. {recommended_units:.1f} Einheiten."
                    ),
                )
            )
        else:
            findings.append(
                ReviewFinding(
                    category="Hefe",
                    severity="ok",
                    title="Hefemenge passend",
                    message=f"{total_units:.1f} Einheiten reichen für {target_volume_l:.0f} L sauber aus.",
                )
            )

    # 7. Carbonation safety
    if target_co2_g_l > 7.5:
        findings.append(
            ReviewFinding(
                category="Abfüllung",
                severity="warnung",
                title=f"Sehr hohe Karbonisierung ({target_co2_g_l:.1f} g/L CO₂)",
                message="Über 7,5 g/L besteht bei Standard-Bierflaschen erhöhte Berstgefahr! Nur druckfeste Flaschen/Kegs verwenden.",
            )
        )

    # 8. Actual efficiency (only for brews with brew-day measurements)
    if actual_efficiency_pct is not None and target_efficiency_pct is not None:
        diff = actual_efficiency_pct - target_efficiency_pct
        if abs(diff) > 6.0:
            findings.append(
                ReviewFinding(
                    category="Brautag",
                    severity="hinweis",
                    title=f"SHA-Abweichung ({actual_efficiency_pct:.1f} % vs. {target_efficiency_pct:.1f} %)",
                    message=(
                        "Prüfe Schrotbild, Läutergeschwindigkeit oder passe die Standard-Ausbeute "
                        "deiner Brauanlage für zukünftige Sude an."
                    ),
                )
            )

    ok_count = sum(1 for f in findings if f.severity == "ok")
    hint_count = sum(1 for f in findings if f.severity == "hinweis")
    warning_count = sum(1 for f in findings if f.severity == "warnung")

    score = max(0, min(100, 100 - warning_count * 18 - hint_count * 7))
    status: Severity = "warnung" if warning_count > 0 else ("hinweis" if hint_count > 0 else "ok")

    return BrewingReviewSummary(
        score=score,
        status=status,
        ok_count=ok_count,
        hint_count=hint_count,
        warning_count=warning_count,
        findings=findings,
    )

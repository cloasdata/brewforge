from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import (
    Brew,
    BrewCalendarEvent,
    BreweryProfile,
    BrewHop,
    BrewMalt,
    BrewMashStep,
    BrewMisc,
    BrewWaterAddition,
    BrewYeast,
    Customer,
    Equipment,
    FermentationEntry,
    Hop,
    Malt,
    MiscIngredient,
    Order,
    Recipe,
    RecipeHop,
    RecipeMalt,
    RecipeMashStep,
    RecipeMisc,
    RecipeWaterAddition,
    RecipeYeast,
    Supplier,
    TastingEntry,
    TastingSession,
    WaterProfile,
    Yeast,
)


async def clear_demo_and_domain_data(session: AsyncSession) -> None:
    """Deletes all brewing data (brews, recipes, ingredients, equipment, calendar, CRM, tastings) while keeping users & profile."""
    for model in (
        TastingEntry,
        TastingSession,
        Order,
        Customer,
        BrewCalendarEvent,
        FermentationEntry,
        BrewWaterAddition,
        BrewMashStep,
        BrewMisc,
        BrewYeast,
        BrewHop,
        BrewMalt,
        Brew,
        RecipeWaterAddition,
        RecipeMashStep,
        RecipeMisc,
        RecipeYeast,
        RecipeHop,
        RecipeMalt,
        Recipe,
        Malt,
        Hop,
        Yeast,
        MiscIngredient,
        WaterProfile,
        Equipment,
        Supplier,
    ):
        await session.execute(delete(model))
    await session.flush()


async def seed_demo_data_if_empty(session: AsyncSession) -> bool:
    """Populates an empty database once with brewery, suppliers, ingredient ranges, recipes & brews."""
    existing_recipes = (await session.execute(select(func.count(Recipe.id)))).scalar_one() or 0
    existing_eq = (await session.execute(select(func.count(Equipment.id)))).scalar_one() or 0
    if existing_recipes > 0 or existing_eq > 0:
        return False

    # 0. Brewery profile (create only if none exists yet) & suppliers
    existing_brewery = (await session.execute(select(func.count(BreweryProfile.id)))).scalar_one() or 0
    if existing_brewery == 0:
        brewery = BreweryProfile(
            name="BrewForge Hausbrauerei",
            tagline="Handwerklich gebraut · Kleine Sude, großer Charakter",
            brewer_name="Braumeister",
            location="Deutschland",
            founded_year=2026,
        )
        session.add(brewery)
    sup_weyermann = Supplier(
        name="Weyermann Spezialmalze",
        website_url="https://www.weyermann.de",
        catalog_url="https://www.weyermann.de/de-de/produkte/",
        country="Deutschland",
        notes="Bamberger Mälzerei – Standard für deutsche & internationale Malze.",
    )
    sup_hopfen = Supplier(
        name="Hopfen der Welt",
        website_url="https://www.hopfen-der-welt.de",
        catalog_url="https://www.hopfen-der-welt.de/pellets-typ-90/",
        country="Deutschland",
        notes="Frischer Aromahopfen (Pellets Typ 90 & Dolden).",
    )
    sup_hbv = Supplier(
        name="Hobbybrauerversand",
        website_url="https://www.hobbybrauerversand.de",
        catalog_url="https://www.hobbybrauerversand.de/Rohstoffe",
        country="Deutschland",
        notes="Vollsortiment für Hefen, Malz, Hopfen und Brauzubehör.",
    )
    session.add_all([sup_weyermann, sup_hopfen, sup_hbv])
    await session.flush()

    # 1. Brewing equipment (including underlet water & heating energy source)
    eq_20l = Equipment(
        name="Einkocher 27 L + Läuterbottich",
        is_default=True,
        mash_efficiency_pct=65.0,
        evaporation_rate_l_per_h=3.0,
        trub_loss_l=1.5,
        underlet_water_l=4.0,
        grain_absorption_l_per_kg=0.96,
        mash_tun_volume_l=27.0,
        boil_kettle_volume_l=29.0,
        whirlpool_isomerization_min=10.0,
        heating_rate_c_per_min=1.0,
        cooling_shrinkage_pct=4.0,
        energy_source="strom",
        energy_price_per_unit=0.35,
        thermal_efficiency_pct=85.0,
        energy_cost_per_brew=2.5,
        notes="20-Liter-Einkocher-Klasse mit 4 L Vorlagewasser unter dem Läuterblech.",
    )
    eq_50l = Equipment(
        name="Sudwerk 50 L (Senkboden 7 L Vorlage)",
        is_default=False,
        mash_efficiency_pct=70.0,
        evaporation_rate_l_per_h=4.5,
        trub_loss_l=2.5,
        underlet_water_l=7.0,
        grain_absorption_l_per_kg=0.92,
        mash_tun_volume_l=68.0,
        boil_kettle_volume_l=70.0,
        whirlpool_isomerization_min=12.0,
        heating_rate_c_per_min=1.2,
        cooling_shrinkage_pct=4.0,
        energy_source="fluessiggas",
        energy_price_per_unit=2.80,
        thermal_efficiency_pct=55.0,
        energy_cost_per_brew=5.5,
        notes="50-Liter-Gas-Anlage – 7 L Vorlagewasser im Läuterbottich verhindern Durchplätschern.",
    )
    session.add_all([eq_20l, eq_50l])

    # 2. Water profiles
    wp_leitung = WaterProfile(
        name="Stadtwasser (Mittelhart)",
        is_default=True,
        calcium_mg_l=78.0,
        magnesium_mg_l=19.0,
        sodium_mg_l=14.0,
        sulfate_mg_l=42.0,
        chloride_mg_l=28.0,
        bicarbonate_mg_l=235.0,
        ph=7.5,
        notes="Typisches mittelhartes Leitungswasser.",
    )
    wp_pilsen = WaterProfile(
        name="Pilsen (Sehr weich)",
        is_default=False,
        calcium_mg_l=10.0,
        magnesium_mg_l=3.0,
        sodium_mg_l=3.0,
        sulfate_mg_l=10.0,
        chloride_mg_l=8.0,
        bicarbonate_mg_l=22.0,
        ph=7.0,
    )
    session.add_all([wp_leitung, wp_pilsen])

    # 3. Malts (with realistic EBC ranges & suppliers)
    m_pilsner = Malt(name="Pilsner Malz", category="Basismalz", color_ebc=3.5, color_ebc_min=2.5, color_ebc_max=4.5, extract_potential_pct=81.0, max_share_pct=100.0, stock_kg=18.5, price_per_kg=2.40, supplier_id=sup_weyermann.id)
    m_pale = Malt(name="Pale Ale Malz", category="Basismalz", color_ebc=6.5, color_ebc_min=5.5, color_ebc_max=7.5, extract_potential_pct=80.0, max_share_pct=100.0, stock_kg=12.0, price_per_kg=2.60, supplier_id=sup_weyermann.id)
    m_muenchner = Malt(name="Münchner Malz Typ II", category="Basismalz", color_ebc=22.5, color_ebc_min=20.0, color_ebc_max=25.0, extract_potential_pct=79.0, max_share_pct=100.0, stock_kg=6.5, price_per_kg=2.75, supplier_id=sup_weyermann.id)
    m_carapils = Malt(name="Carapils", category="Karamellmalz", color_ebc=4.0, color_ebc_min=2.5, color_ebc_max=6.5, extract_potential_pct=75.0, max_share_pct=15.0, stock_kg=1.5, price_per_kg=3.30, supplier_id=sup_weyermann.id)
    m_caramuench = Malt(name="Caramünch II", category="Karamellmalz", color_ebc=120.0, color_ebc_min=110.0, color_ebc_max=130.0, extract_potential_pct=74.0, max_share_pct=20.0, stock_kg=2.8, price_per_kg=3.40, supplier_id=sup_weyermann.id)
    m_weizen = Malt(name="Weizenmalz hell", category="Basismalz", color_ebc=4.5, color_ebc_min=3.0, color_ebc_max=5.5, extract_potential_pct=82.0, max_share_pct=70.0, stock_kg=5.0, price_per_kg=2.70, supplier_id=sup_weyermann.id)
    session.add_all([m_pilsner, m_pale, m_muenchner, m_carapils, m_caramuench, m_weizen])

    # 4. Hops (with alpha-acid ranges & suppliers)
    h_hallertauer = Hop(name="Hallertauer Mittelfrüh", alpha_acid_pct=4.2, alpha_acid_min=3.2, alpha_acid_max=5.5, hop_form="Pellets", hop_type="Aroma", harvest_year=2025, stock_g=180.0, price_per_100g=5.80, supplier_id=sup_hopfen.id, aroma_notes="Blumig, feinwürzig, edle Kräuter")
    h_magnum = Hop(name="Hallertauer Magnum", alpha_acid_pct=13.5, alpha_acid_min=12.0, alpha_acid_max=15.0, hop_form="Pellets", hop_type="Bitter", harvest_year=2025, stock_g=140.0, price_per_100g=4.90, supplier_id=sup_hopfen.id, aroma_notes="Saubere Bittere, dezent fruchtig")
    h_citra = Hop(name="Citra", alpha_acid_pct=12.4, alpha_acid_min=11.0, alpha_acid_max=13.5, hop_form="Pellets", hop_type="Aroma", harvest_year=2025, stock_g=160.0, price_per_100g=7.90, supplier_id=sup_hopfen.id, aroma_notes="Grapefruit, Maracuja, Limette, Litschi")
    h_mosaic = Hop(name="Mosaic", alpha_acid_pct=11.8, alpha_acid_min=10.5, alpha_acid_max=13.0, hop_form="Pellets", hop_type="Universal", harvest_year=2025, stock_g=40.0, price_per_100g=7.60, supplier_id=sup_hopfen.id, aroma_notes="Blaubeere, Mango, Pinie, Zitrus")
    session.add_all([h_hallertauer, h_magnum, h_citra, h_mosaic])

    # 5. Yeasts (with attenuation ranges & suppliers)
    y_3470 = Yeast(name="Fermentis SafLager W-34/70", yeast_type="Untergärig", yeast_form="Trocken", attenuation_pct=82.0, attenuation_min_pct=80.0, attenuation_max_pct=84.0, temp_min_c=9.0, temp_max_c=15.0, flocculation="Hoch", stock_units=3.0, price_per_unit=5.20, supplier_id=sup_hbv.id)
    y_us05 = Yeast(name="Fermentis SafAle US-05", yeast_type="Obergärig", yeast_form="Trocken", attenuation_pct=81.0, attenuation_min_pct=78.0, attenuation_max_pct=83.0, temp_min_c=18.0, temp_max_c=22.0, flocculation="Mittel", stock_units=4.0, price_per_unit=4.20, supplier_id=sup_hbv.id)
    y_wb06 = Yeast(name="Lallemand Munich Classic", yeast_type="Weizen", yeast_form="Trocken", attenuation_pct=77.0, attenuation_min_pct=74.0, attenuation_max_pct=80.0, temp_min_c=17.0, temp_max_c=22.0, flocculation="Niedrig", stock_units=0.5, price_per_unit=4.90, supplier_id=sup_hbv.id)
    session.add_all([y_3470, y_us05, y_wb06])

    # 6. Misc ingredients
    misc_irish = MiscIngredient(name="Irish Moss", category="Klärmittel", unit="g", extract_potential_pct=0.0, color_ebc=0.0, stock_amount=85.0, price_per_unit=0.08, supplier_id=sup_hbv.id)
    misc_zucker = MiscIngredient(name="Haushaltszucker (Saccharose)", category="Zucker/Honig", unit="g", extract_potential_pct=100.0, color_ebc=0.0, stock_amount=1000.0, price_per_unit=0.002, supplier_id=sup_hbv.id)
    session.add_all([misc_irish, misc_zucker])
    await session.flush()

    # 7. Normalized recipes
    rec_helles = Recipe(
        name="Münchner Helles Klassik",
        style="Münchner Helles",
        version="1.2",
        is_locked=False,
        description="Schlankes, süffiges Helles mit edler Hallertauer Hopfenblume und weichem Malzkörper.",
        notes="Kalt bei 10 °C anstellen, Diacetylrast bei 14 °C gegen Ende der Hauptgärung.",
        equipment_id=eq_20l.id,
        water_profile_id=wp_leitung.id,
        target_volume_l=20.0,
        og_mode="target_og",
        target_og_plato=11.8,
        ibu_mode="target_ibu",
        target_ibu=19.0,
        boil_time_min=60,
        mash_water_ratio_l_per_kg=3.5,
        mash_efficiency_pct=65.0,
        evaporation_rate_l_per_h=3.0,
        trub_loss_l=1.5,
        underlet_water_l=4.0,
        target_co2_g_l=5.2,
        mash_in_target_temp_c=55.0,
        malts=[
            RecipeMalt(malt_id=m_pilsner.id, name=m_pilsner.name, category="Basismalz", share_pct=85.0, amount_kg=3.2, color_ebc=3.5, color_ebc_min=2.5, color_ebc_max=4.5, extract_potential_pct=81.0, max_share_pct=100.0, price_per_kg=2.40, sort_order=0),
            RecipeMalt(malt_id=m_muenchner.id, name=m_muenchner.name, category="Basismalz", share_pct=10.0, amount_kg=0.4, color_ebc=22.5, color_ebc_min=20.0, color_ebc_max=25.0, extract_potential_pct=79.0, max_share_pct=100.0, price_per_kg=2.75, sort_order=1),
            RecipeMalt(malt_id=m_carapils.id, name=m_carapils.name, category="Karamellmalz", share_pct=5.0, amount_kg=0.2, color_ebc=4.0, color_ebc_min=2.5, color_ebc_max=6.5, extract_potential_pct=75.0, max_share_pct=15.0, price_per_kg=3.30, sort_order=2),
        ],
        hops=[
            RecipeHop(hop_id=h_hallertauer.id, name=h_hallertauer.name, alpha_acid_pct=4.2, alpha_acid_min=3.2, alpha_acid_max=5.5, hop_form="Pellets", amount_g=24.0, ibu_share_pct=75.0, dosage_g_per_l=1.2, use_ratio_dosage=False, boil_time_min=60, addition_stage="vorderwuerze", aroma_notes=h_hallertauer.aroma_notes, price_per_100g=5.80, sort_order=0),
            RecipeHop(hop_id=h_hallertauer.id, name=h_hallertauer.name, alpha_acid_pct=4.2, alpha_acid_min=3.2, alpha_acid_max=5.5, hop_form="Pellets", amount_g=16.0, ibu_share_pct=25.0, dosage_g_per_l=0.8, use_ratio_dosage=False, boil_time_min=10, addition_stage="kochen", aroma_notes=h_hallertauer.aroma_notes, price_per_100g=5.80, sort_order=1),
        ],
        yeasts=[
            RecipeYeast(yeast_id=y_3470.id, name=y_3470.name, yeast_type="Untergärig", yeast_form="Trocken", attenuation_pct=82.0, attenuation_min_pct=80.0, attenuation_max_pct=84.0, units=2.0, units_per_20l=2.0, use_ratio_dosage=True, price_per_unit=5.20),
        ],
        mash_steps=[
            RecipeMashStep(name="Einmaischen", step_type="einmaischen", temp_c=55.0, duration_min=0, notes="Langsam schütten und klumpenfrei einrühren", sort_order=0),
            RecipeMashStep(name="Eiweißrast", step_type="temperatur", temp_c=55.0, duration_min=10, notes="Schaumstabilität erhalten", sort_order=1),
            RecipeMashStep(name="Maltoserast", step_type="temperatur", temp_c=63.0, duration_min=35, notes="Schlanker Körper", sort_order=2),
            RecipeMashStep(name="Verzuckerungsrast", step_type="temperatur", temp_c=72.0, duration_min=20, notes="Jodprobe am Ende!", sort_order=3),
            RecipeMashStep(name="Abmaischen", step_type="temperatur", temp_c=78.0, duration_min=5, notes="15 min Läuterruhe einhalten", sort_order=4),
        ],
        water_additions=[
            RecipeWaterAddition(agent="milchsaeure_80", amount=7.5, amount_per_10l=2.5, use_ratio_dosage=True, target_water="gesamt", notes="Restalkalität Richtung 0 °dH senken"),
            RecipeWaterAddition(agent="calciumchlorid", amount=2.5, amount_per_10l=0.8, use_ratio_dosage=True, target_water="gesamt", notes="Weiches Mundgefühl"),
        ],
    )

    rec_ipa = Recipe(
        name="Pacific Crest IPA",
        style="West Coast IPA",
        version="2.0",
        is_locked=False,
        description="Knackig bitteres, trockenes West Coast IPA mit intensiven Zitrus-, Maracuja- und Piniennoten.",
        notes="Whirlpool bei 80 °C für 15 min halten; Stopfen ab Tag 4 für 4 Tage.",
        equipment_id=eq_20l.id,
        water_profile_id=wp_leitung.id,
        target_volume_l=20.0,
        og_mode="target_og",
        target_og_plato=15.4,
        ibu_mode="target_ibu",
        target_ibu=58.0,
        boil_time_min=60,
        mash_water_ratio_l_per_kg=3.3,
        mash_efficiency_pct=65.0,
        evaporation_rate_l_per_h=3.0,
        trub_loss_l=1.8,
        underlet_water_l=4.0,
        whirlpool_isomerization_min=12.0,
        target_co2_g_l=4.8,
        mash_in_target_temp_c=65.0,
        malts=[
            RecipeMalt(malt_id=m_pale.id, name=m_pale.name, category="Basismalz", share_pct=88.0, amount_kg=4.4, color_ebc=6.5, color_ebc_min=5.5, color_ebc_max=7.5, extract_potential_pct=80.0, max_share_pct=100.0, price_per_kg=2.60, sort_order=0),
            RecipeMalt(malt_id=m_muenchner.id, name=m_muenchner.name, category="Basismalz", share_pct=8.0, amount_kg=0.4, color_ebc=22.5, color_ebc_min=20.0, color_ebc_max=25.0, extract_potential_pct=79.0, max_share_pct=100.0, price_per_kg=2.75, sort_order=1),
            RecipeMalt(malt_id=m_caramuench.id, name=m_caramuench.name, category="Karamellmalz", share_pct=4.0, amount_kg=0.2, color_ebc=120.0, color_ebc_min=110.0, color_ebc_max=130.0, extract_potential_pct=74.0, max_share_pct=20.0, price_per_kg=3.40, sort_order=2),
        ],
        hops=[
            RecipeHop(hop_id=h_magnum.id, name=h_magnum.name, alpha_acid_pct=13.5, alpha_acid_min=12.0, alpha_acid_max=15.0, hop_form="Pellets", amount_g=22.0, ibu_share_pct=65.0, dosage_g_per_l=1.1, use_ratio_dosage=False, boil_time_min=60, addition_stage="kochen", aroma_notes=h_magnum.aroma_notes, price_per_100g=4.90, sort_order=0),
            RecipeHop(hop_id=h_citra.id, name=h_citra.name, alpha_acid_pct=12.4, alpha_acid_min=11.0, alpha_acid_max=13.5, hop_form="Pellets", amount_g=25.0, ibu_share_pct=35.0, dosage_g_per_l=1.25, use_ratio_dosage=False, boil_time_min=10, addition_stage="kochen", aroma_notes=h_citra.aroma_notes, price_per_100g=7.90, sort_order=1),
            RecipeHop(hop_id=h_mosaic.id, name=h_mosaic.name, alpha_acid_pct=11.8, alpha_acid_min=10.5, alpha_acid_max=13.0, hop_form="Pellets", amount_g=36.0, ibu_share_pct=0.0, dosage_g_per_l=1.8, use_ratio_dosage=True, boil_time_min=15, whirlpool_temp_c=80.0, addition_stage="whirlpool", aroma_notes=h_mosaic.aroma_notes, price_per_100g=7.60, sort_order=2),
            RecipeHop(hop_id=h_citra.id, name=h_citra.name, alpha_acid_pct=12.4, alpha_acid_min=11.0, alpha_acid_max=13.5, hop_form="Pellets", amount_g=50.0, ibu_share_pct=0.0, dosage_g_per_l=2.5, use_ratio_dosage=True, boil_time_min=0, addition_stage="stopfen", dry_hop_days=4, aroma_notes=h_citra.aroma_notes, price_per_100g=7.90, sort_order=3),
        ],
        yeasts=[
            RecipeYeast(yeast_id=y_us05.id, name=y_us05.name, yeast_type="Obergärig", yeast_form="Trocken", attenuation_pct=81.0, attenuation_min_pct=78.0, attenuation_max_pct=83.0, units=1.5, units_per_20l=1.5, use_ratio_dosage=True, price_per_unit=4.20),
        ],
        miscs=[
            RecipeMisc(misc_id=misc_irish.id, name=misc_irish.name, category="Klärmittel", unit="g", amount=5.0, amount_per_l=0.25, use_ratio_dosage=True, addition_stage="kochen", addition_time_min=10, price_per_unit=0.08),
        ],
        mash_steps=[
            RecipeMashStep(name="Einmaischen", step_type="einmaischen", temp_c=65.0, duration_min=0, sort_order=0),
            RecipeMashStep(name="Kombirast (trocken)", step_type="temperatur", temp_c=65.0, duration_min=60, notes="Jodprobe vor Abmaischen", sort_order=1),
            RecipeMashStep(name="Abmaischen", step_type="temperatur", temp_c=78.0, duration_min=10, sort_order=2),
        ],
        water_additions=[
            RecipeWaterAddition(agent="milchsaeure_80", amount=6.0, amount_per_10l=2.0, use_ratio_dosage=True, target_water="gesamt"),
            RecipeWaterAddition(agent="braugips", amount=6.0, amount_per_10l=2.0, use_ratio_dosage=True, target_water="gesamt", notes="Sulfatbetont für trockene Bittere"),
        ],
    )

    rec_weizen = Recipe(
        name="Sommer-Hefeweizen",
        style="Bayerisches Weißbier",
        version="1.0",
        is_locked=False,
        description="Fruchtig-spritziges Weißbier mit feinen Bananen- und Nelkennoten.",
        equipment_id=eq_20l.id,
        water_profile_id=wp_leitung.id,
        target_volume_l=20.0,
        og_mode="target_og",
        target_og_plato=12.6,
        ibu_mode="target_ibu",
        target_ibu=14.0,
        boil_time_min=60,
        mash_water_ratio_l_per_kg=3.5,
        mash_efficiency_pct=65.0,
        evaporation_rate_l_per_h=3.0,
        trub_loss_l=1.5,
        underlet_water_l=4.0,
        target_co2_g_l=6.8,
        mash_in_target_temp_c=45.0,
        malts=[
            RecipeMalt(malt_id=m_weizen.id, name=m_weizen.name, category="Basismalz", share_pct=55.0, amount_kg=2.2, color_ebc=4.5, color_ebc_min=3.0, color_ebc_max=5.5, extract_potential_pct=82.0, max_share_pct=70.0, price_per_kg=2.70, sort_order=0),
            RecipeMalt(malt_id=m_pilsner.id, name=m_pilsner.name, category="Basismalz", share_pct=35.0, amount_kg=1.4, color_ebc=3.5, color_ebc_min=2.5, color_ebc_max=4.5, extract_potential_pct=81.0, max_share_pct=100.0, price_per_kg=2.40, sort_order=1),
            RecipeMalt(malt_id=m_muenchner.id, name=m_muenchner.name, category="Basismalz", share_pct=10.0, amount_kg=0.4, color_ebc=22.5, color_ebc_min=20.0, color_ebc_max=25.0, extract_potential_pct=79.0, max_share_pct=100.0, price_per_kg=2.75, sort_order=2),
        ],
        hops=[
            RecipeHop(hop_id=h_hallertauer.id, name=h_hallertauer.name, alpha_acid_pct=4.2, alpha_acid_min=3.2, alpha_acid_max=5.5, hop_form="Pellets", amount_g=20.0, ibu_share_pct=100.0, dosage_g_per_l=1.0, use_ratio_dosage=False, boil_time_min=60, addition_stage="kochen", aroma_notes=h_hallertauer.aroma_notes, price_per_100g=5.80, sort_order=0),
        ],
        yeasts=[
            RecipeYeast(yeast_id=y_wb06.id, name=y_wb06.name, yeast_type="Weizen", yeast_form="Trocken", attenuation_pct=77.0, attenuation_min_pct=74.0, attenuation_max_pct=80.0, units=1.0, units_per_20l=1.0, use_ratio_dosage=True, price_per_unit=4.90),
        ],
        mash_steps=[
            RecipeMashStep(name="Ferulasäurerast", step_type="einmaischen", temp_c=45.0, duration_min=15, notes="Für klassische Nelkenaromen", sort_order=0),
            RecipeMashStep(name="Maltoserast (Infusion)", step_type="infusion", temp_c=63.0, duration_min=30, infusion_water_temp_c=98.0, sort_order=1),
            RecipeMashStep(name="Verzuckerungsrast", step_type="temperatur", temp_c=72.0, duration_min=20, sort_order=2),
            RecipeMashStep(name="Abmaischen", step_type="temperatur", temp_c=78.0, duration_min=5, sort_order=3),
        ],
    )
    session.add_all([rec_helles, rec_ipa, rec_weizen])
    await session.flush()

    # 8. Concrete numbered brews
    now = datetime.now(UTC)
    brewed_1 = now - timedelta(days=21)
    bottled_1 = now - timedelta(days=6)
    sud_1 = Brew(
        brew_number=1,
        bottle_lot_code="BF-01-H7K4",
        best_before_date=(bottled_1 + timedelta(days=180)).date(),
        recipe_id=rec_helles.id,
        name="Münchner Helles Klassik",
        style="Münchner Helles",
        status="abgefuellt",
        equipment_id=eq_20l.id,
        water_profile_id=wp_leitung.id,
        target_volume_l=20.0,
        og_mode="target_og",
        target_og_plato=11.8,
        ibu_mode="target_ibu",
        target_ibu=19.0,
        boil_time_min=60,
        mash_water_ratio_l_per_kg=3.5,
        mash_efficiency_pct=65.0,
        evaporation_rate_l_per_h=3.0,
        trub_loss_l=1.5,
        underlet_water_l=4.0,
        target_co2_g_l=5.2,
        mash_in_target_temp_c=55.0,
        inventory_deducted=True,
        brewed_at=brewed_1,
        measured_pre_boil_volume_l=24.8,
        measured_pre_boil_plato=10.3,
        measured_post_boil_volume_l=20.4,
        measured_og_plato=11.9,
        measured_mash_ph=5.42,
        svp_fg_plato=2.1,
        brew_day_notes="Sehr sauberes Läutern dank 4 L Vorlagewasser, glanzklare Würze.",
        bottled_at=bottled_1,
        bottled_volume_l=19.2,
        measured_fg_plato=2.2,
        bottling_temp_c=11.0,
        priming_agent="haushaltszucker",
        tasting_notes="Glanzfein, fester weißer Schaum, malzbetont-weicher Antrunk, feine Hallertauer Hopfenblume im Abgang.",
        rating=5,
        malts=[
            BrewMalt(malt_id=m_pilsner.id, name=m_pilsner.name, category="Basismalz", share_pct=85.0, amount_kg=3.2, color_ebc=3.5, color_ebc_min=2.5, color_ebc_max=4.5, extract_potential_pct=81.0, max_share_pct=100.0, price_per_kg=2.40, sort_order=0),
            BrewMalt(malt_id=m_muenchner.id, name=m_muenchner.name, category="Basismalz", share_pct=10.0, amount_kg=0.4, color_ebc=22.5, color_ebc_min=20.0, color_ebc_max=25.0, extract_potential_pct=79.0, max_share_pct=100.0, price_per_kg=2.75, sort_order=1),
            BrewMalt(malt_id=m_carapils.id, name=m_carapils.name, category="Karamellmalz", share_pct=5.0, amount_kg=0.2, color_ebc=4.0, color_ebc_min=2.5, color_ebc_max=6.5, extract_potential_pct=75.0, max_share_pct=15.0, price_per_kg=3.30, sort_order=2),
        ],
        hops=[
            BrewHop(hop_id=h_hallertauer.id, name=h_hallertauer.name, alpha_acid_pct=4.2, alpha_acid_min=3.2, alpha_acid_max=5.5, hop_form="Pellets", amount_g=24.0, ibu_share_pct=75.0, dosage_g_per_l=1.2, use_ratio_dosage=False, boil_time_min=60, addition_stage="vorderwuerze", aroma_notes=h_hallertauer.aroma_notes, price_per_100g=5.80, sort_order=0),
            BrewHop(hop_id=h_hallertauer.id, name=h_hallertauer.name, alpha_acid_pct=4.2, alpha_acid_min=3.2, alpha_acid_max=5.5, hop_form="Pellets", amount_g=16.0, ibu_share_pct=25.0, dosage_g_per_l=0.8, use_ratio_dosage=False, boil_time_min=10, addition_stage="kochen", aroma_notes=h_hallertauer.aroma_notes, price_per_100g=5.80, sort_order=1),
        ],
        yeasts=[
            BrewYeast(yeast_id=y_3470.id, name=y_3470.name, yeast_type="Untergärig", yeast_form="Trocken", attenuation_pct=82.0, attenuation_min_pct=80.0, attenuation_max_pct=84.0, units=2.0, units_per_20l=2.0, use_ratio_dosage=True, price_per_unit=5.20),
        ],
        mash_steps=[
            BrewMashStep(name="Einmaischen", step_type="einmaischen", temp_c=55.0, duration_min=0, sort_order=0),
            BrewMashStep(name="Eiweißrast", step_type="temperatur", temp_c=55.0, duration_min=10, sort_order=1),
            BrewMashStep(name="Maltoserast", step_type="temperatur", temp_c=63.0, duration_min=35, sort_order=2),
            BrewMashStep(name="Verzuckerungsrast", step_type="temperatur", temp_c=72.0, duration_min=20, sort_order=3),
            BrewMashStep(name="Abmaischen", step_type="temperatur", temp_c=78.0, duration_min=5, sort_order=4),
        ],
        water_additions=[
            BrewWaterAddition(agent="milchsaeure_80", amount=7.5, amount_per_10l=2.5, use_ratio_dosage=True, target_water="gesamt"),
            BrewWaterAddition(agent="calciumchlorid", amount=2.5, amount_per_10l=0.8, use_ratio_dosage=True, target_water="gesamt"),
        ],
        fermentation_entries=[
            FermentationEntry(measured_at=brewed_1, reading_type="plato", raw_value=11.9, temp_c=10.5, notes="Anstellen mit W-34/70"),
            FermentationEntry(measured_at=brewed_1 + timedelta(days=3), reading_type="plato", raw_value=8.6, temp_c=11.0, notes="Hochkräusen"),
            FermentationEntry(measured_at=brewed_1 + timedelta(days=7), reading_type="plato", raw_value=4.2, temp_c=11.5, notes="Gleichmäßige Gärung"),
            FermentationEntry(measured_at=brewed_1 + timedelta(days=11), reading_type="plato", raw_value=2.4, temp_c=14.0, notes="Diacetylrast"),
            FermentationEntry(measured_at=brewed_1 + timedelta(days=14), reading_type="plato", raw_value=2.2, temp_c=11.0, notes="Restextrakt stabil"),
        ],
    )

    brewed_2 = now - timedelta(days=6)
    sud_2 = Brew(
        brew_number=2,
        bottle_lot_code="BF-02-P9M2",
        best_before_date=(now + timedelta(days=150)).date(),
        recipe_id=rec_ipa.id,
        name="Pacific Crest IPA – Herbstsud",
        style="West Coast IPA",
        status="gaerung",
        equipment_id=eq_20l.id,
        water_profile_id=wp_leitung.id,
        target_volume_l=20.0,
        og_mode="target_og",
        target_og_plato=15.4,
        ibu_mode="target_ibu",
        target_ibu=58.0,
        boil_time_min=60,
        mash_water_ratio_l_per_kg=3.3,
        mash_efficiency_pct=65.0,
        evaporation_rate_l_per_h=3.0,
        trub_loss_l=1.8,
        underlet_water_l=4.0,
        whirlpool_isomerization_min=12.0,
        target_co2_g_l=4.8,
        mash_in_target_temp_c=65.0,
        inventory_deducted=True,
        brewed_at=brewed_2,
        measured_pre_boil_volume_l=25.0,
        measured_pre_boil_plato=13.5,
        measured_post_boil_volume_l=20.1,
        measured_og_plato=15.6,
        measured_mash_ph=5.36,
        brew_day_notes="Whirlpool bei 80 °C 15 min gehalten.",
        tasting_notes="Tropische Grapefruit- und Maracuja-Aromen treffen auf eine klare, trockene Bittere.",
        malts=[
            BrewMalt(malt_id=m_pale.id, name=m_pale.name, category="Basismalz", share_pct=88.0, amount_kg=4.4, color_ebc=6.5, color_ebc_min=5.5, color_ebc_max=7.5, extract_potential_pct=80.0, max_share_pct=100.0, price_per_kg=2.60, sort_order=0),
            BrewMalt(malt_id=m_muenchner.id, name=m_muenchner.name, category="Basismalz", share_pct=8.0, amount_kg=0.4, color_ebc=22.5, color_ebc_min=20.0, color_ebc_max=25.0, extract_potential_pct=79.0, max_share_pct=100.0, price_per_kg=2.75, sort_order=1),
            BrewMalt(malt_id=m_caramuench.id, name=m_caramuench.name, category="Karamellmalz", share_pct=4.0, amount_kg=0.2, color_ebc=120.0, color_ebc_min=110.0, color_ebc_max=130.0, extract_potential_pct=74.0, max_share_pct=20.0, price_per_kg=3.40, sort_order=2),
        ],
        hops=[
            BrewHop(hop_id=h_magnum.id, name=h_magnum.name, alpha_acid_pct=13.5, alpha_acid_min=12.0, alpha_acid_max=15.0, hop_form="Pellets", amount_g=22.0, ibu_share_pct=65.0, dosage_g_per_l=1.1, use_ratio_dosage=False, boil_time_min=60, addition_stage="kochen", aroma_notes=h_magnum.aroma_notes, price_per_100g=4.90, sort_order=0),
            BrewHop(hop_id=h_citra.id, name=h_citra.name, alpha_acid_pct=12.4, alpha_acid_min=11.0, alpha_acid_max=13.5, hop_form="Pellets", amount_g=25.0, ibu_share_pct=35.0, dosage_g_per_l=1.25, use_ratio_dosage=False, boil_time_min=10, addition_stage="kochen", aroma_notes=h_citra.aroma_notes, price_per_100g=7.90, sort_order=1),
            BrewHop(hop_id=h_mosaic.id, name=h_mosaic.name, alpha_acid_pct=11.8, alpha_acid_min=10.5, alpha_acid_max=13.0, hop_form="Pellets", amount_g=36.0, ibu_share_pct=0.0, dosage_g_per_l=1.8, use_ratio_dosage=True, boil_time_min=15, whirlpool_temp_c=80.0, addition_stage="whirlpool", aroma_notes=h_mosaic.aroma_notes, price_per_100g=7.60, sort_order=2),
            BrewHop(hop_id=h_citra.id, name=h_citra.name, alpha_acid_pct=12.4, alpha_acid_min=11.0, alpha_acid_max=13.5, hop_form="Pellets", amount_g=50.0, ibu_share_pct=0.0, dosage_g_per_l=2.5, use_ratio_dosage=True, boil_time_min=0, addition_stage="stopfen", dry_hop_days=4, aroma_notes=h_citra.aroma_notes, price_per_100g=7.90, sort_order=3),
        ],
        yeasts=[
            BrewYeast(yeast_id=y_us05.id, name=y_us05.name, yeast_type="Obergärig", yeast_form="Trocken", attenuation_pct=81.0, attenuation_min_pct=78.0, attenuation_max_pct=83.0, units=1.5, units_per_20l=1.5, use_ratio_dosage=True, price_per_unit=4.20),
        ],
        miscs=[
            BrewMisc(misc_id=misc_irish.id, name=misc_irish.name, category="Klärmittel", unit="g", amount=5.0, amount_per_l=0.25, use_ratio_dosage=True, addition_stage="kochen", addition_time_min=10, price_per_unit=0.08),
        ],
        mash_steps=[
            BrewMashStep(name="Einmaischen", step_type="einmaischen", temp_c=65.0, duration_min=0, sort_order=0),
            BrewMashStep(name="Kombirast (trocken)", step_type="temperatur", temp_c=65.0, duration_min=60, sort_order=1),
            BrewMashStep(name="Abmaischen", step_type="temperatur", temp_c=78.0, duration_min=10, sort_order=2),
        ],
        water_additions=[
            BrewWaterAddition(agent="milchsaeure_80", amount=6.0, amount_per_10l=2.0, use_ratio_dosage=True, target_water="gesamt"),
            BrewWaterAddition(agent="braugips", amount=6.0, amount_per_10l=2.0, use_ratio_dosage=True, target_water="gesamt"),
        ],
        fermentation_entries=[
            FermentationEntry(measured_at=brewed_2, reading_type="brix", raw_value=16.0, temp_c=19.5, notes="Refraktometer beim Anstellen"),
            FermentationEntry(measured_at=brewed_2 + timedelta(days=2), reading_type="brix", raw_value=11.4, temp_c=20.2, notes="Starke Gärung"),
            FermentationEntry(measured_at=brewed_2 + timedelta(days=4), reading_type="brix", raw_value=8.5, temp_c=20.0, notes="Stopfhopfen Citra 2,5 g/L gegeben"),
            FermentationEntry(measured_at=brewed_2 + timedelta(days=6), reading_type="brix", raw_value=7.9, temp_c=20.0, notes="Fast endvergoren"),
        ],
    )
    session.add_all([sud_1, sud_2])
    await session.flush()

    # 9. Sample brew calendar & tasting
    today = date.today()
    next_feb = date(today.year + (1 if today.month >= 3 else 0), 2, 12)
    ev_starkbier = BrewCalendarEvent(
        title="Starkbierverkostung",
        event_type="verkostung",
        event_date=next_feb,
        lead_time_weeks=16,
        planned_volume_l=20.0,
        is_recurring_yearly=True,
        recipe_id=rec_helles.id,
        notes="16 Wochen Vorlauf – Erinnerung bereits im Oktober zum rechtzeitigen Einbrauen & Kaltlagern!",
    )
    ev_sommer = BrewCalendarEvent(
        title="Gartenfest mit Freunden",
        event_type="fest",
        event_date=today - timedelta(days=5),
        lead_time_weeks=6,
        planned_volume_l=20.0,
        recipe_id=rec_helles.id,
        brew_id=sud_1.id,
        consumed_volume_l=18.5,
        guests_count=14,
        feedback_rating=5,
        feedback_notes="Das Helle kam hervorragend an – sehr süffig, beim nächsten Mal gerne 30 L brauen.",
    )
    tasting = TastingSession(
        title="Vergleichsverkostung Hausbrauerei",
        tasted_at=today - timedelta(days=2),
        is_blind=True,
        is_revealed=False,
        location="Braukeller",
        notes="Blindverkostung zur Qualitätskontrolle",
        entries=[
            TastingEntry(
                sample_code="Probe A",
                brew_id=sud_1.id,
                beer_name=sud_1.name,
                beer_style=sud_1.style,
                taster_name="Braumeister",
                appearance_score=5,
                aroma_score=4,
                taste_score=5,
                mouthfeel_score=5,
                overall_score=9,
                aroma_notes="Fein blumig, frisches Getreide, sehr sauber",
                notes="Glanzklar, feinporiger Schaum, extrem hoher Trinkfluss.",
            ),
        ],
    )
    session.add_all([ev_starkbier, ev_sommer, tasting])
    await session.flush()
    return True

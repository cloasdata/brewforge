from __future__ import annotations

from brewforge.services.brewing_review import run_brewing_review


def test_review_flags_high_ph_kettle_overflow_and_co2_safety() -> None:
    review = run_brewing_review(
        og_mode="target_og",
        ibu_mode="target_ibu",
        og_plato=12.5,
        total_ibu=25.0,
        bu_gu_ratio=0.5,
        color_ebc=7.0,
        boil_time_min=60,
        target_volume_l=20.0,
        target_co2_g_l=8.2,  # Above 7.5 g/L -> bottle bomb warning!
        malts=[{"name": "Pilsner", "category": "Basismalz", "share_pct": 100.0, "max_share_pct": 100.0}],
        hops=[{"name": "Magnum", "addition_stage": "kochen", "boil_time_min": 60, "ibu_share_pct": 100.0}],
        yeasts=[{"name": "US-05", "yeast_type": "Obergärig", "effective_units": 1.0}],
        mash_steps=[{"name": "Kombirast", "temp_c": 67.0, "duration_min": 60}],
        mash_volume_l=26.0,
        pre_boil_volume_l=28.0,
        underlet_water_l=4.0,
        sparge_water_l=6.0,
        mash_tun_volume_l=27.0,
        boil_kettle_volume_l=29.0,  # > 90% -> boil-over risk!
        water_ra_dh=8.0,
        estimated_mash_ph=5.85,  # Too high!
        calcium_mg_l=70.0,
    )
    assert review.status == "warnung"
    assert review.warning_count >= 3
    assert review.score < 60
    titles = " ".join(f.title for f in review.findings)
    assert "Karbonisierung" in titles
    assert "Maische-pH" in titles
    assert "Überkochgefahr" in titles


def test_review_flags_thick_mash_with_high_evaporation() -> None:
    review = run_brewing_review(
        og_mode="target_og",
        ibu_mode="target_ibu",
        og_plato=13.0,
        total_ibu=28.0,
        bu_gu_ratio=0.55,
        color_ebc=10.0,
        boil_time_min=60,
        target_volume_l=50.0,
        target_co2_g_l=5.0,
        malts=[{"name": "Pilsner", "category": "Basismalz", "share_pct": 100.0, "max_share_pct": 100.0}],
        hops=[{"name": "Magnum", "addition_stage": "kochen", "boil_time_min": 60, "ibu_share_pct": 100.0}],
        yeasts=[{"name": "US-05", "yeast_type": "Obergärig", "effective_units": 3.0}],
        mash_steps=[{"name": "Kombirast", "temp_c": 67.0, "duration_min": 60}],
        mash_volume_l=45.0,
        pre_boil_volume_l=62.0,
        underlet_water_l=2.0,
        sparge_water_l=20.0,
        mash_tun_volume_l=65.0,
        boil_kettle_volume_l=75.0,
        mash_water_ratio_l_per_kg=3.3,
        recommended_mash_water_ratio_l_per_kg=4.0,
        mash_thickness_status="thick",
        evaporation_rate_l_per_h=6.5,
    )
    assert any("Maische recht dick" in f.title for f in review.findings)


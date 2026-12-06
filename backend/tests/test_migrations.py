"""Production zero-data-loss incremental schema upgrade tests."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from sqlalchemy import select

from brewforge.db.session import DatabaseManager
from brewforge.models import AppSettings, Brew, Equipment, Recipe, User, Yeast
from brewforge.services.calculation_service import compute_calculations


@pytest.mark.asyncio
async def test_incremental_migration_preserves_existing_production_data(tmp_path: Path) -> None:
    """Simulate a pre-upgrade production SQLite database and verify zero-data-loss migration."""
    db_file = tmp_path / "prod_legacy.sqlite3"
    raw = sqlite3.connect(db_file)
    cur = raw.cursor()

    # Legacy schemas BEFORE vessel geometry, water blending, recipe carbonation, KBH2 mash steps & brew start num
    cur.executescript(
        """
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username VARCHAR(80) NOT NULL UNIQUE,
            display_name VARCHAR(120) NOT NULL DEFAULT '',
            password_hash VARCHAR(255) NOT NULL,
            is_admin BOOLEAN NOT NULL DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO users (username, display_name, password_hash, is_admin)
        VALUES ('master', 'Braumeister Prod', 'scrypt$dummy$dummy', 1);

        CREATE TABLE app_settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            crm_enabled BOOLEAN NOT NULL DEFAULT 0,
            mcp_enabled BOOLEAN NOT NULL DEFAULT 0,
            wizard_completed BOOLEAN NOT NULL DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO app_settings (crm_enabled, mcp_enabled, wizard_completed) VALUES (0, 0, 1);

        CREATE TABLE equipment (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name VARCHAR(120) NOT NULL UNIQUE,
            is_default BOOLEAN NOT NULL DEFAULT 1,
            mash_efficiency_pct FLOAT NOT NULL DEFAULT 65.0,
            evaporation_rate_l_per_h FLOAT NOT NULL DEFAULT 3.0,
            trub_loss_l FLOAT NOT NULL DEFAULT 1.5,
            underlet_water_l FLOAT NOT NULL DEFAULT 0.0,
            grain_absorption_l_per_kg FLOAT NOT NULL DEFAULT 0.96,
            mash_tun_volume_l FLOAT NOT NULL DEFAULT 30.0,
            boil_kettle_volume_l FLOAT NOT NULL DEFAULT 35.0,
            whirlpool_isomerization_min FLOAT NOT NULL DEFAULT 10.0,
            heating_rate_c_per_min FLOAT NOT NULL DEFAULT 1.0,
            cooling_shrinkage_pct FLOAT NOT NULL DEFAULT 4.0,
            energy_source VARCHAR(30) NOT NULL DEFAULT 'strom',
            energy_price_per_unit FLOAT NOT NULL DEFAULT 0.35,
            thermal_efficiency_pct FLOAT NOT NULL DEFAULT 85.0,
            energy_cost_per_brew FLOAT NOT NULL DEFAULT 4.5,
            notes TEXT NOT NULL DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO equipment (name, is_default) VALUES ('Einkocher Prod', 1);

        CREATE TABLE recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name VARCHAR(160) NOT NULL,
            style VARCHAR(100) NOT NULL DEFAULT '',
            version VARCHAR(30) NOT NULL DEFAULT '1.0',
            is_locked BOOLEAN NOT NULL DEFAULT 0,
            label_image_url TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            equipment_id INTEGER,
            water_profile_id INTEGER,
            target_volume_l FLOAT NOT NULL DEFAULT 20.0,
            og_mode VARCHAR(20) NOT NULL DEFAULT 'target_og',
            target_og_plato FLOAT NOT NULL DEFAULT 12.5,
            ibu_mode VARCHAR(20) NOT NULL DEFAULT 'target_ibu',
            target_ibu FLOAT NOT NULL DEFAULT 28.0,
            ibu_formula VARCHAR(20) NOT NULL DEFAULT 'tinseth',
            boil_time_min INTEGER NOT NULL DEFAULT 60,
            mash_water_ratio_l_per_kg FLOAT NOT NULL DEFAULT 3.5,
            mash_efficiency_pct FLOAT NOT NULL DEFAULT 65.0,
            evaporation_rate_l_per_h FLOAT NOT NULL DEFAULT 3.0,
            trub_loss_l FLOAT NOT NULL DEFAULT 1.5,
            underlet_water_l FLOAT NOT NULL DEFAULT 0.0,
            grain_absorption_l_per_kg FLOAT NOT NULL DEFAULT 0.96,
            cooling_shrinkage_pct FLOAT NOT NULL DEFAULT 4.0,
            whirlpool_isomerization_min FLOAT NOT NULL DEFAULT 10.0,
            heating_rate_c_per_min FLOAT NOT NULL DEFAULT 1.0,
            energy_cost FLOAT NOT NULL DEFAULT 4.5,
            target_co2_g_l FLOAT NOT NULL DEFAULT 5.0,
            grain_temp_c FLOAT NOT NULL DEFAULT 20.0,
            mash_in_target_temp_c FLOAT NOT NULL DEFAULT 63.0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO recipes (name, style, equipment_id) VALUES ('Mein Haus-Pils', 'Pilsner', 1);

        CREATE TABLE recipe_malts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_id INTEGER NOT NULL,
            malt_id INTEGER,
            name VARCHAR(140) NOT NULL,
            category VARCHAR(50) NOT NULL DEFAULT 'Basismalz',
            share_pct FLOAT NOT NULL DEFAULT 100.0,
            amount_kg FLOAT NOT NULL DEFAULT 4.0,
            color_ebc FLOAT NOT NULL DEFAULT 3.5,
            color_ebc_min FLOAT,
            color_ebc_max FLOAT,
            extract_potential_pct FLOAT NOT NULL DEFAULT 80.0,
            max_share_pct FLOAT NOT NULL DEFAULT 100.0,
            price_per_kg FLOAT NOT NULL DEFAULT 2.8,
            sort_order INTEGER NOT NULL DEFAULT 0
        );
        INSERT INTO recipe_malts (recipe_id, name, share_pct, amount_kg) VALUES (1, 'Pilsner Malz', 100.0, 4.2);

        CREATE TABLE recipe_mash_steps (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_id INTEGER NOT NULL,
            name VARCHAR(120) NOT NULL,
            step_type VARCHAR(30) NOT NULL DEFAULT 'temperatur',
            temp_c FLOAT NOT NULL DEFAULT 63.0,
            duration_min INTEGER NOT NULL DEFAULT 30,
            ramp_rate_c_per_min FLOAT,
            infusion_water_temp_c FLOAT DEFAULT 98.0,
            decoction_boil_min INTEGER DEFAULT 15,
            notes TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0
        );
        INSERT INTO recipe_mash_steps (recipe_id, name, step_type, temp_c, duration_min, sort_order)
        VALUES (1, 'Einmaischen', 'einmaischen', 63.0, 0, 0),
               (1, 'Maltoserast', 'temperatur', 63.0, 40, 1);

        CREATE TABLE brews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            brew_number INTEGER NOT NULL UNIQUE,
            public_token VARCHAR(40) NOT NULL UNIQUE,
            is_public_profile BOOLEAN NOT NULL DEFAULT 1,
            recipe_id INTEGER,
            name VARCHAR(160) NOT NULL,
            style VARCHAR(100) NOT NULL DEFAULT '',
            label_image_url TEXT NOT NULL DEFAULT '',
            status VARCHAR(30) NOT NULL DEFAULT 'abgefuellt',
            equipment_id INTEGER,
            water_profile_id INTEGER,
            target_volume_l FLOAT NOT NULL DEFAULT 20.0,
            og_mode VARCHAR(20) NOT NULL DEFAULT 'target_og',
            target_og_plato FLOAT NOT NULL DEFAULT 12.5,
            ibu_mode VARCHAR(20) NOT NULL DEFAULT 'target_ibu',
            target_ibu FLOAT NOT NULL DEFAULT 28.0,
            ibu_formula VARCHAR(20) NOT NULL DEFAULT 'tinseth',
            boil_time_min INTEGER NOT NULL DEFAULT 60,
            mash_water_ratio_l_per_kg FLOAT NOT NULL DEFAULT 3.5,
            mash_efficiency_pct FLOAT NOT NULL DEFAULT 65.0,
            evaporation_rate_l_per_h FLOAT NOT NULL DEFAULT 3.0,
            trub_loss_l FLOAT NOT NULL DEFAULT 1.5,
            underlet_water_l FLOAT NOT NULL DEFAULT 0.0,
            grain_absorption_l_per_kg FLOAT NOT NULL DEFAULT 0.96,
            cooling_shrinkage_pct FLOAT NOT NULL DEFAULT 4.0,
            whirlpool_isomerization_min FLOAT NOT NULL DEFAULT 10.0,
            heating_rate_c_per_min FLOAT NOT NULL DEFAULT 1.0,
            energy_cost FLOAT NOT NULL DEFAULT 4.5,
            target_co2_g_l FLOAT NOT NULL DEFAULT 5.0,
            grain_temp_c FLOAT NOT NULL DEFAULT 20.0,
            mash_in_target_temp_c FLOAT NOT NULL DEFAULT 63.0,
            inventory_deducted BOOLEAN NOT NULL DEFAULT 0,
            brewed_at DATETIME,
            measured_pre_boil_volume_l FLOAT,
            measured_pre_boil_plato FLOAT,
            measured_post_boil_volume_l FLOAT,
            measured_og_plato FLOAT,
            measured_mash_ph FLOAT,
            svp_fg_plato FLOAT,
            measured_energy_amount FLOAT,
            brew_day_notes TEXT NOT NULL DEFAULT '',
            live_checklist_json TEXT NOT NULL DEFAULT '{}',
            bottled_at DATETIME,
            bottled_volume_l FLOAT,
            measured_fg_plato FLOAT,
            bottling_temp_c FLOAT NOT NULL DEFAULT 20.0,
            priming_agent VARCHAR(40) NOT NULL DEFAULT 'haushaltszucker',
            speise_og_plato FLOAT,
            notes TEXT NOT NULL DEFAULT '',
            tasting_notes TEXT NOT NULL DEFAULT '',
            rating INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO brews (brew_number, public_token, recipe_id, name, style, equipment_id)
        VALUES (7, 'prod-token-007', 1, 'Produktiv-Sud #7', 'Pilsner', 1);

        CREATE TABLE yeasts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name VARCHAR(140) NOT NULL UNIQUE,
            yeast_type VARCHAR(40) NOT NULL DEFAULT 'Obergärig',
            yeast_form VARCHAR(30) NOT NULL DEFAULT 'Trocken',
            attenuation_pct FLOAT NOT NULL DEFAULT 78.0,
            attenuation_min_pct FLOAT,
            attenuation_max_pct FLOAT,
            temp_min_c FLOAT NOT NULL DEFAULT 18.0,
            temp_max_c FLOAT NOT NULL DEFAULT 22.0,
            flocculation VARCHAR(30) NOT NULL DEFAULT 'Mittel',
            stock_units FLOAT NOT NULL DEFAULT 0.0,
            price_per_unit FLOAT NOT NULL DEFAULT 4.5,
            supplier_id INTEGER,
            notes TEXT NOT NULL DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO yeasts (name, yeast_type) VALUES ('Saflager W-34/70', 'Untergärig');
        """
    )
    raw.commit()
    raw.close()

    # Run BrewForge startup migration on the existing production DB
    dm = DatabaseManager(database_url=f"sqlite+aiosqlite:///{db_file.as_posix()}")
    await dm.create_tables()

    try:
        async with dm.session_factory() as session:
            app_s = (await session.execute(select(AppSettings))).scalar_one()
            assert app_s.wizard_completed is True
            assert app_s.landing_show_historical_brews is False
            assert app_s.brew_number_start == 1
            assert app_s.brew_number_start_locked is False

            eq = (await session.execute(select(Equipment))).scalar_one()
            assert eq.name == "Einkocher Prod"
            assert eq.mash_water_ratio_l_per_kg == pytest.approx(3.5)
            assert eq.lauter_method == "fly_sparge"
            assert eq.boil_kettle_diameter_cm is None

            rec = (await session.execute(select(Recipe))).scalar_one()
            assert rec.name == "Mein Haus-Pils"
            assert rec.efficiency_mode == "manual"
            assert rec.lauter_method == "fly_sparge"
            assert rec.priming_agent == "haushaltszucker"
            assert rec.water_blend_ratio_pct == 0.0
            assert rec.water_description == ""
            assert rec.fermentation_days is None
            assert rec.maturation_days is None
            assert len(rec.malts) == 1 and rec.malts[0].mash_step_index is None
            assert len(rec.mash_steps) == 2 and rec.mash_steps[0].decoction_form == "dickmaische"
            calc = compute_calculations(rec)
            assert calc.total_grain_kg > 3.0
            assert len(calc.mash_temperature_series) >= 2
            assert len(calc.volume_timeline) >= 4
            assert calc.fermentation_plan.effective_fermentation_days >= 5

            brew = (await session.execute(select(Brew))).scalar_one()
            assert brew.brew_number == 7
            assert brew.name == "Produktiv-Sud #7"
            assert brew.bottle_lot_code.startswith("BF-07-")
            assert len(brew.rating_qr_key) >= 6
            assert brew.water_blend_ratio_pct == 0.0
            assert brew.water_description == ""
            assert brew.fermentation_days is None
            assert brew.maturation_temp_c is None
            assert brew.actual_grain_delta_kg is None
            assert brew.actual_grain_notes == ""
            assert brew.actual_mash_water_l is None
            assert brew.actual_extra_mash_water_l is None
            assert brew.actual_sparge_water_l is None
            assert brew.actual_mid_boil_min is None
            assert brew.actual_mid_boil_volume_l is None
            assert brew.actual_mid_boil_plato is None
            assert brew.actual_boil_time_min is None
            assert brew.actual_top_up_water_l is None
            assert brew.efficiency_mode == "manual"
            assert brew.lauter_method == "fly_sparge"

            yeast = (await session.execute(select(Yeast))).scalar_one()
            assert yeast.name == "Saflager W-34/70"
            assert yeast.aroma_profile == ""

            user = (await session.execute(select(User))).scalar_one()
            assert user.username == "master"
            assert user.role == "braumeister"
            assert user.is_admin is True
    finally:
        await dm.dispose()

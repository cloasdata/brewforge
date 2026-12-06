from __future__ import annotations

from pathlib import Path

import pytest
from litestar.testing import AsyncTestClient


@pytest.mark.asyncio
async def test_health_dashboard_and_seeded_recipe_brew_normalization(
    client: AsyncTestClient,
) -> None:
    health = await client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["database_dialect"] == "sqlite"

    dash = await client.get("/api/dashboard")
    assert dash.status_code == 200
    d = dash.json()
    assert d["total_recipes"] == 3
    assert d["total_brews"] == 2
    assert d["total_brewed_liters"] > 30.0
    assert d["current_year_brewed_liters"] == d["total_brewed_liters"]
    assert d["current_year_brew_count"] == 2

    recipes = (await client.get("/api/recipes")).json()
    assert len(recipes) == 3
    helles = next(r for r in recipes if "Helles" in r["name"])
    assert helles["brew_count"] == 1
    assert helles["ibu_mode"] == "target_ibu"
    assert helles["review_score"] > 0


@pytest.mark.asyncio
async def test_recipe_to_brew_scaling_og_modes_ibu_modes_and_underlet(
    client: AsyncTestClient,
) -> None:
    recipes = (await client.get("/api/recipes")).json()
    ipa_summary = next(r for r in recipes if "IPA" in r["name"])
    equipment = (await client.get("/api/equipment")).json()
    eq_50l = next(e for e in equipment if "50 L" in e["name"])
    assert eq_50l["underlet_water_l"] == 7.0

    # 1. Create a scaled 40 L brew on the 50 L equipment from the 20 L recipe
    create_brew = await client.post(
        f"/api/recipes/{ipa_summary['id']}/create-brew",
        json={
            "name": "Pacific Crest IPA – Großsud 40 L",
            "target_volume_l": 40.0,
            "equipment_id": eq_50l["id"],
        },
    )
    assert create_brew.status_code == 201
    brew = create_brew.json()
    assert brew["brew_number"] == 3
    assert brew["recipe_id"] == ipa_summary["id"]
    assert brew["underlet_water_l"] == 7.0
    assert brew["calculations"]["water_balance"]["underlet_water_l"] == 7.0
    # Dry hops (2.5 g/L) automatically scale to 100 g at 40 L
    dry_hop = next(h for h in brew["calculations"]["hops"] if h["addition_stage"] == "stopfen")
    assert dry_hop["amount_g"] == pytest.approx(100.0, abs=0.5)
    # Target bitterness of 58 IBU is maintained despite double volume & different equipment
    assert brew["calculations"]["total_ibu"] == pytest.approx(58.0, abs=1.5)

    # 2. Switch to `free_grain` mode (free kg -> OG calculated)
    upd = await client.patch(
        f"/api/brews/{brew['id']}",
        json={
            "og_mode": "free_grain",
            "malts": [
                {
                    "name": "Pale Ale Malz",
                    "category": "Basismalz",
                    "share_pct": 100.0,
                    "amount_kg": 10.0,
                    "color_ebc": 6.5,
                    "extract_potential_pct": 80.0,
                    "max_share_pct": 100.0,
                    "price_per_kg": 2.6,
                }
            ],
            "measured_post_boil_volume_l": 40.5,
            "measured_og_plato": 16.0,
            "status": "gaerung",
        },
    )
    assert upd.status_code == 200
    upd_body = upd.json()
    assert upd_body["calculations"]["total_grain_kg"] == pytest.approx(10.0, abs=0.01)
    assert upd_body["calculations"]["og_plato"] > 15.0
    assert upd_body["calculations"]["actual_efficiency_pct"] is not None

    # 3. Fermentation reading + inventory deduction + promote brew to new recipe
    ferm = await client.post(
        f"/api/brews/{brew['id']}/fermentation",
        json={"reading_type": "brix", "raw_value": 8.0, "temp_c": 20.0},
    )
    assert ferm.status_code == 201
    assert len(ferm.json()["calculations"]["fermentation_series"]) == 1

    deduct = await client.post(f"/api/brews/{brew['id']}/deduct-inventory")
    assert deduct.status_code == 200
    assert deduct.json()["inventory_deducted"] is True

    promoted = await client.post(f"/api/brews/{brew['id']}/promote-to-recipe")
    assert promoted.status_code == 201
    assert promoted.json()["og_mode"] == "free_grain"


@pytest.mark.asyncio
async def test_standalone_calculators(client: AsyncTestClient) -> None:
    r1 = await client.post(
        "/api/calculators/refractometer",
        json={"og_plato": 12.5, "current_brix": 6.5, "wort_correction_factor": 1.03},
    )
    assert r1.status_code == 200
    assert r1.json()["abv_pct"] > 4.5

    r2 = await client.post(
        "/api/calculators/hydrometer",
        json={"measured_plato": 11.5, "measured_temp_c": 35.0, "calibration_temp_c": 20.0},
    )
    assert r2.status_code == 200
    assert r2.json()["corrected_plato"] > 11.5

    r3 = await client.post(
        "/api/calculators/carbonation",
        json={"volume_l": 20.0, "target_co2_g_l": 5.0, "temp_c": 20.0, "og_plato": 12.5, "fg_plato": 2.5},
    )
    assert r3.status_code == 200
    assert r3.json()["sugar_total_g"] > 120.0


@pytest.mark.asyncio
async def test_suppliers_brewery_ranges_and_recipe_lock(client: AsyncTestClient) -> None:
    # Suppliers & brewery profile
    sups = (await client.get("/api/suppliers")).json()
    assert len(sups) >= 3
    new_sup = await client.post(
        "/api/suppliers",
        json={"name": "Malzfabrik Test", "website_url": "https://example.com"},
    )
    assert new_sup.status_code == 201

    brewery = (await client.get("/api/brewery")).json()
    assert brewery["name"]
    upd_b = await client.patch(
        "/api/brewery",
        json={"name": "Brauhaus Zum Goldenen Hopfen", "location": "Bamberg"},
    )
    assert upd_b.status_code == 200
    assert upd_b.json()["location"] == "Bamberg"

    # Hops include supplier_name & alpha-acid range
    hops = (await client.get("/api/ingredients/hops")).json()
    assert hops[0]["supplier_name"] != ""
    assert hops[0]["alpha_acid_min"] is not None

    # EBC/IBU/ABV ranges in recipe & recipe lock (423 Locked)
    recipes = (await client.get("/api/recipes")).json()
    rid = recipes[0]["id"]
    detail = (await client.get(f"/api/recipes/{rid}")).json()
    calc = detail["calculations"]
    assert calc["color_ebc_min"] < calc["color_ebc_max"]
    assert calc["total_ibu_min"] < calc["total_ibu_max"]
    assert calc["expected_abv_min_pct"] < calc["expected_abv_max_pct"]

    # Lock
    lock_res = await client.patch(f"/api/recipes/{rid}", json={"is_locked": True})
    assert lock_res.status_code == 200
    assert lock_res.json()["is_locked"] is True

    # Locked recipe must not be modified
    blocked = await client.patch(f"/api/recipes/{rid}", json={"name": "Versehentlich geändert"})
    assert blocked.status_code == 423

    # Unlocking works again
    unlock_res = await client.patch(f"/api/recipes/{rid}", json={"is_locked": False})
    assert unlock_res.status_code == 200
    assert unlock_res.json()["is_locked"] is False


@pytest.mark.asyncio
async def test_recipe_export_import_energy_and_demo_data_management(
    client: AsyncTestClient,
) -> None:
    recipes = (await client.get("/api/recipes")).json()
    src_id = recipes[0]["id"]

    exported = await client.get(f"/api/recipes/{src_id}/export")
    assert exported.status_code == 200
    bundle = exported.json()
    assert bundle["format"] == "brewforge-recipe"
    assert bundle["schema_version"] == 1
    assert len(bundle["recipe"]["malts"]) > 0

    imported = await client.post("/api/recipes/import", json=bundle)
    assert imported.status_code == 201
    imp = imported.json()
    assert imp["id"] != src_id
    assert imp["name"] == bundle["recipe"]["name"]
    assert imp["calculations"]["energy"]["estimated_fuel_amount"] > 0

    # Measured energy consumption overrides brew energy cost
    brews = (await client.get("/api/brews")).json()
    bid = brews[0]["id"]
    upd_energy = await client.patch(f"/api/brews/{bid}", json={"measured_energy_amount": 10.0})
    assert upd_energy.status_code == 200
    calc_e = upd_energy.json()["calculations"]
    assert calc_e["energy"]["measured_fuel_amount"] == 10.0
    assert calc_e["costs"]["energy_cost_eur"] == pytest.approx(3.5, abs=0.05)

    # Reset & reload demo data
    reset_res = await client.post("/api/system/demo-data/reset")
    assert reset_res.status_code == 200
    assert (await client.get("/api/recipes")).json() == []
    assert (await client.get("/api/brews")).json() == []

    load_res = await client.post("/api/system/demo-data/load")
    assert load_res.status_code == 200
    assert load_res.json()["seeded"] is True
    assert len((await client.get("/api/recipes")).json()) == 3


@pytest.mark.asyncio
async def test_auth_public_qr_steckbrief_and_mcp(auth_client: AsyncTestClient) -> None:
    # 1. Uninitialized -> protected endpoints return 401
    status = await auth_client.get("/api/auth/status")
    assert status.status_code == 200
    assert status.json()["auth_enabled"] is True
    assert status.json()["initialized"] is False
    assert status.json()["authenticated"] is False

    assert (await auth_client.get("/api/recipes")).status_code == 401
    assert (await auth_client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})).status_code == 401

    # 2. First-run setup with demo data
    setup = await auth_client.post(
        "/api/auth/setup",
        json={
            "username": "braumeister",
            "password": "super-secret-password",
            "display_name": "Max Braumeister",
            "load_demo_data": True,
        },
    )
    assert setup.status_code == 201
    token = setup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Second setup must not be allowed
    setup_again = await auth_client.post(
        "/api/auth/setup",
        json={"username": "evil", "password": "password123"},
    )
    assert setup_again.status_code == 409

    # 3. Login + authenticated access + password change
    login = await auth_client.post(
        "/api/auth/login",
        json={"username": "braumeister", "password": "super-secret-password"},
    )
    assert login.status_code == 200
    brews = (await auth_client.get("/api/brews", headers=headers)).json()
    assert len(brews) == 2

    # 4. Public QR profile works WITHOUT login and does not leak recipe details
    public_token = brews[0]["public_token"]
    pub_res = await auth_client.get(f"/api/public/brews/{public_token}")
    assert pub_res.status_code == 200
    pub = pub_res.json()
    assert pub["name"] == brews[0]["name"]
    assert "malts" not in pub
    assert "mash_steps" not in pub
    assert "hops" not in pub

    # Disabled QR profile returns 404
    await auth_client.patch(
        f"/api/brews/{brews[0]['id']}",
        headers=headers,
        json={"is_public_profile": False},
    )
    assert (await auth_client.get(f"/api/public/brews/{public_token}")).status_code == 404

    # 5. MCP is DISABLED by default (403) and must be explicitly enabled
    mcp_blocked = await auth_client.post(
        "/mcp",
        headers=headers,
        json={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}},
    )
    assert mcp_blocked.status_code == 403

    # Explicitly enable via system settings
    enable_mcp = await auth_client.patch(
        "/api/system/settings",
        headers=headers,
        json={"mcp_enabled": True},
    )
    assert enable_mcp.status_code == 200
    assert enable_mcp.json()["mcp_enabled"] is True

    init_res = await auth_client.post(
        "/mcp",
        headers=headers,
        json={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}},
    )
    assert init_res.status_code == 200
    assert init_res.json()["result"]["serverInfo"]["name"] == "brewforge-mcp"

    tools_res = await auth_client.post(
        "/mcp",
        headers=headers,
        json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
    )
    tool_names = [t["name"] for t in tools_res.json()["result"]["tools"]]
    assert "list_recipes" in tool_names
    assert "list_inventory" in tool_names

    call_res = await auth_client.post(
        "/mcp",
        headers=headers,
        json={
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": "list_recipes", "arguments": {"search": "IPA"}},
        },
    )
    assert call_res.status_code == 200
    assert "Pacific Crest IPA" in call_res.json()["result"]["content"][0]["text"]

    # 6. Change password & log in again
    ch = await auth_client.post(
        "/api/auth/change-password",
        headers=headers,
        json={"current_password": "super-secret-password", "new_password": "new-password-2026"},
    )
    assert ch.status_code == 200
    relogin = await auth_client.post(
        "/api/auth/login",
        json={"username": "braumeister", "password": "new-password-2026"},
    )
    assert relogin.status_code == 200


@pytest.mark.asyncio
async def test_calendar_crm_orders_tastings_and_openbrewerydb(client: AsyncTestClient) -> None:
    # 1. Brew calendar includes lead-time reminders & visualized brews
    cal = (await client.get("/api/calendar")).json()
    assert len(cal["events"]) >= 2
    kinds = {item["kind"] for item in cal["timeline"]}
    assert "event" in kinds
    assert "brew_reminder" in kinds
    assert "brew_day" in kinds
    assert "brew_ready" in kinds

    # Bock beer tasting on Feb 12 with 16 weeks lead time -> reminder in October
    new_ev = await client.post(
        "/api/calendar/events",
        json={
            "title": "Starkbieranstich 2027",
            "event_type": "verkostung",
            "event_date": "2027-02-12",
            "lead_time_weeks": 16,
            "planned_volume_l": 25.0,
        },
    )
    assert new_ev.status_code == 201
    ev = new_ev.json()
    assert ev["brew_reminder_date"] == "2026-10-23"

    # Record post-event consumption & feedback
    upd_ev = await client.patch(
        f"/api/calendar/events/{ev['id']}",
        json={"consumed_volume_l": 22.0, "guests_count": 18, "feedback_rating": 5, "feedback_notes": "Weltklasse!"},
    )
    assert upd_ev.status_code == 200
    assert upd_ev.json()["consumed_volume_l"] == 22.0

    # 2. Enable optional CRM, create customer & order -> appears in calendar
    s0 = (await client.get("/api/system/settings")).json()
    assert s0["crm_enabled"] is False
    assert s0["mcp_enabled"] is False

    s1 = (await client.patch("/api/system/settings", json={"crm_enabled": True, "wizard_completed": True})).json()
    assert s1["crm_enabled"] is True

    cust = (
        await client.post(
            "/api/crm/customers",
            json={"name": "Stammtisch Franken", "customer_type": "verein", "email": "stammtisch@example.org"},
        )
    ).json()
    order = (
        await client.post(
            "/api/crm/orders",
            json={
                "customer_id": cust["id"],
                "title": "2 Fässer Helles",
                "quantity_l": 40.0,
                "unit_label": "L",
                "due_date": "2027-05-01",
                "lead_time_weeks": 6,
                "price_eur": 120.0,
            },
        )
    ).json()
    assert order["customer_name"] == "Stammtisch Franken"

    cal2 = (await client.get("/api/calendar")).json()
    assert any(item["kind"] == "order_due" and item["order_id"] == order["id"] for item in cal2["timeline"])
    assert any(item["kind"] == "order_reminder" and item["order_id"] == order["id"] for item in cal2["timeline"])

    # 3. Blind tasting & reveal
    brews = (await client.get("/api/brews")).json()
    ts = (
        await client.post(
            "/api/tastings",
            json={"title": "IPA Blindtest", "tasted_at": "2026-11-28", "is_blind": True},
        )
    ).json()
    assert ts["is_blind"] is True
    assert ts["is_revealed"] is False

    ts_with_entry = (
        await client.post(
            f"/api/tastings/{ts['id']}/entries",
            json={
                "sample_code": "Probe A",
                "brew_id": brews[0]["id"],
                "taster_name": "Anna",
                "appearance_score": 5,
                "aroma_score": 4,
                "taste_score": 5,
                "mouthfeel_score": 4,
                "overall_score": 9,
                "aroma_notes": "Zitrus, Grapefruit",
            },
        )
    ).json()
    assert len(ts_with_entry["entries"]) == 1
    assert ts_with_entry["entries"][0]["total_points"] == 27

    revealed = (await client.patch(f"/api/tastings/{ts['id']}", json={"is_revealed": True})).json()
    assert revealed["is_revealed"] is True

    # 3b. Public QR tasting (blind mode does not leak beer names) & public profile rating
    blind_ts = (
        await client.post(
            "/api/tastings",
            json={"title": "QR Blindrunde", "tasted_at": "2026-11-28", "is_blind": True},
        )
    ).json()
    await client.post(
        f"/api/tastings/{blind_ts['id']}/entries",
        json={"sample_code": "Probe A", "brew_id": brews[0]["id"], "taster_name": "Host", "overall_score": 8},
    )
    pub_t = (await client.get(f"/api/public/tastings/{blind_ts['public_token']}")).json()
    assert pub_t["is_blind"] is True
    assert pub_t["samples"][0]["label"] == "Probe A"  # no beer name leaked!

    guest_vote = await client.post(
        f"/api/public/tastings/{blind_ts['public_token']}/entries",
        json={"sample_code": "Probe A", "taster_name": "Gast Lisa", "overall_score": 9, "aroma_notes": "Fruchtig"},
    )
    assert guest_vote.status_code == 201

    # Public profile rating requires bottle-in-hand verification (label code or QR key)
    from brewforge.services.rating_guard import rating_limiter

    rating_limiter.reset()
    brew_detail = (await client.get(f"/api/brews/{brews[0]['id']}")).json()
    lot_code = brew_detail["bottle_lot_code"]
    qr_key = brew_detail["rating_qr_key"]
    assert lot_code and qr_key

    # Step 1 verification endpoint (/verify): invalid code -> 403, valid lot code -> 200
    bad_verify = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/verify",
        json={"challenge_answer": "WRONG-CODE"},
    )
    assert bad_verify.status_code == 403

    ok_verify = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/verify",
        json={"challenge_answer": lot_code.lower()},
    )
    assert ok_verify.status_code == 200
    assert ok_verify.json() == {"verified": True, "method": "lot"}

    # Without code/QR -> 403 Forbidden (server still enforces verification on /rate)
    rejected = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/rate",
        json={"taster_name": "Random Bot", "overall_score": 1},
    )
    assert rejected.status_code == 403

    # With bottle label lot code -> 201 Created
    rate_res = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/rate",
        json={
            "taster_name": "Gast Tom",
            "overall_score": 10,
            "notes": "Großartiges Bier!",
            "challenge_answer": lot_code.lower(),
        },
    )
    assert rate_res.status_code == 201
    pub_brew = (await client.get(f"/api/public/brews/{brews[0]['public_token']}")).json()
    assert pub_brew["rating_count"] >= 2
    assert pub_brew["avg_overall_score"] is not None
    assert pub_brew["rating_unlocked_by_qr"] is False

    # With bottle QR scan key -> unlocked & 201 Created without manual code
    pub_brew_qr = (
        await client.get(f"/api/public/brews/{brews[0]['public_token']}?qr={qr_key}")
    ).json()
    assert pub_brew_qr["rating_unlocked_by_qr"] is True
    qr_rate = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/rate",
        json={"taster_name": "QR-Scannner", "overall_score": 9, "qr_key": qr_key},
    )
    assert qr_rate.status_code == 201

    # Dynamic MHD (best_before) challenge + attempt lockout after 5 failures -> 429
    await client.patch(
        f"/api/brews/{brews[1]['id']}",
        json={
            "rating_challenge_type": "best_before",
            "best_before_date": "2027-08-15",
        },
    )
    pub_mhd = (await client.get(f"/api/public/brews/{brews[1]['public_token']}")).json()
    assert pub_mhd["rating_challenge_type"] == "best_before"
    mhd_ok = await client.post(
        f"/api/public/brews/{brews[1]['public_token']}/rate",
        json={"taster_name": "MHD-Koster", "overall_score": 8, "challenge_answer": "15.08.2027"},
    )
    assert mhd_ok.status_code == 201

    for _ in range(4):
        bad = await client.post(
            f"/api/public/brews/{brews[1]['public_token']}/rate",
            json={"taster_name": "Guesser", "overall_score": 5, "challenge_answer": "WRONG"},
        )
        assert bad.status_code == 403
    locked = await client.post(
        f"/api/public/brews/{brews[1]['public_token']}/rate",
        json={"taster_name": "Guesser", "overall_score": 5, "challenge_answer": "WRONG"},
    )
    assert locked.status_code == 429
    rating_limiter.reset()

    # Temporarily closing ratings blocks /verify and /rate even with a valid QR key, while profile stays readable
    await client.patch(
        f"/api/brews/{brews[0]['id']}",
        json={"rating_verification_mode": "closed"},
    )
    pub_closed = (
        await client.get(f"/api/public/brews/{brews[0]['public_token']}?qr={qr_key}")
    ).json()
    assert pub_closed["rating_verification_mode"] == "closed"
    assert pub_closed["rating_unlocked_by_qr"] is False
    closed_verify = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/verify",
        json={"qr_key": qr_key, "challenge_answer": lot_code},
    )
    assert closed_verify.status_code == 403
    closed_rate = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/rate",
        json={"taster_name": "Too Early", "overall_score": 8, "qr_key": qr_key},
    )
    assert closed_rate.status_code == 403
    # Reopen ratings -> verification works again immediately
    await client.patch(
        f"/api/brews/{brews[0]['id']}",
        json={"rating_verification_mode": "label_or_qr"},
    )
    reopened_verify = await client.post(
        f"/api/public/brews/{brews[0]['public_token']}/verify",
        json={"challenge_answer": lot_code},
    )
    assert reopened_verify.status_code == 200

    # 4. Generate Open Brewery DB submission payload
    await client.patch(
        "/api/brewery",
        json={
            "name": "BrewForge Nano Brauerei",
            "location": "Bamberg",
            "street": "Braugasse 1",
            "postal_code": "96047",
            "state_province": "Bavaria",
            "country": "Germany",
            "brewery_type": "nano",
            "openbrewerydb_opt_in": True,
        },
    )
    obdb = (await client.get("/api/brewery/openbrewerydb")).json()
    assert obdb["ready"] is True
    assert "BrewForge Nano Brauerei" in obdb["csv_row"]
    assert "github.com/openbrewerydb/openbrewerydb/issues/new" in obdb["github_issue_url"]

    # 5. Configurable public landing page (before login)
    landing_default = (await client.get("/api/public/landing")).json()
    assert landing_default["show_brewery"] is True
    assert landing_default["show_about"] is True
    assert landing_default["show_brews"] is False
    assert landing_default["github_url"] == "https://github.com/cloasdata/brewforge"
    assert landing_default["brewery"]["name"] == "BrewForge Nano Brauerei"
    assert landing_default["ready_brews"] == []
    assert landing_default["upcoming_brews"] == []

    # Enable public brew overview and confirm only safe summary fields are exposed
    await client.patch(
        "/api/system/settings",
        json={"landing_show_brews": True, "landing_show_brewery": False},
    )
    landing_brews = (await client.get("/api/public/landing")).json()
    assert landing_brews["show_brewery"] is False
    assert landing_brews["brewery"] is None
    assert landing_brews["show_brews"] is True
    assert len(landing_brews["ready_brews"]) + len(landing_brews["upcoming_brews"]) >= 1
    first_pub = (landing_brews["ready_brews"] + landing_brews["upcoming_brews"])[0]
    assert "malts" not in first_pub and "hops" not in first_pub and "costs" not in first_pub


@pytest.mark.asyncio
async def test_equipment_sync_carbonation_water_blend_brew_date_and_onetime_number(
    client: AsyncTestClient,
) -> None:
    # 1. Create custom equipment with vessel geometry and distinctive parameters
    eq = (
        await client.post(
            "/api/equipment",
            json={
                "name": "50L Profi Sudwerk",
                "mash_efficiency_pct": 74.0,
                "evaporation_rate_l_per_h": 5.5,
                "trub_loss_l": 2.5,
                "underlet_water_l": 4.0,
                "cooling_shrinkage_pct": 4.5,
                "boil_kettle_volume_l": 60.0,
                "boil_kettle_diameter_cm": 40.0,
                "boil_kettle_height_cm": 48.0,
            },
        )
    ).json()
    assert eq["boil_kettle_diameter_cm"] == 40.0

    # 2. Switch recipe equipment -> adopts equipment parameters & produces dipstick timeline
    recipes = (await client.get("/api/recipes")).json()
    recipe_id = recipes[0]["id"]
    switched = (
        await client.patch(
            f"/api/recipes/{recipe_id}",
            json={
                "equipment_id": eq["id"],
                "target_co2_g_l": 5.6,
                "priming_agent": "speise",
                "water_blend_ratio_pct": 50.0,
                "water_description": "Weiches Quellwasser, mit Osmosewasser verschnitten",
            },
        )
    ).json()
    assert switched["mash_efficiency_pct"] == 74.0
    assert switched["evaporation_rate_l_per_h"] == 5.5
    assert switched["cooling_shrinkage_pct"] == 4.5
    assert switched["priming_agent"] == "speise"
    assert switched["target_co2_g_l"] == 5.6
    # Water blend active (50% RO water)
    assert switched["calculations"]["water_chemistry"]["blend_ratio_pct"] == 50.0
    assert switched["calculations"]["water_chemistry"]["secondary_water_l"] > 5.0
    # Volume & dipstick height timeline populated from 40 cm diameter / 48 cm height kettle
    pre_boil = next(
        p for p in switched["calculations"]["volume_timeline"] if p["phase"] == "pfannevoll"
    )
    assert pre_boil["fill_height_cm"] is not None
    assert pre_boil["rim_distance_cm"] is not None

    # 3. One-time starting brew number (42 -> locked; second change returns 409)
    s_set = await client.patch("/api/system/settings", json={"brew_number_start": 42})
    assert s_set.status_code == 200
    assert s_set.json()["brew_number_start"] == 42
    assert s_set.json()["brew_number_start_locked"] is True

    s_conflict = await client.patch("/api/system/settings", json={"brew_number_start": 99})
    assert s_conflict.status_code == 409

    # 4. Create brew from recipe with planned brew date -> gets #42, inherits priming_agent & appears in calendar
    planned_brew = (
        await client.post(
            f"/api/recipes/{recipe_id}/create-brew",
            json={
                "name": "Jubiläums-Sud",
                "target_volume_l": 25.0,
                "brewed_at": "2027-06-15T09:00:00Z",
            },
        )
    ).json()
    assert planned_brew["brew_number"] == 42
    assert planned_brew["priming_agent"] == "speise"
    assert planned_brew["water_blend_ratio_pct"] == 50.0
    assert planned_brew["water_description"] == "Weiches Quellwasser, mit Osmosewasser verschnitten"

    pub_profile = (await client.get(f"/api/public/brews/{planned_brew['public_token']}")).json()
    assert pub_profile["water_balance_label"] is None
    assert pub_profile["water_description"] == "Weiches Quellwasser, mit Osmosewasser verschnitten"
    assert pub_profile["target_co2_g_l"] == 5.6

    cal = (await client.get("/api/calendar")).json()
    assert any(
        item["kind"] == "brew_day"
        and item["brew_id"] == planned_brew["id"]
        and item["date"] == "2027-06-15"
        for item in cal["timeline"]
    )


@pytest.mark.asyncio
async def test_whatsapp_open_graph_previews_and_og_images(tmp_path: Path) -> None:
    """Verify server-side Open Graph tags & raster OG image endpoints for WhatsApp link previews."""
    import base64

    from brewforge.main import create_app

    # Create a minimal SPA static dir with index.html so serve_spa is active
    static_dir = tmp_path / "static"
    static_dir.mkdir()
    (static_dir / "index.html").write_text(
        '<!doctype html><html><head><title>BrewForge</title>'
        '<meta name="description" content="Default" /></head><body><div id="root"></div></body></html>',
        encoding="utf-8",
    )

    app = create_app(
        database_url="sqlite+aiosqlite:///:memory:",
        seed_demo_data=True,
        auth_enabled=False,
        static_dir=str(static_dir),
    )
    async with AsyncTestClient(app=app) as og_client:
        # 1. Landing page HTML contains dynamic brewery OG title, description & absolute og:image
        landing_head = await og_client.head("/")
        assert landing_head.status_code == 200
        assert landing_head.headers["content-type"].lower().startswith("text/html")
        assert landing_head.headers.get("content-disposition", "").lower() == "inline"

        landing_html = await og_client.get(
            "/",
            headers={"x-forwarded-proto": "https", "x-forwarded-host": "brew.example.de"},
        )
        assert landing_html.status_code == 200
        assert landing_html.headers["content-type"].lower().startswith("text/html")
        assert landing_html.headers.get("content-disposition", "").lower() == "inline"
        body = landing_html.text
        assert 'property="og:title"' in body
        assert "BrewForge Hausbrauerei" in body
        assert 'property="og:image" content="https://brew.example.de/api/public/landing/og-image"' in body

        # Landing OG image returns real JPEG bytes (fallback BrewForge logo) on GET & HEAD
        landing_img_head = await og_client.head("/api/public/landing/og-image")
        assert landing_img_head.status_code == 200
        assert landing_img_head.headers["content-type"].startswith("image/")
        landing_img = await og_client.get("/api/public/landing/og-image")
        assert landing_img.status_code == 200
        assert landing_img.headers["content-type"].startswith("image/")
        assert len(landing_img.content) > 100

        # 2. Public Beer Profile HTML contains beer-specific OG tags (ABV, OG, IBU, CO2) & no QR key leak
        brews = (await og_client.get("/api/brews")).json()
        brew = brews[0]
        # Upload a tiny 1x1 PNG label data URL to verify binary decoding on /og-image
        tiny_png = base64.b64encode(
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01"
            b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
        ).decode("ascii")
        await og_client.patch(
            f"/api/brews/{brew['id']}",
            json={
                "label_image_url": f"data:image/png;base64,{tiny_png}",
                "tasting_notes": "Fruchtige Zitrusnoten und knackige Bittere",
            },
        )

        token = brew["public_token"]
        prof_html = await og_client.get(
            f"/p/{token}?qr=TOPSECRETKEY",
            headers={"x-forwarded-proto": "https", "x-forwarded-host": "brew.example.de"},
        )
        assert prof_html.status_code == 200
        pbody = prof_html.text
        assert brew["name"] in pbody
        assert "IBU" in pbody
        assert "CO₂" in pbody
        assert "Fruchtige Zitrusnoten" in pbody
        assert f'content="https://brew.example.de/api/public/brews/{token}/og-image"' in pbody
        assert f'property="og:url" content="https://brew.example.de/p/{token}"' in pbody
        assert "TOPSECRETKEY" not in pbody  # QR unlock key never leaked into OG meta!

        # Beer OG image decodes and serves the PNG label bytes
        beer_img = await og_client.get(f"/api/public/brews/{token}/og-image")
        assert beer_img.status_code == 200
        assert beer_img.headers["content-type"] == "image/png"
        assert beer_img.content.startswith(b"\x89PNG")


async def test_fermentation_maturation_calendar_yeast_details_and_profile_syntax(
    client: AsyncTestClient,
) -> None:
    """Verify recipe fermentation/maturation schedule -> brew -> calendar -> public profile + [[...]] syntax."""
    # 1. Create a yeast with extra string details (aroma_profile + [[...]] syntax)
    yeast = (
        await client.post(
            "/api/ingredients/yeasts",
            json={
                "name": "WLP300 Hefeweizen",
                "yeast_type": "Weizen",
                "yeast_form": "Flüssig",
                "attenuation_pct": 75.0,
                "temp_min_c": 18.0,
                "temp_max_c": 22.0,
                "aroma_profile": "Alkoholtoleranz 10 %, [[Hefe: Klassische Banane & Nelke]]",
                "notes": "Starter 1,5 L empfohlen",
            },
        )
    ).json()
    assert yeast["aroma_profile"] == "Alkoholtoleranz 10 %, [[Hefe: Klassische Banane & Nelke]]"

    # 2. Create a recipe with custom fermentation/maturation durations & temps + private note with [[...]]
    recipe = (
        await client.post(
            "/api/recipes",
            json={
                "name": "Sommer-Weißbier",
                "style": "Hefeweizen",
                "target_volume_l": 20.0,
                "fermentation_days": 9,
                "fermentation_temp_c": 20.5,
                "maturation_days": 14,
                "maturation_temp_c": 7.5,
                "notes": "GEHEIM: 50% Weizenmalz. [[Besonderheit: Offene Gärung im Bottich]]",
            },
        )
    ).json()
    assert recipe["fermentation_days"] == 9
    assert recipe["fermentation_temp_c"] == 20.5
    assert recipe["maturation_days"] == 14
    assert recipe["maturation_temp_c"] == 7.5
    assert recipe["calculations"]["fermentation_plan"]["effective_fermentation_days"] == 9
    assert recipe["calculations"]["fermentation_plan"]["effective_maturation_days"] == 14

    # Attach the yeast to the recipe
    await client.patch(
        f"/api/recipes/{recipe['id']}",
        json={
            "yeasts": [
                {
                    "yeast_id": yeast["id"],
                    "name": yeast["name"],
                    "yeast_type": yeast["yeast_type"],
                    "yeast_form": yeast["yeast_form"],
                    "attenuation_pct": yeast["attenuation_pct"],
                    "units": 1.0,
                    "units_per_20l": 1.0,
                    "use_ratio_dosage": True,
                    "price_per_unit": 8.5,
                    "aroma_profile": yeast["aroma_profile"],
                    "notes": yeast["notes"],
                }
            ]
        },
    )

    # 3. Schedule a brew from the recipe -> inherits fermentation/maturation schedule & yeast details
    brew = (
        await client.post(
            f"/api/recipes/{recipe['id']}/create-brew",
            json={"brewed_at": "2026-07-01T09:00:00Z"},
        )
    ).json()
    assert brew["fermentation_days"] == 9
    assert brew["maturation_days"] == 14
    assert brew["yeasts"][0]["aroma_profile"] == yeast["aroma_profile"]

    # 4. Calendar automatically projects brew_day (2026-07-01), brew_bottling (2026-07-10), brew_ready (2026-07-24)
    cal = (await client.get("/api/calendar")).json()
    brew_items = {item["kind"]: item for item in cal["timeline"] if item["brew_id"] == brew["id"]}
    assert brew_items["brew_day"]["date"] == "2026-07-01"
    assert brew_items["brew_bottling"]["date"] == "2026-07-10"
    assert brew_items["brew_ready"]["date"] == "2026-07-24"
    assert "20.5 °C" in brew_items["brew_bottling"]["subtitle"]
    assert "7.5 °C" in brew_items["brew_ready"]["subtitle"]

    # 5. Public Beer Profile exposes planned dates & [[...]] highlights, NEVER private notes
    pub = (await client.get(f"/api/public/brews/{brew['public_token']}")).json()
    assert pub["planned_bottling_date"] == "2026-07-10"
    assert pub["planned_ready_date"] == "2026-07-24"
    attr_pairs = [(a["label"], a["value"]) for a in pub["profile_attributes"]]
    assert ("Besonderheit", "Offene Gärung im Bottich") in attr_pairs
    assert ("Hefe", "Klassische Banane & Nelke") in attr_pairs
    assert "GEHEIM" not in str(pub)
    assert "Starter 1,5 L" not in str(pub)

    # 6. Manual brew_number override works for backfilling historical brews & rejects duplicates with 409
    hist_brew = (
        await client.post(
            "/api/brews",
            json={"name": "Historisches Märzen 2022", "brew_number": 42},
        )
    ).json()
    assert hist_brew["brew_number"] == 42
    assert hist_brew["bottle_lot_code"].startswith("BF-42-")

    dup_create = await client.post(
        f"/api/recipes/{recipe['id']}/create-brew",
        json={"brew_number": 42},
    )
    assert dup_create.status_code == 409

    renamed_num = (
        await client.patch(f"/api/brews/{hist_brew['id']}", json={"brew_number": 7})
    ).json()
    assert renamed_num["brew_number"] == 7

    dup_patch = await client.patch(
        f"/api/brews/{hist_brew['id']}",
        json={"brew_number": brew["brew_number"]},
    )
    assert dup_patch.status_code == 409


async def test_braumeister_and_braugeselle_rbac_permissions() -> None:
    """Verify full RBAC matrix: Braumeister full access vs. Braugeselle read-only & restricted visibility."""
    from brewforge.main import create_app

    app = create_app(
        database_url="sqlite+aiosqlite:///:memory:",
        seed_demo_data=True,
        auth_enabled=True,
    )
    async with AsyncTestClient(app=app) as auth_client:
        # 1. Initial setup creates Braumeister
        setup_res = await auth_client.post(
            "/api/auth/setup",
            json={
                "username": "meister",
                "password": "MasterPassword123!",
                "display_name": "Chef Braumeister",
                "load_demo_data": True,
            },
        )
        assert setup_res.status_code == 201
        master_data = setup_res.json()
        assert master_data["user"]["role"] == "braumeister"
        master_hdr = {"Authorization": f"Bearer {master_data['access_token']}"}

        # Enable CRM & MCP and configure a secret rating answer + CRM order to verify redaction/blocking
        await auth_client.patch(
            "/api/system/settings",
            headers=master_hdr,
            json={"crm_enabled": True, "mcp_enabled": True},
        )
        brews = (await auth_client.get("/api/brews", headers=master_hdr)).json()
        recipes = (await auth_client.get("/api/recipes", headers=master_hdr)).json()
        brew_id = brews[0]["id"]
        recipe_id = recipes[0]["id"]
        await auth_client.patch(
            f"/api/brews/{brew_id}",
            headers=master_hdr,
            json={
                "rating_challenge_type": "custom",
                "rating_challenge_answer": "HOPFENGEHEIM",
            },
        )
        await auth_client.post(
            "/api/crm/orders",
            headers=master_hdr,
            json={
                "title": "Geheimer Stammkunde",
                "customer_name_fallback": "Gasthof Krone",
                "quantity_l": 30,
                "due_date": "2026-12-20",
            },
        )

        # 2. Braumeister creates a Braugeselle account
        create_res = await auth_client.post(
            "/api/auth/users",
            headers=master_hdr,
            json={
                "username": "geselle",
                "display_name": "Max Braugeselle",
                "password": "ApprenticePassword1!",
                "role": "braugeselle",
            },
        )
        assert create_res.status_code == 201
        geselle_user = create_res.json()
        assert geselle_user["role"] == "braugeselle"
        assert geselle_user["is_admin"] is False

        # Last Braumeister cannot be demoted or self-deleted
        demote_last = await auth_client.patch(
            f"/api/auth/users/{master_data['user']['id']}",
            headers=master_hdr,
            json={"role": "braugeselle"},
        )
        assert demote_last.status_code == 409
        del_self = await auth_client.delete(
            f"/api/auth/users/{master_data['user']['id']}",
            headers=master_hdr,
        )
        assert del_self.status_code == 400

        # 3. Braugeselle logs in
        login_res = await auth_client.post(
            "/api/auth/login",
            json={"username": "geselle", "password": "ApprenticePassword1!"},
        )
        assert login_res.status_code == 200
        geselle_data = login_res.json()
        assert geselle_data["user"]["role"] == "braugeselle"
        geselle_hdr = {"Authorization": f"Bearer {geselle_data['access_token']}"}

        # 4. Allowed read endpoints + calculators + own password change
        for path in (
            "/api/dashboard",
            "/api/recipes",
            f"/api/recipes/{recipe_id}",
            "/api/brews",
            "/api/ingredients/malts",
            "/api/equipment",
            "/api/suppliers",
            "/api/tastings",
            "/api/system/settings",
        ):
            r = await auth_client.get(path, headers=geselle_hdr)
            assert r.status_code == 200, f"Expected 200 for {path}, got {r.status_code}"

        # Standalone calculator POST is allowed
        calc_res = await auth_client.post(
            "/api/calculators/refractometer",
            headers=geselle_hdr,
            json={"og_plato": 12.5, "current_brix": 6.2},
        )
        assert calc_res.status_code == 200

        # Secret redaction on GET /api/brews/{id} and CRM order filtering on /api/calendar
        master_brew = (await auth_client.get(f"/api/brews/{brew_id}", headers=master_hdr)).json()
        assert master_brew["rating_qr_key"] != ""
        assert master_brew["rating_challenge_answer"] == "HOPFENGEHEIM"

        geselle_brew = (await auth_client.get(f"/api/brews/{brew_id}", headers=geselle_hdr)).json()
        assert geselle_brew["rating_qr_key"] == ""
        assert geselle_brew["rating_challenge_answer"] == ""

        geselle_cal = (await auth_client.get("/api/calendar", headers=geselle_hdr)).json()
        assert all(item["kind"] not in ("order_due", "order_reminder") for item in geselle_cal["timeline"])

        # Own password change works for Braugeselle
        pw_res = await auth_client.post(
            "/api/auth/change-password",
            headers=geselle_hdr,
            json={
                "current_password": "ApprenticePassword1!",
                "new_password": "NewApprenticePassword2!",
            },
        )
        assert pw_res.status_code == 200

        # 5. Forbidden for Braugeselle: CRM, MCP, JSON export, OpenBreweryDB, user admin & all DB writes
        assert (await auth_client.get("/api/crm/customers", headers=geselle_hdr)).status_code == 403
        assert (await auth_client.get("/api/crm/orders", headers=geselle_hdr)).status_code == 403
        assert (await auth_client.get(f"/api/recipes/{recipe_id}/export", headers=geselle_hdr)).status_code == 403
        assert (await auth_client.get("/api/brewery/openbrewerydb", headers=geselle_hdr)).status_code == 403
        assert (await auth_client.get("/api/auth/users", headers=geselle_hdr)).status_code == 403
        assert (
            await auth_client.post(
                "/mcp",
                headers=geselle_hdr,
                json={"jsonrpc": "2.0", "id": 1, "method": "initialize"},
            )
        ).status_code == 403
        assert (
            await auth_client.post("/api/recipes", headers=geselle_hdr, json={"name": "Verboten"})
        ).status_code == 403
        assert (
            await auth_client.patch(f"/api/brews/{brew_id}", headers=geselle_hdr, json={"notes": "Nope"})
        ).status_code == 403
        assert (
            await auth_client.post(
                f"/api/brews/{brew_id}/fermentation",
                headers=geselle_hdr,
                json={"reading_type": "plato", "raw_value": 5.0, "temp_c": 20.0},
            )
        ).status_code == 403
        assert (
            await auth_client.patch(
                "/api/system/settings",
                headers=geselle_hdr,
                json={"mcp_enabled": False},
            )
        ).status_code == 403

        # 6. Deleting the Braugeselle immediately invalidates their existing JWT
        del_res = await auth_client.delete(
            f"/api/auth/users/{geselle_user['id']}",
            headers=master_hdr,
        )
        assert del_res.status_code == 204
        assert (await auth_client.get("/api/dashboard", headers=geselle_hdr)).status_code == 401


@pytest.mark.asyncio
async def test_maturation_status_and_landing_historical_brews(client: AsyncTestClient) -> None:
    """Verify 'reifung' brew status across API/dashboard/landing and configurable historical brews."""
    # Create three brews: one maturing, one public historical, one private historical
    mat_brew = (
        await client.post(
            "/api/brews",
            json={"name": "Kellerpils Reifung", "style": "Pilsner", "target_volume_l": 20.0},
        )
    ).json()
    hist_public = (
        await client.post(
            "/api/brews",
            json={"name": "Sommer-Weizen 2025", "style": "Weizen", "target_volume_l": 20.0},
        )
    ).json()
    hist_private = (
        await client.post(
            "/api/brews",
            json={"name": "Internes Experiment", "style": "Stout", "target_volume_l": 15.0},
        )
    ).json()

    # Transition statuses
    r_mat = await client.patch(f"/api/brews/{mat_brew['id']}", json={"status": "reifung"})
    assert r_mat.status_code == 200
    assert r_mat.json()["status"] == "reifung"

    r_pub = await client.patch(
        f"/api/brews/{hist_public['id']}",
        json={"status": "verbraucht", "is_public_profile": True},
    )
    assert r_pub.status_code == 200

    r_priv = await client.patch(
        f"/api/brews/{hist_private['id']}",
        json={"status": "verbraucht", "is_public_profile": False},
    )
    assert r_priv.status_code == 200

    # Filter /api/brews?status=reifung and verify dashboard status_counts
    mat_list = (await client.get("/api/brews?status=reifung")).json()
    assert [b["id"] for b in mat_list] == [mat_brew["id"]]

    dash = (await client.get("/api/dashboard")).json()
    assert dash["brews_by_status"]["reifung"] == 1
    assert dash["brews_by_status"]["verbraucht"] == 2

    # Landing page defaults: historical brews disabled
    landing_off = (await client.get("/api/public/landing")).json()
    assert landing_off["show_historical_brews"] is False
    assert landing_off["historical_brews"] == []

    # Enable current brews -> maturing brew appears under upcoming_brews, historical stays hidden
    await client.patch("/api/system/settings", json={"landing_show_brews": True})
    landing_cur = (await client.get("/api/public/landing")).json()
    assert any(b["name"] == "Kellerpils Reifung" and b["status"] == "reifung" for b in landing_cur["upcoming_brews"])
    assert landing_cur["historical_brews"] == []

    # Enable historical brews -> only public consumed brews appear, zero secret fields leaked
    await client.patch("/api/system/settings", json={"landing_show_historical_brews": True})
    landing_hist = (await client.get("/api/public/landing")).json()
    assert landing_hist["show_historical_brews"] is True
    hist_names = [b["name"] for b in landing_hist["historical_brews"]]
    assert "Sommer-Weizen 2025" in hist_names
    assert "Internes Experiment" not in hist_names
    for item in landing_hist["historical_brews"]:
        assert item["status"] == "verbraucht"
        assert "malts" not in item and "hops" not in item and "costs" not in item


@pytest.mark.asyncio
async def test_brew_day_actuals_mid_boil_correction_and_equipment_ratio_calibration(
    client: AsyncTestClient,
) -> None:
    """Verify equipment mash ratio default, brew-day ad-hoc actuals, mid-boil gauging & public privacy."""
    # 1. Equipment with custom default mash water ratio (4.0 L/kg) and high evaporation
    eq = (
        await client.post(
            "/api/equipment",
            json={
                "name": "50L Gasbrenner Stark",
                "mash_efficiency_pct": 65.0,
                "mash_water_ratio_l_per_kg": 4.0,
                "evaporation_rate_l_per_h": 6.0,
                "mash_tun_volume_l": 65.0,
                "boil_kettle_volume_l": 70.0,
                "boil_kettle_diameter_cm": 45.0,
                "boil_kettle_height_cm": 45.0,
            },
        )
    ).json()
    assert eq["mash_water_ratio_l_per_kg"] == 4.0

    # 2. Creating a brew on that equipment automatically adopts 4.0 L/kg
    brew = (
        await client.post(
            "/api/brews",
            json={
                "name": "Erster Gasbrenner-Sud",
                "equipment_id": eq["id"],
                "target_volume_l": 40.0,
                "target_og_plato": 12.5,
            },
        )
    ).json()
    assert brew["mash_water_ratio_l_per_kg"] == 4.0

    # 3. Log brew-day actuals: +0.5 kg leftover malt, +2 L extra mash water, pre-boil & mid-boil gauging
    updated = (
        await client.patch(
            f"/api/brews/{brew['id']}",
            json={
                "malts": [
                    {
                        "name": "Pilsner Malz",
                        "category": "Basismalz",
                        "share_pct": 100.0,
                        "amount_kg": 8.0,
                        "color_ebc": 3.5,
                        "extract_potential_pct": 80.0,
                        "max_share_pct": 100.0,
                        "price_per_kg": 2.5,
                    }
                ],
                "actual_grain_delta_kg": 0.5,
                "actual_grain_notes": "Rest Pilsner Malz",
                "actual_extra_mash_water_l": 2.0,
                "measured_pre_boil_volume_l": 52.0,
                "measured_pre_boil_plato": 11.2,
                "actual_mid_boil_min": 30,
                "actual_mid_boil_volume_l": 47.5,
                "measured_post_boil_volume_l": 39.5,
                "measured_og_plato": 12.8,
            },
        )
    ).json()
    live = updated["calculations"]["brew_day_live"]
    assert live["grain_delta_kg"] == 0.5
    assert live["effective_grain_kg"] == pytest.approx(updated["calculations"]["total_grain_kg"] + 0.5, abs=0.01)
    assert live["evaporation_source"] == "mid_boil"
    assert live["measured_evaporation_rate_l_per_h"] == pytest.approx(9.0, abs=0.05)
    assert live["status"] == "high_evaporation"
    assert live["recommended_top_up_water_l"] is not None and live["recommended_top_up_water_l"] > 0

    # Volume timeline includes the mid-boil gauging checkpoint with actual_volume_l & actual_fill_height_cm
    mid_pt = next(
        p for p in updated["calculations"]["volume_timeline"] if p["phase"] == "zwischenpeilung"
    )
    assert mid_pt["actual_volume_l"] == 47.5
    assert mid_pt["actual_fill_height_cm"] is not None

    # 4. Calibrate equipment back from measured brew values
    cal = (
        await client.patch(
            f"/api/equipment/{eq['id']}",
            json={
                "mash_efficiency_pct": updated["calculations"]["actual_efficiency_pct"],
                "evaporation_rate_l_per_h": live["measured_evaporation_rate_l_per_h"],
            },
        )
    ).json()
    assert cal["evaporation_rate_l_per_h"] == pytest.approx(9.0, abs=0.05)

    # 5. Public beer profile MUST NOT expose brew-day internal deviations or grain notes
    pub = (await client.get(f"/api/public/brews/{updated['public_token']}")).json()
    assert "Rest Pilsner Malz" not in str(pub)
    assert "actual_grain_delta_kg" not in pub
    assert "actual_mid_boil_volume_l" not in pub


@pytest.mark.asyncio
async def test_dynamic_efficiency_mode_decoction_sparge_and_normalized_calibration(
    client: AsyncTestClient,
) -> None:
    """Verify dynamic SHA responds to sparge ratio & decoction and normalizes brew-day calibration."""
    eq = (
        await client.post(
            "/api/equipment",
            json={
                "name": "30L Dekoktions-Anlage",
                "mash_efficiency_pct": 65.0,
                "lauter_method": "fly_sparge",
                "evaporation_rate_l_per_h": 5.5,
                "boil_kettle_volume_l": 45.0,
            },
        )
    ).json()
    assert eq["lauter_method"] == "fly_sparge"

    # 1. Create recipe on this equipment with double decoction & manual mode first
    rec = (
        await client.post(
            "/api/recipes",
            json={
                "name": "Böhmisches Dekoktions-Pils",
                "equipment_id": eq["id"],
                "target_volume_l": 25.0,
                "target_og_plato": 12.0,
                "boil_time_min": 90,
                "efficiency_mode": "manual",
            },
        )
    ).json()
    rec_manual = (
        await client.patch(
            f"/api/recipes/{rec['id']}",
            json={
                "malts": [
                    {
                        "name": "Pilsner Malz",
                        "category": "Basismalz",
                        "share_pct": 100.0,
                        "amount_kg": 5.0,
                        "color_ebc": 3.5,
                        "extract_potential_pct": 80.0,
                        "max_share_pct": 100.0,
                        "price_per_kg": 2.5,
                    }
                ],
                "mash_steps": [
                    {"name": "Einmaischen", "step_type": "einmaischen", "temp_c": 55.0, "duration_min": 10},
                    {
                        "name": "1. Dickmaische",
                        "step_type": "dekoktion",
                        "temp_c": 63.0,
                        "duration_min": 25,
                        "decoction_form": "dickmaische",
                        "decoction_boil_min": 15,
                    },
                    {
                        "name": "2. Dickmaische",
                        "step_type": "dekoktion",
                        "temp_c": 72.0,
                        "duration_min": 20,
                        "decoction_form": "dickmaische",
                        "decoction_boil_min": 15,
                    },
                ],
            },
        )
    ).json()
    manual_grain = rec_manual["calculations"]["total_grain_kg"]
    em_manual = rec_manual["calculations"]["efficiency_model"]
    assert em_manual["mode"] == "manual"
    assert em_manual["decoction_count"] == 2
    assert em_manual["predicted_efficiency_pct"] > 68.0
    assert em_manual["effective_efficiency_pct"] == 65.0

    # 2. Switch to dynamic mode -> effective SHA increases and required grain bill drops!
    rec_dyn = (
        await client.patch(
            f"/api/recipes/{rec['id']}",
            json={"efficiency_mode": "dynamic"},
        )
    ).json()
    em_dyn = rec_dyn["calculations"]["efficiency_model"]
    assert em_dyn["mode"] == "dynamic"
    assert em_dyn["effective_efficiency_pct"] > 68.0
    assert rec_dyn["calculations"]["total_grain_kg"] < manual_grain

    # 3. Switch lautering method to no_sparge -> effective SHA drops dramatically
    rec_no_sparge = (
        await client.patch(
            f"/api/recipes/{rec['id']}",
            json={"lauter_method": "no_sparge"},
        )
    ).json()
    assert (
        rec_no_sparge["calculations"]["efficiency_model"]["effective_efficiency_pct"]
        < em_dyn["effective_efficiency_pct"] - 10.0
    )

    # Restore fly_sparge and create a brew to verify normalized base SHA calibration
    await client.patch(f"/api/recipes/{rec['id']}", json={"lauter_method": "fly_sparge"})
    brew = (
        await client.post(
            f"/api/recipes/{rec['id']}/create-brew",
            json={"name": "Dekoktions-Sud #1"},
        )
    ).json()
    assert brew["efficiency_mode"] == "dynamic"
    assert brew["lauter_method"] == "fly_sparge"

    logged = (
        await client.patch(
            f"/api/brews/{brew['id']}",
            json={"measured_post_boil_volume_l": 25.0, "measured_og_plato": 12.6},
        )
    ).json()
    actual_sha = logged["calculations"]["actual_efficiency_pct"]
    norm_base_sha = logged["calculations"]["efficiency_model"]["normalized_actual_base_efficiency_pct"]
    assert actual_sha is not None and norm_base_sha is not None
    # Process factor (> 1.0) is cleanly factored out when normalizing back to equipment baseline
    assert norm_base_sha < actual_sha




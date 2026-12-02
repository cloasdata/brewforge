from __future__ import annotations

from datetime import date

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from brewforge.models import Brew, Hop, Malt, Recipe, Yeast
from brewforge.schemas.brew import DashboardStatsRead
from brewforge.services.brew_service import to_brew_summary
from brewforge.services.calculation_service import compute_calculations


async def get_dashboard_stats(session: AsyncSession) -> DashboardStatsRead:
    recipe_count = int((await session.execute(select(func.count(Recipe.id)))).scalar_one() or 0)
    brews = list((await session.execute(select(Brew).order_by(Brew.brew_number.desc()))).scalars().all())

    status_counts = {
        "geplant": 0,
        "brautag": 0,
        "gaerung": 0,
        "reifung": 0,
        "abgefuellt": 0,
        "verbraucht": 0,
    }
    current_year = date.today().year
    total_liters = 0.0
    current_year_liters = 0.0
    current_year_brews = 0
    efficiencies: list[float] = []
    ogs: list[float] = []
    abvs: list[float] = []
    efficiency_history: list[dict[str, object]] = []

    for b in reversed(brews):
        status_counts[b.status] = status_counts.get(b.status, 0) + 1
        calc = compute_calculations(b)

        if b.status != "geplant":
            vol = b.bottled_volume_l or b.measured_post_boil_volume_l or b.target_volume_l
            total_liters += vol
            ref_dt = b.brewed_at or b.bottled_at or b.created_at
            if ref_dt is not None and ref_dt.year == current_year:
                current_year_liters += vol
                current_year_brews += 1
            if calc.actual_efficiency_pct is not None:
                efficiencies.append(calc.actual_efficiency_pct)
                efficiency_history.append(
                    {
                        "brew_number": f"#{b.brew_number}",
                        "name": b.name,
                        "efficiency_pct": calc.actual_efficiency_pct,
                        "target_efficiency_pct": b.mash_efficiency_pct,
                        "volume_l": round(vol, 1),
                    }
                )
        ogs.append(b.measured_og_plato or calc.og_plato)
        abvs.append(calc.actual_abv_pct if calc.actual_abv_pct is not None else calc.expected_abv_pct)

    low_stock: list[dict[str, object]] = []
    for m in (await session.execute(select(Malt).where(Malt.stock_kg < 2.0).order_by(Malt.stock_kg.asc()))).scalars():
        low_stock.append({"category": "Malz", "name": m.name, "stock": m.stock_kg, "unit": "kg"})
    for h in (await session.execute(select(Hop).where(Hop.stock_g < 50.0).order_by(Hop.stock_g.asc()))).scalars():
        low_stock.append({"category": "Hopfen", "name": h.name, "stock": h.stock_g, "unit": "g"})
    for y in (await session.execute(select(Yeast).where(Yeast.stock_units < 1.0).order_by(Yeast.stock_units.asc()))).scalars():
        low_stock.append({"category": "Hefe", "name": y.name, "stock": y.stock_units, "unit": "Pkg"})

    return DashboardStatsRead(
        total_recipes=recipe_count,
        total_brews=len(brews),
        brews_by_status=status_counts,
        total_brewed_liters=round(total_liters, 1),
        current_year=current_year,
        current_year_brewed_liters=round(current_year_liters, 1),
        current_year_brew_count=current_year_brews,
        avg_efficiency_pct=round(sum(efficiencies) / len(efficiencies), 1) if efficiencies else None,
        avg_og_plato=round(sum(ogs) / len(ogs), 1) if ogs else None,
        avg_abv_pct=round(sum(abvs) / len(abvs), 2) if abvs else None,
        low_stock_items=low_stock[:8],
        recent_brews=[to_brew_summary(b) for b in brews[:6]],
        efficiency_history=efficiency_history[-12:],
    )

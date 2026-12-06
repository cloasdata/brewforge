from __future__ import annotations

import secrets
from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from brewforge.db.base import Base, TimestampMixin, utc_now

if TYPE_CHECKING:
    from brewforge.models.recipe import Recipe


class Brew(TimestampMixin, Base):
    """Concrete brew batch with sequential brew number – derived from a recipe (N:1)."""

    __tablename__ = "brews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_number: Mapped[int] = mapped_column(Integer, nullable=False, unique=True, index=True)
    public_token: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
        unique=True,
        index=True,
        default=lambda: secrets.token_urlsafe(12),
    )
    is_public_profile: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # Bottle-in-hand rating protection: QR scan key + dynamic label challenge (Lot / MHD / custom)
    rating_qr_key: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=lambda: secrets.token_urlsafe(8),
    )
    # Modes: label_or_qr | qr_only | open
    rating_verification_mode: Mapped[str] = mapped_column(
        String(24), nullable=False, default="label_or_qr"
    )
    # Dynamic challenge types: lot | best_before | bottled_date | custom
    rating_challenge_type: Mapped[str] = mapped_column(
        String(24), nullable=False, default="lot"
    )
    bottle_lot_code: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    best_before_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    rating_challenge_prompt: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    rating_challenge_answer: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    recipe_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    style: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    label_image_url: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Status: geplant | brautag | gaerung | reifung | abgefuellt | verbraucht
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="geplant", index=True)

    equipment_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("equipment.id", ondelete="SET NULL"), nullable=True
    )
    water_profile_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("water_profiles.id", ondelete="SET NULL"), nullable=True
    )
    secondary_water_profile_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("water_profiles.id", ondelete="SET NULL"), nullable=True
    )
    water_blend_ratio_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    water_description: Mapped[str] = mapped_column(String(240), nullable=False, default="")

    # Brew target parameters (copied from recipe & equipment on creation, customizable per brew)
    target_volume_l: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    og_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="target_og")
    target_og_plato: Mapped[float] = mapped_column(Float, nullable=False, default=12.5)
    ibu_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="target_ibu")
    target_ibu: Mapped[float] = mapped_column(Float, nullable=False, default=28.0)
    ibu_formula: Mapped[str] = mapped_column(String(20), nullable=False, default="tinseth")

    boil_time_min: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    mash_water_ratio_l_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=3.5)
    mash_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False, default=65.0)
    efficiency_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="manual")
    lauter_method: Mapped[str] = mapped_column(String(24), nullable=False, default="fly_sparge")
    evaporation_rate_l_per_h: Mapped[float] = mapped_column(Float, nullable=False, default=3.0)
    trub_loss_l: Mapped[float] = mapped_column(Float, nullable=False, default=1.5)
    underlet_water_l: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    grain_absorption_l_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=0.96)
    cooling_shrinkage_pct: Mapped[float] = mapped_column(Float, nullable=False, default=4.0)
    whirlpool_isomerization_min: Mapped[float] = mapped_column(Float, nullable=False, default=10.0)
    heating_rate_c_per_min: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    energy_cost: Mapped[float] = mapped_column(Float, nullable=False, default=4.5)
    target_co2_g_l: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    fermentation_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fermentation_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    maturation_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    maturation_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    grain_temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    mash_in_target_temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=57.0)
    inventory_deducted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # Brew day data (actual measured values on brew day)
    brewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Explicit brew-day actuals & ad-hoc deviations (planned recipe snapshot stays intact)
    actual_grain_delta_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    actual_grain_notes: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    actual_mash_water_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    actual_extra_mash_water_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    actual_sparge_water_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_pre_boil_volume_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_pre_boil_plato: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Mid-boil gauging checkpoint for live evaporation rate & projection
    actual_mid_boil_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    actual_mid_boil_volume_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    actual_mid_boil_plato: Mapped[float | None] = mapped_column(Float, nullable=True)
    actual_boil_time_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    actual_top_up_water_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_post_boil_volume_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_og_plato: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_mash_ph: Mapped[float | None] = mapped_column(Float, nullable=True)
    svp_fg_plato: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Optional measured energy consumption on brew day (kWh for electricity, kg for gas/wood)
    measured_energy_amount: Mapped[float | None] = mapped_column(Float, nullable=True)
    brew_day_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Persisted state of the live brew-day checklist as a JSON string
    live_checklist_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")

    # Bottling data & carbonation
    bottled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    bottled_volume_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_fg_plato: Mapped[float | None] = mapped_column(Float, nullable=True)
    bottling_temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    priming_agent: Mapped[str] = mapped_column(
        String(40), nullable=False, default="haushaltszucker"
    )
    speise_og_plato: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Notes & tasting
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    tasting_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Relationships
    recipe: Mapped[Recipe | None] = relationship("Recipe", back_populates="brews", lazy="selectin")
    equipment = relationship("Equipment", lazy="selectin")
    water_profile = relationship("WaterProfile", foreign_keys=[water_profile_id], lazy="selectin")
    secondary_water_profile = relationship(
        "WaterProfile", foreign_keys=[secondary_water_profile_id], lazy="selectin"
    )

    malts: Mapped[list[BrewMalt]] = relationship(
        "BrewMalt",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="BrewMalt.sort_order, BrewMalt.id",
        lazy="selectin",
    )
    hops: Mapped[list[BrewHop]] = relationship(
        "BrewHop",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="BrewHop.sort_order, BrewHop.id",
        lazy="selectin",
    )
    yeasts: Mapped[list[BrewYeast]] = relationship(
        "BrewYeast",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="BrewYeast.id",
        lazy="selectin",
    )
    miscs: Mapped[list[BrewMisc]] = relationship(
        "BrewMisc",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="BrewMisc.id",
        lazy="selectin",
    )
    mash_steps: Mapped[list[BrewMashStep]] = relationship(
        "BrewMashStep",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="BrewMashStep.sort_order, BrewMashStep.id",
        lazy="selectin",
    )
    water_additions: Mapped[list[BrewWaterAddition]] = relationship(
        "BrewWaterAddition",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="BrewWaterAddition.id",
        lazy="selectin",
    )
    fermentation_entries: Mapped[list[FermentationEntry]] = relationship(
        "FermentationEntry",
        back_populates="brew",
        cascade="all, delete-orphan",
        order_by="FermentationEntry.measured_at, FermentationEntry.id",
        lazy="selectin",
    )


class BrewMalt(Base):
    __tablename__ = "brew_malts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    malt_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("malts.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Basismalz")
    share_pct: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    amount_kg: Mapped[float] = mapped_column(Float, nullable=False, default=4.0)
    color_ebc: Mapped[float] = mapped_column(Float, nullable=False, default=3.5)
    color_ebc_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    color_ebc_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    extract_potential_pct: Mapped[float] = mapped_column(Float, nullable=False, default=80.0)
    max_share_pct: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    price_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=2.8)
    mash_step_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    brew: Mapped[Brew] = relationship("Brew", back_populates="malts")


class BrewHop(Base):
    __tablename__ = "brew_hops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    hop_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("hops.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    alpha_acid_pct: Mapped[float] = mapped_column(Float, nullable=False, default=6.0)
    alpha_acid_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    alpha_acid_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    hop_form: Mapped[str] = mapped_column(String(30), nullable=False, default="Pellets")
    amount_g: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    ibu_share_pct: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    dosage_g_per_l: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    use_ratio_dosage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    boil_time_min: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    whirlpool_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True, default=80.0)
    addition_stage: Mapped[str] = mapped_column(String(30), nullable=False, default="kochen")
    dry_hop_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    aroma_notes: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    price_per_100g: Mapped[float] = mapped_column(Float, nullable=False, default=5.5)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    brew: Mapped[Brew] = relationship("Brew", back_populates="hops")


class BrewYeast(Base):
    __tablename__ = "brew_yeasts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    yeast_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("yeasts.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    yeast_type: Mapped[str] = mapped_column(String(40), nullable=False, default="Obergärig")
    yeast_form: Mapped[str] = mapped_column(String(30), nullable=False, default="Trocken")
    attenuation_pct: Mapped[float] = mapped_column(Float, nullable=False, default=78.0)
    attenuation_min_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    attenuation_max_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    units: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    units_per_20l: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    use_ratio_dosage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    price_per_unit: Mapped[float] = mapped_column(Float, nullable=False, default=4.5)
    aroma_profile: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    brew: Mapped[Brew] = relationship("Brew", back_populates="yeasts")
    yeast = relationship("Yeast", lazy="selectin")


class BrewMisc(Base):
    __tablename__ = "brew_miscs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    misc_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("misc_ingredients.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Sonstiges")
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="g")
    amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    amount_per_l: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    use_ratio_dosage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    addition_stage: Mapped[str] = mapped_column(String(30), nullable=False, default="kochen")
    addition_time_min: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    extract_potential_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    color_ebc: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    price_per_unit: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    brew: Mapped[Brew] = relationship("Brew", back_populates="miscs")


class BrewMashStep(Base):
    __tablename__ = "brew_mash_steps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    step_type: Mapped[str] = mapped_column(String(30), nullable=False, default="temperatur")
    temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=63.0)
    duration_min: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    ramp_rate_c_per_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    infusion_water_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True, default=98.0)
    infusion_water_l_override: Mapped[float | None] = mapped_column(Float, nullable=True)
    decoction_boil_min: Mapped[int | None] = mapped_column(Integer, nullable=True, default=15)
    decoction_rest_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    decoction_rest_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    decoction_form: Mapped[str] = mapped_column(String(24), nullable=False, default="dickmaische")
    decoction_share_override_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    grain_share_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    malt_target: Mapped[str] = mapped_column(String(24), nullable=False, default="hauptmaische")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    brew: Mapped[Brew] = relationship("Brew", back_populates="mash_steps")


class BrewWaterAddition(Base):
    __tablename__ = "brew_water_additions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    agent: Mapped[str] = mapped_column(String(40), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    amount_per_10l: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    use_ratio_dosage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    target_water: Mapped[str] = mapped_column(String(20), nullable=False, default="gesamt")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    brew: Mapped[Brew] = relationship("Brew", back_populates="water_additions")


class FermentationEntry(Base):
    __tablename__ = "fermentation_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brew_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("brews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    measured_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    reading_type: Mapped[str] = mapped_column(String(20), nullable=False, default="plato")
    raw_value: Mapped[float] = mapped_column(Float, nullable=False)
    temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    brew: Mapped[Brew] = relationship("Brew", back_populates="fermentation_entries")

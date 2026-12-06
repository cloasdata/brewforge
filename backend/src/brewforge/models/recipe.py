from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from brewforge.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from brewforge.models.brew import Brew


class Recipe(TimestampMixin, Base):
    """Normalized recipe template (1:N relationship to concrete brews)."""

    __tablename__ = "recipes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    style: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    version: Mapped[str] = mapped_column(String(30), nullable=False, default="1.0")
    is_locked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    label_image_url: Mapped[str] = mapped_column(Text, nullable=False, default="")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    equipment_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("equipment.id", ondelete="SET NULL"), nullable=True
    )
    water_profile_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("water_profiles.id", ondelete="SET NULL"), nullable=True
    )
    secondary_water_profile_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("water_profiles.id", ondelete="SET NULL"), nullable=True
    )
    # 0-100%: share of secondary water (or RO/distilled 0 mg/L water when secondary_water_profile_id is None)
    water_blend_ratio_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    # Optional brewer-authored water description shown on the Beer Profile
    water_description: Mapped[str] = mapped_column(String(240), nullable=False, default="")

    # Core recipe parameters & calculation modes
    target_volume_l: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    # target_og (set target OG -> grain bill in %) | free_grain (grain bill in kg -> OG computed)
    og_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="target_og")
    target_og_plato: Mapped[float] = mapped_column(Float, nullable=False, default=12.5)
    # target_ibu (set target bitterness -> % shares) | grams (free grams / g per L)
    ibu_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="target_ibu")
    target_ibu: Mapped[float] = mapped_column(Float, nullable=False, default=28.0)
    ibu_formula: Mapped[str] = mapped_column(String(20), nullable=False, default="tinseth")

    boil_time_min: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    mash_water_ratio_l_per_kg: Mapped[float] = mapped_column(Float, nullable=False, default=3.5)
    mash_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False, default=65.0)
    # Efficiency mode: manual (fixed mash_efficiency_pct) | dynamic (process-adjusted SHA)
    efficiency_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="manual")
    # Lautering method: fly_sparge | batch_sparge_1 | batch_sparge_2 | no_sparge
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
    priming_agent: Mapped[str] = mapped_column(String(40), nullable=False, default="haushaltszucker")
    carbonation_temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    # Planned fermentation & maturation schedule (optional override of yeast/ABV guideline)
    fermentation_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fermentation_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    maturation_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    maturation_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    grain_temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    mash_in_target_temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=57.0)

    # Relationships
    equipment = relationship("Equipment", lazy="selectin")
    water_profile = relationship("WaterProfile", foreign_keys=[water_profile_id], lazy="selectin")
    secondary_water_profile = relationship(
        "WaterProfile", foreign_keys=[secondary_water_profile_id], lazy="selectin"
    )
    brews: Mapped[list[Brew]] = relationship(
        "Brew",
        back_populates="recipe",
        order_by="Brew.brew_number.desc()",
        lazy="selectin",
    )

    malts: Mapped[list[RecipeMalt]] = relationship(
        "RecipeMalt",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeMalt.sort_order, RecipeMalt.id",
        lazy="selectin",
    )
    hops: Mapped[list[RecipeHop]] = relationship(
        "RecipeHop",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeHop.sort_order, RecipeHop.id",
        lazy="selectin",
    )
    yeasts: Mapped[list[RecipeYeast]] = relationship(
        "RecipeYeast",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeYeast.id",
        lazy="selectin",
    )
    miscs: Mapped[list[RecipeMisc]] = relationship(
        "RecipeMisc",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeMisc.id",
        lazy="selectin",
    )
    mash_steps: Mapped[list[RecipeMashStep]] = relationship(
        "RecipeMashStep",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeMashStep.sort_order, RecipeMashStep.id",
        lazy="selectin",
    )
    water_additions: Mapped[list[RecipeWaterAddition]] = relationship(
        "RecipeWaterAddition",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeWaterAddition.id",
        lazy="selectin",
    )


class RecipeMalt(Base):
    __tablename__ = "recipe_malts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False, index=True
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
    # Optional 0-based mash step index where this malt is added (None = Mash-In / first step)
    mash_step_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    recipe: Mapped[Recipe] = relationship("Recipe", back_populates="malts")


class RecipeHop(Base):
    __tablename__ = "recipe_hops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    hop_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("hops.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    alpha_acid_pct: Mapped[float] = mapped_column(Float, nullable=False, default=6.0)
    alpha_acid_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    alpha_acid_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    hop_form: Mapped[str] = mapped_column(String(30), nullable=False, default="Pellets")
    # Free gram amount (in grams mode with use_ratio_dosage=False)
    amount_g: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    # Share of target bitterness in % (in target_ibu mode for bittering/boil/whirlpool additions)
    ibu_share_pct: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    # Scalable ratio in g/L (e.g. dry hopping 3 g/L or whirlpool 2 g/L)
    dosage_g_per_l: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    use_ratio_dosage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    boil_time_min: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    whirlpool_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True, default=80.0)
    addition_stage: Mapped[str] = mapped_column(String(30), nullable=False, default="kochen")
    dry_hop_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    aroma_notes: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    price_per_100g: Mapped[float] = mapped_column(Float, nullable=False, default=5.5)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    recipe: Mapped[Recipe] = relationship("Recipe", back_populates="hops")


class RecipeYeast(Base):
    __tablename__ = "recipe_yeasts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False, index=True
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

    recipe: Mapped[Recipe] = relationship("Recipe", back_populates="yeasts")
    yeast = relationship("Yeast", lazy="selectin")


class RecipeMisc(Base):
    __tablename__ = "recipe_miscs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False, index=True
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

    recipe: Mapped[Recipe] = relationship("Recipe", back_populates="miscs")


class RecipeMashStep(Base):
    __tablename__ = "recipe_mash_steps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    # Step types: einmaischen | temperatur | infusion | dekoktion
    step_type: Mapped[str] = mapped_column(String(30), nullable=False, default="temperatur")
    temp_c: Mapped[float] = mapped_column(Float, nullable=False, default=63.0)
    duration_min: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    ramp_rate_c_per_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    infusion_water_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True, default=98.0)
    infusion_water_l_override: Mapped[float | None] = mapped_column(Float, nullable=True)
    decoction_boil_min: Mapped[int | None] = mapped_column(Integer, nullable=True, default=15)
    decoction_rest_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    decoction_rest_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # dickmaische | duennmaische | laeutermaische
    decoction_form: Mapped[str] = mapped_column(String(24), nullable=False, default="dickmaische")
    decoction_share_override_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Optional manual grain bill share (%) added at this step (e.g. partial mash-in / late dark malt)
    grain_share_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    # hauptmaische | teilmaische (for adding malt into a decoction partial mash)
    malt_target: Mapped[str] = mapped_column(String(24), nullable=False, default="hauptmaische")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    recipe: Mapped[Recipe] = relationship("Recipe", back_populates="mash_steps")


class RecipeWaterAddition(Base):
    __tablename__ = "recipe_water_additions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    agent: Mapped[str] = mapped_column(String(40), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    amount_per_10l: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    use_ratio_dosage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    target_water: Mapped[str] = mapped_column(String(20), nullable=False, default="gesamt")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    recipe: Mapped[Recipe] = relationship("Recipe", back_populates="water_additions")

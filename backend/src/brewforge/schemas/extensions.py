from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

EventType = Literal["fest", "verkostung", "wettbewerb", "lieferung", "sonstiges"]
CustomerType = Literal["privat", "verein", "gastronomie", "handel"]
OrderStatus = Literal["offen", "in_planung", "gebraut", "geliefert", "abgeschlossen", "storniert"]


# --- AppSettings (Feature Flags & Wizard) ---
class AppSettingsRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    crm_enabled: bool
    mcp_enabled: bool
    wizard_completed: bool
    landing_show_brewery: bool = True
    landing_show_about: bool = True
    landing_show_brews: bool = False
    landing_show_historical_brews: bool = False
    brew_number_start: int = 1
    brew_number_start_locked: bool = False


class AppSettingsUpdate(BaseModel):
    crm_enabled: bool | None = None
    mcp_enabled: bool | None = None
    wizard_completed: bool | None = None
    landing_show_brewery: bool | None = None
    landing_show_about: bool | None = None
    landing_show_brews: bool | None = None
    landing_show_historical_brews: bool | None = None
    brew_number_start: int | None = Field(default=None, ge=1, le=999999)


class PublicLandingBreweryInfo(BaseModel):
    name: str
    tagline: str = ""
    location: str = ""
    website: str = ""
    logo_data_url: str = ""
    founded_year: int | None = None
    notes: str = ""


class PublicLandingBrewItem(BaseModel):
    public_token: str
    brew_number: int
    name: str
    style: str
    status: str
    abv_pct: float
    total_ibu: float
    color_ebc: float
    color_ebc_min: float
    color_ebc_max: float
    brewed_at: datetime | None = None
    bottled_at: datetime | None = None


class PublicLandingRead(BaseModel):
    show_brewery: bool
    show_about: bool
    show_brews: bool
    show_historical_brews: bool = False
    github_url: str
    brewery: PublicLandingBreweryInfo | None = None
    ready_brews: list[PublicLandingBrewItem] = Field(default_factory=list)
    upcoming_brews: list[PublicLandingBrewItem] = Field(default_factory=list)
    historical_brews: list[PublicLandingBrewItem] = Field(default_factory=list)


# --- Brew Calendar ---
class CalendarEventBase(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    event_type: EventType = "fest"
    event_date: date
    lead_time_weeks: int = Field(default=8, ge=0, le=52)
    planned_volume_l: float = Field(default=20.0, ge=0.0, le=50000.0)
    is_recurring_yearly: bool = False
    recipe_id: int | None = None
    brew_id: int | None = None
    consumed_volume_l: float | None = Field(default=None, ge=0.0, le=50000.0)
    guests_count: int | None = Field(default=None, ge=0, le=100000)
    feedback_rating: int | None = Field(default=None, ge=1, le=5)
    feedback_notes: str = ""
    notes: str = ""


class CalendarEventCreate(CalendarEventBase):
    pass


class CalendarEventUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    event_type: EventType | None = None
    event_date: date | None = None
    lead_time_weeks: int | None = Field(default=None, ge=0, le=52)
    planned_volume_l: float | None = Field(default=None, ge=0.0, le=50000.0)
    is_recurring_yearly: bool | None = None
    recipe_id: int | None = None
    brew_id: int | None = None
    consumed_volume_l: float | None = Field(default=None, ge=0.0, le=50000.0)
    guests_count: int | None = Field(default=None, ge=0, le=100000)
    feedback_rating: int | None = Field(default=None, ge=1, le=5)
    feedback_notes: str | None = None
    notes: str | None = None


class CalendarEventRead(CalendarEventBase):
    id: int
    brew_reminder_date: date
    reminder_active: bool
    days_until_event: int
    recipe_name: str | None = None
    brew_name: str | None = None
    brew_number: int | None = None
    brew_status: str | None = None
    created_at: datetime
    updated_at: datetime


class CalendarTimelineItem(BaseModel):
    """Unified entry for the brew calendar view (events, reminders, brews, orders)."""

    id: str
    kind: Literal[
        "event",
        "brew_reminder",
        "brew_day",
        "brew_bottling",
        "brew_ready",
        "order_due",
        "order_reminder",
    ]
    date: date
    title: str
    subtitle: str = ""
    status: str = ""
    link_path: str | None = None
    volume_l: float | None = None
    event_id: int | None = None
    brew_id: int | None = None
    order_id: int | None = None


class CalendarOverviewRead(BaseModel):
    events: list[CalendarEventRead]
    timeline: list[CalendarTimelineItem]
    active_reminders: list[CalendarTimelineItem]


# --- Optional CRM & Orders ---
class CustomerBase(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    customer_type: CustomerType = "privat"
    email: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=50)
    address: str = Field(default="", max_length=240)
    notes: str = ""


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    customer_type: CustomerType | None = None
    email: str | None = Field(default=None, max_length=160)
    phone: str | None = Field(default=None, max_length=50)
    address: str | None = Field(default=None, max_length=240)
    notes: str | None = None


class CustomerRead(CustomerBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class OrderBase(BaseModel):
    customer_id: int | None = None
    customer_name_fallback: str = Field(default="", max_length=140)
    title: str = Field(min_length=1, max_length=160)
    recipe_id: int | None = None
    brew_id: int | None = None
    quantity_l: float = Field(default=20.0, ge=0.5, le=50000.0)
    unit_label: str = Field(default="L", max_length=40)
    due_date: date
    lead_time_weeks: int = Field(default=6, ge=0, le=52)
    status: OrderStatus = "offen"
    price_eur: float = Field(default=0.0, ge=0.0)
    notes: str = ""


class OrderCreate(OrderBase):
    pass


class OrderUpdate(BaseModel):
    customer_id: int | None = None
    customer_name_fallback: str | None = Field(default=None, max_length=140)
    title: str | None = Field(default=None, min_length=1, max_length=160)
    recipe_id: int | None = None
    brew_id: int | None = None
    quantity_l: float | None = Field(default=None, ge=0.5, le=50000.0)
    unit_label: str | None = Field(default=None, max_length=40)
    due_date: date | None = None
    lead_time_weeks: int | None = Field(default=None, ge=0, le=52)
    status: OrderStatus | None = None
    price_eur: float | None = Field(default=None, ge=0.0)
    notes: str | None = None


class OrderRead(OrderBase):
    id: int
    customer_name: str
    recipe_name: str | None = None
    brew_name: str | None = None
    brew_number: int | None = None
    brew_reminder_date: date
    created_at: datetime
    updated_at: datetime


# --- Tasting Reports (Blind & Open) ---
class TastingEntryInput(BaseModel):
    sample_code: str = Field(default="Probe A", min_length=1, max_length=40)
    brew_id: int | None = None
    beer_name: str = Field(default="", max_length=160)
    beer_style: str = Field(default="", max_length=120)
    taster_name: str = Field(default="", max_length=120)
    appearance_score: int = Field(default=4, ge=1, le=5)
    aroma_score: int = Field(default=4, ge=1, le=5)
    taste_score: int = Field(default=4, ge=1, le=5)
    mouthfeel_score: int = Field(default=4, ge=1, le=5)
    overall_score: int = Field(default=7, ge=1, le=10)
    aroma_notes: str = Field(default="", max_length=300)
    off_flavors: str = Field(default="", max_length=300)
    notes: str = ""


class TastingEntryRead(TastingEntryInput):
    id: int
    brew_number: int | None = None
    brew_name: str | None = None
    total_points: int
    created_at: datetime


class TastingSessionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    tasted_at: date
    is_blind: bool = False
    is_revealed: bool = False
    allow_public_submissions: bool = True
    location: str = Field(default="", max_length=140)
    notes: str = ""


class TastingSessionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    tasted_at: date | None = None
    is_blind: bool | None = None
    is_revealed: bool | None = None
    allow_public_submissions: bool | None = None
    location: str | None = Field(default=None, max_length=140)
    notes: str | None = None


class TastingSessionRead(BaseModel):
    id: int
    public_token: str
    allow_public_submissions: bool
    title: str
    tasted_at: date
    is_blind: bool
    is_revealed: bool
    location: str
    notes: str
    entries: list[TastingEntryRead]
    avg_overall_score: float | None = None
    created_at: datetime
    updated_at: datetime


class PublicTastingSampleSlot(BaseModel):
    """Anonymized or open sample list for guests via QR code."""

    sample_code: str
    label: str
    style: str = ""


class PublicTastingSessionRead(BaseModel):
    public_token: str
    title: str
    tasted_at: date
    is_blind: bool
    is_revealed: bool
    allow_public_submissions: bool
    location: str
    notes: str
    brewery_name: str
    samples: list[PublicTastingSampleSlot]
    entry_count: int


class PublicTastingSubmitInput(BaseModel):
    sample_code: str = Field(default="Probe A", min_length=1, max_length=40)
    taster_name: str = Field(default="Gast", min_length=1, max_length=120)
    appearance_score: int = Field(default=4, ge=1, le=5)
    aroma_score: int = Field(default=4, ge=1, le=5)
    taste_score: int = Field(default=4, ge=1, le=5)
    mouthfeel_score: int = Field(default=4, ge=1, le=5)
    overall_score: int = Field(default=8, ge=1, le=10)
    aroma_notes: str = Field(default="", max_length=300)
    off_flavors: str = Field(default="", max_length=300)
    notes: str = ""


class PublicBeerVerifyInput(BaseModel):
    qr_key: str = Field(default="", max_length=64)
    challenge_answer: str = Field(default="", max_length=120)


class PublicBeerRatingInput(BaseModel):
    taster_name: str = Field(default="Gast", min_length=1, max_length=120)
    appearance_score: int = Field(default=4, ge=1, le=5)
    aroma_score: int = Field(default=4, ge=1, le=5)
    taste_score: int = Field(default=4, ge=1, le=5)
    mouthfeel_score: int = Field(default=4, ge=1, le=5)
    overall_score: int = Field(default=8, ge=1, le=10)
    aroma_notes: str = Field(default="", max_length=300)
    notes: str = ""
    qr_key: str = Field(default="", max_length=64)
    challenge_answer: str = Field(default="", max_length=120)

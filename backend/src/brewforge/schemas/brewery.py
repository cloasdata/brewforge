from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

BreweryType = Literal["nano", "micro", "brewpub", "planning", "contract", "regional", "proprietor"]


class SupplierBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    website_url: str = Field(default="", max_length=300)
    catalog_url: str = Field(default="", max_length=300)
    country: str = Field(default="Deutschland", max_length=60)
    email: str = Field(default="", max_length=160)
    notes: str = ""


class SupplierCreate(SupplierBase):
    pass


class SupplierUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    website_url: str | None = Field(default=None, max_length=300)
    catalog_url: str | None = Field(default=None, max_length=300)
    country: str | None = Field(default=None, max_length=60)
    email: str | None = Field(default=None, max_length=160)
    notes: str | None = None


class SupplierRead(SupplierBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class BreweryProfileBase(BaseModel):
    name: str = Field(default="Meine Hausbrauerei", min_length=1, max_length=140)
    tagline: str = Field(default="", max_length=220)
    brewer_name: str = Field(default="", max_length=120)
    location: str = Field(default="", max_length=120)
    street: str = Field(default="", max_length=160)
    postal_code: str = Field(default="", max_length=24)
    state_province: str = Field(default="", max_length=80)
    country: str = Field(default="Germany", max_length=80)
    phone: str = Field(default="", max_length=50)
    brewery_type: str = Field(default="nano", max_length=30)
    website: str = Field(default="", max_length=240)
    founded_year: int | None = Field(default=None, ge=1800, le=2100)
    openbrewerydb_id: str = Field(default="", max_length=100)
    openbrewerydb_opt_in: bool = False
    logo_data_url: str = ""
    notes: str = ""


class BreweryProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    tagline: str | None = Field(default=None, max_length=220)
    brewer_name: str | None = Field(default=None, max_length=120)
    location: str | None = Field(default=None, max_length=120)
    street: str | None = Field(default=None, max_length=160)
    postal_code: str | None = Field(default=None, max_length=24)
    state_province: str | None = Field(default=None, max_length=80)
    country: str | None = Field(default=None, max_length=80)
    phone: str | None = Field(default=None, max_length=50)
    brewery_type: str | None = Field(default=None, max_length=30)
    website: str | None = Field(default=None, max_length=240)
    founded_year: int | None = Field(default=None, ge=1800, le=2100)
    openbrewerydb_id: str | None = Field(default=None, max_length=100)
    openbrewerydb_opt_in: bool | None = None
    logo_data_url: str | None = None
    notes: str | None = None


class BreweryProfileRead(BreweryProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class OpenBreweryDbSubmissionRead(BaseModel):
    """Prepared Open Brewery DB submission payload (CSV, JSON & GitHub issue link)."""

    ready: bool
    missing_fields: list[str]
    target_csv_path: str
    csv_header: str
    csv_row: str
    json_record: dict[str, object]
    github_issue_url: str
    github_repo_url: str
    search_api_url: str
    existing_matches: list[dict[str, object]] = Field(default_factory=list)
    lookup_error: str | None = None

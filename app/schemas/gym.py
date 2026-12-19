from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class GymCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    location: str = Field(min_length=2, max_length=255)


class GymOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    location: str
    is_solo: bool = False


HEX = r"^#[0-9A-Fa-f]{6}$"


class GymBrandIn(BaseModel):
    """Admin: the gym's branding on the Gym tab. Send only what changes."""
    brand_color: str | None = Field(default=None, pattern=HEX)
    tagline: str | None = Field(default=None, max_length=80)
    logo_url: str | None = Field(default=None, max_length=500, pattern=r"^https://")
    address: str | None = Field(default=None, max_length=255)
    hours: str | None = Field(default=None, max_length=80)
    phone: str | None = Field(default=None, max_length=20, pattern=r"^\+?[0-9 ]{6,20}$")
    whatsapp: str | None = Field(default=None, max_length=20, pattern=r"^\+?[0-9 ]{6,20}$")
    maps_url: str | None = Field(default=None, max_length=500, pattern=r"^https://")


class GymPostIn(BaseModel):
    kind: str = Field(pattern=r"^(announcement|event)$")
    title: str = Field(min_length=2, max_length=80)
    body: str | None = Field(default=None, max_length=1000)
    tag: str | None = Field(default=None, max_length=20)
    pinned: bool = False
    starts_at: datetime | None = None
    place: str | None = Field(default=None, max_length=80)
    expires_on: date | None = None


class MembershipIn(BaseModel):
    plan_name: str = Field(min_length=2, max_length=40)
    member_code: str | None = Field(default=None, max_length=20)
    started_on: date
    expires_on: date
    perks: list[str] | None = Field(default=None, max_length=6)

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

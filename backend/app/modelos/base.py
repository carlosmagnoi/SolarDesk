from pydantic import BaseModel, ConfigDict


class Modelo(BaseModel):
    """Base do que a API devolve."""

    model_config = ConfigDict(frozen=True)

from typing import Literal

from app.modelos.base import Modelo


class Saude(Modelo):
    situacao: Literal["funcionando"]
    versao: str

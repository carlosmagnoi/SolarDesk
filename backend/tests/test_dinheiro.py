import json
from pathlib import Path
from random import Random
from typing import Any

import pytest

from app.calculos.dinheiro import aplicar_percentual, ratear, razao, valor_da_quantidade

CASOS: dict[str, list[dict[str, Any]]] = json.loads(
    (Path(__file__).parents[2] / "contratos/dinheiro.json").read_text("utf-8")
)


def test_rn_10_mesmos_resultados_do_typescript() -> None:
    for caso in CASOS["valorDaQuantidade"]:
        assert valor_da_quantidade(caso["quantidade"], caso["unitario"]) == caso["esperado"], caso
    for caso in CASOS["aplicarPercentual"]:
        assert aplicar_percentual(caso["valor"], caso["percentual"]) == caso["esperado"], caso
    for caso in CASOS["razao"]:
        assert razao(caso["parte"], caso["total"]) == caso["esperado"], caso


def test_rn_04_rateio_igual_ao_do_typescript() -> None:
    for caso in CASOS["ratear"]:
        assert ratear(caso["total"], caso["pesos"]) == caso["esperado"], caso


def test_rn_04_rateio_nunca_perde_centavo() -> None:
    sorteio = Random(2024)  # noqa: S311 - não é criptografia
    for _ in range(500):
        total = sorteio.randint(-(10**15), 10**15)
        pesos = [sorteio.randint(0, 10**9) for _ in range(sorteio.randint(1, 12))] + [1]
        assert sum(ratear(total, pesos)) == total


def test_so_aceita_inteiros() -> None:
    for invalido in (1.5, True, "1"):
        with pytest.raises(TypeError):
            valor_da_quantidade(invalido, 100)  # type: ignore[arg-type]
    for pesos in ([], [0, 0], [-1, 2]):
        with pytest.raises(ValueError, match=r"[Pp]esos"):
            ratear(100, pesos)

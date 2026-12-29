"""Cálculos monetários com Decimal (RN-04 e RN-10).

Dinheiro entra e sai em centavos inteiros, como no banco e no frontend; quantidade, em milésimos; percentual, em
pontos-base. `Decimal` faz a conta no meio, com um único arredondamento no final. As mesmas contas existem em
`src/domain/calculations/dinheiro.ts`, e as duas passam pelos casos de `contratos/dinheiro.json`.
"""

from collections.abc import Sequence
from decimal import ROUND_HALF_UP, Context, Decimal, Inexact, localcontext

_UM = Decimal(1)
# Folga para multiplicar dois bigint (19 dígitos cada) e ainda guardar a fração.
_CONTEXTO = Context(prec=60, rounding=ROUND_HALF_UP)


def _inteiro(valor: int, nome: str) -> Decimal:
    # bool é int em Python, e float já chega com erro de representação.
    if type(valor) is not int:
        raise TypeError(f"{nome} deve ser um número inteiro")
    return Decimal(valor)


def _multiplicar_dividir(a: Decimal, b: Decimal, divisor: Decimal) -> int:
    """a × b ÷ divisor, arredondado uma única vez; meio se afasta do zero."""
    with localcontext(_CONTEXTO):
        return int((a * b / divisor).quantize(_UM))


def valor_da_quantidade(quantidade_milesimos: int, unitario_centavos: int) -> int:
    return _multiplicar_dividir(
        _inteiro(quantidade_milesimos, "Quantidade"), _inteiro(unitario_centavos, "Valor unitário"), Decimal(1000)
    )


def aplicar_percentual(valor_centavos: int, percentual_pontos_base: int) -> int:
    return _multiplicar_dividir(
        _inteiro(valor_centavos, "Valor"), _inteiro(percentual_pontos_base, "Percentual"), Decimal(10_000)
    )


def razao(parte_centavos: int, total_centavos: int) -> int | None:
    """Parte ÷ total, em pontos-base. Sem total positivo a razão é indefinida."""
    parte, total = _inteiro(parte_centavos, "Parte"), _inteiro(total_centavos, "Total")
    return _multiplicar_dividir(parte, Decimal(10_000), total) if total > 0 else None


def ratear(total_centavos: int, pesos: Sequence[int]) -> list[int]:
    """Divide sem perder nem criar centavos, pelo método dos maiores restos."""
    total = _inteiro(total_centavos, "Total")
    decimais = [_inteiro(peso, "Peso") for peso in pesos]
    if any(peso < 0 for peso in decimais):
        raise ValueError("Pesos devem ser inteiros não negativos")
    with localcontext(_CONTEXTO) as contexto:
        # Aqui só há contas exatas; perder um dígito seria erro, e não arredondamento.
        contexto.traps[Inexact] = True
        soma = sum(decimais, Decimal(0))
        if soma == 0:
            raise ValueError("A soma dos pesos deve ser positiva")
        divisoes = [divmod(abs(total) * peso, soma) for peso in decimais]
        partes = [int(quociente) for quociente, _ in divisoes]
        sobra = int(abs(total)) - sum(partes)
        # sorted é estável: no empate, recebe quem vem antes.
        for indice in sorted(range(len(partes)), key=lambda i: divisoes[i][1], reverse=True)[:sobra]:
            partes[indice] += 1
    return [-parte if total < 0 else parte for parte in partes]

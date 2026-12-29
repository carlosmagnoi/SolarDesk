"""Dígitos verificadores de CPF, CNPJ e chave de acesso. Só conferem a escrita: não dizem se o documento existe."""

import re

_CNPJ = re.compile(r"[0-9A-Z]{12}[0-9]{2}")
_CPF = re.compile(r"[0-9]{11}")
_CHAVE = re.compile(r"[0-9]{6}[0-9A-Z]{12}[0-9]{26}")


def _digito(base: str, maior_peso: int = 9) -> str:
    """Módulo 11, com pesos de 2 em diante a partir da direita. Letra vale o código ASCII menos 48."""
    soma = sum((ord(letra) - 48) * (2 + posicao % (maior_peso - 1)) for posicao, letra in enumerate(reversed(base)))
    resto = soma % 11
    return "0" if resto < 2 else str(11 - resto)


def cnpj_valido(cnpj: str) -> bool:
    if not _CNPJ.fullmatch(cnpj) or len(set(cnpj)) == 1:
        return False
    primeiro = _digito(cnpj[:12])
    return cnpj[12:] == primeiro + _digito(cnpj[:12] + primeiro)


def cpf_valido(cpf: str) -> bool:
    if not _CPF.fullmatch(cpf) or len(set(cpf)) == 1:
        return False
    primeiro = _digito(cpf[:9], maior_peso=11)
    return cpf[9:] == primeiro + _digito(cpf[:9] + primeiro, maior_peso=11)


def documento_valido(documento: str) -> bool:
    return cpf_valido(documento) if len(documento) == 11 else cnpj_valido(documento)


def chave_valida(chave: str) -> bool:
    """44 posições. O CNPJ alfanumérico deixa letras entre a sétima e a décima oitava."""
    return _CHAVE.fullmatch(chave) is not None and chave[43] == _digito(chave[:43])

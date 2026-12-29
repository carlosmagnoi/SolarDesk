"""Falhas da API e o formato único em que elas saem.

Toda resposta de erro tem o mesmo corpo. O texto serve para a pessoa; o `codigo`, para o programa.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.modelos.erros import CampoInvalido, CodigoErro, DetalheDoErro, MotivoDaRecusa, RespostaDeErro
from app.nucleo.requisicao import id_da_requisicao

registro = logging.getLogger("solardesk.erros")


class ErroDaApi(Exception):
    """Falha prevista. `detalhe` vai só para o log e nunca pode conter dado pessoal nem credencial."""

    status = 500
    codigo: CodigoErro = "erro_interno"
    mensagem = "Algo deu errado do nosso lado. Tente de novo em instantes."

    def __init__(self, detalhe: str | None = None) -> None:
        super().__init__(detalhe or self.codigo)
        self.detalhe = detalhe


class NaoAutenticado(ErroDaApi):
    status = 401
    codigo = "nao_autenticado"
    mensagem = "Entre na sua conta para continuar."


class SemPermissao(ErroDaApi):
    status = 403
    codigo = "sem_permissao"
    mensagem = "O seu perfil não permite esta operação."


class EmpresaSemAcesso(ErroDaApi):
    """Uma resposta só para empresa inexistente, alheia, suspensa ou com vínculo inativo: não revela qual é o caso."""

    status = 403
    codigo = "empresa_sem_acesso"
    mensagem = "Você não tem acesso a esta empresa."


class SupabaseIndisponivel(ErroDaApi):
    status = 503
    codigo = "supabase_indisponivel"
    mensagem = "O banco de dados não respondeu. Tente de novo em instantes."


class RespostaInesperada(ErroDaApi):
    status = 502
    codigo = "resposta_inesperada"
    mensagem = "O banco de dados respondeu de um jeito inesperado."


class FornecedorAusente(ErroDaApi):
    status = 422
    codigo = "fornecedor_ausente"
    mensagem = "O emitente ainda não está cadastrado como fornecedor. Confirme o cadastro para continuar."


class RegistroIndisponivel(ErroDaApi):
    status = 422
    codigo = "registro_indisponivel"
    mensagem = "Um dos registros escolhidos não existe nesta empresa."


class DadosRecusados(ErroDaApi):
    status = 422
    codigo = "dados_recusados"
    mensagem = "O banco de dados não aceitou algum valor. Nada foi gravado."


_RECUSAS: dict[MotivoDaRecusa, str] = {
    "arquivo_grande": "O arquivo passa do limite de 1 MB.",
    "xml_invalido": "O arquivo não é um XML válido ou está corrompido.",
    "xml_inseguro": "O arquivo contém instruções que uma NF-e não tem e foi recusado por segurança.",
    "nao_e_nfe": "Este XML não é de uma NF-e.",
    "modelo_nao_aceito": "Só a NF-e modelo 55 é aceita.",
    "versao_nao_aceita": "Só o leiaute 4.00 da NF-e é aceito.",
    "nota_incompleta": "Falta uma informação obrigatória, ou ela está fora do formato da NF-e.",
    "chave_de_acesso_invalida": "A chave de acesso não confere com os dados da nota.",
    "nota_nao_autorizada": "O protocolo no arquivo diz que a nota não foi autorizada.",
    "nota_propria": "Esta nota foi emitida pela própria empresa. Só notas de compra são importadas.",
}


class NotaRecusada(ErroDaApi):
    """O arquivo não pode virar uma nota. `campo` é o nome da tag, nunca o conteúdo dela."""

    def __init__(self, motivo: MotivoDaRecusa, campo: str | None = None) -> None:
        super().__init__(f"{motivo}: {campo}" if campo else motivo)
        self.status = 413 if motivo == "arquivo_grande" else 422
        self.codigo: CodigoErro = motivo
        self.mensagem = _RECUSAS[motivo]


_POR_STATUS: dict[int, tuple[CodigoErro, str]] = {
    404: ("nao_encontrado", "Endereço não encontrado."),
    405: ("metodo_nao_permitido", "Este endereço não aceita esta operação."),
    413: ("arquivo_grande", _RECUSAS["arquivo_grande"]),
}


def resposta_de_erro(
    status: int,
    codigo: CodigoErro,
    mensagem: str,
    campos: list[CampoInvalido] | None = None,
    cabecalhos: dict[str, str] | None = None,
) -> JSONResponse:
    corpo = RespostaDeErro(
        erro=DetalheDoErro(codigo=codigo, mensagem=mensagem, campos=campos or [], id_requisicao=id_da_requisicao())
    )
    return JSONResponse(corpo.model_dump(), status_code=status, headers=cabecalhos)


def resposta_de_erro_interno() -> JSONResponse:
    return resposta_de_erro(ErroDaApi.status, ErroDaApi.codigo, ErroDaApi.mensagem)


async def _erro_da_api(_: Request, erro: Exception) -> JSONResponse:
    assert isinstance(erro, ErroDaApi)  # noqa: S101 - garantido pelo registro abaixo
    if erro.detalhe:
        registro.warning("pedido recusado", extra={"dados": {"codigo": erro.codigo, "detalhe": erro.detalhe}})
    return resposta_de_erro(
        erro.status,
        erro.codigo,
        erro.mensagem,
        cabecalhos={"WWW-Authenticate": "Bearer"} if erro.status == 401 else None,
    )


async def _entrada_invalida(_: Request, erro: Exception) -> JSONResponse:
    assert isinstance(erro, RequestValidationError)  # noqa: S101
    # Só onde e por quê. O valor recebido não é repetido: pode ser um dado pessoal.
    campos = [
        CampoInvalido(campo=".".join(str(parte) for parte in item["loc"]), motivo=item["type"])
        for item in erro.errors()
    ]
    return resposta_de_erro(422, "entrada_invalida", "Confira os dados enviados.", campos)


async def _erro_http(_: Request, erro: Exception) -> JSONResponse:
    assert isinstance(erro, HTTPException)  # noqa: S101
    codigo, mensagem = _POR_STATUS.get(erro.status_code, ("pedido_recusado", "O pedido não pôde ser atendido."))
    return resposta_de_erro(erro.status_code, codigo, mensagem, cabecalhos=dict(erro.headers or {}))


def registrar_erros(app: FastAPI) -> None:
    """Erros não previstos são tratados no middleware `Requisicoes`, para a resposta também passar pelo CORS."""
    app.add_exception_handler(ErroDaApi, _erro_da_api)
    app.add_exception_handler(RequestValidationError, _entrada_invalida)
    app.add_exception_handler(HTTPException, _erro_http)

"""Importação de notas de aquisição: ler, mostrar e, com a confirmação da pessoa, gravar.

Não cria título, custo nem movimento de estoque (RN-30).
"""

import asyncio
import base64
import binascii
import logging
from uuid import UUID

from app.leitores.nfe import ler_nfe
from app.modelos.notas import (
    ArquivoEnviado,
    AvisoDaNota,
    ConfirmacaoDaNota,
    FornecedorEncontrado,
    NotaLida,
    PreviaDaNota,
    ResultadoDaImportacao,
)
from app.nucleo.erros import ErroDaApi, NotaRecusada
from app.repositorios.contratos import RepositorioDeNotas
from app.validacoes.token import Identidade

registro = logging.getLogger("solardesk.notas")


def nome_do_arquivo(informado: str) -> str:
    """Só o nome, sem pasta nem caracteres de controle."""
    nome = informado.replace("\\", "/").rsplit("/", 1)[-1]
    return "".join(letra for letra in nome if letra.isprintable()).strip()[:200] or "nota.xml"


class ServicoNotas:
    def __init__(self, notas: RepositorioDeNotas) -> None:
        self._notas = notas

    async def analisar(self, pessoa: Identidade, empresa_id: UUID, envio: ArquivoEnviado) -> PreviaDaNota:
        """Lê e confere, sem gravar a nota. A tentativa que termina aqui fica no histórico."""
        _, lida, fornecedor = await self._examinar(pessoa, empresa_id, envio)
        existente = await self._notas.id_da_chave(pessoa, empresa_id, lida.nota.chave)
        if existente:
            await self._anotar(pessoa, empresa_id, envio.arquivo, nota_id=existente)
        return PreviaDaNota(
            nota=lida.nota, itens=lida.itens, tributos=lida.tributos, fornecedor=fornecedor, nota_existente=existente
        )

    async def confirmar(self, pessoa: Identidade, empresa_id: UUID, envio: ConfirmacaoDaNota) -> ResultadoDaImportacao:
        """Lê o arquivo de novo e grava tudo em uma transação. Repetir o pedido devolve a mesma nota."""
        conteudo, lida, _ = await self._examinar(pessoa, empresa_id, envio)
        return await self._notas.importar(
            pessoa,
            empresa_id,
            lida,
            conteudo,
            nome_do_arquivo(envio.arquivo),
            destinacao=envio.destinacao,
            obra_id=envio.obra_id,
            segmento=envio.cadastrar_fornecedor,
        )

    async def _examinar(
        self, pessoa: Identidade, empresa_id: UUID, envio: ArquivoEnviado
    ) -> tuple[bytes, NotaLida, FornecedorEncontrado | None]:
        try:
            try:
                conteudo = base64.b64decode(envio.conteudo, validate=True)
            except (binascii.Error, ValueError):
                raise NotaRecusada("xml_invalido", "base64") from None
            # Em outra linha de execução: um arquivo grande não segura os demais pedidos.
            lida = await asyncio.to_thread(ler_nfe, conteudo)
            documento = await self._notas.documento_da_empresa(pessoa, empresa_id)
            emitente = lida.nota.emitente.documento or ""
            if documento and emitente == documento:
                raise NotaRecusada("nota_propria")
        except NotaRecusada as recusa:
            await self._anotar(pessoa, empresa_id, envio.arquivo, motivo=recusa.codigo)
            raise
        fornecedor = await self._notas.fornecedor(pessoa, empresa_id, emitente)
        destinatario = lida.nota.destinatario.documento if lida.nota.destinatario else None
        condicoes: tuple[tuple[AvisoDaNota, bool], ...] = (
            ("empresa_sem_cnpj", documento is None),
            ("destinatario_diferente", documento is not None and destinatario != documento),
            ("fornecedor_inativo", fornecedor is not None and not fornecedor.ativo),
        )
        avisos = [*lida.nota.avisos, *(aviso for aviso, vale in condicoes if vale)]
        return conteudo, lida.model_copy(update={"nota": lida.nota.model_copy(update={"avisos": avisos})}), fornecedor

    async def _anotar(
        self,
        pessoa: Identidade,
        empresa_id: UUID,
        arquivo: str,
        *,
        motivo: str | None = None,
        nota_id: UUID | None = None,
    ) -> None:
        """O histórico não pode esconder da pessoa o motivo da recusa: se ele falhar, só o log registra."""
        try:
            await self._notas.registrar_tentativa(pessoa, empresa_id, nome_do_arquivo(arquivo), motivo, nota_id)
        except ErroDaApi as erro:
            registro.warning("tentativa sem registro", extra={"dados": {"codigo": erro.codigo}})

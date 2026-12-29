"""Envolve todo pedido: identificação, log, cabeçalhos de segurança e a última barreira contra erros."""

import logging
from time import perf_counter
from uuid import uuid4

from fastapi import HTTPException
from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.nucleo.erros import resposta_de_erro_interno
from app.nucleo.requisicao import definir_id

registro = logging.getLogger("solardesk.acesso")

CABECALHO_ID = "X-Request-ID"
CORPO_MAXIMO = 1_500_000
"""Um arquivo de 1 MB em base64, com folga para os demais campos."""


class LimiteDeCorpo:
    """Interrompe a leitura ao passar do limite, mesmo que o tamanho declarado seja falso ou não venha."""

    def __init__(self, app: ASGIApp, maximo: int = CORPO_MAXIMO) -> None:
        self.app = app
        self.maximo = maximo

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        declarado = Headers(scope=scope).get("content-length", "")
        excedeu = declarado.isascii() and declarado.isdigit() and int(declarado[:20]) > self.maximo
        recebido = 0

        async def ler() -> Message:
            nonlocal recebido
            if excedeu:
                raise HTTPException(413)
            mensagem = await receive()
            if mensagem["type"] == "http.request":
                recebido += len(mensagem.get("body", b""))
                if recebido > self.maximo:
                    raise HTTPException(413)
            return mensagem

        await self.app(scope, ler, send)


class Requisicoes:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        # Sempre gerado aqui: um valor vindo de fora poderia falsificar linhas do log.
        identificador = uuid4().hex
        definir_id(identificador)
        inicio = perf_counter()
        status = 0

        async def enviar(mensagem: Message) -> None:
            nonlocal status
            if mensagem["type"] == "http.response.start":
                status = mensagem["status"]
                cabecalhos = MutableHeaders(scope=mensagem)
                cabecalhos[CABECALHO_ID] = identificador
                cabecalhos["X-Content-Type-Options"] = "nosniff"
                cabecalhos["Referrer-Policy"] = "no-referrer"
                # Toda resposta depende de quem pergunta: nada fica guardado no caminho.
                cabecalhos["Cache-Control"] = "no-store"
            await send(mensagem)

        try:
            await self.app(scope, receive, enviar)
        except Exception:
            registro.exception("erro não previsto")
            if status:
                raise
            await resposta_de_erro_interno()(scope, receive, enviar)
        finally:
            # O modelo da rota, como /empresas/{empresa_id}, e não o endereço pedido.
            rota = getattr(scope.get("route"), "path", None)
            registro.info(
                "pedido",
                extra={
                    "dados": {
                        "metodo": scope["method"],
                        "rota": rota or "desconhecida",
                        "status": status,
                        "duracao_ms": round((perf_counter() - inicio) * 1000),
                    }
                },
            )

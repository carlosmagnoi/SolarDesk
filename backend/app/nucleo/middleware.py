"""Envolve todo pedido: identificação, log, cabeçalhos de segurança e a última barreira contra erros."""

import logging
from time import perf_counter
from uuid import uuid4

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.nucleo.erros import resposta_de_erro_interno
from app.nucleo.requisicao import definir_id

registro = logging.getLogger("solardesk.acesso")

CABECALHO_ID = "X-Request-ID"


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

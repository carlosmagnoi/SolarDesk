"""Log em JSON, uma linha por evento.

Nunca entram no log: token, chave, corpo do pedido, parâmetros do endereço, e-mail ou nome. De um erro
inesperado ficam o tipo e as linhas do código, e não a mensagem, que pode repetir um dado recebido.
"""

import json
import logging
import sys
import traceback
from datetime import UTC, datetime
from pathlib import Path

from app.nucleo.requisicao import id_da_requisicao


class FormatoJson(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        linha: dict[str, object] = {
            "quando": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "nivel": record.levelname,
            "origem": record.name,
            "mensagem": record.getMessage(),
        }
        if id_requisicao := id_da_requisicao():
            linha["id_requisicao"] = id_requisicao
        dados = getattr(record, "dados", None)
        if isinstance(dados, dict):
            linha |= dados
        if record.exc_info and record.exc_info[1]:
            erro = record.exc_info[1]
            linha["erro"] = type(erro).__name__
            linha["pilha"] = [
                f"{Path(quadro.filename).name}:{quadro.lineno} {quadro.name}"
                for quadro in traceback.extract_tb(erro.__traceback__)[-8:]
            ]
        return json.dumps(linha, ensure_ascii=False)


def configurar_logs(nivel: str) -> None:
    saida = logging.StreamHandler(sys.stdout)
    saida.setFormatter(FormatoJson())
    logging.basicConfig(level=nivel, handlers=[saida], force=True)
    # O httpx2 registra o endereço completo, com parâmetros. O acesso é registrado pelo middleware.
    for nome in ("httpx2", "httpcore2"):
        logging.getLogger(nome).setLevel(logging.WARNING)
    for nome in ("uvicorn", "uvicorn.error"):
        logging.getLogger(nome).handlers = []
        logging.getLogger(nome).propagate = True
    logging.getLogger("uvicorn.access").handlers = []
    logging.getLogger("uvicorn.access").propagate = False

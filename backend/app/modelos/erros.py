from typing import Literal

from app.modelos.base import Modelo

type MotivoDaRecusa = Literal[
    "arquivo_grande",
    "xml_invalido",
    "xml_inseguro",
    "nao_e_nfe",
    "modelo_nao_aceito",
    "versao_nao_aceita",
    "nota_incompleta",
    "chave_de_acesso_invalida",
    "nota_nao_autorizada",
    "nota_propria",
]
type CodigoErro = Literal[
    "nao_autenticado",
    "sem_permissao",
    "empresa_sem_acesso",
    "entrada_invalida",
    "nao_encontrado",
    "metodo_nao_permitido",
    "pedido_recusado",
    "supabase_indisponivel",
    "resposta_inesperada",
    "erro_interno",
    # Importação de notas
    "arquivo_grande",
    "xml_invalido",
    "xml_inseguro",
    "nao_e_nfe",
    "modelo_nao_aceito",
    "versao_nao_aceita",
    "nota_incompleta",
    "chave_de_acesso_invalida",
    "nota_nao_autorizada",
    "nota_propria",
    "fornecedor_ausente",
    "registro_indisponivel",
    "dados_recusados",
]


class CampoInvalido(Modelo):
    campo: str
    motivo: str


class DetalheDoErro(Modelo):
    codigo: CodigoErro
    mensagem: str
    campos: list[CampoInvalido]
    id_requisicao: str


class RespostaDeErro(Modelo):
    erro: DetalheDoErro

"""Quem é a pessoa, quais empresas ela abre e o que pode fazer em cada uma (RN-18 e RN-19)."""

from uuid import UUID

from app.modelos.acesso import AcessoEmpresa, MinhaConta, Vinculo
from app.nucleo.erros import EmpresaSemAcesso, SemPermissao
from app.repositorios.contratos import RepositorioDeVinculos
from app.validacoes.permissoes import Acao, Recurso, permissoes_do_perfil, pode
from app.validacoes.token import Identidade


class ServicoAcesso:
    def __init__(self, vinculos: RepositorioDeVinculos) -> None:
        self._vinculos = vinculos

    async def minha_conta(self, pessoa: Identidade) -> MinhaConta:
        return MinhaConta(usuario_id=pessoa.usuario_id, empresas=await self._vinculos.ativos(pessoa))

    async def vinculo(self, pessoa: Identidade, empresa_id: UUID) -> Vinculo:
        """Consulta o banco a cada pedido: um vínculo revogado deixa de valer no seguinte."""
        for vinculo in await self._vinculos.ativos(pessoa, empresa_id):
            if vinculo.empresa_id == empresa_id:
                return vinculo
        raise EmpresaSemAcesso()

    async def exigir(self, pessoa: Identidade, empresa_id: UUID, recurso: Recurso, acao: Acao) -> Vinculo:
        vinculo = await self.vinculo(pessoa, empresa_id)
        if not pode(vinculo.perfil, recurso, acao):
            raise SemPermissao(f"{vinculo.perfil} não pode {acao} {recurso}")
        return vinculo

    @staticmethod
    def detalhar(vinculo: Vinculo) -> AcessoEmpresa:
        return AcessoEmpresa(**vinculo.model_dump(), permissoes=permissoes_do_perfil(vinculo.perfil))

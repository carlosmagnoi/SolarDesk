import type { Aplicacao } from '@/hooks/aplicacao'
import type { AcessoEmpresas, AdministracaoEmpresas, Autenticacao, Repositorios } from '@/repositories/contratos'
import { criarRepositoriosEmpresa } from '@/repositories/supabase/empresa'
import { criarServicos, type FontesRemotas } from '@/services'
import { criarServicoCadastros } from '@/services/cadastros'
import { criarServicoConta } from '@/services/conta'
import { criarServicoEmpresas } from '@/services/empresas'

export interface Fontes extends FontesRemotas {
  demo: Repositorios
  autenticacao: Autenticacao
  acesso: AcessoEmpresas
  administracao: AdministracaoEmpresas
}

export function criarAplicacao({ demo, fonteRemota, fonteApi, autenticacao, acesso, administracao }: Fontes): Aplicacao {
  const remotas = { fonteRemota, fonteApi }
  return {
    servicosDemo: criarServicos(demo, remotas, null),
    conta: criarServicoConta(autenticacao),
    empresas: criarServicoEmpresas(acesso, administracao),
    servicosDaEmpresa: (empresaId) => criarServicos(criarRepositoriosEmpresa(acesso.cadastros(empresaId)), remotas, empresaId),
    cadastrosDaEmpresa: (empresaId) => criarServicoCadastros(acesso.gestao(empresaId), acesso.cadastros(empresaId)),
  }
}

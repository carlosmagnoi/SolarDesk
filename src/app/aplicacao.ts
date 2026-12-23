import type { Aplicacao } from '@/hooks/aplicacao'
import type { AcessoEmpresas, AdministracaoEmpresas, Autenticacao, FonteRemota, Repositorios } from '@/repositories/contratos'
import { criarRepositoriosEmpresa } from '@/repositories/supabase/empresa'
import { criarServicos } from '@/services'
import { criarServicoConta } from '@/services/conta'
import { criarServicoEmpresas } from '@/services/empresas'

export interface Fontes {
  demo: Repositorios
  fonteRemota: FonteRemota
  autenticacao: Autenticacao
  acesso: AcessoEmpresas
  administracao: AdministracaoEmpresas
}

export function criarAplicacao({ demo, fonteRemota, autenticacao, acesso, administracao }: Fontes): Aplicacao {
  return {
    servicosDemo: criarServicos(demo, fonteRemota),
    conta: criarServicoConta(autenticacao),
    empresas: criarServicoEmpresas(acesso, administracao),
    servicosDaEmpresa: (empresaId) => criarServicos(criarRepositoriosEmpresa(acesso.cadastros(empresaId)), fonteRemota),
  }
}

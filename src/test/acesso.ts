import type { ConviteRecebido, Usuario, VinculoEmpresa } from '@/domain/types'
import { gestaoFalsa } from './cadastros'
import type { AcessoEmpresas, AdministracaoEmpresas, Autenticacao, RepositoriosCadastro } from '@/repositories/contratos'

/** Autenticação em memória. `mudar` simula o que o Supabase avisa, como outra aba encerrando a sessão. */
export function autenticacaoFalsa(inicial: Usuario | null = null, alterar: Partial<Autenticacao> = {}) {
  let atual = inicial
  const ouvintes = new Set<(usuario: Usuario | null) => void>()
  const mudar = (usuario: Usuario | null) => {
    atual = usuario
    for (const avisar of ouvintes) avisar(usuario)
  }
  const autenticacao: Autenticacao = {
    observar(aoMudar) {
      ouvintes.add(aoMudar)
      void Promise.resolve().then(() => ouvintes.has(aoMudar) && aoMudar(atual))
      return () => ouvintes.delete(aoMudar)
    },
    entrar: async (email) => mudar({ ...PESSOA, email }),
    cadastrar: async () => {},
    reenviarConfirmacao: async () => {},
    pedirNovaSenha: async () => {},
    usarLink: async () => mudar(PESSOA),
    definirSenha: async () => {},
    sair: async () => mudar(null),
    ...alterar,
  }
  return { autenticacao, mudar }
}

export const PESSOA: Usuario = { id: 'usuario-1', email: 'pessoa@exemplo.test', nome: 'Pessoa Fictícia' }

const vazio = { listar: async () => [], obterPorId: async () => null }
export const cadastrosVazios: RepositoriosCadastro = {
  clientes: vazio, fornecedores: vazio, materiais: vazio, funcionarios: vazio, categoriasCusto: vazio, obras: vazio, pedidos: vazio,
  fichasDeObra: { obter: async () => null, historico: async () => [] },
}

export const acessoFalso = (vinculos: VinculoEmpresa[] = [], cadastros = () => cadastrosVazios, gestao = gestaoFalsa()): AcessoEmpresas => ({
  vinculos: async () => [...vinculos], cadastros, gestao: () => gestao,
})

export const administracaoFalsa = (alterar: Partial<AdministracaoEmpresas> = {}, convites: ConviteRecebido[] = []): AdministracaoEmpresas => ({
  criar: async () => 'empresa-nova',
  obter: async () => ({
    razaoSocial: 'Empresa Fictícia Ltda', nomeFantasia: '', cnpj: '12ABC34501DE35', telefone: '', email: '', cep: '', endereco: '',
    cidade: 'Cidade', uf: 'SP', regimeTributario: '',
  }),
  atualizar: async () => {},
  enderecoDoLogotipo: async () => 'https://exemplo.test/logotipo',
  enviarLogotipo: async () => {},
  removerLogotipo: async () => {},
  convitesRecebidos: async () => convites,
  aceitarConvite: async () => 'empresa-convite',
  convitesPendentes: async () => [],
  convidar: async () => {},
  cancelarConvite: async () => {},
  membros: async () => [],
  alterarMembro: async () => {},
  ...alterar,
})

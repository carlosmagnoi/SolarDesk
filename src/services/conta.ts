import { normalizarEmail } from '@/domain/calculations/acesso'
import type { Autenticacao } from '@/repositories/contratos'

export type { LinkDeEmail } from '@/repositories/contratos'

/** Igual ao mínimo recomendado para o projeto em BANCO_DE_DADOS.md. O Supabase confere de novo. */
export const TAMANHO_MINIMO_DA_SENHA = 8

/** Conta da pessoa. A senha passa direto para o Supabase: nada é guardado nem registrado aqui. */
export function criarServicoConta(autenticacao: Autenticacao) {
  return {
    ...autenticacao,
    entrar: (email: string, senha: string) => autenticacao.entrar(normalizarEmail(email), senha),
    cadastrar: (dados: { nome: string; email: string; senha: string }) =>
      autenticacao.cadastrar({ ...dados, nome: dados.nome.trim(), email: normalizarEmail(dados.email) }),
    reenviarConfirmacao: (email: string) => autenticacao.reenviarConfirmacao(normalizarEmail(email)),
    pedirNovaSenha: (email: string) => autenticacao.pedirNovaSenha(normalizarEmail(email)),
  }
}

export type ServicoConta = ReturnType<typeof criarServicoConta>

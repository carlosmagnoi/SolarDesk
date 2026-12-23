import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet } from 'react-router'
import { useAplicacao } from '@/hooks/aplicacao'
import { type Sessao, SessaoContext } from '@/hooks/sessao'
import { motivoDaFalha } from '@/services/falhas'

/** Acompanha a sessão nas rotas reais. A demonstração fica fora e não depende dela. */
export function ProvedorSessao() {
  const { conta } = useAplicacao()
  const [sessao, setSessao] = useState<Sessao>({ status: 'carregando' })
  const [tentativa, setTentativa] = useState(0)
  const saindo = useRef(false)

  useEffect(
    () =>
      conta.observar(
        (usuario) =>
          setSessao((atual) => {
            if (!usuario) return { status: 'visitante', encerrada: atual.status === 'autenticada' && !saindo.current }
            // A renovação do token repete o aviso: manter o objeto evita recarregar as telas.
            const igual = atual.status === 'autenticada' && atual.usuario.id === usuario.id &&
              atual.usuario.email === usuario.email && atual.usuario.nome === usuario.nome
            return igual ? atual : { status: 'autenticada', usuario }
          }),
        (erro) =>
          setSessao({
            status: 'indisponivel', motivo: motivoDaFalha(erro),
            tentarNovamente: () => {
              setSessao({ status: 'carregando' })
              setTentativa((valor) => valor + 1)
            },
          }),
      ),
    [conta, tentativa],
  )

  const sair = useCallback(async () => {
    saindo.current = true
    try {
      await conta.sair()
    } finally {
      saindo.current = false
    }
  }, [conta])

  const valor = useMemo(() => ({ sessao, sair }), [sessao, sair])
  return <SessaoContext value={valor}><Outlet /></SessaoContext>
}

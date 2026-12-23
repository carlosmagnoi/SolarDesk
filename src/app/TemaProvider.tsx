import { type ReactNode, useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { gravarPreferencia, lerPreferencia } from '@/hooks/armazenamento'
import { CHAVE_TEMA, type PreferenciaTema, TemaContext } from '@/hooks/tema'
import { useMidia } from '@/hooks/useMidia'

function preferenciaInicial(): PreferenciaTema {
  const salva = lerPreferencia(CHAVE_TEMA)
  return salva === 'claro' || salva === 'escuro' ? salva : 'sistema'
}

export function TemaProvider({ children }: { children: ReactNode }) {
  const [preferencia, setPreferencia] = useState(preferenciaInicial)
  const sistemaEscuro = useMidia('(prefers-color-scheme: dark)')
  const escuro = preferencia === 'sistema' ? sistemaEscuro : preferencia === 'escuro'

  useLayoutEffect(() => {
    document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro'
  }, [escuro])

  const definir = useCallback((nova: PreferenciaTema) => {
    setPreferencia(nova)
    gravarPreferencia(CHAVE_TEMA, nova)
  }, [])
  const valor = useMemo(() => ({ preferencia, escuro, definir }), [preferencia, escuro, definir])
  return <TemaContext value={valor}>{children}</TemaContext>
}

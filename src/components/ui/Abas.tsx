import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { useEndereco } from '@/hooks/ambiente'
import { classes } from '@/lib/classes'
import { LinkInterno } from './LinkInterno'

export interface Aba {
  rotulo: string
  /** Cada aba tem endereço próprio: pode ser compartilhada e sobrevive a recarregar. */
  para: string
  ativa: boolean
}

/** Navegação entre as partes de um mesmo assunto. São links, e não botões. */
export function Abas({ rotulo, abas }: { rotulo: string; abas: Aba[] }) {
  const { pathname } = useLocation()
  const endereco = useEndereco()
  // Dentro da mesma página, trocar de aba não enche o histórico nem volta ao topo.
  const naPagina = (para: string) => endereco(para).split('?')[0] === pathname
  const lista = useRef<HTMLUListElement>(null)
  const ativa = abas.find((aba) => aba.ativa)?.para
  // Em telas estreitas a lista desliza; a aba atual fica sempre à vista, sem mover a página.
  useEffect(() => {
    const atual = lista.current?.querySelector<HTMLElement>('[aria-current]')
    if (lista.current && atual) lista.current.scrollLeft = atual.offsetLeft - (lista.current.clientWidth - atual.offsetWidth) / 2
  }, [ativa])
  if (abas.length < 2) return null
  return (
    <nav aria-label={rotulo} className="-mx-4 border-b border-borda md:mx-0">
      <ul ref={lista} className="sem-barra-de-rolagem relative flex gap-1 overflow-x-auto px-2 md:flex-wrap md:px-0">
        {abas.map(({ rotulo: texto, para, ativa: atual }) => (
          <li key={para} className="shrink-0">
            <LinkInterno
              to={para} replace={naPagina(para)} preventScrollReset={naPagina(para)} aria-current={atual ? 'page' : undefined}
              className={classes(
                'inline-flex min-h-11 items-center border-b-2 px-3 whitespace-nowrap transition-colors duration-200 focus-visible:-outline-offset-2',
                atual ? 'border-acao font-semibold text-acao' : 'border-transparent font-medium text-texto-suave hover:text-texto',
              )}
            >
              {texto}
            </LinkInterno>
          </li>
        ))}
      </ul>
    </nav>
  )
}

import { Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { GrupoOpcoes } from '@/components/ui/GrupoOpcoes'
import { PainelFiltros } from '@/components/ui/PainelFiltros'
import { atendeAoFiltro, type FiltroDeObras, SITUACOES_DO_FILTRO } from '@/domain/calculations/obras'
import type { EtapaObra, Obra } from '@/domain/types'
import { usePermissao } from '@/hooks/permissao'
import type { QuadroDeObras as Dados } from '@/services/obras'
import { LinkNovo } from '../cadastros/ListaDeCadastro'
import { SITUACAO_DO_FILTRO } from '../rotulos'
import { QuadroDeObras } from './QuadroDeObras'
import { CartoesDeObras, ListaDeObras } from './VisoesDaLista'

const VISOES = [{ valor: 'lista', rotulo: 'Lista' }, { valor: 'cards', rotulo: 'Cards' }, { valor: 'kanban', rotulo: 'Kanban' }] as const
type Visao = (typeof VISOES)[number]['valor']
const DATA = /^\d{4}-\d{2}-\d{2}$/
const CAMPO = 'block min-h-11 w-full rounded-lg border border-borda bg-superficie px-3 text-base text-texto transition-colors placeholder:text-texto-suave hover:border-texto-suave sm:text-sm md:min-h-10'

function CampoData({ id, rotulo, valor, aoMudar }: { id: string; rotulo: string; valor: string; aoMudar: (valor: string) => void }) {
  return (
    <div className="min-w-0 sm:w-40">
      <label htmlFor={id} className="mb-1 block text-xs text-texto-suave">{rotulo}</label>
      <input id={id} type="date" value={valor} onChange={(evento) => aoMudar(evento.target.value)} className={CAMPO} />
    </div>
  )
}

/** Filtros e as três visões das mesmas obras. */
export function PainelDeObras({ dados: { obras, referencia }, mover }: { dados: Dados; mover?: (obra: Obra, etapa: EtapaObra) => Promise<void> }) {
  const pode = usePermissao()
  const [parametros, setParametros] = useSearchParams()
  // Pode ser o nome de uma pessoa: não vai para o endereço (LGPD).
  const [termo, setTermo] = useState('')
  const termoAplicado = useDeferredValue(termo)
  const visao: Visao = VISOES.find(({ valor }) => valor === parametros.get('visao'))?.valor ?? 'lista'
  const data = (nome: string) => { const valor = parametros.get(nome) ?? ''; return DATA.test(valor) ? valor : '' }
  const filtro: FiltroDeObras = {
    termo: termoAplicado, clienteId: parametros.get('cliente') ?? '', de: data('de'), ate: data('ate'),
    situacao: SITUACOES_DO_FILTRO.find((valor) => valor === parametros.get('situacao')) ?? '',
  }
  const mudar = (mudancas: Record<string, string>) => setParametros((atuais) => {
    const novos = new URLSearchParams(atuais)
    for (const [nome, valor] of Object.entries(mudancas)) {
      if (valor) novos.set(nome, valor)
      else novos.delete(nome)
    }
    return novos
  }, { preventScrollReset: true, replace: true })
  const limpar = () => {
    setTermo('')
    mudar({ cliente: '', de: '', ate: '', situacao: '' })
  }

  if (obras.length === 0) {
    return (
      <Cartao>
        <EstadoVazio titulo="Nenhuma obra ainda">
          <p>Cada obra reúne contrato, equipe, prazos e custos. Para abrir a primeira, tenha o cliente cadastrado.</p>
          {pode('criar', 'obras') && <div className="mt-4"><LinkNovo rota="/obras">Nova obra</LinkNovo></div>}
        </EstadoVazio>
      </Cartao>
    )
  }

  const clientes = [...new Map(obras.flatMap(({ cliente }) => (cliente ? [[cliente.id, cliente.nome] as const] : [])))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  const achadas = obras.filter(({ obra, cliente }) => atendeAoFiltro(obra, cliente?.nome ?? '', filtro, referencia))
    // As mais novas primeiro; o código desempata.
    .sort((a, b) => b.obra.dataInicio.localeCompare(a.obra.dataInicio) || b.obra.codigo.localeCompare(a.obra.codigo))
  // Uma obra cancelada não ocupa lugar no quadro, a não ser que seja procurada.
  const noQuadro = filtro.situacao === 'cancelada' || filtro.situacao === 'arquivada' ? achadas : achadas.filter(({ obra }) => obra.situacao !== 'cancelada')
  const foraDoQuadro = achadas.length - noQuadro.length
  const emUso = [filtro.clienteId, filtro.de, filtro.ate, filtro.situacao].filter(Boolean).length
  const periodoInvertido = filtro.de !== '' && filtro.ate !== '' && filtro.de > filtro.ate
  const total = `${achadas.length} ${achadas.length === 1 ? 'obra' : 'obras'}`

  return (
    <div className="space-y-4">
      <div role="search" aria-label="Pesquisar obras" className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="pesquisa" className="mb-1 block text-xs text-texto-suave">Pesquisar</label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-texto-suave" />
            <input id="pesquisa" type="search" autoComplete="off" maxLength={100} placeholder="Nome, código, cliente ou município" value={termo} onChange={(evento) => setTermo(evento.target.value)} className={`${CAMPO} pl-9`} />
          </div>
        </div>
        <PainelFiltros rotulo="Filtros de obras" ativos={emUso}>
          {clientes.length > 0 && (
            <CampoSelecao rotulo="Cliente" className="w-full sm:w-48" value={filtro.clienteId} onChange={(evento) => mudar({ cliente: evento.target.value })}>
              <option value="">Todos</option>
              {clientes.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </CampoSelecao>
          )}
          <CampoSelecao rotulo="Situação" className="w-full sm:w-36" value={filtro.situacao} onChange={(evento) => mudar({ situacao: evento.target.value })}>
            <option value="">Todas</option>
            {Object.entries(SITUACAO_DO_FILTRO).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </CampoSelecao>
          <CampoData id="periodo-de" rotulo="Em execução de" valor={filtro.de} aoMudar={(de) => mudar({ de })} />
          <CampoData id="periodo-ate" rotulo="até" valor={filtro.ate} aoMudar={(ate) => mudar({ ate })} />
          {(emUso > 0 || termo) && <Botao variante="discreto" onClick={limpar}>Limpar filtros</Botao>}
        </PainelFiltros>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GrupoOpcoes legenda="Forma de ver as obras" opcoes={[...VISOES]} valor={visao} aoMudar={(valor) => mudar({ visao: valor === 'lista' ? '' : valor })} />
        <p aria-live="polite" className="text-texto-suave tabular-nums">{total}</p>
      </div>
      {periodoInvertido && <Aviso tom="alerta" titulo="O período termina antes de começar">Confira as duas datas.</Aviso>}
      {achadas.length === 0 ? (
        <Cartao><EstadoVazio titulo="Nada encontrado com estes filtros">Obras arquivadas só aparecem ao escolher essa situação.</EstadoVazio></Cartao>
      ) : visao === 'lista' ? <Cartao className="max-md:overflow-hidden max-md:py-0 max-md:[&>ul]:border-y-0"><ListaDeObras obras={achadas} referencia={referencia} /></Cartao>
        : visao === 'cards' ? <CartoesDeObras obras={achadas} referencia={referencia} /> : (
          <>
            {foraDoQuadro > 0 && <p className="text-texto-suave">{foraDoQuadro === 1 ? '1 obra cancelada não aparece' : `${foraDoQuadro} obras canceladas não aparecem`} no quadro. Para ver, filtre por situação.</p>}
            <QuadroDeObras obras={noQuadro} referencia={referencia} mover={mover} />
          </>
        )}
    </div>
  )
}

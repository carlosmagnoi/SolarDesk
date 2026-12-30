import { ArrowLeft, Pencil } from 'lucide-react'
import { type ComponentType, useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Abas } from '@/components/ui/Abas'
import { Aviso } from '@/components/ui/Aviso'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import type { RecursoCadastro } from '@/domain/calculations/cadastros'
import { useAmbiente } from '@/hooks/ambiente'
import { usePermissao } from '@/hooks/permissao'
import { useServicos } from '@/hooks/servicos'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { useSecao } from '@/hooks/useSecao'
import { formatarPotencia } from '@/lib/formatar'
import { modulosDoPerfil } from '@/modules/catalogo'
import { Andamento } from '@/modules/obras/Andamento'
import { SelosDaObra } from '@/modules/obras/partes'
import {
  Cronograma, Custos, DadosTecnicos, Documentos, Equipe, Financeiro, Historico, MaoDeObra, Materiais, PosObra, VisaoGeral,
} from '@/modules/obras/SecoesDaObra'
import type { DetalheDaObra } from '@/services/obras'

interface Secao {
  id: string
  rotulo: string
  Conteudo: ComponentType<{ detalhe: DetalheDaObra }>
  /** Só aparece para o perfil que pode ler este recurso. */
  recurso?: RecursoCadastro
}
const SECOES: [Secao, ...Secao[]] = [
  { id: 'visao-geral', rotulo: 'Visão geral', Conteudo: VisaoGeral },
  { id: 'dados-tecnicos', rotulo: 'Dados técnicos', Conteudo: DadosTecnicos },
  { id: 'equipe', rotulo: 'Equipe', Conteudo: Equipe, recurso: 'obras_equipe' },
  { id: 'cronograma', rotulo: 'Cronograma', Conteudo: Cronograma },
  { id: 'materiais', rotulo: 'Materiais', Conteudo: Materiais },
  { id: 'mao-de-obra', rotulo: 'Mão de obra', Conteudo: MaoDeObra },
  { id: 'documentos', rotulo: 'Documentos', Conteudo: Documentos },
  { id: 'custos', rotulo: 'Custos', Conteudo: Custos, recurso: 'obras_valores' },
  { id: 'financeiro', rotulo: 'Financeiro', Conteudo: Financeiro, recurso: 'obras_valores' },
  { id: 'historico', rotulo: 'Histórico', Conteudo: Historico },
  { id: 'pos-obra', rotulo: 'Pós-obra', Conteudo: PosObra },
]
const ACAO = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-borda bg-superficie px-3 font-medium hover:bg-superficie-2 md:min-h-10'

export default function ObraDetalhe() {
  const { obraId = '' } = useParams()
  const servicos = useServicos()
  const ambiente = useAmbiente()
  const pode = usePermissao()
  const navegar = useNavigate()
  const { search, state } = useLocation()
  const recebida = (state as { mensagem?: string } | null)?.mensagem
  const [mensagem, setMensagem] = useState(recebida ?? null)
  // Consome o aviso do formulário: ao recarregar a página ele não deve reaparecer.
  useEffect(() => {
    if (recebida) void navegar({ search }, { replace: true, state: null, preventScrollReset: true })
  }, [recebida, search, navegar])

  const demo = ambiente.tipo === 'demo'
  const secoes = SECOES.filter(({ recurso }) => demo || !recurso || pode('ler', recurso))
  const secao = useSecao('aba', secoes.map(({ id }) => id) as [string, ...string[]])
  // O aviso é da ação feita nesta área: ao abrir outra, já foi lido.
  const [areaDoAviso, setAreaDoAviso] = useState(secao)
  if (areaDoAviso !== secao) {
    setAreaDoAviso(secao)
    setMensagem(null)
  }
  const { Conteudo } = secoes.find(({ id }) => id === secao) ?? SECOES[0]
  const editavel = pode('atualizar', 'obras')
  const temDashboard = demo || modulosDoPerfil(ambiente.vinculo.perfil).some(({ id }) => id === 'dashboard')
  const [estado, recarregar] = useRecarregavel(useCallback(() => servicos.obras.obter(obraId), [servicos, obraId]))
  return (
    <div className="space-y-3 md:space-y-6">
      <LinkInterno to="/obras" className="inline-flex min-h-11 md:min-h-10 items-center gap-2 text-texto-suave hover:text-texto">
        <ArrowLeft aria-hidden className="size-4" /> Todas as obras
      </LinkInterno>
      <Consulta estado={estado}>
        {(detalhe) => {
          if (!detalhe) {
            return (
              <>
                <CabecalhoPagina titulo="Obra não encontrada" descricao="Confira o endereço ou escolha uma obra na lista." />
                <Cartao><EstadoVazio titulo="Não há obra com este identificador" /></Cartao>
              </>
            )
          }
          const { obra, cliente, acimaDoOrcamento, referencia } = detalhe
          return (
            <>
              <CabecalhoPagina
                titulo={obra.nome}
                descricao={`${obra.codigo} · ${cliente ? `${cliente.nome} · ` : ''}${obra.cidade}, ${obra.uf} · ${formatarPotencia(obra.potenciaWp)}`}
                acoes={
                  <div className="flex flex-wrap items-center gap-2">
                    <SelosDaObra obra={obra} referencia={referencia} acimaDoOrcamento={acimaDoOrcamento} />
                    {temDashboard && <LinkInterno to={`/?obra=${obra.id}`} className="inline-flex min-h-11 items-center px-1 font-medium text-acao underline-offset-4 hover:underline md:min-h-0">Ver no dashboard</LinkInterno>}
                    {editavel && <LinkInterno to={`/obras/${obra.id}/editar`} className={ACAO}><Pencil aria-hidden className="size-4" />Editar</LinkInterno>}
                  </div>
                }
              />
              {mensagem && <Aviso key={mensagem} tom="positivo" titulo={mensagem} anunciar />}
              <Abas
                rotulo="Áreas da obra"
                abas={secoes.map(({ id, rotulo }, indice) => ({ rotulo, para: `/obras/${obra.id}${indice === 0 ? '' : `?aba=${id}`}`, ativa: id === secao }))}
              />
              {secao === 'visao-geral' && <Andamento detalhe={detalhe} editavel={editavel} aoMudar={(texto) => { setMensagem(texto); recarregar() }} />}
              <Conteudo detalhe={detalhe} />
            </>
          )
        }}
      </Consulta>
    </div>
  )
}

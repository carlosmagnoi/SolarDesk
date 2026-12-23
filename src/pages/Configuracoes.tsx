import { Cartao } from '@/components/ui/Cartao'
import { GrupoOpcoes } from '@/components/ui/GrupoOpcoes'
import { Selo } from '@/components/ui/Selo'
import { type PreferenciaTema, useTema } from '@/hooks/tema'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { DiagnosticoConexao } from '@/modules/configuracoes/DiagnosticoConexao'
import { ProximasEtapas } from '@/modules/ProximasEtapas'

const TEMAS: { valor: PreferenciaTema; rotulo: string }[] = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'sistema', rotulo: 'Do sistema' },
]

const INFORMACOES = [
  ['Origem dos dados', 'Conjunto demonstrativo fictício, gerado no navegador'],
  ['Banco de dados', 'Estrutura preparada; nenhum módulo lê ou grava no Supabase'],
  ['Autenticação', 'Não implementada'],
  ['Regras tributárias', 'Não implementadas; percentuais fictícios'],
]

export default function Configuracoes() {
  const modulo = moduloPorId('configuracoes')
  const { preferencia, definir } = useTema()
  return (
    <div className="space-y-6">
      <CabecalhoModulo modulo={modulo} acoes={<Selo tom="info">Em desenvolvimento: só o tema pode ser alterado</Selo>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Tema" descricao="A escolha fica salva neste navegador.">
          <div className="flex"><GrupoOpcoes legenda="Tema da interface" opcoes={TEMAS} valor={preferencia} aoMudar={definir} /></div>
        </Cartao>
        <Cartao titulo="Sobre esta demonstração">
          <dl className="space-y-2">
            {INFORMACOES.map(([rotulo, valor]) => (
              <div key={rotulo} className="flex flex-wrap justify-between gap-x-6">
                <dt className="text-texto-suave">{rotulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        </Cartao>
      </div>
      <DiagnosticoConexao />
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

import { useCallback } from 'react'
import { Abas } from '@/components/ui/Abas'
import { Consulta } from '@/components/ui/Consulta'
import { aguardaConferencia } from '@/domain/calculations/notas'
import { useAmbiente } from '@/hooks/ambiente'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { useSecao } from '@/hooks/useSecao'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { AreaImportacao } from '@/modules/fiscal/AreaImportacao'
import { HistoricoDocumentos } from '@/modules/fiscal/HistoricoDocumentos'
import { NotasDaEmpresa } from '@/modules/fiscal/NotasDaEmpresa'
import { ProximasEtapas } from '@/modules/ProximasEtapas'

export default function NotasFiscais() {
  return useAmbiente().tipo === 'demo' ? <Demonstracao /> : <NotasDaEmpresa />
}

function Demonstracao() {
  const modulo = moduloPorId('notas-fiscais')
  const servicos = useServicos()
  const secao = useSecao('secao', ['historico', 'pendencias', 'importar'])
  const estado = useConsulta(useCallback(() => servicos.fiscal.listarDocumentos(), [servicos]))
  const pendentes = estado.status === 'sucesso' ? estado.dados.filter(({ nota }) => aguardaConferencia(nota)) : []
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <Abas
        rotulo="Notas fiscais"
        abas={[
          { rotulo: 'Histórico', para: '/notas-fiscais', ativa: secao === 'historico' },
          { rotulo: pendentes.length > 0 ? `Pendências (${pendentes.length})` : 'Pendências', para: '/notas-fiscais?secao=pendencias', ativa: secao === 'pendencias' },
          { rotulo: 'Importar', para: '/notas-fiscais?secao=importar', ativa: secao === 'importar' },
        ]}
      />
      {secao === 'importar' ? <AreaImportacao /> : (
        <Consulta estado={estado}>
          {(documentos) => secao === 'historico' ? <HistoricoDocumentos key="historico" documentos={documentos} /> : (
            <HistoricoDocumentos key="pendencias" titulo="Aguardando conferência" documentos={pendentes} vazio="Nenhuma nota pendente aqui" />
          )}
        </Consulta>
      )}
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

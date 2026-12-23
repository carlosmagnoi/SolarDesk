import { useCallback } from 'react'
import { Consulta } from '@/components/ui/Consulta'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { AreaImportacao } from '@/modules/fiscal/AreaImportacao'
import { HistoricoDocumentos } from '@/modules/fiscal/HistoricoDocumentos'
import { ProximasEtapas } from '@/modules/ProximasEtapas'

export default function NotasFiscais() {
  const modulo = moduloPorId('notas-fiscais')
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.fiscal.listarDocumentos(), [servicos]))
  return (
    <div className="space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <AreaImportacao />
      <Consulta estado={estado}>{(documentos) => <HistoricoDocumentos documentos={documentos} />}</Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

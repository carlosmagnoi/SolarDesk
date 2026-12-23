import { useCallback } from 'react'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Consulta } from '@/components/ui/Consulta'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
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
      <CabecalhoPagina titulo={modulo.titulo} descricao={modulo.descricao} />
      <AreaImportacao />
      <Consulta estado={estado}>{(documentos) => <HistoricoDocumentos documentos={documentos} />}</Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

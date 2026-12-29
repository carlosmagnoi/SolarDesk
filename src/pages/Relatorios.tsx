import { useCallback } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Consulta } from '@/components/ui/Consulta'
import { useAmbiente } from '@/hooks/ambiente'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { ProximasEtapas } from '@/modules/ProximasEtapas'
import { CaixaMensal, ResultadoMensal } from '@/modules/relatorios/TabelasMensais'

export default function Relatorios() {
  const modulo = moduloPorId('relatorios')
  const servicos = useServicos()
  const demo = useAmbiente().tipo === 'demo'
  const estado = useConsulta(useCallback(() => servicos.painel.obter(), [servicos]))
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <Consulta estado={estado}>
        {(painel) => (
          <>
            <ResultadoMensal painel={painel} />
            <CaixaMensal painel={painel} />
            <Aviso titulo="Como ler estes números">
              Recebido e pago usam a data da baixa. Destacado usa a emissão da nota, devido usa a competência e pago usa a data
              do pagamento da guia. {demo ? 'Os valores são fictícios e não têm' : 'Os valores são gerenciais e não têm'} validade contábil ou fiscal.
            </Aviso>
          </>
        )}
      </Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

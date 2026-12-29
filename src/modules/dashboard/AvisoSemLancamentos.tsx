import { Aviso } from '@/components/ui/Aviso'
import { useAmbiente } from '@/hooks/ambiente'

/** Em uma empresa real, obra cadastrada sem nota nem custo daria resultado zero com cara de apurado (RN-29). */
export function AvisoSemLancamentos() {
  if (useAmbiente().tipo === 'demo') return null
  return (
    <Aviso titulo="Ainda não há resultado para apurar">
      Notas fiscais, custos e despesas ainda não são lançados no SolarDesk. Os valores abaixo estão zerados por falta de registros, e não porque as obras não deram lucro ou prejuízo.
    </Aviso>
  )
}

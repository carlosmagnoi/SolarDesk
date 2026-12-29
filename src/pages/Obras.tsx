import { useCallback, useContext } from 'react'
import { Consulta } from '@/components/ui/Consulta'
import type { EtapaObra, Obra } from '@/domain/types'
import { CadastrosContext } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useServicos } from '@/hooks/servicos'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { hoje } from '@/lib/hoje'
import { LinkNovo } from '@/modules/cadastros/ListaDeCadastro'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { AbasDeObras } from '@/modules/obras/AbasDeObras'
import { PainelDeObras } from '@/modules/obras/PainelDeObras'
import { ProximasEtapas } from '@/modules/ProximasEtapas'

export default function Obras() {
  const modulo = moduloPorId('obras')
  const servicos = useServicos()
  // Nulo na demonstração, que não grava.
  const cadastros = useContext(CadastrosContext)
  const pode = usePermissao()
  const [estado, recarregar] = useRecarregavel(useCallback(() => servicos.obras.quadro(), [servicos]))
  const mover = async ({ id }: Obra, etapa: EtapaObra) => {
    await cadastros?.obras.mudarAndamento(id, { etapa, situacao: 'ativa', motivo: '', dataConclusao: etapa === 'concluida' ? hoje() : null })
    recarregar()
  }
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} acoes={cadastros ? (pode('criar', 'obras') ? <LinkNovo rota="/obras">Nova obra</LinkNovo> : <span />) : undefined} />
      <AbasDeObras atual="obras" />
      <Consulta estado={estado}>
        {(dados) => <PainelDeObras dados={dados} {...(cadastros && pode('atualizar', 'obras') && { mover })} />}
      </Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

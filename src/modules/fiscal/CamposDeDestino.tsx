import { useCallback } from 'react'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import type { DecisaoDigitada } from '@/domain/calculations/notas'
import type { DestinacaoDaCompra } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { useConsulta } from '@/hooks/useConsulta'
import { Opcoes } from '../cadastros/campos'
import { DESTINACAO_DA_COMPRA } from '../rotulos'

type DestinoDigitado = Pick<DecisaoDigitada, 'destinacao' | 'obraId'>

/** Para que a compra foi feita. Os textos deixam claro que nada é movimentado (RN-30). */
export function CamposDeDestino({ valor: { destinacao, obraId }, aoMudar, erros }: {
  valor: DestinoDigitado
  aoMudar: (mudanca: Partial<DestinoDigitado>) => void
  erros: Partial<Record<keyof DestinoDigitado, string | undefined>>
}) {
  const { notas } = useCadastros()
  const obras = useConsulta(useCallback(() => notas.opcoesDeObra(), [notas]))
  const lista = obras.status === 'sucesso' ? obras.dados.filter((obra) => !obra.arquivada || obra.id === obraId) : []
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CampoSelecao
        rotulo="Destinação da compra" formulario name="destinacao" value={destinacao} erro={erros.destinacao}
        dica="Só registra a intenção. Nada entra no estoque nem vira custo."
        onChange={(evento) => aoMudar({ destinacao: evento.target.value as DestinacaoDaCompra | '' })}
      >
        <option value="">Escolha</option>
        <Opcoes de={DESTINACAO_DA_COMPRA} />
      </CampoSelecao>
      <CampoSelecao
        rotulo={destinacao === 'obra' ? 'Obra' : 'Obra (opcional)'} formulario name="obraId" value={obraId} disabled={obras.status === 'carregando'}
        erro={erros.obraId ?? (obras.status === 'erro' ? 'As obras não foram carregadas. Recarregue a página para escolher uma.' : undefined)}
        dica="Vincula o documento à obra. O custo será lançado em outra etapa."
        onChange={(evento) => aoMudar({ obraId: evento.target.value })}
      >
        <option value="">{destinacao === 'obra' ? 'Escolha' : 'Sem obra'}</option>
        {lista.map(({ id, codigo, nome }) => <option key={id} value={id}>{codigo} · {nome}</option>)}
      </CampoSelecao>
    </div>
  )
}

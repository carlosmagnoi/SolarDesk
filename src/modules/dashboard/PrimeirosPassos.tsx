import { ChevronRight, Circle, CircleCheck, Clock } from 'lucide-react'
import { useCallback } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { ehDirecao } from '@/domain/calculations/acesso'
import type { VinculoEmpresa } from '@/domain/types'
import { useAplicacao } from '@/hooks/aplicacao'
import { useConsulta } from '@/hooks/useConsulta'

interface Passo {
  titulo: string
  texto: string
  situacao: 'feito' | 'a_fazer' | 'em_breve'
}

const ICONES = { feito: CircleCheck, a_fazer: Circle, em_breve: Clock }

/** Orienta a empresa nova. O que ainda não existe aparece como tal, sem link. */
export function PrimeirosPassos({ vinculo: { empresaId, perfil } }: { vinculo: VinculoEmpresa }) {
  const { empresas } = useAplicacao()
  const direcao = ehDirecao(perfil)
  const estado = useConsulta(useCallback(() => empresas.primeirosPassos(empresaId, direcao), [empresas, empresaId, direcao]))
  // É uma ajuda: se não carregar, o dashboard segue sem ela.
  if (estado.status !== 'sucesso' || estado.dados.temObras) return null
  const { dadosCompletos, equipeConvidada } = estado.dados
  const situacao = (feito: boolean) => (feito ? 'feito' : 'a_fazer')
  const passos: Passo[] = [
    { titulo: 'Cadastrar a empresa', texto: 'Pronto.', situacao: 'feito' },
    ...(direcao ? [
      { titulo: 'Completar os dados da empresa', texto: 'Contato, endereço e regime tributário.', situacao: situacao(dadosCompletos) },
      { titulo: 'Convidar a equipe', texto: 'Cada pessoa com o perfil adequado ao que faz.', situacao: situacao(equipeConvidada) },
    ] as Passo[] : []),
    { titulo: 'Cadastrar clientes, fornecedores e materiais', texto: 'Disponível em uma próxima etapa do SolarDesk.', situacao: 'em_breve' },
    { titulo: 'Abrir a primeira obra e o orçamento', texto: 'Disponível em uma próxima etapa do SolarDesk.', situacao: 'em_breve' },
  ]
  return (
    <Cartao titulo="Primeiros passos" descricao="Os indicadores abaixo começam zerados e passam a refletir os registros da empresa.">
      <ol className="divide-y divide-borda">
        {passos.map(({ titulo, texto, situacao: atual }) => {
          const Icone = ICONES[atual]
          return (
            <li key={titulo} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <Icone aria-hidden className={atual === 'feito' ? 'mt-0.5 size-4 shrink-0 text-positivo' : 'mt-0.5 size-4 shrink-0 text-texto-suave'} />
              <div className="min-w-0 flex-1">
                <p className={atual === 'em_breve' ? 'text-texto-suave' : 'font-medium'}>
                  {titulo}<span className="sr-only">{atual === 'feito' ? ', concluído' : atual === 'a_fazer' ? ', a fazer' : ', ainda indisponível'}</span>
                </p>
                {atual !== 'feito' && <p className="text-texto-suave">{texto}</p>}
              </div>
              {atual === 'a_fazer' && (
                <LinkInterno to="/configuracoes" aria-label={`${titulo}: abrir configurações`} className="inline-flex items-center gap-1 font-medium text-acao underline-offset-4 hover:underline">
                  Abrir<ChevronRight aria-hidden className="size-4" />
                </LinkInterno>
              )}
            </li>
          )
        })}
      </ol>
    </Cartao>
  )
}

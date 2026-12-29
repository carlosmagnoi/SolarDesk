import { ChevronRight, Circle, CircleCheck, Clock } from 'lucide-react'
import { useCallback } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { ehDirecao } from '@/domain/calculations/acesso'
import type { VinculoEmpresa } from '@/domain/types'
import { useAplicacao } from '@/hooks/aplicacao'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'

interface Passo {
  titulo: string
  texto: string
  situacao: 'feito' | 'a_fazer' | 'em_breve'
  /** Onde fazer. Sem rota quando o perfil não pode. */
  rota?: string | undefined
}

const ICONES = { feito: CircleCheck, a_fazer: Circle, em_breve: Clock }

const CADASTROS = [
  { chave: 'clientes', recurso: 'clientes', titulo: 'Cadastrar o primeiro cliente', texto: 'Pessoa física ou jurídica.', rota: '/clientes' },
  { chave: 'fornecedores', recurso: 'fornecedores', titulo: 'Cadastrar o primeiro fornecedor', texto: 'Com o CNPJ, as notas fiscais o reconhecerão.', rota: '/compras' },
  { chave: 'materiais', recurso: 'materiais', titulo: 'Montar o catálogo de materiais', texto: 'Módulos, inversores, estruturas e cabos.', rota: '/estoque' },
  { chave: 'funcionarios', recurso: 'funcionarios', titulo: 'Cadastrar a mão de obra', texto: 'Próprios, autônomos e terceirizados.', rota: '/mao-de-obra' },
] as const

/** Orienta a empresa nova. O que ainda não existe aparece como tal, sem link. */
export function PrimeirosPassos({ vinculo: { empresaId, perfil } }: { vinculo: VinculoEmpresa }) {
  const { empresas } = useAplicacao()
  const direcao = ehDirecao(perfil)
  const cadastros = useCadastros()
  const pode = usePermissao()
  // Relido a cada abertura do dashboard: o que foi cadastrado aparece como feito.
  const estado = useConsulta(useCallback(async () => {
    const [passos, iniciados] = await Promise.all([empresas.primeirosPassos(empresaId, direcao), cadastros.iniciados()])
    return { ...passos, iniciados }
  }, [empresas, cadastros, empresaId, direcao]))
  // É uma ajuda: se não carregar, o dashboard segue sem ela.
  if (estado.status !== 'sucesso' || estado.dados.temObras) return null
  const { dadosCompletos, equipeConvidada, iniciados } = estado.dados
  const situacao = (feito: boolean) => (feito ? 'feito' : 'a_fazer')
  const passos: Passo[] = [
    { titulo: 'Cadastrar a empresa', texto: 'Pronto.', situacao: 'feito' },
    ...(direcao ? [
      { titulo: 'Completar os dados da empresa', texto: 'Contato, endereço e regime tributário.', situacao: situacao(dadosCompletos), rota: '/configuracoes' },
      { titulo: 'Convidar a equipe', texto: 'Cada pessoa com o perfil adequado ao que faz.', situacao: situacao(equipeConvidada), rota: '/configuracoes?secao=usuarios' },
    ] as Passo[] : []),
    ...CADASTROS.map(({ chave, recurso, titulo, texto, rota }): Passo => ({
      titulo, texto, situacao: situacao(iniciados[chave]), rota: pode('criar', recurso) ? rota : undefined,
    })),
    { titulo: 'Abrir a primeira obra e o orçamento', texto: 'Disponível em uma próxima etapa do SolarDesk.', situacao: 'em_breve' },
  ]
  return (
    <Cartao titulo="Primeiros passos" descricao="Os indicadores começam zerados e passam a refletir os registros da empresa.">
      <ol className="divide-y divide-borda">
        {passos.map(({ titulo, texto, situacao: atual, rota }) => {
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
              {atual === 'a_fazer' && rota && (
                <LinkInterno to={rota} aria-label={`${titulo}: abrir`} className="inline-flex min-h-11 items-center gap-1 font-medium text-acao md:min-h-0 underline-offset-4 hover:underline">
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

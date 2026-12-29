import { Abas } from '@/components/ui/Abas'

const ABAS = [
  { id: 'pagar', rotulo: 'A pagar', para: '/financeiro' },
  { id: 'receber', rotulo: 'A receber', para: '/financeiro?secao=receber' },
  { id: 'resultado', rotulo: 'Receitas e despesas', para: '/financeiro?secao=resultado' },
  { id: 'caixa', rotulo: 'Fluxo de caixa', para: '/financeiro?secao=caixa' },
  { id: 'tributos', rotulo: 'Tributos', para: '/tributario' },
  { id: 'lucratividade', rotulo: 'Lucratividade', para: '/lucratividade' },
] as const

/** Liga tudo o que é dinheiro. Os três módulos têm os mesmos perfis de acesso. */
export const AbasFinanceiras = ({ atual }: { atual: (typeof ABAS)[number]['id'] }) => (
  <Abas rotulo="Área financeira" abas={ABAS.map(({ id, ...aba }) => ({ ...aba, ativa: id === atual }))} />
)

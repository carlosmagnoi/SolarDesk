import { Abas } from '@/components/ui/Abas'
import { useCelular } from '@/hooks/useCelular'
import { moduloPorId } from '../catalogo'
import { useModulosVisiveis } from '../useModulosVisiveis'

/** No celular, liga as páginas da área de obras. No computador, o menu lateral já faz isso. */
export function AbasDeObras({ atual }: { atual: 'obras' | 'pos-obra' }) {
  const visiveis = useModulosVisiveis()
  if (!useCelular()) return null
  const abas = (['obras', 'pos-obra'] as const).map(moduloPorId).filter((modulo) => visiveis.includes(modulo))
  return <Abas rotulo="Área de obras" abas={abas.map(({ id, titulo, tituloNoMenu, rota }) => ({ rotulo: tituloNoMenu ?? titulo, para: rota, ativa: id === atual }))} />
}

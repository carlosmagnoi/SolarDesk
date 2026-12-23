import { Link } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { moduloPorId } from '@/modules/catalogo'
import { ProximasEtapas } from '@/modules/ProximasEtapas'

export default function Relatorios() {
  const modulo = moduloPorId('relatorios')
  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo={modulo.titulo} descricao={modulo.descricao} />
      <Aviso titulo="Este módulo ainda não tem relatórios">
        As análises disponíveis hoje estão no <Link to="/" className="font-medium underline underline-offset-4">dashboard executivo</Link> e
        em cada <Link to="/obras" className="font-medium underline underline-offset-4">obra</Link>.
      </Aviso>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

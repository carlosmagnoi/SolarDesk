import { Link } from 'react-router'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'

export default function NaoEncontrada() {
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoPagina titulo="Página não encontrada" descricao="O endereço não corresponde a nenhuma página do SolarDesk." />
      <Link to="/" className="font-medium text-acao underline underline-offset-4">Ir para a página inicial</Link>
    </div>
  )
}

import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import type { DadosEmpresa } from '@/domain/types'
import { useAplicacao } from '@/hooks/aplicacao'
import { FormularioEmpresa } from '@/modules/empresas/FormularioEmpresa'

const VAZIA: DadosEmpresa = {
  razaoSocial: '', nomeFantasia: '', cnpj: '', telefone: '', email: '', cep: '', endereco: '', cidade: '', uf: '', regimeTributario: '',
}

export default function NovaEmpresa() {
  const { empresas } = useAplicacao()
  const navegar = useNavigate()
  const criar = async (dados: DadosEmpresa) => {
    const empresaId = await empresas.criar(dados)
    await navegar(`/empresa/${empresaId}`, { replace: true })
  }
  return (
    <div className="space-y-4 md:space-y-6">
      <Link to="/empresas" className="inline-flex min-h-11 md:min-h-10 items-center gap-2 text-texto-suave hover:text-texto">
        <ArrowLeft aria-hidden className="size-4" /> Suas empresas
      </Link>
      <CabecalhoPagina titulo="Cadastrar empresa" descricao="Você será o proprietário e poderá convidar a equipe em seguida. O logotipo é enviado depois, em Configurações." />
      <Cartao><FormularioEmpresa inicial={VAZIA} rotulo="Cadastrar empresa" rotuloEnviando="Cadastrando…" aoEnviar={criar} /></Cartao>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { Consulta } from '@/components/ui/Consulta'
import type { VinculoEmpresa } from '@/domain/types'
import { AmbienteContext } from '@/hooks/ambiente'
import { useAplicacao } from '@/hooks/aplicacao'
import { gravarPreferencia, lerPreferencia } from '@/hooks/armazenamento'
import { CadastrosContext } from '@/hooks/cadastros'
import { ServicosContext } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { LayoutPrincipal } from '@/layouts/LayoutPrincipal'

const CHAVE_EMPRESA = 'solardesk:empresa'
const DEMO = { tipo: 'demo', prefixo: '/demo' } as const

export function AmbienteDemo() {
  const { servicosDemo } = useAplicacao()
  return (
    <AmbienteContext value={DEMO}>
      <ServicosContext value={servicosDemo}><LayoutPrincipal /></ServicosContext>
    </AmbienteContext>
  )
}

function Empresa({ vinculo, vinculos, recarregar }: { vinculo: VinculoEmpresa; vinculos: VinculoEmpresa[]; recarregar: () => void }) {
  const { servicosDaEmpresa, cadastrosDaEmpresa } = useAplicacao()
  const { empresaId } = vinculo
  const servicos = useMemo(() => servicosDaEmpresa(empresaId), [servicosDaEmpresa, empresaId])
  const cadastros = useMemo(() => cadastrosDaEmpresa(empresaId), [cadastrosDaEmpresa, empresaId])
  const ambiente = useMemo(
    () => ({ tipo: 'empresa' as const, prefixo: `/empresa/${empresaId}`, vinculo, vinculos, recarregar }),
    [empresaId, vinculo, vinculos, recarregar],
  )
  useEffect(() => gravarPreferencia(CHAVE_EMPRESA, empresaId), [empresaId])
  return (
    <AmbienteContext value={ambiente}>
      <ServicosContext value={servicos}>
        <CadastrosContext value={cadastros}><LayoutPrincipal /></CadastrosContext>
      </ServicosContext>
    </AmbienteContext>
  )
}

/** Abre a empresa do endereço, se a pessoa tiver vínculo ativo com ela. */
export function AmbienteEmpresa() {
  const { empresaId = '' } = useParams()
  const { empresas } = useAplicacao()
  const [versao, setVersao] = useState(0)
  // Trocar a versão cria uma nova consulta e mantém a tela atual enquanto ela não termina.
  const consultar = useMemo(() => {
    void versao
    return () => empresas.listar()
  }, [empresas, versao])
  const recarregar = useCallback(() => setVersao((atual) => atual + 1), [])
  const estado = useConsulta(consultar)

  if (estado.status !== 'sucesso') return <main className="mx-auto max-w-3xl p-6"><Consulta estado={estado}>{() => null}</Consulta></main>
  const vinculo = estado.dados.find((item) => item.empresaId === empresaId)
  if (vinculo) return <Empresa key={empresaId} vinculo={vinculo} vinculos={estado.dados} recarregar={recarregar} />
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center p-6 text-center">
      <title>Sem acesso · SolarDesk</title>
      <div>
        <h1 className="text-2xl font-semibold">Você não tem acesso a esta empresa</h1>
        <p className="mt-2 mb-6 text-texto-suave">O endereço pode estar errado, ou o seu acesso foi desativado por quem administra a empresa.</p>
        <Link to="/empresas" className="font-medium text-acao underline-offset-4 hover:underline">Ver suas empresas</Link>
      </div>
    </main>
  )
}

/** Página inicial: leva à última empresa usada, à única empresa ou à escolha. */
export function Entrada() {
  const { empresas } = useAplicacao()
  const estado = useConsulta(useCallback(() => empresas.entrada(), [empresas]))
  if (estado.status !== 'sucesso') return <main className="mx-auto max-w-3xl p-6"><Consulta estado={estado}>{() => null}</Consulta></main>
  const { vinculos, convites } = estado.dados
  const ultima = lerPreferencia(CHAVE_EMPRESA)
  const destino = vinculos.find((item) => item.empresaId === ultima) ?? (vinculos.length === 1 ? vinculos[0] : undefined)
  return <Navigate to={destino && convites.length === 0 ? `/empresa/${destino.empresaId}` : '/empresas'} replace />
}

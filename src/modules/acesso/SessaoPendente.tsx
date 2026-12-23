import { Link } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { EstadoCarregando } from '@/components/ui/Estados'
import type { Sessao } from '@/hooks/sessao'
import { MENSAGENS } from './mensagens'

/** Enquanto não se sabe se há sessão, nada do conteúdo protegido é montado. */
export function SessaoPendente({ sessao }: { sessao: Extract<Sessao, { status: 'carregando' | 'indisponivel' }> }) {
  if (sessao.status === 'carregando') {
    return <div className="mx-auto w-full max-w-3xl p-6"><EstadoCarregando rotulo="Verificando a sessão" /></div>
  }
  return (
    <div className="mx-auto grid min-h-[60dvh] max-w-md place-items-center p-6 text-center">
      <title>Acesso indisponível · SolarDesk</title>
      <div role="alert">
        <h1 className="text-2xl font-semibold">O acesso está indisponível</h1>
        <p className="mt-2 text-texto-suave">{MENSAGENS[sessao.motivo]}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <Botao variante="primario" onClick={sessao.tentarNovamente}>Tentar novamente</Botao>
          <Link to="/demo" className="font-medium text-acao underline-offset-4 hover:underline">Abrir a demonstração</Link>
        </div>
      </div>
    </div>
  )
}

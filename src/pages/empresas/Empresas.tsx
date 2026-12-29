import { ChevronRight, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import type { ConviteRecebido } from '@/domain/types'
import { useAplicacao } from '@/hooks/aplicacao'
import { useUsuario } from '@/hooks/sessao'
import { useConsulta } from '@/hooks/useConsulta'
import { useEnvio } from '@/hooks/useEnvio'
import { formatarInstante } from '@/lib/formatar'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { LogotipoEmpresa } from '@/modules/empresas/LogotipoEmpresa'
import { PERFIL_ACESSO } from '@/modules/rotulos'

const ESTILO_NOVA = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-medium transition-colors'

function Convites({ convites }: { convites: ConviteRecebido[] }) {
  const { empresas } = useAplicacao()
  const navegar = useNavigate()
  const { enviando, falha, enviar } = useEnvio()
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const aceitar = (id: string) => {
    setEscolhido(id)
    void enviar(async () => {
      const empresaId = await empresas.aceitarConvite(id)
      await navegar(`/empresa/${empresaId}`)
    })
  }
  return (
    <Cartao titulo="Convites para você" descricao="Aceite somente se conhecer a empresa.">
      <AvisoDeFalha falha={falha} titulo="O convite não foi aceito" />
      <ul className="divide-y divide-borda">
        {convites.map((convite) => (
          <li key={convite.id} className="flex flex-wrap items-center gap-3 py-3 last:pb-0">
            <div className="min-w-0 flex-1 basis-48">
              <p className="font-medium break-words">{convite.empresaNome}</p>
              <p className="text-texto-suave">{PERFIL_ACESSO[convite.perfil].texto} · vale até {formatarInstante(convite.expiraEm)}</p>
            </div>
            <BotaoEnvio type="button" enviando={enviando} aria-label={`Aceitar convite de ${convite.empresaNome}`} onClick={() => aceitar(convite.id)}>
              {enviando && escolhido === convite.id ? 'Aceitando…' : 'Aceitar'}
            </BotaoEnvio>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}

export default function Empresas() {
  const { empresas } = useAplicacao()
  const { nome, email } = useUsuario()
  const estado = useConsulta(useCallback(() => empresas.entrada(), [empresas]))
  const primeiroNome = nome.trim().split(/\s+/)[0]
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoPagina titulo={primeiroNome ? `Olá, ${primeiroNome}` : 'Suas empresas'} descricao="Escolha em qual empresa você quer trabalhar agora." />
      <Consulta estado={estado}>
        {({ vinculos, convites }) => (
          <>
            {convites.length > 0 && <Convites convites={convites} />}
            {vinculos.length > 0 ? (
              <>
                <Cartao titulo="Suas empresas">
                  <ul className="-mx-2">
                    {vinculos.map((vinculo) => (
                      <li key={vinculo.empresaId}>
                        <Link to={`/empresa/${vinculo.empresaId}`} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 hover:bg-superficie-2">
                          <LogotipoEmpresa empresaId={vinculo.empresaId} nome={vinculo.empresaNome} versao={vinculo.logotipoEm} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{vinculo.empresaNome}</span>
                            <span className="block text-texto-suave">{PERFIL_ACESSO[vinculo.perfil].texto}</span>
                          </span>
                          <ChevronRight aria-hidden className="size-4 text-texto-suave" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Cartao>
                <Link to="/empresas/nova" className={`${ESTILO_NOVA} border border-borda bg-superficie hover:bg-superficie-2`}>
                  <Plus aria-hidden className="size-4" /> Cadastrar outra empresa
                </Link>
              </>
            ) : (
              <Cartao titulo={convites.length > 0 ? 'Ou cadastre a sua empresa' : 'Você ainda não participa de nenhuma empresa'}>
                <p className="max-w-[60ch] text-texto-suave">
                  Se a empresa é sua, cadastre-a agora. Se você trabalha em uma que já usa o SolarDesk, peça um convite para{' '}
                  <strong className="break-all text-texto">{email}</strong>; ele aparecerá nesta página.
                </p>
                <Link to="/empresas/nova" className={`${ESTILO_NOVA} mt-4 bg-acao text-sobre-acao hover:opacity-90`}>
                  <Plus aria-hidden className="size-4" /> Cadastrar empresa
                </Link>
              </Cartao>
            )}
          </>
        )}
      </Consulta>
    </div>
  )
}

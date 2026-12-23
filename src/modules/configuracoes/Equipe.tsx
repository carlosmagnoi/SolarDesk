import { type FormEvent, useCallback, useMemo, useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { Selo } from '@/components/ui/Selo'
import { perfisGerenciaveis } from '@/domain/calculations/acesso'
import type { Membro, PerfilAcesso, VinculoEmpresa } from '@/domain/types'
import { useAplicacao } from '@/hooks/aplicacao'
import { useUsuario } from '@/hooks/sessao'
import { useConsulta } from '@/hooks/useConsulta'
import { useEnvio } from '@/hooks/useEnvio'
import { formatarInstante } from '@/lib/formatar'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { PERFIL_ACESSO } from '@/modules/rotulos'
import type { Equipe as DadosDaEquipe } from '@/services/empresas'

const opcoes = (perfis: PerfilAcesso[]) => perfis.map((perfil) => <option key={perfil} value={perfil}>{PERFIL_ACESSO[perfil].texto}</option>)

function Convidar({ empresaId, perfis, aoConvidar }: { empresaId: string; perfis: PerfilAcesso[]; aoConvidar: () => void }) {
  const { empresas } = useAplicacao()
  const [email, setEmail] = useState('')
  const [perfil, setPerfil] = useState<PerfilAcesso>('instalador')
  const [convidado, setConvidado] = useState<string | null>(null)
  const { enviando, falha, enviar } = useEnvio()
  const endereco = new URL(`${import.meta.env.BASE_URL}cadastro`, window.location.origin).href
  const convidar = async (evento: FormEvent) => {
    evento.preventDefault()
    setConvidado(null)
    if (!(await enviar(() => empresas.convidar(empresaId, email, perfil)))) return
    setConvidado(email.trim())
    setEmail('')
    aoConvidar()
  }
  return (
    <Cartao titulo="Convidar pessoa" descricao="O convite vale por 7 dias e só pode ser aceito por quem confirmar este e-mail.">
      <form className="grid items-start gap-4 sm:grid-cols-[1fr_14rem]" onSubmit={(evento) => void convidar(evento)}>
        <CampoTexto rotulo="E-mail da pessoa" type="email" name="convidado" autoComplete="off" required maxLength={254} value={email} onChange={(evento) => setEmail(evento.target.value)} />
        <CampoSelecao rotulo="Perfil" formulario value={perfil} dica={PERFIL_ACESSO[perfil].descricao} onChange={(evento) => setPerfil(evento.target.value as PerfilAcesso)}>
          {opcoes(perfis)}
        </CampoSelecao>
        <div className="space-y-4 sm:col-span-2">
          <BotaoEnvio enviando={enviando}>{enviando ? 'Convidando…' : 'Criar convite'}</BotaoEnvio>
          <AvisoDeFalha falha={falha} titulo="O convite não foi criado" />
          {convidado && (
            <Aviso tom="positivo" titulo="Convite criado" anunciar>
              O SolarDesk ainda não avisa por e-mail. Peça a <strong className="break-all">{convidado}</strong> para criar a conta com esse
              e-mail em <span className="break-all">{endereco}</span>, ou só entrar, se já tiver uma. O convite aparecerá depois da entrada.
            </Aviso>
          )}
        </div>
      </form>
    </Cartao>
  )
}

function LinhaDoMembro({ membro, perfis, propria, aoMudar }: { membro: Membro; perfis: PerfilAcesso[]; propria: boolean; aoMudar: () => void }) {
  const { empresas } = useAplicacao()
  const { enviando, falha, enviar } = useEnvio()
  // O banco recusa mudar o próprio vínculo e, para administradores, os da direção.
  const editavel = !propria && perfis.includes(membro.perfil)
  const nome = membro.nome || membro.email
  const alterar = async (mudanca: Partial<Pick<Membro, 'perfil' | 'ativo'>>) => {
    if (await enviar(() => empresas.alterarMembro(membro.id, mudanca))) aoMudar()
  }
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-2 font-medium break-words">
          {nome}{propria && <Selo>Você</Selo>}{!membro.ativo && <Selo tom="alerta">Acesso desativado</Selo>}
        </p>
        <p className="break-all text-texto-suave">{membro.email}</p>
      </div>
      {editavel ? (
        <div className="flex items-end gap-2">
          <CampoSelecao rotulo="Perfil" aria-label={`Perfil de ${nome}`} className="w-44" value={membro.perfil} disabled={enviando} onChange={(evento) => void alterar({ perfil: evento.target.value as PerfilAcesso })}>
            {opcoes(perfis)}
          </CampoSelecao>
          <Botao aria-disabled={enviando} aria-label={`${membro.ativo ? 'Desativar' : 'Reativar'} acesso de ${nome}`} onClick={() => void alterar({ ativo: !membro.ativo })}>
            {membro.ativo ? 'Desativar' : 'Reativar'}
          </Botao>
        </div>
      ) : <span className="text-texto-suave">{PERFIL_ACESSO[membro.perfil].texto}</span>}
      {falha && <div className="w-full"><AvisoDeFalha falha={falha} titulo="O acesso não foi alterado" /></div>}
    </li>
  )
}

function LinhaDoConvite({ convite, cancelavel, aoMudar }: { convite: DadosDaEquipe['convites'][number]; cancelavel: boolean; aoMudar: () => void }) {
  const { empresas } = useAplicacao()
  const { enviando, falha, enviar } = useEnvio()
  const cancelar = async () => {
    if (await enviar(() => empresas.cancelarConvite(convite.id))) aoMudar()
  }
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium break-all">{convite.email}</p>
        <p className="text-texto-suave">{PERFIL_ACESSO[convite.perfil].texto} · {convite.vencido ? 'venceu em' : 'vale até'} {formatarInstante(convite.expiraEm)}</p>
      </div>
      {convite.vencido && <Selo tom="alerta">Vencido</Selo>}
      {cancelavel && (
        <Botao aria-disabled={enviando} aria-label={`Cancelar convite de ${convite.email}`} onClick={() => void cancelar()}>{enviando ? 'Cancelando…' : 'Cancelar'}</Botao>
      )}
      {falha && <div className="w-full"><AvisoDeFalha falha={falha} titulo="O convite não foi cancelado" /></div>}
    </li>
  )
}

/** Membros e convites. Só aparece para a direção. */
export function Equipe({ vinculo: { empresaId, perfil } }: { vinculo: VinculoEmpresa }) {
  const { empresas } = useAplicacao()
  const usuario = useUsuario()
  const [versao, setVersao] = useState(0)
  const estado = useConsulta(useMemo(() => {
    void versao
    return () => empresas.equipe(empresaId)
  }, [empresas, empresaId, versao]))
  const reler = useCallback(() => setVersao((atual) => atual + 1), [])
  const perfis = perfisGerenciaveis(perfil)
  return (
    <>
      <Convidar empresaId={empresaId} perfis={perfis} aoConvidar={reler} />
      <Cartao titulo="Equipe" descricao="Desativar bloqueia o acesso na hora e preserva o histórico.">
        <Consulta estado={estado}>
          {({ membros, convites }) => (
            <>
              <ul aria-label="Membros" className="divide-y divide-borda">
                {membros.map((membro) => (
                  <LinhaDoMembro key={membro.id} membro={membro} perfis={perfis} propria={membro.usuarioId === usuario.id} aoMudar={reler} />
                ))}
              </ul>
              {convites.length > 0 && (
                <section>
                  <h3 className="font-semibold">Convites pendentes</h3>
                  <ul aria-label="Convites pendentes" className="divide-y divide-borda">
                    {convites.map((convite) => <LinhaDoConvite key={convite.id} convite={convite} cancelavel={perfis.includes(convite.perfil)} aoMudar={reler} />)}
                  </ul>
                </section>
              )}
            </>
          )}
        </Consulta>
      </Cartao>
    </>
  )
}

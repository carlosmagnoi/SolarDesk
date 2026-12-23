import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { useAplicacao } from '@/hooks/aplicacao'
import { useSessao } from '@/hooks/sessao'
import { useEnvio } from '@/hooks/useEnvio'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { CartaoDeAcesso, ESTILO_LINK } from '@/modules/acesso/CartaoDeAcesso'
import { MENSAGENS } from '@/modules/acesso/mensagens'
import { SessaoPendente } from '@/modules/acesso/SessaoPendente'
import { useLinkDeEmail } from '@/modules/acesso/useLinkDeEmail'
import { TAMANHO_MINIMO_DA_SENHA } from '@/services/conta'

function Formulario({ email }: { email: string }) {
  const { conta } = useAplicacao()
  const [senha, setSenha] = useState('')
  const [repetida, setRepetida] = useState('')
  const [diferentes, setDiferentes] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const { enviando, falha, enviar } = useEnvio()
  const salvar = async (evento: FormEvent) => {
    evento.preventDefault()
    setDiferentes(senha !== repetida)
    if (senha === repetida && (await enviar(() => conta.definirSenha(senha)))) setConcluido(true)
  }

  if (concluido) {
    return (
      <CartaoDeAcesso titulo="Senha alterada" descricao="Use a nova senha a partir de agora. Os outros aparelhos conectados precisarão entrar de novo.">
        <Link to="/" className={ESTILO_LINK}>Continuar</Link>
      </CartaoDeAcesso>
    )
  }
  return (
    <CartaoDeAcesso titulo="Criar nova senha" descricao={<>Para a conta <strong className="break-all text-texto">{email}</strong>.</>}>
      <AvisoDeFalha falha={falha} titulo="A senha não foi alterada" />
      <form className="space-y-4" onSubmit={(evento) => void salvar(evento)}>
        {/* Para o gerenciador de senhas atualizar a conta certa. */}
        <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
        <CampoTexto
          rotulo="Nova senha" type="password" name="senha" autoComplete="new-password" required minLength={TAMANHO_MINIMO_DA_SENHA} maxLength={72}
          dica={`Ao menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`} value={senha} onChange={(evento) => setSenha(evento.target.value)}
        />
        <CampoTexto
          rotulo="Repita a nova senha" type="password" name="repetida" autoComplete="new-password" required value={repetida}
          erro={diferentes ? 'As duas senhas precisam ser iguais.' : undefined}
          onChange={(evento) => { setRepetida(evento.target.value); setDiferentes(false) }}
        />
        <BotaoEnvio enviando={enviando} className="w-full">{enviando ? 'Salvando…' : 'Salvar nova senha'}</BotaoEnvio>
      </form>
    </CartaoDeAcesso>
  )
}

/** Aberta pelo link de recuperação ou, por quem já entrou, nas Configurações. */
export default function NovaSenha() {
  const { sessao } = useSessao()
  const link = useLinkDeEmail('recovery')
  if (link.status === 'aguardando_clique') {
    return (
      <CartaoDeAcesso titulo="Recuperar senha" descricao="Continue para criar outra senha.">
        <BotaoEnvio type="button" enviando={false} onClick={link.confirmar}>Continuar</BotaoEnvio>
      </CartaoDeAcesso>
    )
  }
  if (link.status === 'verificando') return <CartaoDeAcesso titulo="Verificando o link…" />
  // Um link recusado não pode cair na sessão de outra pessoa que esteja aberta neste navegador.
  if (link.status !== 'recusado') {
    if (sessao.status === 'autenticada') return <Formulario email={sessao.usuario.email} />
    if (sessao.status !== 'visitante') return <SessaoPendente sessao={sessao} />
  }
  return (
    <CartaoDeAcesso titulo="Não foi possível continuar" rodape={<Link to="/entrar" className={ESTILO_LINK}>Voltar para a entrada</Link>}>
      <Aviso tom="alerta" titulo={link.status === 'recusado' ? 'O link não funcionou' : 'Falta o link do e-mail'}>
        {link.status === 'recusado' ? MENSAGENS[link.motivo] : 'Abra esta página pelo link que enviamos.'}
      </Aviso>
      <Link to="/recuperar-senha" className={ESTILO_LINK}>Pedir outro link</Link>
    </CartaoDeAcesso>
  )
}

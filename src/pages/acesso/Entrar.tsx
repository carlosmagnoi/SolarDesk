import { type FormEvent, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { useAplicacao } from '@/hooks/aplicacao'
import { useEnvio } from '@/hooks/useEnvio'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { CartaoDeAcesso, ESTILO_LINK } from '@/modules/acesso/CartaoDeAcesso'

export default function Entrar() {
  const { conta } = useAplicacao()
  const { state } = useLocation() as { state: { encerrada?: boolean } | null }
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const entrada = useEnvio()
  const reenvio = useEnvio()
  const [reenviado, setReenviado] = useState(false)

  const enviar = (evento: FormEvent) => {
    evento.preventDefault()
    setReenviado(false)
    // Com a sessão aberta, a rota leva a pessoa para onde ela ia.
    void entrada.enviar(() => conta.entrar(email, senha))
  }
  const reenviar = async () => setReenviado(await reenvio.enviar(() => conta.reenviarConfirmacao(email)))

  return (
    <CartaoDeAcesso
      titulo="Entrar" descricao="Use o e-mail e a senha da sua conta."
      rodape={<>Ainda não tem conta? <Link to="/cadastro" state={state} className={ESTILO_LINK}>Criar conta</Link></>}
    >
      {state?.encerrada && !entrada.falha && <Aviso titulo="Sua sessão terminou">Entre de novo para continuar de onde parou.</Aviso>}
      <AvisoDeFalha falha={entrada.falha} titulo="Não foi possível entrar" />
      {entrada.falha === 'email_nao_confirmado' && !reenviado && (
        <Botao aria-disabled={reenvio.enviando} onClick={() => void reenviar()}>{reenvio.enviando ? 'Enviando…' : 'Enviar outro link de confirmação'}</Botao>
      )}
      <AvisoDeFalha falha={reenvio.falha} titulo="O link não foi enviado" />
      {reenviado && <Aviso tom="positivo" titulo="Link enviado" anunciar>Confira a caixa de entrada e o spam de {email}.</Aviso>}
      <form className="space-y-4" onSubmit={enviar}>
        <CampoTexto rotulo="E-mail" type="email" name="email" autoComplete="username" required value={email} onChange={(evento) => setEmail(evento.target.value)} />
        <CampoTexto rotulo="Senha" type="password" name="senha" autoComplete="current-password" required value={senha} onChange={(evento) => setSenha(evento.target.value)} />
        <p className="text-right"><Link to="/recuperar-senha" className={ESTILO_LINK}>Esqueci a senha</Link></p>
        <BotaoEnvio enviando={entrada.enviando} className="w-full">{entrada.enviando ? 'Entrando…' : 'Entrar'}</BotaoEnvio>
      </form>
    </CartaoDeAcesso>
  )
}

import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { useAplicacao } from '@/hooks/aplicacao'
import { useEnvio } from '@/hooks/useEnvio'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { CartaoDeAcesso, ESTILO_LINK } from '@/modules/acesso/CartaoDeAcesso'

export default function RecuperarSenha() {
  const { conta } = useAplicacao()
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const { enviando, falha, enviar } = useEnvio()
  const rodape = <Link to="/entrar" className={ESTILO_LINK}>Voltar para a entrada</Link>
  const pedir = async (evento: FormEvent) => {
    evento.preventDefault()
    if (await enviar(() => conta.pedirNovaSenha(email))) setEnviado(true)
  }

  if (enviado) {
    return (
      <CartaoDeAcesso
        titulo="Confira seu e-mail" rodape={rodape}
        descricao={<>Se houver uma conta com <strong className="break-all text-texto">{email.trim()}</strong>, você vai receber um link para criar outra senha. Abra-o neste navegador.</>}
      >
        <Botao onClick={() => setEnviado(false)}>Usar outro e-mail ou pedir de novo</Botao>
      </CartaoDeAcesso>
    )
  }
  return (
    <CartaoDeAcesso titulo="Recuperar senha" descricao="Informe o e-mail da conta para receber um link e criar outra senha." rodape={rodape}>
      <AvisoDeFalha falha={falha} titulo="O link não foi enviado" />
      <form className="space-y-4" onSubmit={(evento) => void pedir(evento)}>
        <CampoTexto rotulo="E-mail" type="email" name="email" autoComplete="username" required value={email} onChange={(evento) => setEmail(evento.target.value)} />
        <BotaoEnvio enviando={enviando} className="w-full">{enviando ? 'Enviando…' : 'Enviar link'}</BotaoEnvio>
      </form>
    </CartaoDeAcesso>
  )
}

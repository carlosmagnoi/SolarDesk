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
import { TAMANHO_MINIMO_DA_SENHA } from '@/services/conta'

function ConfiraSeuEmail({ email }: { email: string }) {
  const { conta } = useAplicacao()
  const reenvio = useEnvio()
  const [reenviado, setReenviado] = useState(false)
  const reenviar = async () => {
    setReenviado(false)
    setReenviado(await reenvio.enviar(() => conta.reenviarConfirmacao(email)))
  }
  return (
    <CartaoDeAcesso
      titulo="Confira seu e-mail"
      descricao={<>Enviamos um link de confirmação para <strong className="break-all text-texto">{email}</strong>. Abra-o neste navegador para ativar a conta.</>}
      rodape={<>Já confirmou? <Link to="/entrar" className={ESTILO_LINK}>Entrar</Link></>}
    >
      {/* Vale também para quem já tinha conta: o Supabase não envia nada, e a tela não revela isso. */}
      <p className="text-texto-suave">Não chegou? Veja no spam. Se este e-mail já tiver conta, nenhuma mensagem será enviada: entre ou recupere a senha.</p>
      <AvisoDeFalha falha={reenvio.falha} titulo="O link não foi enviado" />
      {reenviado && <Aviso tom="positivo" titulo="Pedido recebido" anunciar>Se a conta ainda não foi confirmada, um novo link está a caminho.</Aviso>}
      <Botao aria-disabled={reenvio.enviando} onClick={() => void reenviar()}>{reenvio.enviando ? 'Enviando…' : 'Enviar outro link'}</Botao>
    </CartaoDeAcesso>
  )
}

export default function Cadastro() {
  const { conta } = useAplicacao()
  const { state } = useLocation()
  const [dados, setDados] = useState({ nome: '', email: '', senha: '' })
  const [enviado, setEnviado] = useState(false)
  const { enviando, falha, enviar } = useEnvio()
  const campo = (nome: keyof typeof dados) => ({
    name: nome, required: true, value: dados[nome],
    onChange: (evento: { target: { value: string } }) => setDados({ ...dados, [nome]: evento.target.value }),
  })
  const cadastrar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (await enviar(() => conta.cadastrar(dados))) setEnviado(true)
  }

  if (enviado) return <ConfiraSeuEmail email={dados.email.trim()} />
  return (
    <CartaoDeAcesso
      titulo="Criar conta" descricao="Depois de confirmar o e-mail, você cadastra a sua empresa ou aceita um convite."
      rodape={<>Já tem conta? <Link to="/entrar" state={state} className={ESTILO_LINK}>Entrar</Link></>}
    >
      <AvisoDeFalha falha={falha} titulo="A conta não foi criada" />
      <form className="space-y-4" onSubmit={(evento) => void cadastrar(evento)}>
        <CampoTexto rotulo="Seu nome" autoComplete="name" maxLength={200} pattern=".*\S.*" {...campo('nome')} />
        <CampoTexto rotulo="E-mail" type="email" autoComplete="username" dica="Se você recebeu um convite, use o mesmo e-mail." {...campo('email')} />
        <CampoTexto
          rotulo="Senha" type="password" autoComplete="new-password" minLength={TAMANHO_MINIMO_DA_SENHA} maxLength={72}
          dica={`Ao menos ${TAMANHO_MINIMO_DA_SENHA} caracteres. Não reaproveite a senha de outro serviço.`} {...campo('senha')}
        />
        <BotaoEnvio enviando={enviando} className="w-full">{enviando ? 'Criando conta…' : 'Criar conta'}</BotaoEnvio>
      </form>
    </CartaoDeAcesso>
  )
}

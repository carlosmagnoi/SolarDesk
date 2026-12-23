import { Link } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CartaoDeAcesso, ESTILO_LINK } from '@/modules/acesso/CartaoDeAcesso'
import { MENSAGENS } from '@/modules/acesso/mensagens'
import { useLinkDeEmail } from '@/modules/acesso/useLinkDeEmail'

export default function ConfirmarEmail() {
  const link = useLinkDeEmail('email')
  if (link.status === 'aguardando_clique') {
    return (
      <CartaoDeAcesso titulo="Confirme seu e-mail" descricao="Falta só um clique para ativar a conta.">
        <BotaoEnvio type="button" enviando={false} onClick={link.confirmar}>Confirmar e-mail</BotaoEnvio>
      </CartaoDeAcesso>
    )
  }
  if (link.status === 'verificando') return <CartaoDeAcesso titulo="Confirmando seu e-mail…" />
  if (link.status === 'aceito') {
    return (
      <CartaoDeAcesso titulo="E-mail confirmado" descricao="Sua conta está ativa. O próximo passo é a sua empresa.">
        <Link to="/" className={ESTILO_LINK}>Continuar</Link>
      </CartaoDeAcesso>
    )
  }
  // O Supabase confirma antes de enviar a pessoa para cá: o que falta neste navegador é só a sessão.
  if (link.status === 'recusado' && link.motivo === 'outro_navegador') {
    return (
      <CartaoDeAcesso titulo="Quase pronto" descricao="O link foi aberto em um navegador diferente do cadastro. Entre com seu e-mail e senha para continuar.">
        <Link to="/entrar" className={ESTILO_LINK}>Entrar</Link>
      </CartaoDeAcesso>
    )
  }
  return (
    <CartaoDeAcesso titulo="Não foi possível confirmar">
      <Aviso tom="alerta" titulo={link.status === 'ausente' ? 'Falta o link do e-mail' : 'O link não funcionou'}>
        {link.status === 'ausente' ? 'Abra esta página pelo link que enviamos.' : MENSAGENS[link.motivo]}
      </Aviso>
      <p className="text-texto-suave">
        Tente <Link to="/entrar" className={ESTILO_LINK}>entrar</Link>: a conta pode já estar ativa. Se não estiver, a tela de entrada oferece outro link.
      </p>
    </CartaoDeAcesso>
  )
}

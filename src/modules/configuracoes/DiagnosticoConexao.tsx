import { useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { Selo } from '@/components/ui/Selo'
import { useServicos } from '@/hooks/servicos'
import type { DiagnosticoConexao as Diagnostico, MotivoFalha, ResultadoVerificacao } from '@/services/conexao'

const FALHAS: Record<MotivoFalha, string> = {
  nao_configurado: 'As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY não estavam preenchidas quando esta versão foi gerada.',
  url_invalida: 'VITE_SUPABASE_URL deve ter só o endereço do projeto, como https://exemplo.supabase.co, sem caminho no final.',
  chave_invalida: 'VITE_SUPABASE_PUBLISHABLE_KEY não é uma chave publicável. Ela começa com sb_publishable_.',
  chave_privilegiada: 'A chave configurada é privilegiada e não pode ficar no navegador. Revogue essa chave no Supabase e use a publicável.',
  sem_rede: 'O endereço não respondeu. Confira a internet, bloqueadores do navegador e se o projeto ainda existe.',
  tempo_esgotado: 'O Supabase demorou demais para responder. Tente de novo em instantes.',
  chave_recusada: 'O Supabase recusou a chave. Confira se ela pertence a este projeto e não foi revogada.',
  sem_permissao: 'O banco respondeu, mas não permitiu o acesso a esta informação.',
  servico_indisponivel: 'O projeto está fora do ar ou pausado. Verifique a situação dele no painel do Supabase.',
  resposta_inesperada: 'Houve resposta, mas diferente da esperada. Confira o endereço e se a Data API está ativa no projeto.',
}

const SITUACOES = {
  conectado: { tom: 'positivo', texto: 'Conectado' },
  parcial: { tom: 'alerta', texto: 'Conexão parcial' },
  falha: { tom: 'critico', texto: 'Sem conexão' },
} as const

function Verificacao({ nome, resultado }: { nome: string; resultado: ResultadoVerificacao }) {
  return (
    <div className="border-t border-borda pt-3">
      <dt className="flex flex-wrap items-center justify-between gap-2 font-medium">
        {nome}
        <Selo tom={resultado.ok ? 'positivo' : 'critico'}>{resultado.ok ? `Respondeu em ${resultado.duracaoMs} ms` : 'Falhou'}</Selo>
      </dt>
      {!resultado.ok && (
        <dd className="mt-1 text-texto-suave">{FALHAS[resultado.motivo]}{resultado.detalhe && ` Código: ${resultado.detalhe}.`}</dd>
      )}
    </div>
  )
}

function Resultado({ diagnostico }: { diagnostico: Diagnostico }) {
  if (diagnostico.situacao === 'configuracao_invalida') {
    return <Aviso tom="alerta" titulo="A conexão não está configurada corretamente">{FALHAS[diagnostico.motivo]}</Aviso>
  }
  const { tom, texto } = SITUACOES[diagnostico.situacao]
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-2">
        <Selo tom={tom}>{texto}</Selo>
        <span className="min-w-0 break-all text-texto-suave">{diagnostico.endereco}</span>
      </p>
      <dl className="space-y-3">
        <Verificacao nome="Projeto e chave de acesso" resultado={diagnostico.acesso} />
        <Verificacao nome="API de dados e banco" resultado={diagnostico.dados} />
      </dl>
    </div>
  )
}

export function DiagnosticoConexao() {
  const { conexao } = useServicos()
  const [testando, setTestando] = useState(false)
  const [diagnostico, setDiagnostico] = useState<Diagnostico | null>(null)

  const testar = async () => {
    if (testando) return
    setTestando(true)
    setDiagnostico(null)
    setDiagnostico(await conexao.diagnosticar())
    setTestando(false)
  }

  return (
    <Cartao titulo="Conexão com o Supabase" descricao="Faz uma chamada real ao projeto. Nenhum dado é lido ou gravado, e os módulos continuam com dados fictícios.">
      {/* aria-disabled, e não disabled: o botão mantém o foco do teclado durante o teste. */}
      <Botao aria-disabled={testando} className="aria-disabled:cursor-wait aria-disabled:opacity-60" onClick={testar}>
        {testando ? 'Testando conexão…' : diagnostico ? 'Testar novamente' : 'Testar conexão'}
      </Botao>
      <div aria-live="polite" className="mt-4 empty:hidden">{diagnostico && <Resultado diagnostico={diagnostico} />}</div>
    </Cartao>
  )
}

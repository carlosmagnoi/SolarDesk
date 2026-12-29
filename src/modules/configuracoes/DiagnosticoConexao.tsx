import { useServicos } from '@/hooks/servicos'
import type { MotivoFalha } from '@/services/conexao'
import { type ResultadoDoTeste, TesteDeConexao } from './TesteDeConexao'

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

export function DiagnosticoConexao() {
  const { conexao } = useServicos()
  const testar = async (): Promise<ResultadoDoTeste> => {
    const diagnostico = await conexao.diagnosticar()
    if (diagnostico.situacao === 'configuracao_invalida') return diagnostico
    const { situacao, endereco, acesso, dados } = diagnostico
    return {
      situacao, endereco,
      verificacoes: [{ nome: 'Projeto e chave de acesso', resultado: acesso }, { nome: 'API de dados e banco', resultado: dados }],
    }
  }
  return (
    <TesteDeConexao
      titulo="Conexão com o Supabase"
      descricao="Faz uma chamada real ao projeto. Nenhum dado é lido ou gravado."
      rotulos={{ testar: 'Testar conexão', repetir: 'Testar novamente' }}
      falhas={FALHAS}
      testar={testar}
    />
  )
}

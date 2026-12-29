import { useServicos } from '@/hooks/servicos'
import type { MotivoFalha } from '@/services/conexao'
import { type ResultadoDoTeste, TesteDeConexao } from './TesteDeConexao'

const CONFIGURACAO = 'VITE_API_URL deve ter só o endereço da API, com https e sem caminho no final.'
const INESPERADA = 'Houve resposta, mas diferente da esperada. Confira se VITE_API_URL é o endereço da API do SolarDesk.'

const FALHAS: Record<MotivoFalha, string> = {
  nao_configurado: 'A API ainda não foi ligada a esta versão do site: VITE_API_URL está vazia. Nada do que funciona hoje depende dela.',
  url_invalida: CONFIGURACAO,
  sem_rede: 'O endereço não respondeu. Confira a internet e se este site está em ORIGENS_PERMITIDAS, na configuração da API.',
  tempo_esgotado: 'A API demorou demais para responder. Tente de novo em instantes.',
  sem_permissao: 'A API não aceitou a sua sessão ou o seu acesso a esta empresa. Saia, entre de novo e repita o teste.',
  servico_indisponivel: 'A API está com problemas ou não conseguiu falar com o Supabase. Tente de novo em instantes.',
  resposta_inesperada: INESPERADA,
  // Motivos próprios do Supabase; a API não os produz.
  chave_invalida: INESPERADA,
  chave_privilegiada: INESPERADA,
  chave_recusada: INESPERADA,
}

export function DiagnosticoApi() {
  const { api } = useServicos()
  const testar = async (): Promise<ResultadoDoTeste> => {
    const diagnostico = await api.diagnosticar()
    if (diagnostico.situacao === 'configuracao_invalida') return diagnostico
    const { situacao, endereco, funcionamento, acesso } = diagnostico
    return {
      situacao, endereco,
      verificacoes: [
        { nome: 'API no ar', resultado: funcionamento },
        ...(acesso ? [{ nome: 'Sua sessão e o acesso a esta empresa', resultado: acesso }] : []),
      ],
    }
  }
  return (
    <TesteDeConexao
      titulo="API do SolarDesk"
      descricao="Servidor que fará os próximos processamentos, como a leitura de notas. Pode levar cerca de um minuto para acordar."
      rotulos={{ testar: 'Testar API', repetir: 'Testar API novamente' }}
      falhas={FALHAS}
      testar={testar}
    />
  )
}

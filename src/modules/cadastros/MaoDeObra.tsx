import { useCallback, useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { conferirFuncionario, conferirRemuneracao, escreverDecimal, type RemuneracaoDigitada } from '@/domain/calculations/cadastros'
import type { FichaFuncionario, Remuneracao } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { useFicha } from '@/hooks/useFicha'
import { AUSENTE, formatarTelefone } from '@/lib/formatar'
import { TIPO_CONTRATACAO } from '@/modules/rotulos'
import type { ServicoCadastros } from '@/services/cadastros'
import { CamposDeContato, Opcoes } from './campos'
import { FichaDeCadastro, Formulario, type FormularioProps } from './FichaDeCadastro'
import { type ColunaDaLista, ListaDeCadastro } from './ListaDeCadastro'

const ROTA = '/mao-de-obra/pessoas'
type Linha = Awaited<ReturnType<ServicoCadastros['funcionarios']['pagina']>>['itens'][number]

const colunas: ColunaDaLista<Linha>[] = [
  { titulo: 'Nome', celula: (linha) => linha.nome, ordem: 'nome' },
  { titulo: 'Contratação', celula: (linha) => TIPO_CONTRATACAO[linha.tipoContratacao], ordem: 'tipoContratacao' },
  { titulo: 'Função', celula: (linha) => linha.funcao || AUSENTE, ordem: 'funcao' },
  { titulo: 'Especialidade', celula: (linha) => linha.especialidade || AUSENTE, ordem: 'especialidade' },
  { titulo: 'Telefone', celula: (linha) => <span className="whitespace-nowrap">{formatarTelefone(linha.telefone)}</span> },
]

export function ListaDePessoas() {
  const { funcionarios } = useCadastros()
  return (
    <ListaDeCadastro
      recurso="funcionarios" titulo="Pessoas" rota={ROTA} rotuloNovo="Nova pessoa" dicaDaBusca="Nome, função ou especialidade"
      consultar={funcionarios.pagina} colunas={colunas} filtros={[{ campo: 'tipoContratacao', rotulo: 'Contratação', opcoes: TIPO_CONTRATACAO }]}
      convite="Cadastre funcionários próprios, autônomos e terceirizados. Equipes e horas por obra ainda não estão disponíveis."
    />
  )
}

const VAZIA: FichaFuncionario = {
  nome: '', tipoContratacao: 'proprio', funcao: '', especialidade: '', telefone: '', whatsapp: '', email: '', observacoes: '',
}

function FormularioPessoa({ inicial, existente, editavel, aoSalvar }: FormularioProps<FichaFuncionario>) {
  const { campo, enviando, falha, salvar, formulario } = useFicha(inicial, conferirFuncionario, aoSalvar)
  return (
    <Formulario editavel={editavel} enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar alterações' : 'Cadastrar pessoa'} aoEnviar={(evento) => void salvar(evento)}>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Identificação</legend>
        <CampoTexto rotulo="Nome" autoComplete="off" maxLength={200} {...campo('nome')} />
        <CampoSelecao rotulo="Tipo de contratação" formulario {...campo('tipoContratacao')}><Opcoes de={TIPO_CONTRATACAO} /></CampoSelecao>
        <CampoTexto rotulo="Função" autoComplete="off" maxLength={120} dica="Por exemplo: instalador, eletricista ou projetista." {...campo('funcao')} />
        <CampoTexto rotulo="Especialidade" opcional autoComplete="off" maxLength={120} dica="Por exemplo: telhado metálico ou média tensão." {...campo('especialidade')} />
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Contato</legend>
        <CamposDeContato campo={campo} />
      </fieldset>
      <CampoArea rotulo="Observações" opcional maxLength={2000} dica="Quem monta equipes também vê este texto. Não escreva valores nem dados sensíveis." {...campo('observacoes')} />
    </Formulario>
  )
}

const CAMPOS: { campo: keyof Remuneracao; rotulo: string; dica?: string }[] = [
  { campo: 'valorDiaria', rotulo: 'Valor da diária (R$)' },
  { campo: 'valorHora', rotulo: 'Valor por hora (R$)' },
  { campo: 'valorModulo', rotulo: 'Valor por módulo instalado (R$)' },
  { campo: 'salarioMensal', rotulo: 'Salário mensal (R$)', dica: 'Só para funcionários próprios.' },
  { campo: 'encargos', rotulo: 'Encargos sobre o salário (%)', dica: 'Definido pela empresa com a contabilidade.' },
  { campo: 'beneficiosMensais', rotulo: 'Benefícios por mês (R$)', dica: 'Vale-transporte, alimentação, saúde e outros.' },
]
const paraTexto = (valores: Remuneracao | null) =>
  Object.fromEntries(CAMPOS.map(({ campo }) => [campo, escreverDecimal(valores?.[campo] ?? null, 2)])) as RemuneracaoDigitada

function CamposDeValor({ valores, editavel, aoSalvar }: { valores: Remuneracao | null; editavel: boolean; aoSalvar: (valores: Remuneracao) => Promise<void> }) {
  const { campo, enviando, falha, salvar, formulario } = useFicha(paraTexto(valores), conferirRemuneracao, aoSalvar)
  const [salvo, setSalvo] = useState(false)
  return (
    <>
      <Formulario
        editavel={editavel} enviando={enviando} falha={falha} formulario={formulario} rotulo="Salvar valores"
        aoEnviar={(evento) => {
          setSalvo(false)
          void salvar(evento).then(setSalvo)
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAMPOS.map(({ campo: nome, rotulo, dica }) => (
            <CampoTexto key={nome} rotulo={rotulo} opcional inputMode="decimal" autoComplete="off" maxLength={20} {...(dica && { dica })} {...campo(nome)} />
          ))}
        </div>
      </Formulario>
      {salvo && <div className="mt-4"><Aviso tom="positivo" titulo="Valores salvos" anunciar /></div>}
    </>
  )
}

function Valores({ funcionarioId }: { funcionarioId: string }) {
  const cadastros = useCadastros()
  const pode = usePermissao()
  const estado = useConsulta(useCallback(() => cadastros.remuneracao(funcionarioId), [cadastros, funcionarioId]))
  return (
    <Cartao titulo="Valores" descricao="Visíveis só para direção e financeiro. O sistema não calcula folha de pagamento.">
      <Consulta estado={estado}>
        {(valores) => (
          <CamposDeValor valores={valores} editavel={pode('atualizar', 'remuneracoes')} aoSalvar={(novos) => cadastros.definirRemuneracao(funcionarioId, novos)} />
        )}
      </Consulta>
    </Cartao>
  )
}

export function FichaDaPessoa() {
  const { funcionarios } = useCadastros()
  const pode = usePermissao()
  return (
    <FichaDeCadastro
      recurso="funcionarios" rota={ROTA} rotaDaLista="/mao-de-obra" tituloDaLista="Mão de obra" rotuloNovo="Nova pessoa" descricaoNovo="Nome e função são obrigatórios. Os valores são informados depois de salvar."
      vazia={VAZIA} titulo={(pessoa) => pessoa.nome} repositorio={funcionarios} Formulario={FormularioPessoa}
      efeitoDeInativar="A pessoa sai das listas e das novas escolhas. O histórico dela continua. Isto não remove o acesso ao sistema."
      complemento={(id) => pode('ler', 'remuneracoes') && <Valores funcionarioId={id} />}
    />
  )
}

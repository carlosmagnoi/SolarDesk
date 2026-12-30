import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { conferirFornecedor } from '@/domain/calculations/cadastros'
import type { FichaFornecedor } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useFicha } from '@/hooks/useFicha'
import { AUSENTE, formatarDocumento, formatarDocumentoNaLista, formatarTelefone } from '@/lib/formatar'
import { SEGMENTO_FORNECEDOR } from '@/modules/rotulos'
import type { ServicoCadastros } from '@/services/cadastros'
import { PedidosDoFornecedor } from '../compras/PedidosDoFornecedor'
import { CamposDeContato, CamposDeEndereco, Opcoes } from './campos'
import { FichaDeCadastro, Formulario, type FormularioProps } from './FichaDeCadastro'
import { type ColunaDaLista, ListaDeCadastro } from './ListaDeCadastro'

const ROTA = '/compras/fornecedores'
type Linha = Awaited<ReturnType<ServicoCadastros['fornecedores']['pagina']>>['itens'][number]

const colunas: ColunaDaLista<Linha>[] = [
  { titulo: 'Fornecedor', celula: (linha) => linha.nome, ordem: 'nome' },
  { titulo: 'Nome fantasia', celula: (linha) => linha.nomeFantasia || AUSENTE, ordem: 'nomeFantasia' },
  { titulo: 'CNPJ ou CPF', celula: (linha) => <span className="whitespace-nowrap">{formatarDocumentoNaLista(linha.documento)}</span> },
  { titulo: 'Categoria', celula: (linha) => (linha.segmento ? SEGMENTO_FORNECEDOR[linha.segmento] : AUSENTE), ordem: 'segmento' },
  { titulo: 'Contato', celula: (linha) => linha.contato || AUSENTE },
  { titulo: 'Telefone', celula: (linha) => <span className="whitespace-nowrap">{formatarTelefone(linha.telefone)}</span> },
  { titulo: 'Município', celula: (linha) => [linha.cidade, linha.uf].filter(Boolean).join(', ') || AUSENTE, ordem: 'cidade' },
]

export function ListaDeFornecedores() {
  const { fornecedores } = useCadastros()
  return (
    <ListaDeCadastro
      recurso="fornecedores" titulo="Fornecedores" rota={ROTA} rotuloNovo="Novo fornecedor" dicaDaBusca="Nome, CNPJ, contato ou município"
      consultar={fornecedores.pagina} colunas={colunas} filtros={[{ campo: 'segmento', rotulo: 'Categoria', opcoes: SEGMENTO_FORNECEDOR }]}
      convite="Cadastre de quem a empresa compra. O CNPJ permite reconhecer o fornecedor nas notas fiscais."
    />
  )
}

const VAZIA: FichaFornecedor = {
  nome: '', nomeFantasia: '', documento: '', inscricaoEstadual: '', segmento: '', contato: '', telefone: '', whatsapp: '', email: '',
  cep: '', endereco: '', cidade: '', uf: '', condicoesPagamento: '', observacoes: '',
}
const comPontuacao = (ficha: FichaFornecedor): FichaFornecedor => ({ ...ficha, documento: ficha.documento && formatarDocumento(ficha.documento) })

function FormularioFornecedor({ inicial, existente, editavel, aoSalvar }: FormularioProps<FichaFornecedor>) {
  const { campo, enviando, falha, salvar, formulario } = useFicha(comPontuacao(inicial), conferirFornecedor, aoSalvar)
  return (
    <Formulario editavel={editavel} enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar alterações' : 'Cadastrar fornecedor'} aoEnviar={(evento) => void salvar(evento)}>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Identificação</legend>
        <CampoTexto rotulo="Razão social" autoComplete="off" maxLength={200} className="sm:col-span-2" {...campo('nome')} />
        <CampoTexto rotulo="Nome fantasia" opcional autoComplete="off" maxLength={200} {...campo('nomeFantasia')} />
        <CampoTexto rotulo="CNPJ ou CPF" opcional autoComplete="off" maxLength={20} dica="É por ele que as notas fiscais encontram o fornecedor. Não pode se repetir." {...campo('documento')} />
        <CampoTexto rotulo="Inscrição estadual" opcional autoComplete="off" maxLength={20} dica="Número ou ISENTO." {...campo('inscricaoEstadual')} />
        <CampoSelecao rotulo="Categoria de fornecimento" formulario {...campo('segmento')}>
          <option value="">Escolha</option>
          <Opcoes de={SEGMENTO_FORNECEDOR} />
        </CampoSelecao>
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Contato</legend>
        <CampoTexto rotulo="Pessoa de contato" opcional autoComplete="off" maxLength={120} {...campo('contato')} />
        <CamposDeContato campo={campo} />
      </fieldset>
      <CamposDeEndereco campo={campo} obrigatorio={false} />
      <fieldset className="grid min-w-0 gap-4">
        <legend className="mb-4 font-semibold">Comercial</legend>
        <CampoTexto rotulo="Condições de pagamento" opcional autoComplete="off" maxLength={300} dica="Por exemplo: 28 e 56 dias no boleto, ou à vista com desconto." {...campo('condicoesPagamento')} />
        <CampoArea rotulo="Observações" opcional maxLength={2000} {...campo('observacoes')} />
      </fieldset>
    </Formulario>
  )
}

export function FichaDoFornecedor() {
  const pode = usePermissao()
  const { fornecedores } = useCadastros()
  return (
    <FichaDeCadastro
      recurso="fornecedores" rota={ROTA} rotaDaLista="/compras?secao=fornecedores" tituloDaLista="Compras e fornecedores" rotuloNovo="Novo fornecedor" descricaoNovo="Razão social e categoria são obrigatórias. Informe o CNPJ sempre que tiver."
      vazia={VAZIA} titulo={(fornecedor) => fornecedor.nome} repositorio={fornecedores} Formulario={FormularioFornecedor}
      efeitoDeInativar="O fornecedor sai das listas e das novas escolhas. Os vínculos com materiais e os pedidos continuam."
      complemento={(id) => pode('ler', 'pedidos_compra') && <PedidosDoFornecedor fornecedorId={id} />}
    />
  )
}

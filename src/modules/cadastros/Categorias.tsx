import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { classificacoesDoGrupo, conferirCategoria } from '@/domain/calculations/cadastros'
import type { FichaCategoria, GrupoDeCusto } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { useFicha } from '@/hooks/useFicha'
import { AUSENTE } from '@/lib/formatar'
import { CLASSIFICACAO_CUSTO, GRUPO_CUSTO } from '@/modules/rotulos'
import type { ServicoCadastros } from '@/services/cadastros'
import { Opcoes } from './campos'
import { FichaDeCadastro, Formulario, type FormularioProps } from './FichaDeCadastro'
import { type ColunaDaLista, ListaDeCadastro } from './ListaDeCadastro'

const ROTA = '/configuracoes/categorias'
type Linha = Awaited<ReturnType<ServicoCadastros['categorias']['pagina']>>['itens'][number]

const colunas: ColunaDaLista<Linha>[] = [
  { titulo: 'Categoria', celula: (linha) => linha.nome, ordem: 'nome' },
  { titulo: 'Classificação', celula: (linha) => (linha.classificacao ? CLASSIFICACAO_CUSTO[linha.classificacao] : AUSENTE), ordem: 'classificacao' },
  { titulo: 'Grupo no resultado', celula: (linha) => (linha.grupo ? GRUPO_CUSTO[linha.grupo] : AUSENTE), ordem: 'grupo' },
]

export function ListaDeCategorias() {
  const { categorias } = useCadastros()
  return (
    <ListaDeCadastro
      recurso="categorias_custo" titulo="Categorias de custo" rota={ROTA} rotuloNovo="Nova categoria" dicaDaBusca="Nome da categoria"
      consultar={categorias.pagina} colunas={colunas}
      filtros={[{ campo: 'classificacao', rotulo: 'Classificação', opcoes: CLASSIFICACAO_CUSTO }, { campo: 'grupo', rotulo: 'Grupo', opcoes: GRUPO_CUSTO }]}
      convite="Crie as categorias que a empresa usa para separar custos e despesas."
    />
  )
}

const VAZIA: FichaCategoria = { nome: '', grupo: '', classificacao: '' }

function FormularioCategoria({ inicial, existente, editavel, aoSalvar }: FormularioProps<FichaCategoria>) {
  const { valores, definir, campo, enviando, falha, salvar, formulario } = useFicha(inicial, conferirCategoria, aoSalvar)
  const permitidas = classificacoesDoGrupo(valores.grupo)
  return (
    <Formulario editavel={editavel} enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar alterações' : 'Criar categoria'} aoEnviar={(evento) => void salvar(evento)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto rotulo="Nome" autoComplete="off" maxLength={120} className="sm:col-span-2" {...campo('nome')} />
        <CampoSelecao
          rotulo="Grupo no resultado" formulario disabled={existente}
          dica={existente ? 'Não muda depois de criada, para não reescrever resultados passados.' : 'Define em que linha do resultado o valor aparece.'}
          {...campo('grupo')}
          onChange={(evento) => {
            const grupo = evento.target.value as GrupoDeCusto | ''
            definir({ grupo, classificacao: classificacoesDoGrupo(grupo)[0] ?? '' })
          }}
        >
          <option value="">Escolha</option>
          <Opcoes de={GRUPO_CUSTO} />
        </CampoSelecao>
        <CampoSelecao rotulo="Classificação" formulario dica="Leitura gerencial. Não muda os cálculos." {...campo('classificacao')}>
          <option value="">{valores.grupo ? 'Escolha' : 'Escolha antes o grupo'}</option>
          {permitidas.map((valor) => <option key={valor} value={valor}>{CLASSIFICACAO_CUSTO[valor]}</option>)}
        </CampoSelecao>
      </div>
    </Formulario>
  )
}

export function FichaDaCategoria() {
  const { categorias } = useCadastros()
  return (
    <FichaDeCadastro
      recurso="categorias_custo" rota={ROTA} tituloDaLista="Categorias de custo" rotuloNovo="Nova categoria" descricaoNovo="O grupo não pode ser trocado depois."
      vazia={VAZIA} titulo={(categoria) => categoria.nome} repositorio={categorias} Formulario={FormularioCategoria}
      efeitoDeInativar="A categoria deixa de aparecer em novos lançamentos. Os já feitos não mudam."
    />
  )
}

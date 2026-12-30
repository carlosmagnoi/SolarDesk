import { useCallback } from 'react'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { conferirMaterial, type Conferencia, type Erros, escreverDecimal } from '@/domain/calculations/cadastros'
import { milesimos } from '@/domain/calculations/dinheiro'
import type { CodigoNoFornecedor, FichaMaterial } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useEnvio } from '@/hooks/useEnvio'
import { useFicha } from '@/hooks/useFicha'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { AUSENTE, formatarQuantidade } from '@/lib/formatar'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { CLASSIFICACAO_MATERIAL, UNIDADE_MEDIDA } from '@/modules/rotulos'
import type { ServicoCadastros } from '@/services/cadastros'
import { ComprasDoMaterial } from '../compras/ComprasDoMaterial'
import { Opcoes } from './campos'
import { FichaDeCadastro, Formulario, type FormularioProps } from './FichaDeCadastro'
import { type ColunaDaLista, ListaDeCadastro } from './ListaDeCadastro'

const ROTA = '/estoque/materiais'
type Linha = Awaited<ReturnType<ServicoCadastros['materiais']['pagina']>>['itens'][number]

const colunas: ColunaDaLista<Linha>[] = [
  { titulo: 'Material', celula: (linha) => linha.descricao, ordem: 'descricao' },
  { titulo: 'Código', celula: (linha) => <span className="whitespace-nowrap">{linha.codigo}</span>, ordem: 'codigo' },
  { titulo: 'Categoria', celula: (linha) => (linha.classificacao ? CLASSIFICACAO_MATERIAL[linha.classificacao] : AUSENTE), ordem: 'classificacao' },
  { titulo: 'Fabricante', celula: (linha) => linha.fabricante || AUSENTE, ordem: 'fabricante' },
  { titulo: 'Modelo', celula: (linha) => linha.modelo || AUSENTE, ordem: 'modelo' },
  { titulo: 'Estoque mínimo', celula: (linha) => `${formatarQuantidade(linha.estoqueMinimo)} ${linha.unidade}`, ordem: 'estoqueMinimo', numerica: true },
]

export function ListaDeMateriais() {
  const { materiais } = useCadastros()
  return (
    <ListaDeCadastro
      recurso="materiais" titulo="Catálogo de materiais" rota={ROTA} rotuloNovo="Novo material" dicaDaBusca="Código, descrição, fabricante, modelo ou NCM"
      consultar={materiais.pagina} colunas={colunas} filtros={[{ campo: 'classificacao', rotulo: 'Categoria', opcoes: CLASSIFICACAO_MATERIAL }]}
      convite="Cadastre módulos, inversores, estruturas, cabos e o que mais a empresa usa nas obras."
    />
  )
}

const VAZIA: FichaMaterial = {
  codigo: '', descricao: '', classificacao: '', fabricante: '', modelo: '', unidade: 'un', ncm: '', especificacoes: '', estoqueMinimo: milesimos(0),
}

function FormularioMaterial({ inicial, existente, editavel, aoSalvar }: FormularioProps<FichaMaterial>) {
  const digitada = { ...inicial, estoqueMinimo: escreverDecimal(inicial.estoqueMinimo, 3, 0) }
  const { campo, enviando, falha, salvar, formulario } = useFicha(digitada, conferirMaterial, aoSalvar)
  return (
    <Formulario editavel={editavel} enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar alterações' : 'Cadastrar material'} aoEnviar={(evento) => void salvar(evento)}>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Identificação</legend>
        <CampoTexto rotulo="Descrição" autoComplete="off" maxLength={300} className="sm:col-span-2" {...campo('descricao')} />
        <CampoTexto rotulo="Código interno" autoComplete="off" maxLength={60} dica="O código que a empresa usa. Não pode se repetir." {...campo('codigo')} />
        <CampoSelecao rotulo="Categoria" formulario {...campo('classificacao')}>
          <option value="">Escolha</option>
          <Opcoes de={CLASSIFICACAO_MATERIAL} />
        </CampoSelecao>
        <CampoTexto rotulo="Fabricante" opcional autoComplete="off" maxLength={120} {...campo('fabricante')} />
        <CampoTexto rotulo="Modelo" opcional autoComplete="off" maxLength={120} {...campo('modelo')} />
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-3">
        <legend className="mb-4 font-semibold">Medida e fiscal</legend>
        <CampoSelecao rotulo="Unidade de medida" formulario {...campo('unidade')}><Opcoes de={UNIDADE_MEDIDA} /></CampoSelecao>
        <CampoTexto rotulo="Estoque mínimo" opcional inputMode="decimal" autoComplete="off" maxLength={20} dica="É só o limite do alerta, não o saldo." {...campo('estoqueMinimo')} />
        <CampoTexto rotulo="NCM" opcional inputMode="numeric" autoComplete="off" maxLength={12} dica="Oito números, como na nota fiscal." {...campo('ncm')} />
      </fieldset>
      <CampoArea rotulo="Especificações técnicas" opcional rows={5} maxLength={4000} dica="Potência, tensão, corrente, dimensões, garantia e certificações." {...campo('especificacoes')} />
    </Formulario>
  )
}

type NovoCodigo = Pick<CodigoNoFornecedor, 'fornecedorId' | 'codigo' | 'descricao'>
function conferirCodigo(valores: NovoCodigo): Conferencia<NovoCodigo> {
  const dados = { ...valores, codigo: valores.codigo.trim(), descricao: valores.descricao.trim() }
  const erros: Erros<NovoCodigo> = {}
  if (!dados.fornecedorId) erros.fornecedorId = 'Escolha o fornecedor.'
  if (!dados.codigo) erros.codigo = 'Informe o código.'
  return { dados, erros }
}

function AdicionarCodigo({ fornecedores, aoAdicionar }: { fornecedores: { id: string; nome: string }[]; aoAdicionar: (codigo: NovoCodigo) => Promise<void> }) {
  const { campo, enviando, falha, salvar, limpar, formulario } = useFicha({ fornecedorId: '', codigo: '', descricao: '' }, conferirCodigo, aoAdicionar)
  if (fornecedores.length === 0) return <p className="text-texto-suave">Para associar um código, cadastre antes um fornecedor.</p>
  return (
    <form ref={formulario} noValidate className="grid gap-4 sm:grid-cols-3" onSubmit={(evento) => void salvar(evento).then((gravou) => gravou && limpar())}>
      <CampoSelecao rotulo="Fornecedor" formulario {...campo('fornecedorId')}>
        <option value="">Escolha</option>
        {fornecedores.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
      </CampoSelecao>
      <CampoTexto rotulo="Código no fornecedor" autoComplete="off" maxLength={60} {...campo('codigo')} />
      <CampoTexto rotulo="Descrição no fornecedor" opcional autoComplete="off" maxLength={300} {...campo('descricao')} />
      <div className="space-y-4 sm:col-span-3">
        <BotaoEnvio enviando={enviando}>{enviando ? 'Associando…' : 'Associar código'}</BotaoEnvio>
        <AvisoDeFalha falha={falha} titulo="O código não foi associado">{falha === 'cadastro_repetido' && ' Este código do fornecedor já aponta para um material.'}</AvisoDeFalha>
      </div>
    </form>
  )
}

function LinhaDoCodigo({ item, removivel, aoRemover }: { item: CodigoNoFornecedor; removivel: boolean; aoRemover: () => Promise<void> }) {
  const { enviando, falha, enviar } = useEnvio()
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium break-words">{item.codigo}</p>
        <p className="break-words text-texto-suave">{[item.fornecedorNome, item.descricao].filter(Boolean).join(' · ')}</p>
      </div>
      {removivel && <Botao aria-disabled={enviando} aria-label={`Remover código ${item.codigo} de ${item.fornecedorNome}`} onClick={() => void enviar(aoRemover)}>{enviando ? 'Removendo…' : 'Remover'}</Botao>}
      {falha && <div className="w-full"><AvisoDeFalha falha={falha} titulo="O código não foi removido" /></div>}
    </li>
  )
}

function CodigosNosFornecedores({ materialId }: { materialId: string }) {
  const cadastros = useCadastros()
  const editavel = usePermissao()('criar', 'materiais_fornecedores')
  const [estado, recarregar] = useRecarregavel(useCallback(async () => {
    const [codigos, fornecedores] = await Promise.all([cadastros.codigosDoMaterial(materialId), editavel ? cadastros.opcoesDeFornecedor() : []])
    return { codigos, fornecedores }
  }, [cadastros, materialId, editavel]))
  return (
    <Cartao titulo="Códigos nos fornecedores" descricao="Como cada fornecedor chama este material. A futura leitura de notas usará esta associação.">
      <Consulta estado={estado}>
        {({ codigos, fornecedores }) => (
          <>
            {editavel && (
              <AdicionarCodigo fornecedores={fornecedores} aoAdicionar={async (codigo) => {
                await cadastros.adicionarCodigo(materialId, codigo)
                recarregar()
              }} />
            )}
            {codigos.length === 0 ? <EstadoVazio titulo="Nenhum código associado" /> : (
              <ul aria-label="Códigos associados" className="divide-y divide-borda">
                {codigos.map((item) => (
                  <LinhaDoCodigo key={item.id} item={item} removivel={editavel} aoRemover={async () => {
                    await cadastros.removerCodigo(item.id)
                    recarregar()
                  }} />
                ))}
              </ul>
            )}
          </>
        )}
      </Consulta>
    </Cartao>
  )
}

export function FichaDoMaterial() {
  const { materiais } = useCadastros()
  const pode = usePermissao()
  return (
    <FichaDeCadastro
      recurso="materiais" rota={ROTA} rotaDaLista="/estoque" tituloDaLista="Materiais e estoque" rotuloNovo="Novo material" descricaoNovo="Descrição, código interno e categoria são obrigatórios."
      vazia={VAZIA} titulo={(material) => material.descricao} repositorio={materiais} Formulario={FormularioMaterial}
      efeitoDeInativar="O material sai das listas e das novas escolhas. O histórico e os códigos associados continuam."
      complemento={(id) => (
        <>
          {pode('ler', 'pedidos_compra') && <ComprasDoMaterial materialId={id} />}
          {pode('ler', 'materiais_fornecedores') && <CodigosNosFornecedores materialId={id} />}
        </>
      )}
    />
  )
}

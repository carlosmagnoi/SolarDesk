import { useCallback } from 'react'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { GrupoOpcoes } from '@/components/ui/GrupoOpcoes'
import { Selo } from '@/components/ui/Selo'
import { conferirCliente, conferirInteracao } from '@/domain/calculations/cadastros'
import type { Cliente, FichaCliente, Interacao } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useFicha } from '@/hooks/useFicha'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { AUSENTE, formatarData, formatarDocumento, formatarDocumentoNaLista, formatarTelefone } from '@/lib/formatar'
import { hoje } from '@/lib/hoje'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { TIPO_CLIENTE, TIPO_INTERACAO } from '@/modules/rotulos'
import type { ServicoCadastros } from '@/services/cadastros'
import { CamposDeContato, CamposDeEndereco, Opcoes } from './campos'
import { FichaDeCadastro, Formulario, type FormularioProps } from './FichaDeCadastro'
import { type ColunaDaLista, ListaDeCadastro } from './ListaDeCadastro'

const ROTA = '/clientes'
type Linha = Awaited<ReturnType<ServicoCadastros['clientes']['pagina']>>['itens'][number]

const colunas: ColunaDaLista<Linha>[] = [
  { titulo: 'Cliente', celula: (linha) => linha.nome, ordem: 'nome' },
  { titulo: 'Tipo', celula: (linha) => TIPO_CLIENTE[linha.tipo], ordem: 'tipo' },
  { titulo: 'CPF ou CNPJ', celula: (linha) => <span className="whitespace-nowrap">{formatarDocumentoNaLista(linha.documento)}</span> },
  { titulo: 'Telefone', celula: (linha) => <span className="whitespace-nowrap">{formatarTelefone(linha.telefone)}</span> },
  { titulo: 'Município', celula: (linha) => `${linha.cidade}, ${linha.uf}`, ordem: 'cidade' },
]

export function ListaDeClientes() {
  const { clientes } = useCadastros()
  return (
    <ListaDeCadastro
      recurso="clientes" titulo="Carteira de clientes" rota={ROTA} rotuloNovo="Novo cliente" dicaDaBusca="Nome, documento, contato ou município"
      consultar={clientes.pagina} colunas={colunas} filtros={[{ campo: 'tipo', rotulo: 'Tipo', opcoes: TIPO_CLIENTE }]}
      convite="Cadastre quem contrata a empresa. Propostas, contratos e obras serão ligados ao cliente."
    />
  )
}

const VAZIA: FichaCliente = {
  tipo: 'pessoa_fisica', nome: '', nomeFantasia: '', documento: '', telefone: '', whatsapp: '', email: '', cep: '', endereco: '', cidade: '', uf: '', observacoes: '',
}
const TIPOS = (Object.keys(TIPO_CLIENTE) as Cliente['tipo'][]).map((valor) => ({ valor, rotulo: TIPO_CLIENTE[valor] }))
const comPontuacao = (ficha: FichaCliente): FichaCliente => ({ ...ficha, documento: ficha.documento && formatarDocumento(ficha.documento) })

function FormularioCliente({ inicial, existente, editavel, aoSalvar }: FormularioProps<FichaCliente>) {
  const { valores, definir, campo, enviando, falha, salvar, formulario } = useFicha(comPontuacao(inicial), conferirCliente, aoSalvar)
  const fisica = valores.tipo === 'pessoa_fisica'
  return (
    <Formulario editavel={editavel} enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar alterações' : 'Cadastrar cliente'} aoEnviar={(evento) => void salvar(evento)}>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Identificação</legend>
        <div className="flex sm:col-span-2"><GrupoOpcoes legenda="Tipo de cliente" opcoes={TIPOS} valor={valores.tipo} aoMudar={(tipo) => definir({ tipo, documento: '' })} /></div>
        <CampoTexto rotulo={fisica ? 'Nome completo' : 'Razão social'} autoComplete="off" maxLength={200} className="sm:col-span-2" {...campo('nome')} />
        {!fisica && <CampoTexto rotulo="Nome fantasia" opcional autoComplete="off" maxLength={200} {...campo('nomeFantasia')} />}
        <CampoTexto rotulo={fisica ? 'CPF' : 'CNPJ'} opcional autoComplete="off" maxLength={20} dica="Com ou sem pontuação. Não pode se repetir na empresa." {...campo('documento')} />
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Contato</legend>
        <CamposDeContato campo={campo} />
      </fieldset>
      <CamposDeEndereco campo={campo} obrigatorio />
      <CampoArea rotulo="Observações" opcional maxLength={2000} dica="Registre só o necessário para o atendimento. Evite dados sensíveis, como saúde ou religião." {...campo('observacoes')} />
    </Formulario>
  )
}

type NovaInteracao = Omit<Interacao, 'id'>

function Registrar({ aoRegistrar }: { aoRegistrar: (interacao: NovaInteracao) => Promise<void> }) {
  const inicial: NovaInteracao = { tipo: 'ligacao', ocorridoEm: hoje(), descricao: '' }
  const { campo, enviando, falha, salvar, limpar, formulario } = useFicha(inicial, (valores) => conferirInteracao(valores, hoje()), aoRegistrar)
  return (
    <form
      ref={formulario} noValidate className="mb-6 grid gap-4 border-b border-borda pb-6 sm:grid-cols-2"
      onSubmit={(evento) => void salvar(evento).then((gravou) => gravou && limpar())}
    >
      <CampoSelecao rotulo="Tipo de contato" formulario {...campo('tipo')}><Opcoes de={TIPO_INTERACAO} /></CampoSelecao>
      <CampoTexto rotulo="Data" type="date" max={hoje()} {...campo('ocorridoEm')} />
      <CampoArea rotulo="O que aconteceu" maxLength={1000} rows={2} className="sm:col-span-2" dica="Não pode ser editado depois. Para corrigir, acrescente outro registro." {...campo('descricao')} />
      <div className="space-y-4 sm:col-span-2">
        <BotaoEnvio enviando={enviando}>{enviando ? 'Registrando…' : 'Registrar contato'}</BotaoEnvio>
        <AvisoDeFalha falha={falha} titulo="O contato não foi registrado" />
      </div>
    </form>
  )
}

function Historico({ clienteId }: { clienteId: string }) {
  const cadastros = useCadastros()
  const pode = usePermissao()
  const [estado, recarregar] = useRecarregavel(useCallback(() => cadastros.interacoes(clienteId), [cadastros, clienteId]))
  return (
    <Cartao titulo="Histórico de relacionamento" descricao="Ligações, visitas e conversas com o cliente.">
      {pode('criar', 'interacoes_cliente') && (
        <Registrar aoRegistrar={async (interacao) => {
          await cadastros.registrarInteracao(clienteId, interacao)
          recarregar()
        }} />
      )}
      <Consulta estado={estado}>
        {(interacoes) => interacoes.length === 0 ? <EstadoVazio titulo="Nenhum contato registrado" /> : (
          <ol aria-label="Contatos com o cliente" className="divide-y divide-borda">
            {interacoes.map(({ id, tipo, descricao, ocorridoEm }) => (
              <li key={id} className="py-3 first:pt-0 last:pb-0">
                <p className="flex flex-wrap items-center gap-2"><Selo>{TIPO_INTERACAO[tipo]}</Selo><span className="text-texto-suave tabular-nums">{formatarData(ocorridoEm)}</span></p>
                <p className="mt-1 break-words whitespace-pre-line">{descricao || AUSENTE}</p>
              </li>
            ))}
          </ol>
        )}
      </Consulta>
    </Cartao>
  )
}

export function FichaDoCliente() {
  const { clientes } = useCadastros()
  const pode = usePermissao()
  return (
    <FichaDeCadastro
      recurso="clientes" rota={ROTA} tituloDaLista="Clientes" rotuloNovo="Novo cliente" descricaoNovo="Só nome, município e estado são obrigatórios."
      vazia={VAZIA} titulo={(cliente) => cliente.nome} repositorio={clientes} Formulario={FormularioCliente}
      efeitoDeInativar="O cliente sai das listas e das novas escolhas. As obras e o histórico dele continuam."
      complemento={(id) => pode('ler', 'interacoes_cliente') && <Historico clienteId={id} />}
    />
  )
}

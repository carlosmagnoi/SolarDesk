import { MapPin } from 'lucide-react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { Cartao } from '@/components/ui/Cartao'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { conferirObra, digitarObra } from '@/domain/calculations/obras'
import type { FichaObra } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useEnvio } from '@/hooks/useEnvio'
import { useFicha } from '@/hooks/useFicha'
import { hoje } from '@/lib/hoje'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import type { ServicoCadastros } from '@/services/cadastros'
import { CamposDeEndereco, Opcoes } from '../cadastros/campos'
import { Formulario } from '../cadastros/FichaDeCadastro'
import { TIPO_ESTRUTURA, TIPO_TELHADO } from '../rotulos'

type OpcoesDeObra = Awaited<ReturnType<ServicoCadastros['opcoesDeObra']>>

interface FormularioObraProps {
  inicial: FichaObra
  existente: boolean
  concluida: boolean
  opcoes: OpcoesDeObra
  aoSalvar: (ficha: FichaObra) => Promise<void>
}

const GRUPO = 'grid min-w-0 gap-4 sm:grid-cols-2'
const LEGENDA = 'mb-4 font-semibold'

export function FormularioObra({ inicial, existente, concluida, opcoes, aoSalvar }: FormularioObraProps) {
  const cadastros = useCadastros()
  const pode = usePermissao()
  const { valores, definir, campo, enviando, falha, salvar, formulario } = useFicha(digitarObra(inicial), (ficha) => conferirObra(ficha, hoje(), concluida), aoSalvar)
  const busca = useEnvio()
  // Inativos saem das novas escolhas (RN-22), mas quem já estava na obra continua nela.
  const clientes = opcoes.clientes.filter(({ id, ativo }) => ativo || id === inicial.clienteId)
  const escolhidas = [...inicial.equipe, inicial.responsavelTecnicoId, inicial.responsavelComercialId]
  const pessoas = opcoes.pessoas.filter(({ id, ativo }) => ativo || escolhidas.includes(id))
  const listaDePessoas = pessoas.map(({ id, nome, funcao, ativo }) => <option key={id} value={id}>{nome} · {funcao}{ativo ? '' : ' (inativo)'}</option>)

  const usarEnderecoDoCliente = () => busca.enviar(async () => {
    const cliente = await cadastros.clientes.obter(valores.clienteId)
    if (cliente) definir({ cep: cliente.cep, endereco: cliente.endereco, cidade: cliente.cidade, uf: cliente.uf })
  })
  const alternar = (id: string, marcada: boolean) =>
    definir({ equipe: marcada ? [...valores.equipe, id] : valores.equipe.filter((item) => item !== id) })

  if (clientes.length === 0) {
    return (
      <Aviso tom="alerta" titulo="Cadastre um cliente antes de abrir a obra">
        Toda obra pertence a um cliente.{' '}
        {pode('criar', 'clientes')
          ? <LinkInterno to="/clientes/novo" className="inline-flex min-h-11 items-center font-medium text-acao underline underline-offset-4 md:min-h-0">Cadastrar cliente</LinkInterno>
          : 'Peça a quem cuida do cadastro de clientes na empresa.'}
      </Aviso>
    )
  }
  return (
    <Cartao>
      <Formulario editavel enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar alterações' : 'Criar obra'} aoEnviar={(evento) => void salvar(evento)}>
        <fieldset className={GRUPO}>
          <legend className={LEGENDA}>Identificação</legend>
          <CampoTexto rotulo="Nome da obra" autoComplete="off" maxLength={200} className="sm:col-span-2" {...campo('nome')} />
          <CampoSelecao rotulo="Cliente" formulario className="sm:col-span-2" {...campo('clienteId')}>
            <option value="">Escolha</option>
            {clientes.map(({ id, nome, ativo }) => <option key={id} value={id}>{nome}{ativo ? '' : ' (inativo)'}</option>)}
          </CampoSelecao>
        </fieldset>

        <div className="space-y-4">
          <CamposDeEndereco campo={campo} obrigatorio titulo="Endereço da instalação" />
          {valores.clienteId && (
            <Botao aria-disabled={busca.enviando} onClick={() => void usarEnderecoDoCliente()}><MapPin aria-hidden className="size-4" />Usar o endereço do cliente</Botao>
          )}
          <AvisoDeFalha falha={busca.falha} titulo="O endereço do cliente não foi lido" />
        </div>

        <fieldset className={GRUPO}>
          <legend className={LEGENDA}>Prazos</legend>
          <CampoTexto rotulo="Data de início" type="date" {...campo('dataInicio')} />
          <CampoTexto rotulo="Previsão de conclusão" type="date" {...campo('dataPrevistaConclusao')} />
          {concluida
            ? <CampoTexto rotulo="Data de conclusão" type="date" max={hoje()} {...campo('dataConclusao')} />
            : <p className="text-xs text-texto-suave sm:col-span-2">A data efetiva de conclusão é pedida quando a obra chega à etapa Concluída.</p>}
        </fieldset>

        <fieldset className={GRUPO}>
          <legend className={LEGENDA}>Dados técnicos</legend>
          <CampoTexto rotulo="Potência do sistema (kWp)" inputMode="decimal" autoComplete="off" maxLength={14} dica="Com vírgula, como 5,85." {...campo('potenciaWp')} />
          <CampoTexto rotulo="Quantidade de módulos" opcional inputMode="numeric" autoComplete="off" maxLength={6} {...campo('modulos')} />
          <CampoTexto rotulo="Modelo do inversor" opcional autoComplete="off" maxLength={200} dica="Se houver mais de um, separe por vírgula." {...campo('inversorModelo')} />
          <CampoTexto rotulo="Quantidade de inversores" opcional inputMode="numeric" autoComplete="off" maxLength={6} {...campo('inversores')} />
          <CampoSelecao rotulo="Tipo de estrutura (opcional)" formulario {...campo('estrutura')}><option value="">Não informado</option><Opcoes de={TIPO_ESTRUTURA} /></CampoSelecao>
          <CampoSelecao rotulo="Tipo de telhado (opcional)" formulario {...campo('telhado')}><option value="">Não informado</option><Opcoes de={TIPO_TELHADO} /></CampoSelecao>
        </fieldset>

        <fieldset className={GRUPO}>
          <legend className={LEGENDA}>Responsáveis e equipe</legend>
          {pessoas.length === 0 ? (
            <p className="text-texto-suave sm:col-span-2">Ninguém foi cadastrado em Mão de obra ainda. Dá para salvar assim e escolher as pessoas depois.</p>
          ) : (
            <>
              <CampoSelecao rotulo="Responsável técnico (opcional)" formulario {...campo('responsavelTecnicoId')}><option value="">Não definido</option>{listaDePessoas}</CampoSelecao>
              <CampoSelecao rotulo="Responsável comercial (opcional)" formulario {...campo('responsavelComercialId')}><option value="">Não definido</option>{listaDePessoas}</CampoSelecao>
              <fieldset className="min-w-0 sm:col-span-2">
                <legend className="mb-1.5 font-medium">Equipe<span className="font-normal text-texto-suave"> (opcional)</span></legend>
                <div className="grid max-h-72 overflow-y-auto rounded-lg border border-borda p-1 sm:grid-cols-2">
                  {pessoas.map(({ id, nome, funcao, ativo }) => (
                    <label key={id} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-superficie-2">
                      <input type="checkbox" className="size-5 shrink-0 accent-acao" checked={valores.equipe.includes(id)} onChange={(evento) => alternar(id, evento.target.checked)} />
                      <span className="min-w-0 truncate">{nome}<span className="text-texto-suave"> · {funcao}{ativo ? '' : ' (inativo)'}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </fieldset>

        <fieldset className={GRUPO}>
          <legend className={LEGENDA}>Valores</legend>
          <CampoTexto rotulo="Valor do contrato (R$)" opcional inputMode="decimal" autoComplete="off" maxLength={20} {...campo('valorContrato')} />
          <CampoTexto rotulo="Custo inicialmente estimado (R$)" opcional inputMode="decimal" autoComplete="off" maxLength={20} dica="É o orçamento da obra até existir um orçamento por itens." {...campo('custoEstimado')} />
        </fieldset>

        <CampoArea rotulo="Observações" opcional maxLength={2000} dica="Todos que veem a obra leem este campo. Evite valores e dados sensíveis." {...campo('observacoes')} />
      </Formulario>
    </Cartao>
  )
}

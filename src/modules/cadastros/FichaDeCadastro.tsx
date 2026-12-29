import { ArrowLeft } from 'lucide-react'
import { type ComponentType, type FormEvent, type ReactNode, type RefObject, useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import type { RecursoCadastro } from '@/domain/calculations/cadastros'
import type { Registro } from '@/domain/types'
import { useEndereco } from '@/hooks/ambiente'
import { usePermissao } from '@/hooks/permissao'
import { useEnvio } from '@/hooks/useEnvio'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import type { Falha } from '@/services/falhas'

export interface FormularioProps<F> {
  inicial: F
  /** A ficha já existe: alguns campos deixam de poder mudar. */
  existente: boolean
  editavel: boolean
  aoSalvar: (ficha: F) => Promise<void>
}

interface FichaDeCadastroProps<F> {
  recurso: RecursoCadastro
  rota: string
  /** Onde a lista aparece, quando não é na própria `rota`. */
  rotaDaLista?: string
  tituloDaLista: string
  rotuloNovo: string
  descricaoNovo: string
  vazia: F
  titulo: (ficha: F) => string
  /** O que muda ao inativar, para a confirmação. */
  efeitoDeInativar: string
  /** Deve ser estável. */
  repositorio: {
    obter(id: string): Promise<Registro<F> | null>
    criar(ficha: F): Promise<string>
    atualizar(id: string, ficha: F): Promise<void>
    alterarSituacao(id: string, ativo: boolean): Promise<void>
  }
  Formulario: ComponentType<FormularioProps<F>>
  /** Partes que só existem depois de criado o registro. */
  complemento?: (id: string) => ReactNode
}

/** Corpo comum dos formulários: em leitura, os campos ficam bloqueados e o botão não aparece. */
export function Formulario({ editavel, enviando, falha, rotulo, formulario, aoEnviar, children }: {
  editavel: boolean
  enviando: boolean
  falha: Falha | null
  rotulo: string
  formulario: RefObject<HTMLFormElement | null>
  aoEnviar: (evento: FormEvent) => void
  children: ReactNode
}) {
  return (
    <form ref={formulario} noValidate onSubmit={aoEnviar}>
      <fieldset disabled={!editavel} className="min-w-0 space-y-8">{children}</fieldset>
      <div className="mt-6 space-y-4 empty:hidden">
        <AvisoDeFalha falha={falha} titulo="Os dados não foram gravados" />
        {editavel && <BotaoEnvio enviando={enviando} className="max-sm:w-full">{enviando ? 'Salvando…' : rotulo}</BotaoEnvio>}
      </div>
    </form>
  )
}

function Situacao({ ativo, efeito, alterar }: { ativo: boolean; efeito: string; alterar: () => Promise<void> }) {
  const [confirmando, setConfirmando] = useState(false)
  const { enviando, falha, enviar } = useEnvio()
  const executar = async () => {
    if (await enviar(alterar)) setConfirmando(false)
  }
  return (
    <Cartao titulo={ativo ? 'Inativar' : 'Reativar'} descricao={ativo ? efeito : 'O registro volta a aparecer nas listas e nas escolhas.'}>
      <div className="flex flex-wrap items-center gap-3">
        {!ativo ? <BotaoEnvio type="button" enviando={enviando} onClick={() => void executar()}>Reativar</BotaoEnvio>
          : !confirmando ? <Botao onClick={() => setConfirmando(true)}>Inativar</Botao> : (
            <>
              <p role="status" className="font-medium">Confirma a inativação?</p>
              <BotaoEnvio type="button" enviando={enviando} autoFocus onClick={() => void executar()}>Confirmar</BotaoEnvio>
              <Botao variante="discreto" onClick={() => setConfirmando(false)}>Cancelar</Botao>
            </>
          )}
      </div>
      <div className="mt-4 empty:hidden"><AvisoDeFalha falha={falha} titulo="A situação não foi alterada" /></div>
    </Cartao>
  )
}

/** Página de um registro: criação, consulta, edição e inativação. Sem exclusão, para o histórico não se perder (RN-22). */
export function FichaDeCadastro<F extends object>({
  recurso, rota, rotaDaLista = rota, tituloDaLista, rotuloNovo, descricaoNovo, vazia, titulo, efeitoDeInativar, repositorio, Formulario: Campos, complemento,
}: FichaDeCadastroProps<F>) {
  const { registroId } = useParams()
  const pode = usePermissao()
  const navegar = useNavigate()
  const endereco = useEndereco()
  const recemCriado = (useLocation().state as { criado?: boolean } | null)?.criado
  const [mensagem, setMensagem] = useState(recemCriado ? 'Cadastro criado' : null)
  // Consome o aviso: ao recarregar a página ele não deve reaparecer.
  useEffect(() => {
    if (recemCriado) void navegar('.', { replace: true, state: null, preventScrollReset: true })
  }, [recemCriado, navegar])
  const [estado, recarregar] = useRecarregavel(useCallback(async () => (registroId ? repositorio.obter(registroId) : null), [repositorio, registroId]))

  const voltar = (
    <LinkInterno to={rotaDaLista} className="inline-flex min-h-11 md:min-h-10 items-center gap-2 font-medium text-acao underline-offset-4 hover:underline">
      <ArrowLeft aria-hidden className="size-4" />{tituloDaLista}
    </LinkInterno>
  )
  if (!pode(registroId ? 'ler' : 'criar', recurso)) {
    return (
      <div className="space-y-4 md:space-y-6">
        {voltar}
        <CabecalhoPagina titulo={registroId ? tituloDaLista : rotuloNovo} descricao="Este cadastro não faz parte do seu perfil nesta empresa." />
        <Cartao><EstadoVazio titulo="Sem acesso">Quem administra a empresa pode alterar o seu perfil em Configurações.</EstadoVazio></Cartao>
      </div>
    )
  }

  if (!registroId) {
    const criar = async (ficha: F) => {
      const id = await repositorio.criar(ficha)
      await navegar(endereco(`${rota}/${id}`), { replace: true, state: { criado: true } })
    }
    return (
      <div className="space-y-4 md:space-y-6">
        {voltar}
        <CabecalhoPagina titulo={rotuloNovo} descricao={descricaoNovo} />
        <Cartao><Campos inicial={vazia} existente={false} editavel aoSalvar={criar} /></Cartao>
      </div>
    )
  }

  const editavel = pode('atualizar', recurso)
  const concluir = (texto: string) => {
    setMensagem(texto)
    recarregar()
  }
  return (
    <div className="space-y-4 md:space-y-6">
      {voltar}
      <Consulta estado={estado}>
        {(registro) => !registro ? (
          <>
            <CabecalhoPagina titulo="Registro não encontrado" descricao="Ele não existe nesta empresa, ou o endereço está incompleto." />
          </>
        ) : (
          <>
            <CabecalhoPagina
              titulo={titulo(registro)} descricao={editavel ? 'As alterações ficam registradas na auditoria.' : 'Seu perfil permite só consultar.'}
              acoes={registro.ativo ? <Selo tom="positivo">Ativo</Selo> : <Selo>Inativo</Selo>}
            />
            {mensagem && <Aviso key={mensagem} tom="positivo" titulo={mensagem} anunciar />}
            <Cartao>
              <Campos
                inicial={registro} existente editavel={editavel}
                aoSalvar={async (ficha) => {
                  setMensagem(null)
                  await repositorio.atualizar(registro.id, ficha)
                  concluir('Alterações salvas')
                }}
              />
            </Cartao>
            {complemento?.(registro.id)}
            {editavel && (
              <Situacao
                key={String(registro.ativo)} ativo={registro.ativo} efeito={efeitoDeInativar}
                alterar={async () => {
                  setMensagem(null)
                  await repositorio.alterarSituacao(registro.id, !registro.ativo)
                  concluir(registro.ativo ? 'Cadastro inativado' : 'Cadastro reativado')
                }}
              />
            )}
          </>
        )}
      </Consulta>
    </div>
  )
}

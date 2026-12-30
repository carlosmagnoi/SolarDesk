import { ArrowLeft, FileUp, LoaderCircle } from 'lucide-react'
import { type ChangeEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { conferirDecisao } from '@/domain/calculations/notas'
import type { ConfirmacaoDaNota, PreviaDaNota } from '@/domain/types'
import { useEndereco } from '@/hooks/ambiente'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { useEnvio } from '@/hooks/useEnvio'
import { useFicha } from '@/hooks/useFicha'
import { formatarDocumento } from '@/lib/formatar'
import { AvisoDeFalha } from '../acesso/AvisoDeFalha'
import { Opcoes } from '../cadastros/campos'
import { SEGMENTO_FORNECEDOR } from '../rotulos'
import { CamposDeDestino } from './CamposDeDestino'
import { AvisosDaNota, ConteudoDaNota } from './ConteudoDaNota'

const LINK = 'font-medium text-acao underline underline-offset-4'

export const VoltarAsNotas = () => (
  <LinkInterno to="/notas-fiscais" className="inline-flex min-h-11 items-center gap-2 font-medium text-acao underline-offset-4 hover:underline md:min-h-10">
    <ArrowLeft aria-hidden className="size-4" />Notas fiscais
  </LinkInterno>
)

function Pagina({ titulo, descricao, acoes, children }: { titulo: string; descricao: string; acoes?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-4 md:space-y-6">
      <VoltarAsNotas />
      <CabecalhoPagina titulo={titulo} descricao={descricao} acoes={acoes} />
      {children}
    </div>
  )
}

function EscolhaDoArquivo({ lendo, aoEscolher }: { lendo: string | null; aoEscolher: (arquivo: File) => void }) {
  const entrada = useRef<HTMLInputElement>(null)
  const escolher = (evento: ChangeEvent<HTMLInputElement>) => {
    const arquivo = evento.target.files?.[0]
    // Permite escolher de novo o mesmo arquivo depois de uma recusa.
    evento.target.value = ''
    if (arquivo) aoEscolher(arquivo)
  }
  return (
    <Cartao titulo="Arquivo da nota" descricao="O XML da NF-e, modelo 55, que o fornecedor envia por e-mail. Um arquivo por vez, de até 1 MB.">
      <input ref={entrada} type="file" accept=".xml,text/xml,application/xml" aria-label="Arquivo XML da nota" className="sr-only" tabIndex={-1} onChange={escolher} />
      <BotaoEnvio type="button" enviando={lendo !== null} className="max-sm:w-full" onClick={() => entrada.current?.click()}>
        {lendo === null && <FileUp aria-hidden className="size-4" />}{lendo === null ? 'Escolher XML' : 'Lendo o arquivo…'}
      </BotaoEnvio>
      <div role="status" className="mt-4 empty:hidden">
        {lendo !== null && (
          <p className="flex gap-3 text-texto-suave">
            <LoaderCircle aria-hidden className="mt-0.5 size-4 shrink-0 animate-spin" />
            <span className="min-w-0"><span className="break-all">Lendo {lendo}.</span> Se o servidor estava em repouso, a primeira leitura leva cerca de um minuto.</span>
          </p>
        )}
      </div>
    </Cartao>
  )
}

/** Evita um segundo cadastro do mesmo fornecedor. Os nomes são só uma sugestão: a pessoa decide (RN-25). */
function JaCadastrado({ emitente, aoReconhecer }: { emitente: PreviaDaNota['nota']['emitente']; aoReconhecer: () => Promise<void> }) {
  const { notas } = useCadastros()
  const parecidos = useConsulta(useCallback(() => notas.fornecedoresParecidos(emitente), [notas, emitente]))
  const { enviando, falha, enviar } = useEnvio()
  const { documento } = emitente
  if (parecidos.status !== 'sucesso' || parecidos.dados.length === 0 || !documento) {
    return parecidos.status === 'carregando' ? <p className="mt-4 text-texto-suave">Procurando cadastros parecidos sem CNPJ…</p> : (
      <p className="mt-4 text-texto-suave">
        Se ele já está cadastrado sem CNPJ, com outro nome, <LinkInterno to="/compras" className={LINK}>complete o cadastro</LinkInterno> antes, para não criar outro.
      </p>
    )
  }
  const tipo = documento.length === 11 ? 'CPF' : 'CNPJ'
  return (
    <div className="mt-4 border-t border-borda pt-4">
      <p className="font-medium">Ele já está cadastrado, sem CNPJ?</p>
      <p className="text-texto-suave">Se for um destes, o {tipo} da nota é gravado no cadastro dele, e nenhum outro é criado.</p>
      <ul aria-label="Cadastros parecidos" className="mt-2 divide-y divide-borda">
        {parecidos.dados.map(({ id, nome, ativo }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="min-w-0 flex-1 basis-48 wrap-anywhere">{nome}{!ativo && ' (inativo)'}</span>
            <Botao aria-disabled={enviando} aria-label={`Usar ${nome} e completar o ${tipo}`} className="max-sm:w-full" onClick={() => void enviar(async () => {
              await notas.completarFornecedor(id, documento)
              await aoReconhecer()
            })}>{enviando ? 'Gravando…' : `Usar este e completar o ${tipo}`}</Botao>
          </li>
        ))}
      </ul>
      <AvisoDeFalha falha={falha} titulo="O cadastro não foi usado" />
    </div>
  )
}

function Fornecedor({ previa: { nota: { emitente }, fornecedor }, aoReconhecer, children }: { previa: PreviaDaNota; aoReconhecer: () => Promise<void>; children: ReactNode }) {
  const quem = `${emitente.nome}${emitente.documento ? `, ${formatarDocumento(emitente.documento)}` : ''}`
  if (fornecedor) {
    return (
      <Cartao titulo="Fornecedor" descricao="Reconhecido pelo documento do emitente.">
        <LinkInterno to={`/compras/fornecedores/${fornecedor.id}`} className={`inline-flex min-h-11 items-center ${LINK} md:min-h-0`}>{fornecedor.nome}</LinkInterno>
      </Cartao>
    )
  }
  return (
    <Cartao titulo="Fornecedor novo" descricao="O documento do emitente ainda não está nos seus fornecedores.">
      <p className="mb-4 font-medium">{quem}</p>
      {children}
      <JaCadastrado emitente={emitente} aoReconhecer={aoReconhecer} />
    </Cartao>
  )
}

function Conferencia({ previa, aoReconhecer, aoConfirmar, aoTrocar }: { previa: PreviaDaNota; aoReconhecer: () => Promise<void>; aoConfirmar: (decisao: ConfirmacaoDaNota) => Promise<void>; aoTrocar: () => void }) {
  const { campo, valores, definir, enviando, falha, salvar, formulario } = useFicha(
    { destinacao: '' as const, obraId: '', segmento: '' as const } as Parameters<typeof conferirDecisao>[0],
    (digitada) => conferirDecisao(digitada, previa.fornecedor === null), aoConfirmar,
  )
  return (
    <form ref={formulario} noValidate onSubmit={(evento) => void salvar(evento)} className="space-y-4 md:space-y-6">
      <Fornecedor previa={previa} aoReconhecer={aoReconhecer}>
        <CampoSelecao rotulo="Categoria de fornecimento" formulario className="sm:max-w-sm" dica="Ao confirmar a importação, ele é cadastrado com os dados da nota." {...campo('segmento')}>
          <option value="">Escolha</option>
          <Opcoes de={SEGMENTO_FORNECEDOR} />
        </CampoSelecao>
      </Fornecedor>
      <Cartao titulo="Destinação">
        <CamposDeDestino valor={valores} aoMudar={definir} erros={{ destinacao: campo('destinacao').erro, obraId: campo('obraId').erro }} />
      </Cartao>
      <Aviso titulo="O que a importação faz">
        Guarda o documento, os produtos, os tributos e o XML original. Não dá entrada no estoque, não gera conta a pagar e não lança custo em nenhuma obra. O SolarDesk também não consultou a SEFAZ: ele não confirma se a nota é autêntica nem se foi cancelada depois.
      </Aviso>
      <AvisoDeFalha falha={falha} titulo="A nota não foi importada" />
      <div className="flex flex-wrap gap-3 max-sm:flex-col">
        <BotaoEnvio enviando={enviando}>{enviando ? 'Importando…' : previa.fornecedor ? 'Confirmar importação' : 'Cadastrar fornecedor e importar'}</BotaoEnvio>
        <Botao variante="discreto" disabled={enviando} onClick={aoTrocar}>Escolher outro arquivo</Botao>
      </div>
    </form>
  )
}

/** Escolha do arquivo, prévia e confirmação. Nada é gravado antes da confirmação. */
export function ImportarNota() {
  const { notas } = useCadastros()
  const pode = usePermissao()
  const navegar = useNavigate()
  const endereco = useEndereco()
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previa, setPrevia] = useState<PreviaDaNota | null>(null)
  const { falha, enviar } = useEnvio()
  // A prévia substitui a escolha do arquivo: a leitura recomeça do alto da página.
  const lida = previa !== null
  useEffect(() => { if (lida) window.scrollTo(0, 0) }, [lida])

  if (!pode('criar', 'notas_fiscais')) {
    return (
      <Pagina titulo="Importar nota fiscal" descricao="A importação não faz parte do seu perfil nesta empresa.">
        <Cartao><EstadoVazio titulo="Sem acesso">Quem administra a empresa pode alterar o seu perfil em Configurações.</EstadoVazio></Cartao>
      </Pagina>
    )
  }

  const escolher = async (escolhido: File) => {
    setArquivo(escolhido)
    if (!(await enviar(async () => setPrevia(await notas.analisar(escolhido))))) setArquivo(null)
  }
  const recomecar = () => {
    setPrevia(null)
    setArquivo(null)
  }

  if (!previa || !arquivo) {
    return (
      <Pagina titulo="Importar nota fiscal" descricao="Os dados do arquivo aparecem para conferência antes de qualquer gravação.">
        <EscolhaDoArquivo lendo={arquivo?.name ?? null} aoEscolher={(escolhido) => void escolher(escolhido)} />
        <AvisoDeFalha falha={falha} titulo="O arquivo não foi lido" />
      </Pagina>
    )
  }
  const { nota, notaExistente } = previa
  return (
    <Pagina titulo={`Conferir nota ${nota.numero}`} descricao={`${nota.emitente.nome} · Ainda não foi gravada`}>
      {notaExistente && (
        <Aviso tom="alerta" titulo="Esta nota já foi importada" anunciar>
          A chave de acesso é a mesma, então ela não entra de novo. <LinkInterno to={`/notas-fiscais/${notaExistente}`} className={LINK}>Abrir a nota gravada</LinkInterno>
        </Aviso>
      )}
      <AvisosDaNota avisos={nota.avisos} />
      <ConteudoDaNota {...previa} />
      {notaExistente ? <Botao onClick={recomecar}>Escolher outro arquivo</Botao> : (
        <Conferencia
          previa={previa} aoTrocar={recomecar}
          // A API lê de novo e reconhece o fornecedor pelo documento recém-gravado.
          aoReconhecer={async () => setPrevia(await notas.analisar(arquivo))}
          aoConfirmar={async (decisao) => {
            const { id, repetida } = await notas.confirmar(arquivo, decisao)
            await navegar(endereco(`/notas-fiscais/${id}`), { replace: true, state: { mensagem: repetida ? 'Esta nota já estava importada' : 'Nota importada' } })
          }}
        />
      )}
    </Pagina>
  )
}

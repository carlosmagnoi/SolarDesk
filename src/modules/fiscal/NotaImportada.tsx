import { Download } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { conferirDecisao } from '@/domain/calculations/notas'
import type { DestinoDaNota, NotaImportada as Nota } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useEnvio } from '@/hooks/useEnvio'
import { useFicha } from '@/hooks/useFicha'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { formatarData, formatarMomento } from '@/lib/formatar'
import { baixarArquivo } from '@/lib/baixarArquivo'
import { AvisoDeFalha } from '../acesso/AvisoDeFalha'
import { DESTINACAO_DA_COMPRA } from '../rotulos'
import { CamposDeDestino } from './CamposDeDestino'
import { AvisosDaNota, ConteudoDaNota } from './ConteudoDaNota'
import { VoltarAsNotas } from './ImportarNota'

const LINK = 'inline-flex min-h-11 items-center font-medium text-acao underline-offset-4 hover:underline md:min-h-0'

function FormularioDeDestino({ nota, aoSalvar, aoCancelar }: { nota: Nota; aoSalvar: (destino: DestinoDaNota) => Promise<void>; aoCancelar: () => void }) {
  const { campo, valores, definir, enviando, falha, salvar, formulario } = useFicha(
    { destinacao: nota.destinacao, obraId: nota.obraId ?? '', segmento: '' } as Parameters<typeof conferirDecisao>[0],
    (digitada) => conferirDecisao(digitada, false), aoSalvar,
  )
  return (
    <form ref={formulario} noValidate onSubmit={(evento) => void salvar(evento)} className="space-y-4">
      <CamposDeDestino valor={valores} aoMudar={definir} erros={{ destinacao: campo('destinacao').erro, obraId: campo('obraId').erro }} />
      <AvisoDeFalha falha={falha} titulo="A destinação não foi alterada" />
      <div className="flex flex-wrap gap-3">
        <BotaoEnvio enviando={enviando}>{enviando ? 'Salvando…' : 'Salvar destinação'}</BotaoEnvio>
        <Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao>
      </div>
    </form>
  )
}

function Destino({ nota, editavel, aoSalvar }: { nota: Nota; editavel: boolean; aoSalvar: (destino: DestinoDaNota) => Promise<void> }) {
  const [editando, setEditando] = useState(false)
  return (
    <Cartao
      titulo="Destinação" descricao="Registra para que foi a compra. Não movimenta estoque, contas ou custos."
      acoes={editavel && !editando && <Botao onClick={() => setEditando(true)}>Corrigir</Botao>}
    >
      {editando ? (
        <FormularioDeDestino
          nota={nota} aoCancelar={() => setEditando(false)}
          aoSalvar={async (destino) => { await aoSalvar(destino); setEditando(false) }}
        />
      ) : (
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-xs text-texto-suave">Para</dt><dd className="font-medium">{DESTINACAO_DA_COMPRA[nota.destinacao]}</dd></div>
          <div><dt className="text-xs text-texto-suave">Obra</dt><dd>{nota.obra ? <LinkInterno to={`/obras/${nota.obra.id}`} className={LINK}>{nota.obra.codigo} · {nota.obra.nome}</LinkInterno> : 'Sem obra'}</dd></div>
          <div><dt className="text-xs text-texto-suave">Fornecedor</dt><dd><LinkInterno to={`/compras/fornecedores/${nota.fornecedor.id}`} className={LINK}>{nota.fornecedor.nome}</LinkInterno></dd></div>
          <div><dt className="text-xs text-texto-suave">Pedido de compra</dt><dd>{nota.pedido ? <LinkInterno to={`/compras/pedidos/${nota.pedido.id}`} className={LINK}>{nota.pedido.numero}</LinkInterno> : 'Sem pedido. O vínculo é feito na página do pedido.'}</dd></div>
        </dl>
      )}
    </Cartao>
  )
}

export function NotaImportada() {
  const { notaId = '' } = useParams()
  const { notas } = useCadastros()
  const pode = usePermissao()
  const navegar = useNavigate()
  const recebida = (useLocation().state as { mensagem?: string } | null)?.mensagem
  const [mensagem, setMensagem] = useState(recebida ?? null)
  // Consome o aviso: ao recarregar a página ele não deve reaparecer.
  useEffect(() => {
    if (recebida) void navegar('.', { replace: true, state: null, preventScrollReset: true })
  }, [recebida, navegar])
  const [estado, recarregar] = useRecarregavel(useCallback(() => notas.obter(notaId), [notas, notaId]))
  const baixar = useEnvio()

  return (
    <div className="space-y-4 md:space-y-6">
      <VoltarAsNotas />
      <Consulta estado={estado}>
        {(gravada) => !gravada ? <CabecalhoPagina titulo="Nota não encontrada" descricao="Ela não existe nesta empresa, ou o seu perfil não pode vê-la." /> : (
          <>
            <CabecalhoPagina
              titulo={`Nota ${gravada.nota.numero}`} descricao={`${gravada.nota.emitente.nome} · Emitida em ${formatarData(gravada.nota.emissao)} · Importada em ${formatarMomento(gravada.importadaEm)}`}
              acoes={
                <BotaoEnvio
                  type="button" variante="secundario" enviando={baixar.enviando}
                  onClick={() => void baixar.enviar(async () => {
                    const conteudo = await notas.arquivo(gravada.id)
                    if (conteudo) baixarArquivo(conteudo, `${gravada.nota.chave}.xml`)
                  })}
                >
                  {!baixar.enviando && <Download aria-hidden className="size-4" />}Baixar XML
                </BotaoEnvio>
              }
            />
            {mensagem && <Aviso key={mensagem} tom="positivo" titulo={mensagem} anunciar />}
            <AvisoDeFalha falha={baixar.falha} titulo="O arquivo não foi baixado" />
            <AvisosDaNota avisos={gravada.nota.avisos} />
            <Destino
              nota={gravada} editavel={pode('atualizar', 'notas_fiscais')}
              aoSalvar={async (destino) => {
                setMensagem(null)
                await notas.destinar(gravada.id, { destinacao: destino.destinacao, obraId: destino.obraId })
                setMensagem('Destinação corrigida')
                recarregar()
              }}
            />
            <ConteudoDaNota {...gravada} />
          </>
        )}
      </Consulta>
    </div>
  )
}

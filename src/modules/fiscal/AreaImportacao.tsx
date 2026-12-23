import { FileUp } from 'lucide-react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { useAmbiente } from '@/hooks/ambiente'

/** Apenas a estrutura visual: não recebe arquivos nesta fase. */
export function AreaImportacao() {
  const demo = useAmbiente().tipo === 'demo'
  return (
    <Cartao titulo="Importar documentos">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-borda bg-superficie-2 px-6 py-8 text-center">
          <FileUp aria-hidden className="size-6 text-texto-suave" />
          <p className="text-texto-suave">XML, PDF ou imagem da nota</p>
          <Botao disabled aria-describedby="importacao-indisponivel">Selecionar arquivos</Botao>
        </div>
        <div id="importacao-indisponivel">
          <Aviso tom="alerta" titulo="A leitura automática ainda não está implementada">
            <p>
              Esta área mostra onde os arquivos serão recebidos. Nenhum arquivo é enviado, lido ou armazenado.
              {demo && ' Os documentos abaixo são fictícios e fazem parte da demonstração.'}
            </p>
            <p className="mt-2">A leitura de XML, PDF e imagem está prevista para a fase 4.</p>
          </Aviso>
        </div>
      </div>
    </Cartao>
  )
}

import { Camera, FileCode, FileText } from 'lucide-react'
import { Aviso } from '@/components/ui/Aviso'
import { Cartao } from '@/components/ui/Cartao'
import { Selo } from '@/components/ui/Selo'

const FORMAS = [
  { icone: FileCode, titulo: 'Arquivo XML', texto: 'O documento oficial da NF-e. Já funciona na sua empresa.', selo: 'Só na empresa' },
  { icone: FileText, titulo: 'Arquivo PDF', texto: 'DANFE ou nota de serviço, com revisão humana.', selo: 'Em breve' },
  { icone: Camera, titulo: 'Foto da nota', texto: 'Pela câmera do celular, com revisão humana.', selo: 'Em breve' },
]

/** Só na demonstração, que não recebe arquivos. A importação real fica em `ImportarNota`. */
export function AreaImportacao() {
  return (
    <Cartao titulo="Importar notas fiscais">
      <Aviso tom="alerta" titulo="A demonstração não recebe arquivos">
        Nada é enviado, lido ou armazenado aqui. A importação por XML funciona dentro da sua empresa; PDF e foto ainda serão desenvolvidos.
      </Aviso>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {FORMAS.map(({ icone: Icone, titulo, texto, selo }) => (
          <li key={titulo}>
            <button type="button" disabled className="flex h-full w-full items-start gap-3 rounded-xl border border-dashed border-borda bg-superficie-2 p-4 text-left disabled:cursor-not-allowed">
              <Icone aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-suave" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{titulo}</span><Selo>{selo}</Selo></span>
                <span className="mt-1 block text-texto-suave">{texto}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}

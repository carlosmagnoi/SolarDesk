import { useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { Selo } from '@/components/ui/Selo'
import type { MotivoFalha, ResultadoVerificacao } from '@/services/conexao'

export type ResultadoDoTeste =
  | { situacao: 'configuracao_invalida'; motivo: MotivoFalha }
  | { situacao: 'conectado' | 'parcial' | 'falha'; endereco: string; verificacoes: { nome: string; resultado: ResultadoVerificacao }[] }

interface Props {
  titulo: string
  descricao: string
  /** Texto do botão antes do primeiro teste e depois dele. */
  rotulos: { testar: string; repetir: string }
  falhas: Record<MotivoFalha, string>
  /** Falhas viram resultado; não pode rejeitar. */
  testar: () => Promise<ResultadoDoTeste>
}

const SITUACOES = {
  conectado: { tom: 'positivo', texto: 'Conectado' },
  parcial: { tom: 'alerta', texto: 'Conexão parcial' },
  falha: { tom: 'critico', texto: 'Sem conexão' },
} as const

function Resultado({ resultado, falhas }: { resultado: ResultadoDoTeste; falhas: Props['falhas'] }) {
  if (resultado.situacao === 'configuracao_invalida') {
    return <Aviso tom="alerta" titulo="A conexão não está configurada corretamente">{falhas[resultado.motivo]}</Aviso>
  }
  const { tom, texto } = SITUACOES[resultado.situacao]
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-2">
        <Selo tom={tom}>{texto}</Selo>
        <span className="min-w-0 break-all text-texto-suave">{resultado.endereco}</span>
      </p>
      <dl className="space-y-3">
        {resultado.verificacoes.map(({ nome, resultado: item }) => (
          <div key={nome} className="border-t border-borda pt-3">
            <dt className="flex flex-wrap items-center justify-between gap-2 font-medium">
              {nome}
              <Selo tom={item.ok ? 'positivo' : 'critico'}>{item.ok ? `Respondeu em ${item.duracaoMs} ms` : 'Falhou'}</Selo>
            </dt>
            {!item.ok && (
              <dd className="mt-1 break-words text-texto-suave">{falhas[item.motivo]}{item.detalhe && ` Código: ${item.detalhe}.`}</dd>
            )}
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Cartão que testa uma conexão quando a pessoa pede e mostra cada verificação. */
export function TesteDeConexao({ titulo, descricao, rotulos, falhas, testar }: Props) {
  const [testando, setTestando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoDoTeste | null>(null)

  const aoTestar = async () => {
    if (testando) return
    setTestando(true)
    setResultado(null)
    setResultado(await testar())
    setTestando(false)
  }

  return (
    <Cartao titulo={titulo} descricao={descricao}>
      {/* aria-disabled, e não disabled: o botão mantém o foco do teclado durante o teste. */}
      <Botao aria-disabled={testando} className="aria-disabled:cursor-wait aria-disabled:opacity-60" onClick={aoTestar}>
        {testando ? 'Testando conexão…' : resultado ? rotulos.repetir : rotulos.testar}
      </Botao>
      <div aria-live="polite" className="mt-4 empty:hidden">{resultado && <Resultado resultado={resultado} falhas={falhas} />}</div>
    </Cartao>
  )
}

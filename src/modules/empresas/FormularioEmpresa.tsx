import { type ChangeEvent, type FormEvent, useRef, useState } from 'react'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { type ErrosEmpresa, normalizarEmpresa, validarEmpresa } from '@/domain/calculations/acesso'
import type { DadosEmpresa, RegimeTributario } from '@/domain/types'
import { useEnvio } from '@/hooks/useEnvio'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { REGIME_TRIBUTARIO } from '@/modules/rotulos'

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS',
  'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]

interface Props {
  inicial: DadosEmpresa
  rotulo: string
  rotuloEnviando: string
  aoEnviar: (dados: DadosEmpresa) => Promise<void>
}

export function FormularioEmpresa({ inicial, rotulo, rotuloEnviando, aoEnviar }: Props) {
  const [dados, setDados] = useState(inicial)
  const [erros, setErros] = useState<ErrosEmpresa>({})
  const { enviando, falha, enviar } = useEnvio()
  const formulario = useRef<HTMLFormElement>(null)

  const mudar = (campo: keyof DadosEmpresa) => (evento: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setDados({ ...dados, [campo]: evento.target.value })
    setErros({ ...erros, [campo]: undefined })
  }
  const campo = (nome: keyof DadosEmpresa) => ({ name: nome, value: dados[nome], onChange: mudar(nome), erro: erros[nome] })

  const salvar = (evento: FormEvent) => {
    evento.preventDefault()
    const encontrados = validarEmpresa(normalizarEmpresa(dados))
    setErros(encontrados)
    const nomes = Object.keys(encontrados)
    if (nomes.length === 0) return void enviar(() => aoEnviar(dados))
    // Leva ao primeiro campo com problema, na ordem da tela.
    const primeiro = [...(formulario.current?.elements ?? [])].find((elemento) => nomes.includes((elemento as HTMLInputElement).name))
    if (primeiro instanceof HTMLElement) primeiro.focus()
  }

  return (
    <form ref={formulario} noValidate className="space-y-8" onSubmit={salvar}>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Identificação</legend>
        <CampoTexto rotulo="Razão social" autoComplete="organization" maxLength={200} className="sm:col-span-2" {...campo('razaoSocial')} />
        <CampoTexto rotulo="Nome fantasia" opcional maxLength={200} dica="É o nome mostrado no sistema. Sem ele, usamos a razão social." {...campo('nomeFantasia')} />
        <CampoTexto rotulo="CNPJ" maxLength={20} dica="Com ou sem pontuação. Aceita o formato com letras." autoCapitalize="characters" {...campo('cnpj')} />
        <CampoSelecao
          rotulo="Regime tributário (opcional)" name="regimeTributario" value={dados.regimeTributario} onChange={mudar('regimeTributario')}
          dica="Só informativo: nenhum imposto é calculado a partir dele." formulario
        >
          <option value="">Informar depois</option>
          {(Object.keys(REGIME_TRIBUTARIO) as RegimeTributario[]).map((regime) => <option key={regime} value={regime}>{REGIME_TRIBUTARIO[regime]}</option>)}
        </CampoSelecao>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Contato</legend>
        <CampoTexto rotulo="Telefone" opcional type="tel" autoComplete="tel" maxLength={30} {...campo('telefone')} />
        <CampoTexto rotulo="E-mail da empresa" opcional type="email" maxLength={254} {...campo('email')} />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className="mb-4 font-semibold">Endereço</legend>
        <CampoTexto rotulo="CEP" opcional inputMode="numeric" autoComplete="postal-code" maxLength={10} className="sm:col-span-2" {...campo('cep')} />
        <CampoTexto rotulo="Endereço" opcional autoComplete="street-address" maxLength={300} className="sm:col-span-4" {...campo('endereco')} />
        <CampoTexto rotulo="Município" autoComplete="address-level2" maxLength={120} className="sm:col-span-4" {...campo('cidade')} />
        <CampoSelecao rotulo="Estado" name="uf" value={dados.uf} onChange={mudar('uf')} erro={erros.uf} className="sm:col-span-2" formulario>
          <option value="">Escolha</option>
          {UFS.map((uf) => <option key={uf}>{uf}</option>)}
        </CampoSelecao>
      </fieldset>
      <AvisoDeFalha falha={falha} titulo="Os dados não foram gravados" />
      <BotaoEnvio enviando={enviando}>{enviando ? rotuloEnviando : rotulo}</BotaoEnvio>
    </form>
  )
}

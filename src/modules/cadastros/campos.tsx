import type { ComponentProps } from 'react'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { UFS } from '@/lib/ufs'

type Ligar<N extends string> = (nome: N) => Pick<ComponentProps<typeof CampoTexto>, 'name' | 'erro'> & {
  value: string
  onChange: (evento: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void
}

/** Opções de um conjunto de rótulos, na ordem em que foram escritos. */
export const Opcoes = ({ de }: { de: Record<string, string> }) => Object.entries(de).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)

export function CamposDeContato({ campo }: { campo: Ligar<'telefone' | 'whatsapp' | 'email'> }) {
  return (
    <>
      <CampoTexto rotulo="Telefone" opcional type="tel" autoComplete="off" maxLength={20} dica="Com DDD." {...campo('telefone')} />
      <CampoTexto rotulo="WhatsApp" opcional type="tel" autoComplete="off" maxLength={20} dica="Com DDD." {...campo('whatsapp')} />
      <CampoTexto rotulo="E-mail" opcional type="email" autoComplete="off" maxLength={254} {...campo('email')} />
    </>
  )
}

export function CamposDeEndereco({ campo, obrigatorio, titulo = 'Endereço' }: { campo: Ligar<'cep' | 'endereco' | 'cidade' | 'uf'>; obrigatorio: boolean; titulo?: string }) {
  return (
    <fieldset className="grid min-w-0 gap-4 sm:grid-cols-6">
      <legend className="mb-4 font-semibold">{titulo}</legend>
      <CampoTexto rotulo="CEP" opcional inputMode="numeric" autoComplete="off" maxLength={10} className="sm:col-span-2" {...campo('cep')} />
      <CampoTexto rotulo="Endereço" opcional autoComplete="off" maxLength={300} dica="Rua, número, complemento e bairro." className="sm:col-span-4" {...campo('endereco')} />
      <CampoTexto rotulo="Município" opcional={!obrigatorio} autoComplete="off" maxLength={120} className="sm:col-span-4" {...campo('cidade')} />
      <CampoSelecao rotulo={obrigatorio ? 'Estado' : 'Estado (opcional)'} className="sm:col-span-2" formulario {...campo('uf')}>
        <option value="">Escolha</option>
        {UFS.map((uf) => <option key={uf}>{uf}</option>)}
      </CampoSelecao>
    </fieldset>
  )
}

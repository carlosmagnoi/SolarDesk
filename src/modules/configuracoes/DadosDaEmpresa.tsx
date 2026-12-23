import { type ChangeEvent, useCallback, useRef, useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { ehDirecao } from '@/domain/calculations/acesso'
import type { DadosEmpresa } from '@/domain/types'
import type { Ambiente } from '@/hooks/ambiente'
import { useAplicacao } from '@/hooks/aplicacao'
import { useConsulta } from '@/hooks/useConsulta'
import { useEnvio } from '@/hooks/useEnvio'
import { AUSENTE } from '@/lib/formatar'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import { FormularioEmpresa } from '@/modules/empresas/FormularioEmpresa'
import { LogotipoEmpresa } from '@/modules/empresas/LogotipoEmpresa'
import { REGIME_TRIBUTARIO } from '@/modules/rotulos'

type AmbienteEmpresa = Extract<Ambiente, { tipo: 'empresa' }>

function Logotipo({ ambiente: { vinculo, recarregar } }: { ambiente: AmbienteEmpresa }) {
  const { empresas } = useAplicacao()
  const { enviando, falha, enviar } = useEnvio()
  const seletor = useRef<HTMLInputElement>(null)
  const { empresaId, empresaNome, logotipoEm } = vinculo
  const executar = async (acao: () => Promise<void>) => {
    if (await enviar(acao)) recarregar()
  }
  const escolher = (evento: ChangeEvent<HTMLInputElement>) => {
    const arquivo = evento.target.files?.[0]
    // Permite escolher o mesmo arquivo de novo depois de uma falha.
    evento.target.value = ''
    if (arquivo) void executar(() => empresas.enviarLogotipo(empresaId, arquivo))
  }
  return (
    <Cartao titulo="Logotipo" descricao="PNG, JPEG ou WebP de até 1 MB. Só quem participa da empresa consegue vê-lo.">
      <div className="flex flex-wrap items-center gap-4">
        <LogotipoEmpresa empresaId={empresaId} nome={empresaNome} versao={logotipoEm} grande />
        <input ref={seletor} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={escolher} />
        <Botao aria-disabled={enviando} onClick={() => !enviando && seletor.current?.click()}>
          {enviando ? 'Salvando…' : logotipoEm ? 'Trocar logotipo' : 'Enviar logotipo'}
        </Botao>
        {logotipoEm && !enviando && <Botao variante="discreto" onClick={() => void executar(() => empresas.removerLogotipo(empresaId))}>Remover</Botao>}
      </div>
      <div className="mt-4 empty:hidden"><AvisoDeFalha falha={falha} titulo="O logotipo não foi alterado" /></div>
    </Cartao>
  )
}

function Resumo({ dados }: { dados: DadosEmpresa }) {
  const linhas = [
    ['Razão social', dados.razaoSocial], ['Nome fantasia', dados.nomeFantasia], ['CNPJ', dados.cnpj], ['Telefone', dados.telefone],
    ['E-mail', dados.email], ['Endereço', dados.endereco], ['CEP', dados.cep], ['Município', [dados.cidade, dados.uf].filter(Boolean).join(', ')],
    ['Regime tributário', dados.regimeTributario && REGIME_TRIBUTARIO[dados.regimeTributario]],
  ]
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-xs text-texto-suave">{rotulo}</dt>
          <dd className="break-words">{valor || AUSENTE}</dd>
        </div>
      ))}
    </dl>
  )
}

export function DadosDaEmpresa({ ambiente }: { ambiente: AmbienteEmpresa }) {
  const { empresas } = useAplicacao()
  const { vinculo: { empresaId, perfil }, recarregar } = ambiente
  const estado = useConsulta(useCallback(() => empresas.obter(empresaId), [empresas, empresaId]))
  const [salvo, setSalvo] = useState(false)
  const direcao = ehDirecao(perfil)
  const salvar = async (dados: DadosEmpresa) => {
    setSalvo(false)
    await empresas.atualizar(empresaId, dados)
    setSalvo(true)
    recarregar()
  }
  return (
    <>
      <Cartao titulo="Dados da empresa" descricao={direcao ? undefined : 'Só proprietários e administradores podem alterar.'}>
        <Consulta estado={estado}>
          {(dados) =>
            !dados ? <EstadoVazio titulo="Os dados desta empresa não estão disponíveis" /> : direcao ? (
              <FormularioEmpresa inicial={dados} rotulo="Salvar alterações" rotuloEnviando="Salvando…" aoEnviar={salvar} />
            ) : <Resumo dados={dados} />
          }
        </Consulta>
        {salvo && <div className="mt-4"><Aviso tom="positivo" titulo="Alterações salvas" anunciar /></div>}
      </Cartao>
      {direcao && <Logotipo ambiente={ambiente} />}
    </>
  )
}

import { ArrowLeft } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import type { FichaObra } from '@/domain/types'
import { useEndereco } from '@/hooks/ambiente'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { FormularioObra } from '@/modules/obras/FormularioObra'

const VAZIA: FichaObra = {
  nome: '', clienteId: '', cep: '', endereco: '', cidade: '', uf: '', responsavelTecnicoId: '', responsavelComercialId: '', equipe: [],
  potenciaWp: 0, modulos: null, inversorModelo: '', inversores: null, estrutura: '', telhado: '', valorContrato: null, custoEstimado: null,
  dataInicio: '', dataPrevistaConclusao: '', dataConclusao: null, observacoes: '',
}

/** Abertura (`/obras/novo`) e edição (`/obras/<id>/editar`) de uma obra. */
export default function FormularioDeObra() {
  const { obraId } = useParams()
  const servicos = useServicos()
  const cadastros = useCadastros()
  const pode = usePermissao()
  const navegar = useNavigate()
  // Um código por formulário aberto: repetir o envio depois de uma falha de rede não cria outra obra (RN-36).
  const [envio] = useState(() => crypto.randomUUID())
  const endereco = useEndereco()
  const permitido = pode(obraId ? 'atualizar' : 'criar', 'obras')
  const estado = useConsulta(useCallback(async () => {
    if (!permitido) return null
    const [opcoes, existente] = await Promise.all([cadastros.opcoesDeObra(), obraId ? servicos.obras.obter(obraId) : null])
    return { opcoes, existente }
  }, [servicos, cadastros, obraId, permitido]))

  const titulo = obraId ? 'Editar obra' : 'Nova obra'
  const rota = obraId ? `/obras/${obraId}` : '/obras'
  const salvar = async (ficha: FichaObra) => {
    const id = obraId ?? await cadastros.obras.criar(ficha, envio)
    if (obraId) await cadastros.obras.atualizar(obraId, ficha)
    await navegar(endereco(`/obras/${id}`), { replace: true, state: { mensagem: obraId ? 'Alterações salvas' : 'Obra criada' } })
  }
  return (
    <div className="space-y-4 md:space-y-6">
      <LinkInterno to={rota} className="inline-flex min-h-11 items-center gap-2 font-medium text-acao underline-offset-4 hover:underline md:min-h-10">
        <ArrowLeft aria-hidden className="size-4" />{obraId ? 'Voltar à obra' : 'Todas as obras'}
      </LinkInterno>
      {!permitido ? (
        <>
          <CabecalhoPagina titulo={titulo} descricao="Seu perfil permite só consultar obras." />
          <Cartao><EstadoVazio titulo="Sem acesso">Quem administra a empresa pode alterar o seu perfil em Configurações.</EstadoVazio></Cartao>
        </>
      ) : (
        <Consulta estado={estado}>
          {(dados) => {
            const existente = dados?.existente
            if (!dados || (obraId && !existente)) return <CabecalhoPagina titulo="Obra não encontrada" descricao="Ela não existe nesta empresa, ou o endereço está incompleto." />
            return (
              <>
                <CabecalhoPagina titulo={titulo} descricao={existente ? `${existente.obra.codigo} · As alterações ficam registradas na auditoria.` : 'O código é gerado ao salvar. Campos opcionais podem ser preenchidos depois.'} />
                <FormularioObra inicial={existente?.ficha ?? VAZIA} concluida={existente?.obra.etapa === 'concluida'} existente={Boolean(existente)} opcoes={dados.opcoes} aoSalvar={salvar} />
              </>
            )
          }}
        </Consulta>
      )}
    </div>
  )
}

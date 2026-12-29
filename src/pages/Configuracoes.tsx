import { Link } from 'react-router'
import { Abas } from '@/components/ui/Abas'
import { Cartao } from '@/components/ui/Cartao'
import { GrupoOpcoes } from '@/components/ui/GrupoOpcoes'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { ehDirecao } from '@/domain/calculations/acesso'
import { useAmbiente } from '@/hooks/ambiente'
import { usePermissao } from '@/hooks/permissao'
import { useUsuario } from '@/hooks/sessao'
import { type PreferenciaTema, useTema } from '@/hooks/tema'
import { useSecao } from '@/hooks/useSecao'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { DadosDaEmpresa } from '@/modules/configuracoes/DadosDaEmpresa'
import { DiagnosticoApi } from '@/modules/configuracoes/DiagnosticoApi'
import { DiagnosticoConexao } from '@/modules/configuracoes/DiagnosticoConexao'
import { Equipe } from '@/modules/configuracoes/Equipe'
import { ProximasEtapas } from '@/modules/ProximasEtapas'

const TEMAS: { valor: PreferenciaTema; rotulo: string }[] = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'sistema', rotulo: 'Do sistema' },
]

const INFORMACOES = [
  ['Origem dos dados', 'Conjunto demonstrativo fictício, gerado no navegador'],
  ['Banco de dados', 'Não é usado aqui; os dados reais ficam nas empresas cadastradas'],
  ['Regras tributárias', 'Não implementadas; percentuais fictícios'],
]

function MinhaConta() {
  const { nome, email } = useUsuario()
  return (
    <Cartao titulo="Minha conta">
      {nome && <p className="font-medium break-words">{nome}</p>}
      <p className="break-all text-texto-suave">{email}</p>
      <Link to="/auth/nova-senha" className="mt-3 inline-flex min-h-11 md:min-h-10 items-center font-medium text-acao underline-offset-4 hover:underline">Trocar a senha</Link>
    </Cartao>
  )
}

export default function Configuracoes() {
  const modulo = moduloPorId('configuracoes')
  const ambiente = useAmbiente()
  const pode = usePermissao()
  const { preferencia, definir } = useTema()
  const empresa = ambiente.tipo === 'empresa' ? ambiente : null
  const direcao = empresa !== null && ehDirecao(empresa.vinculo.perfil)
  const pedida = useSecao('secao', ['empresa', 'usuarios', 'preferencias'])
  // A demonstração só tem preferências; a equipe é só da direção.
  const secao = !empresa ? 'preferencias' : pedida === 'usuarios' && !direcao ? 'empresa' : pedida
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo
        modulo={modulo}
        acoes={ambiente.tipo === 'demo' ? <Selo tom="info">Em desenvolvimento: só o tema pode ser alterado</Selo> : <span />}
      />
      {empresa && (
        <Abas
          rotulo="Configurações"
          abas={[
            { rotulo: 'Dados da empresa', para: '/configuracoes', ativa: secao === 'empresa' },
            ...(direcao ? [{ rotulo: 'Usuários e permissões', para: '/configuracoes?secao=usuarios', ativa: secao === 'usuarios' }] : []),
            { rotulo: 'Preferências', para: '/configuracoes?secao=preferencias', ativa: secao === 'preferencias' },
          ]}
        />
      )}
      {empresa && secao === 'empresa' && (
        <>
          <DadosDaEmpresa ambiente={empresa} />
          {pode('ler', 'categorias_custo') && (
            <Cartao titulo="Categorias de custo" descricao="Custos diretos, indiretos e despesas, do jeito que a empresa os separa.">
              <LinkInterno to="/configuracoes/categorias" className="inline-flex min-h-11 md:min-h-10 items-center font-medium text-acao underline-offset-4 hover:underline">Abrir categorias de custo</LinkInterno>
            </Cartao>
          )}
        </>
      )}
      {empresa && secao === 'usuarios' && <Equipe vinculo={empresa.vinculo} />}
      {secao === 'preferencias' && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Cartao titulo="Tema" descricao="A escolha fica salva neste navegador.">
              <div className="flex"><GrupoOpcoes legenda="Tema da interface" opcoes={TEMAS} valor={preferencia} aoMudar={definir} /></div>
            </Cartao>
            {ambiente.tipo === 'empresa' ? <MinhaConta /> : (
              <Cartao titulo="Sobre esta demonstração">
                <dl className="space-y-2">
                  {INFORMACOES.map(([rotulo, valor]) => (
                    <div key={rotulo} className="flex flex-wrap justify-between gap-x-6">
                      <dt className="text-texto-suave">{rotulo}</dt>
                      <dd>{valor}</dd>
                    </div>
                  ))}
                </dl>
              </Cartao>
            )}
          </div>
          <DiagnosticoConexao />
          <DiagnosticoApi />
        </>
      )}
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

import { Building2, ChevronRight, LogIn, type LucideIcon, Moon, Sun, UserCog } from 'lucide-react'
import { Link } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { ehDirecao } from '@/domain/calculations/acesso'
import { type Ambiente, useAmbiente } from '@/hooks/ambiente'
import { useUsuario } from '@/hooks/sessao'
import { useTema } from '@/hooks/tema'
import { BotaoSair } from '@/modules/acesso/BotaoSair'
import { type ModuloId, moduloPorId } from '@/modules/catalogo'
import { useModulosVisiveis } from '@/modules/useModulosVisiveis'

interface Item {
  titulo: string
  rota: string
  icone: LucideIcon
}

const CATEGORIAS: { titulo: string; modulos: ModuloId[] }[] = [
  { titulo: 'Comercial', modulos: ['clientes', 'comercial'] },
  { titulo: 'Suprimentos', modulos: ['compras', 'estoque'] },
  { titulo: 'Pessoas e resultados', modulos: ['mao-de-obra', 'relatorios'] },
]

const LINHA = 'flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left font-medium transition-colors hover:bg-superficie-2 active:bg-superficie-2'

function Categoria({ titulo, itens }: { titulo: string; itens: Item[] }) {
  if (itens.length === 0) return null
  return (
    <section>
      <h2 className="mb-2 px-1 font-semibold text-texto-suave">{titulo}</h2>
      <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-superficie">
        {itens.map(({ titulo: nome, rota, icone: Icone }) => (
          <li key={rota}>
            <LinkInterno to={rota} className={`${LINHA} focus-visible:-outline-offset-2`}>
              <Icone aria-hidden className="size-5 shrink-0 text-acao" />
              <span className="min-w-0 flex-1">{nome}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-texto-suave" />
            </LinkInterno>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Conta({ ambiente: { vinculo } }: { ambiente: Extract<Ambiente, { tipo: 'empresa' }> }) {
  const { nome, email } = useUsuario()
  return (
    <Cartao>
      <p className="truncate font-medium">{nome || email}</p>
      <p className="truncate text-texto-suave">{vinculo.empresaNome}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-borda pt-3">
        <Link to="/empresas" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium text-texto-suave hover:bg-superficie-2">
          <Building2 aria-hidden className="size-4" />Trocar de empresa
        </Link>
        <BotaoSair className="ml-auto" />
      </div>
    </Cartao>
  )
}

/** Tudo o que não tem lugar próprio na barra inferior, por categoria e conforme o perfil. */
export default function Mais() {
  const ambiente = useAmbiente()
  const visiveis = useModulosVisiveis()
  const { escuro, definir } = useTema()
  const IconeTema = escuro ? Sun : Moon
  const configuracoes = moduloPorId('configuracoes')
  const daEmpresa: Item[] = ambiente.tipo === 'demo' ? [configuracoes] : [
    { titulo: 'Dados da empresa', rota: '/configuracoes', icone: Building2 },
    ...(ehDirecao(ambiente.vinculo.perfil) ? [{ titulo: 'Usuários e permissões', rota: '/configuracoes?secao=usuarios', icone: UserCog }] : []),
    { titulo: 'Configurações', rota: '/configuracoes?secao=preferencias', icone: configuracoes.icone },
  ]
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <CabecalhoPagina
        titulo="Mais" descricao="Cadastros, relatórios e configurações."
        acoes={<Botao onClick={() => definir(escuro ? 'claro' : 'escuro')}><IconeTema aria-hidden className="size-5" />{escuro ? 'Tema claro' : 'Tema escuro'}</Botao>}
      />
      {CATEGORIAS.map(({ titulo, modulos }) => (
        <Categoria key={titulo} titulo={titulo} itens={modulos.map(moduloPorId).filter((modulo) => visiveis.includes(modulo)).map((modulo) => (modulo.id === 'mao-de-obra' ? { ...modulo, titulo: 'Funcionários e equipes' } : modulo))} />
      ))}
      <Categoria titulo="Empresa" itens={daEmpresa} />
      {ambiente.tipo === 'empresa' ? <Conta ambiente={ambiente} /> : (
        <Cartao>
          <p className="text-texto-suave">Você está na demonstração, com dados fictícios.</p>
          <Link to="/" className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-acao"><LogIn aria-hidden className="size-4" />Entrar na sua conta</Link>
        </Cartao>
      )}
    </div>
  )
}

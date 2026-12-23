import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { useAmbiente, useEndereco } from '@/hooks/ambiente'
import { type ModuloId, moduloPorId, modulosDoPerfil } from '@/modules/catalogo'
import { PERFIL_ACESSO } from '@/modules/rotulos'

/** Não oferece módulos que o perfil não usa. O banco confere de novo a cada leitura (RN-19). */
export function RotaModulo({ modulo: id, children }: { modulo: ModuloId; children: ReactNode }) {
  const ambiente = useAmbiente()
  const endereco = useEndereco()
  if (ambiente.tipo === 'demo') return children
  const { perfil } = ambiente.vinculo
  const permitidos = modulosDoPerfil(perfil)
  if (permitidos.some((modulo) => modulo.id === id)) return children
  // Perfis sem dashboard começam no primeiro módulo que usam.
  if (id === 'dashboard' && permitidos[0]) return <Navigate to={endereco(permitidos[0].rota)} replace />
  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo={moduloPorId(id).titulo} descricao="Este módulo não faz parte do seu perfil nesta empresa." />
      <Cartao>
        <EstadoVazio titulo="Sem acesso a este módulo">
          Seu perfil é {PERFIL_ACESSO[perfil].texto.toLowerCase()}. Quem administra a empresa pode alterá-lo em Configurações.
        </EstadoVazio>
      </Cartao>
    </div>
  )
}

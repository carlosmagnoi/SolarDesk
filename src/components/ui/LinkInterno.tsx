import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import { useEndereco } from '@/hooks/ambiente'

/** Link para um módulo, dentro do ambiente atual (demonstração ou empresa). */
export function LinkInterno({ to, ...props }: Omit<ComponentProps<typeof Link>, 'to'> & { to: string }) {
  const endereco = useEndereco()
  return <Link to={endereco(to)} {...props} />
}

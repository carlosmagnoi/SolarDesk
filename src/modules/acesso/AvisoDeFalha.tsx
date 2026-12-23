import type { ReactNode } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import type { Falha } from '@/services/falhas'
import { MENSAGENS } from './mensagens'

export function AvisoDeFalha({ falha, titulo = 'Não foi possível concluir', children }: { falha: Falha | null; titulo?: string; children?: ReactNode }) {
  if (!falha) return null
  return <Aviso tom="critico" titulo={titulo} anunciar>{MENSAGENS[falha]}{children}</Aviso>
}

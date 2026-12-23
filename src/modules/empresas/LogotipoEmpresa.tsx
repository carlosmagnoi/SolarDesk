import { useCallback, useState } from 'react'
import { useAplicacao } from '@/hooks/aplicacao'
import { useConsulta } from '@/hooks/useConsulta'
import { classes } from '@/lib/classes'

/** Logotipo da empresa ou, sem ele, a inicial do nome. Decorativo: o nome aparece sempre ao lado. */
export function LogotipoEmpresa({ empresaId, nome, versao, grande = false }: { empresaId: string; nome: string; versao: string | null; grande?: boolean }) {
  const { empresas } = useAplicacao()
  const estado = useConsulta(
    useCallback(async () => (versao ? { versao, endereco: await empresas.enderecoDoLogotipo(empresaId) } : null), [empresas, empresaId, versao]),
  )
  const [falhou, setFalhou] = useState<string | null>(null)
  const imagem = estado.status === 'sucesso' ? estado.dados : null
  const tamanho = grande ? 'size-20 text-2xl' : 'size-8'
  return imagem && imagem.versao === versao && falhou !== versao ? (
    <img
      src={imagem.endereco} alt="" onError={() => setFalhou(versao)}
      className={classes('shrink-0 rounded-lg border border-borda bg-white object-contain', tamanho)}
    />
  ) : (
    <span aria-hidden className={classes('grid shrink-0 place-items-center rounded-lg bg-marca-escura font-semibold text-marca-destaque', tamanho)}>
      {nome.trim().charAt(0).toUpperCase()}
    </span>
  )
}

import { Selo, type TomSelo } from '@/components/ui/Selo'

export const SeloStatus = ({ rotulo }: { rotulo: { texto: string; tom: TomSelo } }) => (
  <Selo tom={rotulo.tom}>{rotulo.texto}</Selo>
)

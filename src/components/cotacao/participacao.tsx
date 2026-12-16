import { formatarDinheiro } from "@/lib/formato";
import type { ParticipacaoCotada } from "@/lib/motor";

export function TextoDaParticipacao({ participacao: p }: { participacao: ParticipacaoCotada }) {
  return (
    <>
      <strong>{formatarDinheiro(p.valor_centavos)}</strong>
      {p.bps !== null && ` (${(p.bps / 100).toLocaleString("pt-BR")}% do valor FIPE)`}
    </>
  );
}

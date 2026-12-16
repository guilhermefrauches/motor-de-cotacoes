import type { Catalogo, Entrada } from "@/lib/motor";

/**
 * Deixa só o que o motor consulta para este veículo, para a tela recalcular no navegador sem
 * baixar as tabelas das outras regionais. O resultado é o mesmo do catálogo completo.
 */
export function recortarCatalogo(
  catalogo: Catalogo,
  { base: baseId, uf, data }: Pick<Entrada, "base" | "uf" | "data">,
): Catalogo {
  const base = catalogo.bases.find((b) => b.id === baseId);
  const regional = uf
    ? catalogo.regionais.find((r) => r.ufs.includes(uf.trim().toUpperCase()))?.id
    : base?.regionais.length === 1
      ? base.regionais[0]
      : undefined;

  const tabelas = catalogo.tabelas.filter(
    (t) =>
      t.regional === regional && t.vigente_de <= data && (!t.vigente_ate || data <= t.vigente_ate),
  );
  const planos = catalogo.planos
    .filter((p) => regional !== undefined && p.regionais.includes(regional))
    .map((p) => ({
      ...p,
      regionais: [regional as string],
      composicao: { [regional as string]: p.composicao[regional as string] },
    }));
  const composicoes = planos.flatMap((p) => Object.values(p.composicao)).filter((c) => !!c);
  const servicos = new Set(composicoes.flatMap((c) => c.servicos.map((s) => s.servico)));
  const listas = new Set(tabelas.map((t) => t.lista_de_veiculos));

  return {
    ...catalogo,
    bases: base ? [base] : [],
    servicos: catalogo.servicos.filter((s) => servicos.has(s.id)),
    planos,
    tabelas,
    listas_de_veiculos: Object.fromEntries(
      Object.entries(catalogo.listas_de_veiculos).filter(([id]) => listas.has(id)),
    ),
  };
}

import type { NextRequest } from "next/server";
import { normalizar } from "@/lib/motor/normalizar";
import { lerUsuario } from "@/lib/sessao";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

const TIPOS = ["carro", "moto", "caminhao"];

/**
 * Marcas, ou modelos de uma marca, das nossas listas de veículos. É o apoio do
 * preenchimento manual: escrito igual à lista, o veículo é encontrado na cotação.
 */
export async function GET(pedido: NextRequest) {
  const usuario = await lerUsuario();
  if (!usuario?.ativo) return Response.json({ erro: "Entre de novo." }, { status: 401 });

  const tipo = pedido.nextUrl.searchParams.get("tipo") ?? "";
  const marca = pedido.nextUrl.searchParams.get("marca");
  if (!TIPOS.includes(tipo)) return Response.json([], { status: 400 });

  const supabase = await clienteDoUsuario();
  let consulta = supabase
    .from("lista_marcas")
    .select("marca, versoes, categorias!inner(tipo_veiculo)")
    .eq("categorias.tipo_veiculo", tipo);
  if (marca !== null) consulta = consulta.eq("marca_normalizada", normalizar(marca));

  const { data, error } = await consulta;
  if (error) return Response.json({ erro: "Falha ao ler a lista." }, { status: 500 });

  const nomes = marca === null ? data.map((m) => m.marca) : data.flatMap((m) => m.versoes);
  // As listas das regionais se repetem, às vezes com grafias diferentes do mesmo nome.
  const unicos = new Map<string, string>(nomes.map((nome: string) => [normalizar(nome), nome]));
  return Response.json([...unicos.values()].sort((a, b) => a.localeCompare(b, "pt-BR")));
}

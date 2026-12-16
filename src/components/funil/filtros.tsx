"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Campo } from "@/components/formulario/campo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { type FiltrosDoFunil, PERIODOS } from "@/lib/funil";

/** Ficam no endereço: voltar, recarregar e mandar o link mantêm o filtro. */
export function Filtros({
  filtros,
  vendedores,
}: {
  filtros: FiltrosDoFunil;
  /** Só para o admin. */
  vendedores?: { id: string; nome: string }[];
}) {
  const aplicar = (e: React.ChangeEvent<HTMLSelectElement>) => e.target.form?.requestSubmit();
  const filtrando = !!(filtros.busca || filtros.periodo || filtros.vendedor);
  return (
    <Form
      action="/funil"
      // Com outro endereço, os campos voltam a mostrar o que vale.
      key={JSON.stringify(filtros)}
      className="mt-4 flex flex-wrap items-end gap-3"
    >
      <Campo id="busca" rotulo="Cliente, placa ou veículo" className="min-w-0 flex-1 md:max-w-72">
        <Input id="busca" name="busca" type="search" defaultValue={filtros.busca} maxLength={100} />
      </Campo>
      <Button type="submit" variant="outline" aria-label="Buscar" className="bg-card">
        <Search aria-hidden="true" />
        <span className="max-md:hidden">Buscar</span>
      </Button>
      {/* No celular, a busca fica sozinha na primeira linha. */}
      <span aria-hidden="true" className="h-0 w-full md:hidden" />
      <Campo
        id="periodo"
        rotulo="Criadas em"
        className="min-w-0 flex-1 md:max-w-44"
      >
        <NativeSelect id="periodo" name="periodo" defaultValue={filtros.periodo} onChange={aplicar}>
          <NativeSelectOption value="">Todo o período</NativeSelectOption>
          {Object.entries(PERIODOS).map(([dias, nome]) => (
            <NativeSelectOption key={dias} value={dias}>
              {nome}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Campo>
      {vendedores && (
        <Campo id="vendedor" rotulo="Vendedor" className="min-w-0 flex-1 md:max-w-52">
          <NativeSelect
            id="vendedor"
            name="vendedor"
            defaultValue={filtros.vendedor}
            onChange={aplicar}
          >
            <NativeSelectOption value="">Todos</NativeSelectOption>
            {vendedores.map((v) => (
              <NativeSelectOption key={v.id} value={v.id}>
                {v.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
      )}
      {filtrando && (
        <Button asChild variant="ghost">
          <Link href="/funil">Limpar</Link>
        </Button>
      )}
    </Form>
  );
}

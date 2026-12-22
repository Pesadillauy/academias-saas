import { redirect } from "next/navigation";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";

/** Atajo del menú: redirige a los datos de quien vende de la academia actual. */
export default async function VendedorActual({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { academia } = await contextoConAcademia(primerValor(sp.academia));
  redirect(`/panel/academia/${academia.id}/vendedor`);
}

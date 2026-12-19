import { redirect } from "next/navigation";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";

/** Atajo del menú: redirige a la marca de la academia actual. */
export default async function MarcaActual({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { academia } = await contextoConAcademia(primerValor(sp.academia));
  redirect(`/panel/academia/${academia.id}/marca`);
}

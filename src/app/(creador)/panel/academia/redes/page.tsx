import { redirect } from "next/navigation";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";

/** Atajo del menú: redirige a las redes y el local de la academia actual. */
export default async function RedesActual({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { academia } = await contextoConAcademia(primerValor(sp.academia));
  redirect(`/panel/academia/${academia.id}/redes`);
}

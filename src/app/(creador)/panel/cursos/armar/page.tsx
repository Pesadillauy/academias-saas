import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { adaptadorRedactor } from "@/adaptadores/redactor";
import { Armador } from "@/componentes/armador/Armador";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { Encabezado } from "@/componentes/ui/basicos";
import { monedaLocal } from "@/lib/precios";

export const metadata: Metadata = { title: "Armar un curso" };

export default async function ArmarCurso({ searchParams }: PageProps<"/panel/cursos/armar">) {
  const { supabase, academia } = await contextoConAcademia(primerValor((await searchParams).academia));
  const [{ data: rubros }, local] = await Promise.all([supabase.from("rubros").select("id, nombre").eq("activo", true).order("orden"), monedaLocal()]);
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Armá tu curso" subtitulo="Contá cómo trabajás. Los textos, el guion para grabar, las preguntas y las láminas los hacemos nosotros."
        accion={<Link href={`/panel/cursos/nuevo?academia=${academia.id}`} className="inline-flex min-h-11 items-center text-sm underline">Prefiero empezar en blanco</Link>} />
      <Armador academiaId={academia.id} rubros={(rubros ?? []) as { id: string; nombre: string }[]} moneda={["UYU", "MXN", "ARS"].includes(local) ? local : "USD"} ayudante={!!adaptadorRedactor()} />
    </div>
  );
}

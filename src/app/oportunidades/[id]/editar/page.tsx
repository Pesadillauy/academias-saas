import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { Formulario } from "@/componentes/oportunidades/Formulario";
import { leerOportunidad } from "@/lib/oportunidades";
import { opcionesFormulario } from "@/lib/oportunidades-form";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Editar publicación", robots: { index: false } };

export default async function EditarOportunidad({ params }: PageProps<"/oportunidades/[id]/editar">) {
  const { id } = await params;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=" + encodeURIComponent(`/oportunidades/${id}/editar`));
  const o = await leerOportunidad(db, id, true);
  if (o?.autor_id !== user.id) notFound();
  return (
    <section className="vista">
      <Link className="volver" href={"/oportunidades/" + id}>‹ Volver</Link>
      <h1>Editar publicación</h1>
      <Formulario tipo={o.tipo} inicial={o} opciones={await opcionesFormulario(db, user.id)} />
    </section>
  );
}

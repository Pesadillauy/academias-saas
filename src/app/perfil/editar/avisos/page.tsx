import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { guardarPreferenciasAvisos } from "@/acciones/avisos";
import { ActivarAvisos } from "@/componentes/avisos/ActivarAvisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { GRUPOS_AVISOS } from "@/dominio/avisos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Avisos" };

export default async function EditarAvisos({ searchParams }: PageProps<"/perfil/editar/avisos">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/perfil/editar/avisos");
  const { data } = await db.from("avisos_preferencias").select("mensajes,comentarios,gusta,seguidores,turnos").maybeSingle<Record<(typeof GRUPOS_AVISOS)[number][0], boolean>>();
  return (
    <section className="vista">
      <Link href="/perfil">‹ Mi perfil</Link>
      <h1 className="mt-5">Avisos</h1>
      <ActivarAvisos />
      <form action={guardarPreferenciasAvisos} className="redForm elegir-avisos">
        <h2>Cuáles querés recibir</h2>
        {sp.error && <p role="alert">No pudimos guardarlo. Probá de nuevo.</p>}
        {sp.ok && <p role="status">Guardado.</p>}
        {GRUPOS_AVISOS.map(([grupo, nombre]) => <label key={grupo}>{nombre}<input type="checkbox" name={grupo} defaultChecked={data?.[grupo] ?? true} /></label>)}
        <BotonEnvio>Guardar</BotonEnvio>
      </form>
    </section>
  );
}

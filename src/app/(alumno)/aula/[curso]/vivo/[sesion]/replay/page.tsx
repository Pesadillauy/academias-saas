import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { adaptadorVideo } from "@/adaptadores/video";
import { Reproductor } from "@/componentes/aula/Reproductor";
import { cargarAula } from "@/lib/aula";
import { estadoSesion } from "@/servicios/vivo";

export const metadata = { title: "Replay" };

export default async function Replay({ params }: PageProps<"/aula/[curso]/vivo/[sesion]/replay">) {
  const { curso: cursoId, sesion: sesionId } = await params;
  const { supabase, estadoPorModulo } = await cargarAula(cursoId); // valida acceso
  const r = await estadoSesion(supabase, sesionId, cursoId);
  if (!r) notFound();
  const { sesion, video, fase } = r;
  if (fase !== "replay" || !video) redirect(`/aula/${cursoId}/vivo/${sesionId}`);
  // Un replay vinculado a un módulo respeta el desbloqueo por mérito.
  if (sesion.modulo_id && estadoPorModulo.get(sesion.modulo_id)?.estado === "bloqueado") redirect(`/aula/${cursoId}/${sesion.modulo_id}`);
  const reproduccion = await adaptadorVideo(video.proveedor).reproduccion(video).catch(() => null);
  return (
    <div className="space-y-5">
      <Reproductor r={reproduccion} vacio="No pudimos abrir el replay. Actualizá la página en un momento." />
      <div>
        <p className="text-sm text-suave">Replay · {new Date(sesion.inicia_en).toLocaleDateString("es-UY", { dateStyle: "long", timeZone: "America/Montevideo" })}</p>
        <h2 className="font-display text-2xl font-semibold">{sesion.titulo}</h2>
      </div>
      <Link className="panel-link" href={sesion.modulo_id ? `/aula/${cursoId}/${sesion.modulo_id}?tab=vivo` : `/aula/${cursoId}`}>Volver al curso</Link>
    </div>
  );
}

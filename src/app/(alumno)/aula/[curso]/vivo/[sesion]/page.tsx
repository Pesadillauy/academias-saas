import { CierreVivo } from "@/componentes/marca/CierreVivo";
import { Alumno } from "@/componentes/vivo/Alumno";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adaptadorVivo } from "@/adaptadores/vivo";
import { env } from "@/lib/env";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { cargarAula } from "@/lib/aula";

/** Sala embebida dentro del curso. El token se emite solo si el usuario tiene acceso al curso. */
export default async function SalaVivo({ params }: PageProps<"/aula/[curso]/vivo/[sesion]">) {
  const { curso: cursoId, sesion: sesionId } = await params;
  const { supabase, uid } = await cargarAula(cursoId); // valida acceso
  const { data: s } = await supabase.from("sesiones_vivo").select("id, titulo, proveedor, sala_id_externo, anfitrion_id, inicia_en, duracion_min, modulo_id, estado").eq("id", sesionId).eq("curso_id", cursoId).maybeSingle();
  if (!s || s.estado==="cancelada") notFound();
  if (s.estado==="finalizada") return <CierreVivo titulo={s.titulo} curso={cursoId}/>;
  if(s.proveedor==="directo"&&(s.estado!=="en_curso"||new Date().getTime()>=new Date(s.inicia_en).getTime()+3600000))return <CierreVivo titulo={s.titulo} curso={cursoId}/>;
  if(s.proveedor==="directo")return <div className="space-y-4">
    <h2 className="text-xl font-semibold">{s.titulo}</h2>
    <Alumno sesion={s.id} titulo={s.titulo} curso={cursoId}/>
    <Link className="panel-link" href="/mi-aprendizaje">Volver a mis clases</Link>
  </div>;
  if(!s.sala_id_externo)notFound();
  const { data: perfil } = await supabase.from("perfiles").select("nombre").eq("id", uid).single();
  const fin = new Date(new Date(s.inicia_en).getTime() + (s.duracion_min + 60) * 60_000);
  const token = await adaptadorVivo().tokenParticipante({ sala: s.sala_id_externo, perfilId: uid, nombre: perfil?.nombre ?? "Alumno", esAnfitrion: s.anfitrion_id === uid, expiraEn: fin });

  // Registro de asistencia. En producción los minutos llegan por webhook del proveedor;
  // en modo demo se acredita al entrar para poder probar el requisito de asistencia.
  if (env.SUPABASE_SERVICE_ROLE_KEY && s.anfitrion_id !== uid) {
    const admin = crearClienteAdmin();
    const demo = env.PROVEEDOR_VIVO === "demo";
    await admin.from("asistencias_vivo").upsert({ sesion_id: s.id, perfil_id: uid, minutos: demo ? s.duracion_min : 0 }, { onConflict: "sesion_id,perfil_id", ignoreDuplicates: !demo });
    if (demo) await admin.rpc("procesar_asistencia", { p_sesion: s.id, p_perfil: uid });
  }

  const src = token.token ? `${token.url}?t=${token.token}` : token.url;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">{s.titulo}</h2>
        <Link href={s.modulo_id ? `/aula/${cursoId}/${s.modulo_id}?tab=vivo` : `/aula/${cursoId}`} className="text-sm underline">Volver al módulo</Link>
      </div>
      <iframe src={src} allow="camera; microphone; fullscreen; display-capture; autoplay" className="h-[75vh] w-full rounded-xl border border-borde bg-black" />
    </div>
  );
}

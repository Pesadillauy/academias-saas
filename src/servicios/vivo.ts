import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adaptadorVideo } from "@/adaptadores/video";
import { adaptadorVivo, type EventoVivo } from "@/adaptadores/vivo";
import { faseVivo, type EstadoVideo, type SesionVivo } from "@/dominio/vivo/fase";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { unaVez } from "./webhooks";

export interface VideoReplay { proveedor: string; playback_id: string | null; id_externo: string | null; estado: EstadoVideo }
export interface FilaSesion extends SesionVivo { id: string; titulo: string; curso_id: string; modulo_id: string | null; anfitrion_id: string; sala_id_externo: string | null; grabacion_asset_id: string | null }
export const SELECT_SESION = "id, titulo, curso_id, modulo_id, anfitrion_id, sala_id_externo, grabacion_asset_id, estado, proveedor, inicia_en, duracion_min, grabar";

/** Estado de una clase para quien ya tiene acceso al curso. video_assets no es legible por alumnos: se consulta con service role. */
export async function estadoSesion(supabase: SupabaseClient, sesionId: string, cursoId?: string) {
  let q = supabase.from("sesiones_vivo").select(SELECT_SESION).eq("id", sesionId);
  if (cursoId) q = q.eq("curso_id", cursoId);
  const sesion = (await q.maybeSingle()).data as FilaSesion | null;
  if (!sesion) return null;
  const video = sesion.grabacion_asset_id
    ? ((await crearClienteAdmin().from("video_assets").select("proveedor, playback_id, id_externo, estado").eq("id", sesion.grabacion_asset_id).maybeSingle()).data as VideoReplay | null)
    : null;
  return { sesion, video, fase: faseVivo(sesion, video?.estado ?? null) };
}

/** Suma minutos de asistencia y revisa si con eso cumple el requisito del módulo. */
export async function sumarAsistencia(sesionId: string, perfilId: string, minutos: number) {
  const db = crearClienteAdmin();
  const { data: previa } = await db.from("asistencias_vivo").select("minutos").eq("sesion_id", sesionId).eq("perfil_id", perfilId).maybeSingle();
  const { error } = await db.from("asistencias_vivo").upsert({ sesion_id: sesionId, perfil_id: perfilId, minutos: (previa?.minutos ?? 0) + minutos }, { onConflict: "sesion_id,perfil_id" });
  if (error) throw new Error(error.message);
  const { error: e } = await db.rpc("procesar_asistencia", { p_sesion: sesionId, p_perfil: perfilId });
  if (e) throw new Error(e.message);
}

async function aplicarEvento(ev: EventoVivo) {
  const db = crearClienteAdmin();
  const { data: s, error } = await db.from("sesiones_vivo").select("id, academia_id, anfitrion_id, inicia_en, estado, grabacion_asset_id").eq("sala_id_externo", ev.sala).eq("proveedor", "daily").maybeSingle();
  if (error) throw new Error(error.message);
  if (!s) return;

  if (ev.tipo === "sala_abierta") {
    // Entrar mucho antes para probar la sala no cuenta como empezar la clase.
    if (Date.now() >= Date.parse(s.inicia_en) - 30 * 60_000) await db.from("sesiones_vivo").update({ estado: "en_curso" }).eq("id", s.id).eq("estado", "programada");
    return;
  }
  if (ev.tipo === "participante_salio") {
    if (!ev.perfilId || ev.perfilId === s.anfitrion_id) return;
    await sumarAsistencia(s.id, ev.perfilId, Math.round(ev.segundos / 60));
    return;
  }

  // Grabación lista: el proveedor de video la importa y avisa por su propio webhook cuando se puede ver.
  if (!adaptadorVideo().admiteSubidas) return;
  if (s.grabacion_asset_id) {
    // Si el docente salió y volvió hay varias grabaciones: queda la más larga.
    const { data: actual } = await db.from("video_assets").select("metadata").eq("id", s.grabacion_asset_id).maybeSingle();
    if (((actual?.metadata as { duracion?: number } | null)?.duracion ?? 0) >= ev.duracionSeg) return;
  }
  const url = await adaptadorVivo().urlGrabacion(ev.grabacionId);
  const { data: v, error: ev1 } = await db.from("video_assets").insert({ academia_id: s.academia_id, proveedor: adaptadorVideo().nombre, estado: "procesando", origen: "grabacion_vivo", metadata: { grabacion: ev.grabacionId, duracion: ev.duracionSeg } }).select("id").single();
  if (ev1) throw new Error(ev1.message);
  try {
    const { idExterno } = await adaptadorVideo().importar({ url, referencia: v.id });
    await db.from("video_assets").update({ id_externo: idExterno }).eq("id", v.id);
    const { error: e } = await db.from("sesiones_vivo").update({ grabacion_asset_id: v.id }).eq("id", s.id);
    if (e) throw new Error(e.message);
  } catch (e) {
    await db.from("video_assets").delete().eq("id", v.id);
    throw e;
  }
}

export async function procesarWebhookVivo(proveedor: "daily", cuerpo: string, headers: Headers) {
  const ev = await adaptadorVivo().interpretarWebhook(cuerpo, headers);
  if (!ev) return { ignorado: true };
  return unaVez({ proveedor, id: ev.idEvento, tipo: ev.tipo, payload: ev.crudo }, () => aplicarEvento(ev));
}

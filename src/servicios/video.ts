import "server-only";
import { adaptadorVideo, type EventoVideo } from "@/adaptadores/video";
import { env } from "@/lib/env";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { unaVez } from "./webhooks";

/** Crea el registro del video y su URL de subida. Quien llama ya validó los permisos sobre la academia. */
export async function abrirSubida(academiaId: string, origen: "subida" | "grabacion_vivo") {
  const video = adaptadorVideo();
  if (!video.admiteSubidas) throw new Error("Falta configurar el proveedor de video.");
  const db = crearClienteAdmin();
  const { data, error } = await db.from("video_assets").insert({ academia_id: academiaId, proveedor: video.nombre, estado: "subiendo", origen }).select("id").single();
  if (error) throw new Error(error.message);
  try {
    const { idSubida, urlSubida } = await video.crearSubidaDirecta({ origenCors: new URL(env.NEXT_PUBLIC_SITIO_URL).origin, referencia: data.id });
    await db.from("video_assets").update({ metadata: { subida: idSubida } }).eq("id", data.id);
    return { video: data.id as string, url: urlSubida };
  } catch (e) {
    await db.from("video_assets").delete().eq("id", data.id);
    throw e;
  }
}

/** El navegador terminó de subir. El webhook pudo llegar antes, así que solo avanza desde "subiendo". */
export async function cerrarSubida(videoId: string, ok: boolean) {
  await crearClienteAdmin().from("video_assets").update({ estado: ok ? "procesando" : "error" }).eq("id", videoId).eq("estado", "subiendo");
}

async function aplicarEvento(ev: EventoVideo) {
  const db = crearClienteAdmin();
  const cambios = {
    estado: ev.estado,
    ...(ev.idExterno ? { id_externo: ev.idExterno } : {}),
    ...(ev.playbackId ? { playback_id: ev.playbackId } : {}),
    ...(ev.duracionSeg ? { duracion_seg: ev.duracionSeg } : {}),
  };
  let q = db.from("video_assets").update(cambios).eq("id", ev.referencia);
  // Los eventos pueden llegar desordenados: "procesando" no pisa un estado final y un error no pisa un video listo.
  if (ev.estado === "procesando") q = q.eq("estado", "subiendo");
  if (ev.estado === "error") q = q.neq("estado", "listo");
  const { error } = await q;
  if (error) throw new Error(error.message);
}

export async function procesarWebhookVideo(proveedor: "mux", cuerpo: string, headers: Headers) {
  const ev = await adaptadorVideo(proveedor).interpretarWebhook(cuerpo, headers);
  if (!ev || !/^[0-9a-f-]{36}$/i.test(ev.referencia)) return { ignorado: true };
  return unaVez({ proveedor, id: ev.idEvento, tipo: ev.tipo, payload: ev.crudo }, () => aplicarEvento(ev));
}

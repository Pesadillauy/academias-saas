import { firmaValida } from "@/adaptadores/firma";
import { env } from "@/lib/env";
import type { AdaptadorVivo } from "./tipos";

async function daily<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`https://api.daily.co/v1${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { Authorization: `Bearer ${env.DAILY_API_KEY}`, "Content-Type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!r.ok) throw new Error(`Daily ${r.status}: ${await r.text()}`);
  return r.json() as Promise<T>;
}

interface EventoDaily {
  id: string; type: string;
  payload?: { room?: string; room_name?: string; user_id?: string; session_id?: string; duration?: number; recording_id?: string };
}

/** HMAC-SHA256 en base64 sobre `<timestamp>.<cuerpo>`; el secreto viene en base64. */
export function verificarFirmaDaily(cuerpo: string, headers: Headers, secreto: string | undefined) {
  const t = headers.get("x-webhook-timestamp"), firma = headers.get("x-webhook-signature");
  if (!secreto || !t || !firma || !firmaValida(`${t}.${cuerpo}`, Buffer.from(secreto, "base64"), firma, "base64")) throw new Error("Firma de Daily inválida");
}

/** Daily.co: salas privadas con token por participante; grabación en la nube si el plan lo permite. */
export const vivoDaily: AdaptadorVivo = {
  nombre: "daily",
  async crearSala({ sesionId, capacidad, grabar, expiraEn }) {
    const nombre = `s-${sesionId}`;
    const s = await daily<{ name: string; url: string }>("/rooms", {
      name: nombre,
      privacy: "private",
      properties: { max_participants: capacidad, exp: Math.floor(expiraEn.getTime() / 1000), enable_recording: grabar ? "cloud" : undefined, lang: "es" },
    }).catch((e: Error) => {
      // Los dos lados de una mentoría pueden abrirla a la vez: la segunda usa la que ya existe.
      if (!/already exists/i.test(e.message)) throw e;
      return daily<{ name: string; url: string }>(`/rooms/${nombre}`);
    });
    return { idExterno: s.name, url: s.url };
  },
  async tokenParticipante({ sala, perfilId, nombre, esAnfitrion, grabar, expiraEn }) {
    const t = await daily<{ token: string }>("/meeting-tokens", {
      properties: { room_name: sala, user_id: perfilId, user_name: nombre, is_owner: esAnfitrion, exp: Math.floor(expiraEn.getTime() / 1000), ...(esAnfitrion && grabar ? { start_cloud_recording: true } : {}) },
    });
    return { url: `https://${env.DAILY_DOMINIO}/${sala}`, token: t.token };
  },
  async urlGrabacion(grabacionId) {
    return (await daily<{ download_link: string }>(`/recordings/${encodeURIComponent(grabacionId)}/access-link?valid_for_secs=43200`)).download_link;
  },
  async interpretarWebhook(cuerpo, headers) {
    verificarFirmaDaily(cuerpo, headers, env.DAILY_WEBHOOK_SECRET);
    const ev = JSON.parse(cuerpo) as EventoDaily;
    const p = ev.payload;
    if (!p) return null; // Daily manda {"test":"test"} al dar de alta el webhook.
    if (ev.type === "meeting.started") return { idEvento: ev.id, tipo: "sala_abierta", sala: p.room ?? "", crudo: ev };
    // Los duplicados pueden traer otro id: Daily recomienda deduplicar por tipo + session_id.
    if (ev.type === "participant.left") return { idEvento: `${ev.type}:${p.session_id}`, tipo: "participante_salio", sala: p.room ?? "", perfilId: p.user_id, segundos: p.duration ?? 0, crudo: ev };
    if (ev.type === "recording.ready-to-download" && p.recording_id) return { idEvento: `${ev.type}:${p.recording_id}`, tipo: "grabacion_lista", sala: p.room_name ?? "", grabacionId: p.recording_id, duracionSeg: p.duration ?? 0, crudo: ev };
    return null;
  },
};

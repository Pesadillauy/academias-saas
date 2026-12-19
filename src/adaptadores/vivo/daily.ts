import { env } from "@/lib/env";
import type { AdaptadorVivo } from "./tipos";

async function daily<T>(ruta: string, cuerpo: unknown): Promise<T> {
  const r = await fetch(`https://api.daily.co/v1${ruta}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.DAILY_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  if (!r.ok) throw new Error(`Daily ${r.status}: ${await r.text()}`);
  return r.json() as Promise<T>;
}

/** Daily.co: salas privadas con token por participante; grabación en la nube si el plan lo permite. */
export const vivoDaily: AdaptadorVivo = {
  nombre: "daily",
  async crearSala({ sesionId, capacidad, grabar, expiraEn }) {
    const s = await daily<{ name: string; url: string }>("/rooms", {
      name: `s-${sesionId}`,
      privacy: "private",
      properties: { max_participants: capacidad, exp: Math.floor(expiraEn.getTime() / 1000), enable_recording: grabar ? "cloud" : undefined, lang: "es" },
    });
    return { idExterno: s.name, url: s.url };
  },
  async tokenParticipante({ sala, perfilId, nombre, esAnfitrion, expiraEn }) {
    const t = await daily<{ token: string }>("/meeting-tokens", {
      properties: { room_name: sala, user_id: perfilId, user_name: nombre, is_owner: esAnfitrion, exp: Math.floor(expiraEn.getTime() / 1000) },
    });
    return { url: `https://${env.DAILY_DOMINIO}/${sala}`, token: t.token };
  },
  async interpretarWebhook(cuerpo) {
    const ev = JSON.parse(cuerpo) as { id: string; type: string; payload?: { room?: string; room_name?: string; user_id?: string; duration?: number; s3_key?: string } };
    const p = ev.payload ?? {};
    if (ev.type === "participant.left")
      return { idEvento: ev.id, tipo: "participante_salio", salaIdExterno: p.room ?? "", perfilId: p.user_id, minutos: Math.round((p.duration ?? 0) / 60) };
    if (ev.type === "recording.ready-to-download")
      return { idEvento: ev.id, tipo: "grabacion_lista", salaIdExterno: p.room_name ?? "", urlGrabacion: p.s3_key };
    return null;
  },
};

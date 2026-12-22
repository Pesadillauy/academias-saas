import { env } from "@/lib/env";
import type { AdaptadorReparto, ServidorConexion } from "./tipos";

interface Sdp { type: "offer" | "answer"; sdp: string }
interface Respuesta { sessionId?: string; sessionDescription?: Sdp; errorCode?: string; errorDescription?: string; tracks?: { errorCode?: string; errorDescription?: string }[] }

async function pedir(ruta: string, clave: string | undefined, cuerpo?: unknown, metodo = "POST") {
  const r = await fetch(env.CLOUDFLARE_REALTIME_URL + ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${clave}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Cloudflare ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
async function sesiones(ruta: string, cuerpo?: unknown, metodo?: string): Promise<Respuesta> {
  const d = (await pedir(`/apps/${env.CLOUDFLARE_REALTIME_APP_ID}/sessions/${ruta}`, env.CLOUDFLARE_REALTIME_APP_SECRET, cuerpo, metodo)) as Respuesta;
  // Puede responder 200 y traer el error adentro, también por pista.
  const mal = d.errorCode ? d : d.tracks?.find((t) => t.errorCode);
  if (mal) throw new Error(`Cloudflare ${mal.errorCode}: ${mal.errorDescription}`);
  return d;
}
async function nueva() {
  const { sessionId } = await sesiones("new");
  if (!sessionId) throw new Error("Cloudflare no abrió la sesión");
  return sessionId;
}

/** Cloudflare Realtime SFU. Se paga por lo que sale hacia los alumnos (docs/13-vivos.md). */
export const repartoCloudflare: AdaptadorReparto = {
  async publicar(oferta, pistas) {
    const emision = await nueva();
    const d = await sesiones(`${emision}/tracks/new`, { sessionDescription: { type: "offer", sdp: oferta }, tracks: pistas.map((p) => ({ location: "local", mid: p.mid, trackName: p.nombre })) });
    if (!d.sessionDescription) throw new Error("Cloudflare no respondió la conexión");
    return { emision, respuesta: d.sessionDescription.sdp };
  },
  async recibir(emision) {
    const recepcion = await nueva();
    const d = await sesiones(`${recepcion}/tracks/new`, {
      tracks: [
        // "a" es la calidad alta y "b" la baja: a cada alumno le llega la que aguanta su internet.
        { location: "remote", sessionId: emision, trackName: "video", simulcast: { preferredRid: "a", priorityOrdering: "asciibetical", ridNotAvailable: "asciibetical" } },
        { location: "remote", sessionId: emision, trackName: "audio" },
      ],
    });
    if (!d.sessionDescription) throw new Error("Cloudflare no ofreció la conexión");
    return { recepcion, oferta: d.sessionDescription.sdp };
  },
  async aceptar(recepcion, respuesta) {
    await sesiones(`${recepcion}/renegotiate`, { sessionDescription: { type: "answer", sdp: respuesta } }, "PUT");
  },
  async comprobar() {
    await nueva();
  },
};

/** Credenciales temporales de los servidores intermedios (TURN). Duran más que cualquier clase o mentoría. */
export async function servidoresCloudflare(): Promise<ServidorConexion[]> {
  const d = (await pedir(`/turn/keys/${env.CLOUDFLARE_TURN_ID}/credentials/generate-ice-servers`, env.CLOUDFLARE_TURN_SECRET, { ttl: 4 * 3600 })) as { iceServers: ServidorConexion[] };
  return d.iceServers;
}

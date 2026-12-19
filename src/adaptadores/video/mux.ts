import { createSign } from "node:crypto";
import { env } from "@/lib/env";
import type { AdaptadorVideo } from "./tipos";

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

function firmarTokenMux(playbackId: string, minutos = 60): string {
  const cabecera = { alg: "RS256", typ: "JWT", kid: env.MUX_SIGNING_KEY_ID };
  const cuerpo = { sub: playbackId, aud: "v", exp: Math.floor(Date.now() / 1000) + minutos * 60 };
  const datos = `${b64url(JSON.stringify(cabecera))}.${b64url(JSON.stringify(cuerpo))}`;
  const clave = Buffer.from(env.MUX_SIGNING_PRIVATE_KEY ?? "", "base64").toString("utf8");
  const firma = createSign("RSA-SHA256").update(datos).sign(clave);
  return `${datos}.${b64url(firma)}`;
}

/** Mux Video: subida directa desde el navegador + playback firmado. Validar en sandbox. */
export const videoMux: AdaptadorVideo = {
  nombre: "mux",
  async crearSubidaDirecta({ origenCors }) {
    const r = await fetch("https://api.mux.com/video/v1/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(`${env.MUX_TOKEN_ID}:${env.MUX_TOKEN_SECRET}`).toString("base64") },
      body: JSON.stringify({ cors_origin: origenCors, new_asset_settings: { playback_policy: ["signed"] } }),
    });
    if (!r.ok) throw new Error(`Mux ${r.status}`);
    const { data } = (await r.json()) as { data: { id: string; url: string } };
    return { idSubida: data.id, urlSubida: data.url };
  },
  async reproduccion(asset) {
    if (!asset.playback_id) throw new Error("Video sin playback_id");
    return { tipo: "mux", playbackId: asset.playback_id, token: firmarTokenMux(asset.playback_id) };
  },
  async interpretarWebhook(cuerpo) {
    // TODO producción: verificar cabecera mux-signature con MUX_WEBHOOK_SECRET.
    const ev = JSON.parse(cuerpo) as { id: string; type: string; data: { id: string; upload_id?: string; duration?: number; playback_ids?: { id: string }[] } };
    if (ev.type === "video.asset.ready")
      return { idEvento: ev.id, idExterno: ev.data.id, idSubida: ev.data.upload_id, playbackId: ev.data.playback_ids?.[0]?.id, estado: "listo", duracionSeg: Math.round(ev.data.duration ?? 0) };
    if (ev.type === "video.asset.errored") return { idEvento: ev.id, idExterno: ev.data.id, idSubida: ev.data.upload_id, estado: "error" };
    return null;
  },
};

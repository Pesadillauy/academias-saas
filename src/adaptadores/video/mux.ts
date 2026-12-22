import { createSign } from "node:crypto";
import { firmaValida } from "@/adaptadores/firma";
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

async function mux<T>(ruta: string, cuerpo: unknown): Promise<T> {
  const r = await fetch(`https://api.mux.com/video/v1${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(`${env.MUX_TOKEN_ID}:${env.MUX_TOKEN_SECRET}`).toString("base64") },
    body: JSON.stringify(cuerpo),
  });
  if (!r.ok) throw new Error(`Mux ${r.status}`);
  return ((await r.json()) as { data: T }).data;
}

/** Cabecera `t=<unix>,v1=<hex>` sobre `<t>.<cuerpo>`, con 5 minutos de tolerancia. */
export function verificarFirmaMux(cuerpo: string, cabecera: string | null, secreto: string | undefined, ahora = Date.now()) {
  const partes = Object.fromEntries((cabecera ?? "").split(",").map((p) => p.trim().split("=", 2)));
  const t = Number(partes.t);
  if (!secreto || !partes.v1 || !Number.isFinite(t) || Math.abs(ahora / 1000 - t) > 300 || !firmaValida(`${partes.t}.${cuerpo}`, secreto, partes.v1, "hex"))
    throw new Error("Firma de Mux inválida");
}

interface EventoMux {
  id: string; type: string;
  data: { id: string; passthrough?: string; duration?: number; playback_ids?: { id: string }[]; new_asset_settings?: { passthrough?: string } };
}

/** Mux Video: subida directa desde el navegador + playback firmado. */
export const videoMux: AdaptadorVideo = {
  nombre: "mux",
  admiteSubidas: true,
  async crearSubidaDirecta({ origenCors, referencia }) {
    // timeout: una clase de 60 min se sube mientras se graba, así que la URL tiene que durar más que la clase.
    const d = await mux<{ id: string; url: string }>("/uploads", { cors_origin: origenCors, timeout: 6 * 3600, new_asset_settings: { playback_policies: ["signed"], passthrough: referencia } });
    return { idSubida: d.id, urlSubida: d.url };
  },
  async importar({ url, referencia }) {
    const d = await mux<{ id: string }>("/assets", { inputs: [{ url }], playback_policies: ["signed"], passthrough: referencia });
    return { idExterno: d.id };
  },
  async reproduccion(asset) {
    if (!asset.playback_id) throw new Error("Video sin playback_id");
    return { tipo: "mux", playbackId: asset.playback_id, token: firmarTokenMux(asset.playback_id, 180) };
  },
  async interpretarWebhook(cuerpo, headers) {
    verificarFirmaMux(cuerpo, headers.get("mux-signature"), env.MUX_WEBHOOK_SECRET);
    const ev = JSON.parse(cuerpo) as EventoMux;
    const base = { idEvento: ev.id, tipo: ev.type, referencia: ev.data.passthrough ?? ev.data.new_asset_settings?.passthrough ?? "", crudo: ev };
    if (!base.referencia) return null;
    switch (ev.type) {
      case "video.asset.created": return { ...base, idExterno: ev.data.id, estado: "procesando" };
      case "video.asset.ready": return { ...base, idExterno: ev.data.id, playbackId: ev.data.playback_ids?.[0]?.id, estado: "listo", duracionSeg: Math.round(ev.data.duration ?? 0) };
      case "video.asset.errored": return { ...base, idExterno: ev.data.id, estado: "error" };
      case "video.upload.errored":
      case "video.upload.cancelled": return { ...base, estado: "error" };
      default: return null;
    }
  },
};

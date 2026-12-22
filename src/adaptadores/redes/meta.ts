import { env } from "@/lib/env";
import type { AdaptadorRed, Publicacion } from "./tipos";

/**
 * Instagram (cuenta profesional) y página de Facebook, con la clave de la página.
 * https://developers.facebook.com/documentation/instagram-platform/content-publishing
 */
const API = "https://graph.facebook.com/v27.0";

async function pedir(ruta: string, datos?: Record<string, unknown>): Promise<Record<string, unknown>> {
  const r = await fetch(`${API}/${ruta}`, {
    method: datos ? "POST" : "GET",
    headers: { Authorization: `Bearer ${env.META_PAGINA_TOKEN}`, ...(datos && { "Content-Type": "application/json" }) },
    body: datos && JSON.stringify(datos),
    signal: AbortSignal.timeout(60000),
  });
  const cuerpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Meta ${r.status}: ${cuerpo?.error?.error_user_msg ?? cuerpo?.error?.message ?? "sin detalle"}`);
  return cuerpo;
}

const crear = async (ruta: string, datos: Record<string, unknown>) => {
  const { id } = await pedir(ruta, datos);
  if (typeof id !== "string") throw new Error("Meta no devolvió el identificador");
  return id;
};

/** Meta descarga y procesa el archivo antes de dejar publicarlo. Pide consultar una vez por minuto, hasta 5. */
async function esperar(contenedor: string, pausa: number) {
  for (let i = 0; i < 6; i++) {
    const { status_code: estado } = await pedir(`${contenedor}?fields=status_code`);
    if (estado === "FINISHED") return;
    if (estado === "ERROR" || estado === "EXPIRED") throw new Error("Instagram no pudo procesar el archivo");
    await new Promise((r) => setTimeout(r, pausa));
  }
  throw new Error("Instagram tardó demasiado en procesar el archivo");
}

export function contenedorInstagram(p: Publicacion): Record<string, unknown> {
  const archivo = p.archivos[0];
  const medio = p.tipo === "video" ? { video_url: archivo } : { image_url: archivo };
  // Las historias no llevan texto ni descripción.
  if (p.canal === "instagram_historia") return { media_type: "STORIES", ...medio };
  if (p.tipo === "video") return { media_type: "REELS", ...medio, caption: p.texto, share_to_feed: true, ...(p.portada && { cover_url: p.portada }) };
  return { ...medio, caption: p.texto, ...(p.alt && { alt_text: p.alt }) };
}

export const crearInstagram = (pausa = 60000): AdaptadorRed => ({
  red: "instagram",
  conectada: () => Boolean(env.META_PAGINA_TOKEN && env.INSTAGRAM_ID),
  async publicar(p) {
    const cuenta = env.INSTAGRAM_ID!;
    let contenedor: string;
    if (p.tipo === "carrusel" && p.archivos.length > 1 && p.canal !== "instagram_historia") {
      const hijos: string[] = [];
      for (const image_url of p.archivos) hijos.push(await crear(`${cuenta}/media`, { image_url, is_carousel_item: true }));
      for (const h of hijos) await esperar(h, pausa);
      contenedor = await crear(`${cuenta}/media`, { media_type: "CAROUSEL", children: hijos.join(","), caption: p.texto });
    } else contenedor = await crear(`${cuenta}/media`, contenedorInstagram(p));
    await esperar(contenedor, pausa);
    return { id: await crear(`${cuenta}/media_publish`, { creation_id: contenedor }) };
  },
});
export const instagram = crearInstagram();

export const facebook: AdaptadorRed = {
  red: "facebook",
  conectada: () => Boolean(env.META_PAGINA_TOKEN && env.META_PAGINA_ID),
  async publicar(p) {
    const pagina = env.META_PAGINA_ID!;
    if (p.tipo === "video") return { id: await crear(`${pagina}/videos`, { file_url: p.archivos[0], description: p.texto }) };
    if (p.archivos.length === 1) return { id: await crear(`${pagina}/photos`, { url: p.archivos[0], message: p.texto, ...(p.alt && { alt_text_custom: p.alt }) }) };
    const fotos: string[] = [];
    for (const url of p.archivos) fotos.push(await crear(`${pagina}/photos`, { url, published: false }));
    return { id: await crear(`${pagina}/feed`, { message: p.texto, attached_media: fotos.map((media_fbid) => ({ media_fbid })) }) };
  },
};

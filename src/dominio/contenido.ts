import { z } from "zod";

/** Dónde puede salir una pieza. `red`: quién la publica; null = todavía se sube a mano. */
export const CANALES = {
  pulsolook_historia: { nombre: "Historias de PulsoLook", red: "pulsolook" },
  pulsolook_toma: { nombre: "Tomas de PulsoLook", red: "pulsolook" },
  pulsolook_trabajo: { nombre: "Muro de PulsoLook", red: "pulsolook" },
  instagram_historia: { nombre: "Historias de Instagram", red: "instagram" },
  instagram_reel: { nombre: "Reels de Instagram", red: "instagram" },
  instagram_feed: { nombre: "Publicaciones de Instagram", red: "instagram" },
  facebook: { nombre: "Página de Facebook", red: "facebook" },
  tiktok: { nombre: "TikTok", red: null },
  youtube_short: { nombre: "YouTube Shorts", red: null },
  google_ads: { nombre: "Anuncios de Google", red: null },
} as const;
export type Canal = keyof typeof CANALES;
export type Red = "pulsolook" | "instagram" | "facebook";
export const esCanal = (v: unknown): v is Canal => typeof v === "string" && Object.hasOwn(CANALES, v);
export const CANALES_AUTOMATICOS = (Object.keys(CANALES) as Canal[]).filter((c) => CANALES[c].red);

const ruta = z.string().max(200).regex(/^[a-z0-9_-]+(\/[a-z0-9_-]+)*\.(mp4|jpe?g|png|webp)$/i, "Ruta de archivo inválida");
export const esquemaRuta = ruta;
const pieza = z.object({
  id: z.string().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  tipo: z.enum(["video", "imagen", "carrusel"]),
  rubro: z.string().nullable(),
  publico: z.enum(["estudiante", "docente", "todos"]),
  archivos: z.array(z.object({ ruta, ancho: z.number().int().positive(), alto: z.number().int().positive(), duracion: z.number().positive().optional() })).min(1).max(10),
  portada: ruta.nullish().transform((v) => v ?? null),
  canales: z.array(z.string().refine(esCanal, "Canal desconocido")),
  titulo: z.string().trim().min(1).max(140),
  texto: z.string().trim().min(1).max(2200),
  hashtags: z.array(z.string()).max(30).default([]).transform((l) => l.map((h) => "#" + h.replace(/^#+/, "").trim()).filter((h) => h.length > 1)),
  alt: z.string().max(1000).default(""),
  enlace: z.string().max(300).regex(/^\/(?!\/)/, "El enlace empieza con una sola barra"),
  orden: z.number().int(),
}).superRefine((p, ctx) => {
  const videos = p.archivos.filter((a) => /\.mp4$/i.test(a.ruta)).length;
  if (p.tipo === "video" ? videos !== 1 || p.archivos.length !== 1 : videos > 0) ctx.addIssue({ code: "custom", message: `${p.id}: los archivos no corresponden a ${p.tipo}` });
});
/** Formato de `catalogo.json`. Los campos de más se ignoran. */
export const esquemaCatalogo = z.object({ version: z.literal(1), piezas: z.array(pieza).max(500) })
  .refine((c) => new Set(c.piezas.map((p) => p.id)).size === c.piezas.length, "Hay piezas con el mismo id");
export type Pieza = z.output<typeof pieza>;

const HORA = 3600000;
/** Uruguay no cambia la hora: siempre UTC-3. */
const DESFASE = 3 * HORA;
/** Pasado este tiempo, un horario perdido (el servidor estaba caído) se saltea. */
export const TOLERANCIA = 2 * HORA;

function franjasDelDia(horas: number[], cuando: number, dias: number): number[] {
  const medianoche = Math.floor((cuando - DESFASE) / (24 * HORA)) * 24 * HORA + DESFASE;
  return [...new Set(horas)].sort((a, b) => a - b).map((h) => medianoche + (h + dias * 24) * HORA);
}

/** Horario que toca publicar ahora, o null. */
export function franjaVigente(horas: number[], activadoEn: string, ahora: number): number | null {
  const pasadas = [...franjasDelDia(horas, ahora, -1), ...franjasDelDia(horas, ahora, 0)].filter((f) => f <= ahora);
  const ultima = pasadas.at(-1);
  return ultima !== undefined && ahora - ultima < TOLERANCIA && ultima >= Date.parse(activadoEn) ? ultima : null;
}

/** Piezas que faltan en un canal, en el orden en que van a salir. */
export function pendientes<P extends Pick<Pieza, "id" | "orden" | "canales">>(piezas: P[], canal: Canal, enviadas: Set<string>): P[] {
  return piezas.filter((p) => p.canales.includes(canal) && !enviadas.has(p.id)).sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id));
}

/** Próximos `cantidad` horarios después de `desde`. */
export function proximasFranjas(horas: number[], desde: number, cantidad: number): number[] {
  const lista: number[] = [];
  for (let d = 0; horas.length && lista.length < cantidad; d++) lista.push(...franjasDelDia(horas, desde, d).filter((f) => f > desde));
  return lista.slice(0, cantidad);
}

/** Texto final, sin pasarse del máximo del canal. Los hashtags que no entran enteros se descartan. */
export function textoPara(canal: Canal, p: Pick<Pieza, "texto" | "hashtags">, enlace?: string): string {
  const maximo = canal === "pulsolook_trabajo" ? 800 : 2200;
  let texto = canal === "facebook" && enlace ? `${p.texto}\n\n${enlace}` : p.texto;
  if (texto.length > maximo) return texto.slice(0, maximo - 1).trimEnd() + "…";
  let etiquetas = "";
  for (const h of p.hashtags) if (texto.length + 2 + etiquetas.length + 1 + h.length <= maximo) etiquetas += (etiquetas ? " " : "") + h;
  if (etiquetas) texto += "\n\n" + etiquetas;
  return texto;
}

/** Marca de dónde vino la visita, para saber qué red y qué pieza funcionan. */
export function enlaceMedido(url: string, red: string, pieza: string): string {
  const u = new URL(url);
  u.searchParams.set("utm_source", red);
  u.searchParams.set("utm_medium", "social");
  u.searchParams.set("utm_campaign", pieza);
  return u.toString();
}

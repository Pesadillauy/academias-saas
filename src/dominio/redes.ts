/**
 * Redes y contacto públicos de una academia (academias.redes) o de una persona (perfiles.redes).
 * Se validan al guardar y también al leer. Puro, sin IO.
 */
export interface Redes {
  instagram?: string;
  /** Usuario, o ruta de la página: "profile.php?id=1", "p/Nombre-1", "share/abc". */
  facebook?: string;
  tiktok?: string;
  whatsapp?: string;
  sitio?: string;
  /** Publicaciones de Instagram elegidas: "p/CODIGO" o "reel/CODIGO". */
  publicaciones?: string[];
  /** false = no mostrar las últimas publicaciones de Instagram. */
  muro_instagram?: false;
}
export type NombreRed = "whatsapp" | "instagram" | "facebook" | "tiktok" | "sitio";
export interface EnlaceRed { red: NombreRed; nombre: string; texto: string; href: string }
export const MAX_PUBLICACIONES = 3;

/** Primeras partes de una dirección de Instagram que no son un usuario. */
const NO_ES_USUARIO = ["p", "reel", "reels", "tv", "stories", "explore", "accounts", "share"];

/** Dirección con o sin "https://" adelante, solo si es de alguno de esos sitios. */
function direccionDe(v: string, sitios: string[]): URL | null {
  const u = URL.parse(/^https?:\/\//i.test(v) ? v : "https://" + v);
  return u && sitios.some((s) => u.hostname === s || u.hostname.endsWith("." + s)) ? u : null;
}

function usuarioInstagram(v: string) {
  const usuario = (direccionDe(v, ["instagram.com"])?.pathname.split("/")[1] ?? v).replace(/^@/, "");
  return /^[\w.]{1,30}$/.test(usuario) && !NO_ES_USUARIO.includes(usuario.toLowerCase()) ? usuario : "";
}
function usuarioTikTok(v: string) {
  const usuario = (direccionDe(v, ["tiktok.com"])?.pathname.split("/")[1] ?? v).replace(/^@/, "");
  return /^[\w.]{2,24}$/.test(usuario) ? usuario : "";
}
function paginaFacebook(v: string) {
  const u = direccionDe(v, ["facebook.com", "fb.com"]);
  // Sin dirección completa: un usuario, o una ruta que ya guardamos antes.
  if (!u) return /^(@?[\w.-]{3,80}|profile\.php\?id=\d{1,25}|[\w.%-]+(\/[\w.%-]+){1,3})$/.test(v) && v !== "profile.php" ? v.replace(/^@/, "") : "";
  const id = u.searchParams.get("id") ?? "";
  if (u.pathname === "/profile.php") return /^\d{1,25}$/.test(id) ? "profile.php?id=" + id : "";
  const ruta = u.pathname.replace(/^\/+|\/+$/g, "");
  return /^[\w.%-]+(\/[\w.%-]+){0,3}$/.test(ruta) && ruta.length <= 200 ? ruta : "";
}
function sitioWeb(v: string) {
  const u = URL.parse(/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(v) ? "https://" + v : v);
  return u && u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") && u.href.length <= 500 ? u.href : "";
}
/** "p/CODIGO" o "reel/CODIGO" a partir de un enlace copiado de Instagram, o "" si no es una publicación. */
export function publicacionInstagram(v: string): string {
  const ruta = direccionDe(v, ["instagram.com"])?.pathname ?? "/" + v;
  const m = /^(?:\/[\w.]{1,30})?\/(p|reel|reels|tv)\/([\w-]{5,40})(?:\/|$)/.exec(ruta);
  return m ? (m[1] === "reels" ? "reel" : m[1]) + "/" + m[2] : "";
}

export function normalizarRedes(v: unknown): Redes {
  if (!v || typeof v !== "object") return {};
  const d = v as Record<string, unknown>, texto = (k: string) => (typeof d[k] === "string" ? (d[k] as string).trim() : "");
  const instagram = usuarioInstagram(texto("instagram")), tiktok = usuarioTikTok(texto("tiktok")), facebook = paginaFacebook(texto("facebook"));
  const whatsapp = texto("whatsapp").replace(/[\s()+.-]/g, ""), sitio = sitioWeb(texto("sitio"));
  const publicaciones = Array.isArray(d.publicaciones)
    ? [...new Set(d.publicaciones.map((p) => (typeof p === "string" ? publicacionInstagram(p.trim()) : "")).filter(Boolean))].slice(0, MAX_PUBLICACIONES) : [];
  return {
    ...(instagram && { instagram }),
    ...(facebook && { facebook }),
    ...(tiktok && { tiktok }),
    ...(/^[1-9]\d{7,14}$/.test(whatsapp) && { whatsapp }),
    ...(sitio && { sitio }),
    ...(publicaciones.length && { publicaciones }),
    ...(d.muro_instagram === false && { muro_instagram: false as const }),
  };
}

/** Lee los campos de CamposRedes. Devuelve las redes listas para guardar, o qué hay que corregir. */
export function leerRedes(fd: FormData): { redes: Redes } | { error: string } {
  const v = (k: string) => String(fd.get(k) ?? "").trim();
  const enlaces = fd.getAll("publicacion").map((p) => String(p).trim()).filter(Boolean);
  const redes = normalizarRedes({
    instagram: v("instagram"), facebook: v("facebook"), tiktok: v("tiktok"), whatsapp: v("whatsapp"), sitio: v("sitio"),
    publicaciones: enlaces, muro_instagram: fd.get("muro_instagram") === "on",
  });
  if (v("whatsapp") && !redes.whatsapp) return { error: "Escribí el WhatsApp con código de país. Ejemplo: +598 99 123 456" };
  if (v("instagram") && !redes.instagram) return { error: "Revisá el usuario de Instagram. Ejemplo: @tubarberia" };
  if (v("facebook") && !redes.facebook) return { error: "Revisá el Facebook. Pegá el enlace de tu página." };
  if (v("tiktok") && !redes.tiktok) return { error: "Revisá el usuario de TikTok. Ejemplo: @tubarberia" };
  if (v("sitio") && !redes.sitio) return { error: "Revisá tu página propia. Ejemplo: https://tubarberia.com" };
  if (enlaces.some((e) => !publicacionInstagram(e))) return { error: "Uno de los trabajos no es un enlace de Instagram. Abrí la publicación, tocá Compartir y copiá el enlace." };
  return { redes };
}

export function enlacesRedes(v: unknown): EnlaceRed[] {
  const r = normalizarRedes(v);
  return [
    ...(r.whatsapp ? [{ red: "whatsapp" as const, nombre: "WhatsApp", texto: "+" + r.whatsapp, href: "https://wa.me/" + r.whatsapp }] : []),
    ...(r.instagram ? [{ red: "instagram" as const, nombre: "Instagram", texto: "@" + r.instagram, href: "https://www.instagram.com/" + r.instagram + "/" }] : []),
    ...(r.facebook ? [{ red: "facebook" as const, nombre: "Facebook", texto: /^[\w.-]+$/.test(r.facebook) ? r.facebook : "Ver página", href: "https://www.facebook.com/" + r.facebook }] : []),
    ...(r.tiktok ? [{ red: "tiktok" as const, nombre: "TikTok", texto: "@" + r.tiktok, href: "https://www.tiktok.com/@" + r.tiktok }] : []),
    ...(r.sitio ? [{ red: "sitio" as const, nombre: "Página propia", texto: new URL(r.sitio).hostname.replace(/^www\./, ""), href: r.sitio }] : []),
  ];
}

/** Lo que se muestra adentro de PulsoLook: los trabajos elegidos y, salvo que lo apaguen, sus últimas publicaciones. */
export function vitrinaInstagram(v: unknown): { usuario?: string; publicaciones: string[] } | null {
  const r = normalizarRedes(v), usuario = r.muro_instagram === false ? undefined : r.instagram;
  return usuario || r.publicaciones ? { usuario, publicaciones: r.publicaciones ?? [] } : null;
}

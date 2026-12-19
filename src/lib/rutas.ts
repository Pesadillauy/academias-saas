/** Prefijo de la app cuando se sirve bajo una subruta (p. ej. noxpory.com/academias). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Para <a>, <form action> e imágenes guardadas como rutas locales ("/demo/x.svg"). next/link y redirect() ya lo agregan solos. */
export function conBase(ruta: string | null | undefined): string {
  if (!ruta) return "";
  // Portadas demo viejas (SVG cacheados en el CDN por 4 h): se sirven como la foto .jpg equivalente.
  ruta = ruta.replace(/^\/demo\/([\w-]+)\.svg$/, "/demo/$1.jpg");
  return ruta.startsWith("/") && !ruta.startsWith("//") ? `${BASE_PATH}${ruta}` : ruta;
}

/**
 * URL absoluta pública para una ruta de la app (callbacks de Supabase Auth, emails).
 * Usa NEXT_PUBLIC_SITIO_URL y agrega el basePath si el sitio no lo trae ya.
 */
export function urlSitio(ruta: string, sitio: string): string {
  const base = sitio.replace(/\/+$/, "");
  const conPrefijo = BASE_PATH && !base.endsWith(BASE_PATH) ? `${base}${BASE_PATH}` : base;
  return `${conPrefijo}${ruta}`;
}

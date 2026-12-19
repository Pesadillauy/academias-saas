/** Prefijo de la app cuando se sirve bajo una subruta (p. ej. noxpory.com/academias). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Para <a>, <form action> e imágenes guardadas como rutas locales ("/demo/x.svg"). next/link y redirect() ya lo agregan solos. */
export function conBase(ruta: string | null | undefined): string {
  if (!ruta) return "";
  return ruta.startsWith("/") && !ruta.startsWith("//") ? `${BASE_PATH}${ruta}` : ruta;
}

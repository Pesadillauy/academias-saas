/**
 * Permiso para las cookies que no hacen falta para usar la página (guía de cookies de la URCDP, docs/11-legales-uruguay.md).
 * "si" o "no". Sin un "si" no se guarda en el navegador qué rubros mira ni de qué anuncio vino (el anuncio queda en la
 * memoria de la página y pasa a la cuenta si ingresa en la misma visita), y los enlaces de academias o de amigos duran hasta cerrar el navegador: sin eso no se puede aplicar lo que la persona vino a buscar.
 */
export const COOKIE_PERMISO = "pulso_permiso";
export const DURACION_PERMISO = 180 * 86400;
const DURACION_ENLACE = 30 * 86400;

/** Sin permiso, la cookie se borra al cerrar el navegador. */
export const duracionEnlace = (permiso: string | undefined): { maxAge?: number } => (permiso === "si" ? { maxAge: DURACION_ENLACE } : {});

/** Lleva en la dirección el anuncio por el que llegó: del enlace a la página, y del ingreso a la cuenta. */
export const PARAMETRO_ANUNCIO = "anuncio";
export function conAnuncio(ruta: string, id: string): string {
  const [, camino, ancla] = /^([^#]*)(.*)$/.exec(ruta)!;
  return `${camino}${camino.includes("?") ? "&" : "?"}${PARAMETRO_ANUNCIO}=${id}${ancla}`;
}
/** Separa el anuncio de la dirección a la que hay que volver. */
export function sacarAnuncio(ruta: string): { ruta: string; anuncio?: string } {
  const url = new URL(ruta, "http://x"), anuncio = url.searchParams.get(PARAMETRO_ANUNCIO);
  if (anuncio === null) return { ruta };
  url.searchParams.delete(PARAMETRO_ANUNCIO);
  return { ruta: url.pathname + url.search + url.hash, anuncio };
}

/** Avisos entre componentes del navegador. */
export const EVENTO_PERMISO = "pulso:permiso";
export const EVENTO_ELEGIR = "pulso:elegir-cookies";

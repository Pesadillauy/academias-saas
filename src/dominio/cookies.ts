/**
 * Permiso para las cookies que no hacen falta para usar la página (guía de cookies de la URCDP, docs/11-legales-uruguay.md).
 * "si" o "no". Sin respuesta no se guarda qué rubros mira ni de qué anuncio vino, y los enlaces de academias o de
 * amigos duran hasta cerrar el navegador: sin eso no se puede aplicar lo que la persona vino a buscar.
 */
export const COOKIE_PERMISO = "pulso_cookies";
export const DURACION_PERMISO = 180 * 86400;
const DURACION_ENLACE = 30 * 86400;

/** Sin permiso, la cookie se borra al cerrar el navegador. */
export const duracionEnlace = (permiso: string | undefined): { maxAge?: number } => (permiso === "si" ? { maxAge: DURACION_ENLACE } : {});

/** Lleva en la dirección el anuncio por el que llegó, hasta que la persona responda. */
export const PARAMETRO_ANUNCIO = "anuncio";
export const conAnuncio = (ruta: string, id: string) => `${ruta}${ruta.includes("?") ? "&" : "?"}${PARAMETRO_ANUNCIO}=${id}`;

/** Avisos entre componentes del navegador. */
export const EVENTO_PERMISO = "pulso:permiso";
export const EVENTO_ELEGIR = "pulso:elegir-cookies";

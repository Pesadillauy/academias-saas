import { COOKIE_PERMISO } from "@/dominio/cookies";

/** Solo en el navegador. */
export const leerCookie = (nombre: string) => document.cookie.split("; ").find((c) => c.startsWith(nombre + "="))?.slice(nombre.length + 1);
export const permisoCookies = () => leerCookie(COOKIE_PERMISO);
/** Con sesión no se pregunta: aceptó la Política de privacidad y sus gustos se guardan en la cuenta. */
export const haySesion = () => /(^|; )sb-[^=]+-auth-token/.test(document.cookie);

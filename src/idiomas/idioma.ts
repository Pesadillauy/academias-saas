/**
 * Idioma de quien mira. Los textos se escriben en español en el código y `scripts/idiomas` les suma el portugués
 * al compilar, llamando a `enPortugues()` en cada uno. Cómo se usa: docs/10-idiomas.md
 */
export type Idioma = "es" | "pt";
export const COOKIE_IDIOMA = "pulso_idioma";

interface Pedido { idioma: Idioma; ruta: string }
interface Almacen { getStore(): Pedido | undefined; run<T>(p: Pedido, f: () => T): T }
/** Lo crea `servidor.ts` al arrancar. Va en globalThis porque Next compila varias copias de este archivo. */
export const ALMACEN = Symbol.for("pulsolook.idioma");
export const pedidoActual = () => (globalThis as { [ALMACEN]?: Almacen })[ALMACEN]?.getStore();

export const enPortugues = (): boolean =>
  typeof document === "undefined" ? pedidoActual()?.idioma === "pt" : document.documentElement.lang.startsWith("pt");
export const idiomaActual = (): Idioma => (enPortugues() ? "pt" : "es");

/** Corre algo en el idioma de otra persona, como el correo que va a recibir. */
export const conIdioma = <T,>(idioma: Idioma, f: () => T): T => {
  const almacen = (globalThis as { [ALMACEN]?: Almacen })[ALMACEN];
  return almacen ? almacen.run({ idioma, ruta: "" }, f) : f();
};

/** `/pt/…` y `/es/…` abren la misma página en ese idioma: sirven para compartir el enlace. */
export const RUTA_IDIOMA = /^\/(es|pt)(?=\/|$)/;

/** El idioma del enlace; si no trae, lo que eligió la persona; si no eligió, el de su celular. Todo lo que no es portugués va en español. */
export function elegirIdioma(ruta: string, cookies: string | undefined, aceptados: string | undefined): Idioma {
  const elegido = RUTA_IDIOMA.exec(ruta)?.[1] ?? new RegExp(`(?:^|;\\s*)${COOKIE_IDIOMA}=(es|pt)(?:;|$)`).exec(cookies ?? "")?.[1];
  if (elegido) return elegido as Idioma;
  return /^\s*pt\b/i.test(aceptados ?? "") ? "pt" : "es";
}

// Para las listas que se arman una sola vez al cargar el archivo: el texto se elige recién al leerlo.
class Diferido { constructor(readonly leer: () => unknown) {} }
export const diferido = (leer: () => unknown) => new Diferido(leer) as never;
export function lista<T>(items: T[]): T[] {
  items.forEach((v, i) => { if (v instanceof Diferido) Object.defineProperty(items, i, { get: v.leer as () => T, enumerable: true, configurable: true }); });
  return items;
}

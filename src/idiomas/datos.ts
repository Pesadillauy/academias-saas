import { enPortugues, pedidoActual } from "./idioma";
import textos from "./pt-datos.json";

/**
 * Lo que está escrito en la base y es nuestro (rubros, planes, insignias, desafíos y avisos de error) también va
 * en portugués. Lo que escriben las personas no se toca, y en Administración se ve siempre el texto guardado.
 */
const TABLAS = /^(rubros?|categorias?|planes|plan|badges?|desafios?)$/;
const CAMPOS = /^(nombre|nombre_corto|descripcion|beneficios|titulo|consigna|receta)$/;
const SUELTOS = /^(rubro|rubro_nombre)$/;

const GUIA = "(texto nuestro)";

const exactos = textos as Record<string, string>;
/** Los errores que llevan un dato adentro se anotan con % en su lugar, como en la base. */
const conDato = Object.entries(exactos).filter(([es]) => es.includes("%") && !/\d\s?%/.test(es)).map(([es, pt]) =>
  [new RegExp(`^${es.split("%").map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.*)")}$`), pt] as const);

const texto = (s: string) => (Object.hasOwn(exactos, s) ? exactos[s] : s);
export function traducirMensaje(s: string): string {
  if (Object.hasOwn(exactos, s)) return exactos[s];
  for (const [patron, pt] of conDato) {
    const m = patron.exec(s);
    if (m) { let i = 0; return pt.replace(/%/g, () => m[++i] ?? ""); }
  }
  return s;
}

/** `donde` es la tabla o el nombre con el que se pidió lo relacionado (`rubro:rubros(nombre)`). */
export function traducirDatos(valor: unknown, donde: string): unknown {
  if (Array.isArray(valor)) return valor.map((v) => traducirDatos(v, donde));
  if (typeof valor === "string") return donde === GUIA ? texto(valor) : valor;
  if (!valor || typeof valor !== "object") return valor;
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => {
    const nuestro = donde === GUIA || SUELTOS.test(k) || (TABLAS.test(donde) && CAMPOS.test(k));
    // Lo nuestro se traduce entero, como los ejemplos de receta de cada rubro.
    return [k, traducirDatos(v, nuestro ? GUIA : k)];
  }));
}

/** `fetch` de los clientes de Supabase del servidor. En español no hace nada. */
export const fetchTraducido: typeof fetch = async (entrada, opciones) => {
  const r = await fetch(entrada, opciones);
  if (!enPortugues() || /^\/admin\b/.test(pedidoActual()?.ruta ?? "")) return r;
  const tabla = /\/rest\/v1\/(?:rpc\/)?([\w-]+)/.exec(String(entrada instanceof Request ? entrada.url : entrada))?.[1];
  if (!tabla || !/json/.test(r.headers.get("content-type") ?? "")) return r;
  const crudo = await r.text();
  let cuerpo = crudo;
  try {
    const datos = JSON.parse(crudo);
    cuerpo = JSON.stringify(r.ok ? traducirDatos(datos, tabla) : { ...datos, message: traducirMensaje(datos.message ?? "") });
  } catch { /* Vacío: queda como vino. */ }
  const encabezados = new Headers(r.headers);
  // Ya se descomprimió y pudo cambiar de largo.
  encabezados.delete("content-encoding"); encabezados.delete("content-length");
  return new Response([204, 304].includes(r.status) ? null : cuerpo, { status: r.status, statusText: r.statusText, headers: encabezados });
};

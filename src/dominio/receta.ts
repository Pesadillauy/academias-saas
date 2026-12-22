/**
 * Receta de un look: con qué se hizo, con qué medidas y en cuánto tiempo. Se guarda en trabajos.receta (jsonb).
 * Sirve para cualquier rubro: lo que se sugiere anotar es un dato del rubro (rubros.receta). Puro, sin IO.
 */
export const MAX_PRODUCTOS = 15, MAX_DATOS = 12, MAX_PASOS = 15, MAX_MINUTOS = 1440;
export const LARGO = { nombre: 80, marca: 60, cantidad: 60, dato: 60, valor: 120, paso: 300, nota: 400 } as const;

/** producto_id: el mismo producto en la Tienda, si quien publicó lo eligió de ahí. Puede dejar de existir. */
export interface Producto { nombre: string; marca?: string; cantidad?: string; producto_id?: string }
export interface Dato { nombre: string; valor: string }
export interface Receta {
  productos: Producto[];
  /** Medidas del oficio: peine, oxidante, forma, temperatura… */
  datos: Dato[];
  pasos: string[];
  minutos?: number;
  nota?: string;
}
export interface GuiaReceta { producto: string; cantidad: string; pasos: string; datos: { nombre: string; ejemplo: string }[] }

export const recetaVacia = (): Receta => ({ productos: [{ nombre: "" }], datos: [], pasos: [] });

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const objeto = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max).trim() : "");
const lista = (v: unknown) => (Array.isArray(v) ? v : []);

/** Descarta lo vacío o inválido. Devuelve null si no queda nada. Nunca lanza. */
export function normalizarReceta(v: unknown): Receta | null {
  const d = objeto(v);
  const productos = lista(d.productos).flatMap((x): Producto[] => {
    const p = objeto(x), nombre = texto(p.nombre, LARGO.nombre), marca = texto(p.marca, LARGO.marca), cantidad = texto(p.cantidad, LARGO.cantidad), id = texto(p.producto_id, 36);
    return nombre ? [{ nombre, ...(marca && { marca }), ...(cantidad && { cantidad }), ...(UUID.test(id) && { producto_id: id }) }] : [];
  }).slice(0, MAX_PRODUCTOS);
  const datos = lista(d.datos).flatMap((x): Dato[] => {
    const p = objeto(x), nombre = texto(p.nombre, LARGO.dato), valor = texto(p.valor, LARGO.valor);
    return nombre && valor ? [{ nombre, valor }] : [];
  }).slice(0, MAX_DATOS);
  const pasos = lista(d.pasos).map((x) => texto(x, LARGO.paso)).filter(Boolean).slice(0, MAX_PASOS);
  const minutos = Math.round(Number(d.minutos)), nota = texto(d.nota, LARGO.nota);
  const conTiempo = minutos >= 1 && minutos <= MAX_MINUTOS;
  if (!productos.length && !datos.length && !pasos.length && !conTiempo && !nota) return null;
  return { productos, datos, pasos, ...(conTiempo && { minutos }), ...(nota && { nota }) };
}

/** La receta llega de un formulario como texto JSON. */
export function leerReceta(v: unknown): Receta | null {
  if (typeof v !== "string" || !v || v.length > 40000) return null;
  try { return normalizarReceta(JSON.parse(v)); } catch { return null; }
}

/** Qué sugerir en el editor. Un rubro nuevo, sin guía propia, usa los campos generales. */
export function guiaReceta(v: unknown): GuiaReceta {
  const d = objeto(v);
  const datos = lista(d.datos).flatMap((x) => {
    const p = objeto(x), nombre = texto(p.nombre, LARGO.dato);
    return nombre ? [{ nombre, ejemplo: texto(p.ejemplo, LARGO.valor) }] : [];
  }).slice(0, MAX_DATOS);
  return {
    producto: texto(d.producto, LARGO.nombre) || "Nombre del producto",
    cantidad: texto(d.cantidad, LARGO.cantidad) || "Cuánto usaste",
    pasos: texto(d.pasos, 600) || "Preparar la zona\nAplicar y dejar actuar",
    datos: datos.length ? datos : [{ nombre: "Herramienta", ejemplo: "La que usaste" }, { nombre: "Medida", ejemplo: "Largo, número o tamaño" }, { nombre: "Técnica", ejemplo: "Cómo se llama" }],
  };
}

export function duracion(minutos: number): string {
  const h = Math.floor(minutos / 60), m = minutos % 60;
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ");
}

/** "4 productos · 3 medidas · 1 h 20 min": hasta dos cuentas y el tiempo, para que entre en un renglón. */
export function resumenReceta(r: Receta): string {
  const cuenta = (n: number, uno: string, varios: string) => n > 0 && `${n} ${n === 1 ? uno : varios}`;
  const cuentas = [cuenta(r.productos.length, "producto", "productos"), cuenta(r.datos.length, "medida", "medidas"), cuenta(r.pasos.length, "paso", "pasos")].filter(Boolean).slice(0, 2);
  return [...cuentas, r.minutos && duracion(r.minutos)].filter(Boolean).join(" · ") || "Consejos";
}

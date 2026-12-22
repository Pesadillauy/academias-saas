/** Motivos de denuncia. `menor` esconde la publicación enseguida: la base usa ese mismo nombre. */
export const MOTIVOS = [
  ["menor", "Aparece un menor y no debería"],
  ["sin_permiso", "Aparezco yo, o un cliente mío, sin permiso"],
  ["acoso", "Acoso, insultos o amenazas"],
  ["discriminacion", "Discriminación"],
  ["sexual", "Contenido sexual"],
  ["riesgo", "Técnica o producto peligroso"],
  ["engano", "Engaño, spam o cuenta falsa"],
  ["copia", "Es un trabajo mío y lo copiaron"],
  ["otro", "Otro motivo"],
] as const;
const nombresMotivo = new Map<string, string>(MOTIVOS);
/** Las denuncias viejas guardaron el texto, no la clave. */
export const nombreMotivo = (m: string) => nombresMotivo.get(m) ?? m;
export const esMotivo = (m: unknown): m is (typeof MOTIVOS)[number][0] => typeof m === "string" && nombresMotivo.has(m);
/** Lo más delicado primero; a igual motivo, lo más viejo. */
const URGENTES = ["menor", "sexual", "acoso", "sin_permiso"];
const urgencia = (m: string) => { const n = URGENTES.indexOf(m); return n < 0 ? URGENTES.length : n; };

export interface FilaDenuncia { id: string; tipo: string; elemento: string; motivo: string; detalle: string | null; creado: string }
export interface GrupoDenuncias<T extends FilaDenuncia> { principal: T; todas: T[]; motivos: string[] }
/** Varias denuncias de lo mismo se resuelven juntas. */
export function agruparDenuncias<T extends FilaDenuncia>(filas: T[]): GrupoDenuncias<T>[] {
  const grupos = new Map<string, T[]>();
  for (const f of filas) grupos.set(f.tipo + f.elemento, [...(grupos.get(f.tipo + f.elemento) ?? []), f]);
  return [...grupos.values()].map((todas) => {
    const orden = [...todas].sort((a, b) => urgencia(a.motivo) - urgencia(b.motivo) || a.creado.localeCompare(b.creado));
    return { principal: orden[0], todas: orden, motivos: [...new Set(orden.map((f) => nombreMotivo(f.motivo)))] };
  }).sort((a, b) => urgencia(a.principal.motivo) - urgencia(b.principal.motivo) || a.principal.creado.localeCompare(b.principal.creado));
}

/** Quién aparece en lo que se publica. */
export const PERSONAS = [
  ["nadie", "Nadie reconocible"],
  ["yo", "Solo yo"],
  ["adulto", "Otra persona adulta"],
  ["menor", "Un menor de 18"],
] as const;
export type QuienAparece = (typeof PERSONAS)[number][0];
/** Devuelve quién aparece o qué falta confirmar. */
export function leerPermiso(personas: unknown, permiso: boolean): { valor: QuienAparece; error?: undefined } | { valor?: undefined; error: string } {
  const valor = PERSONAS.find(([k]) => k === personas)?.[0];
  if (!valor) return { error: "Elegí quién aparece." };
  if (valor === "adulto" && !permiso) return { error: "Confirmá que esa persona te dio permiso." };
  if (valor === "menor" && !permiso) return { error: "Para mostrar a un menor necesitás la autorización de su madre, padre o tutor." };
  return { valor };
}

export const TEMAS_AYUDA = [
  ["devolucion", "Quiero que me devuelvan la plata"],
  ["pago", "Un problema con un pago"],
  ["curso", "Un curso o una academia"],
  ["cuenta", "Mi cuenta"],
  ["imagen", "Publicaron una foto mía o de mi hijo"],
  ["otro", "Otra cosa"],
] as const;
const nombresTema = new Map<string, string>([...TEMAS_AYUDA, ["devolucion", "Devolución"], ["pago", "Problema con un pago"], ["curso", "Curso o academia"], ["imagen", "Foto sin permiso"], ["moderacion", "Aviso de PulsoLook"]]);
export const nombreTema = (t: string) => nombresTema.get(t) ?? "Consulta";
/** Sin cuenta no hay compras ni cuenta de las que hablar, salvo que no pueda entrar. */
export const TEMAS_SIN_CUENTA = TEMAS_AYUDA.filter(([k]) => k !== "devolucion");
export const esTema = (t: unknown): t is (typeof TEMAS_AYUDA)[number][0] => TEMAS_AYUDA.some(([k]) => k === t);

/**
 * Último día para arrepentirse de una compra a distancia en Uruguay: 5 días hábiles, contados desde el día siguiente.
 * No descuenta feriados, así que puede terminar antes de lo que corresponde: es una guía, no un rechazo automático.
 */
export function ultimoDiaArrepentimiento(compra: string): Date {
  const dia = new Date(Date.parse(compra) - 3 * 3600000);
  for (let habiles = 0; habiles < 5;) {
    dia.setUTCDate(dia.getUTCDate() + 1);
    if (dia.getUTCDay() % 6) habiles++;
  }
  // El final de ese día en Montevideo.
  return new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate() + 1, 3) - 1);
}

/**
 * El local físico de una academia o profesional (columna local_fisico): fotos, dirección y horario.
 * Se valida al guardar y también al leer. Puro, sin IO.
 */
export const MAX_FOTOS_LOCAL = 4;
export interface FichaLocal { nombre?: string; direccion?: string; ciudad?: string; horario?: string; fotos: string[] }

/** Devuelve null si no hay nada para mostrar. */
export function normalizarLocal(v: unknown): FichaLocal | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  const texto = (k: string, max: number) => (typeof d[k] === "string" ? (d[k] as string).trim().slice(0, max) : "") || undefined;
  const l = {
    nombre: texto("nombre", 80), direccion: texto("direccion", 160), ciudad: texto("ciudad", 80), horario: texto("horario", 300),
    fotos: Array.isArray(d.fotos) ? [...new Set(d.fotos.filter((f): f is string => typeof f === "string" && f.length <= 400 && /^https:\/\/[a-z0-9.-]+\/[^\s"'<>\\]+$/i.test(f)))].slice(0, MAX_FOTOS_LOCAL) : [],
  };
  return l.fotos.length || l.nombre || l.direccion || l.ciudad || l.horario ? (Object.fromEntries(Object.entries(l).filter(([, x]) => x !== undefined)) as unknown as FichaLocal) : null;
}

/** Abre el mapa del teléfono o de la computadora. Sin dirección no hay enlace. */
export const comoLlegar = (l: FichaLocal | null) =>
  l?.direccion ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([l.direccion, l.ciudad].filter(Boolean).join(", ")) : null;

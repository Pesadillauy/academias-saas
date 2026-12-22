/**
 * Datos de quien vende un curso o una mentoría (columna academias.datos_vendedor). En Uruguay hay que mostrarlos
 * antes de la compra: Decreto 51/026 y artículo 2 del Decreto 167/021. Puro, sin IO.
 */
export interface DatosVendedor { razon: string; identificacion: string; domicilio: string; correo: string }
const LARGOS: Record<keyof DatosVendedor, number> = { razon: 120, identificacion: 40, domicilio: 200, correo: 200 };

/** Devuelve null si falta algo: los datos se muestran completos o no se muestran. */
export function normalizarVendedor(v: unknown): DatosVendedor | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  const s = Object.fromEntries(Object.entries(LARGOS).map(([k, max]) => [k, typeof d[k] === "string" ? (d[k] as string).replace(/\s+/g, " ").trim().slice(0, max) : ""])) as unknown as DatosVendedor;
  return s.razon.length > 1 && s.identificacion.length > 3 && s.domicilio.length > 4 && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(s.correo) ? s : null;
}

/** Reglas de publicidad. Los valores viven en la tabla publicidad_config y los cambia el admin. */
export interface ReglasPublicidad {
  venta_activa: boolean; moneda: string;
  minimo_diario_centavos: number; maximo_diario_centavos: number;
  dias_minimos: number; dias_maximos: number;
  lugares: number; fundadores_cupo: number; fundadores_dias: number; fundador_equivale_centavos: number;
}
/** Un lugar ocupado hoy. academia_id y curso_id solo vienen si es de quien consulta. */
export interface Lugar { posicion: number; peso: number; pagada: boolean; academia_id: string | null; curso_id: string | null }
/** curso_id null = se promociona la academia. */
export interface Objetivo { academia_id: string; curso_id: string | null }

/** Cuántos anuncios se muestran por visita. Cuáles y en qué orden lo sortea la base: ver 0027_publicidad_algoritmo.sql. */
export const ANUNCIOS_POR_VISITA = 6;

const esDe = (l: Lugar, o: Objetivo) => l.academia_id === o.academia_id && l.curso_id === o.curso_id;

export const quedanLugares = (lugares: Lugar[], reglas: Pick<ReglasPublicidad, "lugares">, objetivo: Objetivo) =>
  lugares.filter((l) => l.pagada).length < reglas.lugares || lugares.some((l) => l.pagada && esDe(l, objetivo));

/** "3", "3,50" o "3.50" → centavos. null si no es un monto. */
export function aCentavos(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  return /^\d{1,9}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
}

/** Montos siempre en centavos (enteros). */
export type Moneda = string; // ISO-4217: ARS, UYU, MXN, USD...

export interface Monto {
  centavos: number;
  moneda: Moneda;
}

export function formatearMonto({ centavos, moneda }: Monto, locale = "es-UY"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: moneda, maximumFractionDigits: 2 }).format(centavos / 100);
}

/** Aplica puntos básicos con redondeo bancario hacia el entero más cercano. */
export function aplicarBps(centavos: number, bps: number): number {
  return Math.round((centavos * bps) / 10_000);
}

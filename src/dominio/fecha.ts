/** Antigüedad corta para el muro: "ahora", "hace 5 min", "hace 3 h", "hace 2 d" o la fecha. */
export function haceCuanto(fecha: string, ahora: number): string {
  const min = Math.floor((ahora - Date.parse(fecha)) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  if (min < 1440) return `hace ${Math.floor(min / 60)} h`;
  if (min < 10080) return `hace ${Math.floor(min / 1440)} d`;
  return fechaCorta(fecha);
}

export const fechaCorta = (fecha: string) => new Date(fecha).toLocaleDateString("es-UY", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Montevideo" });

/** Los últimos doce meses de Uruguay ("2026-12"), el actual primero. */
export function ultimosMeses(ahora: Date): string[] {
  const [a, m] = ahora.toLocaleDateString("en-CA", { timeZone: "America/Montevideo" }).split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(a, m - 1 - i, 1)).toISOString().slice(0, 7));
}
export const nombreMes = (mes: string) => new Date(`${mes}-01T12:00:00Z`).toLocaleDateString("es-UY", { month: "long", year: "numeric", timeZone: "UTC" });

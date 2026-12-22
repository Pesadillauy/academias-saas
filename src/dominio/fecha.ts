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

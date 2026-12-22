export const VOTOS_POR_PERSONA = 3;

export interface Desafio {
  id: string; titulo: string; consigna: string; rubro_id: string | null;
  empieza_en: string; cierra_envios_en: string; termina_en: string; estado: "programado" | "finalizado" | "cancelado"; finalizado_en: string | null;
}
/** proximo → abierto (se participa y se vota) → votacion (solo se vota) → recuento → finalizado. */
export type FaseDesafio = "proximo" | "abierto" | "votacion" | "recuento" | "finalizado" | "cancelado";

export function faseDesafio(d: Pick<Desafio, "estado" | "empieza_en" | "cierra_envios_en" | "termina_en">, ahora: number): FaseDesafio {
  if (d.estado !== "programado") return d.estado;
  if (ahora < Date.parse(d.empieza_en)) return "proximo";
  if (ahora < Date.parse(d.cierra_envios_en)) return "abierto";
  return ahora < Date.parse(d.termina_en) ? "votacion" : "recuento";
}

const HORA = 3600000, DIA = 24 * HORA;
export function faltan(hasta: string, ahora: number): string {
  const ms = Date.parse(hasta) - ahora;
  if (ms < HORA) return "Queda menos de una hora";
  const [n, unidad] = ms < 2 * DIA ? [Math.floor(ms / HORA), "hora"] : [Math.floor(ms / DIA), "día"];
  return n === 1 ? `Queda 1 ${unidad}` : `Quedan ${n} ${unidad}s`;
}

/** Una línea con lo que se puede hacer hoy. */
export function resumenFase(d: Desafio, ahora: number): string {
  switch (faseDesafio(d, ahora)) {
    case "proximo": return `Empieza el ${dia(d.empieza_en)}`;
    case "abierto": return `${faltan(d.cierra_envios_en, ahora)} para participar`;
    case "votacion": return `${faltan(d.termina_en, ahora)} para votar`;
    case "recuento": return "Estamos contando los votos";
    case "finalizado": return `Terminó el ${ultimoDia(d.termina_en)}`;
    case "cancelado": return "Se canceló";
  }
}

const ZONA = "America/Montevideo";
export const dia = (fecha: string | number) => new Date(fecha).toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long", timeZone: ZONA });
/** Los plazos vencen a medianoche: para la gente, el último día es el anterior. */
export const ultimoDia = (fecha: string) => dia(Date.parse(fecha) - 1);

// En Administración se eligen días completos de Montevideo, que está siempre en UTC-3.
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const comienzo = (fecha: string) => Date.parse(`${fecha}T00:00:00-03:00`);
/** Día de Montevideo como lo usa <input type="date">. */
export const aFecha = (momento: number) => new Date(momento - 3 * HORA).toISOString().slice(0, 10);
export const fechasDe = (d: Pick<Desafio, "empieza_en" | "cierra_envios_en" | "termina_en">) =>
  ({ empieza: aFecha(Date.parse(d.empieza_en)), envios: aFecha(Date.parse(d.cierra_envios_en) - 1), termina: aFecha(Date.parse(d.termina_en) - 1) });

export function plazos(f: { empieza: string; envios: string; termina: string }): { empieza_en: string; cierra_envios_en: string; termina_en: string } | { error: string } {
  const [empieza, envios, termina] = [f.empieza, f.envios, f.termina].map((x) => (FECHA.test(x) ? comienzo(x) : NaN));
  if ([empieza, envios, termina].some(Number.isNaN)) return { error: "Completá las tres fechas" };
  if (envios < empieza) return { error: "El último día para participar no puede ser antes de que empiece" };
  if (termina < envios) return { error: "El último día para votar no puede ser antes del último para participar" };
  return { empieza_en: new Date(empieza).toISOString(), cierra_envios_en: new Date(envios + DIA).toISOString(), termina_en: new Date(termina + DIA).toISOString() };
}

/** Próxima semana sin desafío: de lunes a viernes se participa, hasta el domingo se vota. */
export function semanaSugerida(ahora: number, terminan: string[]): { empieza: string; envios: string; termina: string } {
  let lunes = comienzo(aFecha(Math.max(ahora, ...terminan.map((t) => Date.parse(t) - 1))));
  do lunes += DIA; while (new Date(lunes).getUTCDay() !== 1);
  return { empieza: aFecha(lunes), envios: aFecha(lunes + 4 * DIA), termina: aFecha(lunes + 6 * DIA) };
}

/** El que más le importa a esta persona: primero sus rubros, después los que son para todos. */
export function elegirDesafio<T extends { rubro: string | null }>(abiertos: T[], gustos: string[]): T | undefined {
  const lugar = (d: T) => (d.rubro === null ? gustos.length : gustos.includes(d.rubro) ? gustos.indexOf(d.rubro) : gustos.length + 1);
  return [...abiertos].sort((a, b) => lugar(a) - lugar(b))[0];
}

export const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** De dónde llega cada alumno. Las reglas se aplican en la base (0080_origen_alumnos.sql); acá está lo que se muestra. */
export const COOKIE_LLEGADAS = "pulso_llegadas";
const MAXIMO = 10;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export const DESCUENTOS = [0, 5, 10, 15, 20, 25, 30, 40, 50];

export type Origen = "docente" | "publicidad" | "pulsolook";
export interface ReglasOrigen { docente_bps: number; publicidad_bps: number; dias: number }

export const leerLlegadas = (v: string | undefined): string[] => [...new Set((v ?? "").split(","))].filter((x) => UUID.test(x)).slice(0, MAXIMO);
/** Se guardan las primeras: cuenta quien trajo antes a la persona. */
export const sumarLlegada = (lista: string[], id: string): string => leerLlegadas([...lista, id].join(",")).join(",");

/** La misma cuenta que hace la base al crear la orden. */
export const conDescuento = (centavos: number, porcentaje: number): number => centavos - Math.floor((centavos * porcentaje) / 100);

/** Lo que paga quien vende cuando el alumno llega por su enlace: nunca más que la comisión de su plan. */
export const bpsPorEnlace = (planBps: number, r: ReglasOrigen): number => Math.min(planBps, r.docente_bps);

/** "Instagram verano 2027" → "instagram-verano-2027" */
export const slugCampana = (nombre: string): string =>
  nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");

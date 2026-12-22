/** Mentoría uno a uno. Los plazos los hace cumplir la base (0035_mentoria.sql); acá solo deciden qué se muestra. */
export type EstadoReserva = "pendiente" | "confirmada" | "sin_horario" | "por_devolver" | "reembolsada" | "cancelada";
export interface Reserva {
  estado: EstadoReserva; inicia_en: string; termina_en: string; vence_en: string;
  docente_entro_en: string | null; alumno_entro_en: string | null;
}
export type Situacion = "por_pagar" | "vencida" | "proxima" | "abierta" | "terminada" | "sin_horario" | "por_devolver" | "reembolsada" | "cancelada";

export const DURACIONES = [20, 30, 45, 60, 90] as const;
export const HORAS_AVISO = 24;
export const MAX_ARCHIVOS = 5;
export const MAX_MB = 50;
const MIN = 60_000;

export const cierreSala = (r: Pick<Reserva, "termina_en">) => Date.parse(r.termina_en) + 15 * MIN;

export function situacion(r: Reserva, ahora: number): Situacion {
  if (r.estado === "pendiente") return Date.parse(r.vence_en) > ahora ? "por_pagar" : "vencida";
  if (r.estado !== "confirmada") return r.estado;
  if (ahora > cierreSala(r)) return "terminada";
  return ahora >= Date.parse(r.inicia_en) - 10 * MIN ? "abierta" : "proxima";
}

/** El alumno cambia el horario hasta 24 horas antes. */
export const aTiempo = (r: Reserva, ahora: number) => r.estado === "confirmada" && Date.parse(r.inicia_en) - ahora > HORAS_AVISO * 60 * MIN;

/** Cancela con devolución hasta que empieza: es su derecho a arrepentirse (Ley 17.250, artículo 16). */
export const puedeCancelar = (r: Reserva, ahora: number) => r.estado === "confirmada" && ahora < Date.parse(r.inicia_en);

/** Pasados 15 minutos sin el docente, el alumno puede pedir su dinero durante una semana. */
export const docenteAusente = (r: Reserva, ahora: number) =>
  r.estado === "confirmada" && !r.docente_entro_en && ahora >= Date.parse(r.inicia_en) + 15 * MIN && ahora <= Date.parse(r.termina_en) + 7 * 1440 * MIN;

export const ETIQUETA: Record<Situacion, [string, "stone" | "verde" | "ambar" | "rojo" | "azul"]> = {
  por_pagar: ["Falta pagar", "ambar"],
  vencida: ["No se completó el pago", "stone"],
  proxima: ["Confirmada", "verde"],
  abierta: ["Es ahora", "azul"],
  terminada: ["Terminada", "stone"],
  sin_horario: ["Falta elegir otro horario", "ambar"],
  por_devolver: ["Devolución en proceso", "ambar"],
  reembolsada: ["Dinero devuelto", "stone"],
  cancelada: ["Cancelada", "stone"],
};

/** Agrupa horarios por día en la zona de quien mira. `zona` sin definir = la del dispositivo. */
export function porDia(inicios: string[], zona?: string): { dia: string; inicios: string[] }[] {
  const dias = new Map<string, string[]>();
  for (const i of inicios) {
    const dia = new Date(i).toLocaleDateString("en-CA", { timeZone: zona });
    dias.set(dia, [...(dias.get(dia) ?? []), i]);
  }
  return [...dias].map(([dia, inicios]) => ({ dia, inicios }));
}

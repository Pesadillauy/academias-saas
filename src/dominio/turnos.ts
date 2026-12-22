/** Reserva de turnos: datos de la agenda y cómo se muestran las horas. Puro, sin IO. */
export interface Servicio { id?: string; nombre: string; duracion_min: number; precio_centavos: number | null; moneda: string }
export interface Horario { dia: number; desde: string; hasta: string }
export interface Cerrado { desde: string; hasta: string }
export interface Agenda {
  activa: boolean; confirma_sola: boolean; puestos: number; paso_min: number; anticipacion_horas: number; dias_adelante: number; zona: string; aclaracion: string;
  servicios: Servicio[]; horarios: Horario[]; cerrados: Cerrado[];
}
export type EstadoTurno = "pendiente" | "confirmado" | "cancelado";

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const DURACIONES = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
export const PASOS = [15, 20, 30, 45, 60];
export const ANTICIPACIONES: [number, string][] = [[0, "Hasta último momento"], [1, "1 hora antes"], [2, "2 horas antes"], [4, "4 horas antes"], [12, "12 horas antes"], [24, "1 día antes"], [48, "2 días antes"]];
export const ALCANCES: [number, string][] = [[7, "1 semana"], [14, "2 semanas"], [30, "1 mes"], [60, "2 meses"], [90, "3 meses"]];
export const MONEDAS = ["UYU", "ARS", "BRL", "BOB", "CLP", "COP", "CRC", "DOP", "GTQ", "HNL", "MXN", "NIO", "PEN", "PYG", "VES", "USD", "EUR"];
export const ZONAS: [string, string][] = [
  ["America/Montevideo", "Uruguay"], ["America/Argentina/Buenos_Aires", "Argentina"], ["America/La_Paz", "Bolivia"], ["America/Sao_Paulo", "Brasil (São Paulo)"],
  ["America/Santiago", "Chile"], ["America/Bogota", "Colombia"], ["America/Costa_Rica", "Costa Rica"], ["America/Guayaquil", "Ecuador"], ["America/El_Salvador", "El Salvador"],
  ["Europe/Madrid", "España"], ["America/Guatemala", "Guatemala"], ["America/Tegucigalpa", "Honduras"], ["America/Mexico_City", "México (centro)"], ["America/Tijuana", "México (Tijuana)"],
  ["America/Cancun", "México (Cancún)"], ["America/Managua", "Nicaragua"], ["America/Panama", "Panamá"], ["America/Asuncion", "Paraguay"], ["America/Lima", "Perú"],
  ["America/Puerto_Rico", "Puerto Rico"], ["America/Santo_Domingo", "República Dominicana"], ["America/Caracas", "Venezuela"], ["America/New_York", "Estados Unidos (este)"], ["America/Los_Angeles", "Estados Unidos (oeste)"],
];
export const AGENDA_NUEVA: Agenda = {
  activa: true, confirma_sola: true, puestos: 1, paso_min: 30, anticipacion_horas: 2, dias_adelante: 30, zona: "America/Montevideo", aclaracion: "", servicios: [], cerrados: [],
  horarios: [1, 2, 3, 4, 5].map((dia) => ({ dia, desde: "10:00", hasta: "19:00" })),
};

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/, FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (v: string) => FECHA.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

/** "850", "1.250" o "850,50" a centavos. null si está vacío, undefined si no se entiende. */
export function leerPrecio(v: string): number | null | undefined {
  const t = v.replace(/[\s$]/g, "");
  if (!t) return null;
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$|^\d+\.\d{1,2}$/.test(t)) return undefined;
  const n = Math.round(Number(/^\d+\.\d{1,2}$/.test(t) ? t : t.replace(/\./g, "").replace(",", ".")) * 100);
  return n > 0 && n <= 1e12 ? n : undefined;
}

/** Lee el formulario de la agenda. Cada fila manda sus campos en el mismo orden. */
export function leerAgenda(fd: FormData): { error: string } | Agenda {
  const v = (k: string) => String(fd.get(k) ?? "").trim(), lista = (k: string) => fd.getAll(k).map((x) => String(x).trim());
  const de = (k: string, opciones: readonly number[], si: number) => (opciones.includes(Number(v(k))) && v(k) ? Number(v(k)) : si);

  const servicios: Servicio[] = [];
  const ids = lista("servicio_id"), duraciones = lista("servicio_duracion"), precios = lista("servicio_precio");
  for (const [i, nombre] of lista("servicio_nombre").entries()) {
    if (!nombre && !precios[i]) continue;
    if (nombre.length < 2 || nombre.length > 80) return { error: "Poné el nombre de cada servicio" };
    const precio = leerPrecio(precios[i] ?? "");
    if (precio === undefined) return { error: `Revisá el precio de ${nombre}` };
    const duracion = Number(duraciones[i]);
    if (!Number.isInteger(duracion) || duracion < 5 || duracion > 600) return { error: `Elegí cuánto dura ${nombre}` };
    servicios.push({ ...(ids[i] && { id: ids[i] }), nombre, duracion_min: duracion, precio_centavos: precio, moneda: MONEDAS.includes(v("moneda")) ? v("moneda") : "UYU" });
  }
  if (servicios.length > 40) return { error: "Podés cargar hasta 40 servicios" };

  const horarios: Horario[] = [];
  for (const [i, nombre] of DIAS.entries()) {
    const hasta = lista(`hasta_${i + 1}`);
    const delDia = lista(`desde_${i + 1}`).map((desde, j) => ({ dia: i + 1, desde, hasta: hasta[j] ?? "" })).filter((h) => h.desde || h.hasta).sort((a, b) => a.desde.localeCompare(b.desde));
    for (const [j, h] of delDia.entries()) {
      if (!HORA.test(h.desde) || !HORA.test(h.hasta) || h.desde >= h.hasta) return { error: `Revisá el horario del ${nombre.toLowerCase()}: la hora de cierre va después de la de apertura` };
      if (j && h.desde < delDia[j - 1].hasta) return { error: `Los dos horarios del ${nombre.toLowerCase()} se pisan` };
    }
    if (delDia.length > 4) return { error: "Podés cargar hasta 4 horarios por día" };
    horarios.push(...delDia);
  }

  const cerrados = new Map<string, Cerrado>();
  const cierres = lista("cerrado_hasta");
  for (const [i, desde] of lista("cerrado_desde").entries()) {
    const hasta = cierres[i] || desde;
    if (!desde && !hasta) continue;
    if (!fechaValida(desde) || !fechaValida(hasta) || hasta < desde || Date.parse(hasta) - Date.parse(desde) > 366 * 86400000) return { error: "Revisá los días que no atendés" };
    cerrados.set(desde, { desde, hasta });
  }
  if (cerrados.size > 40) return { error: "Podés cargar hasta 40 descansos" };

  const activa = fd.get("activa") === "on";
  if (activa && !servicios.length) return { error: "Cargá al menos un servicio para recibir turnos" };
  if (activa && !horarios.length) return { error: "Marcá al menos un día de atención para recibir turnos" };
  const puestos = Number(v("puestos"));
  return {
    activa, confirma_sola: v("confirma") !== "mano", puestos: Number.isInteger(puestos) && puestos >= 1 && puestos <= 20 ? puestos : 1,
    paso_min: de("paso_min", PASOS, 30), anticipacion_horas: de("anticipacion_horas", ANTICIPACIONES.map(([n]) => n), 2), dias_adelante: de("dias_adelante", ALCANCES.map(([n]) => n), 30),
    zona: ZONAS.some(([z]) => z === v("zona")) ? v("zona") : "America/Montevideo", aclaracion: v("aclaracion").slice(0, 500), servicios, horarios, cerrados: [...cerrados.values()],
  };
}

export const duracion = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);

/** Fecha del turno en la zona de quien atiende, como "2026-12-23". */
export const diaDe = (iso: string, zona: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: zona });
export const horaDe = (iso: string, zona: string) => new Date(iso).toLocaleTimeString("es-UY", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zona });
/** "miércoles, 23 de diciembre" para un día "2026-12-23". */
export const nombreDia = (dia: string, corto = false) =>
  new Date(dia + "T12:00:00Z").toLocaleDateString("es-UY", { timeZone: "UTC", weekday: corto ? "short" : "long", day: "numeric", month: corto ? "short" : "long" });

/** Junta en días, en orden, cosas que tienen una hora. */
export function porDia<T>(lista: T[], hora: (x: T) => string, zona: (x: T) => string): [string, T[]][] {
  const dias = new Map<string, T[]>();
  for (const x of lista) {
    const dia = diaDe(hora(x), zona(x));
    dias.set(dia, [...(dias.get(dia) ?? []), x]);
  }
  return [...dias].sort(([a], [b]) => a.localeCompare(b));
}

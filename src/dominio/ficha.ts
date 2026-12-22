/**
 * Ficha de un curso: lo que ayuda a decidir antes de inscribirse. Se guarda en cursos.ficha (jsonb).
 * Lo que llega de la base o de un formulario pasa siempre por normalizarFicha. Puro, sin IO.
 */
export const MODALIDADES = { online: "Online", presencial: "Presencial", mixta: "Online y presencial" } as const;
export type Modalidad = keyof typeof MODALIDADES;
export const MAX_ITEMS = 12, MAX_ITEM = 200, MAX_PREGUNTAS = 5;

export interface Ficha {
  modalidad: Modalidad;
  duracion?: string;
  horario?: string;
  lugar?: string;
  /** Fecha AAAA-MM-DD, sin hora. */
  inicio?: string;
  para_quien: string[];
  logros: string[];
  materiales: string[];
  preguntas: { pregunta: string; respuesta: string }[];
}

const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const lista = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.map((x) => texto(x, MAX_ITEM)).filter((x): x is string => Boolean(x)))].slice(0, MAX_ITEMS) : [];
function fecha(v: unknown) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : undefined;
}

/** Descarta todo lo que no sea válido. Nunca lanza. */
export function normalizarFicha(v: unknown): Ficha {
  const d = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const modalidad: Modalidad = typeof d.modalidad === "string" && Object.hasOwn(MODALIDADES, d.modalidad) ? (d.modalidad as Modalidad) : "online";
  const f: Ficha = {
    modalidad,
    duracion: texto(d.duracion, 80),
    horario: texto(d.horario, 120),
    lugar: modalidad === "online" ? undefined : texto(d.lugar, 160),
    inicio: fecha(d.inicio),
    para_quien: lista(d.para_quien),
    logros: lista(d.logros),
    materiales: lista(d.materiales),
    preguntas: (Array.isArray(d.preguntas) ? d.preguntas : [])
      .map((p) => ({ pregunta: texto(p?.pregunta, 160), respuesta: texto(p?.respuesta, 600) }))
      .filter((p): p is { pregunta: string; respuesta: string } => Boolean(p.pregunta && p.respuesta))
      .slice(0, MAX_PREGUNTAS),
  };
  return Object.fromEntries(Object.entries(f).filter(([, x]) => x !== undefined)) as unknown as Ficha;
}

/** Lee los campos de CamposFicha. Las listas llegan con un ítem por línea. */
export function leerFicha(fd: FormData): Ficha {
  const renglones = (k: string) => String(fd.get(k) ?? "").split(/\r?\n/);
  const preguntas = fd.getAll("pregunta"), respuestas = fd.getAll("respuesta");
  return normalizarFicha({
    modalidad: fd.get("modalidad"), duracion: fd.get("duracion"), horario: fd.get("horario"), lugar: fd.get("lugar"), inicio: fd.get("inicio"),
    para_quien: renglones("para_quien"), logros: renglones("logros"), materiales: renglones("materiales"),
    preguntas: preguntas.map((pregunta, i) => ({ pregunta, respuesta: respuestas[i] })),
  });
}

/** Fecha de inicio para mostrar, o null si no hay o ya pasó. `hoy` es AAAA-MM-DD. */
export function proximoInicio(f: Ficha, hoy: string): string | null {
  if (!f.inicio || f.inicio < hoy) return null;
  return new Date(`${f.inicio}T00:00:00Z`).toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** Mensaje listo para mandarle a la academia por WhatsApp. */
export const enlaceConsulta = (whatsapp: string | undefined, curso: string) =>
  whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola, vi el curso "${curso}" en PulsoLook y quiero hacer una consulta.`)}` : null;

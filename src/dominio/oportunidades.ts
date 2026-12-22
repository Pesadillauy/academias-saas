/** Modelos para practicar y bolsa de trabajo. Puro, sin IO; la base repite las reglas que importan (0029). */
import { z } from "zod";
import { formatearMonto } from "./dinero";
import { divisa } from "./local";

export const TIPOS = {
  modelo: { nombre: "Busco modelo", plural: "Modelos", explica: "Para practicar una técnica con una persona de tu zona." },
  empleo: { nombre: "Empleo", plural: "Empleos", explica: "Un puesto en tu barbería, salón o academia." },
  sillon: { nombre: "Alquiler de sillón", plural: "Sillones", explica: "Un sillón, mesa o gabinete para que trabaje otra persona." },
} as const;
export type TipoOportunidad = keyof typeof TIPOS;
export const esTipo = (v: unknown): v is TipoOportunidad => typeof v === "string" && Object.hasOwn(TIPOS, v);

export const LUGARES = { academia: "En una academia", local: "En un salón o barbería", particular: "En una casa particular" } as const;
export const JORNADAS = { completa: "Jornada completa", parcial: "Media jornada o por horas", reemplazo: "Reemplazo o temporada" } as const;
export const PERIODOS = { hora: "por hora", dia: "por día", semana: "por semana", mes: "por mes" } as const;
const PAISES = "UY AR BO BR CL CO CR CU DO EC ES GT HN MX NI PA PE PR PY SV US VE".split(" ");
export const listaPaises = () => {
  const nombres = new Intl.DisplayNames("es", { type: "region" });
  return PAISES.map((codigo) => ({ codigo, nombre: nombres.of(codigo) ?? codigo })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
};
export const paisValido = (v: unknown) => (typeof v === "string" && PAISES.includes(v) ? v : null);

export interface Oportunidad {
  id: string; tipo: TipoOportunidad; titulo: string; detalle: string; requisitos: string | null; negocio: string | null;
  pais: string; ciudad: string; zona: string | null; fecha: string | null; horario: string | null; cupos: number;
  lugar: keyof typeof LUGARES | null; con_docente: boolean; monto_centavos: number | null; moneda: string | null;
  periodo: keyof typeof PERIODOS | null; jornada: keyof typeof JORNADAS | null; sin_experiencia: boolean;
  estado: "abierta" | "cerrada"; creado_en: string; vence_en: string;
}

/** Teléfonos, correos y enlaces: el contacto pasa por los mensajes, así nadie deja sus datos a la vista. */
export function tieneContacto(texto: string): boolean {
  const sinFechas = texto.replace(/\b\d{1,2}[-./]\d{1,2}[-./]\d{2,4}\b/g, " ");
  return /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(texto) || /https?:\/\/|www\.|wa\.me/i.test(texto) || /(?:\d[ .-]?){7,}\d/.test(sinFechas);
}

const vacioANull = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const opcional = (max: number) => z.preprocess(vacioANull, z.string().max(max).nullable());
const texto = (min: number, max: number, mensaje: string) => z.string(mensaje).trim().min(min, mensaje).max(max, `Usá hasta ${max} letras.`);
const casilla = z.preprocess((v) => v === "on", z.boolean());
const monto = z.preprocess((v) => (vacioANull(v) === null ? null : Number(v)), z.number("Revisá el monto.").min(0, "Revisá el monto.").max(1e9, "Revisá el monto.").nullable());

const base = {
  rubro_id: z.uuid("Elegí el rubro."), academia_id: z.preprocess(vacioANull, z.uuid().nullable()),
  titulo: texto(5, 90, "Escribí un título de 5 letras o más."), detalle: texto(10, 1000, "Contá un poco más en la descripción."), requisitos: opcional(300),
  pais: z.string().refine(paisValido, "Elegí el país."), ciudad: texto(2, 70, "Escribí la ciudad."), zona: opcional(70), horario: opcional(80), monto,
};
const trabajo = { ...base, negocio: texto(2, 80, "Escribí el nombre del lugar."), periodo: z.enum(Object.keys(PERIODOS) as (keyof typeof PERIODOS)[]) };
const esquemas = {
  modelo: z.object({
    ...base, lugar: z.enum(Object.keys(LUGARES) as (keyof typeof LUGARES)[], "Elegí dónde se hace."), con_docente: casilla,
    cupos: z.coerce.number().int().min(1, "Poné de 1 a 20 lugares.").max(20, "Poné de 1 a 20 lugares."),
    fecha: z.preprocess(vacioANull, z.iso.date("Revisá la fecha.").nullable()),
  }),
  empleo: z.object({ ...trabajo, jornada: z.enum(Object.keys(JORNADAS) as (keyof typeof JORNADAS)[], "Elegí la jornada."), sin_experiencia: casilla }),
  sillon: z.object(trabajo),
};

/** Lo que se guarda en la base a partir del formulario, o el primer error para mostrar. */
export function leerFormulario(tipo: TipoOportunidad, datos: Record<string, unknown>): { error: string } | { fila: Record<string, unknown> } {
  const r = esquemas[tipo].safeParse(datos);
  if (!r.success) return { error: r.error.issues[0].message };
  const { monto: valor, ...resto } = r.data;
  if ([resto.titulo, resto.detalle, resto.requisitos, resto.zona, resto.horario].some((t) => t && tieneContacto(t)))
    return { error: "Sacá teléfonos, correos y enlaces. Cuando aceptes a alguien, van a poder escribirse por mensaje." };
  // Para modelos, vacío es gratis. En un trabajo, vacío es a convenir.
  const centavos = valor === null ? (tipo === "modelo" ? 0 : null) : Math.round(valor * 100);
  return { fila: { ...resto, monto_centavos: centavos, moneda: centavos === null ? null : divisa(resto.pais), ...("periodo" in resto && centavos === null && { periodo: null }) } };
}

export function condiciones(o: Pick<Oportunidad, "tipo" | "monto_centavos" | "moneda" | "periodo">): string {
  if (o.monto_centavos === null || !o.moneda) return "A convenir";
  const importe = formatearMonto({ centavos: Number(o.monto_centavos), moneda: o.moneda }).replace(/,00$/, "");
  if (o.tipo === "modelo") return Number(o.monto_centavos) === 0 ? "Gratis" : `Cuesta ${importe}`;
  return o.periodo ? `${importe} ${PERIODOS[o.periodo]}` : importe;
}

export const dondeEs = (o: Pick<Oportunidad, "zona" | "ciudad">) => [o.zona, o.ciudad].filter(Boolean).join(", ");
/** La fecha llega como AAAA-MM-DD, sin hora: se muestra tal cual, sin correrla por zona horaria. */
export const cuandoEs = (o: Pick<Oportunidad, "fecha" | "horario">) =>
  [o.fecha && new Date(o.fecha + "T00:00:00Z").toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), o.horario].filter(Boolean).join(" · ");
export const sigueAbierta = (o: Pick<Oportunidad, "estado" | "vence_en">, ahora: number) => o.estado === "abierta" && Date.parse(o.vence_en) > ahora;

export const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** Primero las de su ciudad, después las de su país. Dentro de cada grupo conserva el orden que traían. */
export function porCercania<T extends Pick<Oportunidad, "ciudad" | "pais">>(lista: T[], mia: { ciudad?: string | null; pais?: string | null }): T[] {
  const ciudad = mia.ciudad ? sinTildes(mia.ciudad.split(",")[0]) : "";
  const lejos = (o: T) => (ciudad && sinTildes(o.ciudad) === ciudad && (!mia.pais || o.pais === mia.pais) ? 0 : mia.pais && o.pais === mia.pais ? 1 : 2);
  return lista.map((o, i) => ({ o, i, l: lejos(o) })).sort((a, b) => a.l - b.l || a.i - b.i).map((x) => x.o);
}

/**
 * Lo que cada persona escribe y elige para su currículum (curriculos.datos).
 * Se valida al guardar y también al leer. Puro, sin IO.
 */
export const SECCIONES_CV = {
  foto: "Foto", ciudad: "Ciudad", certificados: "Certificados", trabajos: "Trabajos publicados",
  opiniones: "Opiniones y recomendaciones", cursos: "Cursos que dictás", redes: "Redes y página propia",
} as const;
export type SeccionCv = keyof typeof SECCIONES_CV;
export const MAX_TRABAJOS_CV = 6;
export const MAX_EXPERIENCIAS = 6;

export interface Experiencia { puesto: string; lugar?: string; periodo?: string; detalle?: string }
export interface DatosCurriculum {
  titular?: string; presentacion?: string; busca?: string; telefono?: string; correo?: string;
  experiencia: Experiencia[];
  /** Vacío: se muestran los últimos. */
  trabajos: string[];
  /** Códigos de certificados que no quiere mostrar. */
  certificadosOcultos: string[];
  ocultas: SeccionCv[];
}

const esSeccion = (v: unknown): v is SeccionCv => typeof v === "string" && Object.hasOwn(SECCIONES_CV, v);

export function normalizarCurriculum(v: unknown): DatosCurriculum {
  const d = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const recortar = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "") || undefined;
  const lista = (x: unknown) => (Array.isArray(x) ? [...new Set(x)] : []);
  const telefono = recortar(d.telefono, 25), correo = recortar(d.correo, 120);
  const experiencia = lista(d.experiencia).flatMap((e): Experiencia[] => {
    if (!e || typeof e !== "object") return [];
    const x = e as Record<string, unknown>, puesto = recortar(x.puesto, 80);
    return puesto ? [{ puesto, lugar: recortar(x.lugar, 80), periodo: recortar(x.periodo, 40), detalle: recortar(x.detalle, 300) }] : [];
  }).slice(0, MAX_EXPERIENCIAS);
  return {
    titular: recortar(d.titular, 90), presentacion: recortar(d.presentacion, 600), busca: recortar(d.busca, 160),
    telefono: telefono && esTelefono(telefono) ? telefono : undefined,
    correo: correo && esCorreo(correo) ? correo : undefined,
    experiencia,
    trabajos: lista(d.trabajos).filter((t): t is string => typeof t === "string" && /^[a-f0-9-]{36}$/.test(t)).slice(0, MAX_TRABAJOS_CV),
    certificadosOcultos: lista(d.certificadosOcultos).filter((c): c is string => typeof c === "string" && /^[A-Z0-9]{4,40}$/.test(c)).slice(0, 100),
    ocultas: lista(d.ocultas).filter(esSeccion),
  };
}

const esTelefono = (v: string) => /^\+?[\d\s().-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, ""));
const esCorreo = (v: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v);

/** Lee el formulario del currículum. Devuelve los datos listos para guardar, o qué hay que corregir. */
export function leerCurriculum(fd: FormData): { datos: DatosCurriculum } | { error: string } {
  const v = (k: string) => String(fd.get(k) ?? "").trim(), todos = (k: string) => fd.getAll(k).map(String);
  if (v("telefono") && !esTelefono(v("telefono"))) return { error: "Revisá el teléfono. Ejemplo: +598 99 123 456" };
  if (v("correo") && !esCorreo(v("correo"))) return { error: "Revisá el correo. Ejemplo: nombre@correo.com" };
  if (todos("trabajo").length > MAX_TRABAJOS_CV) return { error: `Elegí hasta ${MAX_TRABAJOS_CV} trabajos.` };
  const puestos = todos("exp_puesto"), lugares = todos("exp_lugar"), periodos = todos("exp_periodo"), detalles = todos("exp_detalle");
  if (puestos.some((p, i) => !p.trim() && (lugares[i]?.trim() || periodos[i]?.trim() || detalles[i]?.trim()))) return { error: "A una de tus experiencias le falta el puesto." };
  const mostradas = new Set(todos("mostrar")), certificados = new Set(todos("certificado"));
  return {
    datos: normalizarCurriculum({
      titular: v("titular"), presentacion: v("presentacion"), busca: v("busca"), telefono: v("telefono"), correo: v("correo"),
      experiencia: puestos.map((puesto, i) => ({ puesto, lugar: lugares[i], periodo: periodos[i], detalle: detalles[i] })),
      trabajos: todos("trabajo"),
      certificadosOcultos: todos("certificado_propio").filter((c) => !certificados.has(c)),
      ocultas: Object.keys(SECCIONES_CV).filter((s) => !mostradas.has(s)),
    }),
  };
}

export const esCodigoCurriculum = (v: string) => /^[a-f0-9]{20}$/.test(v);

/** Para el PDF: la letra no trae emojis ni otros alfabetos, que saldrían como cuadraditos. */
export const soloLatino = (v: string) => v.replace(/[^\n\u0020-\u007e\u00a0-\u00ff\u0131\u0152\u0153\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac]/g, "").replace(/ {2,}/g, " ").trim();
/** "curriculum-ana-perez.pdf" */
export const nombreArchivo = (nombre: string) => `curriculum-${nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "pulsolook"}.pdf`;

/** "Montevideo · 3 años de experiencia · Perfil verificado" */
export const lineaCv = (c: { ciudad?: string; anios: number | null; verificado: boolean }) =>
  [c.ciudad, c.anios ? `${c.anios} ${c.anios === 1 ? "año" : "años"} de experiencia` : "", c.verificado && "Perfil verificado"].filter(Boolean).join(" · ");
export const fechaLarga = (f: string) => new Date(f).toLocaleDateString("es-UY", { month: "long", year: "numeric", timeZone: "America/Montevideo" });

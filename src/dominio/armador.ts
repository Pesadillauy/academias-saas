import { z } from "zod";

/**
 * Armador de cursos: con lo que el docente cuenta de cada clase arma el texto, el guion para grabar,
 * el quiz y el contenido de las láminas. Todo sale de sus palabras: acá no se inventa técnica. Puro, sin IO.
 */
export const MAX_CLASES = 12, MAX_PASOS = 12, MAX_LISTA = 8, MAX_PREGUNTAS_QUIZ = 5, PASOS_POR_LAMINA = 5;

const renglon = z.string().trim().min(1).max(200);
const lista = (max: number) => z.array(renglon).max(max).default([]);

const esquemaPreguntaQuiz = z
  .object({ enunciado: z.string().trim().min(3).max(500), opciones: z.array(renglon).min(2).max(5), correcta: z.number().int().min(0) })
  .refine((p) => p.correcta < p.opciones.length, "Marcá la respuesta correcta")
  .refine((p) => new Set(p.opciones.map(clave)).size === p.opciones.length, "Hay dos respuestas iguales en una pregunta");
export type PreguntaQuiz = z.infer<typeof esquemaPreguntaQuiz>;

const esquemaPaso = z.object({ texto: renglon, foto: z.url({ protocol: /^https?$/ }).max(500).optional() });
export type Paso = z.infer<typeof esquemaPaso>;

export const esquemaClase = z.object({
  titulo: z.string().trim().min(2, "A una clase le falta el título").max(120),
  objetivo: z.string().trim().max(300).default(""),
  pasos: z.array(esquemaPaso).min(1, "Escribí al menos un paso en cada clase").max(MAX_PASOS, `Hasta ${MAX_PASOS} pasos por clase`),
  materiales: lista(MAX_LISTA),
  errores: lista(MAX_LISTA),
  practica: z.string().trim().max(600).default(""),
});
export type Clase = z.infer<typeof esquemaClase>;

export const esquemaPlan = z.object({
  titulo: z.string().trim().min(3, "Ponele un título al curso").max(120),
  subtitulo: z.string().trim().max(200).default(""),
  rubro_id: z.guid("Elegí un rubro"),
  nivel: z.enum(["inicial", "intermedio", "avanzado"]),
  /** 0 = gratis. */
  precio: z.number("Revisá el precio. Ejemplo: 2.500").min(0).max(999999999),
  moneda: z.enum(["USD", "UYU", "ARS", "MXN"]),
  modalidad: z.enum(["online", "presencial", "mixta"]),
  para_quien: lista(MAX_LISTA),
  logros: lista(MAX_LISTA),
  clases: z.array(esquemaClase.extend({ preguntas: z.array(esquemaPreguntaQuiz).max(MAX_PREGUNTAS_QUIZ).default([]) })).min(1, "Sumá al menos una clase").max(MAX_CLASES, `Hasta ${MAX_CLASES} clases`),
});
export type Plan = z.infer<typeof esquemaPlan>;

/** Para comparar textos sin que importen mayúsculas, acentos ni el punto final. */
function clave(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.\s]+$/, "").replace(/\s+/g, " ").trim();
}

/** Un ítem por renglón. Saca viñetas y números copiados de otro lado, renglones vacíos y repetidos. */
export function renglones(texto: string, max: number): string[] {
  const vistos = new Set<string>();
  return texto
    .split(/\r?\n/)
    .map((r) => r.replace(/^\s*(?:[-•*·]|\d{1,2}\s*[.)-](?!\d))\s*/, "").trim().slice(0, 200))
    .filter((r) => r && !vistos.has(clave(r)) && vistos.add(clave(r)))
    .slice(0, max);
}

/** Lo que lee el estudiante en la clase. Texto simple: el aula respeta los renglones. */
export function textoClase(c: Clase): string {
  const bloque = (titulo: string, cuerpo: string) => (cuerpo ? `${titulo}\n${cuerpo}` : "");
  return [
    bloque("Qué vas a aprender", c.objetivo),
    bloque("Qué necesitás", c.materiales.map((m) => `• ${m}`).join("\n")),
    bloque("Paso a paso", c.pasos.map((p, i) => `${i + 1}. ${p.texto}`).join("\n")),
    bloque("Errores comunes", c.errores.map((e) => `• ${e}`).join("\n")),
    bloque("Para practicar", c.practica),
  ].filter(Boolean).join("\n\n");
}

export const PLANOS = { cara: "De frente, con tu cara y tus manos", mesa: "La mesa vista desde arriba", manos: "Tus manos bien de cerca", resultado: "El resultado, de todos los lados" } as const;
export interface Toma { plano: keyof typeof PLANOS; mostrar: string; decir: string }

/** Una toma por idea: se graban por separado y, si una sale mal, se repite solo esa. */
export function guionClase(c: Clase, numero: number): Toma[] {
  return [
    { plano: "cara", mostrar: "Presentate mirando a la cámara.", decir: `Hola, ¿cómo están? Esta es la clase ${numero}: ${c.titulo}.${c.objetivo ? ` Hoy vas a aprender esto: ${c.objetivo}` : ""}` },
    ...(c.materiales.length ? [{ plano: "mesa" as const, mostrar: "Señalá cada cosa mientras la nombrás.", decir: `Para esta clase vas a necesitar: ${c.materiales.join(", ")}.` }] : []),
    ...c.pasos.map((p, i) => ({ plano: "manos" as const, mostrar: "Despacio y sin tapar. Contá por qué lo hacés así y cómo se nota que quedó bien.", decir: `Paso ${i + 1}. ${p.texto}` })),
    ...(c.errores.length ? [{ plano: "manos" as const, mostrar: "Mostrá el error y después cómo se corrige.", decir: `Prestá atención a esto, que pasa seguido: ${c.errores.join(". También: ")}.` }] : []),
    { plano: "resultado", mostrar: "Dejá la cámara quieta unos segundos en cada lado.", decir: c.practica ? `Así tiene que quedar. Ahora te toca a vos: ${c.practica}` : "Así tiene que quedar. Practicalo y dejame tus dudas en los comentarios de la clase." },
  ];
}

/** Pone la correcta en un lugar que cambia según la pregunta, siempre igual para los mismos datos. */
function conOpciones(enunciado: string, correcta: string, otras: string[], lugar: number): PreguntaQuiz {
  const opciones = [...otras], i = lugar % (otras.length + 1);
  opciones.splice(i, 0, correcta);
  return { enunciado, opciones, correcta: i };
}

/** Preguntas hechas solo con los pasos y errores que escribió el docente. Con pocos datos, ninguna. */
export function preguntasClase(c: Pick<Clase, "pasos" | "errores">): PreguntaQuiz[] {
  const pasos = c.pasos.map((p) => p.texto), salida: PreguntaQuiz[] = [];
  // Con tres pasos o más se puede preguntar por el orden sin que la respuesta sea obvia.
  if (pasos.length >= 3) {
    salida.push(conOpciones("¿Por dónde se empieza en esta clase?", pasos[0], pasos.slice(1, 4), 1));
    const medio = Math.floor((pasos.length - 1) / 2);
    const otras = pasos.filter((_, i) => i !== medio && i !== medio + 1).slice(-3);
    salida.push(conOpciones(`¿Qué paso va justo después de “${pasos[medio]}”?`, pasos[medio + 1], otras, 2));
  }
  if (c.errores.length && pasos.length >= 2) salida.push(conOpciones("¿Cuál de estos es un error que hay que evitar?", c.errores[0], pasos.slice(-3), 0));
  return salida.filter((p) => esquemaPreguntaQuiz.safeParse(p).success);
}

export interface Lamina { titulo: string; tipo: "pasos" | "errores"; desde: number; items: Paso[] }

export function laminasClase(c: Clase): Lamina[] {
  const partes = Math.ceil(c.pasos.length / PASOS_POR_LAMINA);
  const pasos = Array.from({ length: partes }, (_, i): Lamina => ({
    titulo: partes > 1 ? `Paso a paso, parte ${i + 1}` : "Paso a paso", tipo: "pasos", desde: i * PASOS_POR_LAMINA + 1,
    items: c.pasos.slice(i * PASOS_POR_LAMINA, (i + 1) * PASOS_POR_LAMINA),
  }));
  const errores = c.errores.slice(0, PASOS_POR_LAMINA).map((texto) => ({ texto }));
  return errores.length ? [...pasos, { titulo: "Errores comunes", tipo: "errores", desde: 1, items: errores }] : pasos;
}

export interface Recurso { titulo: string; url: string; tipo?: "lamina" }
/** Reemplaza las láminas de la clase y deja los demás recursos como estaban. */
export function conLaminas(actuales: unknown, laminas: Recurso[]): Recurso[] {
  const otros = (Array.isArray(actuales) ? (actuales as Recurso[]) : []).filter((r) => r && typeof r.url === "string" && r.tipo !== "lamina");
  return [...laminas, ...otros];
}

/** Módulos listos para crear_curso_armado. */
export function modulosDelPlan(plan: Plan) {
  return plan.clases.map(({ preguntas, ...clase }) => ({
    titulo: clase.titulo, descripcion: clase.objetivo, contenido_md: textoClase(clase), clase, practica: clase.practica,
    preguntas: preguntas.map((p) => ({ enunciado: p.enunciado, opciones: p.opciones.map((texto, i) => ({ id: String.fromCharCode(97 + i), texto })), correctas: [String.fromCharCode(97 + p.correcta)] })),
  }));
}

export interface EstadoCurso { portada: boolean; ficha: boolean; clases: { video: boolean }[] }
/** Lo que falta antes de publicar, en el orden en que conviene hacerlo. */
export function pendientesCurso(c: EstadoCurso) {
  const sinVideo = c.clases.filter((x) => !x.video).length;
  return [
    { id: "videos", texto: sinVideo ? `Subir el video de ${sinVideo === 1 ? "1 clase" : `${sinVideo} clases`}` : "Los videos de todas las clases", listo: c.clases.length > 0 && !sinVideo },
    { id: "portada", texto: "La foto de portada", listo: c.portada },
    { id: "ficha", texto: "Qué se logra y para quién es", listo: c.ficha },
  ];
}

/** Lo que devuelve el redactor pasa por los mismos límites que lo escrito a mano. Descarta lo que no sirve. */
export function clasesDelRedactor(v: { titulo: string; objetivo: string; pasos: string[]; materiales: string[]; errores: string[]; practica: string }[]): Clase[] {
  return v.slice(0, MAX_CLASES).flatMap((c) => {
    const r = esquemaClase.safeParse({
      titulo: c.titulo.trim().slice(0, 120), objetivo: c.objetivo.trim().slice(0, 300), practica: c.practica.trim().slice(0, 600),
      pasos: renglones(c.pasos.join("\n"), MAX_PASOS).map((texto) => ({ texto })),
      materiales: renglones(c.materiales.join("\n"), MAX_LISTA), errores: renglones(c.errores.join("\n"), MAX_LISTA),
    });
    return r.success ? [r.data] : [];
  });
}

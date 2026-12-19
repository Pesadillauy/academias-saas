import type { ContextoAcceso, EstadoModulo, ModuloMeritos, ProgresoAlumno, Requisito } from "./tipos";

/**
 * Motor de "Módulos por Méritos" (lado UI).
 * La DB (estado_modulos, rendir_quiz, revisar_entrega) es la autoridad;
 * este motor replica las reglas para mostrar estados y qué falta sin ir a la red.
 */
export function estadoModulos(modulos: ModuloMeritos[], progreso: ProgresoAlumno, ctx: ContextoAcceso): Map<string, EstadoModulo> {
  const ordenados = [...modulos].sort((a, b) => a.orden - b.orden);
  const res = new Map<string, EstadoModulo>();
  let anteriorCompleto = true;
  for (const m of ordenados) {
    const completo = progreso.modulosCompletados.has(m.id);
    let estado: EstadoModulo;
    if (completo) estado = "completado";
    else if (ctx.esStaff) estado = "disponible";
    else if (!ctx.tieneAcceso) estado = m.esVistaPrevia ? "vista_previa" : "bloqueado";
    else if (!ctx.desbloqueoSecuencial || anteriorCompleto) estado = "disponible";
    else estado = "bloqueado";
    res.set(m.id, estado);
    anteriorCompleto = completo;
  }
  return res;
}

export type EstadoRequisito =
  | { tipo: "cumplido" }
  | { tipo: "pendiente_revision" }
  | { tipo: "rehacer"; feedback: string | null }
  | { tipo: "sin_intentos" }
  | { tipo: "por_hacer"; intentosRestantes?: number };

export function estadoRequisito(r: Requisito, p: ProgresoAlumno): EstadoRequisito {
  if (p.requisitosCumplidos.has(r.id)) return { tipo: "cumplido" };
  if (r.tipo === "entrega_multimedia") {
    const e = p.entregas.get(r.id);
    if (e?.estado === "pendiente") return { tipo: "pendiente_revision" };
    if (e?.estado === "rehacer") return { tipo: "rehacer", feedback: e.feedback ?? null };
  }
  if (r.tipo === "quiz" && r.config.intentos_max) {
    const usados = p.intentosQuiz.get(r.id) ?? 0;
    const restantes = r.config.intentos_max - usados;
    if (restantes <= 0) return { tipo: "sin_intentos" };
    return { tipo: "por_hacer", intentosRestantes: restantes };
  }
  return { tipo: "por_hacer" };
}

/** Porcentaje de avance del módulo según requisitos obligatorios. */
export function avanceModulo(m: ModuloMeritos, p: ProgresoAlumno): number {
  if (p.modulosCompletados.has(m.id)) return 100;
  const obligatorios = m.requisitos.filter((r) => r.obligatorio);
  if (obligatorios.length === 0) return 0;
  const ok = obligatorios.filter((r) => p.requisitosCumplidos.has(r.id)).length;
  return Math.round((ok / obligatorios.length) * 100);
}

/** Corrección de quiz (misma regla que rendir_quiz en SQL): todas las opciones exactas. */
export function corregirQuiz(
  preguntas: { id: string; correctas: string[] }[],
  respuestas: Record<string, string[]>,
  puntajeMinimo = 70,
): { puntaje: number; aprobado: boolean } {
  if (preguntas.length === 0) return { puntaje: 100, aprobado: true };
  const igual = (a: string[], b: string[]) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);
  const ok = preguntas.filter((q) => igual(respuestas[q.id] ?? [], q.correctas)).length;
  const puntaje = Math.round((ok * 10000) / preguntas.length) / 100;
  return { puntaje, aprobado: puntaje >= puntajeMinimo };
}

export function puntosDelModulo(m: ModuloMeritos): number {
  return m.requisitos.reduce((s, r) => s + r.puntos, 0);
}

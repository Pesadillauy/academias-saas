export interface PlanCreador {
  slug: string;
  nombre: string;
  max_cursos_publicados: number | null;
  max_instructores: number;
  max_participantes_vivo: number;
  grabacion_vivos: boolean;
  marca_personalizada: boolean;
  destacado_catalogo: boolean;
  comision_bps: number;
}

export function puedePublicarOtroCurso(plan: PlanCreador, publicados: number): boolean {
  return plan.max_cursos_publicados === null || publicados < plan.max_cursos_publicados;
}

/** Personas en un vivo directo, con el docente: su dispositivo le manda el video a cada alumno por separado. */
export const CAPACIDAD_DIRECTO = 5;

export function capacidadSala(plan: PlanCreador, solicitada: number): number {
  return Math.min(solicitada, plan.max_participantes_vivo);
}

export function porcentajeComision(plan: Pick<PlanCreador, "comision_bps">): string {
  return `${(plan.comision_bps / 100).toLocaleString("es", { maximumFractionDigits: 2 })} %`;
}

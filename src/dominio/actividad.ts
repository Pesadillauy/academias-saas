export type TipoAvisoTurno = "turno_nuevo" | "turno_pedido" | "turno_confirmado" | "turno_cancelado" | "turno_liberado" | "turno_recordatorio";
export type TipoAviso = "gusta" | "comentario" | "respuesta" | "mencion" | "seguidor" | "reaccion" | "invitado" | "invitado_academia" | "postulacion" | "postulacion_aceptada" | "desafio" | TipoAvisoTurno;
/** Los tres primeros le llegan a quien atiende; el resto, a quien reservó. */
export const rutaTurno = (tipo: string) => (["turno_nuevo", "turno_pedido", "turno_liberado"].includes(tipo) ? "/agenda" : "/turnos");
export interface Aviso { id: string; tipo: TipoAviso; actor: string; nombre: string; foto: string | null; trabajo: string | null; oportunidad?: string | null; texto: string | null; creado: string; leido: boolean }
export interface GrupoAvisos extends Aviso { otras: number; segunda: string | null }

/** Junta los me gusta de un mismo trabajo: "Ana, Beto y 3 más". Espera los avisos del más nuevo al más viejo. */
export function agruparAvisos(avisos: Aviso[]): GrupoAvisos[] {
  const grupos = new Map<string, GrupoAvisos>();
  for (const a of avisos) {
    const clave = a.tipo === "gusta" && a.trabajo ? "gusta" + a.trabajo : a.id;
    const g = grupos.get(clave);
    if (!g) grupos.set(clave, { ...a, otras: 0, segunda: null });
    else {
      g.otras++;
      g.segunda ??= a.nombre;
      g.leido &&= a.leido;
    }
  }
  return [...grupos.values()];
}

export function quienes(g: GrupoAvisos): string {
  if (!g.otras) return g.nombre;
  if (g.otras === 1) return `${g.nombre} y ${g.segunda}`;
  return `${g.nombre}, ${g.segunda} y ${g.otras - 1} más`;
}

const DIA = 86400000;
export function tramo(creado: string, ahora: number): "Hoy" | "Esta semana" | "Antes" {
  const pasado = ahora - Date.parse(creado);
  return pasado < DIA ? "Hoy" : pasado < 7 * DIA ? "Esta semana" : "Antes";
}

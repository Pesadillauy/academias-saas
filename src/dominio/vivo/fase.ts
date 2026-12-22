export type FaseVivo = "programado" | "en_vivo" | "procesando" | "replay" | "sin_replay";

export interface SesionVivo {
  estado: "programada" | "en_curso" | "finalizada" | "cancelada";
  proveedor: string;
  inicia_en: string;
  duracion_min: number;
  grabar: boolean;
}
export type EstadoVideo = "subiendo" | "procesando" | "listo" | "error";

const MINUTO = 60_000;
/** Pasado este plazo sin video listo, dejamos de prometer un replay. */
const ESPERA_REPLAY = 6 * 60 * MINUTO;

/** Hasta cuándo se puede entrar. Los vivos directos duran 60 minutos; los programados tienen una hora de margen. */
export function cierreDeSala(s: Pick<SesionVivo, "proveedor" | "inicia_en" | "duracion_min">): number {
  return Date.parse(s.inicia_en) + (s.proveedor === "directo" ? 60 : s.duracion_min + 60) * MINUTO;
}

/** En qué momento está una clase: en vivo → terminada → preparando el replay → replay. */
export function faseVivo(s: SesionVivo, video: EstadoVideo | null, ahora = Date.now()): FaseVivo {
  const cierre = cierreDeSala(s);
  const termino = s.estado === "finalizada" || s.estado === "cancelada" || ahora >= cierre || (s.proveedor === "directo" && s.estado !== "en_curso");
  if (!termino) return s.estado === "en_curso" ? "en_vivo" : "programado";
  if (video === "listo") return "replay";
  const esperando = video === "subiendo" || video === "procesando" || (video === null && s.grabar);
  return esperando && ahora < cierre + ESPERA_REPLAY ? "procesando" : "sin_replay";
}

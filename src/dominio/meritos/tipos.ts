export type TipoRequisito = "quiz" | "entrega_multimedia" | "asistencia_vivo" | "revision_docente";
export type EstadoEntrega = "pendiente" | "aprobado" | "rehacer";
export type EstadoModulo = "bloqueado" | "vista_previa" | "disponible" | "completado";

export interface ConfigQuiz { puntaje_minimo?: number; intentos_max?: number }
export interface ConfigEntrega { instrucciones?: string; tipos?: ("image" | "video")[]; max_archivos?: number; max_mb?: number }
export interface ConfigAsistencia { sesion_id?: string | null; minutos_minimos?: number }
export interface ConfigRevision { instrucciones?: string }

export interface Requisito {
  id: string;
  moduloId: string;
  tipo: TipoRequisito;
  titulo: string;
  obligatorio: boolean;
  puntos: number;
  config: ConfigQuiz & ConfigEntrega & ConfigAsistencia & ConfigRevision;
}

export interface ModuloMeritos {
  id: string;
  orden: number;
  esVistaPrevia: boolean;
  requisitos: Requisito[];
}

export interface ProgresoAlumno {
  requisitosCumplidos: Set<string>;
  modulosCompletados: Set<string>;
  /** Última entrega por requisito (para mostrar estado/feedback). */
  entregas: Map<string, { estado: EstadoEntrega; feedback?: string | null; intento: number }>;
  intentosQuiz: Map<string, number>;
}

export interface ContextoAcceso {
  tieneAcceso: boolean;
  esStaff: boolean;
  desbloqueoSecuencial: boolean;
}

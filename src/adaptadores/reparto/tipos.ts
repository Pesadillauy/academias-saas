/** Pista de la clase: `mid` es su lugar en la conexión del docente. */
export interface Pista { mid: string; nombre: "video" | "audio" }

/** Reparto de video en vivo: el docente sube una sola copia y el proveedor se la manda a cada alumno. */
export interface AdaptadorReparto {
  /** Recibe la conexión del docente. `emision` sirve para que los alumnos la pidan. */
  publicar(oferta: string, pistas: Pista[]): Promise<{ emision: string; respuesta: string }>;
  /** Arma la conexión de un alumno; hay que confirmarla con `aceptar`. */
  recibir(emision: string): Promise<{ recepcion: string; oferta: string }>;
  aceptar(recepcion: string, respuesta: string): Promise<void>;
  /** Falla si las claves no sirven. */
  comprobar(): Promise<void>;
}
/** Servidores que ayudan a conectar cuando la red no deja hacerlo en directo. */
export interface ServidorConexion { urls: string | string[]; username?: string; credential?: string }

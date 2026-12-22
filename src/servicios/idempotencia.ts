/** Dónde se anotan los eventos recibidos. En producción es la tabla `eventos_webhook`. */
export interface RegistroEventos {
  /** "pendiente": ya había llegado pero no se terminó de aplicar. */
  registrar(): Promise<"nuevo" | "pendiente" | "procesado">;
  /** Sin argumento, el evento quedó aplicado; con argumento, guarda el error y sigue pendiente. */
  terminar(error?: string): Promise<void>;
}

/**
 * Aplica el efecto de un evento una sola vez. Un evento a medias (el proceso se cortó o falló)
 * se vuelve a aplicar cuando el proveedor reintenta, así no se pierde un cobro.
 * `aplicar` tiene que tolerar repeticiones: las funciones SQL de pagos lo hacen.
 */
export async function procesarUnaVez(registro: RegistroEventos, aplicar: () => Promise<void>): Promise<{ duplicado: boolean }> {
  if ((await registro.registrar()) === "procesado") return { duplicado: true };
  try {
    await aplicar();
  } catch (e) {
    await registro.terminar((e as Error).message).catch(() => {});
    throw e;
  }
  await registro.terminar();
  return { duplicado: false };
}

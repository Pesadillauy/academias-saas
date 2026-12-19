export type ModeloAcceso = "gratis" | "pago_unico" | "suscripcion" | "pago_unico_o_suscripcion";

/** Qué botón mostrar en la ficha de curso. */
export function accionDeAcceso(modelo: ModeloAcceso, opts: { inscripto: boolean; tieneSuscripcion: boolean; logueado: boolean }) {
  if (opts.inscripto) return "ir_al_aula" as const;
  if (!opts.logueado) return "ingresar" as const;
  if (modelo === "gratis") return "inscribirse" as const;
  if ((modelo === "suscripcion" || modelo === "pago_unico_o_suscripcion") && opts.tieneSuscripcion) return "inscribirse" as const;
  if (modelo === "suscripcion") return "suscribirse" as const;
  return "comprar" as const;
}

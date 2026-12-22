import type { AdaptadorCorreo } from "./tipos";

/** No envía nada: deja constancia en el log, sin datos personales. */
export const correoDemo: AdaptadorCorreo = {
  nombre: "demo",
  async enviar({ asunto, clave }) {
    console.info(`[correo demo] ${clave}: ${asunto}`);
  },
};

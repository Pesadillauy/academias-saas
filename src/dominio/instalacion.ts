export type Telefono = "iphone" | "android" | "otro";

/** Los iPad se presentan como Mac; se distinguen por la pantalla táctil. */
export function telefonoDe(agente: string, puntosTactiles: number): Telefono {
  if (/iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && puntosTactiles > 1)) return "iphone";
  return /Android/.test(agente) ? "android" : "otro";
}

/** El navegador que abren Instagram, Facebook o TikTok al tocar un enlace no deja instalar nada. */
export function dentroDeOtraApp(agente: string): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|; wv\)/.test(agente);
}

const DESCANSO = 30 * 24 * 60 * 60 * 1000;

/** Quien cierra la invitación no la vuelve a ver por 30 días. */
export function toca(cerrada: string | null, ahora: number): boolean {
  const cuando = Number(cerrada);
  return !cuando || ahora - cuando > DESCANSO;
}

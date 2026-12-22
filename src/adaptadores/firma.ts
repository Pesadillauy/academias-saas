import { createHmac, timingSafeEqual } from "node:crypto";

/** HMAC-SHA256 comparado en tiempo constante. */
export function firmaValida(contenido: string, clave: string | Buffer, recibida: string, codificacion: "hex" | "base64"): boolean {
  const esperada = createHmac("sha256", clave).update(contenido).digest(codificacion);
  const a = Buffer.from(esperada), b = Buffer.from(recibida);
  return a.length === b.length && timingSafeEqual(a, b);
}

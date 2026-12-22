import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const clave = (secreto: string) => Buffer.from(hkdfSync("sha256", secreto, "pulsolook", "credenciales de vendedores", 32));

/** AES-256-GCM. Si alguien leyera la base, sin el secreto del servidor no puede usar lo guardado. */
export function cifrar(texto: string, secreto: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", clave(secreto), iv);
  return Buffer.concat([iv, c.update(texto, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}

/** Lanza si el secreto cambió o el dato fue alterado. */
export function descifrar(guardado: string, secreto: string): string {
  const b = Buffer.from(guardado, "base64"), d = createDecipheriv("aes-256-gcm", clave(secreto), b.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString("utf8");
}

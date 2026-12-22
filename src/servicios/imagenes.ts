import "server-only";
import sharp from "sharp";
import type { crearClienteServidor } from "@/lib/supabase/servidor";

export const LIMITE_FOTOS = 5_000_000;

/**
 * Convierte a WebP y sube al bucket público con los permisos de quien está conectado.
 * `carpeta` es el id del perfil o de la academia. Devuelve la URL, o null si la imagen no sirve.
 */
export async function subirImagen(db: Awaited<ReturnType<typeof crearClienteServidor>>, carpeta: string, nombre: string, archivo: File, medida: { ancho: number; alto: number; entera?: boolean }) {
  if (archivo.size > LIMITE_FOTOS || !["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) return null;
  const img = await sharp(Buffer.from(await archivo.arrayBuffer()), { limitInputPixels: 35_000_000 })
    .rotate().resize(medida.ancho, medida.alto, medida.entera ? { fit: "inside", withoutEnlargement: true } : {}).webp().toBuffer().catch(() => null);
  if (!img) return null;
  const ruta = `${carpeta}/${nombre}-${crypto.randomUUID()}.webp`, bucket = db.storage.from("publico");
  if ((await bucket.upload(ruta, img, { contentType: "image/webp" })).error) return null;
  return bucket.getPublicUrl(ruta).data.publicUrl;
}

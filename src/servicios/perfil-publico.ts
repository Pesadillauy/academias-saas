import "server-only";
import { normalizarLocal, type FichaLocal } from "@/dominio/ficha-local";
import { leerRedes, type Redes } from "@/dominio/redes";
import type { crearClienteServidor } from "@/lib/supabase/servidor";
import { subirImagen } from "@/servicios/imagenes";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;

/**
 * Lee FormularioRedes y sube las fotos nuevas. `carpeta` es el id del perfil o de la academia.
 * Hay que llamar a `borrarFotos(sobrantes)` recién después de guardar.
 */
export async function leerFormularioRedes(db: Db, carpeta: string, fd: FormData, anterior: unknown): Promise<{ error: string } | { redes: Redes; local: FichaLocal | null; sobrantes: string[] }> {
  const leidas = leerRedes(fd);
  if ("error" in leidas) return leidas;
  const guardadas = normalizarLocal(anterior)?.fotos ?? [], elegidas = new Set(fd.getAll("foto_actual"));
  const fotos = guardadas.filter((f) => elegidas.has(f));
  for (const archivo of fd.getAll("foto")) {
    if (!(archivo instanceof File) || !archivo.size) continue;
    const url = await subirImagen(db, carpeta, "local", archivo, { ancho: 1400, alto: 1400, entera: true });
    if (!url) return { error: "No pudimos guardar una de las fotos. Usá JPG, PNG o WebP." };
    fotos.push(url);
  }
  const v = (k: string) => fd.get("local_" + k);
  const local = normalizarLocal({ nombre: v("nombre"), direccion: v("direccion"), ciudad: v("ciudad"), horario: v("horario"), fotos });
  return { redes: leidas.redes, local, sobrantes: guardadas.filter((f) => !local?.fotos.includes(f)) };
}

/** Saca del bucket las fotos que ya no se muestran. Si falla, el perfil igual quedó guardado. */
export async function borrarFotos(db: Db, carpeta: string, urls: string[]) {
  const rutas = urls.map((u) => u.split("/publico/")[1]).filter((r) => r?.startsWith(carpeta + "/"));
  if (rutas.length) await db.storage.from("publico").remove(rutas);
}

import type { SupabaseClient } from "@supabase/supabase-js";

export interface Mensaje {
  id: string; mio: boolean; texto: string; creado: string; leido: boolean;
  trabajo: { id: string; autor: string; foto: string | null } | null;
  /** Respuesta a una historia. Si ya venció no hay foto. */
  historia: { foto: string | null; video: boolean } | null;
}
interface Fila {
  id: string; emisor: string; texto: string; creado: string; leido: string | null; medio: string | null;
  trabajos: { id: string; autor: string; perfiles: { nombre: string } | null } | null; red_medios: { archivo: string } | null;
}

/** Los últimos mensajes con una persona, del más viejo al más nuevo. */
export async function leerMensajes(db: SupabaseClient, yo: string, con: string): Promise<Mensaje[]> {
  const { data } = await db.from("red_mensajes")
    .select("id,emisor,texto,creado,leido,medio,trabajos(id,autor,perfiles!trabajos_autor_fkey(nombre)),red_medios(archivo)")
    .or(`and(emisor.eq.${con},receptor.eq.${yo}),and(emisor.eq.${yo},receptor.eq.${con})`)
    .order("creado", { ascending: false }).limit(80).returns<Fila[]>();
  const filas = (data ?? []).reverse();
  const trabajos = filas.flatMap((f) => (f.trabajos ? [`${f.trabajos.autor}/${f.trabajos.id}.webp`] : []));
  const medios = filas.flatMap((f) => (f.red_medios ? [f.red_medios.archivo] : []));
  const [t, m] = await Promise.all([
    trabajos.length ? db.storage.from("trabajos").createSignedUrls(trabajos, 3600) : null,
    medios.length ? db.storage.from("red-medios").createSignedUrls(medios, 3600) : null,
  ]);
  const url = (lista: typeof t, ruta: string) => lista?.data?.find((x) => x.path === ruta)?.signedUrl || null;
  return filas.map((f) => ({
    id: f.id, mio: f.emisor === yo, texto: f.texto, creado: f.creado, leido: !!f.leido,
    trabajo: f.trabajos && { id: f.trabajos.id, autor: f.trabajos.perfiles?.nombre || "Miembro", foto: url(t, `${f.trabajos.autor}/${f.trabajos.id}.webp`) },
    historia: f.medio ? { foto: f.red_medios && url(m, f.red_medios.archivo), video: !f.red_medios?.archivo.endsWith(".webp") } : null,
  }));
}

import type { SupabaseClient } from "@supabase/supabase-js";

/** Columnas que necesita TarjetaTrabajo. */
export const SELECT_TRABAJO = "id,autor,texto,estado,creado,rubro_id,fotos,fijado,editado,musica,lugar,perfiles!trabajos_autor_fkey(nombre,avatar_url,usuario),"
  + "respuestas!respuestas_trabajo_fkey(id,autor,texto,creado,padre,perfiles!respuestas_autor_fkey(nombre,avatar_url,usuario)),"
  + "aplausos!aplausos_trabajo_fkey(autor,perfiles!aplausos_autor_fkey(nombre))";

export interface Persona { nombre: string; avatar_url: string | null; usuario?: string | null }
export interface Comentario { id: string; autor: string; texto: string; creado: string; padre: string | null; perfiles: Persona }
export interface Trabajo {
  id: string; autor: string; texto: string; estado: "visible" | "revision" | "retirado"; creado: string; rubro_id: string | null; fotos: number; fijado: string | null; editado: string | null;
  musica: string | null; lugar: string | null; perfiles: Persona; respuestas: Comentario[]; aplausos: { autor: string; perfiles: { nombre: string } | null }[];
}

/** La primera foto es autor/id.webp y las siguientes autor/id-2.webp, autor/id-3.webp... */
export const rutasFotos = (autor: string, id: string, fotos = 1) => Array.from({ length: fotos }, (_, i) => `${autor}/${id}${i ? `-${i + 1}` : ""}.webp`);

/** Todas las fotos de cada trabajo, firmadas de una sola vez. */
export async function firmarFotos(db: SupabaseClient, lista: { id: string; autor: string; fotos: number }[]): Promise<Record<string, string[]>> {
  const rutas = lista.map((t) => rutasFotos(t.autor, t.id, t.fotos));
  const todas = rutas.flat();
  const { data } = todas.length ? await db.storage.from("trabajos").createSignedUrls(todas, 3600) : { data: [] };
  let n = 0;
  return Object.fromEntries(lista.map((t, i) => [t.id, rutas[i].flatMap(() => data?.[n++]?.signedUrl || [])]));
}

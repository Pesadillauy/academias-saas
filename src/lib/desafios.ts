import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Desafio } from "@/dominio/desafios";
import { listarRubros } from "@/lib/catalogo";
import type { Rubro } from "@/lib/tipos";

/** Foto de los desafíos para todos los rubros. */
export const FOTO_DESAFIO = "/desafios/todos.jpg";

export interface DesafioConRubro extends Desafio { rubro: Rubro | null }
export interface Ganador { desafio: string; trabajo: string; autor: string; nombre: string; votos: number; foto: string | null }

/** Sin la migración 0033 devuelve una lista vacía: el resto de la página sigue igual. */
export async function listarDesafios(db: SupabaseClient, limite = 60): Promise<DesafioConRubro[]> {
  const [{ data }, rubros] = await Promise.all([
    db.from("desafios").select("id,titulo,consigna,rubro_id,empieza_en,cierra_envios_en,termina_en,estado,finalizado_en").order("termina_en", { ascending: false }).limit(limite).returns<Desafio[]>(),
    listarRubros(),
  ]);
  return (data ?? []).map((d) => ({ ...d, rubro: rubros.find((r) => r.id === d.rubro_id) ?? null }));
}

/** Quién ganó cada uno, con la foto firmada. Solo con cuenta: sin ella la base no devuelve trabajos. */
export async function ganadores(db: SupabaseClient, desafios: string[]): Promise<Map<string, Ganador>> {
  if (!desafios.length) return new Map();
  // El vínculo va con nombre: los votos también unen participaciones con personas.
  const { data, error } = await db.from("desafio_participaciones").select("desafio,trabajo,autor,votos,perfiles!desafio_participaciones_autor_fkey(nombre)").in("desafio", desafios).eq("puesto", 1).gt("votos", 0)
    .returns<{ desafio: string; trabajo: string; autor: string; votos: number; perfiles: { nombre: string } | null }[]>();
  if (error) console.error("[desafios]", error.message);
  if (!data?.length) return new Map();
  const { data: fotos } = await db.storage.from("trabajos").createSignedUrls(data.map((g) => `${g.autor}/${g.trabajo}.webp`), 3600);
  return new Map(data.map((g, i) => [g.desafio, { desafio: g.desafio, trabajo: g.trabajo, autor: g.autor, votos: g.votos, nombre: g.perfiles?.nombre || "Miembro", foto: fotos?.[i]?.signedUrl || null }]));
}

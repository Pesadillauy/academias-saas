import "server-only";
import type { Idioma } from "@/idiomas/idioma";
import { crearClienteAdmin } from "@/lib/supabase/admin";

/** En qué idioma usa la página cada persona, para escribirle. Quien no está en la lista va en español. */
export async function idiomasDe(personas: string[]): Promise<Map<string, Idioma>> {
  const { data } = await crearClienteAdmin().from("idiomas_perfil").select("perfil_id, idioma").in("perfil_id", personas);
  return new Map((data ?? []).map((f) => [f.perfil_id, f.idioma]));
}

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Opciones } from "@/componentes/oportunidades/Formulario";
import { listaPaises } from "@/dominio/oportunidades";
import { listarRubros } from "@/lib/catalogo";

export const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Montevideo" });

export async function opcionesFormulario(db: SupabaseClient, uid: string): Promise<Opciones> {
  const [rubros, { data }] = await Promise.all([listarRubros(), db.from("academia_miembros").select("academias(id,nombre)").eq("perfil_id", uid).returns<{ academias: { id: string; nombre: string } | null }[]>()]);
  return { rubros: rubros.map(({ id, nombre }) => ({ id, nombre })), academias: (data ?? []).flatMap((m) => m.academias ?? []), paises: listaPaises(), hoy: hoy() };
}

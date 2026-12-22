import "server-only";
import { cache } from "react";
import { esCodigoCurriculum } from "@/dominio/curriculum";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { armarCurriculum } from "@/servicios/curriculum";

/** Código del currículum de quien está conectado, o null si no lo comparte. Se abre en /cv/<codigo>. */
export async function miCodigoCurriculum(): Promise<string | null> {
  const user = await usuarioActual();
  if (!user) return null;
  const { data } = await (await crearClienteServidor()).from("curriculos").select("codigo,compartido").eq("perfil_id", user.id).maybeSingle();
  return data?.compartido ? data.codigo : null;
}

export async function miEnlaceCurriculum(): Promise<string | null> {
  const codigo = await miCodigoCurriculum();
  return codigo && "/cv/" + codigo;
}

/** El currículum que puede ver quien abre la página, o null. Una sola lectura por visita. */
export const verCurriculum = cache(async (codigo: string) => {
  if (!esCodigoCurriculum(codigo)) return null;
  const user = await usuarioActual(), cv = await armarCurriculum(codigo, user?.id ?? null);
  return cv && { cv, usuario: user?.id ?? null, mio: cv.perfilId === user?.id };
});

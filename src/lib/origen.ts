import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { COOKIE_LLEGADAS, leerLlegadas, type ReglasOrigen } from "@/dominio/origen";
import { crearClienteServidor } from "@/lib/supabase/servidor";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;

export const reglasOrigen = cache(async (): Promise<ReglasOrigen | null> =>
  (await (await crearClienteServidor()).from("origen_reglas").select("docente_bps, publicidad_bps, dias").maybeSingle()).data);

/** Los enlaces de academias o campañas que se abrieron en este navegador. */
export const llegadasGuardadas = async (): Promise<string[]> => leerLlegadas((await cookies()).get(COOKIE_LLEGADAS)?.value);

/** Pasa a la cuenta lo que se abrió antes de ingresar, más el anuncio de esta visita. Si falla, el ingreso sigue igual. */
export async function vincularLlegadas(db: Db, anuncio?: unknown) {
  const { error } = await db.rpc("vincular_llegadas", { p_ids: [...(await llegadasGuardadas()), ...leerLlegadas(String(anuncio ?? ""))] });
  if (error) console.error("[origen]", error.message);
}

/** Descuento, en %, que le toca a quien mira por haber llegado con el enlace de esta academia. */
export async function descuentoDeEnlace(db: Db, academiaId: string): Promise<number> {
  const { data, error } = await db.rpc("descuento_de_enlace", { p_academia: academiaId, p_ids: await llegadasGuardadas() });
  if (error) console.error("[origen]", error.message);
  return Number(data ?? 0);
}

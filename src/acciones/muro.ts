"use server";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { paginaMuro, type FiltroMuro, type PaginaMuro } from "@/servicios/muro";

const filtro = z.object({
  tag: z.string().regex(/^[\p{L}\d]{1,60}$/u).optional(), rubro: z.string().max(80).optional(), siguiendo: z.boolean().optional(),
  perfil: z.uuid().optional(), guardados: z.boolean().optional(), recetas: z.boolean().optional(), trabajo: z.uuid().optional(),
});

/** Sigue el muro al llegar al final. */
export async function masTrabajos(f: FiltroMuro, pagina: number): Promise<PaginaMuro> {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  const limpio = filtro.safeParse(f);
  if (!user || !limpio.success || !Number.isInteger(pagina) || pagina < 1 || pagina > 10000) return { trabajos: [], hayMas: false, error: true };
  return paginaMuro(db, user.id, limpio.data, pagina);
}

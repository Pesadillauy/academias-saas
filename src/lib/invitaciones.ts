import "server-only";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { codigoValido, COOKIE_CUENTA, COOKIE_INVITACION } from "@/dominio/invitaciones";
import { BASE_PATH } from "@/lib/rutas";
import type { crearClienteServidor } from "@/lib/supabase/servidor";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;

/** El enlace con el que llegó a este navegador, si nadie había entrado antes acá. */
export async function invitacionGuardada(): Promise<string | undefined> {
  const galletas = await cookies();
  const codigo = galletas.get(COOKIE_INVITACION)?.value;
  return codigoValido(codigo) && !galletas.has(COOKIE_CUENTA) ? codigo : undefined;
}

/** Al ingresar por primera vez queda anotado quién invitó. La base decide si vale; si falla, el ingreso sigue igual. */
export async function anotarInvitacion(db: Db, user: User) {
  const codigo = await invitacionGuardada();
  if (codigo || user.user_metadata.invitacion) {
    const { error } = await db.rpc("aceptar_invitacion", { p_codigo: codigo ?? null });
    if (error) console.error("[invitaciones]", error.message);
  }
  const galletas = await cookies();
  if (galletas.has(COOKIE_INVITACION)) galletas.delete({ name: COOKIE_INVITACION, path: BASE_PATH || "/" });
}

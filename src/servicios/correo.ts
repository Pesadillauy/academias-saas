import "server-only";
import { adaptadorCorreo } from "@/adaptadores/correo";
import { armarCorreo, type DatosCorreo } from "@/dominio/correos/plantillas";
import { conIdioma } from "@/idiomas/idioma";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { idiomasDe } from "@/servicios/idiomas";
import { crearClienteAdmin } from "@/lib/supabase/admin";

type SinUrl<T> = T extends unknown ? Omit<T, "url"> & { ruta: string } : never;

/** Avisa a un usuario por correo. Nunca rompe la operación que lo dispara: si falla, queda en el log. */
export async function avisar(perfilId: string, clave: string, { ruta, ...datos }: SinUrl<DatosCorreo>) {
  try {
    const { data, error } = await crearClienteAdmin().auth.admin.getUserById(perfilId);
    if (error || !data.user.email) throw new Error(error?.message ?? "Usuario sin correo");
    const idioma = (await idiomasDe([perfilId])).get(perfilId) ?? "es";
    const correo = conIdioma(idioma, () => armarCorreo({ ...datos, url: urlSitio(ruta, env.NEXT_PUBLIC_SITIO_URL) } as DatosCorreo));
    await adaptadorCorreo().enviar({ para: data.user.email, clave, ...correo });
  } catch (e) {
    console.error(`[correo ${clave}]`, e instanceof Error ? e.message : e);
  }
}

"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aCentavos } from "@/dominio/publicidad";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { iniciarCheckout } from "@/servicios/pagos";

const PANEL = "/panel/publicidad", ADMIN = "/admin/publicidad";
const uuid = z.string().uuid();
const objetivo = (v: FormDataEntryValue | null) => (uuid.safeParse(v).success ? String(v) : null);

function volver(ruta: string, clave: "ok" | "error", mensaje: string): never {
  redirect(`${ruta}${ruta.includes("?") ? "&" : "?"}${clave}=${encodeURIComponent(mensaje)}`);
}

export async function pagarPromocion(fd: FormData) {
  const academiaId = String(fd.get("academia"));
  const datos = z.object({ diario: z.coerce.number().int().positive(), dias: z.coerce.number().int().positive(), moneda: z.string().length(3), visto: z.string() })
    .safeParse({ diario: fd.get("diario_centavos"), dias: fd.get("dias"), moneda: fd.get("moneda"), visto: fd.get("precio_visto") });
  const ruta = `${PANEL}?academia=${encodeURIComponent(academiaId)}`;
  if (!uuid.safeParse(academiaId).success || !datos.success) volver(ruta, "error", "Revisá el monto y los días");
  const { diario, dias, moneda, visto } = datos.data;
  let url: string;
  try {
    url = await iniciarCheckout({ promocion: { academiaId, cursoId: objetivo(fd.get("curso")), diarioCentavos: diario, dias, moneda }, visto });
  } catch (e) {
    return volver(ruta, "error", (e as Error).message);
  }
  redirect(url);
}

export async function elegirPlusFundador(fd: FormData) {
  const academiaId = String(fd.get("academia"));
  const ruta = `${PANEL}?academia=${encodeURIComponent(academiaId)}`;
  const { error } = await (await crearClienteServidor()).rpc("elegir_plus_fundador", { p_academia: academiaId, p_curso: objetivo(fd.get("curso")) });
  if (error) volver(ruta, "error", error.message);
  revalidatePath(PANEL);
  volver(ruta, "ok", "Listo, ya se muestra lo que elegiste");
}

/** Anota que una persona con cuenta vio o tocó un anuncio. La base cuenta una vez por persona y día. */
export async function registrarAnuncio(academiaId: string, cursoId: string | null, tocado: boolean) {
  if (!uuid.safeParse(academiaId).success || (cursoId && !uuid.safeParse(cursoId).success)) return;
  await (await crearClienteServidor()).rpc("registrar_promocion", { p_academia: academiaId, p_curso: cursoId, p_tocada: tocado === true });
}

const entero = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const monto = z.string().transform((v, ctx) => aCentavos(v) ?? (ctx.addIssue({ code: "custom", message: "Monto inválido" }), z.NEVER));
const esquemaReglas = z.object({
  minimo_diario_centavos: monto.refine((n) => n > 0, "El mínimo debe ser mayor que cero"),
  maximo_diario_centavos: monto,
  dias_minimos: entero(1, 365), dias_maximos: entero(1, 365), lugares: entero(1, 50),
  fundadores_cupo: entero(0, 10000), fundadores_dias: entero(1, 730), fundador_equivale_centavos: monto,
}).refine((r) => r.maximo_diario_centavos >= r.minimo_diario_centavos, "El máximo por día no puede ser menor que el mínimo")
  .refine((r) => r.dias_maximos >= r.dias_minimos, "Los días máximos no pueden ser menos que los mínimos");

export async function guardarReglasPublicidad(fd: FormData) {
  const r = esquemaReglas.safeParse(Object.fromEntries(fd));
  if (!r.success) volver(ADMIN, "error", r.error.issues[0].message);
  // La RLS solo deja escribir a un admin: sin permiso no vuelve ninguna fila.
  const { data, error } = await (await crearClienteServidor()).from("publicidad_config")
    .update({ ...r.data, venta_activa: fd.get("venta_activa") === "on" }).eq("id", true).select("id").maybeSingle();
  if (error || !data) volver(ADMIN, "error", error?.message ?? "Solo administradores");
  revalidatePath(ADMIN);
  volver(ADMIN, "ok", "Cambios guardados");
}

export async function retirarPromocion(fd: FormData) {
  const { error } = await (await crearClienteServidor()).rpc("retirar_promocion", { p_promocion: String(fd.get("id")) });
  if (error) volver(ADMIN, "error", error.message);
  revalidatePath(ADMIN);
  volver(ADMIN, "ok", "Promoción retirada");
}

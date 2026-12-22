"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { GRUPOS_AVISOS } from "@/dominio/avisos";
import { COOKIE_CELULAR } from "@/lib/avisos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { clavesAvisos, enviarPrueba } from "@/servicios/avisos";

const esquema = z.object({ endpoint: z.url().max(1000), keys: z.object({ p256dh: z.string().max(100), auth: z.string().max(45) }) });

async function sesion() {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  return user ? { db, yo: user.id } : null;
}

export async function claveAvisos(): Promise<string | null> {
  try { return (await sesion()) && (await clavesAvisos()).publica; } catch { return null; }
}

/** Guarda este celular. Al renovar solo sirve para la misma cuenta que los había activado. */
export async function activarCelular(suscripcion: unknown, renovar?: string): Promise<{ persona?: string; error?: string }> {
  const s = await sesion(), datos = esquema.safeParse(suscripcion);
  if (!s) return { error: "Tu sesión venció. Ingresá de nuevo." };
  if (renovar !== undefined && renovar !== s.yo) return {};
  if (!datos.success) return { error: "Este navegador no recibe avisos." };
  const { data, error } = await s.db.rpc("avisos_activar", { p_endpoint: datos.data.endpoint, p_p256dh: datos.data.keys.p256dh, p_auth: datos.data.keys.auth });
  if (error) return { error: error.code === "23514" ? "Este navegador no recibe avisos." : "No pudimos activarlos. Probá de nuevo." };
  // Escribir una cookie recarga la pantalla: solo si cambió.
  const galletas = await cookies();
  if (galletas.get(COOKIE_CELULAR)?.value !== data) galletas.set(COOKIE_CELULAR, String(data), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 400 * 86400, path: "/" });
  return { persona: s.yo };
}

export async function desactivarCelular(): Promise<{ error?: string }> {
  const s = await sesion(), id = (await cookies()).get(COOKIE_CELULAR)?.value;
  if (s && id && (await s.db.from("avisos_celulares").delete().eq("id", id)).error) return { error: "No pudimos apagarlos. Probá de nuevo." };
  (await cookies()).delete(COOKIE_CELULAR);
  return {};
}

export async function probarAvisos(): Promise<{ error?: string }> {
  const s = await sesion();
  return s && (await enviarPrueba(s.yo)) ? {} : { error: "No pudimos mandar la prueba. Apagalos y volvé a activarlos." };
}

export async function guardarPreferenciasAvisos(f: FormData): Promise<void> {
  const s = await sesion();
  if (!s) redirect("/ingresar?siguiente=/perfil/editar/avisos");
  const { error } = await s.db.from("avisos_preferencias").upsert({ persona: s.yo, ...Object.fromEntries(GRUPOS_AVISOS.map(([grupo]) => [grupo, f.get(grupo) === "on"])) });
  redirect("/perfil/editar/avisos?" + (error ? "error=1" : "ok=1"));
}

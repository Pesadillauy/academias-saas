"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const destinoSeguro = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/mi-aprendizaje";
};
const conError = (ruta: string, msg: string, siguiente: string) =>
  `${ruta}?error=${encodeURIComponent(msg)}&siguiente=${encodeURIComponent(siguiente)}`;

export async function ingresar(formData: FormData) {
  const siguiente = destinoSeguro(formData.get("siguiente"));
  const datos = z.object({ email: z.email(), clave: z.string().min(6) }).safeParse(Object.fromEntries(formData));
  if (!datos.success) redirect(conError("/ingresar", "Revisá el email y la contraseña", siguiente));
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: datos.data.email, password: datos.data.clave });
  if (error) redirect(conError("/ingresar", "Email o contraseña incorrectos", siguiente));
  redirect(siguiente);
}

export async function registrarse(formData: FormData) {
  const siguiente = destinoSeguro(formData.get("siguiente"));
  const datos = z
    .object({ nombre: z.string().trim().min(2), email: z.email(), clave: z.string().min(8, "La contraseña necesita 8 caracteres") })
    .safeParse(Object.fromEntries(formData));
  if (!datos.success) redirect(conError("/registro", datos.error.issues[0]?.message ?? "Datos inválidos", siguiente));
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signUp({
    email: datos.data.email,
    password: datos.data.clave,
    options: { data: { nombre: datos.data.nombre }, emailRedirectTo: urlSitio(`/auth/callback?siguiente=${encodeURIComponent(siguiente)}`, env.NEXT_PUBLIC_SITIO_URL) },
  });
  if (error) redirect(conError("/registro", error.message, siguiente));
  if (!data.session) redirect(`/ingresar?ok=${encodeURIComponent("Te enviamos un email para confirmar tu cuenta")}`);
  redirect(siguiente);
}

const PROVEEDORES = { google: "Google", apple: "Apple" } as const;
type ProveedorSocial = keyof typeof PROVEEDORES;

/** Consulta a Supabase si el proveedor está activado, para no mandar al usuario a una página de error cruda. */
async function proveedorActivo(p: ProveedorSocial): Promise<boolean> {
  try {
    const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      next: { revalidate: 300 },
    });
    if (!r.ok) return true; // ante la duda, dejamos que Supabase responda
    const ajustes = (await r.json()) as { external?: Record<string, boolean> };
    return ajustes.external?.[p] === true;
  } catch {
    return true;
  }
}

/** Ingreso o registro con Google / Apple (OAuth de Supabase, flujo PKCE). Sirve igual para cuentas nuevas y existentes. */
export async function entrarConProveedor(formData: FormData) {
  const siguiente = destinoSeguro(formData.get("siguiente"));
  const origen = formData.get("origen") === "registro" ? "/registro" : "/ingresar";
  const valor = formData.get("proveedor");
  if (valor !== "google" && valor !== "apple") redirect(conError(origen, "Proveedor no válido", siguiente));
  const proveedor = valor as ProveedorSocial;
  if (!(await proveedorActivo(proveedor))) {
    redirect(conError(origen, `El ingreso con ${PROVEEDORES[proveedor]} todavía no está activado. Usá tu email por ahora.`, siguiente));
  }
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: proveedor,
    options: {
      redirectTo: urlSitio(`/auth/callback?siguiente=${encodeURIComponent(siguiente)}`, env.NEXT_PUBLIC_SITIO_URL),
      ...(proveedor === "google" ? { queryParams: { prompt: "select_account" } } : {}),
    },
  });
  if (error || !data.url) redirect(conError(origen, `No pudimos conectar con ${PROVEEDORES[proveedor]}. Probá de nuevo.`, siguiente));
  redirect(data.url);
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/");
}

"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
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
    options: { data: { nombre: datos.data.nombre }, emailRedirectTo: `${env.NEXT_PUBLIC_SITIO_URL}/auth/callback?siguiente=${encodeURIComponent(siguiente)}` },
  });
  if (error) redirect(conError("/registro", error.message, siguiente));
  if (!data.session) redirect(`/ingresar?ok=${encodeURIComponent("Te enviamos un email para confirmar tu cuenta")}`);
  redirect(siguiente);
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/");
}

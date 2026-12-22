"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { conAnuncio, PARAMETRO_ANUNCIO } from "@/dominio/cookies";
import { leerLlegadas } from "@/dominio/origen";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

import { desactivarCelular } from "./avisos";
import { destinoSeguro } from "@/lib/destino";
import { trasIngresar } from "@/lib/gustos";
import { invitacionGuardada } from "@/lib/invitaciones";
import { llegadasGuardadas } from "@/lib/origen";
import { esProveedor, PROVEEDORES, proveedoresActivos } from "@/lib/proveedores";

const conError = (ruta: string, msg: string, siguiente: string) =>
  `${ruta}?error=${encodeURIComponent(msg)}&siguiente=${encodeURIComponent(siguiente)}`;

/** El anuncio de esta visita, si el formulario lo trajo, y la dirección de vuelta que lo lleva hasta la cuenta. */
function conVisita(formData: FormData, siguiente: string) {
  const [anuncio] = leerLlegadas(String(formData.get(PARAMETRO_ANUNCIO) ?? ""));
  return { anuncio, vuelta: anuncio ? conAnuncio(siguiente, anuncio) : siguiente };
}

export async function ingresar(formData: FormData) {
  const siguiente = destinoSeguro(formData.get("siguiente"));
  const datos = z.object({ email: z.email(), clave: z.string().min(6) }).safeParse(Object.fromEntries(formData));
  if (!datos.success) redirect(conError("/ingresar", "Revisá el email y la contraseña", siguiente));
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: datos.data.email, password: datos.data.clave });
  if (error) redirect(conError("/ingresar", "Email o contraseña incorrectos", siguiente));
  redirect(await trasIngresar(supabase, conVisita(formData, siguiente).vuelta));
}

export async function registrarse(formData: FormData) {
  const siguiente = destinoSeguro(formData.get("siguiente"));
  const datos = z
    .object({ nombre: z.string().trim().min(2), email: z.email(), clave: z.string().min(8, "La contraseña necesita 8 caracteres") })
    .safeParse(Object.fromEntries(formData));
  if (!datos.success) redirect(conError("/registro", datos.error.issues[0]?.message ?? "Datos inválidos", siguiente));
  const supabase = await crearClienteServidor();
  const { anuncio, vuelta } = conVisita(formData, siguiente);
  const { data, error } = await supabase.auth.signUp({
    email: datos.data.email,
    password: datos.data.clave,
    // El código y los enlaces con los que llegó también van con la cuenta: el correo de confirmación se suele abrir en otro navegador.
    options: { data: { nombre: datos.data.nombre, invitacion: await invitacionGuardada(), llegadas: await llegadasGuardadas(), anuncio }, emailRedirectTo: urlSitio(`/auth/callback?siguiente=${encodeURIComponent(vuelta)}`, env.NEXT_PUBLIC_SITIO_URL) },
  });
  if (error) redirect(conError("/registro", error.message, siguiente));
  if (!data.session) redirect(`/ingresar?ok=${encodeURIComponent("Te enviamos un email para confirmar tu cuenta")}`);
  redirect(await trasIngresar(supabase, vuelta));
}

/** Ingreso o registro con una cuenta externa (OAuth de Supabase, flujo PKCE). Sirve igual para cuentas nuevas y existentes. */
export async function entrarConProveedor(formData: FormData) {
  const siguiente = destinoSeguro(formData.get("siguiente"));
  const origen = formData.get("origen") === "registro" ? "/registro" : "/ingresar";
  const proveedor = formData.get("proveedor");
  if (!esProveedor(proveedor)) redirect(conError(origen, "Proveedor no válido", siguiente));
  if (!(await proveedoresActivos()).includes(proveedor)) {
    redirect(conError(origen, `El ingreso con ${PROVEEDORES[proveedor]} todavía no está activado. Usá tu email por ahora.`, siguiente));
  }
  const supabase = await crearClienteServidor();
  const { vuelta } = conVisita(formData, siguiente);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: proveedor,
    options: {
      redirectTo: urlSitio(`/auth/callback?siguiente=${encodeURIComponent(vuelta)}`, env.NEXT_PUBLIC_SITIO_URL),
      ...(proveedor === "google" ? { queryParams: { prompt: "select_account" } } : {}),
    },
  });
  if (error || !data.url) redirect(conError(origen, `No pudimos conectar con ${PROVEEDORES[proveedor]}. Probá de nuevo.`, siguiente));
  redirect(data.url);
}

export async function salir() {
  const supabase = await crearClienteServidor();
  // Quien cierra sesión deja de recibir avisos en ese celular.
  await desactivarCelular();
  await supabase.auth.signOut();
  redirect("/");
}

export async function pedirClaveNueva(formData: FormData) {
  const email = z.email().safeParse(formData.get("email"));
  if (!email.success) redirect(`/recuperar?error=${encodeURIComponent("Revisá el email")}`);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: urlSitio("/auth/callback?siguiente=/clave-nueva", env.NEXT_PUBLIC_SITIO_URL) });
  if (error) console.error("[recuperar clave]", error.message);
  // Misma respuesta exista o no la cuenta, para no revelar quién está registrado.
  redirect(`/recuperar?ok=${encodeURIComponent("Si hay una cuenta con ese email, el enlace llega en unos minutos. Revisá también el correo no deseado.")}`);
}

export async function guardarClaveNueva(formData: FormData) {
  const clave = z.string().min(8, "La contraseña necesita 8 caracteres").safeParse(formData.get("clave"));
  if (!clave.success) redirect(`/clave-nueva?error=${encodeURIComponent(clave.error.issues[0].message)}`);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.updateUser({ password: clave.data });
  if (error) redirect(`/clave-nueva?error=${encodeURIComponent("No pudimos guardarla. Elegí una distinta a la anterior o pedí otro enlace.")}`);
  redirect("/mi-aprendizaje");
}

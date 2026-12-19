"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

async function clienteAdmin() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?siguiente=/admin");
  const { data: p } = await supabase.from("perfiles").select("rol").eq("id", auth.user.id).single();
  if (p?.rol !== "admin") redirect("/");
  return supabase;
}
const volver = (ruta: string, error?: string) => redirect(error ? `${ruta}?error=${encodeURIComponent(error)}` : `${ruta}?ok=1`);

export async function cambiarAcademia(formData: FormData) {
  const supabase = await clienteAdmin();
  const id = String(formData.get("id"));
  const campo = String(formData.get("campo"));
  const cambios = campo === "verificar" ? { verificada: formData.get("valor") === "1" } : { estado: formData.get("valor") === "suspendida" ? "suspendida" : "activa" };
  const { error } = await supabase.from("academias").update(cambios).eq("id", id);
  revalidatePath("/admin/academias");
  volver("/admin/academias", error?.message);
}

export async function moderarCurso(formData: FormData) {
  const supabase = await clienteAdmin();
  const id = String(formData.get("id"));
  const accion = String(formData.get("accion"));
  const cambios =
    accion === "aprobar" ? { estado: "publicado" } :
    accion === "rechazar" ? { estado: "borrador" } :
    accion === "archivar" ? { estado: "archivado" } :
    { destacado: accion === "destacar" };
  const { error } = await supabase.from("cursos").update(cambios).eq("id", id);
  revalidatePath("/admin/cursos");
  volver("/admin/cursos", error?.message);
}

export async function pagarLiquidacion(formData: FormData) {
  const supabase = await clienteAdmin();
  const { error } = await supabase.rpc("marcar_liquidacion_pagada", { p_liquidacion: String(formData.get("id")), p_referencia: String(formData.get("referencia") ?? "") || null });
  revalidatePath("/admin/liquidaciones");
  volver("/admin/liquidaciones", error?.message);
}

export async function rechazarLiquidacion(formData: FormData) {
  const supabase = await clienteAdmin();
  const { error } = await supabase.from("liquidaciones").update({ estado: "rechazada", notas: String(formData.get("notas") ?? "") || null }).eq("id", String(formData.get("id")));
  revalidatePath("/admin/liquidaciones");
  volver("/admin/liquidaciones", error?.message);
}

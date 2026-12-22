"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerEmpresa } from "@/dominio/empresa";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function guardarEmpresa(fd: FormData) {
  const volver = (clave: "ok" | "error", mensaje: string): never => redirect(`/admin/empresa?${clave}=${encodeURIComponent(mensaje)}`);
  const r = leerEmpresa(fd);
  if ("error" in r) return volver("error", r.error);
  const { error } = await (await crearClienteServidor()).from("empresa").upsert({ id: true, ...r.datos }).select("id").single();
  if (error) return volver("error", "No pudimos guardar los datos");
  revalidatePath("/", "layout");
  volver("ok", "Datos guardados. Ya salen en los textos legales.");
}

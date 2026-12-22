"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { VERSION_ACEPTACION } from "@/lib/aceptacion";
import { destinoSeguro } from "@/lib/destino";
import { trasIngresar } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type EstadoAceptar = { falta?: "edad" | "tutor" | "chico" | "acepto" | "error" };

export async function aceptarLegales(_: EstadoAceptar, f: FormData): Promise<EstadoAceptar> {
  const siguiente = destinoSeguro(f.get("siguiente"));
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/aceptar");
  if (f.get("acepto") !== "on") return { falta: "acepto" };
  const nacimiento = String(f.get("nacimiento") ?? "");
  const { data, error } = await db.rpc("aceptar_legales", {
    p_version: VERSION_ACEPTACION, p_nacimiento: /^\d{4}-\d{2}-\d{2}$/.test(nacimiento) ? nacimiento : null, p_tutor: f.get("tutor") === "on",
  });
  if (error) return { falta: "error" };
  if (data !== "listo") return { falta: data as "edad" | "tutor" | "chico" };
  // El navegador ya tiene guardado que el inicio lleva a /aceptar: sin borrarlo, vuelve a esta pantalla.
  revalidatePath("/", "layout");
  redirect(await trasIngresar(db, siguiente));
}

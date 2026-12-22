"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { destinoSeguro } from "@/lib/destino";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function guardarIntereses(f: FormData) {
  const siguiente = destinoSeguro(f.get("siguiente") || "/");
  const rubros = f.get("op") === "saltar" ? [] : f.getAll("rubro").map(String).slice(0, 50);
  const { error } = await (await crearClienteServidor()).rpc("guardar_intereses", { p_rubros: rubros });
  if (error) redirect(`/intereses?error=1&siguiente=${encodeURIComponent(siguiente)}`);
  revalidatePath("/", "layout");
  redirect(siguiente);
}

/** Anota que miró algo de un rubro. Sin cuenta no hace nada: eso queda en el navegador. */
export async function registrarVista(rubro: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(rubro)) return;
  await (await crearClienteServidor()).rpc("registrar_vista", { p_rubro: rubro });
}

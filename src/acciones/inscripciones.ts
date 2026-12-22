"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { iniciarCheckout } from "@/servicios/pagos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const volver = (ruta: string, error: string) => redirect(`${ruta}?error=${encodeURIComponent(error)}`);

export async function inscribirme(formData: FormData) {
  const cursoId = String(formData.get("curso_id"));
  const ruta = String(formData.get("ruta") ?? "/explorar");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("inscribirme", { p_curso: cursoId });
  if (error) volver(ruta, error.message);
  revalidatePath(ruta);
  redirect(`/aula/${cursoId}`);
}

export async function comprarCurso(formData: FormData) {
  const cursoId = String(formData.get("curso_id"));
  const ruta = String(formData.get("ruta") ?? "/explorar");
  let url: string;
  try {
    url = await iniciarCheckout({ cursoId, visto:String(formData.get("precio_visto")) });
  } catch (e) {
    return volver(ruta, (e as Error).message);
  }
  redirect(url);
}

export async function suscribirmePlan(formData: FormData) {
  const planId = String(formData.get("plan_id"));
  const visto = String(formData.get("precio_visto"));
  const academiaId = formData.get("academia_id") ? String(formData.get("academia_id")) : undefined;
  let url: string;
  try {
    url = await iniciarCheckout({ planId, visto, academiaId });
  } catch (e) {
    return volver("/planes", (e as Error).message);
  }
  redirect(url);
}

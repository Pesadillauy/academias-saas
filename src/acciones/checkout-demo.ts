"use server";
import {urlSitio} from "@/lib/rutas";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { firmarDemo } from "@/adaptadores/pagos/demo";
import { env } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Simula la notificación del proveedor llamando al webhook real con firma HMAC. */
export async function pagarDemo(formData: FormData) {
  if (env.PROVEEDOR_PAGOS !== "demo") redirect("/");
  const ordenId = String(formData.get("orden_id"));
  const aprobado = formData.get("resultado") === "ok";
  const supabase = await crearClienteServidor();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/ingresar");
  const { data: o } = await supabase.from("ordenes").select("id, monto_centavos, moneda").eq("id", ordenId).eq("comprador_id",user.id).eq("estado","pendiente").eq("proveedor","demo").single();
  if (!o) redirect("/");
  const cuerpo = JSON.stringify({ id: `demo_pago_${o.id}_${Date.now()}`, orden_id: o.id, aprobado, monto_centavos: o.monto_centavos, moneda: o.moneda });
  const r = await fetch(urlSitio("/api/webhooks/pagos/demo",env.NEXT_PUBLIC_SITIO_URL), { method: "POST", body: cuerpo, headers: { "x-demo-firma": firmarDemo(cuerpo) } });
  if (!r.ok) throw new Error(await r.text());
  revalidatePath("/", "layout");
  redirect(`/checkout/retorno?orden=${o.id}${aprobado ? "" : "&fallo=1"}`);
}

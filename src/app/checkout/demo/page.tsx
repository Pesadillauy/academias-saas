import { redirect } from "next/navigation";
import { pagarDemo } from "@/acciones/checkout-demo";
import { Boton, Tarjeta } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { env } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Pasarela simulada (solo con PROVEEDOR_PAGOS=demo). Llama al webhook real con firma HMAC. */
export default async function CheckoutDemo({ searchParams }: PageProps<"/checkout/demo">) {
  if (env.PROVEEDOR_PAGOS !== "demo") redirect("/");
  const { orden } = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: o } = await supabase.from("ordenes").select("id, monto_centavos, moneda, estado").eq("id", String(orden)).single();
  if (!o) redirect("/");


  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <Tarjeta className="p-6 text-center">
        <p className="text-xs uppercase tracking-widest text-suave">Pasarela de prueba</p>
        <p className="mt-3 text-3xl font-semibold">{formatearMonto({ centavos: o.monto_centavos, moneda: o.moneda })}</p>
        <form action={pagarDemo} className="mt-6 grid gap-2">
          <input type="hidden" name="orden_id" value={o.id} />
          <Boton name="resultado" value="ok">Simular pago aprobado</Boton>
          <Boton name="resultado" value="no" variante="secundario">Simular rechazo</Boton>
        </form>
      </Tarjeta>
    </div>
  );
}

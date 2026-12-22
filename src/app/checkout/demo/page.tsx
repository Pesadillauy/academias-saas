import { redirect } from "next/navigation";
import { pagarDemo } from "@/acciones/checkout-demo";
import { pagarPedidoDemo } from "@/acciones/pedidos";
import { Boton, Tarjeta } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { env } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Pasarela simulada (solo con PROVEEDOR_PAGOS=demo). Llama al webhook real con firma HMAC. */
export default async function CheckoutDemo({ searchParams }: PageProps<"/checkout/demo">) {
  if (env.PROVEEDOR_PAGOS !== "demo") redirect("/");
  const { orden, pedido } = await searchParams;
  const supabase = await crearClienteServidor();
  if (pedido) {
    const { data: p } = await supabase.from("pedidos").select("id, numero, total_centavos, moneda").eq("id", String(pedido)).eq("estado", "pendiente").maybeSingle();
    if (!p) redirect("/compras");
    return (
      <div className="mx-auto max-w-sm px-4 py-20">
        <Tarjeta className="p-6 text-center">
          <p className="text-xs uppercase tracking-widest text-suave">Pasarela de prueba</p>
          <p className="mt-3 text-3xl font-semibold">{importe({ centavos: Number(p.total_centavos), moneda: p.moneda })}</p>
          <p className="mt-3 text-sm">Pedido {p.numero}</p>
          <form action={pagarPedidoDemo} className="mt-6 grid gap-2">
            <input type="hidden" name="id" value={p.id} />
            <Boton name="resultado" value="ok">Simular pago aprobado</Boton>
            <Boton name="resultado" value="no" variante="secundario">Simular rechazo</Boton>
          </form>
        </Tarjeta>
      </div>
    );
  }
  const { data: o } = await supabase.from("ordenes").select("id, monto_centavos, moneda, estado, tipo, beneficios_compra, cursos(titulo)").eq("id", String(orden)).single();
  if (!o) redirect("/");


  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <Tarjeta className="p-6 text-center">
        <p className="text-xs uppercase tracking-widest text-suave">Pasarela de prueba</p>
        <p className="mt-3 text-3xl font-semibold">{importe({ centavos: o.monto_centavos, moneda: o.moneda })}</p>
        {o.tipo==="curso"&&<div className="my-4 space-y-2 text-left"><strong>{(o.cursos as unknown as {titulo:string})?.titulo}</strong><p>Curso completo · Pago único · Sin renovación</p><p>Incluye todas las clases</p>{o.beneficios_compra?.map((b:string,i:number)=><p key={i}>✓ {b}</p>)}</div>}
        {o.tipo==="mentoria"&&<p className="mt-3 text-sm">Mentoría uno a uno · Pago único</p>}
        {o.tipo==="promocion"&&<p className="mt-3 text-sm">Publicidad en PulsoLook · Pago único · Sin renovación</p>}
        <form action={pagarDemo} className="mt-6 grid gap-2">
          <input type="hidden" name="orden_id" value={o.id} />
          <Boton name="resultado" value="ok">Simular pago aprobado</Boton>
          <Boton name="resultado" value="no" variante="secundario">Simular rechazo</Boton>
        </form>
      </Tarjeta>
    </div>
  );
}

import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { pedirDevolucion, recibiPedido } from "@/acciones/pedidos";
import { Reintentar } from "@/componentes/comun/Reintentar";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { DetallePedido, EntregaPedido, EstadoPedidoVista } from "@/componentes/tienda/Pedido";
import { VaciarComprados } from "@/componentes/tienda/VaciarComprados";
import { AreaTexto, Campo, Tarjeta } from "@/componentes/ui/basicos";
import { DIAS_ARREPENTIMIENTO, puedeArrepentirse, ultimoDiaArrepentimiento, vencido } from "@/dominio/pedidos";
import { obtenerPedido, quienVende, type PedidoVista } from "@/lib/pedidos";
import { conBase } from "@/lib/rutas";
import { usuarioActual } from "@/lib/supabase/servidor";
import { revisarPago } from "@/servicios/pedidos";

export const metadata = { title: "Tu compra", robots: { index: false } };

function situacion(p: PedidoVista): [string, string] {
  switch (p.estado) {
    case "pagado": return ["¡Compra confirmada!", `${p.vendedores.nombre} ya recibió tu pedido y lo está preparando.`];
    case "enviado": return ["Va en camino", "Cuando lo recibas, avisanos acá."];
    case "entregado": return ["Entregado", "Gracias por comprar en PulsoLook."];
    case "devolucion": return ["Pediste la devolución", p.estado_previo === "pagado" ? "El vendedor te va a devolver el dinero." : "Coordiná con el vendedor cómo devolver el producto. Cuando lo reciba, te devuelve el dinero. Si en 7 días no lo hizo, lo vemos nosotros."];
    case "reembolsado": return ["Te devolvimos el dinero", "Vuelve por el mismo medio de pago. Según tu tarjeta, puede tardar unos días en verse."];
    default: return ["El pedido venció", "No llegó ningún pago, así que no se te cobró nada. Podés volver a comprarlo cuando quieras."];
  }
}

export default async function TuCompra({ params, searchParams }: PageProps<"/compras/[id]">) {
  const [{ id }, sp, user] = await Promise.all([params, searchParams, usuarioActual()]);
  if (!user) redirect(`/ingresar?siguiente=/compras/${id}`);
  let p = await obtenerPedido(id, { comprador: user.id });
  if (!p) notFound();
  if (p.estado === "pendiente") { await revisarPago(p); p = (await obtenerPedido(id, { comprador: user.id })) ?? p; }
  const vende = await quienVende(p.vendedor_id), pagado = p.pagado_en !== null, volvio = Boolean(sp.payment_id);
  const rechazado = sp.status === "rejected", falta = p.estado === "pendiente" && !vencido(p);
  const [titulo, texto] = !falta ? situacion(p)
    : rechazado ? ["El pago no se completó", "No se te cobró nada. Podés probar con otro medio de pago."]
    : volvio ? ["Estamos confirmando tu pago", "Puede tardar unos segundos. Te mandamos un correo cuando esté."]
    : ["Falta pagar", "Te guardamos los productos por una hora."];
  const ultimo = ultimoDiaArrepentimiento(p.entregado_en);
  return (
    <div className="vista tienda">
      <Link className="volver" href="/compras">Mis compras</Link>
      {pagado && volvio && <VaciarComprados ids={p.pedido_items.flatMap((i) => i.producto_id ?? [])} />}
      <Avisos sp={sp} />
      <Tarjeta className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-suave">Pedido {p.numero}</span><EstadoPedidoVista p={p} /></div>
        <h1>{titulo}</h1>
        <p>{texto}</p>
        {falta && (volvio && !rechazado ? <Reintentar /> : p.url_checkout && <a className="boton" href={conBase(p.url_checkout)}>Pagar</a>)}
        {(p.estado === "enviado" || (p.estado === "pagado" && p.entrega === "retiro")) && <form action={recibiPedido}><input type="hidden" name="id" value={p.id} /><BotonEnvio className="boton">Ya lo recibí</BotonEnvio></form>}
      </Tarjeta>
      <div className="mt-4 space-y-4">
        <DetallePedido p={p} />
        <EntregaPedido p={p} />
        <Tarjeta className="space-y-1 p-5 text-sm">
          <h2 className="mb-2 font-semibold">Quién te vende</h2>
          <p><Link className="font-semibold underline" href={`/tienda/marca/${p.vendedores.slug}`}>{p.vendedores.nombre}</Link></p>
          {vende && <p className="text-suave">{vende.razon_social} · RUT {vende.rut} · {vende.domicilio} · {vende.correo}</p>}
          <p className="text-suave">La factura y la garantía te las da el vendedor.</p>
          {pagado && p.vendedores.whatsapp && <a className="boton-2 mt-3!" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${p.vendedores.whatsapp}?text=${encodeURIComponent(`Hola, te escribo por mi pedido ${p.numero} de PulsoLook.`)}`}>Escribirle por WhatsApp</a>}
        </Tarjeta>
        {pagado && !p.reembolsado_en && p.estado !== "devolucion" && (
          <Tarjeta className="p-5 text-sm">
            <h2 className="mb-2 font-semibold">Si te arrepentís</h2>
            <p>Tenés {DIAS_ARREPENTIMIENTO} días corridos desde que lo recibís para devolverlo y recuperar tu dinero, sin dar motivos.{ultimo && ` El último día es el ${ultimo.toLocaleDateString("es-UY", { day: "numeric", month: "long", timeZone: "UTC" })}.`}</p>
            <p className="mt-1 text-suave">No vale para productos hechos a tu medida, que se echan a perder, ni de higiene o salud que ya abriste.</p>
            {puedeArrepentirse(p) ? (
              <details className="mt-3">
                <summary className="boton-2 cursor-pointer list-none">Me arrepentí de la compra</summary>
                <form action={pedirDevolucion} className="mt-4 space-y-4">
                  <input type="hidden" name="id" value={p.id} />
                  <p>{p.estado === "pagado" ? "Todavía no salió: te devolvemos el dinero en el momento." : "Le avisamos al vendedor y coordinan cómo le llega el producto."}</p>
                  <Campo etiqueta="Motivo (opcional)"><AreaTexto name="motivo" maxLength={500} /></Campo>
                  <BotonEnvio variante="secundario" textoCargando="Un momento…">Pedir la devolución</BotonEnvio>
                </form>
              </details>
            ) : <p className="mt-3">El plazo ya pasó. Si el producto vino fallado, tenés la garantía: escribile al vendedor o <Link className="underline" href="/ayuda/pedir">pedinos ayuda</Link>.</p>}
          </Tarjeta>
        )}
      </div>
    </div>
  );
}

import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { devolverDinero, entregarPedido, enviarPedido } from "@/acciones/pedidos";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { DetallePedido, EntregaPedido, EstadoPedidoVista } from "@/componentes/tienda/Pedido";
import { Campo, Input, Tarjeta } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { paraVendedor } from "@/dominio/pedidos";
import { obtenerPedido } from "@/lib/pedidos";
import { contextoConTienda } from "@/lib/tienda";

export const metadata = { title: "Venta" };

export default async function Venta({ params, searchParams }: PageProps<"/vender/ventas/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]), { vendedor } = await contextoConTienda(`/vender/ventas/${id}`);
  const p = await obtenerPedido(id, { vendedor: vendedor.id });
  if (!p || !p.pagado_en) notFound();
  const oculto = <input type="hidden" name="id" value={p.id} />, monto = (centavos: number) => importe({ centavos, moneda: p.moneda });
  const envio = p.entrega === "envio", tel = p.datos_entrega.telefono.replace(/\D/g, "").replace(/^0/, "598");
  return (
    <div className="max-w-3xl space-y-4">
      <Link className="text-sm underline" href="/vender/ventas">Todas mis ventas</Link>
      <div className="flex flex-wrap items-center gap-3"><h1 className="font-display text-2xl font-semibold">Pedido {p.numero}</h1><EstadoPedidoVista p={p} /></div>
      <Avisos sp={sp} />
      {p.estado === "pagado" && (
        <Tarjeta className="space-y-4 p-5">
          <h2 className="font-semibold">{envio ? "Preparalo y envialo" : "Preparalo para que lo retiren"}</h2>
          <p className="text-sm text-suave">Acordate de hacerle tu factura a quien compró, por {monto(Number(p.total_centavos))}.</p>
          {envio && <form action={enviarPedido} className="space-y-4">{oculto}<input type="hidden" name="primera" value="1" /><Campo etiqueta="Seguimiento (opcional)" ayuda="La agencia y el número, o el enlace."><Input name="seguimiento" maxLength={300} /></Campo><BotonEnvio>Marcar como enviado</BotonEnvio></form>}
          {!envio && <form action={entregarPedido}>{oculto}<BotonEnvio>Ya lo retiraron</BotonEnvio></form>}
        </Tarjeta>
      )}
      {p.estado === "enviado" && (
        <Tarjeta className="space-y-4 p-5">
          <form action={entregarPedido}>{oculto}<BotonEnvio>Marcar como entregado</BotonEnvio></form>
          <form action={enviarPedido} className="space-y-4">{oculto}<Campo etiqueta="Seguimiento"><Input name="seguimiento" maxLength={300} defaultValue={p.seguimiento ?? ""} /></Campo><BotonEnvio variante="secundario">Guardar seguimiento</BotonEnvio></form>
        </Tarjeta>
      )}
      {p.estado === "devolucion" && (
        <Tarjeta className="space-y-3 p-5">
          <h2 className="font-semibold">{p.datos_entrega.nombre} pidió la devolución</h2>
          {p.motivo_devolucion && <p className="text-sm">Motivo: {p.motivo_devolucion}</p>}
          <p className="text-sm text-suave">{p.estado_previo === "pagado" ? "Todavía no lo habías enviado: devolvé el dinero." : "Coordiná cómo te llega el producto y devolvé el dinero cuando lo recibas. La ley le da 10 días corridos para arrepentirse, sin explicar por qué."}</p>
        </Tarjeta>
      )}
      <DetallePedido p={p} />
      <Tarjeta className="px-5 py-2">
        <div className="fila"><span>Pagó</span><strong>{monto(Number(p.total_centavos))}</strong></div>
        <div className="fila"><span>Comisión de PulsoLook</span><strong>− {monto(Number(p.comision_centavos))}</strong></div>
        {p.costo_cobro_centavos !== null && <div className="fila"><span>Costo de Mercado Pago</span><strong>− {monto(Number(p.costo_cobro_centavos))}</strong></div>}
        <div className="fila"><span>{p.reembolsado_en ? "Lo devolviste" : "Para vos"}</span><strong>{monto(p.reembolsado_en ? 0 : paraVendedor({ total_centavos: Number(p.total_centavos), comision_centavos: Number(p.comision_centavos), costo_cobro_centavos: Number(p.costo_cobro_centavos ?? 0) }))}</strong></div>
      </Tarjeta>
      <EntregaPedido p={p} />
      <a className="boton-2" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${tel}?text=${encodeURIComponent(`Hola, te escribo de ${vendedor.nombre} por tu pedido ${p.numero} de PulsoLook.`)}`}>Escribirle por WhatsApp</a>
      {!p.reembolsado_en && (
        <details className="text-sm" open={p.estado === "devolucion"}>
          <summary className="min-h-11 cursor-pointer py-3 text-suave">Devolver el dinero</summary>
          <form action={devolverDinero} className="space-y-4">{oculto}<p>Se le devuelve todo a quien compró, desde tu cuenta de Mercado Pago. También te devolvemos nuestra comisión. No se puede deshacer.</p><BotonEnvio variante="peligro" textoCargando="Devolviendo…">Devolver {monto(Number(p.total_centavos))}</BotonEnvio></form>
        </details>
      )}
    </div>
  );
}

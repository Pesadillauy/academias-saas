import Link from "@/componentes/ui/Enlace";
import { Etiqueta, Tarjeta } from "@/componentes/ui/basicos";
import { fechaCorta } from "@/dominio/fecha";
import { importe } from "@/dominio/local";
import { ETIQUETA_PEDIDO, vencido, type EstadoPedido } from "@/dominio/pedidos";
import type { PedidoVista } from "@/lib/pedidos";
import { FotoProducto } from "./TarjetaProducto";
import "./tienda.css";

export function EstadoPedidoVista({ p }: { p: PedidoVista }) {
  const e: EstadoPedido = vencido(p) ? "cancelado" : p.estado;
  return <Etiqueta color={ETIQUETA_PEDIDO[e][0]}>{ETIQUETA_PEDIDO[e][1]}</Etiqueta>;
}

export function FilaPedido({ p, href, de }: { p: PedidoVista; href: string; de: string }) {
  const [primero, ...otros] = p.pedido_items;
  return (
    <Link href={href} className="compra-fila">
      <FotoProducto url={primero?.foto} />
      <span><strong>{primero?.nombre}{otros.length > 0 && ` y ${otros.length} más`}</strong><small>{de} · Pedido {p.numero} · {fechaCorta(p.creado_en)}</small><EstadoPedidoVista p={p} /></span>
      <b>{importe({ centavos: Number(p.total_centavos), moneda: p.moneda })}</b>
    </Link>
  );
}

export function DetallePedido({ p }: { p: PedidoVista }) {
  const monto = (centavos: number) => importe({ centavos: Number(centavos), moneda: p.moneda });
  return (
    <Tarjeta className="px-5 pb-4 pt-1">
      {[...p.pedido_items].sort((a, b) => a.renglon - b.renglon).map((i) => (
        <div key={i.renglon} className="renglon">
          <FotoProducto url={i.foto} />
          <div><strong>{i.producto_id ? <Link href={`/tienda/producto/${i.producto_id}`}>{i.nombre}</Link> : i.nombre}</strong><small>{i.cantidad} x {monto(i.precio_centavos)}</small></div>
          <b>{monto(i.cantidad * i.precio_centavos)}</b>
        </div>
      ))}
      <dl className="cuentas">
        <div><dt>{p.entrega === "envio" ? "Envío" : "Retiro en el local"}</dt><dd>{Number(p.envio_centavos) ? monto(p.envio_centavos) : "Gratis"}</dd></div>
        <div><dt>Total</dt><dd>{monto(p.total_centavos)}</dd></div>
      </dl>
    </Tarjeta>
  );
}

export function EntregaPedido({ p }: { p: PedidoVista }) {
  const d = p.datos_entrega;
  return (
    <Tarjeta className="space-y-1 p-5 text-sm">
      <h2 className="mb-2 font-semibold">{p.entrega === "envio" ? "Dónde se entrega" : "Dónde se retira"}</h2>
      <p>{p.entrega === "envio" ? `${d.direccion}, ${d.ciudad}, ${d.departamento}` : d.retiro}</p>
      <p className="text-suave">{d.nombre} · {d.telefono}</p>
      {d.notas && <p className="text-suave">{d.notas}</p>}
      {p.seguimiento && <p className="pt-2"><strong>Seguimiento:</strong> {p.seguimiento}</p>}
    </Tarjeta>
  );
}

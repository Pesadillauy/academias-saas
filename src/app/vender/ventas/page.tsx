import Link from "@/componentes/ui/Enlace";
import { Avisos } from "@/componentes/creador/Avisos";
import { FilaPedido } from "@/componentes/tienda/Pedido";
import { Pronto } from "@/componentes/tienda/Vendedor";
import { BotonLink, Encabezado, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { paraVendedor } from "@/dominio/pedidos";
import { porcentaje, repartoVenta } from "@/dominio/tienda";
import { listarPedidos, type PedidoVista } from "@/lib/pedidos";
import { contextoConTienda, reglasTienda, tiendasConPago } from "@/lib/tienda";

export const metadata = { title: "Ventas" };

export default async function Ventas({ searchParams }: PageProps<"/vender/ventas">) {
  const [sp, { vendedor }, reglas] = await Promise.all([searchParams, contextoConTienda("/vender/ventas"), reglasTienda()]);
  const [pedidos, activas] = await Promise.all([listarPedidos({ vendedor: vendedor.id }), tiendasConPago([vendedor.id])]);
  if (!pedidos) return <><Encabezado titulo="Ventas" /><p role="alert">No pudimos cargar tus ventas. Volvé a intentarlo en unos minutos.</p></>;
  if (!pedidos.length && !activas.has(vendedor.id)) return <ComoFunciona bps={reglas?.comision_bps ?? null} />;
  const hacer = pedidos.filter((p) => p.estado === "pagado" || p.estado === "devolucion"), resto = pedidos.filter((p) => !hacer.includes(p));
  const vendidos = pedidos.filter((p) => !p.reembolsado_en), suma = (f: (p: PedidoVista) => number) => importe({ centavos: vendidos.reduce((s, p) => s + Number(f(p)), 0), moneda: "UYU" });
  const lista = (ps: PedidoVista[]) => <div className="compras">{ps.map((p) => <FilaPedido key={p.id} p={p} href={`/vender/ventas/${p.id}`} de={p.datos_entrega.nombre} />)}</div>;
  return (
    <>
      <Encabezado titulo="Ventas" subtitulo="Lo que te pagaron en PulsoLook. El dinero está en tu cuenta de Mercado Pago." accion={<BotonLink variante="secundario" href="/vender/cobros">Cobros y entregas</BotonLink>} />
      <Avisos sp={sp} />
      {!pedidos.length ? <Vacio titulo="Todavía no tenés ventas" texto="Cuando alguien te compre, te avisamos por correo y en el celular." /> : (
        <>
          <Tarjeta className="mb-8 px-5 py-2">
            <div className="fila"><span>Vendido, con envíos</span><strong>{suma((p) => p.total_centavos)}</strong></div>
            <div className="fila"><span>Comisión de PulsoLook</span><strong>{suma((p) => p.comision_centavos)}</strong></div>
            <div className="fila"><span>Para vos</span><strong>{suma(paraVendedor)}</strong></div>
          </Tarjeta>
          {hacer.length > 0 && <><h2 className="mb-3 font-semibold">Para resolver ({hacer.length})</h2>{lista(hacer)}</>}
          {resto.length > 0 && <><h2 className="mb-3 mt-8 font-semibold">Anteriores</h2>{lista(resto)}</>}
        </>
      )}
    </>
  );
}

function ComoFunciona({ bps }: { bps: number | null }) {
  const moneda = "UYU", precio = 200000, r = bps === null ? null : repartoVenta(precio, bps);
  return (
    <>
      <Encabezado titulo="Ventas" subtitulo="Acá vas a ver tus pedidos cuando se pueda pagar adentro de PulsoLook." accion={<Pronto />} />
      <ol className="tienda-pasos mt-0!">
        <li><strong>1. Te compran acá</strong>La persona arma su carrito y paga en PulsoLook. Te avisamos de cada pedido.</li>
        <li><strong>2. Vos entregás</strong>Preparás el pedido, lo enviás y hacés la factura. El stock y los cambios son tuyos.</li>
        <li><strong>3. Cobrás en el momento</strong>El dinero entra directo a tu cuenta de Mercado Pago, ya sin nuestra comisión y sin lo que cobra Mercado Pago.</li>
      </ol>
      <div className="venta-ejemplo">
        <h2 className="font-semibold">Ejemplo de una venta</h2>
        <dl>
          <div><dt>Precio del producto</dt><dd>{importe({ centavos: precio, moneda })}</dd></div>
          <div><dt>Comisión de PulsoLook{bps !== null && ` (${porcentaje(bps)})`}</dt><dd>{r ? `− ${importe({ centavos: r.comision, moneda })}` : "A confirmar"}</dd></div>
          <div><dt>Para vos</dt><dd>{r ? importe({ centavos: r.vendedor, moneda }) : "El resto"}</dd></div>
        </dl>
        <p className="mt-3 text-sm text-suave">Falta restar lo que cobre Mercado Pago. Las ventas que cerrás por WhatsApp o en tu página no tienen comisión.</p>
      </div>
      <p className="mt-6 text-sm">Podés dejar listos tus datos en <Link className="font-semibold underline" href="/vender/cobros">Cobros y entregas</Link>.</p>
    </>
  );
}

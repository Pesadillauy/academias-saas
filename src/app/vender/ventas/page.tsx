import { Pronto } from "@/componentes/tienda/Vendedor";
import { Encabezado } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { porcentaje, repartoVenta } from "@/dominio/tienda";
import { contextoConTienda, reglasTienda } from "@/lib/tienda";

export const metadata = { title: "Ventas" };

/** Etapa 2 a la vista: cómo va a funcionar la compra directa. Todavía no hay pedidos ni cobros. */
export default async function Ventas() {
  const [, reglas] = await Promise.all([contextoConTienda("/vender/ventas"), reglasTienda()]);
  const bps = reglas?.comision_bps ?? null, moneda = "UYU", precio = 200000;
  const r = bps === null ? null : repartoVenta(precio, bps);
  return (
    <>
      <Encabezado titulo="Ventas" subtitulo="Acá vas a ver tus pedidos cuando se pueda pagar adentro de PulsoLook." accion={<Pronto />} />
      <ol className="tienda-pasos mt-0!">
        <li><strong>1. Te compran acá</strong>La persona arma su carrito y paga en PulsoLook. Te avisamos de cada pedido.</li>
        <li><strong>2. Vos entregás</strong>Preparás el pedido, lo enviás y hacés la factura. El stock y los cambios son tuyos.</li>
        <li><strong>3. Cobrás lo vendido</strong>Recibís el pago menos la comisión de PulsoLook y lo que cobre el medio de pago.</li>
      </ol>
      <div className="venta-ejemplo">
        <h2 className="font-semibold">Ejemplo de una venta</h2>
        <dl>
          <div><dt>Precio del producto</dt><dd>{importe({ centavos: precio, moneda })}</dd></div>
          <div><dt>Comisión de PulsoLook{bps !== null && ` (${porcentaje(bps)})`}</dt><dd>{r ? `− ${importe({ centavos: r.comision, moneda })}` : "A confirmar"}</dd></div>
          <div><dt>Para vos</dt><dd>{r ? importe({ centavos: r.vendedor, moneda }) : "El resto"}</dd></div>
        </dl>
        <p className="mt-3 text-sm text-suave">Falta restar lo que cobre el medio de pago. Las ventas que cerrás por WhatsApp o en tu página no tienen comisión.</p>
      </div>
    </>
  );
}

"use client";
import Link from "@/componentes/ui/Enlace";
import { useActionState, useEffect, useState } from "react";
import { comprar } from "@/acciones/pedidos";
import { productosCarrito, type ProductoCarrito } from "@/acciones/tienda";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { AreaTexto, Campo, Input, MensajeError, Selector, Tarjeta } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { costoEnvio, DEPARTAMENTOS, DIAS_ARREPENTIMIENTO, MONEDA_PAGO, type Entrega } from "@/dominio/pedidos";
import type { TiendaConPago } from "@/lib/tienda";
import { FotoProducto } from "./TarjetaProducto";
import { useCarrito } from "./useCarrito";

/** Lo último antes de pagar: qué se compra, a quién, cuánto sale todo y qué derechos hay. */
export function Comprar({ slug, nombre, tienda, prueba }: { slug: string; nombre: string; tienda: TiendaConPago; prueba: boolean }) {
  const { items } = useCarrito();
  const [productos, setProductos] = useState<ProductoCarrito[] | null>(null);
  const [error, setError] = useState(false);
  const [entrega, setEntrega] = useState<Entrega>(tienda.envio_centavos !== null ? "envio" : "retiro");
  const [estado, accion] = useActionState(comprar, {});
  // Los campos los maneja React: al volver con un error, nadie tiene que escribir todo de nuevo.
  const [d, setD] = useState<Record<string, string>>({});
  const campo = (name: string) => ({ name, value: d[name] ?? "", onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [name]: e.target.value })) });
  const ids = Object.keys(items).sort().join();
  useEffect(() => {
    if (!ids) return;
    let vigente = true;
    // Con cada error se vuelven a pedir los precios: puede haber cambiado alguno.
    productosCarrito(ids.split(",")).then((p) => { if (vigente) { setProductos(p); setError(false); } }).catch(() => { if (vigente) setError(true); });
    return () => { vigente = false; };
  }, [ids, estado]);

  const volver = <Link className="boton" href="/tienda/carrito">Volver al carrito</Link>;
  if (error) return <div className="feed-aviso" role="alert"><h2>No pudimos cargar tu pedido</h2>{volver}</div>;
  if (ids && !productos) return <p role="status">Cargando tu pedido…</p>;
  const suyos = (productos ?? []).filter((p) => p.vendedor.slug === slug && items[p.id]).map((p) => ({ ...p, cantidad: items[p.id] }));
  if (!suyos.length) return <div className="feed-aviso"><h2>No hay productos de esta tienda en tu carrito</h2>{volver}</div>;
  const problema = suyos.find((p) => !p.disponible || p.moneda !== MONEDA_PAGO);
  if (problema) return <div className="feed-aviso"><h2>{problema.nombre}</h2><p>{problema.disponible ? "Este producto no está en pesos uruguayos y todavía no se puede pagar acá." : "Se quedó sin stock."} Quitalo del carrito para pagar el resto.</p>{volver}</div>;

  const suma = suyos.reduce((s, p) => s + p.precio_centavos * p.cantidad, 0), envio = costoEnvio(tienda, entrega, suma);
  const monto = (centavos: number) => importe({ centavos, moneda: MONEDA_PAGO });
  return (
    <form action={accion} className="carrito">
      <input type="hidden" name="vendedor" value={tienda.vendedor_id} />
      <input type="hidden" name="items" value={JSON.stringify(suyos.map((p) => ({ id: p.id, cantidad: p.cantidad })))} />
      <input type="hidden" name="total" value={suma + envio} />
      <div className="space-y-4">
        <Tarjeta className="space-y-4 p-5">
          <h2 className="font-semibold">Cómo lo recibís</h2>
          <div className="opciones-entrega">
            {tienda.envio_centavos !== null && <label><input type="radio" name="entrega" value="envio" checked={entrega === "envio"} onChange={() => setEntrega("envio")} /><span><strong>Envío</strong>{costoEnvio(tienda, "envio", suma) ? monto(costoEnvio(tienda, "envio", suma)) : "Gratis"}</span></label>}
            {tienda.retiro !== null && <label><input type="radio" name="entrega" value="retiro" checked={entrega === "retiro"} onChange={() => setEntrega("retiro")} /><span><strong>Lo retiro</strong>{tienda.retiro}</span></label>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre y apellido"><Input {...campo("nombre")} required minLength={2} maxLength={80} autoComplete="name" /></Campo>
            <Campo etiqueta="Teléfono"><Input {...campo("telefono")} type="tel" required minLength={6} maxLength={30} autoComplete="tel" /></Campo>
            {entrega === "envio" && <>
              <div className="sm:col-span-2"><Campo etiqueta="Dirección"><Input {...campo("direccion")} required minLength={4} maxLength={200} autoComplete="street-address" placeholder="Calle, número y apartamento" /></Campo></div>
              <Campo etiqueta="Ciudad o barrio"><Input {...campo("ciudad")} required minLength={2} maxLength={80} /></Campo>
              <Campo etiqueta="Departamento"><Selector {...campo("departamento")} required><option value="">Elegí</option>{DEPARTAMENTOS.map((x) => <option key={x} value={x}>{x}</option>)}</Selector></Campo>
            </>}
            <div className="sm:col-span-2"><Campo etiqueta="Algo que el vendedor tenga que saber (opcional)"><AreaTexto {...campo("notas")} maxLength={300} /></Campo></div>
          </div>
        </Tarjeta>
        <Tarjeta className="space-y-1 p-5 text-sm">
          <h2 className="mb-2 font-semibold">Quién te vende</h2>
          <p><strong>{nombre}</strong></p>
          <p className="text-suave">{tienda.razon_social} · RUT {tienda.rut}</p>
          <p className="text-suave">{tienda.domicilio} · {tienda.correo}</p>
          <p className="pt-2 text-suave">Te vende y te factura {nombre}. El dinero va directo a su cuenta.</p>
        </Tarjeta>
        <Tarjeta className="space-y-1 p-5 text-sm">
          <h2 className="mb-2 font-semibold">Si te arrepentís</h2>
          <p>Tenés {DIAS_ARREPENTIMIENTO} días corridos desde que lo recibís para devolverlo y recuperar tu dinero, sin dar motivos. Lo pedís desde Mis compras.</p>
          <p className="text-suave">No vale para productos hechos a tu medida, que se echan a perder, ni de higiene o salud que ya abriste.</p>
        </Tarjeta>
      </div>
      <aside className="resumen" aria-label="Resumen">
        <h2>Tu pedido</h2>
        {suyos.map((p) => <div key={p.id} className="renglon"><FotoProducto url={p.foto} /><div><strong>{p.nombre}</strong><small>{p.cantidad} x {monto(p.precio_centavos)}</small></div><b>{monto(p.precio_centavos * p.cantidad)}</b></div>)}
        <Link className="text-sm underline" href="/tienda/carrito">Cambiar cantidades</Link>
        <dl>
          <div><dt>Productos</dt><dd>{monto(suma)}</dd></div>
          <div><dt>{entrega === "envio" ? "Envío" : "Retiro en el local"}</dt><dd>{envio ? monto(envio) : "Gratis"}</dd></div>
          <div><dt>Total con impuestos</dt><dd>{monto(suma + envio)}</dd></div>
        </dl>
        {prueba && <p role="status">Estamos en modo de prueba: no se mueve dinero real.</p>}
        <label className="permiso"><input type="checkbox" name="acepto" required /><span>Revisé mi pedido y acepto los <Link className="underline" href="/legales/terminos" target="_blank">términos de compra</Link>.</span></label>
        <div role="alert"><MensajeError mensaje={estado.error} /></div>
        <BotonEnvio className="boton" textoCargando="Abriendo el pago…">Pagar {monto(suma + envio)}</BotonEnvio>
        <p>Pagás en Mercado Pago, con tarjeta o con tu dinero en cuenta. PulsoLook no ve los datos de tu tarjeta.</p>
      </aside>
    </form>
  );
}

"use client";
import Link from "@/componentes/ui/Enlace";
import { useEffect, useState } from "react";
import { productosCarrito, type ProductoCarrito } from "@/acciones/tienda";
import { Icono } from "@/componentes/ui/Icono";
import { importe } from "@/dominio/local";
import { MONEDA_PAGO } from "@/dominio/pedidos";
import { MAX_UNIDADES, totales, whatsappPedido } from "@/dominio/tienda";
import { Contacto } from "./Contacto";
import { FotoProducto } from "./TarjetaProducto";
import { useCarrito } from "./useCarrito";
import { Pronto } from "./Vendedor";

export function Carrito() {
  const { items, cambiar } = useCarrito();
  const [productos, setProductos] = useState<ProductoCarrito[] | null>(null);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const ids = Object.keys(items).sort().join();
  useEffect(() => {
    if (!ids) return;
    let vigente = true;
    productosCarrito(ids.split(",")).then((p) => { if (vigente) { setProductos(p); setError(false); } }).catch(() => { if (vigente) setError(true); });
    return () => { vigente = false; };
  }, [ids, intento]);

  if (!ids) return <div className="feed-aviso"><h2>Tu carrito está vacío</h2><p>Guardá acá los productos que te interesan y pedilos todos juntos.</p><Link className="primary-link" href="/tienda">Ir a la tienda</Link></div>;
  if (error) return <div className="feed-aviso" role="alert"><h2>No pudimos cargar tu carrito</h2><p>Puede ser tu conexión.</p><button type="button" className="boton" onClick={() => setIntento((n) => n + 1)}>Probar de nuevo</button></div>;
  if (!productos) return <p role="status">Cargando tu carrito…</p>;

  const enCarrito = productos.filter((p) => items[p.id]).map((p) => ({ ...p, cantidad: items[p.id] }));
  const perdidos = Object.keys(items).filter((id) => !productos.some((p) => p.id === id));
  const tiendas = [...new Map(enCarrito.map((p) => [p.vendedor.slug, p.vendedor])).values()];
  return (
    <div className="carrito">
      <div>
        {perdidos.length > 0 && <div className="carrito-tienda"><p>{perdidos.length === 1 ? "Un producto ya no está a la venta." : `${perdidos.length} productos ya no están a la venta.`} <button type="button" className="font-semibold underline" onClick={() => perdidos.forEach((id) => cambiar(id, 0))}>Quitar del carrito</button></p></div>}
        {tiendas.map((t) => {
          const suyos = enCarrito.filter((p) => p.vendedor.slug === t.slug);
          return (
            <section key={t.slug} className="carrito-tienda">
              <h2><Link href={`/tienda/marca/${t.slug}`}>{t.nombre}</Link></h2>
              {suyos.map((p) => (
                <div key={p.id} className="renglon">
                  <FotoProducto url={p.foto} />
                  <div><strong><Link href={`/tienda/producto/${p.id}`}>{p.nombre}</Link></strong><small>{importe({ centavos: p.precio_centavos, moneda: p.moneda })}{!p.disponible && " · Sin stock"}</small></div>
                  <div className="unidades">
                    <button type="button" aria-label={p.cantidad === 1 ? `Quitar ${p.nombre}` : `Una unidad menos de ${p.nombre}`} onClick={() => cambiar(p.id, p.cantidad - 1)}>{p.cantidad === 1 ? <Icono n="cerrar" t={18} /> : "−"}</button>
                    <span>{p.cantidad}</span>
                    <button type="button" aria-label={`Una unidad más de ${p.nombre}`} disabled={p.cantidad >= MAX_UNIDADES} onClick={() => cambiar(p.id, p.cantidad + 1)}><Icono n="mas" t={18} /></button>
                  </div>
                </div>
              ))}
              {t.envios && <p>Envíos: {t.envios}</p>}
              {t.pago && (suyos.every((p) => p.disponible && p.moneda === MONEDA_PAGO) ? <Link className="boton" href={`/tienda/comprar/${t.slug}`}>Comprar</Link>
                : <p>Para pagar acá, quitá lo que no tiene stock o no está en pesos uruguayos.</p>)}
              {t.whatsapp ? <Contacto className={t.pago ? "boton-2" : "boton"} tipo="whatsapp" productos={suyos.map((p) => p.id)} href={whatsappPedido(t.whatsapp, suyos)}><Icono n="whatsapp" />Pedir por WhatsApp</Contacto>
                : !t.pago && <p>Este vendedor atiende en su página. Abrí cada producto para comprarlo.</p>}
            </section>
          );
        })}
      </div>
      <aside className="resumen" aria-label="Resumen">
        <h2>Resumen</h2>
        <dl>{totales(enCarrito).map((x) => <div key={x.moneda}><dt>Total en {x.moneda}</dt><dd>{importe(x)}</dd></div>)}</dl>
        <p>Sin contar el envío.</p>
        {tiendas.some((t) => t.pago) ? tiendas.length > 1 && <p>Cada tienda se paga por separado: son vendedores distintos.</p> : <>
          <button type="button" className="boton" disabled>Pagar en PulsoLook</button>
          <p><Pronto /></p>
          <p>Pronto vas a poder pagar acá. Por ahora, la compra se cierra con cada vendedor.</p>
        </>}
      </aside>
    </div>
  );
}

import Link from "@/componentes/ui/Enlace";
import { Icono } from "@/componentes/ui/Icono";
import { importe } from "@/dominio/local";
import type { ProductoTarjeta } from "@/lib/tienda";
import "./tienda.css";

export function FotoProducto({ url, sinStock }: { url?: string | null; sinStock?: boolean }) {
  return (
    <span className="producto-foto">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" loading="lazy" /> : <Icono n="bolsa" t={34} />}
      {sinStock && <em>Sin stock</em>}
    </span>
  );
}

export function TarjetaProducto({ p }: { p: ProductoTarjeta }) {
  return (
    <Link href={`/tienda/producto/${p.id}`} className="producto">
      <FotoProducto url={p.fotos[0]} sinStock={!p.disponible} />
      <span className="producto-texto">
        <strong>{p.nombre}</strong>
        <span>{p.marca || p.vendedores.nombre}</span>
        <b>{importe({ centavos: Number(p.precio_centavos), moneda: p.moneda })}</b>
      </span>
    </Link>
  );
}

export function GrillaProductos({ productos }: { productos: ProductoTarjeta[] }) {
  return <div className="productos">{productos.map((p) => <TarjetaProducto key={p.id} p={p} />)}</div>;
}

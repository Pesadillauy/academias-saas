"use client";
import Link from "@/componentes/ui/Enlace";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icono } from "@/componentes/ui/Icono";
import { MAX_CARRITO } from "@/dominio/tienda";
import { contar } from "./contar";
import { useCarrito } from "./useCarrito";

export function BotonCarrito({ id }: { id: string }) {
  const { items, cambiar } = useCarrito();
  const [lleno, setLleno] = useState(false);
  if (items[id]) return <Link className="boton-2" href="/tienda/carrito"><Icono n="listo" />En tu carrito. Ver</Link>;
  return (
    <>
      <button type="button" className="boton-2" onClick={() => { if (cambiar(id, 1)) contar(id, "carrito"); else setLleno(true); }}><Icono n="bolsa" />Agregar al carrito</button>
      {lleno && <p role="alert" className="nota">Tu carrito ya tiene {MAX_CARRITO} productos. Quitá alguno para sumar este.</p>}
    </>
  );
}

/** Va directo a pagar, con lo que ya haya en el carrito de esa tienda. */
export function ComprarAhora({ id, slug }: { id: string; slug: string }) {
  const { items, cambiar } = useCarrito(), ir = useRouter();
  const [lleno, setLleno] = useState(false);
  return (
    <>
      <button type="button" className="boton" onClick={() => { if (items[id] || cambiar(id, 1)) { contar(id, "carrito"); ir.push(`/tienda/comprar/${slug}`); } else setLleno(true); }}>Comprar ahora</button>
      {lleno && <p role="alert" className="nota">Tu carrito ya tiene {MAX_CARRITO} productos. Quitá alguno para sumar este.</p>}
    </>
  );
}

export function VerCarrito() {
  const { unidades } = useCarrito();
  return <Link className="ver-carrito" href="/tienda/carrito"><Icono n="bolsa" />Carrito{unidades > 0 && <b>{unidades}</b>}</Link>;
}

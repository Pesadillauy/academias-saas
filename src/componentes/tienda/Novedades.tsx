import Link from "@/componentes/ui/Enlace";
import { buscarProductos } from "@/lib/tienda";
import { TarjetaProducto } from "./TarjetaProducto";

/** Franja de productos según los rubros de quien mira. No dibuja nada si la tienda está vacía. */
export async function Novedades({ rubro }: { rubro?: string }) {
  const productos = await buscarProductos({ rubro, limite: 8 });
  if (!productos.length) return null;
  return (
    <section className="novedades" aria-label="Productos de la tienda">
      <header><h2>Productos para vos</h2><Link href={rubro ? `/tienda?rubro=${rubro}` : "/tienda"}>Ver tienda</Link></header>
      <ul>{productos.map((p) => <li key={p.id}><TarjetaProducto p={p} /></li>)}</ul>
    </section>
  );
}

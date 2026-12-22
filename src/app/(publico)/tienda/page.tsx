import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Vista } from "@/componentes/comun/Vista";
import { VerCarrito } from "@/componentes/tienda/BotonCarrito";
import { GrillaProductos } from "@/componentes/tienda/TarjetaProducto";
import { listarRubros } from "@/lib/catalogo";
import { metadatosPublicos } from "@/lib/seo";
import { usuarioActual } from "@/lib/supabase/servidor";
import { buscarProductos } from "@/lib/tienda";

export async function generateMetadata({ searchParams }: PageProps<"/tienda">): Promise<Metadata> {
  const { rubro } = await searchParams;
  const r = (await listarRubros()).find((x) => x.slug === rubro);
  return metadatosPublicos({ titulo: r ? `Productos de ${r.nombre.toLowerCase()}` : "Tienda", descripcion: `Herramientas, insumos y productos ${r ? `de ${r.nombre.toLowerCase()}` : "de barbería, peluquería, color, uñas, estética y maquillaje"}, de marcas y vendedores del oficio.`, ruta: r ? `/tienda?rubro=${r.slug}` : "/tienda" });
}

export default async function Tienda({ searchParams }: PageProps<"/tienda">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const [rubros, user] = await Promise.all([listarRubros(), usuarioActual()]);
  const rubro = rubros.find((r) => r.slug === sp.rubro);
  const productos = await buscarProductos({ rubro: rubro?.slug, q });
  const enlace = (r: string) => { const p = new URLSearchParams({ ...(q && { q }), ...(r && { rubro: r }) }).toString(); return p ? `/tienda?${p}` : "/tienda"; };
  return (
    <div className="vista ancha tienda">
      <header className="tienda-cabeza"><h1>{rubro ? `Productos de ${rubro.nombre.toLowerCase()}` : "Tienda"}</h1><VerCarrito /></header>
      {rubro && <Vista rubro={rubro.slug} cuenta={!!user} />}
      <form action="" role="search"><input type="search" name="q" defaultValue={q} placeholder="Buscar productos o marcas" aria-label="Buscar productos o marcas" />{rubro && <input type="hidden" name="rubro" value={rubro.slug} />}</form>
      <FiltroRubros rubros={rubros} actual={rubro?.slug} enlace={enlace} />
      <div className="mt-5">
        {productos.length ? <GrillaProductos productos={productos} /> : (
          <div className="feed-aviso">
            <h2>{q ? `Nada con "${q}"` : rubro ? `Todavía no hay productos de ${rubro.nombre.toLowerCase()}` : "La tienda está por abrir"}</h2>
            <p>{q ? "Probá con otra palabra o mirá todos los rubros." : "Estamos sumando a las primeras marcas y vendedores."}</p>
            {(q || rubro) && <Link className="primary-link" href="/tienda">Ver todo</Link>}
          </div>
        )}
      </div>
      <aside className="tienda-vende">
        <div><h2>¿Vendés productos para el oficio?</h2><p>Cargá tu marca y mostrale tus productos a quienes trabajan en tu rubro. Publicar es gratis.</p></div>
        <Link className="boton-2" href="/vender">Vender en PulsoLook</Link>
      </aside>
    </div>
  );
}

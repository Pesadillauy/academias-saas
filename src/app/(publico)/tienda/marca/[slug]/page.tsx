import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { VerCarrito } from "@/componentes/tienda/BotonCarrito";
import { GrillaProductos } from "@/componentes/tienda/TarjetaProducto";
import { LogoTienda } from "@/componentes/tienda/Vendedor";
import { Icono } from "@/componentes/ui/Icono";
import { enlaceConOrigen } from "@/dominio/tienda";
import { metadatosPublicos } from "@/lib/seo";
import { buscarProductos, obtenerVendedor } from "@/lib/tienda";

type Props = PageProps<"/tienda/marca/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await obtenerVendedor((await params).slug);
  return v ? metadatosPublicos({ titulo: v.nombre, descripcion: v.descripcion || `Productos de ${v.nombre} en la tienda de PulsoLook.`, ruta: `/tienda/marca/${v.slug}`, imagen: v.logo_url }) : {};
}

export default async function PaginaMarca({ params }: Props) {
  const v = await obtenerVendedor((await params).slug);
  if (!v) notFound();
  const productos = await buscarProductos({ vendedor: v.id, limite: 200 });
  return (
    <div className="vista ancha tienda">
      <header className="tienda-cabeza"><Link className="volver" href="/tienda">Volver a la tienda</Link><VerCarrito /></header>
      {v.estado !== "aprobado" && <p role="status">Así se va a ver tu tienda cuando esté aprobada.</p>}
      <div className="marca-cabeza">
        <LogoTienda nombre={v.nombre} url={v.logo_url} />
        <div>
          <h1>{v.nombre}</h1>
          {v.descripcion && <p className="descripcion">{v.descripcion}</p>}
          {(v.ciudad || v.envios) && <p>{[v.ciudad, v.envios && `Envíos: ${v.envios}`].filter(Boolean).join(" · ")}</p>}
          <div className="flex flex-wrap gap-2">
            {v.whatsapp && <a className="boton-2" href={`https://wa.me/${v.whatsapp}`} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" />WhatsApp</a>}
            {v.sitio && <a className="boton-2" href={enlaceConOrigen(v.sitio)} target="_blank" rel="noopener noreferrer"><Icono n="sitio" />Su página</a>}
          </div>
        </div>
      </div>
      {productos.length ? <GrillaProductos productos={productos} /> : <div className="feed-aviso"><h2>Todavía no hay productos a la vista</h2></div>}
    </div>
  );
}

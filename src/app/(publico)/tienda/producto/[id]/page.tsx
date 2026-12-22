import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { Vista } from "@/componentes/comun/Vista";
import { BotonCarrito, ComprarAhora, VerCarrito } from "@/componentes/tienda/BotonCarrito";
import { Contacto, ContarVista } from "@/componentes/tienda/Contacto";
import { GrillaProductos } from "@/componentes/tienda/TarjetaProducto";
import { LogoTienda, Pronto } from "@/componentes/tienda/Vendedor";
import { Icono } from "@/componentes/ui/Icono";
import { importe } from "@/dominio/local";
import { enlaceConOrigen, whatsappProducto } from "@/dominio/tienda";
import { costoEnvio, MONEDA_PAGO } from "@/dominio/pedidos";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { jsonLd, metadatosPublicos, migas } from "@/lib/seo";
import { usuarioActual } from "@/lib/supabase/servidor";
import { buscarProductos, obtenerProducto, tiendasConPago } from "@/lib/tienda";

type Props = PageProps<"/tienda/producto/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await obtenerProducto((await params).id);
  return p ? metadatosPublicos({ titulo: p.nombre, descripcion: p.descripcion || `${p.nombre}${p.marca ? ` de ${p.marca}` : ""}, vendido por ${p.vendedores.nombre} en PulsoLook.`, ruta: `/tienda/producto/${p.id}`, imagen: p.fotos[0] }) : {};
}

export default async function PaginaProducto({ params }: Props) {
  const [p, user] = await Promise.all([obtenerProducto((await params).id), usuarioActual()]);
  if (!p) notFound();
  const v = p.vendedores, rubros = p.productos_rubros.flatMap((r) => r.rubros ?? []);
  const aLaVista = p.publicado && !p.oculto && v.estado === "aprobado", propio = v.perfil_id === user?.id;
  const url = urlSitio(`/tienda/producto/${p.id}`, env.NEXT_PUBLIC_SITIO_URL);
  const compra = p.enlace ?? v.sitio;
  const [otros, conPago] = await Promise.all([buscarProductos({ vendedor: p.vendedor_id, excluir: p.id, limite: 4 }), tiendasConPago([p.vendedor_id])]);
  const pago = aLaVista && p.moneda === MONEDA_PAGO ? conPago.get(p.vendedor_id) : undefined;
  const precio = { centavos: Number(p.precio_centavos), moneda: p.moneda };
  return (
    <div className="vista ancha tienda">
      {aLaVista && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@graph": [
        { "@type": "Product", name: p.nombre, description: p.descripcion ?? undefined, image: p.fotos, brand: p.marca ? { "@type": "Brand", name: p.marca } : undefined,
          offers: { "@type": "Offer", url, price: (precio.centavos / 100).toFixed(2), priceCurrency: p.moneda, availability: `https://schema.org/${p.disponible ? "InStock" : "OutOfStock"}`, seller: { "@type": "Organization", name: v.nombre } } },
        migas([["Tienda", "/tienda"], [p.nombre, `/tienda/producto/${p.id}`]]),
      ] }) }} />}
      {aLaVista && !propio && <ContarVista id={p.id} />}
      {aLaVista && rubros[0] && <Vista rubro={rubros[0].slug} cuenta={!!user} />}
      <header className="tienda-cabeza"><Link className="volver" href="/tienda">Volver a la tienda</Link><VerCarrito /></header>
      {!aLaVista && <p role="status">Así se va a ver tu producto. {p.oculto ? "Administración lo ocultó de la tienda." : v.estado !== "aprobado" ? "Aparece en la tienda cuando se apruebe la cuenta del vendedor." : "Está sin publicar."}</p>}
      <div className="ficha-producto">
        <div>
          {/* eslint-disable @next/next/no-img-element */}
          <div className="galeria" tabIndex={p.fotos.length > 1 ? 0 : undefined} role="group" aria-label="Fotos del producto">
            {p.fotos.length ? p.fotos.map((f, i) => <img key={f} id={`foto-${i + 1}`} src={f} alt={`${p.nombre}, foto ${i + 1}`} />) : <span><Icono n="bolsa" t={64} /></span>}
          </div>
          {p.fotos.length > 1 && <nav className="miniaturas" aria-label="Elegir foto">{p.fotos.map((f, i) => <a key={f} href={`#foto-${i + 1}`} aria-label={`Foto ${i + 1}`}><img src={f} alt="" /></a>)}</nav>}
          {/* eslint-enable @next/next/no-img-element */}
        </div>
        <div className="ficha-datos">
          <div>{p.marca && <p className="marca">{p.marca}</p>}<h1>{p.nombre}</h1></div>
          <p className="precio">{importe(precio)}</p>
          {!p.disponible && <p className="nota">Sin stock por ahora. Podés consultarle al vendedor cuándo vuelve.</p>}
          <div className="comprar">
            {pago && p.disponible && <ComprarAhora id={p.id} slug={v.slug} />}
            {v.whatsapp && <Contacto className={pago ? "boton-2" : "boton"} tipo="whatsapp" productos={propio ? [] : [p.id]} href={whatsappProducto(v.whatsapp, p.nombre, url)}><Icono n="whatsapp" />{pago ? "Consultar por WhatsApp" : "Comprar por WhatsApp"}</Contacto>}
            {compra && <Contacto className={v.whatsapp || pago ? "boton-2" : "boton"} tipo="sitio" productos={propio ? [] : [p.id]} href={enlaceConOrigen(compra)}><Icono n="sitio" />{p.enlace ? "Comprar en su página" : "Ver su página"}</Contacto>}
            {aLaVista && <BotonCarrito id={p.id} />}
          </div>
          {pago ? <p className="nota">{pago.envio_centavos === null ? "Se retira en el local." : costoEnvio(pago, "envio", precio.centavos) ? `Envío a todo Uruguay: ${importe({ centavos: Number(pago.envio_centavos), moneda: p.moneda })}.` : "Envío gratis a todo Uruguay."} Pagás con Mercado Pago y tenés 10 días para arrepentirte.</p>
            : <div className="compra-directa"><span><strong>Pagar en PulsoLook</strong>Por ahora la compra se cierra con el vendedor.</span><Pronto /></div>}
          <Link className="vendido" href={`/tienda/marca/${v.slug}`}><LogoTienda nombre={v.nombre} url={v.logo_url} /><span>Vende<strong>{v.nombre}</strong>{v.ciudad}</span><Icono n="flecha" t={16} /></Link>
          {v.envios && <p className="nota">Envíos: {v.envios}</p>}
          {p.descripcion && <p className="descripcion">{p.descripcion}</p>}
          {rubros.length > 0 && <nav className="rubros-producto" aria-label="Rubros">{rubros.map((r) => <Link key={r.id} className="boton-2" href={`/tienda?rubro=${r.slug}`}>{r.nombre}</Link>)}</nav>}
        </div>
      </div>
      {otros.length > 0 && <section className="mas"><h2>Más de {v.nombre}</h2><GrillaProductos productos={otros} /></section>}
    </div>
  );
}

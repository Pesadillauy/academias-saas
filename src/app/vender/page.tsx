import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { Avisos } from "@/componentes/creador/Avisos";
import { EstadoTienda } from "@/componentes/tienda/EstadoTienda";
import { Pronto } from "@/componentes/tienda/Vendedor";
import { BotonLink, Encabezado, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { porcentaje, type Vendedor } from "@/dominio/tienda";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { compraDirecta, reglasTienda, resultadosTienda, sumarResultados } from "@/lib/tienda";
import "@/componentes/tienda/tienda.css";

export const metadata: Metadata = metadatosPublicos({ titulo: "Vender en PulsoLook", descripcion: "Mostrá tu marca y tus productos a quienes trabajan en barbería, peluquería, color, uñas, estética y maquillaje. Publicar es gratis.", ruta: "/vender" });

export default async function Vender({ searchParams }: PageProps<"/vender">) {
  const [sp, user, db] = await Promise.all([searchParams, usuarioActual(), crearClienteServidor()]);
  const { data } = user ? await db.from("vendedores").select("*").eq("perfil_id", user.id).maybeSingle() : { data: null };
  return data ? <Resumen v={data as Vendedor} sp={sp} /> : <Invitacion />;
}

async function Invitacion() {
  const [reglas, directa] = await Promise.all([reglasTienda(), compraDirecta()]);
  return (
    <div className="vista ancha tienda">
      <h1>Vendé tus productos a gente del oficio</h1>
      <p>Barberos, peluqueras, manicuras y maquilladoras ya están en PulsoLook para aprender y mostrar sus trabajos. Mostrales lo que necesitan para trabajar.</p>
      <ol className="tienda-pasos">
        <li><strong>1. Creá tu tienda</strong>Cargá tu marca, tu logo y tu WhatsApp o tu página. Revisamos cada tienda antes de mostrarla.</li>
        <li><strong>2. Subí tus productos</strong>Con fotos, precio y para qué rubros sirven. Cada persona ve primero lo de su rubro.</li>
        <li><strong>3. Recibí consultas</strong>Te escriben con el producto que vieron, y en tu panel ves cuántas consultas generó cada uno.</li>
      </ol>
      <div className="tienda-vende mt-0!">
        <div><h2>Cuánto cuesta</h2>{directa ? <p>Publicar es gratis, sin cuota fija. Si te pagan en PulsoLook, el dinero entra directo a tu cuenta de Mercado Pago y nos queda una comisión{reglas?.comision_bps != null ? ` del ${porcentaje(reglas.comision_bps)}` : ""} de esa venta. Por lo que cierres por WhatsApp o en tu página no te cobramos nada.</p> : <p>Publicar es gratis, sin cuota fija. Hoy la compra la cerrás vos y no te cobramos nada por esas ventas. Cuando se pueda pagar adentro de PulsoLook, va a haber una comisión{reglas?.comision_bps != null ? ` del ${porcentaje(reglas.comision_bps)}` : ""} solo sobre lo que vendas por ahí.</p>}</div>
        {!directa && <Pronto>Compra directa: próximamente</Pronto>}
      </div>
      <p className="mt-6">{!reglas?.recibe_vendedores ? "Por ahora no estamos sumando vendedores nuevos." : <Link className="boton" href="/vender/datos">Crear mi tienda</Link>}</p>
    </div>
  );
}

async function Resumen({ v, sp }: { v: Vendedor; sp: Awaited<PageProps<"/vender">["searchParams"]> }) {
  const db = await crearClienteServidor();
  const [{ data: ps }, resultados] = await Promise.all([db.from("productos").select("id, nombre").eq("vendedor_id", v.id), resultadosTienda()]);
  const productos = ps ?? [], mios = productos.flatMap((p) => resultados.get(p.id) ?? []), t = sumarResultados(mios);
  const consultas = (id: string) => { const r = resultados.get(id); return r ? Number(r.whatsapp) + Number(r.sitio) : 0; };
  const primeros = productos.filter((p) => consultas(p.id)).sort((a, b) => consultas(b.id) - consultas(a.id)).slice(0, 5);
  return (
    <>
      <Encabezado titulo={v.nombre} subtitulo="Últimos 30 días" accion={<BotonLink variante="secundario" href={`/tienda/marca/${v.slug}`}>Ver mi tienda</BotonLink>} />
      <Avisos sp={sp} />
      <EstadoTienda v={v} />
      <div className="numeros">
        <div><strong>{t.vistas}</strong>Vistas de tus productos</div>
        <div><strong>{t.whatsapp}</strong>Consultas por WhatsApp</div>
        <div><strong>{t.sitio}</strong>Visitas a tu página</div>
        <div><strong>{t.carrito}</strong>Agregados al carrito</div>
      </div>
      <p className="mt-3 text-sm text-suave">Con cuenta, cada persona suma una vez por día. Son números aproximados: no sabemos si la compra se concretó.</p>
      <h2 className="mb-3 mt-8 font-semibold">Los más consultados</h2>
      {primeros.length ? <Tarjeta className="px-5 py-2">{primeros.map((p) => <Link key={p.id} className="fila" href={`/tienda/producto/${p.id}`}><span>{p.nombre}</span><strong>{consultas(p.id)}</strong></Link>)}</Tarjeta>
        : productos.length ? <Vacio titulo="Todavía no hubo consultas" texto="Con fotos claras y el precio al día es más fácil que te escriban." />
        : <Vacio titulo="Cargá tu primer producto" accion={<BotonLink href="/vender/productos/nuevo">Agregar producto</BotonLink>} />}
    </>
  );
}

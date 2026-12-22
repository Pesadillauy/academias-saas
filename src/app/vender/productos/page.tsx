import Link from "@/componentes/ui/Enlace";
import { Avisos } from "@/componentes/creador/Avisos";
import { EstadoTienda } from "@/componentes/tienda/EstadoTienda";
import { FotoProducto } from "@/componentes/tienda/TarjetaProducto";
import { BotonLink, Encabezado, Etiqueta, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { cuenta, type Producto } from "@/dominio/tienda";
import { contextoConTienda, resultadosTienda } from "@/lib/tienda";

export const metadata = { title: "Tus productos" };

export default async function Productos({ searchParams }: PageProps<"/vender/productos">) {
  const [sp, { db, vendedor }, resultados] = await Promise.all([searchParams, contextoConTienda("/vender/productos"), resultadosTienda()]);
  const { data } = await db.from("productos").select("*").eq("vendedor_id", vendedor.id).order("creado_en", { ascending: false });
  const productos = (data ?? []) as Producto[];
  const agregar = <BotonLink href="/vender/productos/nuevo">Agregar producto</BotonLink>;
  return (
    <>
      <Encabezado titulo="Productos" subtitulo="Las vistas y consultas son de los últimos 30 días." accion={productos.length > 0 && agregar} />
      <Avisos sp={sp} />
      <EstadoTienda v={vendedor} />
      <div className="space-y-2">
        {!productos.length && <Vacio titulo="Todavía no cargaste productos" accion={agregar} />}
        {productos.map((p) => {
          const r = resultados.get(p.id);
          return (
            <Tarjeta key={p.id} className="p-3">
              <Link href={`/vender/productos/${p.id}`} className="flex items-center gap-4">
                <span className="w-16 flex-none overflow-hidden rounded-xl"><FotoProducto url={p.fotos[0]} /></span>
                <span className="min-w-0 flex-1 text-sm">
                  <strong className="block break-words">{p.nombre}</strong>
                  <span className="text-suave">{importe({ centavos: Number(p.precio_centavos), moneda: p.moneda })} · {cuenta(Number(r?.vistas ?? 0), "vista")} · {cuenta(Number(r?.whatsapp ?? 0) + Number(r?.sitio ?? 0), "consulta")}</span>
                </span>
                {p.oculto ? <Etiqueta color="rojo">Oculto por administración</Etiqueta> : !p.publicado ? <Etiqueta>Sin publicar</Etiqueta> : !p.disponible && <Etiqueta color="ambar">Sin stock</Etiqueta>}
              </Link>
            </Tarjeta>
          );
        })}
      </div>
    </>
  );
}

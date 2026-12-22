import { notFound } from "next/navigation";
import { borrarProducto } from "@/acciones/tienda";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { FormularioProducto } from "@/componentes/tienda/FormularioProducto";
import { BotonLink, Encabezado } from "@/componentes/ui/basicos";
import { contextoConTienda, obtenerProducto } from "@/lib/tienda";

export const metadata = { title: "Editar producto" };

export default async function EditarProducto({ params, searchParams }: PageProps<"/vender/productos/[id]">) {
  const [{ id }, sp, { vendedor }] = await Promise.all([params, searchParams, contextoConTienda("/vender/productos")]);
  const p = await obtenerProducto(id);
  if (p?.vendedor_id !== vendedor.id) notFound();
  return (
    <>
      <Encabezado titulo={p.nombre} accion={<BotonLink variante="secundario" href={`/tienda/producto/${p.id}`}>Ver cómo queda</BotonLink>} />
      <Avisos sp={sp} />
      <FormularioProducto p={p} />
      <details className="mt-6 text-sm">
        <summary className="min-h-11 cursor-pointer text-suave">Borrar este producto</summary>
        <form action={borrarProducto} className="mt-2 flex flex-wrap items-center gap-4"><input type="hidden" name="id" value={p.id} /><p>Se borra con sus fotos y sus números. Si es por un tiempo, mejor dejá de mostrarlo.</p><BotonEnvio variante="peligro" textoCargando="Borrando…">Borrar</BotonEnvio></form>
      </details>
    </>
  );
}

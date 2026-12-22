import { Avisos } from "@/componentes/creador/Avisos";
import { FormularioProducto } from "@/componentes/tienda/FormularioProducto";
import { Encabezado } from "@/componentes/ui/basicos";
import { contextoConTienda } from "@/lib/tienda";

export const metadata = { title: "Agregar producto" };

export default async function NuevoProducto({ searchParams }: PageProps<"/vender/productos/nuevo">) {
  const [sp] = await Promise.all([searchParams, contextoConTienda("/vender/productos/nuevo")]);
  return <><Encabezado titulo="Agregar producto" /><Avisos sp={sp} /><FormularioProducto /></>;
}

import Link from "@/componentes/ui/Enlace";
import { Tarjeta } from "@/componentes/ui/basicos";
import type { Vendedor } from "@/dominio/tienda";

/** Qué está pasando con la aprobación. No dibuja nada si la tienda ya está a la vista. */
export function EstadoTienda({ v }: { v: Vendedor }) {
  if (v.estado === "aprobado") return null;
  const [titulo, texto] = {
    pendiente: ["Estamos revisando tu tienda", "Mientras tanto podés cargar tus productos. Se van a ver cuando la aprobemos."],
    rechazado: ["Hay algo para corregir", `${v.motivo ?? ""} Cambialo en los datos de tu tienda y la volvemos a revisar.`],
    suspendido: ["Tu tienda está suspendida", `${v.motivo ?? ""} Tus productos no se ven por ahora.`],
  }[v.estado];
  return (
    <Tarjeta className="mb-6 p-5">
      <p className="font-semibold text-oro">{titulo}</p>
      <p className="mt-1 text-sm text-suave">{texto}</p>
      {v.estado === "rechazado" && <Link className="boton-2 mt-4" href="/vender/datos">Corregir los datos</Link>}
    </Tarjeta>
  );
}

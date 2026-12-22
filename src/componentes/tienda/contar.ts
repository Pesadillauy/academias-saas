import { contarProducto } from "@/acciones/tienda";
import type { TipoConteo } from "@/dominio/tienda";

/** Una vez por visita y producto. Con cuenta, la base además cuenta una sola vez por día. */
export function contar(id: string, tipo: TipoConteo) {
  const clave = `pulso:conteo:${tipo}:${id}`;
  try {
    if (sessionStorage.getItem(clave)) return;
    sessionStorage.setItem(clave, "1");
  } catch { /* sin almacenamiento se cuenta igual */ }
  void contarProducto(id, tipo).catch(() => {});
}

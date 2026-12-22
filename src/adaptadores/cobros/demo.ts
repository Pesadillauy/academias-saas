import { firmarDemo } from "@/adaptadores/pagos/demo";
import { env } from "@/lib/env";
import type { AdaptadorCobros, PagoVendedor } from "./tipos";

/**
 * Cobro simulado para desarrollo. No guarda nada: el identificador del pago lleva firmados
 * el pedido, el importe y el resultado, y así se puede leer de nuevo.
 */
export const idPagoDemo = (pedidoId: string, montoCentavos: number, moneda: string, aprobado: boolean) => {
  const datos = [pedidoId, montoCentavos, moneda, aprobado ? "aprobado" : "rechazado", Date.now()].join("|");
  return `${datos}|${firmarDemo(datos)}`;
};
function leer(id: string): PagoVendedor {
  const partes = id.split("|"), firma = partes.pop(), [pedidoId, monto, moneda, estado] = partes;
  if (firma !== firmarDemo(partes.join("|"))) throw new Error("Firma demo inválida");
  return { id, pedidoId, montoCentavos: Number(monto), moneda, estado: estado as PagoVendedor["estado"], costoCentavos: Math.round(Number(monto) * 0.06) };
}
const credenciales = async () => ({ acceso: "demo", refresco: "demo", cuenta: "demo", venceEn: new Date(Date.now() + 180 * 86400000).toISOString() });

export const cobrosDemo: AdaptadorCobros = {
  nombre: "demo",
  listo: true,
  secreto: env.DEMO_WEBHOOK_SECRET,
  urlConexion: ({ estado, vuelta }) => `${vuelta}?${new URLSearchParams({ code: "demo", state: estado })}`,
  conectar: credenciales,
  renovar: credenciales,
  crearCobro: async (_, c) => ({ idExterno: `demo_${c.pedidoId}`, urlPago: `/checkout/demo?pedido=${c.pedidoId}` }),
  leerPago: async (_, id) => leer(id),
  pagosDe: async () => [],
  devolver: async () => {},
  leerAviso({ cuerpo }) {
    const { id } = JSON.parse(cuerpo) as { id: string };
    leer(id);
    return { idPago: id };
  },
};

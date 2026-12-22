import { procesarAvisoPedido } from "@/servicios/pedidos";
import { respuestaDeError } from "@/servicios/webhooks";

/** Avisos de pago de un pedido de la tienda. Llegan de la cuenta del vendedor. */
export async function POST(req: Request, ctx: RouteContext<"/api/webhooks/tienda/[pedido]">) {
  const { pedido } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(pedido)) return Response.json({ error: "Pedido desconocido" }, { status: 404 });
  try {
    return Response.json({ ok: true, ...(await procesarAvisoPedido(pedido, req)) });
  } catch (e) {
    return respuestaDeError("tienda", e);
  }
}

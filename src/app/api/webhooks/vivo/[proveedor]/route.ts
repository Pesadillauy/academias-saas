import { procesarWebhookVivo } from "@/servicios/vivo";
import { respuestaDeError } from "@/servicios/webhooks";

export async function POST(req: Request, ctx: RouteContext<"/api/webhooks/vivo/[proveedor]">) {
  const { proveedor } = await ctx.params;
  if (proveedor !== "daily") return Response.json({ error: "Proveedor desconocido" }, { status: 404 });
  try {
    return Response.json({ ok: true, ...(await procesarWebhookVivo(proveedor, await req.text(), req.headers)) });
  } catch (e) {
    return respuestaDeError(proveedor, e);
  }
}

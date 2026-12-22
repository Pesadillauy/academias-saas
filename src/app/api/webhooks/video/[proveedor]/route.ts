import { procesarWebhookVideo } from "@/servicios/video";
import { respuestaDeError } from "@/servicios/webhooks";

export async function POST(req: Request, ctx: RouteContext<"/api/webhooks/video/[proveedor]">) {
  const { proveedor } = await ctx.params;
  if (proveedor !== "mux") return Response.json({ error: "Proveedor desconocido" }, { status: 404 });
  try {
    return Response.json({ ok: true, ...(await procesarWebhookVideo(proveedor, await req.text(), req.headers)) });
  } catch (e) {
    return respuestaDeError(proveedor, e);
  }
}

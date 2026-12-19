import { NextResponse } from "next/server";
import type { ProveedorPago } from "@/adaptadores/pagos";
import { procesarWebhookPagos } from "@/servicios/pagos";

const VALIDOS: ProveedorPago[] = ["demo", "mercadopago", "stripe"];

export async function POST(req: Request, ctx: RouteContext<"/api/webhooks/pagos/[proveedor]">) {
  const { proveedor } = await ctx.params;
  if (!VALIDOS.includes(proveedor as ProveedorPago)) return NextResponse.json({ error: "Proveedor desconocido" }, { status: 404 });
  try {
    const r = await procesarWebhookPagos(proveedor as ProveedorPago, req);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    const msg = (e as Error).message;
    console.error(`[webhook ${proveedor}]`, msg);
    // 401 si la firma es inválida (no reintentar); 500 para que el proveedor reintente.
    return NextResponse.json({ error: msg }, { status: /firma/i.test(msg) ? 401 : 500 });
  }
}

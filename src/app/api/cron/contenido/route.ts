import { NextResponse } from "next/server";
import { publicarPendientes } from "@/servicios/contenido";

/** El servidor ya lo revisa solo cada 5 minutos; esto sirve para probarlo o para usar un reloj externo. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    return NextResponse.json(await publicarPendientes());
  } catch (e) {
    console.error("[contenido]", e);
    return NextResponse.json({ error: "No se pudo publicar" }, { status: 500 });
  }
}

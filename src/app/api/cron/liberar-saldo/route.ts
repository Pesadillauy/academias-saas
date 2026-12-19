import { NextResponse } from "next/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";

/** Pasa ventas retenidas a disponibles. Programar 1 vez por día con CRON_SECRET. */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { data, error } = await crearClienteAdmin().rpc("liberar_saldo_retenido");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ liberados: data });
}

import { NextResponse, type NextRequest } from "next/server";
import { conBase } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const sig = url.searchParams.get("siguiente") ?? "/mi-aprendizaje";
  const siguiente = sig.startsWith("/") && !sig.startsWith("//") ? sig : "/mi-aprendizaje";
  if (code) {
    const supabase = await crearClienteServidor();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL(conBase(siguiente), url.origin));
}

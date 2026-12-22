import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const RUTAS_PRIVADAS = ["/comunidad", "/descubrir", "/trabajo", "/actividad", "/turnos", "/agenda", "/aula", "/mi-aprendizaje", "/panel", "/admin", "/cuenta"];

export async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !clave) return respuesta;

  const supabase = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const privada = RUTAS_PRIVADAS.some((r) => request.nextUrl.pathname.startsWith(r));
  if (privada && !data.user) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/ingresar"; destino.search = "";
    destino.searchParams.set("siguiente", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(destino);
  }
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|api/webhooks|api/contenido|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mp3|wav)$).*)"],
};

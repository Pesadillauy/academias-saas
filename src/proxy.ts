import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_CUENTA, COOKIE_INVITACION } from "@/dominio/invitaciones";

const RUTAS_PRIVADAS = ["/comunidad", "/descubrir", "/trabajo", "/recetario", "/actividad", "/turnos", "/agenda", "/aula", "/mi-aprendizaje", "/panel", "/vender/", "/admin", "/cuenta", "/invitar", "/mentorias/"];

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
  // Invitaciones: el enlace queda anotado hasta que se registre, salvo que acá ya haya entrado una cuenta.
  const opciones = { path: process.env.NEXT_PUBLIC_BASE_PATH || "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" } as const;
  const conocido = request.cookies.has(COOKIE_CUENTA);
  if (data.user && !conocido) respuesta.cookies.set(COOKIE_CUENTA, "1", { ...opciones, maxAge: 31536000 });
  const codigo = /^\/invitacion\/([a-f0-9]{10})$/.exec(request.nextUrl.pathname)?.[1];
  if (codigo && !data.user && !conocido) respuesta.cookies.set(COOKIE_INVITACION, codigo, { ...opciones, maxAge: 2592000 });
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|api/webhooks|api/contenido|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mp3|wav)$).*)"],
};

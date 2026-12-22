import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_IDIOMA, RUTA_IDIOMA } from "@/idiomas/idioma";
import { COOKIE_PERMISO, duracionEnlace } from "@/dominio/cookies";
import { COOKIE_CUENTA, COOKIE_INVITACION } from "@/dominio/invitaciones";

/** Quien arma la vista previa al compartir un enlace no guarda cookies: ve la página sin redirigir. */
const VISTA_PREVIA = /WhatsApp|facebookexternalhit|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot/i;
const RUTAS_PRIVADAS = ["/comunidad", "/descubrir", "/trabajo", "/recetario", "/actividad", "/turnos", "/agenda", "/aula", "/mi-aprendizaje", "/panel", "/vender/", "/tienda/comprar", "/compras", "/admin", "/cuenta", "/invitar", "/mentorias/"];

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

  // Comprueba la firma acá mismo y renueva la sesión si venció. Corre en cada pedido: no tiene que salir a consultar.
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims.sub;
  const opciones = { path: process.env.NEXT_PUBLIC_BASE_PATH || "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" } as const;
  const idioma = RUTA_IDIOMA.exec(request.nextUrl.pathname)?.[1];
  if (idioma) {
    const destino = request.nextUrl.clone();
    destino.pathname = request.nextUrl.pathname.slice(3) || "/";
    if (VISTA_PREVIA.test(request.headers.get("user-agent") ?? "")) return NextResponse.rewrite(destino);
    // Queda guardado también en la cuenta, para sus correos y avisos.
    if (uid) await supabase.from("idiomas_perfil").upsert({ perfil_id: uid, idioma });
    const vuelta = NextResponse.redirect(destino);
    vuelta.cookies.set(COOKIE_IDIOMA, idioma, { ...opciones, maxAge: 31536000 });
    return vuelta;
  }
  const privada = RUTAS_PRIVADAS.some((r) => request.nextUrl.pathname.startsWith(r));
  if (privada && !uid) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/ingresar"; destino.search = "";
    destino.searchParams.set("siguiente", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(destino);
  }
  // Invitaciones: el enlace queda anotado hasta que se registre, salvo que acá ya haya entrado una cuenta.
  const conocido = request.cookies.has(COOKIE_CUENTA);
  if (uid && !conocido) respuesta.cookies.set(COOKIE_CUENTA, "1", { ...opciones, maxAge: 31536000 });
  const codigo = /^\/invitacion\/([a-f0-9]{10})$/.exec(request.nextUrl.pathname)?.[1];
  if (codigo && !uid && !conocido) respuesta.cookies.set(COOKIE_INVITACION, codigo, { ...opciones, ...duracionEnlace(request.cookies.get(COOKIE_PERMISO)?.value) });
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|api/webhooks|api/contenido|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mp3|wav)$).*)"],
};

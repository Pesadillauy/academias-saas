import { destinoSeguro } from "@/lib/destino";
import { trasIngresar } from "@/lib/gustos";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Vuelta de Supabase Auth: confirmación de email y OAuth (Google, Facebook). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const sig = url.searchParams.get("siguiente") ?? "/mi-aprendizaje";
  const siguiente = destinoSeguro(sig);
  // Detrás del proxy de noxpory.com el origin interno no es el público: usamos la URL del sitio si está configurada.
  const sitio = env.NEXT_PUBLIC_SITIO_URL.includes("localhost") ? url.origin : env.NEXT_PUBLIC_SITIO_URL;
  const a = (ruta: string) => NextResponse.redirect(urlSitio(ruta, sitio));

  const errorProveedor = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  if (errorProveedor || !code) {
    // Facebook permite cuentas creadas solo con teléfono, y sin correo no podemos crear la cuenta.
    const sinCorreo = /user email/i.test(errorProveedor ?? "");
    const aviso = sinCorreo ? "Esa cuenta no nos compartió un correo. Registrate con tu email o usá otra cuenta." : "No se completó el ingreso. Probá de nuevo.";
    return a(`/ingresar?error=${encodeURIComponent(aviso)}&siguiente=${encodeURIComponent(siguiente)}`);
  }
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return a(`/ingresar?error=${encodeURIComponent("El enlace venció o ya se usó. Ingresá de nuevo.")}&siguiente=${encodeURIComponent(siguiente)}`);
  }
  return a(await trasIngresar(supabase, siguiente));
}

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { fetchTraducido } from "@/idiomas/datos";
import { env } from "@/lib/env";

/** Cliente Supabase para Server Components, Server Actions y Route Handlers (respeta RLS). */
export async function crearClienteServidor() {
  const almacen = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { fetch: fetchTraducido },
    cookies: {
      getAll: () => almacen.getAll(),
      setAll(lista) {
        try {
          lista.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: el proxy refresca la sesión.
        }
      },
    },
  });
}

/** Usuario autenticado actual (o null). */
export async function usuarioActual() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

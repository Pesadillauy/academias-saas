import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { fetchTraducido } from "@/idiomas/datos";
import { env } from "@/lib/env";

/** Cliente Supabase para Server Components, Server Actions y Route Handlers (respeta RLS). Uno solo por página. */
export const crearClienteServidor = cache(async () => {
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
});

export interface Usuario { id: string; email?: string; user_metadata: Record<string, unknown> }

/**
 * Quién está mirando (o null), para dibujar páginas. Comprueba la firma de la sesión acá mismo, sin preguntarle a Supabase:
 * antes cada parte de la página lo preguntaba por su lado. Una sesión cerrada desde otro lugar puede seguir viéndose hasta
 * que venza (una hora como mucho), igual que en las reglas de la base. Para guardar cambios o cobrar, usar `auth.getUser()`.
 */
export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  const { data } = await (await crearClienteServidor()).auth.getClaims();
  if (!data) return null;
  const { sub, email, user_metadata } = data.claims;
  return { id: sub, email, user_metadata: user_metadata ?? {} };
});

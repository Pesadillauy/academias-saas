import "server-only";
import { env } from "@/lib/env";

/** Cuentas con las que se puede ingresar, en el orden en que se muestran. */
export const PROVEEDORES = { google: "Google", facebook: "Facebook", apple: "Apple" } as const;
export type ProveedorSocial = keyof typeof PROVEEDORES;

export const esProveedor = (v: unknown): v is ProveedorSocial => typeof v === "string" && Object.hasOwn(PROVEEDORES, v);

/**
 * Proveedores activados en Supabase. Al activar uno allá, su botón aparece solo en un minuto.
 * Si Supabase no responde queda Google, que ya está en uso.
 */
export async function proveedoresActivos(): Promise<ProveedorSocial[]> {
  try {
    const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return ["google"];
    const ajustes = (await r.json()) as { external?: Record<string, boolean> };
    return (Object.keys(PROVEEDORES) as ProveedorSocial[]).filter((p) => ajustes.external?.[p] === true);
  } catch {
    return ["google"];
  }
}

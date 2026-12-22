/** Corre una vez al arrancar el servidor. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const { iniciarReloj } = await import("@/servicios/contenido");
  iniciarReloj();
  const { iniciarRelojDesafios } = await import("@/servicios/desafios");
  iniciarRelojDesafios();
}

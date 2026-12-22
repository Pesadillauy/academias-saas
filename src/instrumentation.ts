/** Corre una vez al arrancar el servidor. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { anotarIdiomas } = await import("@/idiomas/servidor");
  anotarIdiomas();
  if (process.env.NODE_ENV !== "production" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const { comprobarReparto } = await import("@/adaptadores/reparto");
  void comprobarReparto();
  const { iniciarReloj } = await import("@/servicios/contenido");
  iniciarReloj();
  const { iniciarRelojDesafios } = await import("@/servicios/desafios");
  iniciarRelojDesafios();
  const { recordarTurnos } = await import("@/servicios/avisos");
  setInterval(() => void recordarTurnos().catch((e) => console.error("[turnos]", e instanceof Error ? e.message : e)), 5 * 60000).unref();
  const { renovarConexiones } = await import("@/servicios/pedidos");
  setInterval(() => void renovarConexiones().catch((e) => console.error("[cobros]", e instanceof Error ? e.message : e)), 12 * 3600000).unref();
}

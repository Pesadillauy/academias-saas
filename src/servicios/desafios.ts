import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { vaciarCola } from "@/servicios/avisos";

/** Publica los resultados de los desafíos que terminaron. Los que tienen votos dudosos o una denuncia quedan para Administración. */
async function cerrarDesafios() {
  const { data, error } = await crearClienteAdmin().rpc("desafios_cerrar");
  // PGRST202: todavía no se aplicó la migración 0033.
  if (error) { if (error.code !== "PGRST202") console.error("[desafios]", error.message); return; }
  if (data) await vaciarCola();
}

export function iniciarRelojDesafios() {
  const vuelta = () => void cerrarDesafios().catch((e) => console.error("[desafios]", e instanceof Error ? e.message : e));
  vuelta();
  setInterval(vuelta, 5 * 60000).unref();
}

import { env } from "@/lib/env";
import { repartoCloudflare, servidoresCloudflare } from "./cloudflare";
import type { AdaptadorReparto, ServidorConexion } from "./tipos";

/** Sin las claves, el docente le manda el video a cada alumno por separado y entran 4. */
export const hayReparto = Boolean(env.CLOUDFLARE_REALTIME_APP_ID && env.CLOUDFLARE_REALTIME_APP_SECRET);
export const adaptadorReparto = (): AdaptadorReparto => repartoCloudflare;

let guardados: { lista: ServidorConexion[]; hasta: number } | undefined;
export async function servidoresConexion(): Promise<ServidorConexion[]> {
  if (!env.CLOUDFLARE_TURN_ID || !env.CLOUDFLARE_TURN_SECRET) return [];
  if (!guardados || guardados.hasta < Date.now()) guardados = { lista: await servidoresCloudflare(), hasta: Date.now() + 1800_000 };
  return guardados.lista;
}

/** Al arrancar deja dicho en el registro si las claves cargadas funcionan. */
export async function comprobarReparto() {
  const decir = (que: string, e?: unknown) => (e ? console.error(`[vivo] ${que}: NO funciona.`, e instanceof Error ? e.message : e) : console.log(`[vivo] ${que}: funciona.`));
  if (hayReparto) await repartoCloudflare.comprobar().then(() => decir("Reparto"), (e) => decir("Reparto", e));
  if (env.CLOUDFLARE_TURN_ID) await servidoresConexion().then((l) => decir("Servidores de conexión", l.length ? undefined : "falta la clave"), (e) => decir("Servidores de conexión", e));
}

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adaptadorCobros } from "@/adaptadores/cobros";
import { COOKIE_CONEXION, opcionesConexion, urlRetorno } from "@/lib/conexion-cobros";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { guardarConexion } from "@/servicios/pedidos";

/** En una ruta, redirect() no agrega el prefijo /academias. */
const ir = (ruta: string): never => redirect(urlSitio(ruta, env.NEXT_PUBLIC_SITIO_URL));
const volver = (clave: "ok" | "error", mensaje: string): never => ir(`/vender/cobros?${clave}=${encodeURIComponent(mensaje)}`);

/** Vuelta de Mercado Pago cuando un vendedor autoriza a cobrar en su cuenta. */
export async function GET(req: Request) {
  const db = await crearClienteServidor(), { data: { user } } = await db.auth.getUser();
  if (!user) return ir("/ingresar?siguiente=/vender/cobros");
  const { data: vendedor } = await db.from("vendedores").select("id").eq("perfil_id", user.id).maybeSingle();
  if (!vendedor) return ir("/vender/datos");
  const galletas = await cookies(), sp = new URL(req.url).searchParams;
  const [estado, verificador] = (galletas.get(COOKIE_CONEXION)?.value ?? "").split(".");
  galletas.delete({ name: COOKIE_CONEXION, path: opcionesConexion.path });
  const codigo = sp.get("code");
  if (!codigo) volver("error", "No se conectó la cuenta. Podés intentarlo de nuevo");
  if (!estado || !verificador || sp.get("state") !== estado) volver("error", "La conexión venció. Tocá Conectar otra vez");
  let listo = false;
  try {
    await guardarConexion(vendedor.id, await adaptadorCobros().conectar({ codigo: codigo!, verificador, vuelta: urlRetorno() }));
    listo = true;
  } catch (e) {
    console.error("[cobros] conectar", e instanceof Error ? e.message : e);
  }
  return listo ? volver("ok", "Listo, tu cuenta quedó conectada") : volver("error", "Mercado Pago no confirmó la conexión. Probá de nuevo");
}

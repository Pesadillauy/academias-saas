import { z } from "zod";
import { cierreSala } from "@/dominio/mentoria";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const runtime = "nodejs";

/*
 * Pone en contacto a las dos personas de una mentoría. El video va directo de un dispositivo al otro:
 * acá solo pasan los datos de conexión, en memoria. Si el servidor se reinicia, los dos vuelven a entrar solos.
 */
const id = z.guid();
const comun = { reserva: id, cliente: id };
const pedido = z.discriminatedUnion("op", [
  z.object({ op: z.literal("entrar"), ...comun, ronda: id.optional() }),
  z.object({ op: z.literal("ver"), ...comun }),
  z.object({ op: z.literal("senal"), ...comun, ronda: id, sdp: z.string().max(48000) }),
  z.object({ op: z.literal("reiniciar"), ...comun, ronda: id }),
  z.object({ op: z.literal("salir"), ...comun }),
]);
type Rol = "docente" | "alumno";
interface Lado { usuario: string; cliente: string; visto: number }
interface Sala { hasta: number; ronda: string; oferta?: string; respuesta?: string; docente?: Lado; alumno?: Lado }
const salas = new Map<string, Sala>();
const AUSENTE = 15_000;

const error = (mensaje: string, status: number, extra: object = {}) => Response.json({ mensaje, ...extra }, { status });
const reintentar = () => error("No pudimos conectar. Probamos de nuevo…", 503);
const nuevaRonda = (s: Sala) => { s.ronda = crypto.randomUUID(); s.oferta = s.respuesta = undefined; };
const presente = (l: Lado | undefined, ahora: number) => !!l && ahora - l.visto < AUSENTE;

export async function POST(req: Request) {
  if (req.headers.get("x-academias") !== "llamada" || !req.headers.get("content-type")?.startsWith("application/json") || Number(req.headers.get("content-length")) > 64000) return error("Solicitud inválida", 400);
  const r = pedido.safeParse(await req.json().catch(() => null));
  if (!r.success) return error("Solicitud inválida", 400);
  const d = r.data, ahora = Date.now();
  const db = await crearClienteServidor();
  const { data: { user }, error: sinSesion } = await db.auth.getUser();
  if (!user) {
    // Si lo que falló es la base, la llamada no se corta: la pantalla vuelve a probar sola.
    const estado = sinSesion?.status ?? 0;
    return estado >= 400 && estado < 500 && estado !== 429 ? error("Volvé a iniciar sesión", 401, { fin: true }) : reintentar();
  }

  if (d.op === "entrar") {
    const { data: rol, error: e } = await db.rpc("mentoria_entrar", { p_reserva: d.reserva });
    // P0001: lo rechazó la función de la base. Cualquier otra cosa es una falla pasajera.
    if (e) return e.code === "P0001" ? error(e.message, 403, { fin: true }) : reintentar();
    const { data: fila, error: sinFila } = await db.from("mentoria_reservas").select("termina_en").eq("id", d.reserva).single();
    if (sinFila) return reintentar();
    if (!fila) return error("Esta videollamada no está disponible", 403, { fin: true });
    for (const [clave, s] of salas) if (s.hasta < ahora) salas.delete(clave);
    const s = salas.get(d.reserva) ?? { hasta: 0, ronda: d.ronda ?? "" };
    s.hasta = cierreSala(fila);
    s[rol as Rol] = { usuario: user.id, cliente: d.cliente, visto: ahora };
    // El servidor se reinició y la imagen sigue: se rearma la sala sin cortar la llamada.
    if (!d.ronda || d.ronda !== s.ronda) nuevaRonda(s);
    salas.set(d.reserva, s);
    return Response.json({ rol });
  }

  const s = salas.get(d.reserva);
  if (!s) return error("Volvé a entrar", 409, { reentrar: true });
  if (s.hasta < ahora) return error("La mentoría terminó", 410, { fin: true });
  const rol: Rol | null = s.docente?.usuario === user.id ? "docente" : s.alumno?.usuario === user.id ? "alumno" : null;
  if (!rol) return error("Volvé a entrar", 409, { reentrar: true });
  const yo = s[rol]!;
  if (yo.cliente !== d.cliente) return error("Abriste la videollamada en otra pantalla", 410, { fin: true });
  yo.visto = ahora;

  if (d.op === "salir") { delete s[rol]; nuevaRonda(s); return Response.json({ ok: true }); }
  if (d.op === "reiniciar") { if (d.ronda === s.ronda) nuevaRonda(s); return Response.json({ ok: true }); }
  if (d.op === "senal") {
    if (d.ronda === s.ronda) { if (rol === "docente") s.oferta = d.sdp; else s.respuesta = d.sdp; }
    return Response.json({ ok: true });
  }
  return Response.json({ otro: presente(s[rol === "docente" ? "alumno" : "docente"], ahora), ronda: s.ronda, sdp: (rol === "docente" ? s.respuesta : s.oferta) ?? null });
}

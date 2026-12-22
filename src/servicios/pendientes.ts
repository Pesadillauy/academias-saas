import "server-only";
import type { crearClienteServidor } from "@/lib/supabase/servidor";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
export interface Pendiente { titulo: string; cantidad: number; href: string }

/** Lo que espera una decisión de administración. Una tabla que falte cuenta como cero. */
export async function pendientesAdmin(db: Db): Promise<Pendiente[]> {
  const contar = { count: "exact", head: true } as const;
  const [cursos, medios, avisos, verificaciones, retiros, vendedores, ayuda, trabajos, desafios, mentorias, devoluciones] = await Promise.all([
    db.from("cursos").select("id", contar).eq("estado", "en_revision"),
    db.from("red_medios").select("id", contar).eq("estado", "pendiente"),
    db.from("red_avisos").select("id", contar).eq("resuelto", false),
    db.from("red_verificacion").select("perfil", contar).eq("estado", "pendiente"),
    db.from("liquidaciones").select("id", contar).in("estado", ["solicitada", "procesando"]),
    db.from("vendedores").select("id", contar).eq("estado", "pendiente"),
    db.from("ayuda_pedidos").select("id", contar).eq("estado", "abierto"),
    db.rpc("trabajos_por_revisar"),
    // Los que terminan sin dudas se cierran solos en unos minutos: acá quedan los que necesitan una decisión.
    db.from("desafios").select("id", contar).eq("estado", "programado").lt("termina_en", new Date(Date.now() - 10 * 60000).toISOString()),
    db.from("mentoria_reservas").select("id", contar).eq("estado", "por_devolver"),
    // El vendedor tiene una semana para devolver el dinero; después lo ve administración.
    db.from("pedidos").select("id", contar).eq("estado", "devolucion").lt("devolucion_en", new Date(Date.now() - 7 * 86400000).toISOString()),
  ]);
  return [
    { titulo: "Denuncias", cantidad: avisos.count ?? 0, href: "/admin/cuidado" },
    { titulo: "Trabajos con menores", cantidad: Number(trabajos.data ?? 0), href: "/admin/cuidado" },
    { titulo: "Pedidos de ayuda", cantidad: ayuda.count ?? 0, href: "/admin/ayuda" },
    { titulo: "Historias y tomas", cantidad: medios.count ?? 0, href: "/admin#historias" },
    { titulo: "Cursos en revisión", cantidad: cursos.count ?? 0, href: "/admin/cursos" },
    { titulo: "Verificaciones", cantidad: verificaciones.count ?? 0, href: "/admin#verificaciones" },
    { titulo: "Retiros", cantidad: retiros.count ?? 0, href: "/admin/liquidaciones" },
    { titulo: "Vendedores", cantidad: vendedores.count ?? 0, href: "/admin/tienda" },
    { titulo: "Devoluciones de la tienda", cantidad: devoluciones.count ?? 0, href: "/admin/tienda#pedidos" },
    { titulo: "Mentorías por devolver", cantidad: mentorias.count ?? 0, href: "/admin/mentorias" },
    { titulo: "Desafíos por definir", cantidad: desafios.count ?? 0, href: "/admin/desafios" },
  ];
}

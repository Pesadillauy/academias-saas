import "server-only";
import { formatearMonto } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fecha";
import type { crearClienteServidor } from "@/lib/supabase/servidor";

type Fila = { id: string; tipo: string; moneda: string; monto_centavos: number; creado_en: string; cursos: { titulo: string } | null };
export interface CompraPaga { id: string; tipo: string; nombre: string }

/** Compras pagadas de quien consulta, la más nueva primero, con un nombre para elegirlas de una lista. */
export async function comprasPagas(db: Awaited<ReturnType<typeof crearClienteServidor>>, uid: string): Promise<CompraPaga[]> {
  const { data } = await db.from("ordenes").select("id, tipo, moneda, monto_centavos, creado_en, cursos(titulo)").eq("comprador_id", uid).eq("estado", "pagada").order("creado_en", { ascending: false }).limit(50).returns<Fila[]>();
  return (data ?? []).map((o) => ({
    id: o.id, tipo: o.tipo,
    nombre: `${o.cursos?.titulo ?? (o.tipo === "promocion" ? "Publicidad" : o.tipo === "mentoria" ? "Mentoría" : "Suscripción")} · ${formatearMonto({ centavos: o.monto_centavos, moneda: o.moneda })} · ${fechaCorta(o.creado_en)}`,
  }));
}

import "server-only";
import type { ItemPedido, Pedido } from "@/dominio/pedidos";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export interface PedidoVista extends Pedido { pedido_items: ItemPedido[]; vendedores: { nombre: string; slug: string; whatsapp: string | null; perfil_id: string } }
const SELECT = "*, pedido_items(*), vendedores(nombre, slug, whatsapp, perfil_id)";
type De = { comprador: string } | { vendedor: string };

/** Sin los que nunca se pagaron: quien compra los ve solo mientras puede terminar el pago. */
export async function listarPedidos(de: De): Promise<PedidoVista[] | null> {
  const q = (await crearClienteServidor()).from("pedidos").select(SELECT).neq("estado", "cancelado").order("creado_en", { ascending: false }).limit(100);
  const { data } = await ("comprador" in de ? q.eq("comprador_id", de.comprador) : q.eq("vendedor_id", de.vendedor).not("pagado_en", "is", null)).returns<PedidoVista[]>();
  return data;
}

/** null si no existe o no es de quien pregunta. */
export async function obtenerPedido(id: string, de: De): Promise<PedidoVista | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const q = (await crearClienteServidor()).from("pedidos").select(SELECT).eq("id", id);
  const { data } = await ("comprador" in de ? q.eq("comprador_id", de.comprador) : q.eq("vendedor_id", de.vendedor)).returns<PedidoVista[]>().maybeSingle();
  return data as PedidoVista | null;
}

/** Datos fiscales de quien vendió. Se leen con permiso del servidor: solo para un pedido propio ya comprobado. */
export async function quienVende(vendedorId: string) {
  const { data } = await crearClienteAdmin().from("vendedor_cobros").select("razon_social, rut, domicilio, correo").eq("vendedor_id", vendedorId).maybeSingle();
  return data as { razon_social: string; rut: string; domicilio: string; correo: string } | null;
}

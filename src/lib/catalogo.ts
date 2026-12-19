import "server-only";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { SELECT_TARJETA, type CursoTarjeta, type Rubro } from "@/lib/tipos";

export async function listarRubros(): Promise<Rubro[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("rubros").select("id, slug, nombre, color, icono, descripcion, imagen_url").eq("activo", true).order("orden");
  return (data ?? []) as Rubro[];
}

export interface FiltrosCatalogo { rubro?: string; categoria?: string; nivel?: string; q?: string; precio?: string; orden?: string; limite?: number }

export async function buscarCursos(f: FiltrosCatalogo): Promise<CursoTarjeta[]> {
  const supabase = await crearClienteServidor();
  let q = supabase.from("cursos").select(SELECT_TARJETA).eq("estado", "publicado").eq("academias.estado", "activa");
  if (f.rubro) q = q.eq("rubros.slug", f.rubro);
  if (f.categoria) q = q.eq("categoria_id", f.categoria);
  if (f.nivel && ["inicial", "intermedio", "avanzado"].includes(f.nivel)) q = q.eq("nivel", f.nivel);
  if (f.precio === "gratis") q = q.eq("modelo_acceso", "gratis");
  if (f.precio === "suscripcion") q = q.in("modelo_acceso", ["suscripcion", "pago_unico_o_suscripcion"]);
  if (f.q?.trim()) q = q.textSearch("busqueda", f.q.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), { type: "websearch", config: "spanish" });
  q = f.orden === "precio" ? q.order("precio_centavos") : q.order("destacado", { ascending: false }).order("publicado_en", { ascending: false });
  const { data } = await q.limit(f.limite ?? 48);
  return (data ?? []) as unknown as CursoTarjeta[];
}

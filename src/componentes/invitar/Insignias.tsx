import { insigniasVisibles, type Insignia } from "@/dominio/invitaciones";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Insignias que se ganó una persona. No dibuja nada si no tiene. */
export async function Insignias({ perfil }: { perfil: string }) {
  const { data } = await (await crearClienteServidor()).from("perfil_badges").select("badges(slug,nombre,descripcion,criterio)").eq("perfil_id", perfil).returns<{ badges: Insignia | null }[]>();
  const lista = insigniasVisibles((data ?? []).flatMap((b) => b.badges ?? []));
  if (!lista.length) return null;
  return <ul className="insignias" aria-label="Insignias">{lista.map((i) => <li key={i.slug}><strong>{i.nombre}</strong>{i.descripcion && <small>{i.descripcion}</small>}</li>)}</ul>;
}

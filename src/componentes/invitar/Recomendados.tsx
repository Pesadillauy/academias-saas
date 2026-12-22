import Link from "@/componentes/ui/Enlace";
import { Avatar } from "@/componentes/ui/Avatar";
import { crearClienteServidor } from "@/lib/supabase/servidor";

interface Persona { id: string; nombre: string; usuario: string | null; avatar_url: string | null; oficio: string | null }

/** Quienes sumaron gente en los últimos 30 días. Es parte del premio por invitar. */
export async function Recomendados() {
  const { data } = await (await crearClienteServidor()).rpc("recomendados_por_invitar", { p_limite: 10 });
  const personas = (data ?? []) as Persona[];
  if (!personas.length) return null;
  return (
    <section className="recomendados">
      <h2>Hacen crecer la comunidad</h2>
      <nav className="personas" aria-label="Personas recomendadas">{personas.map((p) => <Link key={p.id} href={"/perfil/" + (p.usuario || p.id)}><Avatar nombre={p.nombre} foto={p.avatar_url} t={42} /><span><strong>{p.nombre || "Miembro"}</strong><small>{p.oficio || (p.usuario && "@" + p.usuario)}</small></span></Link>)}</nav>
    </section>
  );
}

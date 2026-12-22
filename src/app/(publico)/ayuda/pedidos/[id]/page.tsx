import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { Hilo, type MensajeAyuda } from "@/componentes/cuidado/Hilo";
import { nombreTema } from "@/dominio/cuidado";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Mi pedido" };

export default async function MiPedido({ params, searchParams }: PageProps<"/ayuda/pedidos/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/ayuda/pedidos/" + id);
  const [{ data: p }, { data: mensajes }] = await Promise.all([
    db.from("ayuda_pedidos").select("id, tema, estado, leido, ordenes(cursos(titulo))").eq("id", id).eq("perfil", user.id).maybeSingle<{ id: string; tema: string; estado: string; leido: boolean; ordenes: { cursos: { titulo: string } | null } | null }>(),
    db.from("ayuda_mensajes").select("id, de_equipo, texto, creado").eq("pedido", id).order("creado").returns<MensajeAyuda[]>(),
  ]);
  if (!p) notFound();
  if (!p.leido) await db.rpc("ayuda_leer", { p_pedido: id });
  return (
    <section className="vista centro-ayuda">
      <Link className="text-sm text-suave" href="/ayuda/pedidos">‹ Mis pedidos</Link>
      <h1 className="mt-4">{nombreTema(p.tema)}</h1>
      {p.ordenes?.cursos && <p>{p.ordenes.cursos.titulo}</p>}
      {sp.ok && <p role="status">Recibimos tu pedido. Te respondemos acá.</p>}
      {typeof sp.error === "string" && <p role="alert" className="pedido-error">{sp.error}</p>}
      <Hilo pedido={p.id} mensajes={mensajes ?? []} equipo={false} persona="" cerrado={p.estado === "cerrado"} />
    </section>
  );
}

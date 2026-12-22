import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { nombreMotivo, nombreTema } from "@/dominio/cuidado";
import { fechaCorta, haceCuanto } from "@/dominio/fecha";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Mis pedidos" };
type Pedido = { id: string; tema: string; estado: string; leido: boolean; actualizado: string; ayuda_mensajes: { texto: string }[] };
type MiDenuncia = { id: string; nombre: string; motivo: string; creado: string; resuelto: boolean; resolucion: string | null };

export default async function Pedidos() {
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/ayuda/pedidos");
  const [{ data: pedidos }, { data: denuncias }, { data: suspension }] = await Promise.all([
    db.from("ayuda_pedidos").select("id, tema, estado, leido, actualizado, ayuda_mensajes(texto)").eq("perfil", user.id).order("actualizado", { ascending: false })
      .order("creado", { referencedTable: "ayuda_mensajes", ascending: false }).limit(1, { referencedTable: "ayuda_mensajes" }).limit(50).returns<Pedido[]>(),
    db.rpc("mis_denuncias"),
    db.from("suspensiones").select("hasta, motivo").eq("perfil", user.id).gt("hasta", new Date().toISOString()).maybeSingle(),
  ]);
  const ahora = new Date().getTime();
  const mias = (denuncias ?? []) as MiDenuncia[];
  return (
    <section className="vista centro-ayuda">
      <Link className="text-sm text-suave" href="/ayuda">‹ Ayuda</Link>
      <h1 className="mt-4">Mis pedidos</h1>
      {suspension && <p className="solo-vos mt-4">Tu cuenta no puede publicar, comentar ni escribir{Date.parse(suspension.hasta) - ahora < 3650 * 86400000 && ` hasta el ${fechaCorta(suspension.hasta)}`}. {suspension.motivo.replace(/\.$/, "")}. Tus cursos y tus compras siguen disponibles.</p>}
      {pedidos?.length ? (
        <ul className="pedidos">{pedidos.map((p) => (
          <li key={p.id}><Link href={"/ayuda/pedidos/" + p.id} data-nuevo={!p.leido || undefined}>
            <span><strong>{nombreTema(p.tema)}</strong><small>{p.ayuda_mensajes[0]?.texto}</small></span>
            <em>{!p.leido ? "Nuevo" : p.estado === "abierto" ? "Esperando respuesta" : p.estado === "cerrado" ? "Cerrado" : haceCuanto(p.actualizado, ahora)}</em>
          </Link></li>
        ))}</ul>
      ) : <><p>Todavía no nos escribiste. Cuando lo hagas, la respuesta queda acá.</p><Link className="primary-link inline-flex items-center" href="/ayuda/pedir">Escribinos</Link></>}
      {mias.length > 0 && <>
        <h2>Tus denuncias</h2>
        <ul className="pedidos">{mias.map((d) => (
          <li key={d.id}><div><span><strong>{nombreMotivo(d.motivo)}</strong><small>Denunciaste {d.nombre}, {haceCuanto(d.creado, ahora)}</small></span>
            <em>{!d.resuelto ? "En revisión" : d.resolucion === "retirado" ? "Lo retiramos" : d.resolucion === "suspendido" ? "Tomamos medidas" : "No encontramos una falta"}</em></div></li>
        ))}</ul>
      </>}
    </section>
  );
}

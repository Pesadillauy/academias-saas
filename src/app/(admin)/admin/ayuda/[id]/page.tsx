import Link from "next/link";
import { notFound } from "next/navigation";
import { Hilo, type MensajeAyuda } from "@/componentes/cuidado/Hilo";
import { Encabezado } from "@/componentes/ui/basicos";
import { nombreTema, ultimoDiaArrepentimiento } from "@/dominio/cuidado";
import { formatearMonto } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fecha";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Pedido de ayuda" };
type Pedido = {
  id: string; tema: string; estado: string; perfil: string | null; correo: string | null; enlace: string | null; creado: string; perfiles: { nombre: string } | null;
  ordenes: { id: string; estado: string; proveedor: string; moneda: string; monto_centavos: number; creado_en: string; curso_id: string | null; cursos: { titulo: string } | null; academias: { nombre: string } | null } | null;
};

export default async function PedidoAdmin({ params, searchParams }: PageProps<"/admin/ayuda/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const db = await crearClienteServidor();
  const [{ data: p }, { data: mensajes }] = await Promise.all([
    db.from("ayuda_pedidos").select("id, tema, estado, perfil, correo, enlace, creado, perfiles(nombre), ordenes(id, estado, proveedor, moneda, monto_centavos, creado_en, curso_id, cursos(titulo), academias(nombre))").eq("id", id).maybeSingle<Pedido>(),
    db.from("ayuda_mensajes").select("id, de_equipo, texto, creado").eq("pedido", id).order("creado").returns<MensajeAyuda[]>(),
  ]);
  if (!p) notFound();
  const o = p.ordenes, persona = p.perfiles?.nombre || p.correo || "Miembro";
  return (
    <div className="ayuda max-w-2xl">
      <Link className="text-sm text-suave" href="/admin/ayuda">‹ Ayuda y reclamos</Link>
      <div className="mt-3"><Encabezado titulo={nombreTema(p.tema)} subtitulo={persona} /></div>
      {typeof sp.error === "string" && <p role="alert" className="pedido-error">{sp.error}</p>}
      <p className="flex flex-wrap gap-x-5 text-sm">
        {p.perfil && <Link className="underline underline-offset-4" href={"/perfil/" + p.perfil}>Ver su perfil</Link>}
        {/* Lo escribió quien pide ayuda: solo se enlaza si es una dirección web. */}
        {p.enlace && (/^https?:\/\//i.test(p.enlace) ? <a className="underline underline-offset-4 [overflow-wrap:anywhere]" href={p.enlace} target="_blank" rel="noopener noreferrer nofollow">{p.enlace}</a> : <span>{p.enlace}</span>)}
      </p>
      {o && <Compra o={o} perfil={p.perfil} pedido={p.creado} />}
      <Hilo pedido={p.id} mensajes={mensajes ?? []} equipo persona={persona} cerrado={p.estado === "cerrado"} puedeEscribir={!!p.perfil} />
      {!p.perfil && <p className="text-sm text-suave">Escribió sin cuenta. Respondele a <a className="underline underline-offset-4" href={"mailto:" + p.correo}>{p.correo}</a> y después cerrá el pedido.</p>}
    </div>
  );
}

async function Compra({ o, perfil, pedido }: { o: NonNullable<Pedido["ordenes"]>; perfil: string | null; pedido: string }) {
  const db = await crearClienteServidor();
  const contar = { count: "exact", head: true } as const;
  const [{ count: hechos }, { count: total }] = o.curso_id && perfil ? await Promise.all([
    db.from("modulos_completados").select("modulo_id", contar).eq("curso_id", o.curso_id).eq("perfil_id", perfil),
    db.from("modulos").select("id", contar).eq("curso_id", o.curso_id),
  ]) : [{ count: null }, { count: null }];
  const limite = ultimoDiaArrepentimiento(o.creado_en);
  return (
    <section className="denuncia mt-4">
      <h3>{o.cursos?.titulo ?? "Compra"} · {formatearMonto({ centavos: o.monto_centavos, moneda: o.moneda })}</h3>
      <p>{o.academias?.nombre && `${o.academias.nombre}. `}Compró el {fechaCorta(o.creado_en)}.{total ? ` Completó ${hechos ?? 0} de ${total} módulos.` : ""}</p>
      <p>{Date.parse(pedido) <= limite.getTime() ? "Lo pidió dentro del plazo legal para arrepentirse" : "Lo pidió después del plazo legal para arrepentirse"}, que terminó de contarse el {fechaCorta(limite.toISOString())} sin descontar feriados.</p>
      <p>{o.estado === "reembolsada" ? "Ya está devuelto."
        : o.proveedor === "demo" ? "Fue una compra simulada: no se cobró nada."
        : `Para devolver la plata, hacelo desde tu cuenta de ${o.proveedor === "mercadopago" ? "Mercado Pago" : "Stripe"}. PulsoLook se entera solo: cierra el acceso al curso y lo descuenta de la academia.`}</p>
    </section>
  );
}

import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { Hilo, type MensajeAyuda } from "@/componentes/cuidado/Hilo";
import { Encabezado } from "@/componentes/ui/basicos";
import { nombreTema, ultimoDiaArrepentimiento } from "@/dominio/cuidado";
import { formatearMonto } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fecha";
import { normalizarFicha } from "@/dominio/ficha";
import { faltaGarantia, finGarantia, modulosEnGarantia, type FaltaGarantia } from "@/dominio/garantia";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Pedido de ayuda" };
type Pedido = {
  id: string; tema: string; estado: string; perfil: string | null; correo: string | null; enlace: string | null; creado: string; perfiles: { nombre: string } | null;
  ordenes: { id: string; tipo: string; estado: string; proveedor: string; moneda: string; monto_centavos: number; creado_en: string; curso_id: string | null; cursos: { titulo: string; ficha: unknown } | null; academias: { nombre: string } | null; transacciones: { tipo: string; ocurrida_en: string }[] } | null;
};

const SIN_GARANTIA: Record<FaltaGarantia, string> = {
  presencial: "No entra en la garantía: el curso tiene clases presenciales.",
  vencida: "No entra en la garantía: lo pidió después de los 7 días.",
  avanzo: "No entra en la garantía: completó más módulos de los permitidos.",
  repetida: "No entra en la garantía: ya le devolvimos este curso una vez.",
};

export default async function PedidoAdmin({ params, searchParams }: PageProps<"/admin/ayuda/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const db = await crearClienteServidor();
  const [{ data: p }, { data: mensajes }] = await Promise.all([
    db.from("ayuda_pedidos").select("id, tema, estado, perfil, correo, enlace, creado, perfiles(nombre), ordenes(id, tipo, estado, proveedor, moneda, monto_centavos, creado_en, curso_id, cursos(titulo, ficha), academias(nombre), transacciones(tipo, ocurrida_en))").eq("id", id).maybeSingle<Pedido>(),
    db.from("ayuda_mensajes").select("id, de_equipo, texto, creado").eq("pedido", id).order("creado").returns<MensajeAyuda[]>(),
  ]);
  if (!p) notFound();
  const o = p.ordenes, persona = p.perfiles?.nombre || p.correo || "Miembro";
  return (
    <div className="centro-ayuda max-w-2xl">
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
  // Con un pago en efectivo la compra se confirma días después: los plazos corren desde que entró el dinero.
  const compra = o.transacciones.filter((t) => t.tipo === "cobro").map((t) => t.ocurrida_en).sort()[0] ?? o.creado_en;
  const deCurso = o.tipo === "curso" && o.curso_id && perfil;
  const [{ count: hechos }, { count: total }, { count: antes }] = deCurso ? await Promise.all([
    // Lo que avanzó después de pedirla no cuenta.
    db.from("modulos_completados").select("modulo_id", contar).eq("curso_id", o.curso_id).eq("perfil_id", perfil).lte("completado_en", pedido),
    db.from("modulos").select("id", contar).eq("curso_id", o.curso_id).eq("publicado", true),
    db.from("ordenes").select("id", contar).eq("curso_id", o.curso_id).eq("comprador_id", perfil).eq("estado", "reembolsada").neq("id", o.id),
  ]) : [{ count: null }, { count: null }, { count: null }];
  const falta = faltaGarantia({ compra, pedido, hechos: hechos ?? 0, total: total ?? 0, modalidad: normalizarFicha(o.cursos?.ficha).modalidad, devueltaAntes: !!antes });
  const limite = ultimoDiaArrepentimiento(compra);
  return (
    <section className="denuncia mt-4">
      <h3>{o.cursos?.titulo ?? "Compra"} · {formatearMonto({ centavos: o.monto_centavos, moneda: o.moneda })}</h3>
      <p>{o.academias?.nombre && `${o.academias.nombre}. `}Compró el {fechaCorta(compra)}.{total ? ` Cuando la pidió llevaba ${hechos ?? 0} de ${total} módulos.` : ""}</p>
      {deCurso && <p className={falta ? undefined : "font-semibold text-texto!"}>{falta ? SIN_GARANTIA[falta] : `Entra en la garantía de 7 días: corresponde devolver el total. Vale hasta el ${fechaCorta(finGarantia(compra).toISOString())} y hasta ${modulosEnGarantia(total ?? 0)} de ${total ?? 0} módulos.`}</p>}
      <p>{Date.parse(pedido) <= limite.getTime()
        ? `Lo pidió dentro de los 10 días para arrepentirse, que van hasta el ${fechaCorta(limite.toISOString())}: corresponde devolver sin pedirle un motivo.${falta && deCurso && hechos && total ? ` La ley permite descontar lo que ya usó: completó ${hechos} de ${total} módulos. Si devolvés solo una parte, el acceso y la billetera no se ajustan solos.` : ""}`
        : `Lo pidió después de los 10 días para arrepentirse, que iban hasta el ${fechaCorta(limite.toISOString())}. Si el curso empezaba en otra fecha, contalos desde ese día.`}</p>
      <p>{o.estado === "reembolsada" ? "Ya está devuelto."
        : o.proveedor === "demo" ? "Fue una compra simulada: no se cobró nada."
        : `Para devolver la plata, hacelo desde tu cuenta de ${o.proveedor === "mercadopago" ? "Mercado Pago" : "Stripe"}. PulsoLook se entera solo: cierra el acceso al curso y lo descuenta de la academia.`}</p>
    </section>
  );
}

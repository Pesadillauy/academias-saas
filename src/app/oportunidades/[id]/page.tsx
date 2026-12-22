import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { cache } from "react";
import { cambiarOportunidad, retirarme } from "@/acciones/oportunidades";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { Anotados } from "@/componentes/oportunidades/Anotados";
import { Anotarse } from "@/componentes/oportunidades/Anotarse";
import { Edad } from "@/componentes/oportunidades/Edad";
import { Avatar } from "@/componentes/ui/Avatar";
import { MensajeError } from "@/componentes/ui/basicos";
import { condiciones, cuandoEs, dondeEs, JORNADAS, LUGARES, listaPaises, sigueAbierta, TIPOS } from "@/dominio/oportunidades";
import { miCodigoCurriculum } from "@/lib/curriculum";
import { leerOportunidad } from "@/lib/oportunidades";
import { hoy } from "@/lib/oportunidades-form";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import "@/componentes/oportunidades/oportunidades.css";

const cargar = cache(async (id: string) => {
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  return { db, user, o: await leerOportunidad(db, id, !!user) };
});

export async function generateMetadata({ params }: PageProps<"/oportunidades/[id]">): Promise<Metadata> {
  const { id } = await params, { o } = await cargar(id);
  // Se cierran en pocas semanas: se pueden compartir, pero no quedan en Google.
  return o ? { ...metadatosPublicos({ titulo: o.titulo, descripcion: `${TIPOS[o.tipo].nombre} en ${dondeEs(o)}. ${o.detalle}`, ruta: "/oportunidades/" + id, imagen: o.rubros?.imagen_url }), robots: { index: false } } : {};
}

export default async function DetalleOportunidad({ params, searchParams }: PageProps<"/oportunidades/[id]">) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const { db, user, o } = await cargar(id);
  if (!o) notFound();
  const abierta = sigueAbierta(o, new Date().getTime()) && !o.oculta, mia = !!user && o.autor_id === user.id, modelo = o.tipo === "modelo", cuando = cuandoEs(o);
  const { data: autor } = user ? await db.from("perfiles").select("nombre").eq("id", o.autor_id).maybeSingle() : { data: null };
  const pais = listaPaises().find((p) => p.codigo === o.pais)?.nombre;
  const datos: [string, string | null | undefined | false][] = [
    ["Dónde", [dondeEs(o), pais].filter(Boolean).join(", ")], ["Lugar", o.lugar ? LUGARES[o.lugar] + (o.con_docente ? ", con un docente presente" : "") : o.negocio],
    [modelo ? "Cuándo" : "Horario", cuando], ["Jornada", o.jornada && JORNADAS[o.jornada]],
    [modelo ? "Costo" : o.tipo === "empleo" ? "Sueldo" : "Precio", condiciones(o)], ["Se busca", modelo && (o.cupos === 1 ? "1 persona" : `${o.cupos} personas`)],
    ["Requisitos", o.requisitos], ["Experiencia", o.sin_experiencia && "Puede ser alguien que recién empieza"],
  ];
  return (
    <section className="vista">
      <Link className="volver" href={"/oportunidades?tipo=" + o.tipo}>‹ {TIPOS[o.tipo].plural}</Link>
      <div className="op-detalle">
        {typeof error === "string" && <MensajeError mensaje={error.slice(0, 200)} />}
        <header className="op-cabeza"><span className="op-tipo">{TIPOS[o.tipo].nombre} · {o.rubros?.nombre}</span><h1>{o.titulo}</h1>{!abierta && <p>{o.oculta ? "En revisión: por ahora no se muestra." : "Esta publicación está cerrada."}</p>}</header>
        <p className="op-texto">{o.detalle}</p>
        <dl className="op-datos">{datos.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {user ? <Autor db={db} id={o.autor_id} /> : <p className="text-sm text-suave">Ingresá para ver quién publica.</p>}
        {o.academias && <Link className="op-persona" href={"/a/" + o.academias.slug}><Avatar nombre={o.academias.nombre} foto={o.academias.logo_url} t={44} /><span><strong>{o.academias.nombre}</strong><small>Academia en PulsoLook</small></span></Link>}
        {mia ? <>
          <div className="op-botones">
            <Link className="boton-2" href={`/oportunidades/${o.id}/editar`}>Editar</Link>
            <form action={cambiarOportunidad} className="contents"><input type="hidden" name="id" value={o.id} />
              <BotonEnvio variante="secundario" className="boton-2" name="op" value={sigueAbierta(o, new Date().getTime()) ? "cerrar" : "abrir"}>{sigueAbierta(o, new Date().getTime()) ? "Cerrar" : "Volver a abrir"}</BotonEnvio></form>
            <details className="menu"><summary aria-label="Más opciones" className="boton-2">⋯</summary><div className="menu-caja"><form action={cambiarOportunidad}><input type="hidden" name="id" value={o.id} /><button className="peligro" name="op" value="borrar">Borrar publicación</button></form></div></details>
          </div>
          <Anotados db={db} id={o.id} trabajo={!modelo} />
        </> : <Participar db={db} uid={user?.id} o={o} abierta={abierta} modelo={modelo} />}
        {!mia && <aside className="op-cuidado"><strong>Para ir con confianza</strong>
          {modelo ? <ul><li>Mirá el perfil y los trabajos de quien publica.</li><li>Avisale a alguien a dónde vas, o andá con compañía.</li><li>Antes de color o productos en la piel, pedí una prueba de alergia.</li><li>Si algo no te cierra, podés irte en cualquier momento.</li></ul>
            : <ul><li>Nadie tiene que pedirte plata para darte un trabajo.</li><li>Conocé el lugar antes de arreglar o pagar un sillón.</li><li>No mandes fotos de tu documento por mensaje.</li></ul>}
        </aside>}
        {user && !mia && <p><Denunciar className="enlace-denunciar" texto="Denunciar esta publicación" tipo="oportunidad" id={o.id} persona={{ id: o.autor_id, nombre: autor?.nombre || "esta persona" }} /></p>}
      </div>
    </section>
  );
}

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
async function Autor({ db, id }: { db: Db; id: string }) {
  const [{ data: p }, { data: insignia }] = await Promise.all([db.from("perfiles").select("nombre,usuario,avatar_url,oficio").eq("id", id).maybeSingle(), db.rpc("red_insignia", { persona: id })]);
  return p && <Link className="op-persona" href={"/perfil/" + (p.usuario || id)}><Avatar nombre={p.nombre} foto={p.avatar_url} t={44} /><span><strong>{p.nombre || "Miembro"}</strong><small>{[insignia && "✓ Perfil verificado", p.oficio, "Ver perfil y trabajos"].filter(Boolean).join(" · ")}</small></span></Link>;
}

async function Participar({ db, uid, o, abierta, modelo }: { db: Db; uid?: string; o: { id: string; autor_id: string }; abierta: boolean; modelo: boolean }) {
  if (!uid) return <div className="op-caja"><h2>{modelo ? "¿Querés ser modelo?" : "¿Te interesa?"}</h2><p>Creá tu cuenta gratis para anotarte. Hay que tener 18 años o más.</p><div className="op-botones"><Link className="boton" href={`/registro?siguiente=/oportunidades/${o.id}`}>Crear cuenta</Link><Link className="boton-2" href={`/ingresar?siguiente=/oportunidades/${o.id}`}>Ya tengo cuenta</Link></div></div>;
  const [{ data: mia }, { data: mayor }] = await Promise.all([db.from("postulaciones").select("estado").match({ oportunidad_id: o.id, persona_id: uid }).maybeSingle(), db.rpc("soy_mayor")]);
  const estado = mia?.estado === "retirada" ? null : mia?.estado;
  const retirar = <form action={retirarme}><input type="hidden" name="id" value={o.id} /><BotonEnvio variante="secundario" className="boton-2" textoCargando="Un momento…">Ya no puedo</BotonEnvio></form>;
  if (estado === "aceptada") return <div className="op-caja"><h2>Te aceptaron</h2><p>Escribile para arreglar el lugar exacto y la hora.</p><div className="op-botones"><Link className="boton" href={"/mensajes?con=" + o.autor_id}>Escribirle</Link>{retirar}</div></div>;
  if (estado === "rechazada") return <div className="op-caja"><h2>No quedó esta vez</h2><p>Hay más publicaciones esperando.</p><Link className="boton-2" href="/oportunidades">Ver otras</Link></div>;
  if (estado === "pendiente") return <div className="op-caja"><h2>Ya te anotaste</h2><p>Te avisamos cuando te respondan. Si te aceptan, van a poder escribirse.</p><div className="op-botones">{retirar}</div></div>;
  if (!abierta) return null;
  if (mayor !== true) return <Edad mayor={mayor} hoy={hoy()} />;
  return <div className="op-caja"><h2>{modelo ? "Anotate como modelo" : "Postulate"}</h2><p>{modelo ? "Quien publicó va a ver tu perfil y tu mensaje. Si te acepta, van a poder escribirse." : "Quien publicó va a ver tu perfil, tus certificados, tus trabajos y tu mensaje. Si te acepta, van a poder escribirse."}</p><Anotarse id={o.id} modelo={modelo} curriculum={!modelo && !!(await miCodigoCurriculum())} /></div>;
}

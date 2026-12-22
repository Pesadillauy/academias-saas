import Link from "next/link";
import { Icono } from "@/componentes/ui/Icono";
import { formatearMonto } from "@/dominio/dinero";
import { buscarCursos } from "@/lib/catalogo";
import { conBase } from "@/lib/rutas";
import { faltaElegir } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { pendientesAdmin } from "@/servicios/pendientes";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
const HORA = 3600000;
const cuando = (f: string, timeZone = "America/Montevideo") => new Date(f).toLocaleString("es-UY", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone });

/** Resumen personal del inicio: administración, enseñanza y aprendizaje, según lo que haga cada quien. */
export async function TuDia({ uid }: { uid: string }) {
  const db = await crearClienteServidor();
  const [{ data: perfil }, { data: miembros }, preguntar] = await Promise.all([
    db.from("perfiles").select("nombre,rol").eq("id", uid).maybeSingle(),
    db.from("academia_miembros").select("academias(id,nombre,slug)").eq("perfil_id", uid),
    faltaElegir(db, uid),
  ]);
  const academias = ((miembros ?? []) as unknown as { academias: Academia | null }[]).flatMap((m) => m.academias ?? []);
  const admin = perfil?.rol === "admin";
  return (
    <section className="dia">
      <h1>Hola{perfil?.nombre ? ", " + perfil.nombre.trim().split(/\s+/)[0] : ""}</h1>
      {preguntar && <Link className="fila gustos" href="/intereses?siguiente=/"><span>Elegí qué te interesa y vas a verlo primero</span><strong>Elegir</strong><Icono n="flecha" t={16} /></Link>}
      {admin && <Administrar db={db} />}
      <Mentoria db={db} uid={uid} />
      <Turnos db={db} uid={uid} />
      {academias.length > 0 && <Ensenar db={db} academia={academias[0]} />}
      <Aprender db={db} uid={uid} sugerir={!admin && !academias.length} />
    </section>
  );
}

/** El próximo turno que reservó y el próximo que tiene que atender. */
async function Turnos({ db, uid }: { db: Db; uid: string }) {
  const { data } = await db.from("turnos").select("inicia,estado,cliente,servicio,turnos_agendas(zona)").gt("termina", new Date().toISOString()).neq("estado", "cancelado").order("inicia").limit(200)
    .returns<{ inicia: string; estado: string; cliente: string | null; servicio: string; turnos_agendas: { zona: string } | null }[]>();
  const mio = data?.find((t) => t.cliente === uid), atiendo = (data ?? []).filter((t) => t.cliente !== uid), piden = atiendo.filter((t) => t.estado === "pendiente").length;
  if (!mio && !atiendo.length) return null;
  const hora = (t: NonNullable<typeof mio>) => cuando(t.inicia, t.turnos_agendas?.zona);
  return (
    <div className="bloque">
      <h2><Link href={atiendo.length ? "/agenda" : "/turnos"}>Turnos</Link></h2>
      {mio && <Fila href="/turnos" titulo={`Tu turno: ${mio.servicio}`} valor={hora(mio)} />}
      {atiendo[0] && <Fila href="/agenda" titulo="Próximo turno para atender" valor={hora(atiendo[0])} />}
      {piden > 0 && <Fila href="/agenda" titulo="Turnos por confirmar" valor={String(piden)} />}
    </div>
  );
}

interface Academia { id: string; nombre: string; slug: string }

function Fila({ href, titulo, valor, vivo }: { href: string; titulo: string; valor: string; vivo?: boolean }) {
  return <Link className="fila" href={href}><span>{titulo}</span><strong data-vivo={vivo || undefined}>{valor}</strong><Icono n="flecha" t={16} /></Link>;
}

async function Administrar({ db }: { db: Db }) {
  const pendientes = (await pendientesAdmin(db)).filter((p) => p.cantidad);
  return (
    <div className="bloque">
      <h2><Link href="/admin">Administración</Link></h2>
      {pendientes.length ? pendientes.map((p) => <Fila key={p.titulo} href={p.href} titulo={p.titulo} valor={String(p.cantidad)} />) : <p>No hay nada esperando tu revisión.</p>}
    </div>
  );
}

/** La próxima mentoría, como docente o como alumno. Sin la migración 0035 no dibuja nada. */
async function Mentoria({ db, uid }: { db: Db; uid: string }) {
  const ahora = new Date().getTime();
  const { data } = await db.from("mentoria_reservas").select("id,estado,inicia_en,termina_en,alumno_id,docente:perfiles!docente_id(nombre),alumno:perfiles!alumno_id(nombre)")
    .or(`and(estado.eq.confirmada,termina_en.gte.${new Date(ahora).toISOString()}),and(estado.eq.sin_horario,alumno_id.eq.${uid})`)
    .or(`alumno_id.eq.${uid},docente_id.eq.${uid}`).order("inicia_en").limit(2);
  const filas = (data ?? []) as unknown as { id: string; estado: string; inicia_en: string; alumno_id: string; docente: { nombre: string | null } | null; alumno: { nombre: string | null } | null }[];
  if (!filas.length) return null;
  return (
    <div className="bloque">
      <h2>Mentorías</h2>
      {filas.map((r) => {
        const vivo = r.estado === "confirmada" && Date.parse(r.inicia_en) - 10 * 60000 <= ahora;
        return <Fila key={r.id} href={`/mentorias/${r.id}`} titulo={"Con " + ((r.alumno_id === uid ? r.docente : r.alumno)?.nombre || "tu " + (r.alumno_id === uid ? "docente" : "alumno"))} vivo={vivo} valor={r.estado === "sin_horario" ? "Elegir horario" : vivo ? "Entrar" : cuando(r.inicia_en)} />;
      })}
    </div>
  );
}

async function Ensenar({ db, academia }: { db: Db; academia: Academia }) {
  const [{ count: entregas }, { data: vivo }, { data: saldos }] = await Promise.all([
    db.from("entregas").select("id, requisitos_modulo!inner(modulos!inner(cursos!inner(academia_id)))", { count: "exact", head: true })
      .eq("estado", "pendiente").eq("requisitos_modulo.modulos.cursos.academia_id", academia.id),
    db.from("sesiones_vivo").select("inicia_en,estado").eq("academia_id", academia.id).in("estado", ["programada", "en_curso"])
      .gte("inicia_en", new Date(new Date().getTime() - 3 * HORA).toISOString()).order("inicia_en").limit(1).maybeSingle(),
    db.from("saldos_academia").select("moneda,disponible_centavos").eq("academia_id", academia.id).gt("disponible_centavos", 0),
  ]);
  return (
    <div className="bloque">
      <h2><Link href={`/panel?academia=${academia.id}`}>{academia.nombre}</Link></h2>
      <Fila href={`/panel/entregas?academia=${academia.id}`} titulo="Entregas por revisar" valor={String(entregas ?? 0)} />
      <Fila href={`/panel/vivos?academia=${academia.id}`} titulo="Próxima clase en vivo" vivo={vivo?.estado === "en_curso"} valor={!vivo ? "Programar" : vivo.estado === "en_curso" ? "En vivo" : cuando(vivo.inicia_en)} />
      {(saldos ?? []).map((s) => <Fila key={s.moneda} href="/panel/ingresos" titulo="Disponible para retirar" valor={formatearMonto({ centavos: Number(s.disponible_centavos), moneda: s.moneda })} />)}
      <Link className="boton-2" href={`/panel/cursos/nuevo?academia=${academia.id}`}>Crear un curso</Link>
    </div>
  );
}

async function Aprender({ db, uid, sugerir }: { db: Db; uid: string; sugerir: boolean }) {
  const { data } = await db.from("inscripciones").select("curso_id,cursos(titulo,portada_url,rubros(imagen_url),modulos(count))")
    .eq("perfil_id", uid).eq("estado", "activa").is("completado_en", null).order("creado_en", { ascending: false });
  type Fila = { curso_id: string; cursos: { titulo: string; portada_url: string | null; rubros: { imagen_url: string | null } | null; modulos: { count: number }[] } | null };
  const cursos = ((data ?? []) as unknown as Fila[]).filter((c) => c.cursos);
  const actual = cursos[0];
  if (!actual) {
    const [gratis] = sugerir ? await buscarCursos({ precio: "gratis", limite: 1 }) : [];
    return gratis ? <Clase href={`/a/${gratis.academias?.slug}/${gratis.slug}`} foto={gratis.portada_url || gratis.rubros?.imagen_url} titulo={gratis.titulo} detalle="Tu primera clase es gratis" accion="Empezar" /> : null;
  }
  const [{ count: hechos }, { data: entregas }, { data: vivo }] = await Promise.all([
    db.from("modulos_completados").select("curso_id", { count: "exact", head: true }).eq("perfil_id", uid).eq("curso_id", actual.curso_id),
    db.from("entregas").select("requisito_id,estado,requisitos_modulo(modulo_id,modulos(curso_id,titulo))").eq("perfil_id", uid).order("intento", { ascending: false }),
    db.from("sesiones_vivo").select("id,curso_id,titulo,inicia_en,estado").in("curso_id", cursos.map((c) => c.curso_id)).in("estado", ["programada", "en_curso"])
      .gte("inicia_en", new Date(new Date().getTime() - 3 * HORA).toISOString()).order("inicia_en").limit(1).maybeSingle(),
  ]);
  // Solo cuenta el último intento de cada entrega.
  const vistas = new Set<string>();
  const rehacer = (entregas ?? []).find((e) => {
    if (vistas.has(e.requisito_id)) return false;
    vistas.add(e.requisito_id);
    return e.estado === "rehacer";
  })?.requisitos_modulo as unknown as { modulo_id: string; modulos: { curso_id: string; titulo: string } } | undefined;
  const total = actual.cursos!.modulos[0]?.count ?? 0;
  return (
    <>
      <Clase href={`/aula/${actual.curso_id}`} foto={actual.cursos!.portada_url || actual.cursos!.rubros?.imagen_url} titulo={actual.cursos!.titulo}
        detalle={`${hechos ?? 0} de ${total} módulos`} avance={total ? (hechos ?? 0) / total : 0} accion="Seguir" />
      {(vivo || rehacer) && <div className="bloque">
        {vivo && <Fila href={`/aula/${vivo.curso_id}/vivo/${vivo.id}`} titulo={vivo.titulo} valor={vivo.estado === "en_curso" ? "En vivo" : cuando(vivo.inicia_en)} vivo={vivo.estado === "en_curso"} />}
        {rehacer && <Fila href={`/aula/${rehacer.modulos.curso_id}/${rehacer.modulo_id}`} titulo={`Devolución en ${rehacer.modulos.titulo}`} valor="Rehacer" />}
      </div>}
    </>
  );
}

function Clase({ href, foto, titulo, detalle, avance, accion }: { href: string; foto?: string | null; titulo: string; detalle: string; avance?: number; accion: string }) {
  return (
    <Link className="clase" href={href} style={foto ? { backgroundImage: `linear-gradient(transparent 25%,#0b0c0ee8 82%),url(${JSON.stringify(conBase(foto))})` } : undefined}>
      <span><strong>{titulo}</strong><small>{detalle}</small>{avance !== undefined && <i><b style={{ width: `${avance * 100}%` }} /></i>}</span>
      <em>{accion}</em>
    </Link>
  );
}

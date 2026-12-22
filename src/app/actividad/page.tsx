import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { ActivarAvisos } from "@/componentes/avisos/ActivarAvisos";
import { BotonSeguir } from "@/componentes/trabajo/BotonSeguir";
import { Leida } from "@/componentes/trabajo/Leida";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { agruparAvisos, quienes, rutaTurno, tramo, type Aviso, type GrupoAvisos } from "@/dominio/actividad";
import { PUNTOS_ACADEMIA, PUNTOS_PERSONA } from "@/dominio/invitaciones";
import { haceCuanto } from "@/dominio/fecha";
import { diaDe, horaDe, nombreDia } from "@/dominio/turnos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Actividad" };

type Fila = { id: string; tipo: Aviso["tipo"]; actor: string; trabajo: string | null; oportunidad: string | null; oportunidades: { titulo: string } | null; creado: string; leido: boolean; perfiles: { nombre: string; avatar_url: string | null } | null; trabajos: { autor: string } | null; respuestas: { texto: string } | null; reaccion: string | null; turnos: { servicio: string; inicia: string; turnos_agendas: { zona: string } | null } | null };

const detalleTurno = (t: NonNullable<Fila["turnos"]>) => { const zona = t.turnos_agendas?.zona ?? "America/Montevideo"; return `${t.servicio}, ${nombreDia(diaDe(t.inicia, zona), true)} a las ${horaDe(t.inicia, zona)}`; };

function frase(g: GrupoAvisos): React.ReactNode {
  const texto = g.texto && `: ${g.texto}`;
  switch (g.tipo) {
    case "gusta": return g.otras ? " le dieron me gusta a tu trabajo." : " le dio me gusta a tu trabajo.";
    case "comentario": return <> comentó tu trabajo{texto}</>;
    case "respuesta": return <> respondió tu comentario{texto}</>;
    case "mencion": return <> te mencionó{texto || " en su trabajo."}</>;
    case "seguidor": return " empezó a seguirte.";
    case "postulacion": return <> se anotó en tu publicación{texto}</>;
    case "postulacion_aceptada": return <> te aceptó{texto}</>;
    case "desafio": return " Tu trabajo fue el más votado.";
    case "turno_nuevo": return <> reservó un turno{texto}</>;
    case "turno_pedido": return <> pidió un turno{texto}</>;
    case "turno_liberado": return <> canceló su turno{texto}</>;
    case "turno_confirmado": return <> confirmó tu turno{texto}</>;
    case "turno_cancelado": return <> canceló tu turno{texto}</>;
    case "turno_recordatorio": return <> te espera{texto}</>;
    case "reaccion": return <> reaccionó {g.texto} a tu historia.</>;
    case "invitado": return ` llegó por tu invitación y ya está participando. Sumaste ${PUNTOS_PERSONA} puntos.`;
    case "invitado_academia": return ` publicó el primer curso de su academia. Sumaste ${PUNTOS_ACADEMIA} puntos por tu invitación.`;
  }
}

export default async function Actividad() {
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/actividad");
  const { data, error } = await db.from("red_actividad")
    .select("id,tipo,actor,trabajo,oportunidad,oportunidades(titulo),creado,leido,perfiles!red_actividad_actor_fkey(nombre,avatar_url),trabajos(autor),respuestas(texto),reaccion,turnos(servicio,inicia,turnos_agendas(zona))")
    .order("creado", { ascending: false }).limit(100).returns<Fila[]>();
  const filas = data ?? [];
  const grupos = agruparAvisos(filas.map((f) => ({ ...f, nombre: f.perfiles?.nombre || "Miembro", foto: f.perfiles?.avatar_url ?? null, texto: f.turnos ? detalleTurno(f.turnos) : (f.respuestas?.texto ?? f.reaccion ?? f.oportunidades?.titulo ?? null) })));
  const autores = new Map(filas.flatMap((f) => (f.trabajo && f.trabajos ? [[f.trabajo, f.trabajos.autor] as const] : [])));
  const trabajos = [...autores];
  const [{ data: urls }, { data: sigo }, { count: ayuda }] = await Promise.all([
    trabajos.length ? db.storage.from("trabajos").createSignedUrls(trabajos.map(([id, autor]) => `${autor}/${id}.webp`), 3600) : Promise.resolve({ data: [] }),
    db.from("red_seguidores").select("destino").eq("actor", user.id),
    db.from("ayuda_pedidos").select("id", { count: "exact", head: true }).eq("perfil", user.id).eq("leido", false),
  ]);
  const fotos = new Map(trabajos.map(([id], i) => [id, urls?.[i]?.signedUrl]));
  const seguidos = new Set((sigo ?? []).map((s) => s.destino));
  const ahora = new Date().getTime();
  return (
    <section className="vista actividad">
      <Leida hay={filas.some((f) => !f.leido)} />
      <h1>Actividad</h1>
      {!!ayuda && <Link className="panel-link" href="/ayuda/pedidos">{ayuda === 1 ? "Tenés un mensaje de PulsoLook" : `Tenés ${ayuda} mensajes de PulsoLook`}</Link>}
      <ActivarAvisos invitacion />
      {error ? <p role="alert">No pudimos cargar tu actividad. Volvé a intentarlo en unos minutos.</p>
        : !grupos.length && <div className="feed-aviso"><h2>Todavía no hay actividad</h2><p>Cuando alguien te siga, comente o le guste un trabajo tuyo, lo vas a ver acá.</p><Link className="primary-link" href="/?publicar=trabajo">Publicar un trabajo</Link></div>}
      {(["Hoy", "Esta semana", "Antes"] as const).map((nombre) => {
        const deEse = grupos.filter((g) => tramo(g.creado, ahora) === nombre);
        return deEse.length > 0 && (
          <section key={nombre}>
            <h2>{nombre}</h2>
            <ul>{deEse.map((g) => {
              const foto = g.trabajo ? fotos.get(g.trabajo) : undefined;
              return (
                <li key={g.id} data-nueva={!g.leido || undefined}>
                  {g.tipo === "desafio" ? <span className="premio"><Icono n="trofeo" t={22} /></span>
                    : <Link className="quien" href={"/perfil/" + g.actor} aria-label={"Perfil de " + g.nombre}><Avatar nombre={g.nombre} foto={g.foto} t={44} /></Link>}
                  <Link className="que" href={g.tipo.startsWith("turno") ? rutaTurno(g.tipo) : g.trabajo ? "/trabajo/" + g.trabajo : g.oportunidad ? "/oportunidades/" + g.oportunidad : g.tipo.startsWith("invitado") ? "/invitar" : "/perfil/" + g.actor}><p><strong>{g.tipo === "desafio" ? "¡Ganaste el desafío!" : quienes(g)}</strong>{frase(g)} <time dateTime={g.creado}>{haceCuanto(g.creado, ahora)}</time></p></Link>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {foto ? <Link href={"/trabajo/" + g.trabajo} tabIndex={-1} aria-hidden><img src={foto} alt="" loading="lazy" /></Link>
                    : g.tipo === "seguidor" && <BotonSeguir destino={g.actor} sigo={seguidos.has(g.actor)} />}
                </li>
              );
            })}</ul>
          </section>
        );
      })}
    </section>
  );
}

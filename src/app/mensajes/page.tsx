import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { relacion } from "@/acciones/red";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { mensaje } from "@/acciones/social";
import { ActivarAvisos } from "@/componentes/avisos/ActivarAvisos";
import { Chat } from "@/componentes/mensajes/Chat";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { haceCuanto } from "@/dominio/fecha";
import { leerMensajes } from "@/lib/mensajes";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Mensajes" };

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
interface Renglon { persona: string; texto: string | null; trabajo: string | null; mio: boolean | null; creado: string | null; sin_leer: number; solicitud: boolean; espera: boolean }

export default async function Mensajes({ searchParams }: PageProps<"/mensajes">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  const con = typeof sp.con === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sp.con) ? sp.con : "";
  if (!user) redirect("/ingresar?siguiente=" + encodeURIComponent("/mensajes" + (con && "?con=" + con)));
  return con && con !== user.id ? <Conversacion db={db} yo={user.id} con={con} error={!!sp.error} /> : <Bandeja db={db} />;
}

function resumen(r: Renglon) {
  if (r.solicitud) return "Quiere escribirte";
  if (!r.creado) return r.espera ? "Esperando que te acepte" : "Ya pueden escribirse";
  return (r.mio ? "Vos: " : "") + (r.texto || (r.trabajo ? "Compartió un trabajo" : "Mensaje"));
}

async function Bandeja({ db }: { db: Db }) {
  const { data, error } = await db.rpc("red_bandeja").returns<Renglon[]>();
  const filas = (Array.isArray(data) ? data : []) as Renglon[];
  const { data: personas } = filas.length ? await db.from("perfiles").select("id,nombre,avatar_url").in("id", filas.map((f) => f.persona)) : { data: [] };
  const ahora = new Date().getTime();
  return (
    <section className="vista">
      <h1>Mensajes</h1>
      <ActivarAvisos invitacion />
      {error ? <p role="alert">No pudimos abrir tus mensajes. Volvé a intentarlo en unos minutos.</p>
        : !filas.length ? <div className="feed-aviso mt-5"><h2>Todavía no tenés conversaciones</h2><p>Entrá al perfil de alguien y tocá Mensaje. Cuando te acepte, van a poder escribirse.</p><Link className="primary-link" href="/descubrir">Explorar</Link></div>
          : <ul className="bandeja mt-3">{filas.map((f) => {
            const p = personas?.find((x) => x.id === f.persona);
            return (
              <li key={f.persona} data-nuevo={f.sin_leer > 0 || f.solicitud || undefined}>
                <Link href={"/mensajes?con=" + f.persona}>
                  <Avatar nombre={p?.nombre} foto={p?.avatar_url} t={52} />
                  <span><strong>{p?.nombre || "Miembro"}</strong><small>{resumen(f)}</small></span>
                  {f.creado && <time dateTime={f.creado}>{haceCuanto(f.creado, ahora).replace("hace ", "")}</time>}
                  {(f.sin_leer > 0 || f.solicitud) && <b aria-label={f.solicitud ? "Solicitud" : f.sin_leer + " sin leer"}>{f.solicitud ? "Nueva" : f.sin_leer}</b>}
                </Link>
              </li>
            );
          })}</ul>}
    </section>
  );
}

async function Conversacion({ db, yo, con, error }: { db: Db; yo: string; con: string; error: boolean }) {
  const [{ data: visible }, { data: otra }, { data: permisos }] = await Promise.all([
    db.rpc("red_visible", { otro: con }),
    db.from("perfiles").select("nombre,avatar_url").eq("id", con).maybeSingle(),
    db.from("red_permisos").select("emisor,estado").or(`and(emisor.eq.${con},receptor.eq.${yo}),and(emisor.eq.${yo},receptor.eq.${con})`),
  ]);
  if (!visible || !otra) return <section className="vista"><h1>Mensajes</h1><p>Esa conversación no está disponible.</p><Link className="primary-link" href="/mensajes">Ver mis mensajes</Link></section>;
  const salida = permisos?.find((p) => p.emisor === yo)?.estado, entrada = permisos?.find((p) => p.emisor === con)?.estado;
  const nombre = otra.nombre || "Miembro", corto = nombre.split(" ")[0];
  const mensajes = await leerMensajes(db, yo, con);
  return (
    <section className="vista chat">
      <header>
        <Link href="/mensajes" aria-label="Volver a mis mensajes"><Icono n="atras" t={24} /></Link>
        <Link className="con" href={"/perfil/" + con}><Avatar nombre={nombre} foto={otra.avatar_url} t={38} />{nombre}</Link>
        <details className="menu"><summary aria-label="Opciones"><Icono n="opciones" /></summary>
          <div className="menu-caja">
            {(entrada === "aceptado" || entrada === "rechazado") && <form action={mensaje}><input type="hidden" name="otro" value={con} /><button name="op" value={entrada === "aceptado" ? "rechazado" : "aceptado"}>{entrada === "aceptado" ? "No recibir más mensajes" : "Volver a recibir mensajes"}</button></form>}
            <form action={relacion}><input type="hidden" name="destino" value={con} /><Denunciar texto="Denunciar mensajes" tipo="mensajes" id={con} persona={{ id: con, nombre }} /><button className="peligro" name="accion" value="bloquear">Bloquear</button></form>
          </div>
        </details>
      </header>
      {error && <p className="chat-error" role="alert">No se guardó el cambio. Probá de nuevo.</p>}
      {entrada === "pendiente" && <form action={mensaje} className="chat-permiso"><input type="hidden" name="otro" value={con} />{nombre} quiere escribirte. Si aceptás, los dos van a poder enviarse mensajes.<div><button className="boton" name="op" value="aceptado">Aceptar</button><button className="boton-2" name="op" value="rechazado">Rechazar</button></div></form>}
      {!salida && entrada !== "pendiente" && <form action={mensaje} className="chat-permiso"><input type="hidden" name="otro" value={con} />Para escribirle, primero {corto} tiene que aceptarte.<div><button className="boton" name="op" value="pedir">Pedir permiso para escribir</button></div></form>}
      {salida === "pendiente" && entrada !== "pendiente" && <p className="chat-permiso">Le avisamos a {corto} que querés escribirle. Cuando acepte, vas a poder hacerlo acá.</p>}
      {salida === "rechazado" && <p className="chat-permiso">{corto} no recibe mensajes tuyos.</p>}
      <Chat key={con} con={con} iniciales={mensajes} puedeEscribir={salida === "aceptado"} />
    </section>
  );
}

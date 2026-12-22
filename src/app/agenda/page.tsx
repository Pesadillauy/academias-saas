import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { anotarTurno } from "@/acciones/turnos";
import { ActivarAvisos } from "@/componentes/avisos/ActivarAvisos";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { TarjetaTurno } from "@/componentes/turnos/TarjetaTurno";
import { duracion, nombreDia, porDia } from "@/dominio/turnos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { duenio, misAgendas, SELECT_TURNO, type Turno } from "@/lib/turnos";

export const metadata: Metadata = { title: "Agenda" };

export default async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const sp = await searchParams, db = await crearClienteServidor(), user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/agenda");
  const agendas = await misAgendas(db, user.id);
  if (!agendas.length) redirect("/agenda/ajustes");
  const ahora = new Date(), anteriores = sp.ver === "anteriores", ids = agendas.map((a) => a.id), varias = agendas.length > 1;
  const base = db.from("turnos").select(SELECT_TURNO).in("agenda_id", ids);
  const [{ data, error }, { data: servicios }] = await Promise.all([
    (anteriores ? base.lte("termina", ahora.toISOString()).order("inicia", { ascending: false }).limit(100)
      : base.gt("termina", ahora.toISOString()).neq("estado", "cancelado").order("inicia").limit(300)).returns<Turno[]>(),
    db.from("turnos_servicios").select("id,nombre,duracion_min,agenda_id").in("agenda_id", ids).eq("activo", true).order("orden"),
  ]);
  const nombres = new Map(agendas.map((a) => [a.id, duenio(a).nombre])), dias = porDia(data ?? [], (t) => t.inicia, (t) => t.turnos_agendas.zona);
  if (anteriores) dias.reverse();
  const recibe = agendas.filter((a) => a.activa), porConfirmar = (data ?? []).filter((t) => t.estado === "pendiente").length;
  return (
    <section className="vista">
      <Link href="/perfil">‹ Mi perfil</Link>
      <h1 className="mt-5">Agenda</h1>
      <nav className="redTabs" aria-label="Agenda">
        <Link href="/agenda" aria-current={anteriores ? undefined : "page"}>Próximos</Link>
        <Link href="/agenda?ver=anteriores" aria-current={anteriores ? "page" : undefined}>Anteriores</Link>
        <Link href="/agenda/ajustes">Servicios y horarios</Link>
        {recibe.length === 1 && <Link href={"/reservar/" + recibe[0].id}>Ver como cliente</Link>}
      </nav>
      <Avisos sp={sp} />
      {!anteriores && <ActivarAvisos invitacion />}
      {!recibe.length && <p>Ahora no recibís turnos. Podés activarlos en <Link className="underline" href="/agenda/ajustes">Servicios y horarios</Link>.</p>}
      {!anteriores && !!servicios?.length && (
        <details className="turnos-anotar">
          <summary>Anotar un turno a mano</summary>
          <form action={anotarTurno} className="redForm">
            <p>Para quien reserva por teléfono o en el local. Esa hora deja de ofrecerse en tu página.</p>
            <label>Nombre<input name="nombre" required maxLength={80} /></label>
            <label>Servicio<select name="servicio" required>{servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre} ({duracion(s.duracion_min)}){varias ? ` · ${nombres.get(s.agenda_id)}` : ""}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3"><label>Día<input type="date" name="fecha" required /></label><label>Hora<input type="time" name="hora" required /></label></div>
            <label>Nota (opcional)<input name="nota" maxLength={300} /></label>
            <BotonEnvio>Anotar turno</BotonEnvio>
          </form>
        </details>
      )}
      {porConfirmar > 0 && !anteriores && <p role="status" className="turnos-listo"><b>{porConfirmar === 1 ? "1 turno espera" : `${porConfirmar} turnos esperan`} tu confirmación</b>La hora queda guardada hasta que respondas.</p>}
      {error ? <p role="alert">No pudimos cargar la agenda. Volvé a intentarlo en unos minutos.</p>
        : dias.length ? dias.map(([dia, lista]) => (
          <section key={dia} className="turnos-dia"><h2>{nombreDia(dia)}</h2>
            <ul>{lista.map((t) => <TarjetaTurno key={t.id} t={t} atiende ahora={ahora.getTime()} agenda={varias ? nombres.get(t.turnos_agendas.id) : undefined} />)}</ul></section>
        )) : <div className="feed-aviso mt-5"><h2>{anteriores ? "Todavía no hay turnos anteriores" : "No hay turnos próximos"}</h2>{!anteriores && <p>Cuando alguien reserve, lo vas a ver acá.</p>}</div>}
    </section>
  );
}

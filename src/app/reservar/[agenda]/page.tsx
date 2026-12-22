import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { reservarTurno } from "@/acciones/turnos";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { ProveedorTema } from "@/componentes/tema/ProveedorTema";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { formatearMonto } from "@/dominio/dinero";
import { duracion, horaDe, nombreDia, porDia, ZONAS, type Servicio } from "@/dominio/turnos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { duenio, SELECT_DUENIO, type Duenio } from "@/lib/turnos";
import "@/componentes/turnos/turnos.css";

type Fila = Duenio & { id: string; perfil_id: string | null; academia_id: string | null; activa: boolean; confirma_sola: boolean; zona: string; aclaracion: string | null; turnos_servicios: (Servicio & { id: string; activo: boolean; orden: number })[] };
const cargar = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  const db = await crearClienteServidor();
  return (await db.from("turnos_agendas").select(`id,perfil_id,academia_id,activa,confirma_sola,zona,aclaracion,turnos_servicios(id,nombre,duracion_min,precio_centavos,moneda,activo,orden),${SELECT_DUENIO}`).eq("id", id).maybeSingle<Fila>()).data;
});

export async function generateMetadata({ params }: PageProps<"/reservar/[agenda]">): Promise<Metadata> {
  const a = await cargar((await params).agenda);
  return { title: a ? `Reservar turno con ${duenio(a).nombre}` : "Reservar turno", robots: { index: false } };
}

export default async function Reservar({ params, searchParams }: PageProps<"/reservar/[agenda]">) {
  const [{ agenda: id }, sp, user] = await Promise.all([params, searchParams, usuarioActual()]);
  const a = await cargar(id), ruta = "/reservar/" + id;
  if (!a && !user) redirect("/ingresar?siguiente=" + encodeURIComponent(ruta));
  if (!a) notFound();
  const db = await crearClienteServidor(), d = duenio(a);
  const servicios = a.turnos_servicios.filter((s) => s.activo).sort((x, y) => x.orden - y.orden);
  const servicio = servicios.find((s) => s.id === sp.servicio) ?? (servicios.length === 1 ? servicios[0] : undefined);
  const [{ data: libres, error }, { data: estilo }, { data: atiendo }] = await Promise.all([
    servicio && a.activa ? db.rpc("turnos_libres", { p_servicio: servicio.id }) : Promise.resolve({ data: [], error: null }),
    a.academia_id ? db.from("academias").select("estilo:tema").eq("id", a.academia_id).maybeSingle() : db.from("perfiles").select("estilo").eq("id", a.perfil_id!).maybeSingle(),
    user ? db.rpc("turnos_atiende", { p_agenda: a.id }) : Promise.resolve({ data: false }),
  ]);
  const dias = porDia((libres ?? []) as string[], (x) => x, () => a.zona);
  const [dia, horas] = dias.find(([x]) => x === sp.dia) ?? dias[0] ?? [];
  const con = (s: string, x?: string) => `${ruta}?servicio=${s}${x ? "&dia=" + x : ""}`;
  const lugar = [d.local?.direccion, d.local?.ciudad].filter(Boolean).join(", ");
  const precio = (s: Servicio) => (s.precio_centavos ? formatearMonto({ centavos: Number(s.precio_centavos), moneda: s.moneda }) : "A consultar");
  return (
    <ProveedorTema tema={estilo?.estilo}>
      <section className="vista reservar">
        <Link href={d.href} className="reservar-quien"><Avatar nombre={d.nombre} foto={d.foto} t={52} /><span><small>Reservar turno con</small><b>{d.nombre}</b></span></Link>
        {lugar && <p className="turno-lugar"><Icono n="lugar" t={16} />{lugar}</p>}
        {a.aclaracion && <p className="whitespace-pre-line">{a.aclaracion}</p>}
        <Avisos sp={sp} />
        {!a.activa || !servicios.length ? <div className="feed-aviso"><h2>Ahora no recibe turnos</h2><p>Podés escribirle desde su página.</p><Link className="boton-2" href={d.href}>Ver su página</Link></div> : (
          <>
            <h2>Servicio</h2>
            <ul className="reservar-servicios">
              {servicios.map((s) => (
                <li key={s.id}><Link href={con(s.id)} scroll={false} aria-current={s.id === servicio?.id ? "true" : undefined}><span><b>{s.nombre}</b><small>{duracion(s.duracion_min)}</small></span><strong>{precio(s)}</strong></Link></li>
              ))}
            </ul>
            {servicio && (error ? <p role="alert">No pudimos cargar los horarios. Volvé a intentarlo en unos minutos.</p>
              : !dia ? <div className="feed-aviso"><h2>No quedan horas libres</h2><p>Probá con otro servicio o volvé a mirar en unos días.</p></div> : (
              <>
                <h2>Día</h2>
                <nav className="reservar-dias" aria-label="Días con lugar">
                  {dias.map(([x]) => { const [semana, resto] = nombreDia(x, true).split(", "); return <Link key={x} href={con(servicio.id, x)} scroll={false} aria-label={nombreDia(x)} aria-current={x === dia ? "true" : undefined}><small>{semana}</small><b>{resto ?? x.slice(8)}</b></Link>; })}
                </nav>
                <form action={reservarTurno} key={servicio.id + dia}>
                  <input type="hidden" name="agenda" value={a.id} /><input type="hidden" name="servicio" value={servicio.id} /><input type="hidden" name="dia" value={dia} />
                  <fieldset>
                    <legend>{nombreDia(dia)}</legend>
                    <div className="reservar-horas">{horas!.map((h) => <label key={h}><input type="radio" name="hora" value={h} required />{horaDe(h, a.zona)}</label>)}</div>
                  </fieldset>
                  <p className="reservar-zona">Hora de {ZONAS.find(([z]) => z === a.zona)?.[1] ?? a.zona}</p>
                  {atiendo ? <p>Así la ven tus clientes. Para tomar un turno vos, usá <Link className="underline" href="/agenda">Anotar un turno a mano</Link>.</p>
                    : !user ? <Link className="reservar-boton" href={"/ingresar?siguiente=" + encodeURIComponent(con(servicio.id, dia))}>Ingresá para reservar</Link> : (
                    <>
                      <label className="reservar-nota">¿Algo que tenga que saber? (opcional)<textarea name="nota" rows={2} maxLength={300} /></label>
                      <BotonEnvio className="reservar-boton" textoCargando="Reservando…">{a.confirma_sola ? "Reservar turno" : "Pedir turno"}</BotonEnvio>
                      <p className="reservar-zona">{a.confirma_sola ? "Queda confirmado en el momento." : `${d.nombre} lo tiene que confirmar.`} No se paga por PulsoLook. Podés cancelarlo desde Mis turnos.</p>
                    </>
                  )}
                </form>
              </>
            ))}
          </>
        )}
      </section>
    </ProveedorTema>
  );
}

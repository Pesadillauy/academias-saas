import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { ActivarAvisos } from "@/componentes/avisos/ActivarAvisos";
import { Avisos } from "@/componentes/creador/Avisos";
import { TarjetaTurno } from "@/componentes/turnos/TarjetaTurno";
import { nombreDia, porDia } from "@/dominio/turnos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { duenio, SELECT_TURNO, type Turno } from "@/lib/turnos";

export const metadata: Metadata = { title: "Mis turnos" };

export default async function MisTurnos({ searchParams }: PageProps<"/turnos">) {
  const sp = await searchParams, db = await crearClienteServidor(), user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/turnos");
  const ahora = new Date(), base = () => db.from("turnos").select(SELECT_TURNO).eq("cliente", user.id);
  const [{ data: proximos, error }, { data: pasados }] = await Promise.all([
    base().gt("termina", ahora.toISOString()).order("inicia").returns<Turno[]>(),
    base().lte("termina", ahora.toISOString()).order("inicia", { ascending: false }).limit(20).returns<Turno[]>(),
  ]);
  const nuevo = proximos?.find((t) => t.id === sp.nuevo);
  const dias = (lista: Turno[]) => porDia(lista, (t) => t.inicia, (t) => t.turnos_agendas.zona);
  const seccion = ([dia, lista]: [string, Turno[]]) => (
    <section key={dia} className="turnos-dia"><h2>{nombreDia(dia)}</h2><ul>{lista.map((t) => <TarjetaTurno key={t.id} t={t} atiende={false} ahora={ahora.getTime()} nuevo={t.id === nuevo?.id} />)}</ul></section>
  );
  return (
    <section className="vista">
      <Link href="/perfil">‹ Mi perfil</Link>
      <h1 className="my-5">Mis turnos</h1>
      <Avisos sp={sp} />
      {nuevo && <p role="status" className="turnos-listo"><b>{nuevo.estado === "pendiente" ? "Pedido enviado" : "Turno reservado"}</b>{nuevo.estado === "pendiente" ? "Te avisamos cuando lo confirmen." : Date.parse(nuevo.inicia) - ahora.getTime() > 26 * 3600000 ? "Te lo recordamos el día anterior." : `Ya le avisamos a ${duenio(nuevo.turnos_agendas).nombre}.`}</p>}
      {nuevo && <ActivarAvisos invitacion />}
      {error ? <p role="alert">No pudimos cargar tus turnos. Volvé a intentarlo en unos minutos.</p>
        : proximos?.length ? dias(proximos).map(seccion)
        : <div className="feed-aviso mt-5"><h2>No tenés turnos reservados</h2><p>En la página de quien recibe turnos vas a ver el botón Reservar turno.</p><Link className="primary-link" href="/descubrir">Buscar profesionales</Link></div>}
      {!!pasados?.length && <details className="turnos-antes"><summary>Turnos anteriores</summary>{dias(pasados).reverse().map(seccion)}</details>}
    </section>
  );
}

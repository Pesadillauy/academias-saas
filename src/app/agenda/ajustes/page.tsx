import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { EditorAgenda } from "@/componentes/turnos/EditorAgenda";
import { AGENDA_NUEVA, MONEDAS, type Agenda } from "@/dominio/turnos";
import { monedaLocal } from "@/lib/precios";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Servicios y horarios" };

type Fila = Omit<Agenda, "servicios" | "horarios" | "cerrados" | "aclaracion"> & {
  id: string; aclaracion: string | null; turnos_servicios: (Agenda["servicios"][number] & { activo: boolean; orden: number })[]; turnos_horarios: Agenda["horarios"]; turnos_cerrados: Agenda["cerrados"];
};

export default async function AjustesAgenda({ searchParams }: PageProps<"/agenda/ajustes">) {
  const { de } = await searchParams, db = await crearClienteServidor(), user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/agenda/ajustes");
  const { data: academias } = await db.from("academias").select("id,nombre").eq("propietario_id", user.id).order("creado_en");
  const academia = de === "academia" ? academias?.[0] : academias?.find((a) => a.id === de);
  const { data: a, error } = await db.from("turnos_agendas")
    .select("id,activa,confirma_sola,puestos,paso_min,anticipacion_horas,dias_adelante,zona,aclaracion,turnos_servicios(id,nombre,duracion_min,precio_centavos,moneda,activo,orden),turnos_horarios(dia,desde,hasta),turnos_cerrados(desde,hasta)")
    .match(academia ? { academia_id: academia.id } : { perfil_id: user.id }).maybeSingle<Fila>();
  const hoy = new Date().toISOString().slice(0, 10), local = await monedaLocal();
  const agenda: Agenda = a ? {
    ...a, aclaracion: a.aclaracion ?? "", servicios: a.turnos_servicios.filter((s) => s.activo).sort((x, y) => x.orden - y.orden),
    horarios: a.turnos_horarios.map((h) => ({ ...h, desde: h.desde.slice(0, 5), hasta: h.hasta.slice(0, 5) })).sort((x, y) => x.desde.localeCompare(y.desde)),
    cerrados: a.turnos_cerrados.filter((c) => c.hasta >= hoy).sort((x, y) => x.desde.localeCompare(y.desde)),
  } : AGENDA_NUEVA;
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <Link href={a ? "/agenda" : "/perfil"}>‹ {a ? "Agenda" : "Mi perfil"}</Link>
      <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">Servicios y horarios</h1>
      <p className="mb-6 mt-1 text-sm text-suave">Con esto aparece el botón Reservar turno en {academia ? `la página de ${academia.nombre}` : "tu perfil"}. El pago lo arreglás directamente con cada cliente.</p>
      {!!academias?.length && (
        <nav className="redTabs mb-6" aria-label="De quién es la agenda">
          <Link href="/agenda/ajustes" aria-current={academia ? undefined : "page"}>Mi perfil</Link>
          {academias.map((x) => <Link key={x.id} href={"/agenda/ajustes?de=" + x.id} aria-current={x.id === academia?.id ? "page" : undefined}>{x.nombre}</Link>)}
        </nav>
      )}
      {error ? <p role="alert">No pudimos cargar la agenda. Volvé a intentarlo en unos minutos.</p>
        : <EditorAgenda key={academia?.id ?? "perfil"} agenda={agenda} moneda={agenda.servicios[0]?.moneda ?? (MONEDAS.includes(local) ? local : "USD")} academiaId={academia?.id} hoy={hoy} />}
    </section>
  );
}

import Link from "@/componentes/ui/Enlace";
import { guardarMentoria } from "@/acciones/mentoria";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { Hora } from "@/componentes/mentoria/Hora";
import { AreaTexto, BotonLink, Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { DURACIONES, ETIQUETA, situacion } from "@/dominio/mentoria";
import { porcentajeComision } from "@/dominio/planes/limites";
import { cobrosDePrueba } from "@/lib/env";
import { reservasDe } from "@/lib/mentorias";

export const metadata = { title: "Mentorías" };

export default async function MentoriasPanel({ searchParams }: PageProps<"/panel/mentorias">) {
  const sp = await searchParams;
  const { supabase, usuario, academia, academias } = await contextoConAcademia(primerValor(sp.academia));
  const [{ data: m }, { data: agenda }, reservas] = await Promise.all([
    supabase.from("mentorias").select("id, activa, descripcion, duracion_min, precio_centavos, moneda").eq("academia_id", academia.id).eq("docente_id", usuario.id).maybeSingle(),
    supabase.from("turnos_agendas").select("id").eq("perfil_id", usuario.id).maybeSingle(),
    reservasDe(supabase, usuario.id, "docente"),
  ]);
  const ahora = new Date().getTime();
  const filas = reservas.map((r) => ({ ...r, s: situacion(r, ahora) })).filter((r) => r.s !== "vencida");
  const vigentes = filas.filter((r) => ["proxima", "abierta", "por_pagar"].includes(r.s)).reverse();
  const otras = filas.filter((r) => !vigentes.includes(r));
  const grupo = (titulo: string, lista: typeof filas) => lista.length > 0 && (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-semibold">{titulo}</h2>
      <ul className="space-y-2">
        {lista.map((r) => (
          <li key={r.id}>
            <Link href={`/mentorias/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-tarjeta p-4">
              <span className="min-w-0"><span className="block font-semibold">{r.alumno?.nombre || "Alumno"}</span>{r.s !== "sin_horario" && <span className="block text-sm text-suave"><Hora inicio={r.inicia_en} fin={r.termina_en} /></span>}</span>
              {r.s === "terminada" && !r.devolucion ? <Etiqueta color="ambar">Falta tu corrección</Etiqueta> : <Etiqueta color={ETIQUETA[r.s][1]}>{r.s === "sin_horario" ? "Elige otro horario" : ETIQUETA[r.s][0]}</Etiqueta>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <>
      <Encabezado titulo="Mentorías" subtitulo="Videollamadas privadas en las que corregís el trabajo de un alumno. Vos ponés el precio y los horarios." accion={m?.activa && <BotonLink variante="secundario" href={`/mentoria/${m.id}`}>Ver cómo se ve</BotonLink>} />
      <Avisos sp={sp} />
      {academias.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {academias.map((a) => <Link key={a.id} href={`/panel/mentorias?academia=${a.id}`} aria-current={a.id === academia.id ? "page" : undefined} className={`rounded-full border px-3 py-1 text-sm ${a.id === academia.id ? "border-primario bg-primario text-sobre-primario" : "border-borde"}`}>{a.nombre}</Link>)}
        </div>
      )}
      {academia.rol === "revisor" ? <Vacio titulo="Las mentorías las ofrecen los docentes de la academia" /> : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Tarjeta className="p-5">
            <form action={guardarMentoria} className="space-y-4">
              <input type="hidden" name="academia" value={academia.id} />
              <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" name="activa" defaultChecked={m?.activa ?? true} className="h-5 w-5" /> Recibir reservas</label>
              <div className="grid gap-4 sm:grid-cols-3">
                <Campo etiqueta="Precio"><Input name="precio" inputMode="decimal" required placeholder="1.500" defaultValue={m ? String(m.precio_centavos / 100).replace(".", ",") : ""} /></Campo>
                <Campo etiqueta="Moneda"><Selector name="moneda" defaultValue={m?.moneda ?? "UYU"}>{["UYU", "USD", "ARS", "MXN"].map((x) => <option key={x}>{x}</option>)}</Selector></Campo>
                <Campo etiqueta="Duración"><Selector name="duracion" defaultValue={m?.duracion_min ?? 30}>{DURACIONES.map((d) => <option key={d} value={d}>{d} minutos</option>)}</Selector></Campo>
              </div>
              <Campo etiqueta="Qué trabajos corregís" ayuda="Lo lee el alumno antes de reservar."><AreaTexto name="descripcion" maxLength={1000} rows={4} defaultValue={m?.descripcion ?? ""} placeholder="Por ejemplo: degradados, contornos y barba. Mandame fotos de los dos lados y de la nuca." /></Campo>
              <BotonEnvio>{m ? "Guardar" : "Ofrecer mentorías"}</BotonEnvio>
            </form>
          </Tarjeta>
          <div className="space-y-4">
            <Tarjeta className="p-5">
              <h2 className="font-semibold">Tus horarios</h2>
              <p className="mt-1 text-sm text-suave">{agenda ? "Salen de tu agenda, la misma de los turnos. Si alguien toma un turno, esa hora deja de ofrecerse acá, y al revés." : "Todavía no cargaste tus horarios. Sin eso nadie puede reservar."}</p>
              <BotonLink className="mt-4" variante={agenda ? "secundario" : "primario"} href="/agenda/ajustes">{agenda ? "Cambiar mis horarios" : "Cargar mis horarios"}</BotonLink>
            </Tarjeta>
            <Tarjeta className="p-5 text-sm">
              <h2 className="text-base font-semibold">Cuánto te queda</h2>
              <p className="mt-1 text-suave">La comisión de PulsoLook es la misma que en tus cursos: {porcentajeComision(academia.plan)} con tu plan, y cambia si el alumno llegó por <Link className="underline" href="/panel/enlace">tu enlace</Link> o por un anuncio nuestro. El resto va a la billetera de {academia.nombre} y se libera contando desde el día de la videollamada.</p>
              {cobrosDePrueba && <p className="mt-2 font-medium">Modo de prueba: no se cobra dinero real.</p>}
            </Tarjeta>
          </div>
        </div>
      )}
      {grupo("Próximas", vigentes)}
      {grupo("Anteriores y pendientes", otras)}
      {!filas.length && m && <div className="mt-8"><Vacio titulo="Todavía no tenés reservas" texto="Compartí tu mentoría en tu perfil y en tus redes para recibir la primera." /></div>}
    </>
  );
}

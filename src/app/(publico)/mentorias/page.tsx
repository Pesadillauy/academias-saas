import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Avisos } from "@/componentes/creador/Avisos";
import { primerValor } from "@/componentes/creador/contexto";
import { Hora } from "@/componentes/mentoria/Hora";
import { TarjetaMentoria } from "@/componentes/mentoria/TarjetaMentoria";
import "@/componentes/mentoria/mentoria.css";
import { BotonLink, Encabezado, Etiqueta, Vacio } from "@/componentes/ui/basicos";
import { ETIQUETA, situacion } from "@/dominio/mentoria";
import { ofertasMentoria, reservasDe } from "@/lib/mentorias";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata: Metadata = metadatosPublicos({ titulo: "Mentorías uno a uno", descripcion: "Videollamadas privadas con profesionales que miran tu trabajo y te dicen qué mejorar.", ruta: "/mentorias" });

export default async function Mentorias({ searchParams }: PageProps<"/mentorias">) {
  const sp = await searchParams, rubro = primerValor(sp.rubro);
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  const [ofertas, mias] = await Promise.all([ofertasMentoria(db), user ? reservasDe(db, user.id, "alumno") : []]);
  const ahora = new Date().getTime();
  const reservas = mias.map((r) => ({ ...r, s: situacion(r, ahora) })).filter((r) => r.s !== "vencida");
  const deOferta = (o: (typeof ofertas)[number]) => (o.academias?.academias_rubros ?? []).flatMap((x) => x.rubros ?? []);
  const rubros = [...new Map(ofertas.flatMap(deOferta).map((r) => [r.slug, { ...r, nombre_corto: null }])).values()];
  const lista = ofertas.filter((o) => o.docente_id !== user?.id && (!rubro || deOferta(o).some((r) => r.slug === rubro)));
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Encabezado titulo="Mentorías uno a uno" subtitulo="Una videollamada privada con alguien que sabe. Le mandás tu trabajo antes y te dice qué está bien y qué mejorar." />
      <Avisos sp={sp} />
      {reservas.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 font-display text-xl font-semibold">Mis mentorías</h2>
          <ul className="space-y-2">
            {reservas.map((r) => (
              <li key={r.id}>
                <Link href={`/mentorias/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-tarjeta p-4">
                  <span className="min-w-0"><span className="block font-semibold">{r.docente?.nombre || "Docente"}</span>{r.s !== "sin_horario" && <span className="block text-sm text-suave"><Hora inicio={r.inicia_en} /></span>}</span>
                  <Etiqueta color={ETIQUETA[r.s][1]}>{ETIQUETA[r.s][0]}</Etiqueta>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {rubros.length > 1 && <FiltroRubros rubros={rubros} actual={rubro} enlace={(r) => (r ? `/mentorias?rubro=${r}` : "/mentorias")} />}
      {lista.length ? <ul className="mt-4 grid gap-3 sm:grid-cols-2">{lista.map((o) => <li key={o.id}><TarjetaMentoria oferta={o} /></li>)}</ul>
        : <Vacio titulo="Todavía no hay mentorías para mostrar" texto="Cuando un docente abra sus horarios los vas a ver acá." accion={<BotonLink href="/explorar" variante="secundario">Ver cursos</BotonLink>} />}
    </div>
  );
}

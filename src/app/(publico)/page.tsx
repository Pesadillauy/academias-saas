import Link from "next/link";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { BotonLink, Vacio } from "@/componentes/ui/basicos";
import { buscarCursos, listarRubros } from "@/lib/catalogo";

export default async function Inicio() {
  const [rubros, destacados] = await Promise.all([listarRubros(), buscarCursos({ limite: 6 })]);
  return (
    <>
      <section className="border-b border-borde">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <p className="text-sm font-medium uppercase tracking-widest text-secundario">Oficios que se aprenden haciendo</p>
            <h1 className="mt-4 font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              Cada módulo se desbloquea<br />con <em className="text-secundario">tu práctica</em>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-suave">
              Cursos de barbería, uñas, peluquería, colorimetría y estética. Subís tu trabajo, el docente lo revisa y avanzás por mérito, con clases en vivo dentro del curso.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <BotonLink href="/explorar">Explorar cursos</BotonLink>
              <BotonLink href="/panel" variante="secundario">Quiero enseñar</BotonLink>
            </div>
          </div>
          <ol className="space-y-3 text-sm">
            {["Mirás la clase y rendís el quiz", "Subís foto o video de tu práctica", "El docente aprueba o te pide rehacer", "Desbloqueás el siguiente módulo y sumás puntos"].map((t, i) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border border-borde bg-tarjeta p-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-primario text-xs font-semibold text-white">{i + 1}</span>{t}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="font-display text-2xl font-semibold">Rubros</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {rubros.map((r) => (
            <Link key={r.id} href={`/rubros/${r.slug}`} className="rounded-xl p-4 text-white transition hover:opacity-90" style={{ background: r.color ?? "#1c1917" }}>
              <span className="text-sm font-semibold">{r.nombre}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-semibold">Cursos destacados</h2>
          <Link href="/explorar" className="text-sm underline">Ver todos</Link>
        </div>
        {destacados.length ? <GrillaCursos cursos={destacados} /> : <Vacio titulo="Todavía no hay cursos publicados" texto="Sé la primera academia en publicar." accion={<BotonLink href="/panel">Crear mi academia</BotonLink>} />}
      </section>
    </>
  );
}

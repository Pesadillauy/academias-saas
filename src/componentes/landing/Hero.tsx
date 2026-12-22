import Link from "@/componentes/ui/Enlace";
import { conBase } from "@/lib/rutas";
import { IconoCheck, IconoFlecha, IconoRubro, IconoSello, IconoVideo } from "./Iconos";
import { InsigniaLima, PuntoVivo } from "./Insignias";
import { tono } from "./tonos";
import type { RubroLanding } from "./tipos";

const lista = (xs: string[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(xs.map((x) => x.toLowerCase()));

export function Hero({ rubros }: { rubros: RubroLanding[] }) {
  const destacados = rubros.slice(0, 5);
  return (
    <section className="relative overflow-hidden">
      {/* Retícula sutil de fondo */}
      <div aria-hidden className="pointer-events-none absolute inset-0 [background-image:linear-gradient(#e5e7eb_1px,transparent_1px),linear-gradient(90deg,#e5e7eb_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_70%_20%,black,transparent_70%)] opacity-60" />
      <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-10">
        <div>
          <Link href="#como-funciona" className="group inline-flex items-center gap-2 rounded-full border border-borde bg-white py-1 pl-1 pr-3 text-sm font-medium text-texto shadow-sm transition hover:border-electrico/40">
            <InsigniaLima>NUEVO</InsigniaLima>
            Mentorías en vivo dentro de cada curso
            <IconoFlecha width={14} height={14} className="transition group-hover:translate-x-0.5" />
          </Link>
          <h1 className="mt-6 font-display text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.03em] text-texto sm:text-6xl lg:text-[4.1rem]">
            Aprendé el oficio practicando, no solo mirando.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-suave">
            Cursos de {lista(rubros.map((r) => r.nombre))} donde cada módulo se desbloquea con tu práctica real. Subís tu trabajo, un docente lo corrige y en los vivos resolvés dudas cara a cara. Al terminar, certificado verificable.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/registro" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-electrico px-6 text-base font-semibold text-white shadow-sm transition hover:-translate-y-px hover:bg-electrico-hondo hover:shadow-lg hover:shadow-electrico/25">
              Empezar gratis <IconoFlecha width={18} height={18} />
            </Link>
            <Link href="#explorar" className="inline-flex h-12 items-center justify-center rounded-xl border border-borde bg-white px-6 text-base font-semibold text-texto transition hover:border-texto/20 hover:bg-white hover:shadow-sm">
              Ver cursos por rubro
            </Link>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-suave">
            {["Sin tarjeta para empezar", "Cancelás cuando quieras", "Pagás en tu moneda"].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><IconoCheck width={16} height={16} className="text-electrico" />{t}</li>
            ))}
          </ul>
        </div>

        {/* Collage de rubros + piezas del producto */}
        <div className="relative">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {destacados.map((r, i) => {
              const t = tono(i);
              const grande = i === 0;
              return (
                <Link
                  key={r.slug}
                  href={`/rubros/${r.slug}`}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-[1.25rem] border border-borde bg-tinta p-4 transition hover:-translate-y-1 hover:shadow-flotante ${grande ? "col-span-2 row-span-2 min-h-56 sm:min-h-72" : "min-h-32 sm:min-h-[8.5rem]"}`}
                >
                  {r.imagen ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={conBase(r.imagen)} alt="" loading={grande ? "eager" : "lazy"} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(11_13_18/0.78),rgb(11_13_18/0.05)_60%)]" />
                    </>
                  ) : (
                    <>
                      <span aria-hidden className="absolute inset-0" style={{ background: t.fondo }} />
                      <IconoRubro aria-hidden icono={r.icono} slug={r.slug} strokeWidth={1.2} className={`absolute -right-4 -bottom-4 ${grande ? "h-48 w-48" : "h-24 w-24"}`} style={{ color: t.trazo, opacity: 0.16 }} />
                    </>
                  )}
                  <span className={`relative grid h-9 w-9 place-items-center rounded-xl bg-white/90 backdrop-blur ${grande ? "sm:hidden" : ""}`} style={{ color: t.trazo }}>
                    <IconoRubro icono={r.icono} slug={r.slug} width={18} height={18} />
                  </span>
                  {grande && (
                    <span className="relative mt-4 hidden w-60 rounded-2xl border border-borde bg-white p-3 text-left shadow-flotante sm:block">
                      <span className="flex items-center justify-between">
                        <InsigniaLima><PuntoVivo />EN VIVO</InsigniaLima>
                        <span className="text-xs tabular-nums text-suave">18 conectados</span>
                      </span>
                      <span className="mt-2 block text-sm font-semibold leading-snug text-texto">Mentoría: corrección de fades</span>
                      <span className="mt-2 flex items-center gap-2 text-xs text-suave"><IconoVideo width={14} height={14} />Dentro del curso, sin apps extra</span>
                    </span>
                  )}
                  <span className="relative mt-4">
                    <span className={`block font-display font-bold tracking-tight ${r.imagen ? "text-white" : "text-texto"} ${grande ? "text-2xl" : "text-base"}`}>{r.nombre}</span>
                    {grande && r.descripcion && <span className={`mt-1 block text-sm ${r.imagen ? "text-white/80" : "text-suave"}`}>{r.descripcion}</span>}
                  </span>
                </Link>
              );
            })}
            <Link href="/explorar" className="group hidden min-h-[8.5rem] flex-col justify-between rounded-[1.25rem] bg-tinta p-4 text-white transition hover:-translate-y-1 hover:bg-electrico sm:flex">
              <span className="text-xs font-medium text-white/60 tabular-nums">{rubros.length} rubros</span>
              <span className="flex items-center justify-between font-display text-base font-bold">Ver todo <IconoFlecha width={18} height={18} className="transition group-hover:translate-x-1" /></span>
            </Link>
          </div>

          {/* Tarjeta flotante: práctica aprobada */}
          <div className="relative ml-auto mt-4 w-full rounded-2xl border border-borde bg-white p-3 shadow-flotante sm:w-72">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-electrico text-white"><IconoCheck width={18} height={18} /></span>
              <div>
                <p className="text-sm font-semibold text-texto">Práctica aprobada</p>
                <p className="text-xs text-suave">Módulo 4 desbloqueado</p>
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-fondo"><div className="h-full w-[68%] rounded-full bg-electrico" /></div>
            <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-suave"><span>Progreso del curso</span><span>68 %</span></div>
          </div>

          <div className="absolute -top-4 right-4 hidden items-center gap-1.5 rounded-full border border-borde bg-white px-3 py-1.5 text-xs font-semibold text-texto shadow-sm lg:flex">
            <IconoSello width={14} height={14} className="text-electrico" />Certificado verificable
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";
import Link from "next/link";
import { IconoCheck } from "./Iconos";
import { SelectorPais, precioMensual, useMoneda } from "./Moneda";

/** Montos en centavos, espejo de planes_precios (alumno-total / alumno-pro). */
const PASE_TOTAL = { USD: 1900, UYU: 79000 };
const PRO = { USD: 900, UYU: 39000 };

function Precio({ montos, sufijo = "/mes" }: { montos: Record<string, number>; sufijo?: string }) {
  const { pais } = useMoneda();
  const p = precioMensual(montos, pais.moneda);
  return (
    <p className="flex items-baseline gap-1.5">
      <span data-moneda className="text-sm font-semibold text-suave">{p.moneda}</span>
      <span data-montos={JSON.stringify(montos)} className="font-display text-5xl font-extrabold tabular-nums tracking-tight">{p.valor}</span>
      <span className="text-sm text-suave">{sufijo}</span>
    </p>
  );
}

export function Planes() {
  const { pais } = useMoneda();
  return (
    <section id="planes" className="mx-auto max-w-6xl px-4 py-20">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">Pagá por una academia o tené el pase total</h2>
          <p className="mt-3 text-suave">Empezás gratis. Cuando quieras más, elegís cómo seguir.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-suave">
          Ver precios para
          <SelectorPais id="pais-planes" className="h-11 rounded-xl border border-borde bg-white px-3 text-base font-medium text-texto sm:text-sm" />
        </label>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <article className="flex flex-col rounded-[1.25rem] border border-borde bg-white p-7 transition hover:shadow-flotante">
          <h3 className="font-display text-xl font-bold text-texto">Por academia</h3>
          <p className="mt-1 text-sm text-suave">Para enfocarte en un rubro con la academia que elegiste.</p>
          <p className="mt-6 flex items-baseline gap-1.5">
            <span className="font-display text-5xl font-extrabold tracking-tight">Gratis</span>
            <span className="text-sm text-suave">+ el curso que compres</span>
          </p>
          <ul className="mt-6 flex-1 space-y-3 text-[15px] text-texto">
            {["Cursos gratuitos para arrancar", "Comprás solo los cursos que te interesan, con acceso de por vida", "Prácticas corregidas por el docente de esa academia", "Certificado de cada curso aprobado"].map((b) => (
              <li key={b} className="flex gap-2.5"><IconoCheck width={18} height={18} className="mt-0.5 shrink-0 text-electrico" />{b}</li>
            ))}
          </ul>
          <Link href="/registro" className="mt-8 inline-flex h-12 items-center justify-center rounded-xl border border-borde bg-white font-semibold text-texto transition hover:border-texto/25 hover:bg-fondo">Crear cuenta gratis</Link>
        </article>

        <article className="relative flex flex-col rounded-[1.25rem] border-2 border-electrico bg-white p-7 shadow-flotante">
          <span className="absolute -top-3 left-7 rounded-full bg-electrico px-3 py-1 text-xs font-bold text-white">Acceso a todo</span>
          <h3 className="font-display text-xl font-bold text-texto">Pase total</h3>
          <p className="mt-1 text-sm text-suave">Todas las academias y rubros, con vivos incluidos.</p>
          <div className="mt-6"><Precio montos={PASE_TOTAL} /></div>
          <ul className="mt-6 flex-1 space-y-3 text-[15px] text-texto">
            {["Catálogo completo de todos los rubros", "Mentorías en vivo de todas las academias", "Prioridad en la revisión de tus prácticas", "Certificados verificables incluidos"].map((b) => (
              <li key={b} className="flex gap-2.5"><IconoCheck width={18} height={18} className="mt-0.5 shrink-0 text-electrico" />{b}</li>
            ))}
          </ul>
          <Link href="/planes" className="mt-8 inline-flex h-12 items-center justify-center rounded-xl bg-electrico font-semibold text-white transition hover:-translate-y-px hover:bg-electrico-hondo hover:shadow-lg hover:shadow-electrico/25">Quiero el pase total</Link>
          <p className="mt-3 text-center text-xs text-suave">
            ¿Sin vivos? El plan Pro cuesta <span data-moneda>{precioMensual(PRO, pais.moneda).moneda}</span> <span data-montos={JSON.stringify(PRO)} className="tabular-nums">{precioMensual(PRO, pais.moneda).valor}</span>/mes.
          </p>
        </article>
      </div>
      {pais.moneda === "USD" && pais.codigo !== "INT" && (
        <p className="mt-4 text-xs text-suave">En {pais.nombre} cobramos en USD con tarjeta internacional. Pronto, precio en moneda local.</p>
      )}
    </section>
  );
}

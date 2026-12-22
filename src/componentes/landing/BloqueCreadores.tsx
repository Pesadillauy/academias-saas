"use client";
import Link from "@/componentes/ui/Enlace";
import { conBase } from "@/lib/rutas";
import { IconoFlecha } from "./Iconos";
import { precioMensual, useMoneda } from "./Moneda";

/** Espejo de los planes de creador (comision_bps y planes_precios). */
const NIVELES = [
  { nombre: "Creador Inicial", montos: null, comisionBps: 2000, resumen: "1 curso · vivos de hasta 10 personas" },
  { nombre: "Creador Pro", montos: { USD: 2900, UYU: 119000 }, comisionBps: 1000, resumen: "10 cursos · vivos de 50 con grabación" },
  { nombre: "Estudio", montos: { USD: 7900, UYU: 329000 }, comisionBps: 800, resumen: "Cursos ilimitados · 10 docentes · marca propia" },
];

export function BloqueCreadores() {
  const { pais } = useMoneda();
  return (
    <section id="instructores" className="px-3 pb-20 sm:px-4">
      <div className="mx-auto grid max-w-6xl gap-10 overflow-hidden rounded-[1.75rem] bg-tinta p-7 text-white sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14 lg:p-14">
        <div className="flex flex-col">
          <p className="text-sm font-semibold text-lima">Para barberos, instructores y academias</p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Enseñá lo que sabés hacer. Cobrá por cada alumno.</h2>
          <p className="mt-4 text-white/70">Abrí tu academia con tus colores y tu portada, publicá cursos por módulos, corregí prácticas y dá vivos sin pagar otra herramienta. A mejor plan, menor comisión.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:mt-auto lg:pt-8">
            <Link href="/panel" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-tinta transition hover:-translate-y-px hover:bg-lima">
              Abrir mi academia gratis <IconoFlecha width={18} height={18} />
            </Link>
            <Link href="/planes" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 px-6 font-semibold text-white transition hover:border-white/50">Comparar planes</Link>
          </div>
        </div>

        <div className="space-y-3">
        <div className="relative overflow-hidden rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={conBase("/landing/vivo/docentes.jpg")} alt="Equipo de docentes de una academia" loading="lazy" className="aspect-[16/7] w-full object-cover object-[center_30%]" />
          <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-tinta">Tu academia, tu marca</span>
        </div>
        <ul className="space-y-3">
          {NIVELES.map((n) => {
            const quedas = 100 - n.comisionBps / 100;
            const precio = n.montos ? precioMensual(n.montos, pais.moneda) : null;
            return (
              <li key={n.nombre} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-white/25 hover:bg-white/[0.07]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{n.nombre}</h3>
                  <span className="text-sm tabular-nums text-white/70">{precio && n.montos ? <><span data-moneda>{precio.moneda}</span> <span data-montos={JSON.stringify(n.montos)}>{precio.valor}</span>/mes</> : "Gratis"}</span>
                </div>
                <p className="mt-1 text-sm text-white/60">{n.resumen}</p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-lima" style={{ width: `${quedas}%` }} />
                  </div>
                  <span className="w-36 text-right text-sm tabular-nums"><b className="font-semibold">{quedas} %</b> <span className="text-white/60">para vos</span></span>
                </div>
              </li>
            );
          })}
          <li className="px-1 text-xs text-white/50">Comisión de la plataforma por venta: 20 %, 10 % y 8 % según el plan.</li>
        </ul>
        </div>
      </div>
    </section>
  );
}

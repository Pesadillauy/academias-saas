import { IconoCamara, IconoFlecha, IconoPlay, IconoSello } from "./Iconos";
import { InsigniaLima } from "./Insignias";

const PASOS = [
  {
    icono: IconoPlay,
    titulo: "Mirá el módulo",
    texto: "Clases cortas, grabadas por quien hace el trabajo todos los días. Un quiz rápido confirma que entendiste lo clave.",
    detalle: "Videos de 5 a 12 minutos",
  },
  {
    icono: IconoCamara,
    titulo: "Entregá tu práctica",
    texto: "Subís foto o video de tu trabajo real. Tu docente lo revisa y te devuelve correcciones concretas, o lo aprueba y seguís.",
    detalle: "Aprobada o “rehacer” con feedback",
  },
  {
    icono: IconoSello,
    titulo: "Mentoría en vivo y certificado",
    texto: "Resolvés dudas cara a cara en los vivos, dentro del mismo curso. Al aprobar todo, recibís un certificado con código verificable.",
    detalle: "Vivos sin salir de la plataforma",
    vivo: true,
  },
];

export function ComoFunciona() {
  return (
    <section id="como-funciona" className="border-y border-borde bg-white">
      <div className="mx-auto max-w-6xl px-4 py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">Avanzás cuando lo hacés bien. Así funciona.</h2>
          <p className="mt-3 text-suave">Nada de pasar videos en piloto automático: cada módulo se desbloquea con tu práctica aprobada.</p>
        </div>
        <ol className="mt-12 grid gap-4 md:grid-cols-3 md:gap-6">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="group relative flex flex-col rounded-[1.25rem] border border-borde bg-fondo p-6 transition hover:border-electrico/30 hover:bg-white hover:shadow-flotante">
              <div className="flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-electrico shadow-sm transition group-hover:bg-electrico group-hover:text-white">
                  <p.icono width={22} height={22} />
                </span>
                {p.vivo ? <InsigniaLima>EN VIVO</InsigniaLima> : <span className="text-sm font-semibold tabular-nums text-suave">Paso {i + 1}</span>}
              </div>
              <h3 className="mt-6 font-display text-xl font-bold text-texto">{p.titulo}</h3>
              <p className="mt-2 flex-1 text-[15px] leading-relaxed text-suave">{p.texto}</p>
              <p className="mt-5 border-t border-borde pt-4 text-sm font-medium text-texto">{p.detalle}</p>
              {i < PASOS.length - 1 && (
                <span aria-hidden className="absolute -right-5 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-borde bg-white text-suave md:grid">
                  <IconoFlecha width={14} height={14} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

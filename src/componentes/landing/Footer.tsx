import Link from "next/link";
import { IconoFlecha, IconoGlobo } from "./Iconos";
import { SelectorPais } from "./Moneda";
import { Logo } from "./Navbar";
import { MARCA } from "./marca";

const COLUMNAS = [
  { titulo: "Aprender", links: [["Academias", "#explorar"], ["Cursos", "/explorar"], ["Cómo funciona", "#como-funciona"], ["Planes", "#planes"]] },
  { titulo: "Enseñar", links: [["Abrir mi academia", "/panel"], ["Comisiones", "#instructores"], ["Vivos y mentorías", "/panel/vivos"], ["Ingresar como docente", "/ingresar"]] },
  { titulo: "Tu cuenta", links: [["Crear cuenta", "/registro"], ["Ingresar", "/ingresar"], ["Mi aprendizaje", "/mi-aprendizaje"]] },
] as const;

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-tinta text-white">
      {/* CTA superior */}
      <div className="mx-auto max-w-6xl px-4 pt-20">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-white/10 pb-14 md:flex-row md:items-end">
          <h2 className="max-w-2xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Tu próximo trabajo puede ser el que te aprueben hoy.</h2>
          <Link href="/registro" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-electrico px-6 font-semibold text-white transition hover:-translate-y-px hover:bg-white hover:text-tinta">
            Empezar gratis <IconoFlecha width={18} height={18} />
          </Link>
        </div>

        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
          {COLUMNAS.map((c) => (
            <nav key={c.titulo} aria-label={c.titulo}>
              <h3 className="text-sm font-semibold text-white">{c.titulo}</h3>
              <ul className="mt-4 space-y-3 text-sm text-white/60">
                {c.links.map(([t, h]) => (
                  <li key={t}><Link href={h} className="transition hover:text-white">{t}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
          <div>
            <h3 className="text-sm font-semibold text-white">País y moneda</h3>
            <label htmlFor="pais-footer" className="mt-4 flex items-center gap-2 text-sm text-white/60"><IconoGlobo width={16} height={16} />Precios y medios de pago</label>
            <SelectorPais id="pais-footer" className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-base text-white [&>option]:text-tinta sm:text-sm" />
            <p className="mt-3 text-xs leading-relaxed text-white/45">Mercado Pago en Latinoamérica, tarjeta internacional en el resto.</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Logo claro /><span>© {new Date().getFullYear()} {MARCA}. Hecho en Latinoamérica.</span></div>
          <nav aria-label="Legales" className="flex gap-5">
            <Link href="#" className="hover:text-white">Términos</Link>
            <Link href="#" className="hover:text-white">Privacidad</Link>
            <Link href="#" className="hover:text-white">Reembolsos</Link>
          </nav>
        </div>
      </div>

      {/* Firma tipográfica gigante, bajo contraste */}
      <p aria-hidden className="pointer-events-none -mb-[0.22em] select-none text-center font-display text-[18vw] font-extrabold leading-none tracking-[-0.06em] text-white/[0.045]">
        {MARCA.toLowerCase()}
      </p>
    </footer>
  );
}

import Link from "@/componentes/ui/Enlace";
import { IconoMenu } from "./Iconos";
import { MARCA } from "./marca";

const LINKS = [
  { href: "#explorar", texto: "Academias" },
  { href: "/explorar", texto: "Cursos" },
  { href: "#instructores", texto: "Instructores" },
  { href: "/comunidad", texto: "Comunidad" },
  { href: "#planes", texto: "Planes" },
];

export function Logo({ claro = false }: { claro?: boolean }) {
  return (
    <span className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
      <span aria-hidden className="grid h-8 w-8 place-items-center rounded-xl bg-electrico text-white">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 13 8 3l6 10M5 9h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className={claro ? "text-white" : "text-texto"}>{MARCA}</span>
    </span>
  );
}

export function Navbar({ sesion = false }: { sesion?: boolean }) {
  return (
    <div className="sticky top-3 z-40 px-3 sm:px-4">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-6 rounded-2xl border border-white/70 bg-white/75 px-4 shadow-flotante backdrop-blur-xl supports-[backdrop-filter]:bg-white/60 sm:px-5">
        <Link href="/" aria-label={`${MARCA}, inicio`}><Logo /></Link>
        <nav aria-label="Principal" className="hidden items-center gap-1 text-sm font-medium text-suave lg:flex">
          {LINKS.map((l) => (
            <Link key={l.texto} href={l.href} className="rounded-lg px-3 py-2 transition hover:bg-fondo hover:text-texto">{l.texto}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href={sesion ? "/mi-aprendizaje" : "/ingresar"} className="hidden rounded-lg px-3 py-2 text-sm font-medium text-texto transition hover:bg-fondo sm:inline-flex">{sesion ? "Mi aprendizaje" : "Ingresar"}</Link>
          <Link href={sesion ? "/comunidad" : "/registro"} className="inline-flex h-10 items-center whitespace-nowrap rounded-xl bg-electrico px-3 text-sm sm:px-4 font-semibold text-white shadow-sm transition hover:-translate-y-px hover:bg-electrico-hondo hover:shadow-md">{sesion ? "Ver muro" : "Empezar gratis"}</Link>
          <details className="group relative lg:hidden">
            <summary aria-label="Abrir menú" className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-xl border border-borde bg-white text-texto [&::-webkit-details-marker]:hidden">
              <IconoMenu width={20} height={20} />
            </summary>
            <nav aria-label="Menú móvil" className="absolute right-0 top-12 w-56 rounded-2xl border border-borde bg-white p-2 shadow-flotante">
              {[...LINKS, sesion ? { href: "/mi-aprendizaje", texto: "Mi aprendizaje" } : { href: "/ingresar", texto: "Ingresar" }].map((l) => (
                <Link key={l.texto} href={l.href} className="block rounded-xl px-3 py-3 text-sm font-medium text-texto hover:bg-fondo">{l.texto}</Link>
              ))}
            </nav>
          </details>
        </div>
      </header>
    </div>
  );
}

"use client";
import Link from "@/componentes/ui/Enlace";
import { useRef, useState, type KeyboardEvent } from "react";
import { conBase } from "@/lib/rutas";
import { IconoFlecha, IconoRubro } from "./Iconos";
import { InsigniaLima } from "./Insignias";
import { tono } from "./tonos";
import type { CursoLanding, DatosLanding } from "./tipos";

function TarjetaCursoLanding({ c, indiceRubro }: { c: CursoLanding; indiceRubro: number }) {
  const t = tono(indiceRubro);
  return (
    <Link href={c.href} className="group flex flex-col overflow-hidden rounded-[1.25rem] border border-borde bg-white transition duration-200 hover:-translate-y-1 hover:border-electrico/30 hover:shadow-flotante">
      <div className="relative aspect-[16/10] overflow-hidden" style={{ background: t.fondo }}>
        {c.portada ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={conBase(c.portada)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <IconoRubro slug={c.rubroSlug} strokeWidth={1} className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 transition duration-500 group-hover:scale-110 group-hover:rotate-[-6deg]" style={{ color: t.trazo, opacity: 0.35 }} />
        )}
        {c.insignia && (
          <span className="absolute left-3 top-3">
            {c.insignia === "DESTACADO" ? (
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-texto">DESTACADO</span>
            ) : (
              <InsigniaLima>{c.insignia}</InsigniaLima>
            )}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium text-suave">
          {c.academia}
          {c.verificada && <span className="ml-1 text-electrico" title="Academia verificada">✓</span>}
        </p>
        <h3 className="mt-1 font-display text-base font-bold leading-snug text-texto group-hover:text-electrico">{c.titulo}</h3>
        <div className="mt-auto flex items-center justify-between pt-4 text-sm">
          <span className="rounded-md bg-fondo px-2 py-0.5 text-xs font-medium text-suave">{c.nivel}</span>
          <span className="font-semibold tabular-nums text-texto">{c.precio}</span>
        </div>
      </div>
    </Link>
  );
}

export function ExploradorRubros({ datos }: { datos: DatosLanding }) {
  const { rubros, cursos, ejemplo } = datos;
  const [activo, setActivo] = useState(rubros[0]?.slug ?? "");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Teclado: flechas, Inicio y Fin mueven la pestaña activa (patrón WAI-ARIA tabs).
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = rubros.length;
    const sig = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (sig === undefined) return;
    e.preventDefault();
    const j = (sig + n) % n;
    setActivo(rubros[j].slug);
    tabs.current[j]?.focus();
  };

  return (
    <section id="explorar" className="mx-auto max-w-6xl px-4 py-20">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">Elegí tu rubro y empezá hoy</h2>
          <p className="mt-2 max-w-xl text-suave">Academias reales, docentes que corrigen tu trabajo y cursos para cada nivel.</p>
        </div>
        <Link href={`/explorar?rubro=${activo}`} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-electrico">
          Ver todo el catálogo <IconoFlecha width={16} height={16} className="transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div role="tablist" aria-label="Rubros" className="-mx-4 mt-8 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {rubros.map((r, i) => {
          const sel = r.slug === activo;
          return (
            <button
              key={r.slug}
              ref={(el) => { tabs.current[i] = el; }}
              role="tab"
              id={`tab-${r.slug}`}
              aria-selected={sel}
              aria-controls={`panel-${r.slug}`}
              tabIndex={sel ? 0 : -1}
              data-rubro={r.slug}
              onClick={() => setActivo(r.slug)}
              onKeyDown={(e) => onKey(e, i)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${sel ? "border-electrico bg-electrico text-white shadow-sm shadow-electrico/30" : "border-borde bg-white text-suave hover:border-texto/20 hover:text-texto"}`}
            >
              <IconoRubro icono={r.icono} slug={r.slug} width={16} height={16} />
              {r.nombre}
            </button>
          );
        })}
      </div>

      {rubros.map((r, i) => {
        const lista = cursos.filter((c) => c.rubroSlug === r.slug).slice(0, 3);
        return (
          <div key={r.slug} role="tabpanel" id={`panel-${r.slug}`} aria-labelledby={`tab-${r.slug}`} hidden={r.slug !== activo} className="mt-6">
            {lista.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {lista.map((c) => <TarjetaCursoLanding key={c.id} c={c} indiceRubro={i} />)}
              </div>
            ) : (
              <div className="rounded-[1.25rem] border border-dashed border-borde bg-white p-10 text-center">
                <p className="font-display text-lg font-bold text-texto">Todavía no hay cursos de {r.nombre.toLowerCase()}</p>
                <p className="mt-1 text-sm text-suave">¿Lo enseñás vos? Abrí tu academia y publicá el primero.</p>
                <Link href="/panel" className="mt-4 inline-flex h-10 items-center rounded-xl bg-electrico px-4 text-sm font-semibold text-white hover:bg-electrico-hondo">Crear mi academia</Link>
              </div>
            )}
          </div>
        );
      })}
      {ejemplo && <p className="mt-4 text-xs text-suave">Cursos de ejemplo: se reemplazan solos cuando las academias publiquen los suyos.</p>}
    </section>
  );
}

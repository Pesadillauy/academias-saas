import Link from "next/link";
import { formatearMonto } from "@/dominio/dinero";
import { NIVELES, type CursoTarjeta } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

export function precioTexto(c: Pick<CursoTarjeta, "modelo_acceso" | "precio_centavos" | "moneda">) {
  if (c.modelo_acceso === "gratis") return "Gratis";
  if (c.modelo_acceso === "suscripcion") return "Incluido en Pro";
  return formatearMonto({ centavos: c.precio_centavos, moneda: c.moneda });
}

export function TarjetaCurso({ curso }: { curso: CursoTarjeta }) {
  const primario = curso.academias?.tema?.primario ?? curso.rubros?.color ?? "#1c1917";
  return (
    <Link href={`/a/${curso.academias?.slug}/${curso.slug}`} className="group overflow-hidden rounded-xl border border-borde bg-tarjeta transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-video overflow-hidden" style={{ background: `linear-gradient(135deg, ${primario}, ${curso.rubros?.color ?? primario}aa)` }}>
        {curso.portada_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={conBase(curso.portada_url)} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium">{curso.rubros?.nombre}</span>
        {curso.destacado && <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-semibold">Destacado</span>}
      </div>
      <div className="space-y-1.5 p-4">
        <p className="text-xs text-suave">
          {curso.academias?.nombre} {curso.academias?.verificada && <span title="Academia verificada">✓</span>} · {NIVELES[curso.nivel]}
        </p>
        <h3 className="font-semibold leading-snug">{curso.titulo}</h3>
        {curso.subtitulo && <p className="line-clamp-2 text-sm text-suave">{curso.subtitulo}</p>}
        <p className="pt-1 text-sm font-semibold">{precioTexto(curso)}</p>
      </div>
    </Link>
  );
}

export function GrillaCursos({ cursos }: { cursos: CursoTarjeta[] }) {
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{cursos.map((c) => <TarjetaCurso key={c.id} curso={c} />)}</div>;
}

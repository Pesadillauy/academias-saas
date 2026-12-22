import {precioCurso} from "@/lib/precios";
import Link from "@/componentes/ui/Enlace";
import { formatearMonto } from "@/dominio/dinero";
import { NIVELES, type CursoTarjeta } from "@/lib/tipos";
import { Promedio, type Valoracion } from "@/componentes/curso/Estrellas";
import { MODALIDADES } from "@/dominio/ficha";
import { valoraciones } from "@/lib/catalogo";
import { conBase } from "@/lib/rutas";

export function precioTexto(c: Pick<CursoTarjeta, "modelo_acceso" | "precio_centavos" | "moneda">) {
  if (c.modelo_acceso === "gratis") return "Gratis";
  if (c.modelo_acceso === "suscripcion") return "Incluido en Pro";
  return formatearMonto({ centavos: c.precio_centavos, moneda: c.moneda });
}

export async function PrecioVisible({curso}:{curso:Pick<CursoTarjeta,"modelo_acceso"|"precio_centavos"|"moneda">}){
  if(curso.modelo_acceso==="gratis"||curso.modelo_acceso==="suscripcion")return precioTexto(curso);
  return (await precioCurso(curso)).texto+" · Curso completo";
}

export function TarjetaCurso({ curso, valoracion }: { curso: CursoTarjeta; valoracion?: Valoracion }) {
  // Sin portada propia, usa la foto del rubro (dato de la tabla rubros).
  const foto = curso.portada_url || curso.rubros?.imagen_url;
  return (
    <Link href={`/a/${curso.academias?.slug}/${curso.slug}`} className="group overflow-hidden rounded-xl border border-borde bg-tarjeta transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-video overflow-hidden bg-tinta">
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={conBase(foto)} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 text-stone-900 px-2.5 py-0.5 text-xs font-medium">{curso.rubros?.nombre}</span>
        {curso.destacado && <span className="absolute right-3 top-3 rounded-full bg-oro px-2.5 py-0.5 text-xs font-semibold text-tinta">Destacado</span>}
      </div>
      <div className="space-y-1.5 p-4">
        <p className="text-xs text-suave">
          {curso.academias?.nombre} {curso.academias?.verificada && <span title="Academia verificada">✓</span>} · {NIVELES[curso.nivel]}{curso.modalidad && curso.modalidad !== "online" && ` · ${MODALIDADES[curso.modalidad]}`}
        </p>
        <h3 className="font-semibold leading-snug">{curso.titulo}</h3>
        {curso.subtitulo && <p className="line-clamp-2 text-sm text-suave">{curso.subtitulo}</p>}
        {valoracion && <p className="text-sm"><Promedio v={valoracion} corto /></p>}
        <p className="pt-1 text-sm font-semibold"><PrecioVisible curso={curso}/></p>
      </div>
    </Link>
  );
}

export async function GrillaCursos({ cursos }: { cursos: CursoTarjeta[] }) {
  const notas = await valoraciones(cursos.map((c) => c.id));
  return <><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{cursos.map((c) => <TarjetaCurso key={c.id} curso={c} valoracion={notas.get(c.id)} />)}</div><a className="block mt-2 text-xs underline" target="_blank" rel="noreferrer" href="https://www.exchangerate-api.com">Cambio de referencia · ExchangeRate-API</a></>;
}


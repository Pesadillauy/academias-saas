import Link from "@/componentes/ui/Enlace";
import { PrecioVisible } from "@/componentes/catalogo/TarjetaCurso";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Vista } from "@/componentes/comun/Vista";
import { mezclar } from "@/dominio/gustos";
import { misGustos } from "@/lib/gustos";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { conBase } from "@/lib/rutas";

export async function Sugerencias() {
  const cursos = await buscarCursos({ limite: 3 });
  if (!cursos.length) return null;
  return (
    <section className="suggest"><div className="linea"><h2>Cursos para vos</h2><Link href="/explorar">Ver todos</Link></div>
      {cursos.map((c) => (
        <Link key={c.id} href={`/a/${c.academias?.slug}/${c.slug}`} className="course-mini">
          <span className="miniatura" style={{ backgroundImage: `url(${JSON.stringify(conBase(c.portada_url || c.rubros?.imagen_url))})` }} />
          <span><small>{c.academias?.nombre}</small><strong>{c.titulo}</strong><em><PrecioVisible curso={c} /></em></span>
        </Link>
      ))}
      <a className="credito" target="_blank" rel="noreferrer" href="https://www.exchangerate-api.com">Cambio de referencia · ExchangeRate-API</a>
    </section>
  );
}

const MUESTRAS = [
  { rubro: "barberia", foto: "/landing/cursos/barberia-1.jpg", titulo: "Contorno a navaja", texto: "¿Cómo limpian la línea sin irritar la piel?" },
  { rubro: "colorimetria", foto: "/landing/rubros/colorimetria.jpg", titulo: "Lavanda en capas", texto: "¿Qué tono probarías en las puntas para una transición más suave?" },
  { rubro: "unas", foto: "/landing/rubros/unas.jpg", titulo: "Carey y negro", texto: "¿Cómo mejorarías el brillo del acabado?" },
  { rubro: "estetica", foto: "/landing/rubros/estetica.jpg", titulo: "Mascarilla facial", texto: "¿Cuánto tiempo la dejan en piel sensible?" },
  { rubro: "peluqueria-femenina", foto: "/landing/cursos/peluqueria-femenina-2.jpg", titulo: "Ondas con buclera", texto: "¿Qué hacen para que duren todo el día?" },
  { rubro: "maquillaje", foto: "/landing/rubros/maquillaje.jpg", titulo: "Delineado y labios", texto: "¿Sellan el delineado con sombra o lo dejan así?" },
];
/** Ejemplos del muro para quien no ingresó. */
export async function Muestra({ rubro, ruta = "/" }: { rubro?: string; ruta?: string }) {
  const [rubros, gustos] = await Promise.all([listarRubros(), misGustos()]);
  const elegido = rubros.find((r) => r.slug === rubro);
  const lista = elegido ? MUESTRAS.filter((m) => m.rubro === elegido.slug) : mezclar(MUESTRAS, (m) => gustos.includes(m.rubro));
  return (
    <section className="muestra">
      {elegido && <Vista rubro={elegido.slug} cuenta={false} />}
      <div className="linea"><h2>Lo que se comparte en la comunidad</h2><small>Ejemplos</small></div>
      <FiltroRubros rubros={rubros} actual={elegido?.slug} enlace={(r) => ruta + (r ? "?rubro=" + r : "")} />
      {!lista.length && <div className="feed-aviso"><h2>Todavía no hay ejemplos de {elegido?.nombre.toLowerCase()}</h2><p>Ingresá para ver y publicar trabajos de la comunidad.</p></div>}
      <div className="muestras">
        {lista.map((m) => (
          <Link key={m.rubro} href={"/ingresar?siguiente=" + encodeURIComponent("/comunidad?rubro=" + m.rubro)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={conBase(m.foto)} alt="" loading="lazy" />
            <span><strong>{m.titulo}</strong>{m.texto}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

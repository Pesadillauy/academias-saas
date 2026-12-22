import Link from "@/componentes/ui/Enlace";
import { Suspense } from "react";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { Muestra } from "@/componentes/landing/InicioAcademia";
import { Puertas } from "@/componentes/oportunidades/Puertas";
import { Presentacion } from "@/componentes/marca/Presentacion";
import { Destacados } from "@/componentes/publicidad/Destacados";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { env } from "@/lib/env";
import { conBase } from "@/lib/rutas";

/** Portada para quien todavía no ingresó. */
export async function Bienvenida({ rubro }: { rubro?: string }) {
  const [rubros, cursos] = await Promise.all([listarRubros(), buscarCursos({ limite: 3 })]);
  return (
    <div className="bienvenida">
      <section className="apertura">
        <div>
          <h1>Mostrá tu trabajo. Aprendé del que sabe.</h1>
          <p>Cursos y clases en vivo de quienes viven del oficio, y una comunidad para mostrar lo que hacés y recibir devoluciones.</p>
          <div className="acciones"><Link className="primary-link" href="/registro">Crear cuenta gratis</Link><Link href="/explorar">Ver cursos</Link></div>
        </div>
        <Presentacion />
      </section>
      <Rubros rubros={rubros} />
      <Suspense fallback={null}><Destacados /></Suspense>
      {cursos.length > 0 && <section><div className="linea"><h2>Cursos para empezar</h2><Link href="/explorar">Ver todos</Link></div><GrillaCursos cursos={cursos} /></section>}
      <Puertas />
      <Muestra rubro={rubro} />
      <section className="ensenar" style={{ backgroundImage: `linear-gradient(90deg,#0b0c0ef5 20%,#0b0c0e66),url(${conBase("/landing/cursos/barberia-3.jpg")})` }}>
        <h2>¿Enseñás el oficio?</h2>
        <p>Abrí tu academia con tu marca, subí tus cursos, da clases en vivo y cobrá desde un solo lugar.{env.FOUNDER_PASS === "1" && " Los primeros 3 meses no tienen costo fijo."}</p>
        <Link className="primary-link" href={env.FOUNDER_PASS === "1" ? "/fundadores" : "/planes"}>Abrir mi academia</Link>
      </section>
    </div>
  );
}

export function Rubros({ rubros }: { rubros: Awaited<ReturnType<typeof listarRubros>> }) {
  return (
    <nav className="rubros" aria-label="Explorar cursos por rubro">
      {rubros.map((r) => <Link key={r.slug} href={"/rubros/" + r.slug} style={r.imagen_url ? { backgroundImage: `linear-gradient(transparent 45%,#0b0c0ed9),url(${JSON.stringify(conBase(r.imagen_url))})` } : undefined}>{r.nombre_corto || r.nombre}</Link>)}
    </nav>
  );
}

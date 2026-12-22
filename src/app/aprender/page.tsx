import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { Rubros } from "@/componentes/inicio/Bienvenida";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { usuarioActual } from "@/lib/supabase/servidor";

export default async function Aprender() {
  if (await usuarioActual()) redirect("/mi-aprendizaje");
  const [rubros, gratis] = await Promise.all([listarRubros(), buscarCursos({ precio: "gratis", limite: 3 })]);
  return (
    <div className="vista ancha">
      <h1>Aprender</h1>
      <p>Ingresá para retomar tus clases y ver tus entregas y certificados.</p>
      <div className="acciones"><Link href="/ingresar?siguiente=/mi-aprendizaje" className="primary-link">Ver mis clases</Link><Link href="/explorar">Explorar cursos</Link></div>
      <Rubros rubros={rubros} />
      {gratis.length > 0 && <section className="mt-10"><div className="linea mb-4"><h2>Para empezar gratis</h2></div><GrillaCursos cursos={gratis} /></section>}
    </div>
  );
}

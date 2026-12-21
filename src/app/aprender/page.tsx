import { usuarioActual } from "@/lib/supabase/servidor";
import { redirect } from "next/navigation";
import { Clases, Oficios } from "@/componentes/landing/InicioAcademia";
import Link from "next/link";
export default async function Aprender(){
  if(await usuarioActual())redirect("/mi-aprendizaje");
  return <div className="vista"><h1>Aprender</h1><p>Ingresá para retomar tus clases y ver tus entregas y certificados.</p>
    <div className="acciones"><Link href="/ingresar?siguiente=/mi-aprendizaje" className="primary-link">Ver mis clases</Link><Link href="/explorar">Explorar cursos</Link></div>
    <Clases/><Oficios/>
    <Link className="panel-link" href="/taller?abrir=desafio">Probar el desafío de antes y después</Link>
  </div>
}

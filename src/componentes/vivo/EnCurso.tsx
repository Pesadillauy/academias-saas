import Link from "@/componentes/ui/Enlace";
import {crearClienteServidor} from "@/lib/supabase/servidor";
export async function EnCurso({cursos}:{cursos:string[]}){
 if(!cursos.length)return null;
 const db=await crearClienteServidor();
 const {data}=await db.from("sesiones_vivo").select("id,curso_id,titulo").in("curso_id",cursos).eq("estado","en_curso").eq("proveedor","directo").gt("inicia_en",new Date(new Date().getTime()-3600000).toISOString()).order("inicia_en",{ascending:false});
 return <>{data?.map(s=><Link className="retomar" key={s.id} href={"/aula/"+s.curso_id+"/vivo/"+s.id}><span><small>● EN VIVO</small><strong>{s.titulo}</strong><span>Entrar a la clase</span></span><i>▶</i></Link>)}</>
}

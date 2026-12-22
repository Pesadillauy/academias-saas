import Link from "@/componentes/ui/Enlace";
import {redirect} from "next/navigation";
import {verificar} from "@/acciones/social";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
export const metadata={title:"Verificación profesional"};
export default async function Verificacion({searchParams}:PageProps<"/perfil/editar/verificacion">){
 const db=await crearClienteServidor(),user = await usuarioActual();
 if(!user)redirect("/ingresar?siguiente=/perfil/editar/verificacion");
 const {error}=await searchParams;
 const {data:v}=await db.from("red_verificacion").select("estado,tipo").eq("perfil",user.id).maybeSingle();
 return <section className="vista"><Link href="/perfil">‹ Mi perfil</Link><h1 className="my-5">Verificación profesional</h1>
 {error&&<p role="alert">No pudimos enviar la solicitud. Revisá la referencia y volvé a intentarlo.</p>}
 {v?<p>{v.tipo} · Solicitud {v.estado}</p>:<form action={verificar} className="redForm">
 <label>Tipo de perfil<select name="tipo"><option>Docente</option><option>Empresa</option></select></label>
 <label>Referencia profesional o enlace público<textarea name="respaldo" required maxLength={400} placeholder="Evitá datos privados o documentos personales"/></label>
 <button className="primary-link">Solicitar revisión</button></form>}</section>
}

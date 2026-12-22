import {usuarioActual} from "@/lib/supabase/servidor";
import Link from "@/componentes/ui/Enlace";
const herramientas=["historia","desafio","tomas","guardados","agenda","seguridad","menu"];
export default async function Taller({searchParams}:PageProps<"/taller">){
 const {abrir}=await searchParams;
 const cuenta=await usuarioActual();
 const key=typeof abrir==="string"&&herramientas.includes(abrir)?abrir:"inicio";
 return <section className="taller">
   <div className="linea"><span>Prueba local · Sin publicar en tu cuenta</span><Link href="/taller?abrir=menu">Herramientas</Link></div>
   {cuenta&&<Link className="primary-link" href={key==="tomas"?"/historias?tipo=toma&crear=1":"/historias?crear=1"}>Crear en mi cuenta</Link>}<iframe title="Taller de prueba" key={key} src={"https://academias-prueba-c-21d5.dancingflora32.chatgpt.site/?taller="+key} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"/>
 </section>
}

import Link from "next/link";
import {redirect} from "next/navigation";
import {usuarioActual} from "@/lib/supabase/servidor";
import {Editor} from "@/componentes/red/Editor";
import {Medios} from "@/componentes/red/Medios";
export default async function Historias({searchParams}:PageProps<"/historias">){
 const sp=await searchParams,video=sp.tipo==="toma";
 if(!await usuarioActual())redirect("/ingresar?siguiente="+encodeURIComponent(video?"/historias?tipo=toma":"/historias"));
 const fallos:Record<string,string>={archivo:"Revisá el formato y el tamaño del archivo.",permiso:"Agregá un título y confirmá los permisos.",limite:"No pudimos recibir más archivos. El límite es de diez por día.",enlace:"Usá una dirección HTTPS válida.",video:"Las Tomas requieren un video MP4 o WebM."};
 return <section className="vista"><nav className="redTabs"><Link aria-current={!video?"page":undefined} href="/historias">Historias</Link><Link aria-current={video?"page":undefined} href="/historias?tipo=toma">Tomas</Link></nav>
 <h1>{video?"Tomas":"Historias"}</h1>
 <p>{video?"Compartí videos cortos de tu trabajo.":"Tus historias duran 24 horas desde su aprobación."} Revisamos cada publicación antes de mostrarla.</p>
 {sp.error&&<p role="alert">{fallos[String(sp.error)]||"No se pudo subir. Probá de nuevo."}</p>}
 {sp.enviado&&<p role="status">Recibimos el material. Está pendiente de revisión.</p>}
 <details className="postRed" key={String(video)} open={sp.crear==="1"}><summary>＋ Crear {video?"toma":"historia"}</summary><Editor video={video}/></details>
 <Medios video={video}/></section>
}

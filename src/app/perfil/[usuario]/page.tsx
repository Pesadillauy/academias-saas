import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {crearClienteServidor} from "@/lib/supabase/servidor";
import {relacion} from "@/acciones/red";
import {SELECT_TARJETA,type CursoTarjeta} from "@/lib/tipos";
import {GrillaCursos} from "@/componentes/catalogo/TarjetaCurso";
import {conBase} from "@/lib/rutas";
import {Muro} from "@/componentes/comun/Muro";
export default async function PerfilSocial({params,searchParams}:PageProps<"/perfil/[usuario]">){
 const {usuario}=await params,sp=await searchParams;
 const db=await crearClienteServidor(),{data:{user}}=await db.auth.getUser();
 if(!user)redirect("/ingresar?siguiente="+encodeURIComponent("/perfil/"+usuario));
 const {data:p}=await db.from("perfiles").select("id,usuario,nombre,avatar_url,portada_perfil,bio,oficio,especialidades,ciudad,pais,experiencia,sitio_perfil,texto_sitio").eq(/^[a-f0-9-]{36}$/i.test(usuario)?"id":"usuario",usuario).maybeSingle();
 if(!p||!(await db.rpc("red_visible",{otro:p.id})).data)notFound();
 const mio=p.id===user.id;
 const {data:insignia}=await db.rpc("red_insignia",{persona:p.id});
 const [seguidores,seguidos,estado,cursos]=await Promise.all([
 db.from("red_seguidores").select("actor",{count:"exact",head:true}).eq("destino",p.id),
 db.from("red_seguidores").select("destino",{count:"exact",head:true}).eq("actor",p.id),
 db.from("red_seguidores").select("actor").match({actor:user.id,destino:p.id}).maybeSingle(),
 db.from("cursos").select(SELECT_TARJETA).eq("instructor_id",p.id).eq("estado","publicado")]);
 const ruta="/perfil/"+encodeURIComponent(p.usuario||p.id);
 const foto=(v:unknown)=>typeof v==="string"&&/^https:\/\/[a-z0-9.-]+\//i.test(v)?v:null;
 let link:URL|null=null;
 try{const u=new URL(p.sitio_perfil);if(u.protocol==="https:"&&!u.username&&!u.password)link=u}catch{}
 const lista=cursos.data as unknown as CursoTarjeta[]||[];
 const vista=sp.vista||"trabajos";
 return <section className="vista redSocial">
 <div className="redBanner" style={{backgroundImage:"url("+JSON.stringify(foto(p.portada_perfil)||conBase("/landing/rubros/estetica.jpg"))+")"}}/>
 <div className="redAvatar" style={foto(p.avatar_url)?{backgroundImage:"url("+JSON.stringify(p.avatar_url)+")"}:{}}>{!foto(p.avatar_url)&&p.nombre?.slice(0,1)}</div>
 <h1>{p.nombre||"Miembro"}</h1>{insignia&&<small>✓ {insignia} · Perfil verificado</small>}{p.usuario&&<em>@{p.usuario}</em>}
 <p>{[p.oficio,p.especialidades,p.ciudad,p.pais,p.experiencia!=null?p.experiencia+" años de experiencia":""].filter(Boolean).join(" · ")}</p>
 {p.bio&&<p>{p.bio}</p>}
 {link&&<a href={link.href} target="_blank" rel="noopener noreferrer">{p.texto_sitio||link.hostname} · {link.hostname}</a>}
 <div className="redTabs"><Link href={ruta+"?vista=seguidores"}>{seguidores.count} seguidores</Link><Link href={ruta+"?vista=seguidos"}>{seguidos.count} seguidos</Link><Link href={ruta+"?vista=cursos"}>{lista.length} cursos</Link></div>
 {mio?<Link className="primary-link" href="/perfil/editar">Editar perfil</Link>:<form action={relacion} className="redTabs">
 <input name="destino" type="hidden" value={p.id}/><button name="accion" value={estado.data?"dejar":"seguir"}>{estado.data?"Dejar de seguir":"Seguir"}</button><Link href={"/mensajes?con="+p.id}>Mensajes</Link><button name="accion" value="bloquear">Bloquear</button><button name="accion" value="denunciar">Denunciar perfil</button></form>}
 <nav className="redTabs">{[["trabajos","Trabajos"],["cursos","Cursos y material"],["vivos","Vivos"],...(mio?[["guardados","Guardados"]]:[])].map(([k,t])=><Link key={k} aria-current={vista===k?"page":undefined} href={ruta+"?vista="+k}>{t}</Link>)}</nav>
 {mio&&<Link className="panel-link" href="/mi-aprendizaje">Mi aprendizaje y certificados</Link>}
 {vista==="seguidores"||vista==="seguidos"?<Lista id={p.id} seguidores={vista==="seguidores"}/>:vista==="cursos"?lista.length?<GrillaCursos cursos={lista}/>:<p>Sin cursos publicados todavía.</p>:vista==="vivos"?<Vivos id={p.id}/>:<Muro compacto sp={sp} perfil={p.id} guardados={mio&&vista==="guardados"}/>}
 </section>
}
async function Lista({id,seguidores}:{id:string;seguidores:boolean}){
 const db=await crearClienteServidor();
 const {data}=await db.from("red_seguidores").select("actor,destino").eq(seguidores?"destino":"actor",id);
 if(!data?.length)return <p>Todavía no hay personas en esta lista.</p>;
 const {data:personas}=await db.from("perfiles").select("id,nombre,usuario").in("id",data.map(r=>seguidores?r.actor:r.destino));
 return personas?.map(p=><Link className="panel-link" key={p.id} href={"/perfil/"+(p.usuario||p.id)}>{p.nombre||"Miembro"}</Link>)
}
async function Vivos({id}:{id:string}){
 const db=await crearClienteServidor();
 const {data}=await db.from("sesiones_vivo").select("id,curso_id,titulo,inicia_en,estado").eq("anfitrion_id",id).in("estado",["programada","en_curso"]).order("inicia_en");
 return data?.length?data.map(s=><Link className="panel-link" key={s.id} href={"/aula/"+s.curso_id+"/vivo/"+s.id}>{s.titulo} · {s.estado==="en_curso"?"En vivo":new Date(s.inicia_en).toLocaleDateString("es-UY")}</Link>):<p>Sin clases en vivo programadas.</p>
}

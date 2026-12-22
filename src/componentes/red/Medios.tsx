import Link from "@/componentes/ui/Enlace";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import {moderarMedio,verificar} from "@/acciones/social";
import {Denunciar} from "@/componentes/cuidado/Denunciar";
import {conBase} from "@/lib/rutas";
import {pistas} from "@/lib/pistas";
export async function Medios({revision=false,video=false}:{revision?:boolean;video?:boolean}){
 const db=await crearClienteServidor(),user = await usuarioActual();
 if(!user)return null;
 let consulta=db.from("red_medios").select("id,autor,titulo,tipo,archivo,estado,visible_desde,musica,lugar,enlace,etiqueta,permiso_imagen,perfiles!red_medios_autor_fkey(nombre)").order("creado",{ascending:false});
 if(revision)consulta=consulta.eq("estado","pendiente");
 else{
  consulta=consulta.eq("tipo",video?"toma":"historia");
  consulta=consulta.or("estado.eq.visible,autor.eq."+user.id)
 }
 const {data,error}=await consulta.limit(50);
 if(error)return <p>No se pudo abrir la bandeja.</p>;
 const lista=(data??[]).filter(m=>revision||m.tipo==="toma"||m.estado!=="visible"||Date.parse(m.visible_desde)>new Date().getTime()-86400000);
 const {data:urls}=lista.length?await db.storage.from("red-medios").createSignedUrls(lista.map(m=>m.archivo),240):{data:[]};
 return <div className={lista.length?"medios":undefined}>{!lista.length&&<p>{revision?"No hay historias ni tomas por revisar.":"Todavía no hay publicaciones visibles."}</p>}{lista.map((m,i)=>{
 const url=urls?.[i]?.signedUrl,pista=pistas.find(p=>p.archivo===m.musica);
 return <article className="postRed" id={"medio-"+m.id} key={m.id}>
 <Link href={"/perfil/"+m.autor}>{(m.perfiles as unknown as {nombre:string})?.nombre||"Miembro"} · {m.tipo}</Link>
 {m.estado!=="visible"&&<p>{m.estado==="pendiente"?"Pendiente de revisión":m.estado==="retirado"?"Retirada por no respetar las reglas":"No se aprobó esta publicación"}</p>}
 {revision&&m.permiso_imagen==="menor"&&<p className="solo-vos">Aparece un menor. Quien publicó dice que tiene la autorización de su madre, padre o tutor.</p>}
 {url?m.archivo.endsWith(".webp")?<div className="histPreview" role="img" aria-label={m.titulo} style={{backgroundImage:"url("+JSON.stringify(url)+")"}}><div><strong>{m.titulo}</strong></div></div>:<video src={url} preload="metadata" controls playsInline muted={!!pista}/>:<p>No se pudo cargar el archivo. Actualizá la página.</p>}
 {!m.archivo.endsWith(".webp")&&<p>{m.titulo}</p>}
 {pista&&<><small>♫ {pista.titulo}</small><audio controls preload="none" src={conBase("/laboratorio/"+pista.archivo)}/></>}
 <div className="redTabs">{m.lugar&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(m.lugar)} target="_blank" rel="noopener noreferrer">⌖ {m.lugar}</a>}
 {m.enlace&&<a href={m.enlace} target="_blank" rel="noopener noreferrer">{m.etiqueta||"Ver enlace"} · {new URL(m.enlace).hostname}</a>}</div>
 <form action={moderarMedio} className="redTabs"><input type="hidden" name="id" value={m.id}/>
 {revision&&<><button name="op" value="aprobar">Aprobar</button><button name="op" value="rechazar">Rechazar</button></>}{user.id===m.autor&&<button name="op" value="borrar">Eliminar</button>}</form>
 {user.id!==m.autor&&!revision&&<Denunciar className="enlace-denunciar" tipo="medio" id={m.id} persona={{id:m.autor,nombre:(m.perfiles as unknown as {nombre:string})?.nombre||"Miembro"}}/>}
 </article>
 })}</div>
}
export async function Verificaciones(){
 const db=await crearClienteServidor();
 const user = await usuarioActual();
 const {data}=await db.from("red_verificacion").select("perfil,tipo,respaldo,estado").in("estado",["pendiente","aprobada"]);
 return data?.map(v=><form key={v.perfil} action={verificar} className="redTabs"><input type="hidden" name="perfil" value={v.perfil}/><Link href={"/perfil/"+v.perfil}>{v.tipo} · {v.estado}</Link><p className="break-all">{v.respaldo}</p>{v.perfil===user?.id?<small>Es tu propia solicitud: la tiene que revisar otro administrador.</small>:<>{v.estado==="pendiente"&&<button name="estado" value="aprobada">Verificar</button>}<button name="estado" value="rechazada">{v.estado==="pendiente"?"Rechazar":"Revocar"}</button></>}</form>)
}

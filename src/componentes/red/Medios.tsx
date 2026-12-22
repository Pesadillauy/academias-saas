import Link from "next/link";
import {crearClienteServidor} from "@/lib/supabase/servidor";
import {moderarMedio,verificar} from "@/acciones/social";
import {relacion} from "@/acciones/red";
import {conBase} from "@/lib/rutas";
import pistas from "@/app/laboratorio/temas.json";
export async function Medios({revision=false,video=false,inicio=false}:{revision?:boolean;video?:boolean;inicio?:boolean}){
 const db=await crearClienteServidor(),{data:{user}}=await db.auth.getUser();
 if(!user)return null;
 let consulta=db.from("red_medios").select("id,autor,titulo,tipo,archivo,estado,visible_desde,musica,lugar,enlace,etiqueta,perfiles(nombre)").order("creado",{ascending:false});
 if(revision)consulta=consulta.eq("estado","pendiente");
 else{
  if(inicio)consulta=consulta.eq("estado","visible");
  else consulta=consulta.eq("tipo",video?"toma":"historia");
  consulta=consulta.or("estado.eq.visible,autor.eq."+user.id)
 }
 const {data,error}=await consulta.limit(inicio?15:50);
 if(error)return inicio?null:<p>No se pudo abrir la bandeja.</p>;
 const lista=(data??[]).filter(m=>revision||m.tipo==="toma"||m.estado!=="visible"||Date.parse(m.visible_desde)>new Date().getTime()-86400000);
 if(inicio)return lista.length?<nav className="redTabs">{lista.map(m=><Link href={"/historias?tipo="+m.tipo+"#medio-"+m.id} key={m.id}>{m.tipo==="toma"?"▶":"◉"} {(m.perfiles as unknown as {nombre:string})?.nombre||"Miembro"}</Link>)}</nav>:null;
 const {data:urls}=lista.length?await db.storage.from("red-medios").createSignedUrls(lista.map(m=>m.archivo),240):{data:[]};
 return <div>{!lista.length&&<p>{revision?"Sin publicaciones pendientes.":"Todavía no hay publicaciones visibles."}</p>}{lista.map((m,i)=>{
 const url=urls?.[i]?.signedUrl,pista=pistas.find(p=>p.archivo===m.musica);
 return <article className="postRed" id={"medio-"+m.id} key={m.id}>
 <Link href={"/perfil/"+m.autor}>{(m.perfiles as unknown as {nombre:string})?.nombre||"Miembro"} · {m.tipo}</Link>
 {m.estado!=="visible"&&<p>{m.estado==="pendiente"?"Pendiente de revisión":"No se aprobó esta publicación"}</p>}
 {url?m.archivo.endsWith(".webp")?<div className="histPreview" role="img" aria-label={m.titulo} style={{backgroundImage:"url("+JSON.stringify(url)+")"}}><div><strong>{m.titulo}</strong></div></div>:<video src={url} preload="metadata" controls playsInline muted={!!pista}/>:<p>No se pudo cargar el archivo. Actualizá la página.</p>}
 {!m.archivo.endsWith(".webp")&&<p>{m.titulo}</p>}
 {pista&&<><small>♫ {pista.titulo}</small><audio controls preload="none" src={conBase("/laboratorio/"+pista.archivo)}/></>}
 <div className="redTabs">{m.lugar&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(m.lugar)} target="_blank" rel="noopener noreferrer">⌖ {m.lugar}</a>}
 {m.enlace&&<a href={m.enlace} target="_blank" rel="noopener noreferrer">{m.etiqueta||"Ver enlace"} · {new URL(m.enlace).hostname}</a>}</div>
 <form action={moderarMedio} className="redTabs"><input type="hidden" name="id" value={m.id}/>
 {user.id===m.autor?<button name="op" value="borrar">Eliminar</button>:revision&&<><button name="op" value="aprobar">Aprobar</button><button name="op" value="rechazar">Rechazar</button></>}</form>
 {user.id!==m.autor&&!revision&&<form action={relacion}><input type="hidden" name="destino" value={m.autor}/><input type="hidden" name="motivo" value={"Revisar "+m.tipo+" "+m.id}/><button name="accion" value="denunciar">Denunciar</button></form>}
 </article>
 })}</div>
}
export async function Verificaciones(){
 const db=await crearClienteServidor();
 const {data}=await db.from("red_verificacion").select("perfil,tipo,respaldo,estado").in("estado",["pendiente","aprobada"]);
 return data?.map(v=><form key={v.perfil} action={verificar} className="redTabs"><input type="hidden" name="perfil" value={v.perfil}/><Link href={"/perfil/"+v.perfil}>{v.tipo} · {v.estado}</Link><p className="break-all">{v.respaldo}</p>{v.estado==="pendiente"&&<button name="estado" value="aprobada">Verificar</button>}<button name="estado" value="rechazada">{v.estado==="pendiente"?"Rechazar":"Revocar"}</button></form>)
}

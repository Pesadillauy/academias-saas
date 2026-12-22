"use server";
import { revalidatePath } from "next/cache";
import {redirect} from "next/navigation";
import {leerEstilo} from "@/dominio/estilo";
import {rutasFotos} from "@/lib/trabajos";
import {despacharAvisos} from "@/servicios/avisos";
import {subirImagen} from "@/servicios/imagenes";
import {borrarFotos,leerFormularioRedes} from "@/servicios/perfil-publico";
import {crearClienteServidor} from "@/lib/supabase/servidor";
import {crearClienteAdmin} from "@/lib/supabase/admin";

async function cuenta(){
 const db=await crearClienteServidor();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect("/ingresar?siguiente=/perfil");
 return {db,actor:user.id}
}
export async function editarPerfil(f:FormData){
 const {db,actor}=await cuenta();
 const campo=(k:string,max:number)=>String(f.get(k)??"").trim().slice(0,max);
 const usuario=campo("usuario",31).toLowerCase(),nombre=campo("nombre",80);
 if(!nombre||!/^[a-z0-9_][a-z0-9_.]{2,29}$/.test(usuario)||usuario==="editar"||/^[a-f0-9]{8}-/.test(usuario))redirect("/perfil/editar?error=usuario");
 const cambios:Record<string,string|number|null>={usuario,nombre,ciudad:campo("ciudad",70),oficio:campo("oficio",90),bio:campo("bio",600),especialidades:campo("especialidades",150),experiencia:campo("experiencia",2)?Number(campo("experiencia",2)):null};
 for(const k of ["avatar_url","portada_perfil"]){
  const archivo=f.get(k);
  if(!(archivo instanceof File)||!archivo.size)continue;
  const url=await subirImagen(db,actor,k,archivo,k==="avatar_url"?{ancho:360,alto:360}:{ancho:1440,alto:500});
  if(!url)redirect("/perfil/editar?error=foto");
  cambios[k]=url;
 }
 const {error}=await db.from("perfiles").update(cambios).eq("id",actor).select("id").single();
 if(error)redirect("/perfil/editar?error="+(error.code==="23505"?"ocupado":"guardar"));
 revalidatePath("/","layout");
 redirect("/perfil/"+usuario)
}
export async function editarEstilo(f:FormData){
 const {db,actor}=await cuenta();
 const estilo=f.get("op")==="quitar"?null:leerEstilo(f);
 const {data,error}=await db.from("perfiles").update({estilo}).eq("id",actor).select("usuario").single();
 if(error)redirect("/perfil/editar/estilo?error=1");
 revalidatePath("/","layout");
 redirect("/perfil/"+(data.usuario||actor))
}
export async function guardarRedesPerfil(f:FormData){
 const {db,actor}=await cuenta();
 const volver=(m:string)=>redirect("/perfil/editar/redes?error="+encodeURIComponent(m));
 const {data:antes,error:sinColumna}=await db.from("perfiles").select("local_fisico").eq("id",actor).single();
 if(sinColumna)return volver("Todavía no se puede guardar. Volvé a intentarlo en unos minutos.");
 const r=await leerFormularioRedes(db,actor,f,antes.local_fisico);
 if("error" in r)return volver(r.error);
 // La página propia ya tenía su columna: se sigue guardando ahí.
 const {sitio,...redes}=r.redes;
 const {data,error}=await db.from("perfiles").update({redes,local_fisico:r.local,sitio_perfil:sitio??"",texto_sitio:String(f.get("etiqueta")??"").trim().slice(0,48)}).eq("id",actor).select("usuario").single();
 if(error)return volver("No pudimos guardar los cambios. Volvé a intentarlo.");
 await borrarFotos(db,actor,r.sobrantes);
 revalidatePath("/","layout");
 redirect("/perfil/"+(data.usuario||actor))
}
export async function relacion(f:FormData){
 const {db,actor}=await cuenta();
 const op=f.get("accion"),destino=String(f.get("destino")),trabajo=String(f.get("trabajo")||"");
 const fallo=()=>redirect("/perfil?error=red");
 if(!/^[a-f0-9-]{36}$/.test(destino))return fallo();
 const par={actor,destino};
 const r=op==="seguir"?await db.from("red_seguidores").insert(par):
 op==="dejar"?await db.from("red_seguidores").delete().match(par):
 op==="bloquear"?await db.from("red_bloqueos").insert(par):
 op==="desbloquear"?await db.from("red_bloqueos").delete().match(par):
 op==="guardar"?await db.from("red_guardados").insert({actor,trabajo}):
 op==="quitar"?await db.from("red_guardados").delete().match({actor,trabajo}):
 op==="denunciar"?await db.from("red_avisos").insert({destino,trabajo:trabajo||null,motivo:String(f.get("motivo")||"Revisión de contenido").slice(0,400)}):null;
 if(!r||(r.error&&r.error.code!=="23505"))return fallo();
 if(op==="seguir")despacharAvisos();
 revalidatePath("/","layout");
 if(op==="bloquear")redirect("/perfil");
 if(op==="denunciar")redirect("/perfil?aviso=recibido")
}
export async function resolverAviso(f:FormData){
 const {db}=await cuenta();
 if(!(await db.rpc("es_admin")).data)redirect("/");
 const id=String(f.get("id"));
 const {data}=await db.from("red_avisos").select("trabajo,destino").eq("id",id).single();
 if(!data)return;
 if(f.get("retirar")&&data.trabajo){
  const admin=crearClienteAdmin();
  const {data:t,error}=await admin.from("trabajos").delete().match({id:data.trabajo,autor:data.destino}).select("fotos").single();
  if(error)throw Error("No se pudo retirar la publicación");
  await admin.storage.from("trabajos").remove(rutasFotos(data.destino,data.trabajo,t.fotos))
 }else await db.from("red_avisos").update({resuelto:true}).eq("id",id);
 revalidatePath("/","layout")
}

"use server";
import { revalidatePath } from "next/cache";
import {redirect} from "next/navigation";
import sharp from "sharp";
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
 const sitio_perfil=campo("sitio",500);
 if(!nombre||!/^[a-z0-9_][a-z0-9_.]{2,29}$/.test(usuario)||usuario==="editar"||/^[a-f0-9]{8}-/.test(usuario))redirect("/perfil/editar?error=usuario");
 if(sitio_perfil&&!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s\\]*)?$/i.test(sitio_perfil))redirect("/perfil/editar?error=enlace");
 const cambios:Record<string,string|number|null>={usuario,nombre,ciudad:campo("ciudad",70),oficio:campo("oficio",90),bio:campo("bio",600),especialidades:campo("especialidades",150),experiencia:campo("experiencia",2)?Number(campo("experiencia",2)):null,sitio_perfil,texto_sitio:campo("etiqueta",48)};
 for(const k of ["avatar_url","portada_perfil"]){
  const archivo=f.get(k);
  if(!(archivo instanceof File)||!archivo.size)continue;
  if(archivo.size>5000000||!["image/jpeg","image/png","image/webp"].includes(archivo.type))redirect("/perfil/editar?error=foto");
  const img=await sharp(Buffer.from(await archivo.arrayBuffer()),{limitInputPixels:35000000}).rotate().resize(k==="avatar_url"?360:1440,k==="avatar_url"?360:500).webp().toBuffer().catch(()=>null);
  if(!img)redirect("/perfil/editar?error=foto");
  const path=actor+"/"+k+"-"+crypto.randomUUID()+".webp";
  const store=db.storage.from("publico");
  if((await store.upload(path,img,{contentType:"image/webp"})).error)redirect("/perfil/editar?error=foto");
  cambios[k]=store.getPublicUrl(path).data.publicUrl;
 }
 const {error}=await db.from("perfiles").update(cambios).eq("id",actor).select("id").single();
 if(error)redirect("/perfil/editar?error="+(error.code==="23505"?"ocupado":"guardar"));
 revalidatePath("/","layout");
 redirect("/perfil/"+usuario)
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
  const {error}=await admin.from("trabajos").delete().match({id:data.trabajo,autor:data.destino}).select("id").single();
  if(error)throw Error("No se pudo retirar la publicación");
  await admin.storage.from("trabajos").remove([data.destino+"/"+data.trabajo+".webp"])
 }else await db.from("red_avisos").update({resuelto:true}).eq("id",id);
 revalidatePath("/","layout")
}

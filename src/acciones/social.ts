"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import sharp from "sharp";
import pistas from "@/app/laboratorio/temas.json";
import {crearClienteServidor} from "@/lib/supabase/servidor";
import {crearClienteAdmin} from "@/lib/supabase/admin";

async function sesion(){
 const db=await crearClienteServidor(),{data:{user}}=await db.auth.getUser();
 if(!user)redirect("/ingresar");
 return {db,user}
}
export async function mensaje(f:FormData){
 const {db,user}=await sesion();
 const receptor=String(f.get("otro")),op=f.get("op");
 if(!/^[0-9a-f-]{36}$/i.test(receptor)||receptor===user.id)redirect("/mensajes");
 const ruta="/mensajes?con="+receptor;
 const r=op==="pedir"?await db.from("red_permisos").insert({receptor}):
 op==="aceptado"||op==="rechazado"?await db.from("red_permisos").update({estado:op}).match({emisor:receptor,receptor:user.id}).select().single():
 op==="enviar"?await db.from("red_mensajes").insert({receptor,texto:String(f.get("texto")||"").trim()}):null;
 if(!r||r.error)redirect(ruta+"&error=1");
 revalidatePath("/mensajes")
}
export async function verificar(f:FormData){
 const {db}=await sesion(),op=f.get("estado");
 if(op==="aprobada"||op==="rechazada"){
  const {error}=await db.from("red_verificacion").update({estado:op}).eq("perfil",String(f.get("perfil"))).select().single();
  if(error)throw Error("No se pudo actualizar la verificación");
 }else{
  const respaldo=String(f.get("respaldo")||"").trim();
  if(!respaldo||respaldo.length>400)redirect("/mensajes?error=1");
  const {error}=await db.from("red_verificacion").insert({tipo:f.get("tipo"),respaldo});
  if(error)redirect("/mensajes?error=1")
 }
 revalidatePath("/","layout")
}
export async function subirMedio(f:FormData){
 const {db,user}=await sesion();
 const file=f.get("archivo"),tipo=f.get("tipo")==="toma"?"toma":"historia";
 const fallo=(e:string):never=>redirect("/historias?error="+e);
 if(!(file instanceof File)||file.size<=0||file.size>5242880)return fallo("archivo");
 const data=Buffer.from(await file.arrayBuffer());
 const mp4=file.type==="video/mp4"&&data.toString("ascii",4,8)==="ftyp";
 const webm=file.type==="video/webm"&&data.subarray(0,4).toString("hex")==="1a45dfa3";
 const video=mp4||webm;
 if(tipo==="toma"&&!video)return fallo("video");
 const img=video?data:await sharp(data,{limitInputPixels:30000000}).rotate().resize(1080,1920,{fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer().catch(()=>null);
 if(!img)return fallo("archivo");
 const campo=(k:string,n:number)=>String(f.get(k)||"").trim().slice(0,n);
 const enlace=campo("enlace",500),titulo=campo("titulo",140);
 if(enlace&&!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s\\]*)?$/i.test(enlace))return fallo("enlace");
 if(enlace){try{new URL(enlace)}catch{return fallo("enlace")}}
 if(!titulo||!f.get("permiso"))return fallo("permiso");
 const {count,error}=await db.from("red_medios").select("id",{count:"exact",head:true}).eq("autor",user.id).gte("creado",new Date(Date.now()-86400000).toISOString());
 if(error||count===null||count>=10)return fallo("limite");
 const musica=pistas.find(p=>p.archivo===f.get("musica"))?.archivo||null;
 const admin=crearClienteAdmin(),bucket=admin.storage.from("red-medios");
 const archivo=user.id+"/"+crypto.randomUUID()+(mp4?".mp4":webm?".webm":".webp");
 if((await bucket.upload(archivo,img,{contentType:video?file.type:"image/webp"})).error)return fallo("subida");
 const r=await admin.from("red_medios").insert({autor:user.id,archivo,tipo,titulo,musica,lugar:campo("lugar",100),enlace,etiqueta:campo("etiqueta",48),seguidores:f.get("publico")!=="comunidad"});
 if(r.error){await bucket.remove([archivo]);return fallo("subida")}
 revalidatePath("/","layout");redirect("/historias?enviado=1")
}
export async function moderarMedio(f:FormData){
 const {db,user}=await sesion();
 const id=String(f.get("id")),op=f.get("op");
 const {data:m}=await db.from("red_medios").select("autor,archivo").eq("id",id).single();
 if(!m)return;
 const admin=crearClienteAdmin();
 if(op==="borrar"&&(m.autor===user.id||(await db.rpc("es_admin")).data)){
 const {error}=await admin.from("red_medios").delete().eq("id",id).eq("autor",user.id);
 if(!error)await admin.storage.from("red-medios").remove([m.archivo])
 }else if((await db.rpc("es_admin")).data&&m.autor!==user.id){
 const ok=op==="aprobar";
 const {error}=await admin.from("red_medios").update({estado:ok?"visible":"rechazado",visible_desde:ok?new Date().toISOString():null}).eq("id",id).eq("estado","pendiente").select().single();
 if(error)throw Error("La publicación ya cambió de estado.")
 }
 revalidatePath("/","layout")
}

"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {crearClienteServidor} from "@/lib/supabase/servidor";
import {despacharAvisos} from "@/servicios/avisos";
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
 op==="aceptado"||op==="rechazado"?await db.from("red_permisos").update({estado:op}).match({emisor:receptor,receptor:user.id}).select().single():null;
 if(!r||r.error)redirect(ruta+"&error=1");
 despacharAvisos();
 revalidatePath("/mensajes")
}
export async function verificar(f:FormData){
 const {db}=await sesion(),op=f.get("estado");
 if(op==="aprobada"||op==="rechazada"){
  const {error}=await db.from("red_verificacion").update({estado:op}).eq("perfil",String(f.get("perfil"))).select().single();
  if(error)throw Error("No se pudo actualizar la verificación");
 }else{
  const respaldo=String(f.get("respaldo")||"").trim();
  if(!respaldo||respaldo.length>400)redirect("/perfil/editar/verificacion?error=1");
  const {error}=await db.from("red_verificacion").insert({tipo:f.get("tipo"),respaldo});
  if(error)redirect("/perfil/editar/verificacion?error=1")
 }
 revalidatePath("/","layout")
}
export async function moderarMedio(f:FormData){
 const {db,user}=await sesion();
 const id=String(f.get("id")),op=f.get("op");
 const {data:m}=await db.from("red_medios").select("autor,archivo").eq("id",id).single();
 if(!m)return;
 const admin=crearClienteAdmin();
 if(op==="borrar"&&(m.autor===user.id||(await db.rpc("es_admin")).data)){
 const {error}=await admin.from("red_medios").delete().eq("id",id);
 if(!error)await admin.storage.from("red-medios").remove([m.archivo])
 }else if((await db.rpc("es_admin")).data){
 const ok=op==="aprobar";
 const {error}=await admin.from("red_medios").update({estado:ok?"visible":"rechazado",visible_desde:ok?new Date().toISOString():null}).eq("id",id).eq("estado","pendiente").select().single();
 if(error)throw Error("La publicación ya cambió de estado.")
 }
 revalidatePath("/","layout")
}

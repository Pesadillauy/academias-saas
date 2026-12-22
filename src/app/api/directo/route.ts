import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { contextoConAcademia } from "@/componentes/creador/contexto";

export const runtime = "nodejs";
const id=z.string().uuid();
const payload=z.discriminatedUnion("op",[
  z.object({op:z.literal("chat"),sesion:id,texto:z.string().trim().min(1).max(280).optional(),fijar:id.optional(),quitar:id.optional()}),
  z.object({op:z.literal("iniciar"), academia:id, curso:id, titulo:z.string().trim().min(3).max(90)}),
  z.object({op:z.literal("esperar"), sesion:id}),
  z.object({op:z.literal("fin"), sesion:id}),
  z.object({op:z.literal("expulsar"),sesion:id,cliente:id}),
  z.object({op:z.literal("salir"), sesion:id, cliente:id}),
  z.object({op:z.literal("ver"), sesion:id, cliente:id, oferta:z.string().max(48000).optional()}),
  z.object({op:z.literal("respuesta"), sesion:id, cliente:id, respuesta:z.string().max(48000)}),
]);
type Invitado={usuario:string; oferta:string; respuesta?:string; visto:number; aviso?:()=>void};
type Mensaje={id:string;nombre:string;texto:string;fijada:boolean};
type Sala={mensajes?:Mensaje[];ultimo?:Map<string,number>;curso:string; docente:string; hasta:number; cupos:number; visto:number; clientes:Map<string,Invitado>; aviso?:()=>void};
// Solo señalización efímera. No se guardan paquetes multimedia ni SDP en la base.
const salas=new Map<string,Sala>();
const iniciando=new Set<string>();
const error=(mensaje:string,status=400)=>Response.json({mensaje},{status});
// `fin` le indica al alumno que la clase terminó (y no que falló su conexión).
const terminada=(mensaje="La clase terminó.")=>Response.json({mensaje,fin:true},{status:410});
function pausa(obj:{aviso?:()=>void}){
  return new Promise<void>(resolve=>{
    obj.aviso?.();
    const despertar=()=>{clearTimeout(timer);obj.aviso=undefined;resolve()};
    const timer=setTimeout(despertar,9500);
    obj.aviso=despertar;
  });
}
function retirar(s:Sala,clave:string){
  s.clientes.get(clave)?.aviso?.();s.clientes.delete(clave);s.aviso?.();
}
async function cerrar(sesion:string,s:Sala){
  if(salas.get(sesion)!==s)return;
  salas.delete(sesion);s.aviso?.();
  for(const c of s.clientes.values())c.aviso?.();
  await crearClienteAdmin().from("sesiones_vivo").update({estado:"finalizada"})
    .eq("id",sesion).eq("proveedor","directo").eq("anfitrion_id",s.docente).eq("estado","en_curso");
}
function vigilar(sesion:string,s:Sala){
  const reloj=setInterval(()=>{
    const ahora=Date.now();
    if(salas.get(sesion)!==s){clearInterval(reloj);return}
    if(ahora>s.hasta||ahora-s.visto>48000){clearInterval(reloj);void cerrar(sesion,s);return}
    for(const [clave,c] of s.clientes)if(ahora-c.visto>40000)retirar(s,clave);
  },5000);
  reloj.unref();
}
export async function POST(req:Request){
  if(req.headers.get("x-academias")!=="directo"||!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length"))>64000)return error("Solicitud inválida.");
  const parsed=payload.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return error("Revisá el curso y el título de tu clase.");
  const d=parsed.data;
  if(d.op==="iniciar"){
    const {supabase,usuario,academia}=await contextoConAcademia(d.academia);
    if(academia.id!==d.academia||!["propietario","instructor"].includes(academia.rol))return error("Necesitás permiso docente.",403);
    const cupos=Math.min(4,academia.plan.max_participantes_vivo-1);
    if(!(cupos>0))return error("El plan no ofrece lugares para alumnos.",403);
    if(iniciando.has(usuario.id)||Array.from(salas.values()).some(s=>s.docente===usuario.id))return error("Ya hay una clase iniciada. Cerrala o esperá un minuto para volver a empezar.",409);
    iniciando.add(usuario.id);
    try{
      const {data:curso}=await supabase.from("cursos").select("id").eq("id",d.curso).eq("academia_id",academia.id).eq("estado","publicado").maybeSingle();
      if(!curso)return error("Elegí un curso publicado de tu academia.",403);
      const {data:sesion,error:fallo}=await supabase.from("sesiones_vivo").insert({
        academia_id:academia.id,curso_id:curso.id,anfitrion_id:usuario.id,titulo:d.titulo,
        inicia_en:new Date().toISOString(),duracion_min:60,capacidad:cupos+1,estado:"en_curso",proveedor:"directo",grabar:false
      }).select("id").single();
      if(!sesion||fallo)return error("No se pudo abrir la clase. Revisá tus permisos.",409);
      const s:Sala={curso:d.curso,docente:usuario.id,visto:Date.now(),hasta:Date.now()+3600000,cupos,clientes:new Map()};
      salas.set(sesion.id,s);vigilar(sesion.id,s);
      return Response.json({sesion:sesion.id});
    }finally{iniciando.delete(usuario.id)}
  }
  const db=await crearClienteServidor();
  const {data:{user}}=await db.auth.getUser();
  if(!user)return error("Volvé a iniciar sesión.",401);
  const s=salas.get(d.sesion);
  if(!s||s.hasta<=Date.now())return terminada("La clase terminó o se interrumpió.");
  const docente=s.docente===user.id;
  if(d.op==="fin"){
    if(!docente)return error("Solo el anfitrión puede finalizar.",403);
    await cerrar(d.sesion,s);return Response.json({ok:true});
  }
  const {data:puede}=await db.rpc(docente?"es_staff_curso":"tiene_acceso_curso",{p_curso:s.curso});
  if(!puede){
    if(docente)await cerrar(d.sesion,s);
    else for(const [clave,c] of s.clientes)if(c.usuario===user.id)retirar(s,clave);
    return error("No tenés acceso a esta clase.",403);
  }
  if(salas.get(d.sesion)!==s)return error("Clase finalizada.",410);
  if(d.op==="chat"){
    if(!docente&&!Array.from(s.clientes.values()).some(c=>c.usuario===user.id))return error("Entrá a la clase para participar.",403);
    if(!docente&&(d.fijar||d.quitar))return error("Solo el docente modera el chat.",403);
    const mensajes=s.mensajes??=[];
    if(d.texto){
      const ultimo=s.ultimo??=new Map<string,number>();
      if(Date.now()-(ultimo.get(user.id)??0)<2500)return error("Esperá un momento antes de enviar otra pregunta.",429);
      ultimo.set(user.id,Date.now());
      const alias=docente?"Docente":"Alumno "+(Array.from(ultimo.keys()).filter(x=>x!==s.docente).indexOf(user.id)+1);
      mensajes.push({id:crypto.randomUUID(),texto:d.texto,nombre:alias,fijada:false});
      if(mensajes.length>60)mensajes.splice(mensajes.findIndex(m=>!m.fijada),1)
    }
    if(d.fijar)for(const m of mensajes)m.fijada=m.id===d.fijar&&!m.fijada;
    if(d.quitar)s.mensajes=mensajes.filter(m=>m.id!==d.quitar);
    return Response.json({mensajes:s.mensajes});
  }
  if(docente){
    s.visto=Date.now();
    if(d.op==="expulsar"){retirar(s,d.cliente);return Response.json({ok:true})}
    if(d.op==="respuesta"){
      const c=s.clientes.get(d.cliente);
      if(c){c.respuesta=d.respuesta;c.aviso?.()}
      return Response.json({ok:true});
    }
    if(d.op!=="esperar")return error("Usá el panel del docente.",403);
    if(!Array.from(s.clientes.values()).some(c=>!c.respuesta))await pausa(s);
    if(!salas.has(d.sesion))return error("Clase finalizada.",410);
    return Response.json({lista:Array.from(s.clientes,([cliente,c])=>({cliente,oferta:c.respuesta?undefined:c.oferta}))});
  }
  if(d.op!=="ver"&&d.op!=="salir")return error("Acción exclusiva del docente.",403);
  let c=s.clientes.get(d.cliente);
  if(c&&c.usuario!==user.id)return error("Acceso denegado.",403);
  if(d.op==="salir"){if(c)retirar(s,d.cliente);return Response.json({ok:true})}
  if(!c){
    if(!d.oferta)return error("Volvé a entrar a la clase.",410);
    for(const [k,v] of s.clientes)if(v.usuario===user.id)retirar(s,k);
    if(s.clientes.size>=s.cupos)return error("La sala está completa.",409);
    c={oferta:d.oferta,usuario:user.id,visto:Date.now()};s.clientes.set(d.cliente,c);s.aviso?.();
  }
  c.visto=Date.now();
  if(!d.oferta||!c.respuesta)await pausa(c);
  if(!salas.has(d.sesion))return terminada();
  if(!s.clientes.has(d.cliente))return error("La conexión terminó.",410);
  return Response.json({respuesta:d.oferta?c.respuesta:undefined});
}

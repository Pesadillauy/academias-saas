import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { contextoConAcademia } from "@/componentes/creador/contexto";
import { adaptadorReparto, hayReparto } from "@/adaptadores/reparto";
import { CAPACIDAD_DIRECTO } from "@/dominio/planes/limites";
import { sumarAsistencia } from "@/servicios/vivo";

export const runtime = "nodejs";
const id=z.string().uuid();
const payload=z.discriminatedUnion("op",[
  z.object({op:z.literal("chat"),sesion:id,texto:z.string().trim().min(1).max(280).optional(),fijar:id.optional(),quitar:id.optional()}),
  z.object({op:z.literal("iniciar"), academia:id, curso:id, titulo:z.string().trim().min(3).max(90), programada:id.optional()}),
  z.object({op:z.literal("esperar"), sesion:id}),
  z.object({op:z.literal("fin"), sesion:id}),
  z.object({op:z.literal("expulsar"),sesion:id,cliente:id}),
  z.object({op:z.literal("salir"), sesion:id, cliente:id}),
  z.object({op:z.literal("ver"), sesion:id, cliente:id, oferta:z.string().max(48000).optional(), conectado:z.boolean().optional()}),
  // Con reparto: el docente publica una sola vez y cada alumno recibe del proveedor.
  z.object({op:z.literal("publicar"), sesion:id, oferta:z.string().max(48000), pistas:z.array(z.object({mid:z.string().max(16),nombre:z.enum(["video","audio"])})).min(1).max(2)}),
  z.object({op:z.literal("alaire"), sesion:id, emision:z.string().max(128)}),
  z.object({op:z.literal("recibir"), sesion:id, cliente:id}),
  z.object({op:z.literal("aceptar"), sesion:id, cliente:id, respuesta:z.string().max(48000)}),
  z.object({op:z.literal("respuesta"), sesion:id, cliente:id, respuesta:z.string().max(48000)}),
]);
type Invitado={recepcion?:string; usuario:string; oferta:string; respuesta?:string; visto:number; anotado:number; aviso?:()=>void};
type Mensaje={id:string;nombre:string;texto:string;fijada:boolean};
type Sala={/** Lo que se está transmitiendo y lo que el docente está por poner al aire. */emision?:string;porSalir?:string;mensajes?:Mensaje[];ultimo?:Map<string,number>;curso:string; docente:string; hasta:number; cupos:number; visto:number; clientes:Map<string,Invitado>; aviso?:()=>void};
// Solo señalización efímera. No se guardan paquetes multimedia ni SDP en la base.
// Si el servidor se reinicia, la sala se rearma sola con la fila de la clase y el aviso de cada persona.
const salas=new Map<string,Sala>();
const cerradas=new Set<string>();
const DURACION=3600000, SIN_DOCENTE=120000, SIN_ALUMNO=40000, MAXIMO=hayReparto?Infinity:CAPACIDAD_DIRECTO-1;
const iniciando=new Set<string>();
const error=(mensaje:string,status=400)=>Response.json({mensaje},{status});
// `fin` le indica al alumno que la clase terminó (y no que falló su conexión).
// Falla nuestra o de la base, no de la persona: la pantalla vuelve a probar sola.
const reintentar=()=>error("No pudimos conectar. Probamos de nuevo…",503);
const falla=(e:unknown)=>{console.error("[vivo] reparto",e instanceof Error?e.message:e);return reintentar()};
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
  cerradas.add(sesion);salas.delete(sesion);s.aviso?.();
  for(const c of s.clientes.values())c.aviso?.();
  await crearClienteAdmin().from("sesiones_vivo").update({estado:"finalizada"})
    .eq("id",sesion).eq("proveedor","directo").eq("anfitrion_id",s.docente).eq("estado","en_curso");
}
function vigilar(sesion:string,s:Sala){
  const reloj=setInterval(()=>{
    const ahora=Date.now();
    if(salas.get(sesion)!==s){clearInterval(reloj);return}
    if(ahora>s.hasta||ahora-s.visto>SIN_DOCENTE){clearInterval(reloj);void cerrar(sesion,s);return}
    for(const [clave,c] of s.clientes)if(ahora-c.visto>SIN_ALUMNO)retirar(s,clave);
  },5000);
  reloj.unref();
}
function abrir(sesion:string,datos:Pick<Sala,"curso"|"docente"|"hasta"|"cupos"|"emision">){
  const s:Sala={...datos,visto:Date.now(),clientes:new Map()};
  salas.set(sesion,s);vigilar(sesion,s);
  return s;
}
/** La sala en memoria o, si el servidor se reinició en plena clase, una nueva armada desde la base. */
async function buscar(sesion:string){
  const viva=salas.get(sesion);
  if(viva||cerradas.has(sesion))return viva;
  const {data:f,error:fallo}=await crearClienteAdmin().from("sesiones_vivo").select("curso_id,anfitrion_id,inicia_en,capacidad,sala_id_externo")
    .eq("id",sesion).eq("proveedor","directo").eq("estado","en_curso").maybeSingle();
  if(fallo)throw fallo;
  // Mientras se leía la base, otra persona pudo rearmarla o cerrarla.
  if(!f||salas.has(sesion)||cerradas.has(sesion))return salas.get(sesion);
  const hasta=Date.parse(f.inicia_en)+DURACION;
  if(hasta<=Date.now())return;
  return abrir(sesion,{curso:f.curso_id,docente:f.anfitrion_id,hasta,cupos:Math.min(MAXIMO,f.capacidad-1),emision:f.sala_id_externo??undefined});
}
/** La base no respondió: nadie pierde su lugar por eso. */
function perdonar(s:Sala){
  s.visto=Date.now();
  for(const c of s.clientes.values())c.visto=s.visto;
  return reintentar();
}
export async function POST(req:Request){
  if(req.headers.get("x-academias")!=="directo"||!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length"))>64000)return error("Solicitud inválida.");
  const parsed=payload.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return error("Revisá el curso y el título de tu clase.");
  const d=parsed.data;
  if(d.op==="iniciar"){
    const {supabase,usuario,academia}=await contextoConAcademia(d.academia);
    if(academia.id!==d.academia||!["propietario","instructor"].includes(academia.rol))return error("Necesitás permiso docente.",403);
    const cupos=Math.min(MAXIMO,academia.plan.max_participantes_vivo-1);
    if(!(cupos>0))return error("El plan no ofrece lugares para alumnos.",403);
    // Una clase propia que quedó colgada (se cerró el navegador, se apagó el celular) no impide empezar otra.
    for(const [clave,s] of salas)if(s.docente===usuario.id&&Date.now()-s.visto>25000)await cerrar(clave,s);
    if(iniciando.has(usuario.id)||Array.from(salas.values()).some(s=>s.docente===usuario.id))return error("Ya hay una clase iniciada. Cerrala o esperá un minuto para volver a empezar.",409);
    iniciando.add(usuario.id);
    try{
      const {data:curso}=await supabase.from("cursos").select("id").eq("id",d.curso).eq("academia_id",academia.id).eq("estado","publicado").maybeSingle();
      if(!curso)return error("Elegí un curso publicado de tu academia.",403);
      await supabase.from("sesiones_vivo").update({estado:"finalizada"}).eq("anfitrion_id",usuario.id).eq("proveedor","directo").eq("estado","en_curso");
      const fila={anfitrion_id:usuario.id,inicia_en:new Date().toISOString(),duracion_min:60,capacidad:cupos+1,estado:"en_curso",proveedor:"directo",grabar:false,sala_id_externo:null};
      const tabla=supabase.from("sesiones_vivo");
      const {data:sesion,error:fallo}=await(d.programada
        ?tabla.update(fila).eq("id",d.programada).eq("curso_id",curso.id).eq("estado","programada")
        :tabla.insert({...fila,academia_id:academia.id,curso_id:curso.id,titulo:d.titulo})).select("id").single();
      if(!sesion||fallo)return error("No se pudo abrir la clase. Revisá tus permisos.",409);
      abrir(sesion.id,{curso:d.curso,docente:usuario.id,hasta:Date.now()+DURACION,cupos});
      return Response.json({sesion:sesion.id});
    }finally{iniciando.delete(usuario.id)}
  }
  const db=await crearClienteServidor();
  const [{data:{user},error:sinSesion},s]=await Promise.all([db.auth.getUser(),buscar(d.sesion).catch(()=>null)]);
  if(s===null)return reintentar();
  if(!user){
    const estado=sinSesion?.status??0;
    return estado>=400&&estado<500&&estado!==429?error("Volvé a iniciar sesión.",401):s?perdonar(s):reintentar();
  }
  if(!s||s.hasta<=Date.now())return terminada("La clase terminó o se interrumpió.");
  const docente=s.docente===user.id;
  if(d.op==="fin"){
    if(!docente)return error("Solo el anfitrión puede finalizar.",403);
    await cerrar(d.sesion,s);return Response.json({ok:true});
  }
  const {data:puede,error:sinDato}=await db.rpc(docente?"es_staff_curso":"tiene_acceso_curso",{p_curso:s.curso});
  if(sinDato)return perdonar(s);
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
    if(d.op==="publicar"){
      try{const {emision,respuesta}=await adaptadorReparto().publicar(d.oferta,d.pistas);s.porSalir=emision;return Response.json({emision,respuesta})}
      catch(e){return falla(e)}
    }
    if(d.op==="alaire"){
      if(d.emision!==s.porSalir)return error("Volvé a conectar.",410);
      // Guardada en la base, sobrevive a un reinicio del servidor. Los alumnos se pasan solos a la nueva.
      const {error:sinGuardar}=await crearClienteAdmin().from("sesiones_vivo").update({sala_id_externo:d.emision}).eq("id",d.sesion);
      if(sinGuardar)return reintentar();
      s.emision=d.emision;
      for(const c of s.clientes.values())c.aviso?.();
      return Response.json({ok:true});
    }
    if(d.op!=="esperar")return error("Usá el panel del docente.",403);
    if(hayReparto||!Array.from(s.clientes.values()).some(c=>!c.respuesta))await pausa(s);
    if(!salas.has(d.sesion))return error("Clase finalizada.",410);
    if(hayReparto)return Response.json({lista:[],viendo:s.clientes.size});
    return Response.json({lista:Array.from(s.clientes,([cliente,c])=>({cliente,oferta:c.respuesta?undefined:c.oferta}))});
  }
  if(d.op!=="ver"&&d.op!=="salir"&&d.op!=="recibir"&&d.op!=="aceptar")return error("Acción exclusiva del docente.",403);
  let c=s.clientes.get(d.cliente);
  if(c&&c.usuario!==user.id)return error("Acceso denegado.",403);
  if(d.op==="salir"){if(c)retirar(s,d.cliente);return Response.json({ok:true})}
  if(d.op==="aceptar"){
    if(!c?.recepcion)return error("Volvé a entrar a la clase.",410);
    c.visto=Date.now();
    try{await adaptadorReparto().aceptar(c.recepcion,d.respuesta);return Response.json({ok:true})}catch(e){return falla(e)}
  }
  if(!c){
    // Ya recibe el video y el servidor no lo conoce (se reinició): recupera su lugar sin cortar la imagen.
    if(d.op==="ver"&&!d.oferta&&!d.conectado)return error("Volvé a entrar a la clase.",410);
    for(const [k,v] of s.clientes)if(v.usuario===user.id)retirar(s,k);
    if(!(d.op==="ver"&&d.conectado)&&s.clientes.size>=s.cupos)return error("La sala está completa.",409);
    const oferta=d.op==="ver"?d.oferta:undefined;
    c={oferta:oferta??"",...(!oferta&&{respuesta:"ya conectado"}),usuario:user.id,visto:Date.now(),anotado:Date.now()};s.clientes.set(d.cliente,c);s.aviso?.();
  }
  c.visto=Date.now();
  if(d.op==="recibir"){
    c.anotado=c.visto;
    // El docente todavía no salió al aire (o se está reconectando).
    if(!s.emision){await pausa(c);if(!salas.has(d.sesion))return terminada();if(!s.emision)return Response.json({})}
    const emision=s.emision;
    try{const {recepcion,oferta}=await adaptadorReparto().recibir(emision);c.recepcion=recepcion;return Response.json({oferta,emision})}
    catch(e){return falla(e)}
  }
  if(!d.conectado)c.anotado=c.visto;
  else if(c.visto-c.anotado>=60000){
    const minutos=Math.floor((c.visto-c.anotado)/60000);
    c.anotado+=minutos*60000;
    void sumarAsistencia(d.sesion,user.id,minutos).catch(e=>console.error("[vivo] asistencia",e instanceof Error?e.message:e));
  }
  if(!d.oferta||!c.respuesta)await pausa(c);
  if(!salas.has(d.sesion))return terminada();
  if(!s.clientes.has(d.cliente))return error("La conexión terminó.",410);
  return Response.json({respuesta:d.oferta?c.respuesta:undefined,emision:s.emision});
}

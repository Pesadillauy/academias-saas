import {conBase} from "@/lib/rutas";

export type Participante={cliente:string;oferta?:string};
/** La clase terminó para todos; no es un problema de conexión. */
export class ClaseTerminada extends Error {}
/** El servidor dijo que no (sin acceso, sala completa): insistir no cambia nada. */
export class Rechazada extends Error {}
/** Espera, pero vuelve enseguida si el dispositivo recupera internet o se deja de esperar. */
export function dormir(ms:number,signal?:AbortSignal){
 return new Promise<void>(resolve=>{
  function listo(){clearTimeout(t);window.removeEventListener("online",listo);signal?.removeEventListener("abort",listo);resolve()}
  const t=setTimeout(listo,ms);window.addEventListener("online",listo);signal?.addEventListener("abort",listo);
  if(signal?.aborted)listo();
 });
}
export async function enviar(datos:Record<string,unknown>&{op:string},signal?:AbortSignal){
 const limitar=new AbortController();
 const cancelar=()=>limitar.abort();
 if(signal?.aborted)cancelar();
 signal?.addEventListener("abort",cancelar,{once:true});
 const timeout=setTimeout(cancelar,15000);
 try{
 const r=await fetch(conBase("/api/directo"),{method:"POST",headers:{"content-type":"application/json","x-academias":"directo"},body:JSON.stringify(datos),signal:limitar.signal,keepalive:datos.op==="fin"||datos.op==="salir"});
 if(!r.headers.get("content-type")?.includes("application/json"))throw new Error("Verificá tu sesión y tu conexión.");
 const data=await r.json();
 if(!r.ok)throw data.fin?new ClaseTerminada(data.mensaje):[403,409].includes(r.status)?new Rechazada(data.mensaje):new Error(data.mensaje||"No se pudo conectar.");
 return data as {sesion:string;lista:Participante[];mensajes?:{id:string;nombre:string;texto:string;fijada:boolean}[];respuesta?:string;oferta?:string;emision?:string;viendo?:number};
 }catch(e){if(e instanceof TypeError||limitar.signal.aborted)throw new Error("Se interrumpió la conexión.");throw e}
 finally{clearTimeout(timeout);signal?.removeEventListener("abort",cancelar)}
}
let servidores:{lista:RTCIceServer[];hasta:number}|undefined;
export async function conexion(){
 if(!servidores||servidores.hasta<Date.now()){
  const lista=await fetch(conBase("/api/vivo/conexion"),{signal:AbortSignal.timeout(4000)}).then(async r=>r.ok?(await r.json()).servidores as RTCIceServer[]:null).catch(()=>null);
  // Sin respuesta se conecta igual, en directo, y se vuelve a pedir la próxima vez.
  if(lista)servidores={lista,hasta:Date.now()+3600000};
 }
 return new RTCPeerConnection({iceServers:servidores?.lista.length?servidores.lista:[{urls:"stun:stun.l.google.com:19302"}]});
}
export async function descripcion(pc:RTCPeerConnection,desc:RTCSessionDescriptionInit){
 await pc.setLocalDescription(desc);
 if(pc.iceGatheringState!=="complete")await new Promise<void>(resolve=>{
   function terminar(){clearTimeout(t);pc.removeEventListener("icegatheringstatechange",estado);resolve()}
   function estado(){if(pc.iceGatheringState==="complete")terminar()}
   const t=setTimeout(terminar,4000);pc.addEventListener("icegatheringstatechange",estado);
 });
 if(!pc.localDescription)throw new Error("No se pudo configurar la transmisión.");
 return pc.localDescription.sdp;
}

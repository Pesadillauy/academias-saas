import {conBase} from "@/lib/rutas";

export type Participante={cliente:string;oferta?:string};
/** La clase terminó para todos; no es un problema de conexión. */
export class ClaseTerminada extends Error {}
export async function enviar(datos:Record<string,string>,signal?:AbortSignal){
 const limitar=new AbortController();
 const cancelar=()=>limitar.abort();
 if(signal?.aborted)cancelar();
 signal?.addEventListener("abort",cancelar,{once:true});
 const timeout=setTimeout(cancelar,21000);
 try{
 const r=await fetch(conBase("/api/directo"),{method:"POST",headers:{"content-type":"application/json","x-academias":"directo"},body:JSON.stringify(datos),signal:limitar.signal,keepalive:["fin","salir"].includes(datos.op)});
 if(!r.headers.get("content-type")?.includes("application/json"))throw new Error("Verificá tu sesión y tu conexión.");
 const data=await r.json();
 if(!r.ok)throw data.fin?new ClaseTerminada(data.mensaje):new Error(data.mensaje||"No se pudo conectar.");
 return data as {sesion:string;lista:Participante[];mensajes?:{id:string;nombre:string;texto:string;fijada:boolean}[];respuesta?:string};
 }catch(e){if(e instanceof TypeError||limitar.signal.aborted)throw new Error("Se interrumpió la conexión. Volvé a entrar.");throw e}
 finally{clearTimeout(timeout);signal?.removeEventListener("abort",cancelar)}
}
export function conexion(){
 return new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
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

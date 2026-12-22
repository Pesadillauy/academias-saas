"use client";
import {Chat} from "./Chat";
import { useEffect,useRef,useState } from "react";
import {ClaseTerminada,Rechazada,conexion,descripcion,dormir,enviar} from "./conexion";
import {conBase} from "@/lib/rutas";
import {CierreVivo} from "@/componentes/marca/CierreVivo";

const RECONECTANDO=()=>"Se cortó la señal. Reconectando…";

export function Alumno({sesion,titulo,curso,empieza,reparto=false}:{reparto?:boolean;sesion:string;titulo:string;curso:string;empieza?:string}){
 const video=useRef<HTMLVideoElement>(null),activo=useRef<AbortController|null>(null);
 const [estado,set]=useState(""),[conectando,cambiar]=useState(false),[termino,cerrar]=useState(false),[falta,esperar]=useState(!!empieza);
 // Clase con fecha: la página se entera sola cuando el docente empieza.
 useEffect(()=>{
  if(!falta)return;
  const id=setInterval(async()=>{
   if(document.hidden)return;
   const r=await fetch(conBase("/api/vivo/estado?sesion="+sesion)).then(x=>x.ok?x.json():null).catch(()=>null);
   if(r?.fase&&r.fase!=="programado"){esperar(false);if(r.fase!=="en_vivo")cerrar(true)}
  },10000);
  return ()=>clearInterval(id);
 },[falta,sesion]);
 useEffect(()=>{
  const salir=()=>activo.current?.abort();
  window.addEventListener("pagehide",salir);
  return ()=>{window.removeEventListener("pagehide",salir);salir()};
 },[]);
 /** Una conexión con el docente. Vuelve cuando se cortó y hay que armar otra. */
 async function conectar(c:AbortController,alConectar:()=>void):Promise<string>{
  const cliente=crypto.randomUUID(),corte=new AbortController();
  const cortar=()=>corte.abort();
  c.signal.addEventListener("abort",cortar,{once:true});
  let espera=setTimeout(cortar,20000),motivo="",emision:string|undefined,vigia:ReturnType<typeof setInterval>|undefined;
  const pc=await conexion();
  try{
   pc.onconnectionstatechange=()=>{
    if(corte.signal.aborted)return;
    if(pc.connectionState==="connected"){clearTimeout(espera);set("En vivo");alConectar()}
    // Un tropiezo corto se arregla solo; si no, no esperamos el medio minuto que tarda en rendirse el navegador.
    if(pc.connectionState==="disconnected"){set(RECONECTANDO());clearTimeout(espera);espera=setTimeout(cortar,5000)}
    if(pc.connectionState==="failed")cortar();
   };
   // Conectado pero mudo: a los 10 segundos sin recibir nada, o sin la primera imagen, se arma otra conexión.
   let recibido=-1,desde=Date.now();
   vigia=setInterval(async()=>{
    if(pc.connectionState!=="connected"||document.hidden){desde=Date.now();return}
    let total=0;
    (await pc.getStats()).forEach(x=>{if(x.type==="inbound-rtp")total+=x.packetsReceived??0});
    if(total>recibido&&(video.current?.videoWidth||recibido<0)){recibido=total;desde=Date.now()}
    else if(Date.now()-desde>10000)cortar();
   },2000);
   const stream=new MediaStream();
   pc.ontrack=({track})=>{stream.addTrack(track);if(video.current&&!corte.signal.aborted){video.current.srcObject=stream;void video.current.play().catch(()=>set("Tocá reproducir para escuchar la clase."))}};
   let oferta="",fallas=0;
   if(!reparto){
    for(const k of ["video","audio"])pc.addTransceiver(k,{direction:"recvonly"});
    oferta=await descripcion(pc,await pc.createOffer());
   }
   while(!corte.signal.aborted){
    try{
     if(reparto&&!emision){
      const r=await enviar({op:"recibir",sesion,cliente},corte.signal);
      fallas=0;
      // El docente todavía no transmite: se sigue esperando, no es una falla de esta conexión.
      if(!r.oferta){clearTimeout(espera);espera=setTimeout(cortar,20000);await dormir(300,corte.signal);continue}
      await pc.setRemoteDescription({type:"offer",sdp:r.oferta});
      await enviar({op:"aceptar",sesion,cliente,respuesta:await descripcion(pc,await pc.createAnswer())},corte.signal);
      emision=r.emision;
     }
     const {respuesta,emision:actual}=await enviar({op:"ver",sesion,cliente,...(oferta?{oferta}:{conectado:pc.connectionState==="connected"})},corte.signal);
     fallas=0;
     // El docente volvió con otra conexión: la que tenemos quedó muda.
     if(emision&&actual&&actual!==emision){cortar();break}
     if(respuesta&&oferta&&!corte.signal.aborted){await pc.setRemoteDescription({type:"answer",sdp:respuesta});oferta=""}
    }catch(e){
     if(corte.signal.aborted)break;
     if(e instanceof ClaseTerminada||e instanceof Rechazada)throw e;
     motivo=e instanceof Error?e.message:"";
     // El video va directo: si sigue llegando, un corte con el servidor no se nota.
     await dormir(Math.min(1000*++fallas,4000),corte.signal);
     if(reparto&&!emision)break;
    }
   }
   return motivo;
  }finally{
   clearTimeout(espera);clearInterval(vigia);c.signal.removeEventListener("abort",cortar);pc.close();
   void enviar({op:"salir",sesion,cliente}).catch(()=>{});
  }
 }
 async function entrar(){
  if(activo.current)return;
  const c=new AbortController();
  activo.current=c;cambiar(true);set("Conectando con tu docente…");
  let conecto=false,desde=Date.now();
  try{
   while(!c.signal.aborted){
    const motivo=await conectar(c,()=>{conecto=true;desde=0});
    if(c.signal.aborted)break;
    if(!desde)desde=Date.now();
    if(Date.now()-desde>(conecto?180000:45000))throw new Error(conecto?"No pudimos recuperar la señal. Revisá tu conexión y volvé a entrar.":motivo||"No pudimos conectar. Probá otra red y volvé a entrar.");
    set(conecto?RECONECTANDO():"Conectando con tu docente…");
    await dormir(1000,c.signal);
   }
  }catch(e){if(e instanceof ClaseTerminada)cerrar(true);if(!c.signal.aborted)set(e instanceof Error?e.message:"Volvé a intentar.")}
  finally{if(activo.current===c){activo.current=null;cambiar(false);if(video.current)video.current.srcObject=null}}
 }
 if(termino)return <CierreVivo titulo={titulo} curso={curso} sesion={sesion}/>;
 if(falta&&empieza)return <div className="liveForm"><strong>Empieza el {new Date(empieza).toLocaleString("es-UY",{dateStyle:"long",timeStyle:"short",timeZone:"America/Montevideo"})} (hora de Uruguay)</strong><p role="status">Tu docente todavía no empezó. Dejá esta página abierta: cuando empiece, vas a poder entrar desde acá.</p></div>;
 return <div className="liveForm">
  <video ref={video} autoPlay playsInline controls className="w-full rounded-xl bg-black" style={{display:conectando?"block":"none",maxHeight:"60dvh"}}/>
  {conectando&&<Chat sesion={sesion}/>}<strong role="status">{estado}</strong>
  {!conectando?<><p>Tu cámara y tu micrófono quedan apagados.{!reparto&&" Vas a recibir el video directamente del dispositivo docente, que podría ver tu dirección IP."}</p><button className="goLive" onClick={entrar}>Ver clase en vivo</button></>:<button onClick={()=>{activo.current?.abort();set("Saliste de la clase.")}}>Salir de la clase</button>}
 </div>
}

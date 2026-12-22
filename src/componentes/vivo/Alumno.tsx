"use client";
import {Chat} from "./Chat";
import { useEffect,useRef,useState } from "react";
import {ClaseTerminada,conexion,descripcion,enviar} from "./conexion";
import {CierreVivo} from "@/componentes/marca/CierreVivo";

export function Alumno({sesion,titulo,curso}:{sesion:string;titulo:string;curso:string}){
 const video=useRef<HTMLVideoElement>(null),activo=useRef<AbortController|null>(null);
 const [estado,set]=useState(""),[conectando,cambiar]=useState(false),[termino,cerrar]=useState(false);
 useEffect(()=>{
  const salir=()=>activo.current?.abort();
  window.addEventListener("pagehide",salir);
  return ()=>{window.removeEventListener("pagehide",salir);salir()};
 },[]);
 async function entrar(){
  if(activo.current)return;
  const c=new AbortController(),cliente=crypto.randomUUID();
  activo.current=c;cambiar(true);set("Conectando con tu docente…");
  try{
   const pc=conexion();
   const espera=setTimeout(()=>{if(pc.connectionState!=="connected"){set("No pudimos conectar. Probá otra red y volvé a entrar.");c.abort()}},30000);
   c.signal.addEventListener("abort",()=>{
    clearTimeout(espera);pc.close();if(video.current)video.current.srcObject=null;
    void enviar({op:"salir",sesion,cliente}).catch(()=>{});
    activo.current=null;cambiar(false);
   },{once:true});
   pc.onconnectionstatechange=()=>{
    if(c.signal.aborted)return;
    if(pc.connectionState==="connected"){set("En vivo");clearTimeout(espera)}
    if(pc.connectionState==="disconnected")set("Reconectando…");
    if(pc.connectionState==="failed"){set("La conexión se perdió. Volvé a entrar.");c.abort()}
   };
   const stream=new MediaStream();
   pc.ontrack=({track})=>{stream.addTrack(track);if(video.current){video.current.srcObject=stream;void video.current.play().catch(()=>set("Tocá reproducir para escuchar la clase."))}};
   for(const k of ["video","audio"])pc.addTransceiver(k,{direction:"recvonly"});
   let oferta=await descripcion(pc,await pc.createOffer());
   while(!c.signal.aborted){
    const {respuesta}=await enviar({op:"ver",sesion,cliente,...(oferta?{oferta}:{})},c.signal);
    if(respuesta&&oferta&&!c.signal.aborted){await pc.setRemoteDescription({type:"answer",sdp:respuesta});oferta=""}
   }
  }catch(e){if(e instanceof ClaseTerminada)cerrar(true);if(!c.signal.aborted){c.abort();activo.current=null;cambiar(false);set(e instanceof Error?e.message:"Volvé a intentar.")}}
 }
 if(termino)return <CierreVivo titulo={titulo} curso={curso} sesion={sesion}/>;
 return <div className="liveForm">
  <video ref={video} autoPlay playsInline controls className="w-full rounded-xl bg-black" style={{display:conectando?"block":"none",maxHeight:"60dvh"}}/>
  {conectando&&<Chat sesion={sesion}/>}<strong role="status">{estado}</strong>
  {!conectando?<><p>Vas a recibir el video directamente del dispositivo docente. Tu cámara y tu micrófono quedan apagados. La conexión directa puede mostrarle tu dirección IP al docente.</p><button className="goLive" onClick={entrar}>Ver clase en vivo</button></>:<button onClick={()=>{activo.current?.abort();set("Saliste de la clase.")}}>Salir de la clase</button>}
 </div>
}

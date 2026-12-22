"use client";
import {useEffect,useState} from "react";
import {enviar} from "./conexion";
type Mensaje={id:string;nombre:string;texto:string;fijada:boolean};
export function Chat({sesion,docente=false}:{sesion:string;docente?:boolean}){
 const [lista,ver]=useState<Mensaje[]>([]),[texto,escribir]=useState(""),[error,avisar]=useState(""),[ocupado,enviando]=useState(false);
 useEffect(()=>{
  const c=new AbortController();
  async function leer(){
   if(document.hidden||!sesion)return;
   try{const r=await enviar({op:"chat",sesion},c.signal);if(!c.signal.aborted){ver(r.mensajes||[]);avisar(prev=>prev==="No se pudo actualizar el chat."?"":prev)}}
   catch{if(!c.signal.aborted)avisar("No se pudo actualizar el chat.")}
  }
  if(docente)void leer();const t=setInterval(leer,4500);return ()=>{c.abort();clearInterval(t)}
 },[sesion]);
 async function accion(campos:Record<string,string>){
  if(ocupado)return;
  enviando(true);avisar("");
  try{const r=await enviar({op:"chat",sesion,...campos});ver(r.mensajes||[]);if(campos.texto)escribir("")}
  catch(e){avisar(e instanceof Error?e.message:"Reintentá el envío.")}
  finally{enviando(false)}
 }
 return <section className="redForm"><strong>Preguntas de la clase</strong>
 {lista.filter(m=>m.fijada).map(m=><p key={m.id} className="text-lima break-words">Fijada · {m.texto}</p>)}
 <div className="max-h-52 overflow-y-auto break-words" aria-live="polite">
 {lista.slice().reverse().map(m=><div key={m.id}><b>{m.nombre}</b> {m.texto}
 {docente&&<div className="redTabs"><button type="button" onClick={()=>accion({fijar:m.id})}>{m.fijada?"Soltar":"Fijar"}</button><button type="button" onClick={()=>accion({quitar:m.id})}>Retirar</button></div>}</div>)}</div>
 <form onSubmit={e=>{e.preventDefault();void accion({texto:texto.trim()})}}><input placeholder="Escribí tu pregunta" aria-label="Mensaje" maxLength={280} value={texto} onChange={e=>escribir(e.target.value)}/><button disabled={ocupado||!texto.trim()}>Enviar</button></form>
 {error&&<p role="status">{error}</p>}</section>
}


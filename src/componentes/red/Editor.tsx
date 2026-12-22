"use client";
import {useEffect,useState} from "react";
import {subirMedio} from "@/acciones/social";
import {BotonEnvio} from "@/componentes/creador/BotonEnvio";
import {conBase} from "@/lib/rutas";
import pistas from "@/app/laboratorio/temas.json";
export function Editor({video}:{video:boolean}){
 const [file,setFile]=useState<File>(),[img,setImg]=useState(""),[pista,musica]=useState(""),[q,buscar]=useState(""),[lugar,cambiar]=useState(""),[lista,resultados]=useState<string[]>([]),[url,enlazar]=useState(""),[label,etiquetar]=useState(""),[texto,escribir]=useState(""),[tool,ver]=useState("");
 useEffect(()=>()=>{if(img)URL.revokeObjectURL(img)},[img]);
 useEffect(()=>{
  if(lugar.trim().length<2)return;
  const c=new AbortController(),t=setTimeout(async()=>{try{
   const r=await fetch(conBase("/api/places/autocomplete?q="+encodeURIComponent(lugar)),{signal:c.signal});
   if(r.ok)resultados(await r.json())
  }catch{}},300);
  return ()=>{c.abort();clearTimeout(t)}
 },[lugar]);
 const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 let host="";
 try{const u=new URL(url);if(u.protocol==="https:"&&!u.username&&!u.password)host=u.hostname}catch{}
 return <form action={subirMedio} className="redForm">
 <input name="tipo" value={video?"toma":"historia"} type="hidden"/>
 <input name="musica" value={pista} type="hidden"/>
 <div className="histPreview" style={img&&!file?.type.startsWith("video/")?{backgroundImage:"url("+img+")"}:{}}>
 {file?.type.startsWith("video/")&&<video src={img} controls playsInline muted={!!pista}/>}
 <label>{img?"Cambiar":"＋ Elegir"} {video?"video":"foto o video"}<input type="file" name="archivo" required className="sr-only" accept={(video?"":"image/jpeg,image/png,image/webp,")+"video/mp4,video/webm"} onChange={e=>{const f=e.target.files?.[0];setFile(f);setImg(f&&f.size<=5242880?URL.createObjectURL(f):"")}}/></label>
 <div><strong>{texto}</strong>{lugar&&<span>⌖ {lugar}</span>}{host&&<span>↗ {label.trim()||host}</span>}{pista&&<span>♫ {pistas.find(p=>p.archivo===pista)?.titulo}</span>}</div></div>
 <small>{file&&file.size>5242880?"Ese archivo supera los 5 MB. Elegí otro.":"Hasta 5 MB · Video MP4 o WebM"}</small>
 <input name="titulo" required maxLength={140} value={texto} onChange={e=>escribir(e.target.value)} placeholder="¿Qué técnica estás mostrando?" aria-label="Título"/>
 <div className="redTabs">{["♫ Música","⌖ Lugar","↗ Enlace"].map(t=><button key={t} type="button" aria-current={t===tool?"page":undefined} onClick={()=>ver(t===tool?"":t)}>{t}</button>)}</div>
 {pista&&<audio key={pista} controls className="w-full" src={conBase("/laboratorio/"+pista)}/>}
 {tool==="♫ Música"&&<><input type="search" placeholder="Título, género o BPM" value={q} onChange={e=>buscar(e.target.value)}/><div className="redTabs max-h-56 overflow-auto"><button type="button" onClick={()=>musica("")}>Sin música</button>{pistas.filter(p=>norm(p.titulo+" "+p.genero+" "+p.bpm).includes(norm(q))).map(p=><button type="button" key={p.archivo} onClick={()=>musica(p.archivo)}>{p.titulo} · {p.genero}</button>)}</div></>}
 <div hidden={tool!=="⌖ Lugar"}><input maxLength={100} name="lugar" value={lugar} onChange={e=>{resultados([]);cambiar(e.target.value)}} placeholder="Buscar academia o ciudad"/><div className="redTabs">{lista.map(x=><button key={x} type="button" onClick={()=>{cambiar(x);ver("")}}>{x}</button>)}</div></div>
 <div hidden={tool!=="↗ Enlace"}><input name="enlace" value={url} onChange={e=>enlazar(e.target.value)} placeholder="https://" maxLength={500}/><input name="etiqueta" placeholder="Texto del enlace" value={label} onChange={e=>etiquetar(e.target.value)} maxLength={48}/>{url&&!host&&<p>Usá una dirección HTTPS válida.</p>}</div>
 <label>Audiencia<select name="publico"><option value="seguidores">Mis seguidores</option><option value="comunidad">Toda la comunidad</option></select></label>
 <label><input type="checkbox" required name="permiso"/> Tengo permiso para publicar este material.</label>
 <BotonEnvio disabled={!img||!!url&&!host} textoCargando="Subiendo…">Enviar a revisión</BotonEnvio>
 </form>
}

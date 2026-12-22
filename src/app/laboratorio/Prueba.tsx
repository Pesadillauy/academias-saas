"use client";
import {useState} from "react";
import pistas from "./temas.json";
import Link from "@/componentes/ui/Enlace";
import {conBase} from "@/lib/rutas";
import {personas,cursos,posts} from "./datos.json";
import "./lab.css";

function foto(n:number,i=0){const slug=personas[n-1].oficio;return conBase(i && n!==6 ? "/landing/cursos/"+slug+"-"+(1+i%3)+".jpg" : "/landing/rubros/"+slug+".jpg")}
const fondo=(n:number,i=0)=>({backgroundImage:"linear-gradient(transparent 12%,#08090ce8),url("+foto(n,i)+")"});
const limpio=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function destino(s:string){
 try{const a=new URL(s);if(/^https:\/\//i.test(s)&&a.protocol==="https:"&&!a.username&&!a.password&&!a.port&&/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,63}$/i.test(a.hostname)&&!/[\s\\]/.test(s))return a}catch{}
}
function Historia({n}:{n:number}){
 const curso=cursos[n-1],p=personas[n-1];
 const [url,setUrl]=useState("https://noxpory.com/academias/explorar?rubro="+p.oficio),[label,setLabel]=useState("Ver cursos");
 const [zona,setZona]=useState(curso.academia+" · "+p.ciudad),[tema,setTema]=useState(n%2?"Pulso":"Brisa"),[q,setQ]=useState("");
 const link=destino(url), temas=pistas.filter(t=>limpio(t.titulo+" "+t.genero+" "+t.bpm).includes(limpio(q))).map(t=>t.titulo);
 return <div className="lbStudio">
 <div className="lbStory" style={fondo(n)}><b>@{p.u}</b><div>
 <h2>{curso.titulo}</h2>
 {zona&&<a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(zona.split(" · ").at(-1)+", Uruguay")} target="_blank" rel="noopener noreferrer">⌖ {zona}</a>}
 {link&&<a href={link.href} target="_blank" rel="noopener noreferrer">↗ {label.trim()||link.hostname}</a>}
 {link&&<small>{link.hostname}</small>}
 {tema&&<><strong>♫ {tema}</strong><audio key={tema} controls preload="none" src={conBase("/laboratorio/"+pistas.find(t=>t.titulo===tema)?.archivo)}/></>}
 </div></div>
 <div className="lbFields"><h2>Creá tu historia</h2><p>Vista previa · Elegí una de las cuatro portadas de arriba.</p>
 <label>Texto del enlace<input value={label} maxLength={48} onChange={e=>setLabel(e.target.value)}/></label>
 <label>Destino HTTPS<input type="url" value={url} onChange={e=>setUrl(e.target.value.trim())}/></label>
 {!link&&url&&<p role="alert">Revisá la dirección. Usá un dominio con https://</p>}
 <label>Ubicación<input list="sedes" placeholder="Buscá una sede" value={zona} onChange={e=>setZona(e.target.value)} maxLength={54}/></label>
 <datalist id="sedes">{cursos.map(c=><option key={c.n} value={c.academia+" · "+personas[c.n-1].ciudad}/>)}</datalist>
 <small>Las sedes son ficticias. El mapa abre la ciudad.</small>
 <label>Música · 50 instrumentales<input type="search" value={q} placeholder="Buscar por título, género o BPM" onChange={e=>setQ(e.target.value)}/></label>
 <div className="lbRow lbTracks">{temas.map(t=><button key={t} aria-pressed={tema===t} onClick={()=>setTema(t)}>♫ {t}</button>)}<button onClick={()=>setTema("")}>Sin música</button></div>
 {!temas.length&&<p>Sin coincidencias en el catálogo.</p>}
 <Link href="/taller?abrir=historia">Usar mi foto en el taller ↗</Link></div></div>
}
export default function Prueba(){
 const [vista,ver]=useState("Comunidad"),[n,elegir]=useState(1),[filtro,filtrar]=useState(""),[marcas,marcar]=useState<string[]>([]);
 const p=personas[n-1],curso=cursos[n-1];
 function boton(id:string,a:string,b:string){const on=marcas.includes(id);return <button aria-pressed={on} onClick={()=>marcar(on?marcas.filter(x=>x!==id):[...marcas,id])}>{on?b:a}</button>}
 function ir(v:string,num:number){elegir(num);ver(v);filtrar("");window.scrollTo(0,0)}
 const lista=posts.map((t,i)=>({...t,i})).filter(t=>vista==="Perfiles"?t.n===n:!filtro||t.texto.includes(filtro));
 return <section className="lab">
 <small>LABORATORIO · DATOS FICTICIOS</small><h1>Aprendé en comunidad</h1>
 <p>Probá sin publicar. Los cambios se reinician al recargar.</p>
 <div className="lbPeople">{personas.map(d=><button key={d.n} aria-pressed={n===d.n&&vista!=="Comunidad"} onClick={()=>ir(vista==="Historias"&&d.n<=4?"Historias":"Perfiles",d.n)}><i style={fondo(d.n)}/>{d.nombre.split(" ")[0]}</button>)}</div>
 <div className="lbRow">{["Comunidad","Perfiles","Cursos","Historias"].map(t=><button key={t} onClick={()=>ir(t,t==="Historias"&&n>4?1:n)} aria-pressed={vista===t}>{t}</button>)}</div>
 {vista==="Historias"?<Historia key={n} n={n}/>:vista==="Cursos"?<div className="lbGrid">{cursos.map(c=><article key={c.n}><button className="lbCover" style={fondo(c.n)} onClick={()=>ir("Perfiles",c.n)}>{c.academia} ↗</button><div><h2>{c.titulo}</h2>{c.guias.map((g,i)=><details key={i}><summary>{i+1}. {i?"Práctica y devolución":"Guía de observación"}</summary><p>{g}</p>{boton("g"+c.n+i,"Marcar como leído","✓ Leído")}</details>)}</div></article>)}</div>:<>
 {vista==="Perfiles"&&<article className="lbProfile" style={fondo(n)}><small>{p.rubro} · {p.ciudad}, UY</small><h2>{p.nombre}</h2><p>@{p.u} · {curso?curso.academia:"Estudiante"}</p><p>{p.bio}</p><div className="lbRow">{boton("f"+n,"Seguir","Siguiendo")}{curso&&<button onClick={()=>ir("Historias",n)}>Ver historia</button>}</div></article>}
 {filtro&&<button onClick={()=>filtrar("")}>{filtro} ×</button>}
 <div className="lbGrid">{lista.map(t=>{const d=personas[t.n-1],tag=t.texto.split(" ").at(-1)!;return <article key={t.i}>
 <button className="lbCover" onClick={()=>ir("Perfiles",t.n)} style={fondo(t.n,t.i+1)}>@{d.u} ↗</button>
 <div><p>{t.texto.slice(0,-tag.length)}<button className="lbTag" onClick={()=>{ir("Comunidad",n);filtrar(tag)}}>{tag}</button></p><div className="lbRow">{boton("m"+t.i,"♡ Me gusta","♥ Me gusta")}{boton("s"+t.i,"Guardar","✓ Guardado")}</div></div>
 </article>})}</div></>}
 </section>
}


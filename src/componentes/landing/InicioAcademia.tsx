import Link from "next/link";
import { conBase } from "@/lib/rutas";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { PrecioVisible } from "@/componentes/catalogo/TarjetaCurso";

const oficios=[["unas","Uñas"],["barberia","Barbería"],["estetica","Estética"],["colorimetria","Colorimetría"],["peluqueria-femenina","Peluquería"],["maquillaje","Maquillaje"]];
export function Oficios(){
  return <section className="oficios"><h2>Explorá <em>oficios</em></h2>
    <div>{oficios.map(([slug,t])=><Link key={slug} href={"/explorar?rubro="+slug} style={{backgroundImage:"linear-gradient(90deg,#08090adb,#08090a21),url("+conBase("/landing/rubros/"+slug+".jpg")+")"}}>{t}</Link>)}</div>
  </section>
}
export async function Clases({uid}:{uid?:string}){
  const db=await crearClienteServidor();
  const {data}=uid?await db.from("inscripciones").select("curso_id,cursos(titulo,portada_url)").eq("perfil_id",uid).eq("estado","activa").is("completado_en",null).order("creado_en",{ascending:false}).limit(1).maybeSingle():{data:null};
  const actual=data?.cursos as unknown as {titulo:string;portada_url:string|null}|null;
  const curso=actual?null:(await buscarCursos({precio:"gratis",limite:1}))[0];
  const href=actual?"/aula/"+data!.curso_id:curso?"/a/"+curso.academias?.slug+"/"+curso.slug:"/explorar";
  return <Link className="retomar" href={href}>
    <span className="miniatura" style={{backgroundImage:"url("+conBase(actual?.portada_url||curso?.portada_url||"/landing/cursos/barberia-1.jpg")+")"}}/>
    <span><small>{actual?"Continuar curso":curso?"Empezá gratis":"Encontrá tu próxima clase"}</small><strong>{actual?.titulo||curso?.titulo||"Ver cursos"}</strong><span>{actual?"Volver al aula":curso?.academias?.nombre}</span></span>
    <i aria-hidden>▶</i></Link>
}
export async function Sugerencias(){
  const cursos=await buscarCursos({limite:3});
  return <section className="suggest"><div className="linea"><h2>Para vos</h2><Link href="/explorar">Ver cursos</Link></div>
    {cursos.map(c=><Link key={c.id} href={"/a/"+c.academias?.slug+"/"+c.slug} className="course-mini">
      <span className="miniatura" style={{backgroundImage:"url("+conBase(c.portada_url||c.rubros?.imagen_url)+")"}}/>
      <span><small>{c.academias?.nombre}</small><strong>{c.titulo}</strong><em><PrecioVisible curso={c}/></em></span>
    </Link>)}
    <Link className="panel-link" href="/planes">Planes y membresías</Link><a className="block mt-2 text-xs underline" target="_blank" rel="noreferrer" href="https://www.exchangerate-api.com">Cambio de referencia · ExchangeRate-API</a>
  </section>
}
export function Practicas({cuenta}:{cuenta?:string}){
  return <div className="practicas">{[["historia","Historia",""],["desafio","Desafío","barberia-1"],["tomas","Tomas","colorimetria"],["guardados","Guardados","unas"],["agenda","Agenda","estetica"]].map(([k,t,p])=>
    <Link key={k} href={cuenta&&k==="historia"?"/historias?crear=1":cuenta&&k==="tomas"?"/historias?tipo=toma":cuenta&&k==="guardados"?"/perfil/"+cuenta+"?vista=guardados":"/taller?abrir="+k}><span style={p?{backgroundImage:"url("+conBase(p==="barberia-1"?"/landing/cursos/barberia-1.jpg":"/landing/rubros/"+p+".jpg")+")"}:{}}>{p?"":"+"}</span>{t}</Link>)}</div>
}
const MUESTRAS=[
  {rubro:"colorimetria",titulo:"Lavanda en capas",texto:"¿Qué tono probarías en las puntas para conseguir una transición más suave?"},
  {rubro:"unas",titulo:"Acabado y brillo",texto:"¿Cómo mejorarías el brillo del acabado?"},
];
export async function Muestra({rubro,ruta="/"}:{rubro?:string;ruta?:string}){
  const rubros=await listarRubros();
  const elegido=rubros.find(r=>r.slug===rubro);
  const lista=MUESTRAS.filter(m=>!elegido||m.rubro===elegido.slug);
  return <section className="muestra">
    <FiltroRubros rubros={rubros} actual={elegido?.slug} enlace={r=>ruta+(r?"?rubro="+r:"")}/>
    <div className="linea"><h2>Prácticas de alumnos</h2><small>Ejemplos</small></div>
    {!lista.length&&<div className="feed-aviso"><h2>Todavía no hay ejemplos de {elegido?.nombre.toLowerCase()}</h2><p>Ingresá para ver y publicar trabajos de la comunidad.</p><Link className="primary-link" href={"/ingresar?siguiente="+encodeURIComponent("/comunidad?rubro="+elegido?.slug)}>Ingresar</Link></div>}
    {lista.map(m=><article key={m.rubro}>
      <div className="muestra-photo" role="img" aria-label={m.titulo} style={{backgroundImage:"url("+conBase("/landing/rubros/"+m.rubro+".jpg")+")"}}/>
      <div className="linea"><h3>{m.titulo}</h3><Link href={"/explorar?rubro="+m.rubro}>{rubros.find(r=>r.slug===m.rubro)?.nombre}</Link></div><p>{m.texto}</p>
      <div className="linea"><Link href="/ingresar?siguiente=/comunidad">Ingresá para participar</Link><Link href="/taller?abrir=desafio">Practicar</Link></div></article>)}
    </section>
}

"use client";
import Link from "@/componentes/ui/Enlace";
import {usePathname} from "next/navigation";
import {useEffect} from "react";
import {Avisos} from "./Avisos";
import {Avatar} from "@/componentes/ui/Avatar";
import {Icono} from "@/componentes/ui/Icono";
import {Logo} from "@/componentes/marca/Logo";

const trazos = {
  inicio: "M3 10 12 3l9 7v11h-6v-7H9v7H3z",
  descubrir: "M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15.5 15.5 21 21",
  cursos: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  aprender: "M3 5h18v14H3z M10 9l5 3-5 3z",
  comunidad: "M3 4h18v13H9l-6 4z M8 10h.1m4 0h.1m4 0h.1",
  tienda: "M5 8h14l1 13H4z M8.5 11V7a3.5 3.5 0 0 1 7 0v4",
  perfil: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21c0-9 16-9 16 0",
};
type Destino = [keyof typeof trazos, string, string, RegExp];
const INICIO: Destino = ["inicio", "Inicio", "/", /^\/$/];
const CURSOS: Destino = ["cursos", "Cursos", "/explorar", /^\/(explorar|a\/|rubros|guias|planes)/];
const TIENDA: Destino = ["tienda", "Tienda", "/tienda", /^\/(tienda|vender|compras)/];
const PERFIL: Destino = ["perfil", "Mi perfil", "/perfil", /^\/(perfil|mensajes|actividad|ayuda|turnos|agenda)/];
const VISITA: Destino[] = [INICIO, CURSOS, ["aprender", "Aprender", "/aprender", /^\/(aprender|certificados)/], ["comunidad", "Comunidad", "/muro", /^\/(muro|taller|desafios)/], TIENDA, PERFIL];
const CUENTA: Destino[] = [INICIO, ["descubrir", "Explorar", "/descubrir", /^\/(descubrir|comunidad|historias|trabajo|recetario|desafios)/], CURSOS, ["aprender", "Aprender", "/mi-aprendizaje", /^\/(aula|mi-aprendizaje|certificados)/], TIENDA, PERFIL];

export function Navegacion({cuenta}:{cuenta?:{nombre:string;foto:string|null;admin:boolean;docente:boolean}}) {
  const sesion=!!cuenta;
  const path=usePathname();
  useEffect(()=>{
    const recordar=()=>{try{sessionStorage.setItem("academias:scroll:"+path,String(window.scrollY))}catch{}};
    const volver=()=>{
      if(!["/","/explorar","/muro","/comunidad","/perfil","/descubrir","/mi-aprendizaje","/aprender"].includes(path)||location.hash||location.search)return;
      try { const y=Number(sessionStorage.getItem("academias:scroll:"+path));if(y>0)window.scrollTo(0,y) }catch{}
    };
    const id=requestAnimationFrame(volver);
    const registrar=(e:MouseEvent)=>{if(e.target instanceof Element && e.target.closest('a[href]'))recordar()};
    document.addEventListener('click',registrar,true);
    return ()=>{cancelAnimationFrame(id);document.removeEventListener('click',registrar,true)};
  },[path]);
  return <header className="app-head">
    <div className="app-bar">
      <Link className="app-brand" href="/" aria-label="PulsoLook, inicio"><Logo/></Link>
      <nav aria-label="Principal" className="app-tabs">
        {sesion&&<Link className="publicar" href="/?publicar=trabajo" scroll={false}><i><Icono n="mas" t={24}/></i>Publicar</Link>}
        {(sesion?CUENTA:VISITA).map(([icono,nombre,href,ruta],i)=><Link key={nombre} prefetch href={href} className={icono==="tienda"?"tienda":icono==="aprender"&&sesion?"solo-ancho":undefined} style={{order:i<2?0:2}} aria-current={ruta.test(path)?"page":undefined}
          onClick={()=>{if(path===href) window.scrollTo(0,0)}}>
          <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={trazos[icono]}/></svg>{nombre}
        </Link>)}
      </nav>
      <div className="app-account">{cuenta
        ?<><Avisos/>{cuenta.admin&&<Link className="solo-ancho" href="/admin">Administrar</Link>}{cuenta.docente&&<Link className="solo-ancho" href="/panel">Mi academia</Link>}{!cuenta.admin&&!cuenta.docente&&<Link className="solo-ancho" href="/planes">Planes</Link>}<Link href="/perfil" aria-label="Mi cuenta"><Avatar nombre={cuenta.nombre} foto={cuenta.foto} t={38}/></Link></>
        :<><Link href="/planes">Planes</Link><Link className="primary-link" href="/ingresar">Ingresar</Link></>}</div>
    </div>
  </header>
}

"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect} from "react";
import {Logo} from "@/componentes/marca/Logo";

const trazos = [
  "M3 10 12 3l9 7v11h-6v-7H9v7H3z",
  "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  "M3 5h18v14H3z M10 9l5 3-5 3z",
  "M3 4h18v13H9l-6 4z M8 10h.1m4 0h.1m4 0h.1",
  "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21c0-9 16-9 16 0"
];

export function Navegacion({sesion}:{sesion:boolean}) {
  const path=usePathname();
  const destinos=[
    ["Inicio","/"],["Cursos","/explorar"],["Aprender",sesion?"/mi-aprendizaje":"/aprender"],
    ["Comunidad",sesion?"/comunidad":"/muro"],["Mi perfil","/perfil"]
  ];
  const activo=path==="/"?0:/^\/(explorar|a\/|rubros|planes)/.test(path)?1:/^\/(aprender|aula|mi-aprendizaje|certificados)/.test(path)?2:/^\/(comunidad|muro|taller)/.test(path)?3:/^\/(fundadores|legales|registro|ingresar|recuperar|clave-nueva)/.test(path)?-1:4;
  useEffect(()=>{
    const recordar=()=>{try{sessionStorage.setItem("academias:scroll:"+path,String(window.scrollY))}catch{}};
    const volver=()=>{
      if(!["/","/explorar","/muro","/comunidad","/perfil","/mi-aprendizaje","/aprender"].includes(path)||location.hash||location.search)return;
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
        {destinos.map(([nombre,href],i)=><Link key={nombre} href={href} aria-current={activo===i?"page":undefined}
          onClick={()=>{if(path===href) window.scrollTo(0,0)}}>
          <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={trazos[i]}/></svg>{nombre}
        </Link>)}
      </nav>
      <div className="app-account"><Link href="/planes">Planes</Link><Link className="primary-link" href={sesion?"/perfil":"/ingresar"}>{sesion?"Mi cuenta":"Ingresar"}</Link></div>
    </div>
  </header>
}

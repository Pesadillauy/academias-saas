"use client";
import {useRouter} from "next/navigation";
import {useEffect} from "react";
export function ActualizarVivos(){
 const router=useRouter();
 useEffect(()=>{
   const refrescar=()=>{if(!document.hidden)router.refresh()};
   document.addEventListener("visibilitychange",refrescar);
   const id=setInterval(refrescar,45000);
   return ()=>{document.removeEventListener("visibilitychange",refrescar);clearInterval(id)};
 },[router]);
 return <button className="mb-4 text-sm font-semibold text-primario" onClick={()=>router.refresh()}>Actualizar clases en vivo</button>
}

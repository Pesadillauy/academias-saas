"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {zonas} from "@/dominio/local";
export function Region(){
 const router=useRouter();
 useEffect(()=>{
 const tz=Intl.DateTimeFormat().resolvedOptions().timeZone;
 const pais=tz?.startsWith("America/Argentina/")?"AR":zonas[tz?.split("/").pop()??""];
 const previo=document.cookie.split("; ").find(c=>c.startsWith("academia_region="));
 if(!pais||previo==="academia_region="+pais)return;
 document.cookie="academia_region="+pais+"; Max-Age=2592000; Path="+(process.env.NEXT_PUBLIC_BASE_PATH||"/")+"; SameSite=Lax";
 if(document.cookie.split("; ").includes("academia_region="+pais))router.refresh()
 },[router]);
 return null
}

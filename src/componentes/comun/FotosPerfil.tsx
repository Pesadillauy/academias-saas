"use client";
import {useState,useEffect} from "react";
function Foto({campo,titulo}:{campo:string;titulo:string}){
 const [foto,ver]=useState("");
 useEffect(()=>()=>{if(foto)URL.revokeObjectURL(foto)},[foto]);
 return <label style={foto?{backgroundImage:"linear-gradient(#0006,#0008),url("+foto+")",backgroundSize:"cover",backgroundPosition:"center"}:{}}>{foto?"Cambiar ":"＋ "}{titulo}
 <input className="sr-only" type="file" name={campo} accept="image/webp,image/jpeg,image/png" onChange={e=>{
 const f=e.target.files?.[0];ver(f?URL.createObjectURL(f):"")
 }}/></label>
}
export function FotosPerfil(){return <div className="redFotos"><Foto campo="avatar_url" titulo="Avatar"/><Foto campo="portada_perfil" titulo="Portada"/></div>}

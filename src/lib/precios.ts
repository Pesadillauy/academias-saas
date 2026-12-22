import "server-only";
import {cache} from "react";
import {cookies,headers} from "next/headers";
import { crearClienteServidor, usuarioActual } from "./supabase/servidor";
import {proveedorParaMoneda} from "@/adaptadores/pagos";
import {divisa,convertir,tarifaPlan,importe,type Tarifa} from "@/dominio/local";
import type {Monto} from "@/dominio/dinero";
import {conDescuento} from "@/dominio/origen";
import {env} from "./env";

export const monedaLocal=cache(async()=>{
 const [h,jar,db]=await Promise.all([headers(),cookies(),crearClienteServidor()]);
 const user = await usuarioActual();
 const perfil=user?(await db.from("perfiles").select("pais").eq("id",user.id).maybeSingle()).data:null;
 const idioma=h.get("accept-language")?.split(/[,;]/)[0].split("-").at(1);
 return divisa(perfil?.pais,jar.get("academia_region")?.value,h.get("cf-ipcountry"),h.get("x-vercel-ip-country"),idioma);
});
const cotizaciones=cache(async():Promise<Record<string,number>>=>{
 try{
 const r=await fetch("https://open.er-api.com/v6/latest/USD",{next:{revalidate:21600},signal:AbortSignal.timeout(2400)});
 if(!r.ok)return {};
 const data=await r.json();
 if(data.base_code==="USD"&&data.rates?.USD===1&&Math.abs(Date.now()-1000*data.time_last_update_unix)<4*86400000)return data.rates;
 }catch{}
 return {};
});
async function resolver(base:Monto,destino:string){
 const local=base.moneda===destino?base:convertir(base,destino,await cotizaciones());
 const demo=env.PROVEEDOR_PAGOS==="demo";
 const cambio=local.moneda!==base.moneda;
 return {base,cobro:demo?local:base,texto:cambio&&!demo?"≈ "+importe(local)+" · Se cobra "+importe(base):importe(local),cambio}
}
export async function precioPlan(tarifas:Tarifa[]){
 const moneda=await monedaLocal();
 const base=tarifaPlan(tarifas,moneda,proveedorParaMoneda);
 return base?resolver(base,moneda):null
}
export async function precioCurso(c:{precio_centavos:number;moneda:string},descuento=0){
 return resolver({centavos:conDescuento(c.precio_centavos,descuento),moneda:c.moneda},await monedaLocal())
}

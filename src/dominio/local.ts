import type { Monto } from "./dinero";

const monedas:Record<string,string>={UY:"UYU",AR:"ARS",CL:"CLP",CO:"COP",MX:"MXN",PE:"PEN",BR:"BRL",PY:"PYG",BO:"BOB",CR:"CRC",DO:"DOP",GT:"GTQ",HN:"HNL",NI:"NIO",VE:"VES",US:"USD",EC:"USD",PA:"USD",SV:"USD",PR:"USD",GB:"GBP",CA:"CAD",AU:"AUD",CH:"CHF",JP:"JPY",IN:"INR",NZ:"NZD",CN:"CNY",ZA:"ZAR",IL:"ILS",PL:"PLN",SE:"SEK",NO:"NOK",DK:"DKK",TR:"TRY"};
for(const k of "ES FR DE IT PT NL AT BE IE FI GR LU EE LT LV SK SI HR CY MT".split(" "))monedas[k]="EUR";
export const zonas:Record<string,string>={Montevideo:"UY",Buenos_Aires:"AR",Santiago:"CL",Bogota:"CO",Lima:"PE",Mexico_City:"MX",Monterrey:"MX",Tijuana:"MX",Cancun:"MX",Sao_Paulo:"BR",Asuncion:"PY",La_Paz:"BO",Costa_Rica:"CR",Santo_Domingo:"DO",Madrid:"ES",Canary:"ES",London:"GB",Paris:"FR",Rome:"IT",Berlin:"DE",Guayaquil:"EC",Caracas:"VE",Guatemala:"GT",New_York:"US",Chicago:"US",Los_Angeles:"US",Toronto:"CA",Panama:"PA",Lisbon:"PT"};
export function divisa(...opciones:(string|null|undefined)[]){
 for(const valor of opciones){const pais=valor?.toUpperCase();if(pais&&Object.hasOwn(monedas,pais))return monedas[pais]}
 return "USD"
}
export type Tarifa={moneda:string;monto_centavos:number;proveedor:string;activo:boolean};
export function tarifaPlan(tarifas:Tarifa[],moneda:string,proveedor:(m:string)=>string){
 const activas=tarifas.filter(x=>x.activo&&x.monto_centavos>0);
 for(const m of new Set([moneda,"USD",...activas.map(x=>x.moneda)])){
 const p=proveedor(m);
 const t=activas.find(x=>x.moneda===m&&x.proveedor===p)??(p==="demo"?activas.find(x=>x.moneda===m):undefined);
 if(t)return {centavos:t.monto_centavos,moneda:m}
 }
}
export function convertir(base:Monto,destino:string,rates:Record<string,number>):Monto{
 const a=rates[base.moneda],b=rates[destino];
 if(base.moneda===destino||!(a>0&&b>0))return base;
 const unidad=["CLP","PYG","JPY"].includes(destino)?100:1;
 const centavos=Math.round(base.centavos*b/a/unidad)*unidad;
 return Number.isSafeInteger(centavos)&&centavos>0?{centavos,moneda:destino}:base
}
export const firmaPrecio=(p:Monto)=>p.moneda+"-"+p.centavos;
export function importe(p:Monto){
 return p.moneda+" "+new Intl.NumberFormat("es-UY",{minimumFractionDigits:p.centavos%100?2:0,maximumFractionDigits:2}).format(p.centavos/100)
}

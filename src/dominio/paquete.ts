export function unidades(valor:string){
 const s=valor.trim().replace(/^\$\s*/,"");
 if(!s)return 0;
 if(/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s))return Number(s.replace(/\./g,"").replace(",","."));
 if(/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(s))return Number(s.replace(/,/g,""));
 return /^\d+(?:[.,]\d{1,2})?$/.test(s)?Number(s.replace(",",".")):NaN
}
export function beneficios(texto:string){return Array.from(new Set(texto.split(/\r?\n/).map(t=>t.trim()).filter(Boolean)))}

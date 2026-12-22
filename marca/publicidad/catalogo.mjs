// Junta todo en una carpeta y escribe catalogo.json, que es lo que lee la subida automática.
// node catalogo.mjs [destino]   (por defecto salida/)
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
import {videos} from './videos.mjs';import {publicaciones,carruseles,historias,imagenes} from './imagenes.mjs';import {pies,etiquetas,google,meta} from './textos.mjs';
const aqui=import.meta.dirname+'/salida/',destino=path.resolve(process.argv[2]||aqui)+'/',errores=[];
const falla=(ok,m)=>{if(!ok)errores.push(m)};
const RUBROS=['barberia','unas','peluqueria-femenina','colorimetria','estetica','maquillaje'];
const TAM={v:[1080,1920],p:[1080,1350]};
const arch=(ruta,extra={})=>{falla(fs.existsSync(aqui+ruta),'falta '+ruta);return {ruta,...extra}};
function pieza(id,clave,tipo,rubro,publico,archivos,canales,alt,mas={}){
 const p=pies[clave];falla(p,'sin texto: '+clave);const [titulo,texto]=p||['',''];falla(!rubro||RUBROS.includes(rubro),'rubro '+rubro);
 const hashtags=['pulsolook',...(publico==='docentes'?[...(rubro?etiquetas[rubro].slice(0,3):etiquetas.general.slice(0,2)),...etiquetas.docentes]:etiquetas[rubro||'general'])];
 falla(titulo.length<=100,'título largo '+id);falla((texto+hashtags.join(' #')).length<2200,'texto largo '+id);
 const pub={estudiantes:'estudiante',docentes:'docente',todos:'todos'}[publico];
 return {id,tipo,rubro:rubro||null,publico:pub,archivos,...mas,canales,titulo,texto,hashtags,alt,enlace:publico==='docentes'?'/fundadores':rubro?'/rubros/'+rubro:'/registro',estado:'listo'}}
const limpio=t=>t.replace(/^\*/,''),frase=es=>es.flatMap(e=>e.txt||[]).slice(0,3).map(t=>limpio(String(t))).join(' ');
const V=videos.map(v=>{const f=`videos/${v.id}.mp4`;let d=0;
 if(fs.existsSync(aqui+f)){const j=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',aqui+f])),s=j.streams.find(x=>x.width);d=+(+j.format.duration).toFixed(1);falla(s.width===1080&&s.height===1920&&s.codec_name==='h264'&&j.streams.some(x=>x.codec_name==='aac')&&d<60&&j.format.size<50e6,'formato '+f)}
 return pieza('video-'+v.id,v.id,'video',v.rubro,v.publico||(v.consejo?'estudiantes':v.rubro?'estudiantes':'todos'),[arch(f,{ancho:1080,alto:1920,duracion:d})],
  v.consejo?['pulsolook_toma','instagram_reel','facebook','tiktok','youtube_short']:['pulsolook_historia','pulsolook_toma','instagram_historia','instagram_reel','facebook','tiktok','youtube_short',...(d>=10&&v.formatos?['google_ads']:[])],
  'Video con texto en pantalla: '+frase(v.escenas),{portada:arch(`videos/${v.id}.jpg`).ruta})});
const dim=f=>({ancho:TAM[f][0],alto:TAM[f][1]});
const I=publicaciones.map(([id,r,p,e])=>pieza('publicacion-'+id,id,'imagen',r,p,[arch(`imagenes/publicacion-${id}.jpg`,dim('p'))],['pulsolook_trabajo','instagram_feed','facebook'],'Imagen con el texto: '+frase([e])));
const C=carruseles.map(([id,r,p,es])=>pieza('carrusel-'+id,id,'carrusel',r,p,es.map((_,i)=>arch(`imagenes/carrusel-${id}-${i+1}.jpg`,dim('p'))),['pulsolook_trabajo','instagram_feed','facebook'],'Carrusel de '+es.length+' imágenes: '+frase(es)));
const H=historias.map(([id,r,p,e])=>pieza('historia-'+id,'historia-'+id,'imagen',r,p,[arch(`imagenes/historia-${id}.jpg`,dim('v'))],['pulsolook_historia','instagram_historia'],'Historia con el texto: '+frase([e])));
// orden: intercala formatos y evita repetir rubro dos veces seguidas
const colas=[V.filter(v=>!v.id.includes('consejo')),C,H,I,V.filter(v=>v.id.includes('consejo'))].map(c=>[...c]),orden=[];let q=0,ult='-';
while(colas.some(c=>c.length)){const c=colas[q++%colas.length];if(!c.length)continue;let i=c.findIndex(x=>(x.rubro||'g')!==ult);if(i<0)i=0;const [x]=c.splice(i,1);ult=x.rubro||'g';orden.push(x)}
const piezas=orden.map((p,i)=>({...p,orden:i+1}));
falla(new Set(piezas.map(p=>p.id)).size===piezas.length,'ids repetidos');
for(const [g,t] of Object.entries(google)){t.titulos.forEach(x=>falla(x.length<=30,`${g} título ${x.length}: ${x}`));falla(t.titulos.length<=15&&t.titulos.some(x=>x.length<=15),'títulos '+g);[...t.titulos_largos,...t.descripciones].forEach(x=>falla(x.length<=90,`${g} ${x.length}: ${x}`));falla(t.descripciones.length<=5&&t.titulos_largos.length<=5,'cantidad '+g)}
imagenes.forEach(x=>arch(x.ruta));
if(errores.length){console.error(errores.join('\n'));process.exit(1)}
if(destino!==aqui)for(const d of ['videos','imagenes','anuncios-google','perfil'])fs.cpSync(aqui+d,destino+d,{recursive:true});
fs.writeFileSync(destino+'catalogo.json',JSON.stringify({version:1,piezas},null,1));
fs.writeFileSync(destino+'anuncios-google/textos.json',JSON.stringify({google,meta},null,1));
console.log(piezas.length,'piezas;',piezas.map(p=>p.tipo).join().match(/video/g).length,'videos;',imagenes.length,'imágenes');

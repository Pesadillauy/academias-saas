import fs from 'fs';import {logo,wm} from './logo.js';import {icons,art} from './icons.js';
const b64=p=>fs.readFileSync(p).toString('base64'),aqui=import.meta.dirname+'/',nm=aqui+'node_modules/';
const fonts=`@font-face{font-family:"Plus Jakarta Sans";font-weight:200 800;font-display:block;src:url(data:font/woff2;base64,${b64(nm+'@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2')}) format("woff2")}
@font-face{font-family:"Inter";font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${b64(nm+'@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format("woff2")}`;
const out=aqui+'dist/';fs.mkdirSync(out,{recursive:true});
const travel=wm.barR.toFixed(1);
for(const f of ['splash','carga','cierre-vivo','promo']){
 if(!fs.existsSync(`${aqui}${f}.html`))continue;
 let h=fs.readFileSync(`${aqui}${f}.html`,'utf8');
 h=h.replace(/\{\{(\w+)(?::(\w+))?\}\}/g,(m,k,a)=>({FONTS:()=>fonts,LOGO:()=>logo({id:'a'}),LOGOGOLD:()=>logo({gold:true,id:'g'}),LOGOMINI:()=>logo({id:'m'+Math.random().toString(36).slice(2,6)}),TRAVEL:()=>travel,ICON:()=>icons[a],ART:()=>art[a](),WM:()=>JSON.stringify({W:wm.W,H:wm.H,barL:wm.barL,barR:wm.barR,barH:wm.barH}),GSAP:()=>fs.readFileSync(nm+'gsap/dist/gsap.min.js','utf8').replace(/\/\/# source.*/,'')})[k]());
 fs.writeFileSync(out+f+'.html',h);
}
fs.writeFileSync(out+'logo-oro-lino.svg',logo().replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
fs.writeFileSync(out+'logo-dorado.svg',logo({gold:true}).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));

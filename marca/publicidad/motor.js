// Arma una pieza (video o imagen) a partir de una lista de escenas. Los tiempos van en pulsos de la música.
window.listo=(async()=>{
// las letras tienen que estar cargadas antes de medir los titulares
await Promise.all(['800 40px "Plus Jakarta Sans"','700 40px "Plus Jakarta Sans"','500 40px Inter','600 40px Inter','700 40px Inter','400 40px Inter'].map(f=>document.fonts.load(f)));
const P=window.PIEZA,F=P.formato,st=document.getElementById('st');st.className=F;
const FW=st.offsetWidth,FH=st.offsetHeight,B=60/(P.bpm||120),EST=!!P.estatica;
const alto=F==='v',ancho=F==='h'||F==='gh',T=gsap.timeline({paused:true}),E='power3.out',cortes=[];
const css=getComputedStyle(st),MX=parseFloat(css.getPropertyValue('--mx')),AR=parseFloat(css.getPropertyValue('--arriba')),AB=parseFloat(css.getPropertyValue('--abajo'));
const HOJA='M0 1000C140 420 260 0 520 0H2600C2480 600 2340 1000 2080 1000Z';
const BARRA=(c)=>`<svg viewBox="0 0 1000 200" preserveAspectRatio="none"><path fill="${c}" d="M0 200C22 84 42 0 84 0H1000C980 120 957 200 915 200Z"/></svg>`;
const url=n=>`url('fotos/${n}.jpg')`,img=(f)=>typeof f==='string'?{n:f}:f;
const el=(h,p=st)=>{const t=document.createElement('template');t.innerHTML=h.trim();const e=t.content.firstChild;p.append(e);return e};
const LI={inicio:'M4 11 12 4l8 7v9h-5v-5H9v5H4Z',cursos:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14',aprender:'M4 5h16v14H4ZM10 9v6l5-3Z',comunidad:'M4 5h16v11H11l-4 4v-4H4Z',perfil:'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21q0-7 8-7t8 7',me:'M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2 4.3 4.3 0 0 1 8 2c0 6-8 11-8 11Z',subir:'M12 16V4M7 9l5-5 5 5M4 15v5h16v-5'};
const li=(n,k='')=>`<svg class="li ${k}" viewBox="0 0 24 24"><path d="${LI[n]}"/></svg>`;
const icono=(n)=>window.ICONOS[n];
let t=0;
const ver=(e,a,b)=>{T.set(e,{visibility:'visible'},a);if(b!=null)T.set(e,{visibility:'hidden'},b)};
// titular: cada linea sube desde su mascara; una linea con * va sobre la hoja dorada
function titular(caja,lineas,max,anchoMax){
 const d=el(`<div class="d"></div>`,caja);
 lineas.forEach(l=>{const r=l[0]==='*';d.insertAdjacentHTML('beforeend',r?`<span class="ln r"><span class="re">${BARRA(caja.closest('.oro,.lino')?'#0B0C0E':'#D4AF37')}${l.slice(1)}</span></span>`:`<span class="ln"><span>${l}</span></span>`)});
 d.style.fontSize='100px';let w=0;d.querySelectorAll('.ln>span').forEach(s=>w=Math.max(w,s.offsetWidth-(s.className==='re'?12:0)));
 d.style.fontSize=Math.min(max,100*anchoMax/w)+'px';return d}
function entrar(d,a,paso=.09){d.querySelectorAll('.ln>span').forEach((s,i)=>{
 if(s.className==='re')T.fromTo(s,{clipPath:'inset(-5% 100% -5% 0)'},{clipPath:'inset(-5% 0% -5% 0)',duration:.42,ease:'power3.inOut'},a+i*paso);
 else T.fromTo(s,{yPercent:118},{yPercent:0,duration:.45,ease:E},a+i*paso)})}
const MAXT={v:128,h:124,q:104,p:116,gh:68,gq:118,gv:96}[F];
const anchoTx=()=>ancho?FW*.52-MX:FW-2*MX;
// {clip,desde,n}: filmación en los verticales; en los demás formatos y en las imágenes queda la foto n
const tomas=[];
function foto(sc,f,a,dur){f=img(f);
 if(f.clip&&alto&&!EST){const e=el(`<img class="fo" alt="" style="object-fit:cover;width:100%;height:100%;object-position:${f.cp||'50% 50%'};${f.o?`filter:brightness(${f.o})`:''}">`,sc),n=window.CLIPS[f.clip],de=Math.round((f.desde||0)*30);
  if(de+Math.round(dur*30)>n)throw Error(`la filmación ${f.clip} no alcanza: ${(n/30-dur).toFixed(1)} s como máximo en "desde"`);
  tomas.push({e,a,dur,ir:x=>`clips/${f.clip}/${1+de+Math.min(Math.round(dur*30)-1,Math.max(0,Math.floor((x-a)*30+.01)))}.jpg`});
  T.fromTo(e,{scale:1},{scale:1.06,duration:dur,ease:'none'},a);return e}
 const e=el(`<div class="fo" style="background-image:${url(f.n)};background-position:${(ancho?f.ph:null)||f.p||'50% 50%'};${f.o?`filter:brightness(${f.o})`:''}"></div>`,sc);
 const z=f.z||1.12;if(!EST)T.fromTo(e,{scale:f.sale?z:1.0,xPercent:0},{scale:f.sale?1:z,duration:dur,ease:'none'},a);return e}
const ESC={
 foto(s,a,d){const sc=el(`<section class="sc"></section>`),l=ancho?'bajo':(s.lugar||'bajo');foto(sc,s.foto,a,d);
  if(s.txt||s.sub){el(`<div class="vel ${l}"></div>`,sc);const c=el(`<div class="tx ${ancho?'medio':l}"></div>`,sc);
   if(s.txt){entrar(titular(c,s.txt,s.max||MAXT,anchoTx()),a+(s.hoja?.12:.02))}
   if(s.sub){const p=el(`<p class="sub">${s.sub}</p>`,c);T.fromTo(p,{opacity:0,y:22},{opacity:1,y:0,duration:.4,ease:E},a+.12+(s.txt?.09*s.txt.length+.12:0))}
   if(s.boton)el(`<div><span class="pi boton">${s.boton}</span></div>`,c)}
  return sc},
 // varias fotos, una por pulso, con el mismo texto encima
 rafaga(s,a,d){const sc=el(`<section class="sc"></section>`),n=s.fotos.length,u=d/n;
  s.fotos.forEach((f,i)=>{const e=foto(sc,f,a+i*u,u);T.set(e,{visibility:i?'hidden':'visible'},a);if(i)T.set(e,{visibility:'visible'},a+i*u)});
  const l=ancho?'bajo':(s.lugar||'bajo');
  if(s.txt||s.palabras)el(`<div class="vel ${l}"></div>`,sc);
  if(s.txt)entrar(titular(el(`<div class="tx ${ancho?'medio':l}"></div>`,sc),s.txt,s.max||MAXT,anchoTx()),a+.02);
  if(s.palabras)s.palabras.forEach((p,i)=>{const c=el(`<div class="tx ${ancho?'medio':l}"></div>`,sc);const h=titular(c,[p],s.max||MAXT*1.35,anchoTx());T.set(c,{visibility:'hidden'},a);T.set(c,{visibility:'visible'},a+i*u);T.set(c,{visibility:'hidden'},a+(i+1)*u);
   T.fromTo(h.querySelector('.ln>span'),{yPercent:60},{yPercent:0,duration:.25,ease:E},a+i*u)});
  return sc},
 icono(s,a,d){const sc=el(`<section class="sc ${s.fondo||'graf'}"></section>`),L=ancho?FH*.74:FW*(F==='q'?.6:.78);
  const m=el(`<div class="mo" style="width:${L}px;left:${ancho?MX:(FW-L)/2}px;top:${ancho?(FH-L)/2:F==='q'?70:FH*.2}px">${icono(s.icono)}</div>`,sc);
  T.fromTo(m,{scale:1.14,rotation:s.gira||-4},{scale:1,rotation:0,duration:d,ease:E},a);mover(m,s.icono,a,d);
  const c=el(`<div class="tx" style="${ancho?`left:${FW*.5}px;top:0;bottom:0;display:flex;align-items:center`:`text-align:center;top:${F==='q'?FH*.74:FH*.685}px`}"></div>`,sc);
  const h=titular(c,[s.txt],MAXT*1.3,ancho?FW*.5-MX:FW-2*MX);h.style.margin=ancho?'':'0 auto';T.fromTo(h,{y:44},{y:0,duration:.3,ease:E},a);return sc},
 frase(s,a,d){const sc=el(`<section class="sc ${s.fondo||'graf'}"></section>`);
  const c=el(`<div class="tx ${s.foto||s.icono?(ancho?'medio':'bajo'):'medio'}"></div>`,sc);
  if(s.foto){const f=img(s.foto),w=ancho?FW*.5:FW*1.0,h=ancho?FH*.62:F==='v'?FH*.36:FH*.42;
   const m=`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 560' preserveAspectRatio='none'><path d='M0 560C54 235 100 0 200 0H1000V560Z'/></svg>`)}")`;
   const v=el(`<div class="ven" style="width:${w}px;height:${h}px;right:0;top:${ancho?(FH-h)/2:AR*.9}px;-webkit-mask-image:${m.replace(/"/g,'&quot;')};mask-image:${m.replace(/"/g,'&quot;')}"></div>`,sc);
   foto(v,f,a,d);if(!EST)T.fromTo(v,{x:w},{x:0,duration:.55,ease:E},a+.05)}
  if(s.icono){const L=ancho?FH*.6:F==='v'?620:FH*.4,m=el(`<div class="mo" style="width:${L}px;${ancho?`right:${MX}px;top:${(FH-L)/2}px`:`left:${MX-20}px;top:${AR}px`}">${icono(s.icono)}</div>`,sc);T.fromTo(m,{x:-60,opacity:0},{x:0,opacity:1,duration:.45,ease:E},a);mover(m,s.icono,a+.1,Math.min(d,1.2))}
  const h=titular(c,s.txt,s.max||MAXT*1.1,anchoTx());entrar(h,a+(s.hoja?.12:.02),s.paso||.09);
  if(s.sub){const p=el(`<p class="sub">${s.sub}</p>`,c);T.fromTo(p,{opacity:0,y:22},{opacity:1,y:0,duration:.4,ease:E},a+.3+.09*s.txt.length)}
  if(s.boton)el(`<div><span class="pi boton">${s.boton}</span></div>`,c);
  return sc},
 paso(s,a,d){const sc=el(`<section class="sc graf"></section>`),w=ancho?FW*.5:FW,h=ancho?FH:F==='v'?FH*.55:FH*.54;
  const m=ancho?`<path d='M200 0H1000V1000H0C54 640 100 300 200 0Z'/>`:`<path d='M0 0H1000V640C968 860 930 1000 830 1000H0Z'/>`;
  const u=`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000' preserveAspectRatio='none'>${m}</svg>`)}")`.replace(/"/g,'&quot;');
  const v=el(`<div class="ven" style="width:${w}px;height:${h}px;${ancho?'right:0':'left:0'};top:0;-webkit-mask-image:${u};mask-image:${u}"></div>`,sc);foto(v,s.foto,a,d);if(!EST)T.fromTo(v,{y:-70},{y:0,duration:.5,ease:E},a);
  const c=el(`<div class="tx" style="${ancho?`top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;right:${FW*.5}px`:`top:${h+(F==='v'?70:52)}px`}"></div>`,sc);
  const f=el(`<div class="pz"></div>`,c),nn=el(`<b style="font-size:${F==='v'?210:F==='gh'?110:170}px">${s.n}</b>`,f),x=el(`<div style="flex:1"></div>`,f);
  const g=titular(x,s.txt,F==='v'?86:F==='h'?80:72,(ancho?FW*.5-MX:FW-2*MX)-(F==='v'?180:150));
  T.fromTo(nn,{y:60,opacity:0},{y:0,opacity:1,duration:.35,ease:E},a+.05);entrar(g,a+.12);
  const p=el(`<p class="sub">${s.sub}</p>`,c);T.fromTo(p,{opacity:0,y:22},{opacity:1,y:0,duration:.4,ease:E},a+.4);return sc},
 camino(s,a,d){const sc=el(`<section class="sc graf"></section>`),chico=F!=='v'&&!ancho;
  const c=el(`<div class="tx ${ancho?'medio':'alto'}"></div>`,sc),h=titular(c,s.txt,chico?84:112,ancho?FW*.45-MX:FW-2*MX);entrar(h,a+(s.hoja?.12:.02));
  const g=el(`<div class="cam"></div>`,sc),ms=s.modulos;
  const OK=`<svg viewBox="0 0 76 76" class="ok"><circle cx="38" cy="38" r="36" fill="#D4AF37"/><path d="M23 39l11 11 20-23" fill="none" stroke="#0B0C0E" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const CA=`<svg viewBox="0 0 76 76" class="ca" fill="none" stroke="#8B93A3" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="18" y="34" width="40" height="30" rx="7"/><path class="arco" d="M27 34v-8a11 11 0 0 1 22 0v8"/></svg>`;
  const AB_=`<svg viewBox="0 0 76 76" class="ab"><circle cx="38" cy="38" r="36" fill="#00D1FF"/><path d="M31 24l22 14-22 14Z" fill="#0B0C0E"/></svg>`;
  ms.forEach((m,i)=>{const e=el(`<div class="md"><div class="im" style="background-image:${url(m[1])}"></div><div class="t"><div class="d">${m[0]}</div><small>${i===0?'<span>Aprobado</span>':i===1?'<span class="e1">Práctica enviada</span><span class="e2" style="color:#D4AF37">Aprobado</span>':i===2?'<span class="e1">Se abre con tu práctica</span><span class="e2" style="color:#00D1FF">Ya podés empezar</span>':'<span>Bloqueado</span>'}</small></div><div class="es">${i===0?OK:i===1?OK:i===2?CA+AB_:CA}</div></div>`,g);
   T.fromTo(e,{x:FW},{x:0,duration:.45,ease:E},a+.15+i*B/2);
   if(i>1)T.set(e.querySelector('.im'),{filter:'grayscale(1) brightness(.5)'},0);
   const t1=a+d*.48,t2=t1+B;
   if(i===1){T.set(e.querySelector('.ok'),{scale:0,transformOrigin:'50% 50%'},0).to(e.querySelector('.ok'),{scale:1,duration:.4,ease:'back.out(1.8)'},t1);T.set(e.querySelector('.e2'),{opacity:0},0).set(e.querySelector('.e2'),{opacity:1},t1).set(e.querySelector('.e1'),{opacity:0},t1);T.to(e,{borderColor:'#D4AF37',duration:.2},t1)}
   if(i===2){T.set(e.querySelector('.ab'),{scale:0,transformOrigin:'50% 50%'},0).to(e.querySelector('.ca'),{opacity:0,duration:.15},t2).to(e.querySelector('.ab'),{scale:1,duration:.4,ease:'back.out(1.8)'},t2);T.set(e.querySelector('.e2'),{opacity:0},0).set(e.querySelector('.e2'),{opacity:1},t2).set(e.querySelector('.e1'),{opacity:0},t2);T.to(e.querySelector('.im'),{filter:'grayscale(0) brightness(1)',duration:.3},t2).to(e,{borderColor:'#00D1FF',duration:.2},t2)}});
  const H=g.offsetHeight;g.style.top=(ancho?(FH-H)/2:AR+h.offsetHeight+(chico?44:90))+'px';return sc},
 telefono(s,a,d){const sc=el(`<section class="sc ${s.fondo||'graf'}"></section>`),c=el(`<div class="tx ${ancho?'medio':'alto'}"></div>`,sc);
  const h=titular(c,s.txt,F==='v'?116:F==='h'?124:88,ancho?FW*.52-MX:FW-2*MX);entrar(h,a+(s.hoja?.12:.02));
  if(s.sub&&ancho)el(`<p class="sub">${s.sub}</p>`,c);
  const k=ancho?1.42:F==='v'?1.86:1.5,x=ancho?FW-390*k-MX*1.6:(FW-390*k)/2,y=ancho?AR*.9:AR+h.offsetHeight+(F==='v'?80:50);
  const p=el(`<div class="ph" style="left:${x}px;top:${y}px;zoom:1"><div class="cu"><div class="scr"><div class="isla"></div><div class="sb"><span>9:41</span><i></i></div></div></div></div>`,sc);
  T.fromTo(p,{y:150,scale:k},{y:0,scale:k,duration:.6,ease:E},a+.02);PANT[s.pantalla](p.querySelector('.scr'),s,a,d);return sc},
 tonos(s,a,d){const sc=el(`<section class="sc graf"></section>`),c=el(`<div class="tx ${ancho?'medio':'bajo'}"></div>`,sc);
  const cs=['#0E0B0A','#1C1310','#2E1C14','#43281A','#5E3A22','#7E5230','#A06E40','#C08F55','#D9B273','#EDD6A2'];
  const g=el(`<div class="tn" style="top:0;height:${ancho?FH*1:FH*.5}px;${ancho?`left:${FW*.52}px`:''}"></div>`,sc);
  cs.forEach((k,i)=>{const e=el(`<div style="background:${k};color:${i>5?'#0B0C0E':'#F4F5F7'}">${i+1}</div>`,g);T.fromTo(e,{yPercent:-100},{yPercent:0,duration:.5,ease:E},a+i*B/8);
   if(s.marca===i+1)T.to(e,{yPercent:14,duration:.4,ease:E},a+d*.5)});
  g.style.overflow='visible';entrar(titular(c,s.txt,MAXT,anchoTx()),a+.1);if(s.sub){const p=el(`<p class="sub">${s.sub}</p>`,c);T.fromTo(p,{opacity:0,y:22},{opacity:1,y:0,duration:.4,ease:E},a+.5)}return sc},
 // piezas de perfil: logo solo, icono para destacadas y portada de red social
 logo(s){const sc=el(`<section class="sc fin">${window.LOGO}</section>`),k=FW*(s.escala||.72);sc.firstElementChild.style.cssText=`width:${k}px;left:${(FW-k)/2}px;top:${(FH-k*148.1/643.2)/2}px`;return sc},
 inicial(){const sc=el(`<section class="sc fin">${window.INICIAL}</section>`);sc.firstElementChild.style.cssText=`position:absolute;inset:0;width:100%;height:100%`;sc.querySelector('rect').setAttribute('rx',0);return sc},
 sello(s){const sc=el(`<section class="sc graf"></section>`),L=s.escala?FW*s.escala:400;el(`<div class="mo" style="width:${L}px;left:${(FW-L)/2}px;top:${(FH-L)/2}px">${icono(s.icono)}</div>`,sc);return sc},
 portada(s,a,d){const sc=el(`<section class="sc fin"></section>`),n=s.fotos.length,w=FW*1.1/n,g=w*.28;
  s.fotos.forEach((f,i)=>{f=img(f);const e=el(`<div style="position:absolute;top:0;height:100%;left:${i*w-g-FW*.05}px;width:${w+g*2}px;clip-path:polygon(${g*2/(w+g*2)*100}% 0,100% 0,${w/(w+g*2)*100}% 100%,0 100%);background:${url(f.n)} ${f.p||'50% 50%'}/cover"></div>`,sc)});
  el(`<div style="position:absolute;inset:0;background:rgba(11,12,14,.74)"></div>`,sc);el(window.LOGO,sc);const k=FW*s.escala,L=sc.lastElementChild,y=(FH-k*.36)/2;L.style.cssText=`width:${k}px;left:${(FW-k)/2}px;top:${y}px`;el(`<div class="c" style="top:${y+k*.27}px;font-size:${k*.062}px;font-weight:500">El ritmo detrás de cada look.</div>`,sc);return sc},
 fin(s,a,d){const sc=el(`<section class="sc fin">${window.LOGO}</section>`),L=sc.querySelector('.logo'),k=ancho?FW*.42:FW*.72,y=F==='v'?FH*.37:F==='h'?FH*.25:FH*.24;
  L.style.cssText=`width:${k}px;left:${(FW-k)/2}px;top:${y}px`;const lh=k*148.1/643.2;
  T.fromTo(L.querySelector('.bar'),{x:-660},{x:0,duration:.5,ease:E},a+.05);
  T.fromTo(L.querySelectorAll('.lt'),{y:120},{y:0,duration:.5,ease:E,stagger:.035},a+.12);
  const z=F==='v'?50:F==='gh'?30:44,e1=el(`<div class="c" style="top:${y+lh+z*.9}px;font-size:${z}px;font-weight:500">El ritmo detrás de cada look.</div>`,sc);T.fromTo(e1,{opacity:0,y:20},{opacity:1,y:0,duration:.4,ease:E},a+.55);
  const e2=el(`<div class="c" style="top:${y+lh+z*(F==='v'?5.4:4.2)}px"><span class="pi" style="font-size:${z}px;padding:${z*.62}px ${z*1.25}px">${s.boton}</span></div>`,sc);T.fromTo(e2,{opacity:0,scale:.92},{opacity:1,scale:1,duration:.4,ease:'back.out(1.6)'},a+.85);
  if(s.nota){const e3=el(`<div class="c" style="top:${y+lh+z*(F==='v'?8.6:7.3)}px;font-size:${z*.78}px;color:#A3AAB8;font-weight:500">${s.nota}</div>`,sc);T.fromTo(e3,{opacity:0},{opacity:1,duration:.4},a+1.05)}return sc}
};
function mover(m,n,a,d){const q=x=>m.querySelector(x),qa=x=>m.querySelectorAll(x);
 if(n==='clipper'){T.fromTo(q('.cBody'),{y:26},{y:-6,duration:d,ease:'power2.out'},a);T.fromTo(q('.cTeeth'),{x:-3},{x:3,duration:.05,repeat:Math.max(1,Math.round(d/.05)-1),yoyo:true,ease:'none'},a)}
 if(n==='tijera')qa('.sA,.sB').forEach(e=>T.fromTo(e,{attr:{transform:'rotate(27 100 112)'}},{attr:{transform:'rotate(5 100 112)'},duration:.24,ease:'power2.in'},a+.06));
 if(n==='bowl')T.fromTo(q('.bBr'),{attr:{transform:'translate(122 66) rotate(20)'}},{attr:{transform:'translate(112 98) rotate(34)'},duration:.42,ease:'power2.inOut'},a+.02);
 if(n==='una')T.fromTo(q('.uFill'),{attr:{y:122}},{attr:{y:14},duration:.4,ease:'power2.inOut'},a+.04);
 if(n==='navaja')T.fromTo(q('.nHoja'),{attr:{transform:'rotate(10)'}},{attr:{transform:'rotate(-52)'},duration:.36,ease:E},a+.02);
 if(n==='peine')T.fromTo(q('.pE'),{x:-24},{x:8,duration:d,ease:'power2.out'},a);
}
const nav=(n)=>`<div class="nav">${[['inicio','Inicio'],['cursos','Cursos'],['aprender','Aprender'],['comunidad','Comunidad'],['perfil','Mi perfil']].map(([i,x])=>`<span class="${i===n?'a':''}">${li(i)}${x}</span>`).join('')}</div>`;
const PANT={
 muro(p,s,a,d){el(`<div class="top">${window.LOGO2}</div>`,p);const f=el(`<div class="feed">${s.posts.map(([ic,r,ft,tx])=>`<div class="post"><div class="who"><span class="av">${ic?icono(ic):'Vos'}</span><span>Tu perfil<small>${r}</small></span></div><div class="im" style="background-image:${url(ft)}"></div><div class="ft">${li('me','cz')}${li('comunidad')}<span>${tx}</span></div></div>`).join('')}</div>`,p);el(nav('inicio'),p);
  const n=s.posts.length;for(let i=1;i<n;i++)T.to(f,{y:-456*i,duration:.5,ease:'power3.inOut'},a+d*i/n-.1);
  f.querySelectorAll('.cz').forEach((e,i)=>T.to(e,{fill:'#D4AF37',color:'#D4AF37',duration:.01},a+d*(i+.55)/n).fromTo(e,{scale:1,transformOrigin:'50% 50%'},{scale:1.4,duration:.11,yoyo:true,repeat:1},a+d*(i+.55)/n))},
 entrega(p,s,a,d){el(`<div class="top" style="font:700 17px 'Plus Jakarta Sans';padding-top:62px"><span>${s.docente?'Práctica recibida':'Tu práctica'}</span><small style="font:500 13px Inter;color:#8B93A3;margin-top:3px">${s.modulo}</small></div>`,p);
  const im=el(`<div style="position:absolute;left:16px;right:16px;top:118px;height:330px;border-radius:18px;background:${url(s.foto)} center/cover"></div>`,p);
  const bar=el(`<div style="position:absolute;left:16px;right:16px;top:464px;height:6px;border-radius:3px;background:#242933;overflow:hidden"><i style="display:block;height:100%;background:#00D1FF;transform-origin:0 0"></i></div>`,p);
  T.fromTo(bar.firstChild,{scaleX:.05},{scaleX:1,duration:d*.28,ease:'power1.inOut'},a+.3);
  const e=el(`<div style="position:absolute;left:16px;right:16px;top:482px;font-size:15px;font-weight:600;height:24px"><span style="position:absolute">${s.docente?'Abriendo la foto':'Subiendo la foto'}</span><span style="position:absolute;opacity:0">${s.docente?'De tu alumno':'Enviada a tu docente'}</span></div>`,p),t1=a+.3+d*.28;T.set(e.children[0],{opacity:0},t1).set(e.children[1],{opacity:1},t1);
  const k=el(`<div class="cm" style="position:absolute;left:16px;right:16px;top:520px"><span class="av">${icono(s.icono)}</span><span><small style="margin:0 0 3px">${s.docente?'Tu corrección':'Tu docente'}</small>${s.comentario}</span></div>`,p);T.fromTo(k,{opacity:0,y:26},{opacity:1,y:0,duration:.35,ease:E},a+d*.45);
  const o=el(`<div style="position:absolute;left:16px;right:16px;top:650px;border-radius:99px;background:#D4AF37;color:#0B0C0E;font:700 16px Inter;text-align:center;padding:14px">Práctica aprobada</div>`,p);T.fromTo(o,{opacity:0,scale:.9},{opacity:1,scale:1,duration:.35,ease:'back.out(1.8)'},a+d*.68)},
 vivo(p,s,a,d){const c=el(`<div style="position:absolute;inset:0 0 auto;height:420px;overflow:hidden"></div>`,p);foto(c,s.foto,a,d);
  el(`<div style="position:absolute;top:58px;left:16px;z-index:3"><span class="vivo"><b></b>EN VIVO</span></div>`,p);
  el(`<div style="position:absolute;top:438px;left:18px;right:18px"><div class="d" style="font-size:23px;line-height:1.15">${s.clase}</div></div>`,p);
  const g=el(`<div style="position:absolute;left:18px;right:18px;top:508px;display:grid;gap:10px"></div>`,p);
  s.chat.forEach(([q,x],i)=>{const e=el(`<div class="cm"><span><small style="margin:0 0 2px;color:${q==='Docente'?'#D4AF37':'#8B93A3'}">${q}</small>${x}</span></div>`,g);T.fromTo(e,{opacity:0,y:20},{opacity:1,y:0,duration:.3,ease:E},a+d*(.18+i*.22))})},
 academia(p,s,a,d){const c=el(`<div style="position:absolute;inset:0 0 auto;height:250px;overflow:hidden"></div>`,p);foto(c,s.foto,a,d);
  el(`<div style="position:absolute;top:206px;left:18px;width:88px;height:88px;border-radius:50%;background:#D4AF37;color:#0B0C0E;border:4px solid #0B0C0E;display:grid;place-items:center;font:800 16px/1.05 'Plus Jakarta Sans';text-align:center">Tu<br>logo</div>`,p);
  el(`<div style="position:absolute;top:304px;left:18px;right:18px"><div class="d" style="font-size:27px">Tu academia</div><p style="color:#A3AAB8;font-size:14.5px;margin-top:6px">${s.rubro}</p></div>`,p);
  const g=el(`<div style="position:absolute;left:18px;right:18px;top:384px;display:grid;gap:12px"></div>`,p);
  s.cursos.forEach(([x,y,f],i)=>{const e=el(`<div style="display:flex;gap:14px;align-items:center;background:#14171D;border:1px solid #242933;border-radius:16px;overflow:hidden;height:96px"><div style="width:96px;height:100%;background:${url(f)} center/cover"></div><div><div style="font:700 16.5px 'Plus Jakarta Sans'">${x}</div><small style="color:#A3AAB8;font-size:13px">${y}</small></div></div>`,g);T.fromTo(e,{opacity:0,y:36},{opacity:1,y:0,duration:.35,ease:E},a+.35+i*B)});el(nav('cursos'),p)}
};
const hojaSvg=el(`<svg id="hoja" viewBox="0 0 2600 1000" preserveAspectRatio="none"><path fill="#D4AF37" d="${HOJA}"/></svg>`);
const bw=FW*2.1;hojaSvg.style.width=bw+'px';
P.escenas.forEach((s,i)=>{const d=(s.pulsos||4)*B,sc=ESC[s.tipo](s,t,d),ult=i===P.escenas.length-1;ver(sc,t,ult?null:t+d);
 if(s.firma){if(s.firma==='arriba')el(`<div class="vel" style="background:linear-gradient(to bottom,rgba(11,12,14,.72) 0,rgba(11,12,14,0) 30%)"></div>`,sc);const w=ancho?FW*.17:FW*.27;const f=el(`<div class="fi" style="width:${w}px;${s.firma==='foto'?`left:${MX}px;top:${AR*.9+FH*(F==='v'?.36:.42)+(F==='v'?56:64)}px`:s.firma==='abajo'?`left:${MX}px;bottom:${AR*.8}px`:`left:${MX}px;top:${AR*.8}px`}">${window.LOGO2}</div>`,sc);f.firstElementChild.style.width='100%'}
 if(s.extra)el(s.extra,sc);
 if(s.hoja&&i){T.set(hojaSvg,{visibility:'visible'},t-.26);T.fromTo(hojaSvg,{x:-bw},{x:FW,duration:.56,ease:'sine.inOut',immediateRender:false},t-.28);T.set(hojaSvg,{visibility:'hidden'},t+.3);cortes.push(+t.toFixed(3))}
 t+=d});
st.append(hojaSvg);T.set({},{},t);
window.INFO={duracion:t,cortes};
T.time(t).time(0);window.seek=x=>{T.time(x);return Promise.all(tomas.filter(c=>x>=c.a-.02&&x<c.a+c.dur+.02).map(c=>{c.e.src=c.ir(x);return c.e.decode()}))};
const us=new Set([...document.querySelectorAll('[style*="fotos/"]')].map(e=>e.style.backgroundImage.match(/"(.+?)"/)[1]));
await Promise.all([...us].map(u=>{const i=new Image();i.src=u;return i.decode()}));
})();

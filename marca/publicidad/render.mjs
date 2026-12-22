// node render.mjs videos [id,id] [--ver]      arma los MP4 en salida/videos (--ver: solo una hoja de cuadros en tmp/)
// node render.mjs portadas [id,id]             rehace solo la imagen de tapa de cada video
// node render.mjs imagenes [id,id]            arma los JPG en salida/imagenes, anuncios-google y perfil
import fs from 'fs';import path from 'path';import {createRequire} from 'module';import {spawn,execFileSync} from 'child_process';
import {icons} from '../fuente/icons.js';import {logo} from '../fuente/logo.js';
// los demás íconos vienen de marca/fuente
icons.labial=`<svg class="ic" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M66 116h68v66q0 8-8 8H74q-8 0-8-8Z"/><path d="M74 116V84h52v32"/><path d="M82 84V40Q84 18 118 10V84M66 136h68"/></svg>`;
const {chromium}=createRequire(import.meta.url)('playwright');
const aqui=import.meta.dirname+'/',nm=aqui+'node_modules/',FPS=30;
const TAM={v:[1080,1920],h:[1920,1080],q:[1080,1080],p:[1080,1350],gh:[1200,628],gq:[1200,1200],gv:[960,1200],fb:[1640,624],yt:[2560,1440],uno:[1080,1080],lh:[1200,300],lq:[1200,1200]};
const TEMA={oro:120,calle:96,taller:90,noche:110};
const TMP=`${aqui}pieza.tmp-${process.pid}.html`; // uno por proceso, para poder correr dos a la vez
const b64=p=>fs.readFileSync(p).toString('base64');
const letra=(n,f,r)=>`@font-face{font-family:"${n}";font-weight:${r};font-display:block;src:url(data:font/woff2;base64,${b64(nm+f)}) format("woff2")}`;
fs.writeFileSync(TMP,`<!doctype html><html lang="es"><meta charset="utf-8"><style>${letra('Plus Jakarta Sans','@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2','200 800')}${letra('Inter','@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','100 900')}${fs.readFileSync(aqui+'motor.css')}</style><body><div id="st"></div>
<script>${fs.readFileSync(nm+'gsap/dist/gsap.min.js','utf8').replace(/\/\/# source.*/,'')}</script><script>window.ICONOS=${JSON.stringify(icons)};window.INICIAL=${JSON.stringify(fs.readFileSync(aqui+'../../src/app/icon.svg','utf8'))};window.LOGO=${JSON.stringify(logo({gold:true,id:'g'}))};window.LOGO2=${JSON.stringify(logo({id:'l'}))};;window.CLIPS=${JSON.stringify(Object.fromEntries(Object.keys(JSON.parse(fs.readFileSync(aqui+'clips.json'))).map(n=>[n,fs.existsSync(aqui+'clips/'+n)?fs.readdirSync(aqui+'clips/'+n).length:0])))}</script><script>${fs.readFileSync(aqui+'motor.js')}</script></body></html>`);
const [,,modo='videos',filtro,...op]=process.argv,ver=process.argv.includes('--ver'),ids=filtro&&!filtro.startsWith('--')?filtro.split(','):null;
fs.mkdirSync(aqui+'tmp',{recursive:true});
const br=await chromium.launch({args:['--no-sandbox','--force-color-profile=srgb','--allow-file-access-from-files']});
async function abrir(pieza){const [w,h]=TAM[pieza.formato];const c=await br.newContext({viewport:{width:w,height:h}}),p=await c.newPage();p.on('pageerror',e=>console.log('ERROR',pieza.id,e.message));
 await p.addInitScript(x=>{window.PIEZA=x},pieza);await p.goto('file://'+TMP);await p.evaluate(()=>window.listo);return p}
const cerrar=p=>p.context().close();
async function video(v,f){
 const nombre=v.id+(f==='v'?'':{h:'-horizontal',q:'-cuadrado'}[f]),p=await abrir({...v,formato:f,bpm:TEMA[v.tema]}),{duracion,cortes}=await p.evaluate(()=>window.INFO);
 const cuadro=async t=>{await p.evaluate(x=>window.seek(x),t);return p.screenshot({type:'jpeg',quality:93})};
 if(ver){const n=10,fs_=[];for(let i=0;i<n;i++){const a=`${aqui}tmp/${nombre}-${i}.jpg`;fs.writeFileSync(a,await cuadro((i+.62)*duracion/n));fs_.push(a)}
  execFileSync('ffmpeg',['-v','error','-y','-i',`${aqui}tmp/${nombre}-%d.jpg`,'-vf',`scale=${f==='h'?480:270}:-1,tile=${f==='h'?'5x2':'10x1'}`,'-frames:v','1',`${aqui}tmp/ver-${nombre}.jpg`]);fs_.forEach(a=>fs.unlinkSync(a));await cerrar(p);console.log(nombre,duracion.toFixed(1)+' s');return}
 const dir=aqui+'salida/videos/';fs.mkdirSync(dir,{recursive:true});
 const tapa=async()=>fs.writeFileSync(dir+nombre+'.jpg',await cuadro(Math.min(v.portada??1.2,duracion)));
 if(modo==='portadas'){await tapa();return cerrar(p)}
 const wav=`${aqui}tmp/${nombre}.wav`;
 execFileSync('python3',[aqui+'musica.py',v.tema,String(duracion),wav,cortes.join(',')]);
 const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(FPS),'-i','-','-i',wav,'-af','loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000','-c:v','libx264','-preset','medium','-threads','2','-crf','19','-pix_fmt','yuv420p','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','160k','-movflags','+faststart','-t',String(duracion),dir+nombre+'.mp4'],{stdio:['pipe','inherit','inherit']});
 const N=Math.round(duracion*FPS);for(let i=0;i<N;i++){if(!ff.stdin.write(await cuadro(i/FPS)))await new Promise(r=>ff.stdin.once('drain',r))}
 ff.stdin.end();await new Promise((r,j)=>ff.on('close',c=>c?j(Error('ffmpeg '+c)):r()));
 await tapa();await cerrar(p);console.log(nombre,duracion.toFixed(1)+' s')}
async function imagen(x){const p=await abrir({estatica:true,...x,bpm:120,escenas:[{...x.escena,pulsos:4}]});await p.evaluate(()=>window.seek(1.99));
 const sal=`${aqui}salida/${x.ruta}`;fs.mkdirSync(path.dirname(sal),{recursive:true});await p.screenshot({path:sal,type:sal.endsWith('png')?'png':'jpeg',...(sal.endsWith('png')?{}:{quality:92})});await cerrar(p)}
const cola=[];
if(modo!=='imagenes'){const {videos}=await import('./videos.mjs');for(const v of videos)if(!ids||ids.includes(v.id))for(const f of v.formatos||['v'])cola.push(()=>video(v,f))}
else{const {imagenes}=await import('./imagenes.mjs');for(const x of imagenes)if(!ids||ids.some(i=>x.ruta.includes(i)))cola.push(()=>imagen(x))}
await Promise.all(Array.from({length:4},async()=>{while(cola.length)await cola.shift()()}));
await br.close();fs.unlinkSync(TMP);

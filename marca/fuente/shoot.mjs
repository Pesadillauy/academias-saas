// node shoot.mjs <name> <w> <h> <dpr> <t,t,t | all:dur:fps:out.mp4>
import {chromium} from 'playwright';import fs from 'fs';import {execFileSync} from 'child_process';
const aqui=import.meta.dirname,tmp=aqui+'/tmp';fs.mkdirSync(tmp,{recursive:true});
const [,,name,w,h,d,spec,q='']=process.argv;
const br=await chromium.launch({args:['--no-sandbox','--force-color-profile=srgb']});
const open=async()=>{const p=await br.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+d});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+aqui+'/dist/'+name+'.html'+q);await p.evaluate(()=>document.fonts.ready);return p};
const seek=(p,t)=>p.evaluate(t=>{if(window.seek)return window.seek(t);document.getAnimations().forEach(a=>{a.pause();a.currentTime=t*1000})},t);
if(spec.startsWith('all')){const [,dur,fps,out]=spec.split(':'),N=Math.round(dur*fps),dir=`${tmp}/${out}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
 await Promise.all([0,1,2,3].map(async k=>{const p=await open();for(let i=k;i<N;i+=4){await seek(p,i/fps);await p.screenshot({path:`${dir}/${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:96})}}));
 execFileSync('ffmpeg',['-y','-v','error','-framerate',fps,'-i',`${dir}/%05d.jpg`,'-vf','scale=in_color_matrix=bt601:in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+full_chroma_inp+bicubic,format=yuv420p','-c:v','libx264','-preset','medium','-crf','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart',`${aqui}/dist/${out}`]);
}else{const p=await open();const ts=spec.split(',');for(const [i,t] of ts.entries()){await seek(p,+t);await p.screenshot({path:`${tmp}/s${String(i).padStart(2,'0')}.jpg`,type:'jpeg',quality:88})}
 execFileSync('bash',['-c',`cd '${tmp}' && ffmpeg -y -v error -framerate 1 -i s%02d.jpg -frames:v 1 -vf "scale=${process.env.CW||300}:-1,tile=${process.env.COLS||Math.min(ts.length,6)}x${Math.ceil(ts.length/(process.env.COLS||6))}:padding=6:color=red" ${name}${q.replace(/\W/g,'')}.png; rm s*.jpg`])}
await br.close();

// Baja las filmaciones de clips.json (Pexels, uso comercial sin citar) y las separa en cuadros en clips/NOMBRE/.
// "x" es dónde está lo importante de una toma horizontal (0 izquierda, 1 derecha). Los cuadros se pasan a 30 por
// segundo sin repetir ninguno, así que una toma de 25 queda apenas más rápida y no salta.
import fs from 'fs';import {execFileSync} from 'child_process';
const aqui=import.meta.dirname+'/clips/',lista=JSON.parse(fs.readFileSync(import.meta.dirname+'/clips.json'));
for(const [nombre,c] of Object.entries(lista)){
 const dir=aqui+nombre+'/';if(fs.existsSync(dir))continue;
 const mp4=`${aqui}${nombre}.mp4`;fs.mkdirSync(aqui,{recursive:true});
 if(!fs.existsSync(mp4))execFileSync('curl',['-sf','https://videos.pexels.com/video-files/'+c.url,'-o',mp4]);
 const tmp=aqui+nombre+'.tmp/';fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp);
 const cuadro=c.x==null?'':`crop=ih:ih:clip(iw*${c.x}-ih/2\\,0\\,iw-ih):0,`;
 execFileSync('ffmpeg',['-v','error','-ss',String(c.desde),'-t',String(c.dura),'-i',mp4,'-vf',`${cuadro}scale=-2:min(1920\\,ih)`,'-fps_mode','passthrough','-q:v','3',tmp+'%d.jpg']);
 fs.renameSync(tmp,dir);console.log(nombre,fs.readdirSync(dir).length+' cuadros');
}

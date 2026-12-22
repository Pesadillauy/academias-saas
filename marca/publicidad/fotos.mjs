// Baja las fotos de fotos.json a fotos/. "u:" es Unsplash y "p:" es Pexels (las dos permiten uso comercial sin citar).
import fs from 'fs';import {execFileSync} from 'child_process';
const aqui=import.meta.dirname,lista=JSON.parse(fs.readFileSync(aqui+'/fotos.json'));
fs.mkdirSync(aqui+'/fotos',{recursive:true});
for(const [nombre,ref] of Object.entries(lista)){
 const sal=`${aqui}/fotos/${nombre}.jpg`;if(fs.existsSync(sal))continue;
 const id=ref.slice(2),url=ref[0]==='u'?`https://images.unsplash.com/photo-${id}?w=2000&q=85&fm=jpg`:`https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=2000`;
 execFileSync('curl',['-sf',url,'-o',sal]);console.log(nombre);
}

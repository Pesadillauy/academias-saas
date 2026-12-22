import fs from 'fs';
export const wm=JSON.parse(fs.readFileSync(new URL('./wm.json',import.meta.url)));
const pad=4;
// gold=true: todo dorado. Si no: "Pulso" oro + "Look" blanco lino.
export function logo({gold=false,cls='',id='wm',mono=false}={}){
 const W=wm.W.toFixed(2),H=wm.H.toFixed(2),r=v=>v.toFixed(2);
 return `<svg class="logo ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="PulsoLook"><defs><clipPath id="${id}b"><rect x="0" y="-1" width="${W}" height="${wm.barH+2}"/></clipPath><clipPath id="${id}w"><rect x="-1" y="${r(wm.wordTop-3)}" width="${r(wm.W+2)}" height="${r(wm.H-wm.wordTop+3)}"/></clipPath></defs><g class="barclip" clip-path="url(#${id}b)"><path class="bar" fill="#D4AF37" d="${wm.bar}"/></g><g clip-path="url(#${id}w)">${wm.letters.map((l,i)=>`<path class="lt" style="--i:${i}" fill="${i<5||gold?'#D4AF37':'#F4F5F7'}" d="${l.d}"/>`).join('')}</g></svg>`;
}

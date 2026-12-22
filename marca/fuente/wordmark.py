import json,io
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from pathlib import Path
aqui=Path(__file__).parent
f=TTFont(aqui/'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2')
f=instantiateVariableFont(f,{'wght':800})
gs=f.getGlyphSet();cm=f.getBestCmap();upm=f['head'].unitsPerEm
def b(c):
    p=BoundsPen(gs);gs[cm[ord(c)]].draw(p);return p.bounds
top=max(b(c)[3] for c in 'PulsoLook');s=100/b('P')[3]
print('cap',b('P')[3],'tall',top,'upm',upm)
x=-b('P')[0];out=[];H=top*s;BH=27;GAP=17;base=BH+GAP+H
for c in 'PulsoLook':
    p=SVGPathPen(gs,ntos=lambda v:('%.2f'%v).rstrip('0').rstrip('.'))
    gs[cm[ord(c)]].draw(TransformPen(p,(s,0,0,-s,x*s,base)))
    bb=b(c);out.append(dict(c=c,d=p.getCommands(),x0=(x+bb[0])*s,x1=(x+bb[2])*s))
    x+=f['hmtx'][cm[ord(c)]][0]-0.03*upm
W=out[-1]['x1'];a=out[5]['x0'];z=W-9;h=BH
bar=f"M{a:.2f} {h}C{a+.45*h:.2f} {.45*h:.2f} {a+.8*h:.2f} 0 {a+1.45*h:.2f} 0H{z:.2f}C{z-.32*h:.2f} {.6*h:.2f} {z-.68*h:.2f} {h} {z-1.32*h:.2f} {h}Z"
json.dump(dict(W=W,H=base+2.5,base=base,letters=out,bar=bar,barL=a,barR=z,barH=h,wordTop=BH+GAP),open(aqui/'wm.json','w'))
print(W,base,a,z)

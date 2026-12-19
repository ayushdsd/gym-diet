from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
import json
f=TTFont('/tmp/fontdl/brico.ttf'); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
out={}
def path_for(text, track=0):
    x=0; parts=[]; 
    for ch in text:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs, lambda v: str(round(v,1)))
        from fontTools.pens.transformPen import TransformPen
        tp=TransformPen(pen,(1,0,0,-1,x,0)); gs[g].draw(tp); parts.append(pen.getCommands())
        bp=BoundsPen(gs); gs[g].draw(bp)
        x+=gs[g].width+track
    return ' '.join(parts), x
for t in ['s','spotter']:
    p,w=path_for(t, track=-0.05*upm if t=='spotter' else 0)
    out[t]={'d':p,'adv':w}
bp=BoundsPen(gs); gs[cmap[ord('s')]].draw(bp); out['s_bounds']=bp.bounds
bp=BoundsPen(gs); gs[cmap[ord('.')]].draw(bp); out['dot_bounds']=bp.bounds; out['dot_adv']=gs[cmap[ord('.')]].width
out['upm']=upm; out['xh']=f['OS/2'].sxHeight
json.dump(out,open('/tmp/glyphs.json','w'))
print(out['s_bounds'],out['dot_bounds'],out['upm'],out['xh'],out['s']['adv'],out['spotter']['adv'])
x=0; xs=[];ys=[]
for ch in 'spotter':
    g=cmap[ord(ch)]; bp=BoundsPen(gs); gs[g].draw(bp); b=bp.bounds
    xs+= [x+b[0],x+b[2]]; ys+=[b[1],b[3]]; x+=gs[g].width-50
print('word bounds',min(xs),max(xs),min(ys),max(ys),'end',x)

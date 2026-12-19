import json, subprocess, os
G=json.load(open('/tmp/glyphs.json'))
PAPER='#F4EEE5'; OR='#FF5A1F'
S=G['s']['d']
# dot: the font's period glyph is a rounded square; draw it as a rounded rect at its bounds
dx0,dy0,dx1,dy1=G['dot_bounds']
DOT_OFF=517+12
def dot(x,col): # rounded rect in font units, y flipped
    w=dx1-dx0; h=dy1-dy0; r=w*0.34
    return f'<rect x="{x+dx0}" y="{-dy1}" width="{w}" height="{h}" rx="{r:.0f}" fill="{col}"></rect>'
# group bounds in font units
GX0,GX1=G['s_bounds'][0], DOT_OFF+dx1; GY0,GY1=-G['s_bounds'][3], -G['s_bounds'][1]
def mark(size, k, sc=PAPER, dc=OR, cy=0.5):
    gw=(GX1-GX0)*k; gh=(GY1-GY0)*k
    tx=(size-gw)/2-GX0*k; ty=size*cy-gh/2-GY0*k
    return f'<g transform="translate({tx:.1f} {ty:.1f}) scale({k})"><path d="{S}" fill="{sc}"></path>{dot(DOT_OFF,dc)}</g>'
BG='''<defs><radialGradient id="bg" cx="28%" cy="18%" r="95%"><stop offset="0" stop-color="#2A221B"/><stop offset="0.42" stop-color="#19140F"/><stop offset="0.8" stop-color="#0D0A08"/></radialGradient></defs>'''
def svg(size, inner, bg=True, rx=0):
    b=f'{BG}<rect width="{size}" height="{size}" rx="{rx}" fill="url(#bg)"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">{b}{inner}</svg>'
out={
 'icon': svg(1024, mark(1024,0.76)),
 'android-icon-foreground': svg(1024, mark(1024,0.62), bg=False),
 'android-icon-background': svg(1024, '', bg=True),
 'android-icon-monochrome': svg(1024, mark(1024,0.62,'#FFFFFF','#FFFFFF'), bg=False),
 'splash-icon': svg(1024, mark(1024,1.25), bg=False),
 'favicon': svg(48, mark(48,0.80*48/1024), rx=11),
}
os.makedirs('/tmp/brand/svg',exist_ok=True)
for n,s in out.items():
    open(f'/tmp/brand/svg/{n}.svg','w').write(s)
# for RN component: path, dot rect, bounds
json.dump({'s':S,'dot':[DOT_OFF+dx0,-dy1,dx1-dx0,dy1-dy0],'box':[GX0,GY0,GX1-GX0,GY1-GY0],'word':G['spotter']['d'],'wordAdv':G['spotter']['adv']},open('/tmp/brand/rn.json','w'))

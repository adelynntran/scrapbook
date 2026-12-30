"""Step 2 of 2, see seg.py: turns the letters into AdelynnPen.ttf and AdelynnPencil.ttf in the folder given."""
import pickle,numpy as np,cv2,os,sys
from scipy import ndimage as nd
from skimage import measure
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
cov,lab,out=pickle.load(open('seg.pkl','rb')); O=sys.argv[1]
up,lo,num='ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyzé','1234567890'
thinp='.,!?:;\'"-_()[]{}/\\@#$%*+=<>~^`|—…“”‘’&'; boldp='.,!?:;\'"-_()[]{}/\\@#$%&*+=<>~^`|—…“”‘’'
def cells(k):
    r=[[(g[0],g[1],list(g[2])) for g in out[k*4+i]] for i in range(4)]
    if k==0: # quotes and the grave accent were written high enough to land in the row above
        ex=[g for g in r[2] if g[0]>300*16]; r[2]=[g for g in r[2] if g[0]<=300*16]
        for e in ex:
            for i,g in enumerate(r[3]):
                if e[0]<g[1]+12 and e[1]>g[0]-12: r[3][i]=(min(e[0],g[0]),max(e[1],g[1]),g[2]+e[2]); break
            else: r[3].append(e)
        r[3].sort()
    for g,c in zip(r,(up,lo,num,thinp if k==0 else boldp)): assert len(g)==len(c),(k,len(g),len(c))
    return r
def make(k,family,style,wt,file):
    r=cells(k); got={}
    for i,(g,cs) in enumerate(zip(r,(up,lo,num,thinp if k==0 else boldp))):
        for c,(x0,x1,q) in zip(cs,g): got[c]=(i,x0,x1,min(t[2] for t in q),max(t[3] for t in q),{t[4] for t in q})
    cap=np.median([got[c][4]-got[c][3] for c in up]); s=690/cap
    low={0:up.replace('Q',''),1:'abcdehiklmnorstuvwx',2:num,3:'.!?_…@&'}; line={}
    for i,cs in low.items(): cs=[c for c in cs if c in got]; x=np.array([got[c][1] for c in cs]); y=np.array([got[c][4] for c in cs]); line[i]=np.polyfit(x,y,1) if i<3 else (0,np.median([got[c][4] for c in '.!?' ]))
    gl={'.notdef':TTGlyphPen(None).glyph(),'space':TTGlyphPen(None).glyph()}; wd={'.notdef':(300,0),'space':(270,0)}; cm={32:'space',160:'space'}
    side=34 if k==0 else 30
    def put(c,src,dy=0):
        i,x0,x1,y0,y1,ids=got[src]; P=40; m=np.isin(lab[y0-P:y1+P,x0-P:x1+P],list(ids)); near=nd.binary_dilation(m,iterations=9); a=np.where(near,cov[y0-P:y1+P,x0-P:x1+P],0)
        if k==0: # the pencil is a rough picture: join its grain, and keep faint little marks such as dots
            L=lab[y0-P:y1+P,x0-P:x1+P]; raw=nd.grey_closing(np.minimum(1,a*1.25),size=(7,7)); a=nd.gaussian_filter(raw,4.6)
            for j in ids:
                z=nd.gaussian_filter(np.where(nd.binary_dilation(L==j,iterations=5),raw,0),4.6); pk=z.max()
                if pk<.8 and (L==j).sum()>60: a=np.maximum(a,z*.8/pk)
        else: a=nd.gaussian_filter(a,1.2)
        f=a-(.36 if k==0 else .5)
        b=np.polyval(line[i],x0); own=y1-b
        if src in low[i]: b+=own*.75 # most of the wobble of one page goes, a little stays
        elif i==3 and src in ',;': b+=0
        pen,xs,ys=TTGlyphPen(None),[],[]; cs=[]
        for t in measure.find_contours(f,0):
            ar=.5*np.sum(t[:-1,1]*t[1:,0]-t[1:,1]*t[:-1,0])
            t=measure.approximate_polygon(t,.55)[:-1]
            if len(t)>2: cs.append((ar,t))
        big=max(cs,key=lambda v:abs(v[0]))[0]; cs=[t for ar,t in cs if abs(ar)>((55 if ar*big>0 else 95) if k==0 else 40)]
        mn=min(t[:,1].min() for t in cs); mx=max(t[:,1].max() for t in cs)
        if c in '“”‘’`': dy=round(720-(b-(y0-P)-min(t[:,0].min() for t in cs))*s)
        for t in cs:
            q=[(round((x-mn)*s+side),round((b-(y0-P)-y)*s+dy)) for y,x in t]; ys+=[v for _,v in q]
            pen.moveTo(q[0]); [pen.lineTo(v) for v in q[1:]]; pen.closePath()
        n=f'u{ord(c):04X}'; gl[n]=pen.glyph(); wd[n]=(round((mx-mn)*s)+2*side,side); cm[ord(c)]=n; return min(ys),max(ys)
    info={c:put(c,c) for c in got}
    put('–','—' ); put('·','.',dy=250) # same dash, and the full stop lifted to the middle
    fb=FontBuilder(1000,isTTF=True); fb.setupGlyphOrder(list(gl)); fb.setupCharacterMap(cm); fb.setupGlyf(gl); fb.setupHorizontalMetrics({n:(w,getattr(gl[n],'xMin',l) or 0) for n,(w,l) in wd.items()})
    fb.setupHorizontalHeader(ascent=960,descent=-340); fb.setupNameTable({'familyName':family,'styleName':style,'copyright':'Handwriting of Adelynn Tran'})
    fb.setupOS2(sTypoAscender=960,sTypoDescender=-340,usWinAscent=1050,usWinDescent=420,usWeightClass=wt,sxHeight=round(np.median([info[c][1] for c in 'aceomnu'])),sCapHeight=690); fb.setupPost(); fb.font.save(f'{O}/{file}')
    print(file,len(cm)-2,'characters, x-height',round(np.median([info[c][1] for c in 'aceomnu'])),'lowest',min(v[0] for v in info.values()),'highest',max(v[1] for v in info.values()))
make(0,'Adelynn Pencil','Regular',400,'AdelynnPencil.ttf'); make(1,'Adelynn Pen','Regular',600,'AdelynnPen.ttf')

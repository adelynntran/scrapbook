"""Step 1 of 2: finds every letter on Adelynn's handwritten page. Made for that one page.

    cd <an empty folder>
    uv run --with pymupdf --with numpy --with scipy --with opencv-python-headless python <here>/seg.py <the page>.pdf
    uv run --with numpy --with scipy --with opencv-python-headless --with scikit-image --with fonttools python <here>/build.py <here>

The page itself is not in this folder.
"""
import sys
import pymupdf,numpy as np,cv2,pickle
from scipy import ndimage as nd
Z=16; d=pymupdf.open(sys.argv[1]); p=d[0]
pm=p.get_pixmap(matrix=pymupdf.Matrix(Z,Z),clip=pymupdf.Rect(0,14,612,166),colorspace=pymupdf.csGRAY); a=np.frombuffer(pm.samples,np.uint8).reshape(pm.height,pm.stride)[:,:pm.width]
print(a.shape); cov=np.clip((190-a.astype(np.float32))/150,0,1) # paper and grid are lighter than 200
lab,n=nd.label(cov>.45); bx=nd.find_objects(lab); ar=nd.sum(cov>.45,lab,range(1,n+1))
up,lo,num='ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyzé','1234567890'
base=[27.6,44.6,60.4,76.0,108.4,125.4,141.0,156.6] # rough middles, in points
px=lambda y:(y-14)*Z
comps=[(b,i+1) for i,(b,s) in enumerate(zip(bx,ar)) if s>12]
rows=[[] for _ in base]
for b,i in comps:
    cy=(b[0].start+b[0].stop)/2/Z+14; r=min(range(8),key=lambda k:abs(base[k]-cy)); rows[r].append((b[1].start,b[1].stop,b[0].start,b[0].stop,i))
out=[]
for r,c in enumerate(rows):
    c.sort(); g=[]
    for q in c:
        if g and q[0]<g[-1][1]+(Z*1.9 if r%4!=3 else Z*2.3): g[-1][1]=max(g[-1][1],q[1]); g[-1][2].append(q)
        else: g.append([q[0],q[1],[q]])
    out.append(g); print(r,len(g),[round((x[0]+x[1])/2/Z) for x in g])
pickle.dump((cov,lab,out),open('seg.pkl','wb'))
v=255-(cov*255).astype(np.uint8); v=cv2.cvtColor(v,cv2.COLOR_GRAY2BGR)
for r,g in enumerate(out):
    for j,x in enumerate(g):
        y0=min(q[2] for q in x[2]);y1=max(q[3] for q in x[2]); cv2.rectangle(v,(x[0]-6,y0-6),(x[1]+6,y1+6),(0,0,255) if j%2 else (255,120,0),4); cv2.putText(v,str(j),(x[0],y0-12),0,1.3,(0,130,0),3)
cv2.imwrite('seg0.png',cv2.resize(v[:,:5000],None,fx=.48,fy=.48,interpolation=cv2.INTER_AREA)); cv2.imwrite('seg1.png',cv2.resize(v[:,4800:],None,fx=.48,fy=.48,interpolation=cv2.INTER_AREA))

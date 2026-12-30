// The room, modelled by the designer. Metres, candela, lumens and nits throughout.
// bake.js photographs it with all its light. live.js only needs its shapes, plus Percy and the cube in full.
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {RoundedBoxGeometry as RB} from 'three/addons/geometries/RoundedBoxGeometry.js';
const V=(...a)=>new T.Vector3(...a),d=x=>x*Math.PI/180;
/** Where your eyes are. They turn, but never move, which is what makes the photographs work. */
export const EYES=V(.12,1.2,.92),EXPOSURE=.025;
// ---------- light bookkeeping
export const vplN=Array.from({length:16},()=>V(0,1,0));
T.ShaderChunk.lights_pars_begin=T.ShaderChunk.lights_pars_begin.replace('uniform vec3 ambientLightColor;','uniform vec3 ambientLightColor;\nuniform vec3 vplN[16];')
 .replace('light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );',
 `if(pointLight.distance<0.){vec3 n=vplN[int(-pointLight.distance-.5)];light.color*=max(0.,dot(-light.direction,(viewMatrix*vec4(n,0.)).xyz))/max(lightDistance*lightDistance,pointLight.distance<-2.5?.22:.05);}
  else light.color*=1./max(lightDistance*lightDistance,.0004);`);
// the environment is only used for mirror-like reflections, never as light
T.ShaderChunk.envmap_physical_pars_fragment=T.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;','return vec3(0.);');
T.Material.prototype.onBeforeCompile=function(s){s.uniforms.vplN={value:vplN}};
/** Colour of a black body, as linear sRGB with luminance 1, white balanced for 3000 K like a camera indoors. */
export const bb=k=>{const t=k/100,r=t<=66?255:329.7*Math.pow(t-60,-.1332),g=t<=66?99.47*Math.log(t)-161.12:288.12*Math.pow(t-60,-.0755),b=t>=66?255:t<=19?0:138.52*Math.log(t-10)-305.04;return [r,g,b].map(v=>{v=Math.min(255,Math.max(0,v))/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})};
const WB=bb(3000);
export const tint=k=>{const c=bb(k).map((v,i)=>v/WB[i]*[1,.95,1][i]),l=.2126*c[0]+.7152*c[1]+.0722*c[2];return new T.Color(...c.map(v=>v/l))};
export const FULL=800,LAMP={level:1,lumens:0,kelvin:0,bulbR:.009};
/** a filament's light goes roughly with the eighth power of its temperature, so a dim lamp is a red lamp */
export const heat=l=>{LAMP.level=l;LAMP.lumens=FULL*l;LAMP.kelvin=Math.max(1000,2700*Math.pow(Math.max(l,1e-4),1/8))};heat(LAMP.level);
export const STREET={cd:1500,kelvin:4000,at:V(1.75,3.4,-12)};
export const lampC=tint(LAMP.kelvin),streetC=tint(STREET.kelvin);

/** What shiny things see: a dark room and a bright desk (lamp), and a dim window (street). */
export function surroundings(r,lamp,street){const e=new T.Scene();e.background=new T.Color(.5,.42,.33).multiplyScalar(lamp);const pn=(c,w,hh,p)=>{const m=new T.Mesh(new T.PlaneGeometry(w,hh),new T.MeshBasicMaterial({color:c,side:2}));m.position.set(...p);m.lookAt(0,0,0);e.add(m)};pn(lampC.clone().multiplyScalar(22*lamp),1.3,.7,[0,-.6,.2]);pn(new T.Color(.7,.8,1).multiplyScalar(street),1.4,.9,[.3,.1,-.9]);return new T.PMREMGenerator(r).fromScene(e,.02).texture}

/** live: shapes only, because the photographs already hold every colour. */
export async function build(live){
await Promise.all(['40px Pen'].map(f=>document.fonts.load(f)));
let full=!live;const whole=f=>{const was=full;full=true;const x=f();full=was;return x};
const outside=[],s=new T.Scene();
// ---------- surfaces
let seed=5;const R=()=>(seed=seed*16807%2147483647)/2147483647;const N=256,grid=Float32Array.from({length:N*N},R);
const vn=(x,y,px,py)=>{const X=Math.floor(x),Y=Math.floor(y);let a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);const g=(i,j)=>grid[(((j%py)+py)%py%N)*N+(((i%px)+px)%px%N)];return (g(X,Y)*(1-a)+g(X+1,Y)*a)*(1-b)+(g(X,Y+1)*(1-a)+g(X+1,Y+1)*a)*b};
const fbm=(u,v,fx,fy,o=5)=>{let t=0,a=.5,p=fx,q=fy,m=0;for(let i=0;i<o;i++){t+=a*vn(u*p,v*q,p,q);m+=a;a*=.5;p*=2;q*=2}return t/m};
const lin=h=>{const c=new T.Color(h);return c};
/** f(u,v) returns [r,g,b 0..255 sRGB, roughness, height] */
function surf(w,h,f,o={}){if(!full)return new T.MeshBasicMaterial();const mk=()=>new Uint8ClampedArray(w*h*4),A=mk(),B=mk(),C=mk();for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,q=f(x/w,1-y/h);A[i]=q[0];A[i+1]=q[1];A[i+2]=q[2];B[i+1]=q[3]*255;B[i+2]=(q[5]||0)*255;C[i]=C[i+1]=C[i+2]=q[4]*255;A[i+3]=B[i+3]=C[i+3]=255}
 const t=(a,z)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(a,w,h),0,0);const t=new T.CanvasTexture(c);if(z)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(o.rep)t.repeat.set(...o.rep);return t};
 const rm=t(B);return new T.MeshPhysicalMaterial({map:t(A,1),roughnessMap:rm,metalnessMap:rm,roughness:1,metalness:1,bumpMap:t(C),bumpScale:o.bump??1,...(o.m||{})})}
const paint=(hex,o={})=>{const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),{rough=.45,grime=.12,f=5,bump=.4}=o;return surf(256,256,(u,v)=>{const n=fbm(u,v,f,f),m=fbm(u+.3,v+.6,40,40,2),k=1-grime*Math.max(0,n-.45)*3+(m-.5)*.03;return [c[0]*k,c[1]*k,c[2]*k,rough+(n-.5)*.35,.5+(m-.5)*.25]},{bump,rep:o.rep,m:o.m})};
const M=(color,o={})=>new T.MeshPhysicalMaterial({color,roughness:.5,...o});
const add=(g,m,p=[0,0,0],par=s,rot)=>{const x=new T.Mesh(g,m);x.position.set(...p);if(rot)x.rotation.set(...rot);x.castShadow=x.receiveShadow=true;par.add(x);return x};
const tex=(w,h,f)=>{if(!full)return null;const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const lathe=(p,m,at,par,rot,n=44)=>add(new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),n),m,at,par,rot);
const tube=(pts,q,m,par=s,n=60)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,q,10),m,[0,0,0],par);
const wallM=surf(512,512,(u,v)=>{const n=fbm(u,v,3,3),m=fbm(u,v,90,90,3),g=fbm(u+.2,v+.7,9,9);const k=1-.09*n-.05*g;return [212*k,210*k,207*k,.82,.4+.5*m]},{bump:.25,rep:[2,2]});
const trim=paint('#dbdad7',{rough:.4,grime:.08,f:2,bump:.12});
const steel=M('#9b9a96',{metalness:1,roughness:.32}),dark=whole(()=>paint('#232426',{rough:.5,grime:.1})),rubber=M('#151516',{roughness:.75});
const wood=surf(2048,512,(u,v)=>{const wv=fbm(u,v,2,3,3),y=v*1.0+wv*.16;const ring=fbm(u*1,y,2,46,4),fine=fbm(u,v,14,220,2),p=Math.floor(v*4),pl=[0,.05,-.045,.03][p];const seam=Math.min((v*4)%1,1-(v*4)%1)<.006?.55:1;const k=(.84+pl+.5*(ring-.5)+.16*(fine-.5))*seam;return [166*k,136*k*(.97+.05*ring),102*k*(.93+.1*ring),.42+.22*(ring-.5)+.12*fine,.5+.3*(fine-.5)-(seam<1?.4:0)]},{bump:.6});
const floorM=surf(1024,1024,(u,v)=>{const b=Math.floor(u*9),off=(b*.37)%1,g=fbm(u,v+off,60,3,4),e=Math.min((u*9)%1,1-(u*9)%1)<.012?.35:1,k=(.7+.09*((b*7)%4)/3+.45*(g-.5))*e;return [122*k,82*k,53*k,.5+.25*(g-.5),e<1?.1:.55]},{bump:1,rep:[2,2]});
// ---------- room shell: x -1.9..1.95, z -.5..2.9, y 0..2.55
const X0=-1.9,X1=1.95,Z0=-.5,Z1=2.9,TOP=2.55,WIN={x0:-.55,x1:.95,y0:.93,y1:2.1};
const box=(x0,x1,y0,y1,z0,z1,m,rr)=>add(rr?new RB(x1-x0,y1-y0,z1-z0,3,rr):new T.BoxGeometry(x1-x0,y1-y0,z1-z0),m,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]);
box(X0-.1,X1+.1,-.05,0,Z0-.2,Z1+.1,floorM);box(X0-.1,X1+.1,TOP,TOP+.05,Z0-.2,Z1+.1,wallM);
box(X0-.1,WIN.x0,0,TOP,Z0-.12,Z0,wallM);box(WIN.x1,X1+.1,0,TOP,Z0-.12,Z0,wallM);box(WIN.x0,WIN.x1,0,WIN.y0,Z0-.12,Z0,wallM);box(WIN.x0,WIN.x1,WIN.y1,TOP,Z0-.12,Z0,wallM);
box(X0-.1,X0,0,TOP,Z0,Z1,wallM);box(X0,X1,0,TOP,Z1,Z1+.1,wallM);
const DR={z0:-.17,z1:.66,y:2.02};box(X1,X1+.1,0,TOP,Z0,DR.z0,wallM);box(X1,X1+.1,0,TOP,DR.z1,Z1,wallM);box(X1,X1+.1,DR.y,TOP,DR.z0,DR.z1,wallM);
{const hall=M('#6b665c',{roughness:.9});box(X1+1.1,X1+1.2,0,TOP,Z0-.4,Z1,hall);box(X1+.1,X1+1.2,-.05,0,Z0-.4,Z1,floorM);box(X1+.1,X1+1.2,TOP,TOP+.05,Z0-.4,Z1,hall);box(X1+.1,X1+1.2,0,TOP,Z0-.5,Z0-.4,hall);box(X1+.1,X1+1.2,0,TOP,Z1,Z1+.1,hall)}
// skirting, casing, sill
for(const [a,b,c,e] of [[X0,X1,Z0,Z0+.016]])box(a,b,0,.14,c,e,trim,.004);box(X0,X0+.016,0,.14,Z0,Z1,trim,.004);box(X1-.016,X1,0,.14,DR.z1+.09,Z1,trim,.004);box(X1-.016,X1,0,.14,Z0,DR.z0-.09,trim,.004);
for(const [a,b] of [[WIN.x0-.09,WIN.x0+.005],[WIN.x1-.005,WIN.x1+.09]])box(a,b,WIN.y0-.02,WIN.y1+.09,Z0-.005,Z0+.02,trim,.005);box(WIN.x0-.09,WIN.x1+.09,WIN.y1-.005,WIN.y1+.1,Z0-.005,Z0+.024,trim,.005);
box(WIN.x0-.11,WIN.x1+.11,WIN.y0-.035,WIN.y0,Z0-.1,Z0+.07,trim,.008);box(WIN.x0-.09,WIN.x1+.09,WIN.y0-.11,WIN.y0-.035,Z0-.004,Z0+.016,trim,.004);
const GZ=Z0-.05,mid=1.53;{const fr=(y0,y1,z)=>{const w=.045;box(WIN.x0,WIN.x0+w,y0,y1,z-.018,z+.018,trim,.004);box(WIN.x1-w,WIN.x1,y0,y1,z-.018,z+.018,trim,.004);box(WIN.x0,WIN.x1,y0,y0+w*1.25,z-.018,z+.018,trim,.004);box(WIN.x0,WIN.x1,y1-w*.8,y1,z-.018,z+.018,trim,.004)};fr(WIN.y0,mid,GZ+.012);fr(mid-.03,WIN.y1,GZ-.03);add(new RB(.07,.014,.03,2,.004),M('#8d7a55',{metalness:1,roughness:.4}),[.2,mid+.006,GZ+.02])}
// door ajar, casing, knob
{box(X1-.02,X1+.004,0,DR.y+.09,DR.z0-.09,DR.z0,trim,.004);box(X1-.02,X1+.004,0,DR.y+.09,DR.z1,DR.z1+.09,trim,.004);box(X1-.02,X1+.004,DR.y,DR.y+.09,DR.z0,DR.z1,trim,.004);
 const g=new T.Group();g.position.set(X1+.02,0,DR.z1-.01);g.rotation.y=Math.PI-d(33);s.add(g);add(new RB(.036,2,.81,3,.004),trim,[0,1.01,.405],g);for(const [y,h] of [[.45,.62],[1.42,.92]])add(new RB(.044,h,.56,3,.008),trim,[0,y,.405],g);add(new RB(.05,h2(.52),.5,3,.006),trim,[0,.45,.405],g);const kn=M('#8d7a55',{metalness:1,roughness:.35});for(const k of [-1,1])lathe([[0,0],[.024,0],[.012,.012],[.012,.03],[.027,.045],[.026,.06],[0,.068]],kn,[k*.02,1.0,.75],g,[0,0,-k*Math.PI/2])}
function h2(x){return x}
add(new RB(.008,.115,.07,3,.003),trim,[X1-.004,1.2,DR.z1+.2]);add(new T.BoxGeometry(.012,.02,.009),trim,[X1-.012,1.205,DR.z1+.2],s,[0,0,.3]);
// cast iron radiator under the right end of the window
{const m=paint('#d3cfc2',{rough:.35,grime:.1,f:3});const g=new T.Group();g.position.set(.98,0,Z0+.14);s.add(g);const n=9;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.062;for(const z of [-.05,0,.05])add(new T.CapsuleGeometry(.0165,.5,6,12),m,[x,.38,z],g);for(const y of [.115,.65])add(new RB(.052,.07,.15,4,.024),m,[x,y,0],g)}for(const x of [-.25,.25])add(new RB(.03,.09,.12,3,.01),m,[x,.045,0],g);tube([[.27,.12,0],[.36,.12,0],[.37,.06,0],[.37,-.02,0]],.012,steel,g,20);lathe([[0,0],[.022,0],[.024,.03],[.012,.045],[0,.045]],dark,[.37,.12,0],g)}
// ---------- outside: lit by the street light only, worked out per vertex
const ext=(g,hex,p,rot,map)=>{if(live)return;const m=new T.Mesh(g,null);m.position.set(...p);if(rot)m.rotation.set(...rot);m.updateMatrixWorld(true);const P=g.attributes.position,Nn=g.attributes.normal,c=new Float32Array(P.count*3),al=lin(hex),nm=new T.Matrix3().getNormalMatrix(m.matrixWorld);for(let i=0;i<P.count;i++){const w=V().fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld),n=V().fromBufferAttribute(Nn,i).applyMatrix3(nm).normalize(),l=STREET.at.clone().sub(w),dd=l.lengthSq();const E=STREET.cd*Math.max(0,n.dot(l.normalize()))/Math.max(dd,.3)+.35;['r','g','b'].forEach((k,j)=>c[i*3+j]=E*al[k]*streetC[k]/Math.PI)}g.setAttribute('color',new T.BufferAttribute(c,3));m.material=new T.MeshBasicMaterial({vertexColors:true,map});outside.push(m);s.add(m);return m};
const brick=tex(512,512,(c,w,h)=>{c.fillStyle='#8f857c';c.fillRect(0,0,w,h);const rows=32,bh=h/rows;for(let j=0;j<rows;j++)for(let i=-1;i<8;i++){const q=.72+R()*.28;c.fillStyle=`rgb(${205*q},${150*q},${128*q})`;c.fillRect((i+(j%2)*.5)*w/8+1.5,j*bh+1.5,w/8-3,bh-3)}});if(brick){brick.wrapS=brick.wrapT=T.RepeatWrapping;brick.repeat.set(4.5,2.6)}
s.background=new T.Color(.05,.043,.043);
ext(new T.PlaneGeometry(44,30,160,120),'#e4e6e8',[0,-.55,-16],[-Math.PI/2,0,0]);
{const hx=-4.6,hz=-17;ext(new T.PlaneGeometry(10,4.6,60,40),'#8a4a38',[hx,1.6,hz],null,brick);const sh=new T.Shape([[-5.3,0],[5.3,0],[0,3.1]].map(p=>new T.Vector2(...p)));ext(new T.ShapeGeometry(sh),'#6f6a62',[hx,3.9,hz-.02]);for(const k of [-1,1]){const g=new T.BoxGeometry(6.3,.2,.8,40,1,2);ext(g,'#e6e8ea',[hx+k*2.7,5.45,hz+.18],[0,0,-k*Math.atan(3.1/5.3)])}
 for(const [x,y,w,h] of [[-7.6,1.7,1.2,1.7],[-5.4,1.7,1.2,1.7]]){ext(new T.PlaneGeometry(w+.22,h+.22,4,4),'#b9b4a8',[x,y,hz+.02]);ext(new T.PlaneGeometry(w,h),'#0c0d0e',[x,y,hz+.03]);ext(new T.PlaneGeometry(w,.05),'#b9b4a8',[x,y,hz+.04]);ext(new T.BoxGeometry(w+.3,.09,.16,6,1,1),'#e6e8ea',[x,y-h/2-.12,hz+.08])}}
{const po=STREET.at;ext(new T.CylinderGeometry(.11,.15,9,12,30),'#5a5048',[po.x+1.3,1.0,po.z-.2]);ext(new T.CylinderGeometry(.03,.03,1.3,8),'#777777',[po.x+.65,po.y+.12,po.z-.1],[0,.1,Math.PI/2]);const l=new T.Mesh(new T.BoxGeometry(.5,.03,.2),new T.MeshBasicMaterial({color:streetC.clone().multiplyScalar(4500)}));l.position.copy(po);if(!live){outside.push(l);s.add(l)}{const h0=-15.6;for(let i=0;i<34;i++){const x=.9+i*.3;ext(new T.BoxGeometry(.25,1.25,.03),'#6a6258',[x,.05,h0]);ext(new T.BoxGeometry(.27,.09,.09,2,1,1),'#e6e8ea',[x,.71,h0])}ext(new T.BoxGeometry(10,.08,.05),'#6a6258',[5.9,.4,h0-.04])}ext(new T.BoxGeometry(.6,.08,.26),'#777777',[po.x,po.y+.06,po.z]);
 for(const [y,z] of [[4.2,0],[4.6,-.3],[3.75,.1]]){const c=new T.CatmullRomCurve3([V(-16,y+.5,po.z-2),V(-6,y-.35,po.z-1),V(po.x+1.3,y+.1,po.z-.2+z)]);ext(new T.TubeGeometry(c,50,.016,5),'#1a1a1a',[0,0,0])}}
{const g=new T.PlaneGeometry(1.5,.2,90,10),a=g.attributes.position;for(let i=0;i<a.count;i++){const u=a.getX(i),v=(a.getY(i)+.1)/.2;a.setZ(i,(.03+.045*fbm(u*.5+.5,.3,5,1,3))*Math.sin(Math.PI*Math.min(1,v*.86+.02))**.6)}g.computeVertexNormals();add(g,M('#eceff2',{roughness:.95}),[(WIN.x0+WIN.x1)/2,WIN.y0+.012,Z0-.21],s,[-Math.PI/2,0,0]);box(WIN.x0-.05,WIN.x1+.05,WIN.y0-.05,WIN.y0+.01,Z0-.33,Z0-.1,trim,.004)}
// ---------- desk: 1.6 x .8, top at .73
const DY=.73;box(-.86,.74,DY-.036,DY,-.44,.36,wood,.006);{const lg=paint('#3a3d3f',{rough:.4});for(const x of [-.8,.68])for(const z of [-.4,.3])box(x-.02,x+.02,0,DY-.036,z-.02,z+.02,lg,.004);box(-.8,.68,DY-.1,DY-.05,-.405,-.385,lg)}
const on=new T.Group();on.position.y=DY;s.add(on);
// used surface: pen marks, a mug ring and scuffs, as a thin layer
{const m=tex(2048,1024,(c,w,h)=>{c.lineCap='round';for(let i=0;i<90;i++){c.strokeStyle=R()<.5?'rgba(40,24,12,.16)':'rgba(255,240,215,.14)';c.lineWidth=.8+R();const x=R()*w,y=R()*h,a=R()*3.1,l=10+R()*110;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()}c.strokeStyle='rgba(60,32,14,.3)';c.lineWidth=5;c.beginPath();c.arc(1690,640,50,.3,5.2);c.stroke();c.strokeStyle='rgba(60,32,14,.16)';c.beginPath();c.arc(1735,560,50,2,6.6);c.stroke()});add(new T.PlaneGeometry(1.58,.78),new T.MeshPhysicalMaterial({map:m,transparent:true,roughness:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),[-.06,.0006,-.04],on,[-Math.PI/2,0,0]).castShadow=false}
// masking tape with handwriting: this is how things in the room are named
const tapeT=(txt,w=512,h=132,font='92px Pen')=>tex(w,h,(c)=>{c.fillStyle='#d9c79c';c.beginPath();c.moveTo(6,3);c.lineTo(w-5,2);for(let y=2;y<h;y+=7)c.lineTo(w-3-R()*6,y);c.lineTo(w-6,h-3);c.lineTo(5,h-2);for(let y=h;y>2;y-=7)c.lineTo(2+R()*6,y);c.fill();for(let i=0;i<260;i++){c.fillStyle=`rgba(${R()<.5?'120,95,55':'255,245,215'},.10)`;c.fillRect(R()*w,4,1+R()*3,h-8)}if(txt){c.fillStyle=c.strokeStyle='#16151c';c.lineWidth=3.2;c.lineJoin='round';c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,w/2,h/2+4);c.strokeText(txt,w/2,h/2+4)}});
const tape=(txt,w,p,rot,par,o={})=>{const m=add(new T.PlaneGeometry(w,w*(o.r||.258)),new T.MeshPhysicalMaterial({map:tapeT(txt,512,512*(o.r||.258),o.font),transparent:true,alphaTest:.3,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2}),p,par,rot);m.castShadow=false;return m};
const F=[-Math.PI/2,0,0];
// the square Percy practises on, its cube, a tape roll
const TX=.10,TZ=-.05;for(const [x,z,q] of [[0,-.062,0],[0,.062,0],[-.062,0,1.571],[.062,0,1.571]])tape('',.15,[TX+x,.0012,TZ+z],[-Math.PI/2,0,q+(R()-.5)*.04],on,{r:.12});
const cubeM=whole(()=>paint('#a8262a',{rough:.42,grime:.1}));const cube=add(new RB(.045,.045,.045,4,.004),cubeM,[TX+.006,.0226,TZ+.004],on,[0,.32,0]);cube.name='projects';
tape('projects',.115,[TX+.0,.0014,TZ+.112],[-Math.PI/2,0,.03],on);
{const q=new T.Shape();q.absarc(0,0,.05,0,Math.PI*2);const o=new T.Path();o.absarc(0,0,.038,0,Math.PI*2,true);q.holes.push(o);add(new T.ExtrudeGeometry(q,{depth:.024,bevelEnabled:true,bevelSize:.0006,bevelThickness:.0006,bevelSegments:1,curveSegments:72}),paint('#cdb988',{rough:.75}),[-.17,.001,-.05],on,F)}
// ---------- Percy: a white desktop arm with one lens
const [enam,red,grey]=whole(()=>[paint('#d8d6cf',{rough:.32,grime:.18,f:3,m:{clearcoat:.4,clearcoatRoughness:.3}}),paint('#8f2327',{rough:.38,grime:.1}),paint('#5a6063',{rough:.45})]);
const KP=.075,P=new T.Group();P.position.set(-.37,0,-.19);P.scale.setScalar(KP);on.add(P);
const hub=(q,w,m,par)=>{const h=w/2,b=.06;return lathe([[0,-h],[q-b,-h],[q,-h+b],[q,h-b],[q-b,h],[0,h]],m,[0,0,0],par,[0,0,Math.PI/2])};
const cap=(x,q,par)=>{lathe([[0,0],[q,0],[q,.05],[q-.03,.07],[0,.07]],grey,[x,0,0],par,[0,0,x>0?-1.571:1.571]);for(let i=0;i<4;i++){const a=i*1.571+.4;add(new T.CylinderGeometry(.032,.032,.03,6),steel,[x+(x>0?.08:-.08),Math.cos(a)*q*.66,Math.sin(a)*q*.66],par,[0,0,1.571])}};
add(new RB(2.5,.16,2.5,4,.05),steel,[0,.08,0],P);for(const x of [-1.05,1.05])for(const z of [-1.05,1.05])add(new T.CylinderGeometry(.09,.09,.1,6),dark,[x,.2,z],P);
lathe([[0,.16],[.95,.16],[.97,.2],[.95,.52],[.88,.58],[0,.58]],enam,[0,0,0],P);
const J={};const j=(par,y,ax,n)=>{const g=new T.Group();g.position.y=y;g.name='j'+n;par.add(g);return g};
const j0=j(P,.6,'y',0);lathe([[0,0],[.74,0],[.74,.12],[.62,.2],[0,.2]],grey,[0,-.02,0],j0);for(const k of [-1,1])add(new RB(.2,1.05,.86,4,.09),enam,[k*.62,.52,0],j0);
const j1=j(j0,.7,'x',1);hub(.44,1.02,grey,j1);cap(.73,.33,j1);cap(-.73,.33,j1);lathe([[0,.2],[.34,.25],[.33,.6],[.27,.95],[.255,3.1],[.3,3.45],[.3,3.7],[0,3.72]],enam,[0,0,0],j1);lathe([[.285,-.13],[.3,-.12],[.3,.12],[.285,.13]],red,[0,1.2,0],j1);
whole(()=>tape('Percy',1.2,[0,2.15,.268],[0,0,1.571],j1,{r:.3,font:'112px Pen'}));
const j2=j(j1,4,'x',2);hub(.42,.9,enam,j2);cap(.45,.3,j2);cap(-.45,.3,j2);lathe([[0,.3],[.3,.35],[.29,.65],[.225,.95],[.21,3.2],[.25,3.5],[.25,3.7],[0,3.72]],enam,[0,0,0],j2);lathe([[.235,-.1],[.25,-.09],[.25,.09],[.235,.1]],red,[0,2.8,0],j2);
tube([[.3,-.05,-.1],[.62,-.02,-.42],[.62,.5,-.52],[.42,1.4,-.36],[.33,3.0,-.28],[.3,3.85,-.2]],.055,rubber,j2);tube([[.2,-.05,-.2],[.5,.0,-.56],[.5,.55,-.62],[.32,1.5,-.42],[.24,3.0,-.33],[.2,3.85,-.28]],.035,M('#8f2327',{roughness:.6}),j2);
const j3=j(j2,4,'x',3);hub(.3,.7,grey,j3);cap(.36,.2,j3);cap(-.36,.2,j3);lathe([[0,.2],[.2,.24],[.2,.5],[0,.5]],dark,[0,0,0],j3);
const h=j(j3,.82,'z',4);lathe([[0,-.36],[.3,-.36],[.36,-.3],[.36,.02],[0,.02]],enam,[0,0,0],h);add(new RB(1.5,.24,.44,4,.05),grey,[0,.13,0],h);for(const x of [-1,1]){add(new RB(.11,.86,.28,3,.03),steel,[x*.5,.62,0],h);add(new RB(.09,.4,.31,3,.03),rubber,[x*.44,.84,0],h)}
// the head: a short white drum on a gimbal, with one big dark lens. +z is the way it looks
const neck=new T.Group();neck.position.set(0,-.12,-.36);h.add(neck);add(new T.CylinderGeometry(.13,.13,.42,20),dark,[0,0,-.16],neck,[1.571,0,0]);
const eye=new T.Group();eye.position.set(0,-.1,-.78);eye.name='eye';h.add(eye);
lathe([[0,-.52],[.44,-.52],[.56,-.42],[.6,-.3],[.62,.3],[.58,.4],[.5,.43],[.46,.4],[.44,.3],[0,.3]],enam,[0,0,0],eye,[Math.PI/2,0,0],56);
lathe([[.445,-.05],[.47,-.05],[.47,.05],[.445,.05]],grey,[0,0,.42],eye,[Math.PI/2,0,0],56);
lathe([[.24,0],[.45,.03]],M('#1c1d20',{roughness:.6}),[0,0,.3],eye,[Math.PI/2,0,0],56).material.side=2;
{const g=new T.SphereGeometry(.7,48,24,0,Math.PI*2,0,Math.asin(.445/.7));const m=add(g,new T.MeshPhysicalMaterial({color:'#050507',roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.03,ior:1.7}),[0,0,-.2],eye,[Math.PI/2,0,0]);lathe([[.165,0],[.2,0]],M('#6c4a2a',{roughness:.3,side:2,metalness:.6}),[0,0,.485],eye,[Math.PI/2,0,0],48)}
{const q=add(new T.TorusGeometry(.415,.02,10,72),new T.MeshBasicMaterial({color:new T.Color(1,1.02,1.05).multiplyScalar(330)}),[0,0,.40],eye);q.castShadow=false}add(new RB(.16,.05,.34,3,.02),dark,[0,.63,-.05],eye);for(const x of [-.47,.47])add(new T.CylinderGeometry(.035,.035,.03,6),steel,[x,0,.42],eye,[1.571,0,0]);
// bench supply (older equipment) with its leads and a webcam on top that points at you
{const g=new T.Group();g.position.set(-.70,0,-.27);g.rotation.y=.42;on.add(g);const b=paint('#8b8c80',{rough:.5,grime:.2});add(new RB(.2,.135,.19,4,.008),b,[0,.075,0],g);add(new RB(.186,.12,.006,3,.003),paint('#d3cfbf',{rough:.5}),[0,.075,.096],g);
 const met=tex(256,190,(c,w,hh)=>{c.fillStyle='#ece6d2';c.fillRect(0,0,w,hh);c.strokeStyle='#222';c.lineWidth=3;c.beginPath();c.arc(128,190,120,3.75,5.67);c.stroke();for(let i=0;i<=10;i++){const a=3.75+i*.192;c.beginPath();c.moveTo(128+Math.cos(a)*120,190+Math.sin(a)*120);c.lineTo(128+Math.cos(a)*(i%5?108:98),190+Math.sin(a)*(i%5?108:98));c.stroke()}c.strokeStyle='#a01818';c.beginPath();c.moveTo(128,190);c.lineTo(128+Math.cos(4.3)*112,190+Math.sin(4.3)*112);c.stroke()});
 for(const x of [-.045,.045]){add(new RB(.074,.056,.006,2,.002),dark,[x,.103,.1],g);add(new T.PlaneGeometry(.064,.047),M('#fff',{map:met,roughness:.25,clearcoat:1}),[x,.103,.1035],g)}
 for(const x of [-.06,-.02])lathe([[0,0],[.011,0],[.01,.014],[0,.014]],dark,[x,.045,.099],g,[1.571,0,0]);for(const [x,c] of [[.03,'#8f1d1d'],[.065,'#1a1a1a']])lathe([[0,0],[.007,0],[.007,.012],[.004,.016],[0,.016]],M(c,{roughness:.4}),[x,.045,.099],g,[1.571,0,0]);
 tube([[.03,.045,.113],[.05,.02,.16],[.12,.006,.17],[.2,.006,.12],[.25,.012,.06]],.0026,M('#8f1d1d',{roughness:.5}),g);tube([[.065,.045,.113],[.08,.015,.15],[.14,.005,.14],[.2,.005,.09],[.25,.012,.05]],.0026,rubber,g);
 const w=new T.Group();w.position.set(-.01,.143,.02);w.rotation.y=-.15;g.add(w);add(new RB(.05,.008,.045,3,.003),dark,[0,.004,0],w);add(new T.CylinderGeometry(.004,.004,.03,10),dark,[0,.02,0],w);add(new RB(.078,.03,.026,5,.012),dark,[0,.048,0],w,[-.05,0,0]);lathe([[0,0],[.0105,0],[.0105,.004],[.008,.0045],[0,.002]],M('#0a0a0c',{roughness:.1,clearcoat:1}),[0,.049,.0125],w,[1.52,0,0]);tube([[0,.045,-.012],[.0,.02,-.05],[.03,-.06,-.12],[.05,-.14,-.14]],.0022,rubber,w)}
// papers: resume, on two other sheets
{const pg=(p,m,y,rz)=>{const g=new T.PlaneGeometry(.216,.279,12,12),a=g.attributes.position;for(let i=0;i<a.count;i++){const u=a.getX(i)/.108,v=a.getY(i)/.14;a.setZ(i,.010*Math.pow(Math.max(0,u*.6-v*.8),3)+.0008)}g.computeVertexNormals();m.side=2;const q=add(g,m,[p[0],y,p[1]],on,[-Math.PI/2,0,rz]);q.name='resume';return q};
 const rs=tex(640,828,(c,w,hh)=>{c.fillStyle='#f3f1ea';c.fillRect(0,0,w,hh);c.fillStyle='#222';c.font='500 46px Bev';c.fillText('Adelynn Tran',56,96);c.fillStyle='rgba(30,30,30,.55)';let y=130;for(const n of [2,5,5,4,3]){c.fillRect(56,y,150+R()*60,9);y+=24;for(let i=0;i<n;i++){c.fillRect(56,y,300+R()*225,5);y+=17}y+=16}});
 pg([-.42,.07],M('#e9e6dc',{roughness:.9}),.0006,.30);pg([-.40,.055],M('#eceae2',{roughness:.9}),.0016,.10);pg([-.385,.06],M('#ffffff',{map:rs,roughness:.9}),.0026,.2);tape('resume',.105,[-.36,.0062,.115],[-Math.PI/2,0,.17],on)}
// notebook
{const g=new T.Group();g.position.set(.39,0,.02);g.name='about';g.rotation.y=-.22;on.add(g);const cv=surf(256,256,(u,v)=>{const m=fbm(u,v,60,60,3),n=fbm(u,v,4,4);const k=.9+.25*m;return [36*k,35*k,37*k,.52+.2*(n-.5),.3+.6*m]},{bump:.6});add(new RB(.146,.017,.208,2,.002),M('#ddd6c4',{roughness:.95}),[.002,.0115,0],g);for(const y of [.0018,.0212])add(new RB(.152,.0032,.214,3,.0014),cv,[0,y,0],g);add(new RB(.005,.022,.214,3,.0022),cv,[-.0755,.0115,0],g);add(new T.BoxGeometry(.0055,.0238,.2145),M('#7c1a1e',{roughness:.8}),[.058,.0116,0],g);tape('about',.09,[-.018,.0232,.03],[-Math.PI/2,0,.05],g)}
// envelope
{const g=new T.Group();g.position.set(.60,0,.065);g.name='contact';g.rotation.y=.33;on.add(g);const e=tex(512,300,(c,w,hh)=>{c.fillStyle='#e6e1d4';c.fillRect(0,0,w,hh);c.strokeStyle='rgba(90,80,65,.5)';c.lineWidth=2.5;c.beginPath();c.moveTo(0,0);c.lineTo(256,170);c.lineTo(512,0);c.stroke();c.fillStyle='rgba(90,80,65,.05)';c.beginPath();c.moveTo(0,0);c.lineTo(256,170);c.lineTo(512,0);c.fill()});add(new RB(.19,.0022,.112,2,.0008),M('#fff',{map:e,roughness:.9}),[0,.0014,0],g);tape('contact',.1,[0,.0030,.02],[-Math.PI/2,0,-.05],g)}
// mug and pencil
{const g=new T.Group();g.position.set(.52,0,-.17);g.rotation.y=-.7;on.add(g);const m=paint('#56666b',{rough:.25,grime:.06});lathe([[0,0],[.034,0],[.038,.004],[.0405,.09],[.0395,.0925],[.0375,.09],[.0355,.008],[0,.008]],m,[0,0,0],g);add(new T.TorusGeometry(.023,.0052,12,28,4.4),m,[.0405,.048,0],g,[0,0,-2.2]);add(new T.CircleGeometry(.0368,32),M('#140a06',{roughness:.06}),[0,.07,0],g,F)}
{const g=new T.Group();g.position.set(.24,.0042,.04);g.rotation.y=1.25;on.add(g);add(new T.CylinderGeometry(.0037,.0037,.15,6),M('#c79a2e',{roughness:.35}),[0,0,0],g,[0,0,1.571]);add(new T.CylinderGeometry(.0037,.0006,.016,10),M('#d8b98c'),[-.083,0,0],g,[0,0,-1.571]);add(new T.CylinderGeometry(.0037,.0037,.014,10),M('#b98a86'),[.082,0,0],g,[0,0,1.571])}
// ---------- the lamp. The shade is a steel cone: opaque, white inside
const AX={tilt:22,yaw:0},BULB=V(.27,1.335,-.10),RIM=.084,DROP=.083,HALF=Math.atan(RIM/DROP)*180/Math.PI;
const head=new T.Group();head.name='lamp';head.position.copy(BULB);head.rotation.z=d(-AX.tilt);s.add(head); // opening points down and to the left, at Percy
{const out=paint('#cfccc0',{rough:.35,grime:.12,f:3}),inn=M('#bdb8aa',{roughness:.5});const pr=[[.022,.085],[.03,.082],[.050,.02],[RIM+.001,-DROP]];const a=lathe([[0,.128],[.019,.126],[.0215,.12],[.0225,.085],...pr.slice(1),[RIM+.0022,-DROP-.0015],[RIM+.0004,-DROP-.002]].reverse(),out,[0,0,0],head,null,72);a.material=out;a.material.side=0;
 const b=lathe([[.0,.08],[.028,.079],[.0482,.019],[RIM-.0006,-DROP]],inn,[0,0,0],head,null,72);inn.side=0;b.geometry.computeVertexNormals();a.material.shadowSide=2;inn.shadowSide=2;
 for(let i=0;i<8;i++){const q=i*.785;add(new RB(.003,.018,.0015,1,.0005),rubber,[Math.cos(q)*.0222,.104,Math.sin(q)*.0222],head,[0,-q+1.571,0]).castShadow=false}
 add(new T.CylinderGeometry(.013,.016,.045,20),M('#cfc8b8',{roughness:.5}),[0,.05,0],head);
 const bl=add(new T.SphereGeometry(LAMP.bulbR,32,24),new T.MeshBasicMaterial({color:lampC.clone().multiplyScalar(LAMP.lumens/(Math.PI*4*Math.PI*LAMP.bulbR**2))}),[0,0,0],head);bl.castShadow=false;bl.name='bulb'}
{const B=V(.60,DY,-.30);lathe([[0,0],[.078,0],[.08,.004],[.078,.016],[.03,.024],[.011,.03],[.009,.05],[0,.05]],paint('#cfccc0',{rough:.35,f:3}),[B.x,B.y,B.z]);const top=V(0,.128,0).applyMatrix4((head.updateMatrixWorld(),head.matrixWorld));const c=new T.CatmullRomCurve3([V(B.x,B.y+.04,B.z),V(B.x+.012,B.y+.25,B.z+.0),V(B.x+.02,B.y+.52,B.z+.03),V(B.x-.03,B.y+.74,B.z+.1),V(top.x+.075,top.y+.085,top.z-.02),V(top.x+.02,top.y+.04,top.z),top]);add(new T.TubeGeometry(c,160,.0055,12),steel);tube([[B.x+.07,DY+.006,B.z-.02],[B.x+.11,DY+.004,B.z-.06],[B.x+.06,DY+.004,B.z-.11],[B.x+.03,DY-.02,B.z-.15],[B.x+.03,.3,B.z-.16]],.003,rubber)}
tube([[-.5,DY+.004,-.29],[-.42,DY+.004,-.36],[-.2,DY+.004,-.35],[-.02,DY+.004,-.39],[.05,DY-.01,-.45],[.05,.2,-.46]],.0035,rubber);
// ---------- the white cane with a small camera (SmartCane), against the wall
{const a=V(1.12,0,-.12),b=V(1.035,1.30,-.455),g=new T.Group();g.position.copy(a);g.name='smartcane';g.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());s.add(g);const L=b.distanceTo(a),wm=paint('#e4e2dc',{rough:.35});lathe([[0,0],[.011,0],[.012,.02],[.0065,.035],[0,.035]],wm,[0,0,0],g);add(new T.CylinderGeometry(.0062,.0062,.24,16),paint('#a8262a',{rough:.35}),[0,.15,0],g);add(new T.CylinderGeometry(.0062,.0062,L-.5,16),wm,[0,.27+(L-.5)/2,0],g);add(new T.CylinderGeometry(.0115,.0105,.22,18),rubber,[0,L-.12,0],g);
 const c=new T.Group();c.position.set(0,L-.36,.0);g.add(c);add(new RB(.034,.05,.03,3,.005),dark,[0,0,.02],c);lathe([[0,0],[.0085,0],[.0085,.004],[0,.003]],M('#08080a',{roughness:.08,clearcoat:1}),[0,.008,.035],c,[1.571,0,0]);tube([[0,.025,.02],[.012,.06,.012],[.01,.1,.008],[.011,.16,.006]],.002,rubber,c)}
// ---------- chairs: yours (empty in the glass) and another, pulled out
function chair(x,z,ry){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;s.add(g);const m=paint('#6b4a30',{rough:.4,grime:.2,f:3});const seat=add(new RB(.42,.028,.41,4,.012),m,[0,.45,0],g);for(const [a,b] of [[-.17,-.16],[.17,-.16]])add(new T.CylinderGeometry(.017,.013,.44,14),m,[a,.22,b],g,[-.05,0,a*.3]);for(const a of [-.17,.17]){add(new T.CylinderGeometry(.017,.013,.44,14),m,[a,.22,.17],g,[.08,0,a*.3]);add(new T.CylinderGeometry(.013,.017,.46,14),m,[a*1.0,.67,.215],g,[.12,0,0])}add(new RB(.40,.085,.02,4,.009),m,[0,.86,.24],g,[.12,0,0]);for(const a of [-.1,-.035,.035,.1])add(new T.CylinderGeometry(.007,.007,.38,10),m,[a,.64,.214],g,[.12,0,0]);for(const y of [.18,.26])add(new T.CylinderGeometry(.009,.009,.33,10),m,[0,y,y<.2?-.155:.175],g,[0,0,1.571])}
chair(.10,1.02,0);chair(1.30,.22,-2.35);
// a shelf with boxes on the right wall is behind the door side; a photo from her scrapbook is taped by the window
{const sh=paint('#6b4a30',{rough:.45});box(X0,X0+.24,1.35,1.375,-.35,.75,sh,.003);const cb=paint('#a07c50',{rough:.9,grime:.2});for(const [z,w,hh,q] of [[-.15,.26,.2,.1],[.17,.24,.27,-.06],[.5,.28,.17,.05]])add(new RB(.2,hh,w,2,.003),cb,[X0+.115,1.376+hh/2,z],s,[0,q,0])}
const sea=live?null:await new T.TextureLoader().loadAsync('/photos/sea.webp').then(t=>(t.colorSpace=T.SRGBColorSpace,t.repeat.set(.72,.72),t.offset.set(.14,.2),t));
{const g=new T.Group();g.position.set(-.79,1.36,Z0+.002);g.rotation.z=-.035;s.add(g);add(new T.PlaneGeometry(.15,.105),M('#f4f2ec',{roughness:.5}),[0,0,.0005],g);add(new T.PlaneGeometry(.138,.093),M('#fff',{map:sea,roughness:.35}),[0,0,.001],g);const t=tape('',.05,[0,.055,.0018],[0,0,.08],g,{r:.32})}
// ---------- glass. Two panes: four surfaces of about 4 % each. It only adds what it reflects
const gs={name:'glass',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},vertexShader:'uniform mat4 textureMatrix;varying vec4 u;varying vec3 n,e;void main(){u=textureMatrix*vec4(position,1.);vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
 fragmentShader:'uniform sampler2D tDiffuse;varying vec4 u;varying vec3 n,e;void main(){float c=max(0.,dot(normalize(n),normalize(e)));float f=.15+.85*pow(1.-c,5.);gl_FragColor=vec4(texture2DProj(tDiffuse,u).rgb*f,1.);}'};
const glass=new Reflector(new T.PlaneGeometry(WIN.x1-WIN.x0,WIN.y1-WIN.y0),{textureWidth:16,textureHeight:16,multisample:0,shader:gs});glass.position.set((WIN.x0+WIN.x1)/2,(WIN.y0+WIN.y1)/2,GZ);glass.material.transparent=true;glass.material.blending=T.CustomBlending;glass.material.blendSrc=T.OneFactor;glass.material.blendDst=T.OneFactor;glass.material.blendSrcAlpha=T.ZeroFactor;glass.material.blendDstAlpha=T.OneFactor;glass.material.depthWrite=false;s.add(glass);

s.updateMatrixWorld(true);
// Percy's arm and the cube move, so they are never in the photographs. Percy's foot is.
const moving=[P.getObjectByName('j0'),cube];
for(const m of moving)m.traverse(o=>{if(o.isMesh)o.userData.moves=true});
return {scene:s,on,percy:P,cube,glass,outside,lampHead:head,moving,BULB,AXIS:V(-Math.sin(d(AX.tilt)),-Math.cos(d(AX.tilt)),0),HALF:d(HALF),DROP,WIN,GZ,Z0,DY};
}

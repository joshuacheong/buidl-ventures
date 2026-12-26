import {T,V,lerp,clamp,part,ease,rnd,time,std,mesh,box,cyl,merge,path} from './common.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {HERO} from './city.js';
// A serviced-office floor inside the tower: a long oak table, lounge, booths, a reception desk, shared desks and a
// coffee bar. The room and the light in it were worked out ahead of time by a path tracer and arrive as a model and a
// light map, so the page only has to look them up. People, robots and arms move through it live.
// Local axes: x is right, y is up, -z is the way we fly. One unit is one metre.
const UP=V(0,1,0),SZ=-24.6,TOP=3.4,DEEP=25.4,SW=5.2;
const G={};const geo=(k,f)=>G[k]||(G[k]=f());
const soft=(w,h,d,r=.03)=>{const s=new T.Shape(),a=w/2-r,b=h/2-r;s.moveTo(-a,-b);s.lineTo(a,-b);s.lineTo(a,b);s.lineTo(-a,b);const g=new T.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*r),bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3});g.translate(0,0,-(d-2*r)/2);return g};
const cap=(r,l)=>new T.CapsuleGeometry(r,l,5,16);

export function makeRoom(load,pm,shot,small,gl,base=''){
  const scene=new T.Scene(),R=new T.Group(),cam=new T.PerspectiveCamera(40,1,.05,300);scene.add(R);R.position.set(HERO.face[0],HERO.floor,HERO.face[1]);R.rotation.y=HERO.rot;R.updateMatrixWorld();
  const shell=std('#e9ebee',{roughness:.30,metalness:.05}),joint=std('#23272d',{roughness:.42,metalness:.6}),visor=std('#050608',{roughness:.08,metalness:.4}),accent=std('#d9682c',{roughness:.45}),alu=std('#aab2bc',{metalness:.9,roughness:.32}),lampB=new T.MeshBasicMaterial({color:new T.Color(1.6,3.2,4.6)});
  const m=(g,mt,p,par,r)=>mesh(g,mt,p,par,r),oak=std('#c8a578',{roughness:.5}),white=std('#f3f2ef',{roughness:.4});

  // ---- surfaces, painted once
  const paint=(w,h,f,srgb=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=small?4:8;t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
  const grain=(x,X,Y,w,h,n,c)=>{for(let i=0;i<n;i++){const y=Y+rnd(h);x.strokeStyle=c;x.globalAlpha=rnd(.03,.15);x.lineWidth=rnd(.6,2);x.beginPath();x.moveTo(X,y);x.bezierCurveTo(X+w*.3,y+rnd(-5,5),X+w*.7,y+rnd(-5,5),X+w,y+rnd(-3,3));x.stroke()}
    // cathedral grain: nested arches that run along the board
    if(h>60&&rnd()<.55){const cy=Y+h*rnd(.35,.65),L=w*rnd(.3,.6),x0=X+rnd(w-L);for(let k=1;k<7;k++){x.globalAlpha=.10;x.lineWidth=1.4;x.beginPath();x.ellipse(x0,cy,L*k/6,h*.44*k/6,0,-1.35,1.35);x.stroke()}}x.globalAlpha=1};
  const planks=paint(1024,1024,(x,w,h)=>{const rows=10,H=h/rows;for(let j=0;j<rows;j++){let X=-rnd(500);while(X<w){const L=rnd(420,720),v=rnd(-11,9);x.fillStyle=`rgb(${214+v},${190+v},${157+v*1.1})`;x.fillRect(X,j*H,L,H);x.save();x.beginPath();x.rect(X,j*H,L,H);x.clip();grain(x,X,j*H,L,H,26,'#7d5a34');x.restore();x.fillStyle='rgba(70,48,28,.5)';x.fillRect(X,j*H,1.4,H);X+=L}x.fillStyle='rgba(70,48,28,.5)';x.fillRect(0,j*H,w,1.4)}});
  const wood=paint(512,512,(x,w,h)=>{x.fillStyle='#cfa877';x.fillRect(0,0,w,h);for(let i=0;i<5;i++){x.fillStyle=`rgba(${i%2?90:255},${i%2?60:230},${i%2?30:190},.05)`;x.fillRect(0,i*h/5,w,h/5)}grain(x,0,0,w,h,190,'#7a5229')});
  const carpet=paint(512,512,(x,w,h)=>{x.fillStyle='#45464b';x.fillRect(0,0,w,h);for(let i=0;i<90;i++){const X=rnd(w),Y=rnd(h),r=rnd(14,52);for(let k=0;k<26;k++){const a=rnd(6.28),q=r*Math.sqrt(rnd());x.fillStyle=`rgba(26,26,30,${rnd(.25,.6)})`;const s=rnd(4,12);for(const ox of[0,-w,w])for(const oy of[0,-h,h])x.fillRect(X+Math.cos(a)*q+ox,Y+Math.sin(a)*q+oy,s,s*.55)}}for(let i=0;i<16000;i++){const v=rnd(30,120)|0;x.fillStyle=`rgba(${v},${v},${v+4},.35)`;x.fillRect(rnd(w),rnd(h),rnd(1,3),1.4)}});
  const weave=paint(128,128,(x,w,h)=>{x.fillStyle='#e6e6e6';x.fillRect(0,0,w,h);for(let j=0;j<32;j++)for(let i=0;i<32;i++){const v=(i+j)%2?255:rnd(196,222)|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(i*4,j*4,3.4,3.4)}});

  // ---- materials that take their light from the light map (large flat things) or from the corners of the model (the rest)
  const uInv={value:R.matrixWorld.clone().invert()},uRot={value:new T.Matrix3().setFromMatrix4(R.matrixWorld)},uOn={value:1},uLM={value:null},HUB=V(0,1.7,-9.5),lit=[];
  const baked=(o,map)=>{const k=new T.MeshStandardMaterial(o);k.defines={...k.defines,[map?'BY_MAP':'BY_CORNER']:1};lit.push(k);
    k.onBeforeCompile=s=>{Object.assign(s.uniforms,{uInv,uRot,uOn,uLM});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uInv;varying vec3 vL;\n#ifdef BY_MAP\nattribute vec2 aL;varying vec2 vA;\n#else\nattribute vec3 aL;varying vec3 vA;\n#endif').replace('#include <fog_vertex>','vL=(uInv*modelMatrix*vec4(transformed,1.)).xyz;vA=aL;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform mat4 uInv;uniform mat3 uRot;uniform float uOn;uniform sampler2D uLM;varying vec3 vL;
#ifdef BY_MAP
varying vec2 vA;
#else
varying vec3 vA;
#endif
// reflections are looked up where the ray meets the walls, so that lamps sit in the right place in the floor
vec3 roomRay(vec3 p,vec3 r){vec3 l=transpose(uRot)*r;vec3 a=(vec3(17.,${TOP.toFixed(2)},0.)-p)/l,b=(vec3(-17.,0.,${(-DEEP).toFixed(2)})-p)/l,m=max(a,b);float t=max(min(min(m.x,m.y),m.z),0.);return uRot*(p+l*t-vec3(${HUB.toArray().map(v=>v.toFixed(2))}));}`)
        .replace('#include <lights_fragment_maps>',`
#ifdef BY_MAP
vec3 lm=texture2D(uLM,vA).rgb;{vec3 q=fract(vec3(gl_FragCoord.xyx)*.1031);q+=dot(q,q.yzx+33.33);lm+=(fract((q.x+q.y)*q.z)-.5)*.006;}
#else
vec3 lm=vA;
#endif
lm*=lm*6.;lm*=vec3(.90,1.,1.13)*1.70/(1.+lm*.62)*uOn;irradiance+=lm*PI;
#ifdef USE_ENVMAP
{vec3 rv=reflect(-geometryViewDir,geometryNormal);rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness));rv=inverseTransformDirection(rv,viewMatrix);
vec4 ec=textureCubeUV(envMap,roomRay(vL,rv),material.roughness);radiance+=ec.rgb*envMapIntensity*uOn*smoothstep(0.,.55,dot(lm,vec3(.33)));}
#endif`)};
    k.customProgramCacheKey=()=>map?'bm':'bc';return k};
  const tint=(c,o={})=>({color:c,roughness:.6,metalness:0,...o});
  const KIND={floor:[{map:planks,color:'#f4ece2',roughness:.25},1],ceil:[tint('#fbfcff',{roughness:.95}),1],wall:[tint('#f1efea',{roughness:.9}),1],rug:[{map:carpet,roughness:1},1],white:[tint('#f1f0ec',{roughness:.32}),1],oak:[{map:wood,roughness:.42},1],oakdark:[{map:wood,color:'#8d7055',roughness:.5},1],winewall:[tint('#5c1f2b'),1],part:[{map:weave,color:'#aab3bd',roughness:.95},1],
    black:[tint('#17181a',{roughness:.42})],steel:[tint('#c3c6ca',{roughness:.24,metalness:1})],gold:[tint('#e0a042',{roughness:.35,metalness:.6})],tan:[{map:weave,color:'#d08a4c',roughness:.8}],orange:[{map:weave,color:'#cf6630',roughness:.9}],grey:[{map:weave,color:'#7f8186',roughness:.95}],plum:[{map:weave,color:'#5f4058',roughness:.95}],wine:[{map:weave,color:'#743541',roughness:.95}],mesh:[{map:weave,color:'#33353a',roughness:.85}],slat:[{map:wood,roughness:.5}],trim:[tint('#f1f0ec',{roughness:.35})],ceramic:[tint('#f4f3f0',{roughness:.14})],pot:[tint('#3b3e44',{roughness:.65})],soil:[tint('#2b2119',{roughness:1})],leaf:[tint('#4a7a3a',{roughness:.45})]};
  const GLOW={glow:[5.2,4.7,3.9],warm:[3.4,2.4,1.35],scr:[.62,.80,1.05]};
  const parts={},glows=[];let people=null,ready=0,shown=0;
  const see={glass:std('#a9c4c2',{roughness:.05,metalness:.1,transparent:true,opacity:.13,depthWrite:false}),frost:std('#cfe0da',{roughness:.35,transparent:true,opacity:.40,depthWrite:false})};
  // the bay, seen through the glass on the right
  const bay=mesh(new T.PlaneGeometry(150,33.6),new T.MeshBasicMaterial({map:load('media/bay.webp',t=>{t.colorSpace=T.SRGBColorSpace}),color:new T.Color(1.25,1.25,1.25)}),[72,2.1,-10],R,[0,-Math.PI/2,0]);

  // ---- six-axis arms
  const L1=1.35,L2=1.25,H0=.82,TL=.42;
  const makeArm=(x,z,colour=shell,y0=0,k=1)=>{const g=new T.Group();g.position.set(x,y0,z);g.scale.setScalar(k);R.add(g);
    m(geo('ab',()=>cyl(.34,.42,.34,32)),joint,[0,.17,0],g);const yaw=new T.Group();g.add(yaw);m(geo('at',()=>cyl(.27,.31,.42,32)),colour,[0,.52,0],yaw);m(geo('as',()=>cyl(.2,.2,.56,28)),joint,[0,H0,0],yaw,[0,0,1.571]);
    const s=new T.Group();s.position.y=H0;yaw.add(s);m(geo('au',()=>merge([[cap(.135,L1-.1),[0,L1/2,0]],[cyl(.19,.19,.34,28),0,[0,0,1.571]],[cyl(.17,.17,.36,28),[0,L1,0],[0,0,1.571]]])),colour,null,s);m(geo('ar',()=>cyl(.112,.112,.38,24)),accent,[0,L1,0],s,[0,0,1.571]);
    const e=new T.Group();e.position.y=L1;s.add(e);m(geo('af',()=>merge([[cap(.10,L2-.2),[0,L2/2+.02,0]],[cyl(.125,.125,.3,24),[0,.05,0]]])),colour,null,e);m(geo('ac',()=>merge([[cap(.03,L2-.3),[.13,L2/2,0]]])),joint,null,e);
    const w=new T.Group();g.add(w);m(geo('aw',()=>merge([[new T.SphereGeometry(.12,24,16)],[cyl(.085,.085,.24,24),[0,.13,0]]])),joint,null,w);m(geo('ah',()=>merge([[box(.26,.05,.12),[0,.27,0]],[box(.035,.17,.09),[.10,.36,0]],[box(.035,.17,.09),[-.10,.36,0]]])),alu,null,w);m(geo('al',()=>cyl(.088,.088,.02,24)),lampB,[0,.2,0],w);
    const wr=V(),q=V();
    g.userData.reach=(tx,ty,tz,dir)=>{wr.set((tx-x)/k,(ty-y0)/k,(tz-z)/k).addScaledVector(dir,-TL);const r=Math.hypot(wr.x,wr.z),y=wr.y-H0,d=clamp(Math.hypot(r,y),.4,L1+L2-.01),a=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),b=Math.PI-Math.acos(clamp((L1*L1+L2*L2-d*d)/(2*L1*L2),-1,1));
      yaw.rotation.y=Math.atan2(wr.x,wr.z);s.rotation.x=Math.atan2(r,y)-a;e.rotation.x=b;w.position.copy(wr);w.quaternion.setFromUnitVectors(UP,dir)};
    return g.userData};
  const DOWN=V(0,-1,0);
  const barista=makeArm(12.3,-21.6),cup=m(cyl(.04,.032,.10,16),white,null,R),hand=V(),helper=makeArm(1.25,-5.62,shell,.75,.40),maker=makeArm(-3.35,-18.45);
  const blobT=paint(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(28,18,10,.60)');g.addColorStop(.5,'rgba(28,18,10,.24)');g.addColorStop(1,'rgba(28,18,10,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}),blobM=new T.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false}),blobG=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const blob=(g,w,d)=>{const o=mesh(blobG,blobM,[0,.02,0],g);o.scale.set(w,1,d);o.renderOrder=1};

  // ---- humanoids
  const humanoid=()=>{const h=new T.Group();R.add(h);const J=(p,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
    const hip=J(h,0,.94,0);m(geo('pe',()=>soft(.30,.17,.2,.05)),joint,null,hip);const sp=J(hip,0,.08,0);m(geo('ab2',()=>cyl(.105,.12,.2,20)),joint,[0,.08,0],sp);
    m(geo('ch',()=>{const g=new T.LatheGeometry([[0,0],[.12,.0],[.165,.06],[.2,.2],[.205,.3],[.17,.38],[.09,.42],[0,.425]].map(p=>new T.Vector2(...p)),36);g.scale(1,1,.68);return g}),shell,[0,.16,0],sp);m(geo('ch2',()=>cyl(.045,.045,.02,24)),lampB,[0,.42,.135],sp,[1.45,0,0]);m(geo('bk',()=>soft(.24,.28,.08,.03)),joint,[0,.38,-.14],sp);
    const nk=J(sp,0,.6,0);m(geo('nk',()=>cyl(.045,.055,.12,16)),joint,null,nk);const hd=J(nk,0,.14,0);m(geo('hd',()=>{const g=new T.SphereGeometry(.105,32,24);g.scale(.9,1.22,1.02);return g}),shell,null,hd);m(geo('vs',()=>{const g=new T.SphereGeometry(.105,32,24,Math.PI*.5-1.15,2.3,.62,1.65);g.scale(.925,1.23,1.05);return g}),visor,null,hd);m(geo('ey',()=>new T.TorusGeometry(.099,.0045,6,24,1.1).rotateX(1.571).rotateY(-Math.PI/2+.55)),lampB,[0,.02,.006],hd);
    const lim=(p,x,y,a,b,r)=>{const j=J(p,x,y,0);m(geo('sh'+r,()=>new T.SphereGeometry(r*1.22,20,16)),joint,null,j);m(geo('u'+a+r,()=>cap(r,a-r*2.2)),shell,[0,-a/2,0],j);const k=J(j,0,-a,0);m(geo('kn'+r,()=>cyl(r*.95,r*.95,r*2.1,20)),joint,null,k,[0,0,1.571]);m(geo('l'+b+r,()=>merge([[cap(r*.82,b-r*2),[0,-b/2,0]]])),shell,null,k);return[j,k]};
    const arms=[-1,1].map(s=>{const[j,k]=lim(sp,s*.245,.50,.29,.27,.05);m(geo('ha',()=>merge([[soft(.075,.1,.035,.012),[0,-.32,0]],[soft(.02,.07,.02,.006),[.045,-.31,.02]],[soft(.02,.08,.022,.006),[-.024,-.405,0]],[soft(.02,.08,.022,.006),[.002,-.41,0]],[soft(.02,.075,.022,.006),[.028,-.40,0]]])),joint,null,k);return[j,k]});
    const legs=[-1,1].map(s=>{const[j,k]=lim(hip,s*.095,-.04,.42,.42,.07);const f=J(k,0,-.42,0);m(geo('ft',()=>soft(.105,.07,.26,.03)),joint,[0,-.035,.05],f);return[j,k,f]});
    h.scale.setScalar(1.06);h.traverse(o=>{if(o.isMesh)o.frustumCulled=false});return{g:h,hip,sp,hd,arms,legs,box:null}};
  const walk=(r,ph,amt=1,carry=0)=>{r.hip.position.y=.935+Math.abs(Math.sin(ph))*.022*amt-.012;r.hip.rotation.y=Math.sin(ph)*.10*amt;r.sp.rotation.y=-Math.sin(ph)*.16*amt;r.sp.rotation.x=.05*amt;
    r.legs.forEach(([j,k,f],i)=>{const p=ph+(i?Math.PI:0),a=Math.sin(p)*.48*amt,b=(.10+.95*Math.pow(Math.max(0,Math.cos(p)),1.4))*amt+.04;j.rotation.x=-a-.10*amt;k.rotation.x=b;f.rotation.x=(a+.10*amt-b)*.75});
    r.arms.forEach(([j,k],i)=>{const p=ph+(i?0:Math.PI);if(carry){j.rotation.set(-.42,0,i?.10:-.10);k.rotation.x=-1.22}else{j.rotation.set(-Math.sin(p)*.42*amt-.02,0,i?.09:-.09);k.rotation.x=-.32-.22*amt*Math.max(0,Math.sin(p))}});r.hd.rotation.set(0,0,0)};
  const work=(r,T1,p,k=1)=>{walk(r,0,0);r.sp.rotation.x=.20*k;r.hd.rotation.set(.32*k,Math.sin(T1*.5+p)*.22*k,0);r.arms.forEach(([j,l],i)=>{const a=T1*1.7+p+i*2.1;j.rotation.set(lerp(-.05,-.78+Math.sin(a)*.18,k),lerp(0,Math.sin(a*.7)*.16,k),i?.12:-.12);l.rotation.x=lerp(-.25,-.92+Math.cos(a*1.1)*.26,k)})};
  // sitting at a table, hands on the keyboard
  const sit=(r,T1,p)=>{work(r,T1,p,.55);r.hip.position.y=.50;r.sp.rotation.x=.12;r.hd.rotation.set(.20+Math.sin(T1*.4+p)*.06,Math.sin(T1*.33+p)*.35,0);r.legs.forEach(([j,k,f])=>{j.rotation.x=-1.5;k.rotation.x=1.5;f.rotation.x=0});r.arms.forEach(([j,l],i)=>{j.rotation.set(-.52+Math.sin(T1*5+p+i*2)*.02,0,i?.10:-.10);l.rotation.x=-1.05+Math.sin(T1*6.3+p+i*1.7)*.035})};
  // standing and talking, holding a tablet, pointing something out on a screen, chatting from a chair
  const talk=(r,T1,p,k)=>{walk(r,0,0);const s=Math.sin(T1*.5+p);r.hip.rotation.y=s*.05;r.sp.rotation.set(.02,s*.06,s*.012);r.hd.rotation.set(.06+Math.sin(T1*1.3+p)*.05,Math.sin(T1*.43+p)*.22,0);const g=k*(.5+.5*Math.sin(T1*.9+p));r.arms[1][0].rotation.set(-.12-.42*g,.2*g,.10);r.arms[1][1].rotation.x=-.35-1.05*g+Math.sin(T1*3.1)*.10*g;r.arms[0][0].rotation.set(-.05,0,-.08);r.arms[0][1].rotation.x=-.28};
  const hold=(r,T1,p)=>{talk(r,T1,p,0);r.sp.rotation.set(.05,0,0);r.hd.rotation.set(.34-.30*sm2(T1*.4+p),Math.sin(T1*.4+p)*.12,0);r.arms.forEach(([j,l],i)=>{j.rotation.set(-.38,0,i?.06:-.06);l.rotation.x=-1.28;l.rotation.z=i?-.20:.20});r.arms[1][0].rotation.x=-.44+Math.sin(T1*2.2)*.03},sm2=x=>.5+.5*Math.sin(x);
  const point=(r,T1)=>{talk(r,T1,1,0);r.sp.rotation.set(.22,-.10,0);r.hd.rotation.set(.22,.12*Math.sin(T1*.6),0);r.arms[0][0].rotation.set(-1.02+Math.sin(T1*.9)*.07,-.1,-.05);r.arms[0][1].rotation.x=-.35};
  const chat=(r,T1,p)=>{sit(r,T1,p);r.sp.rotation.x=.02;r.hd.rotation.set(.05+Math.sin(T1*1.1+p)*.05,Math.sin(T1*.45+p)*.30,0);const g=.5+.5*Math.sin(T1*.8+p);r.arms[1][0].rotation.x=-.40-.20*g;r.arms[1][1].rotation.x=-1.05-.45*g;r.arms[0][0].rotation.x=-.42;r.arms[0][1].rotation.x=-.85};
  const H=Array.from({length:8},humanoid);H.forEach(h=>blob(h.g,.95,.95));
  // a tray with two cups for the one who walks to the lounge
  m(cyl(.21,.20,.018,28),oak,[0,.30,.42],H[1].sp);for(const s of[-.08,.08])m(cyl(.038,.03,.085,14),white,[s,.352,.42],H[1].sp);
  const put2=(r,x,z,a)=>{r.g.position.set(x,0,z);r.g.rotation.y=a};put2(H[0],-10.35,-9.3,Math.PI/2);put2(H[2],-1.80,-17.35,-Math.PI/2);put2(H[3],-.65,-6.25,0);put2(H[4],8.72,-13.62,-.35);put2(H[5],6.6,-11.38,Math.PI);put2(H[6],-5.3,-11.5,Math.PI/2);put2(H[7],-9.4,-22.2,0);

  // ---- four-legged inspector
  const dog=(()=>{const g=new T.Group();R.add(g);const b=new T.Group();b.position.y=.56;g.add(b);m(soft(.26,.17,.78,.05),accent,null,b);m(soft(.2,.13,.16,.03),joint,[0,.02,.45],b);m(cyl(.03,.03,.03,16),lampB,[.05,.03,.54],b,[1.571,0,0]);m(cyl(.03,.03,.03,16),lampB,[-.05,.03,.54],b,[1.571,0,0]);m(soft(.16,.07,.3,.02),joint,[0,.12,-.1],b);
    const L=[];for(const z of[.3,-.3])for(const s of[-1,1]){const j=new T.Group();j.position.set(s*.17,-.02,z);b.add(j);m(geo('d1',()=>merge([[new T.SphereGeometry(.07,16,12)],[cap(.045,.2),[0,-.15,0]]])),joint,null,j);const k=new T.Group();k.position.y=-.29;j.add(k);m(geo('d2',()=>merge([[cap(.026,.22),[0,-.13,0]],[new T.SphereGeometry(.035,12,10),[0,-.27,0]]])),shell,null,k);L.push([j,k])}
    return{g,b,L}})();

  blob(dog.g,.7,1.2);
  // the machine that an arm, a robot and an engineer build together, and the model that grows on the table
  const part1=()=>merge([[soft(.30,.13,.20,.03)],[cyl(.05,.05,.05,20),[.07,.08,0]],[cyl(.03,.03,.06,16),[-.08,.08,.03]]]),pg=part1(),carry=m(pg,accent,null,R);for(const[x,a]of[[-4.15,.2],[-4.2,1.3]])m(pg,accent,[x,1.0,-17.45],R,[0,a,0]);m(soft(.5,.20,.34,.04),shell,[-2.75,1.10,-17.35],R);
  const brick=soft(.075,.075,.075,.008),bit=m(brick,accent,null,R);m(soft(.46,.02,.34,.006),joint,[1.62,.765,-4.86],R);for(const[x,y,z]of[[0,0,0],[.085,0,0],[-.085,0,0],[0,0,.085],[.085,0,.085],[-.085,0,.085],[0,1,0],[-.085,1,0]])m(brick,y?accent:shell,[1.62+x,.815+y*.078,-4.90+z],R);for(let i=0;i<4;i++)m(brick,accent,[.80+i%2*.10,.795,-5.0+(i>>1)*.11],R);

  // ---- the screen on the far wall
  const tx=load(shot,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter}),AS=2210/1022;
  const panel=new T.Group();panel.position.set(0,2.02,SZ);R.add(panel);const ui=new T.MeshBasicMaterial({map:tx}),face=mesh(new T.PlaneGeometry(1,1),ui,[0,0,.041],panel),frame=m(new T.BoxGeometry(1,1,1),joint,null,panel),edge=mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:new T.Color(1.5,1.2,.8)}),[0,0,-.06],panel);
  let W=SW,HH=SW/AS;

  // ---- the room itself, the light in it and the people arrive after the first scenes are on screen
  const WHERE={table1: [-1.95, -6.3, 0.12, 0], table2: [0.65, -3.7, 3.141592653589793, 0], table3: [1.95, -6.3, -0.15, 0], engineer: [-4.85, -17.35, 1.5707963267948966, 0], desk1: [8, -13.44, 0, 0], desk2: [5.2, -11.36, 3.141592653589793, 0], coffee: [13.0, -19.5, 3.3415926535897933, 0], visitor: [-8.0, -9.4, -1.5707963267948966, 0], chair2: [-1.75, -12.4, -1.15, -0.04], chair1: [-3.4, -13.45, 0, -0.04], meeting: [-10.6, -22.22, 0, 0], walker: [1.45, -10, 0, 0]};
  const glb=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),want={},fetched=f=>want[f]||(want[f]=fetch(base+f).then(r=>{if(!r.ok)throw 0;return r.blob()}));
  // the models are stored compressed, under a name that delivery networks keep close to the visitor
  const get=async f=>{const b=await fetched(f),raw=globalThis.DecompressionStream?await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():gunzipSync(new Uint8Array(await b.arrayBuffer())).buffer;return glb.parseAsync(raw,'')};
  const OFFICE='media/office.bin?v=11',PEOPLE='media/people.bin?v=11';
  const load3=async()=>{
    const[off,ppl,lm]=await Promise.all([get(OFFICE),get(PEOPLE),new T.TextureLoader().loadAsync(base+'media/office-light.webp')]);
    lm.flipY=false;lm.colorSpace=T.NoColorSpace;lm.generateMipmaps=false;lm.minFilter=T.LinearFilter;uLM.value=lm;
    const list=[];off.scene.traverse(o=>o.isMesh&&list.push(o));const room=new T.Group();
    for(const o of list){const k=o.name.replace(/_\d+$/,''),g=o.geometry;let mt;
      if(k==='art2'){const u=g.attributes.uv,q=g.attributes.position;g.computeBoundingBox();const b=g.boundingBox,F=new Float32Array(q.count*2);for(let i=0;i<q.count;i++){F[i*2]=(q.getX(i)-b.min.x)/(b.max.x-b.min.x);F[i*2+1]=(q.getY(i)-b.min.y)/(b.max.y-b.min.y)}g.setAttribute('uv',new T.BufferAttribute(F,2));mt=new T.MeshBasicMaterial({map:load('media/macro.webp',t=>{t.colorSpace=T.SRGBColorSpace}),color:new T.Color(.8,.8,.8)})}
      else if(GLOW[k])glows.push(mt=new T.MeshBasicMaterial({color:new T.Color(...GLOW[k]),side:T.DoubleSide}));
      else if(see[k])mt=see[k];
      else{const[d,byMap]=KIND[k]||[{map:o.material.map,color:o.material.color,normalMap:o.material.normalMap,roughness:o.material.roughness,metalness:0,alphaTest:o.material.alphaTest,side:o.material.side}];mt=baked({...d},byMap);if(k==='velvet')mt.color.set('#2c5a5e');if(k==='leaf'||k==='fern'||k==='gold'||k==='tan')mt.side=T.DoubleSide;g.setAttribute('aL',byMap?g.attributes.uv1||g.attributes.uv:g.attributes.color)}
      g.deleteAttribute('color');o.material=mt;o.renderOrder=mt.transparent?2:0;o.updateWorldMatrix(true,false);o.matrixAutoUpdate=false;o.matrix.copy(o.matrixWorld);parts[k]=o}
    for(const o of list)room.add(o);R.add(room);
    people={};for(const[k,w]of Object.entries(WHERE)){const a=ppl.scene.getObjectByName(k);if(!a)continue;const g=new T.Group();g.position.set(w[0],w[3],w[1]);g.rotation.y=w[2];a.position.y=0;g.add(a);R.add(g);const mix=new T.AnimationMixer(a),act=mix.clipAction(ppl.animations.find(c=>c.name===k));act.play();mix.setTime(rnd(4));people[k]={g,mix,act};
      a.traverse(o=>{if(!o.isSkinnedMesh)return;o.frustumCulled=false;const n=o.material;n.metalness=0;n.envMapIntensity=1.3;if(/opacity/.test(n.name)){n.alphaTest=.42;n.transparent=false;n.side=T.DoubleSide;n.roughness=.7;n.depthWrite=true}else n.normalScale&&n.normalScale.set(.8,.8)})}
    blob(people.walker.g,.75,.75);
    // a look around the finished room becomes its reflections, and the light on everything that moves
    scene.updateMatrixWorld(true);const rt=new T.WebGLCubeRenderTarget(small?128:256,{type:T.HalfFloatType}),cc=new T.CubeCamera(.1,60,rt);cc.position.copy(R.localToWorld(HUB.clone()));scene.add(cc);
    const hide=[...Object.values(people).map(p=>p.g),...batches.map(b=>b[0]),panel];for(const o of R.children)o.visible=true;hide.forEach(o=>o.visible=false);const tm=gl.toneMapping,ac=gl.autoClear;gl.autoClear=true;cc.updateMatrixWorld(true);cc.update(gl,scene);gl.autoClear=ac;gl.toneMapping=tm;hide.forEach(o=>o.visible=true);uOn.value=0;scene.remove(cc);
    scene.environment=pm.fromCubemap(rt.texture).texture;scene.environmentIntensity=1.05;rt.dispose();for(const k of lit){k.envMap=scene.environment;k.envMapIntensity=1;k.needsUpdate=true}
    if(gl.compileAsync)await gl.compileAsync(scene,cam).catch(()=>{});ready=1};let coming,wasBare=null;const bare=()=>{if(wasBare===!ready)return;wasBare=!ready;for(const o of R.children)if(o!==panel)o.visible=!!ready};const arrive=()=>coming||(coming=load3().catch(()=>{}));
  scene.environment=null;const top=new T.DirectionalLight('#fff3e2',.55);R.add(top,top.target);top.position.set(3,14,4);top.target.position.set(0,0,-10);

  const way=path([[0,0,2.5,2,2.25,-90],[.2,.06,2.12,-4.5,1.9,-60],[.42,-.05,1.80,-11.5,1.75,-30],[.62,0,1.85,-16.2,1.85,SZ],[.80,0,2.0,-18.6,2.0,SZ],[1,0,2.02,-20.4,2.02,SZ]]);
  const p0=V(),lx=V();
  // there and back along the aisle, turning on the spot at each end
  // there and back along the rug: speed, stride and turn all come from the distance covered, so nothing ever snaps
  const stroll=(x,sp,off,t,len=6.8,z0=-8.1)=>{const ramp=.7,go=len/sp+ramp,turnT=1.7,leg=go+turnT,k=(time.value+off)/leg,n=Math.floor(k),u=(k-n)*leg,w=Math.min(u,go);
    const d=sp*(w<ramp?w*w/(2*ramp):w>go-ramp?len/sp-(go-w)*(go-w)/(2*ramp):w-ramp/2),v=Math.min(1,w/ramp,Math.max(0,(go-w)/ramp)),q=part(go,leg,u),spin=ease(q),b=((n%2)+2)%2;
    return{x:x*(1+.06*part(.30,.50,t)),z:b?z0-len+d:z0-d,a:(b?0:Math.PI)+spin*Math.PI,far:n*len+d,turns:n+spin,amt:Math.max(v,.38*Math.sin(q*Math.PI))}};
  let lastT=0,eyeZ=99,posed=null;
  scene.matrixWorldAutoUpdate=false; // done once per frame, in sync()
  const animate=(t,T1)=>{
    const dt=clamp(T1-lastT,0,.1);lastT=T1;if(ready&&shown<1){shown=Math.min(1,shown+Math.max(dt,.016)/.7);const v=ease(shown);uOn.value=v;scene.environmentIntensity=1.05*v}
    {const m=stroll(2.30,.95,3,t),g=H[1].g;g.position.set(m.x,0,m.z);g.rotation.y=m.a;walk(H[1],m.far*3.45+m.turns*Math.PI*2,m.amt,1)}
    if(people){for(const p of Object.values(people)){p.g.visible=p.g.position.z<eyeZ+.6;if(p!==people.walker&&p.g.visible)p.mix.update(dt)}
      // her recorded stride covers 1.4565 metres, so her feet stay where they land
      const p=people.walker,m=stroll(1.45,.95,3,t),c=p.act.getClip().duration,k=m.far/1.4565+m.turns;p.g.position.set(m.x,0,m.z);p.g.rotation.y=m.a;p.mix.setTime((k-Math.floor(k))*c)}
    work(H[0],T1,1,.5);work(H[2],T1,4,.9);sit(H[3],T1,0);H[3].hd.rotation.y=-.55+Math.sin(T1*.4)*.2;point(H[4],T1);sit(H[5],T1,4.1);sit(H[6],T1,1);chat(H[7],T1,5);
    // the big arm sets a part down between the engineer and the robot; the small one stacks a model
    {const u=(T1/7)%1,q=ease(part(.10,.40,u))-ease(part(.62,.92,u));hand.set(lerp(-3.75,-2.75,q),lerp(1.02,1.34,q)+Math.sin(q*Math.PI)*.42,lerp(-17.5,-17.35,q));maker.reach(hand.x,hand.y+.10,hand.z,DOWN);carry.position.copy(hand)}
    {const u=(T1/5+.3)%1,q=ease(part(.12,.42,u))-ease(part(.60,.90,u));hand.set(lerp(1.02,1.705,q),lerp(.825,.885,q)+Math.sin(q*Math.PI)*.22,lerp(-5.0,-4.90,q));helper.reach(hand.x,hand.y+.03,hand.z,DOWN);bit.position.copy(hand)}
    {const w=stroll(3.42,.7,3,0,11,-7.8),ph=w.far*10+w.turns*Math.PI*4,k=w.amt;dog.g.position.set(w.x+Math.sin(T1*.3)*.15,0,w.z);dog.g.rotation.y=w.a;dog.b.position.y=.55+Math.sin(ph*2)*.012*k;dog.L.forEach(([j,l],i)=>{const p=ph+(i===0||i===3?0:Math.PI);j.rotation.x=.55+Math.sin(p)*.34*k;l.rotation.x=-1.05-Math.max(0,Math.cos(p))*.42*k})}
    // the arm brings cups from the machine to the counter
    {const u=(T1/6)%1,q=ease(part(.08,.42,u))-ease(part(.58,.92,u));const a=-2.723+q*Math.PI;hand.set(12.3+Math.sin(a)*.985,1.30+Math.sin(q*Math.PI)*.35,-21.6+Math.cos(a)*.985);barista.reach(hand.x,hand.y+.10,hand.z,DOWN);if(u<.5)cup.position.copy(hand).y-=.03;else cup.position.set(12.7,1.13,-20.7);cup.scale.setScalar(Math.max(.001,ease(part(0,.06,u))*(1-ease(part(.93,.99,u)))))}
    ui.color.setScalar(lerp(.05,1.03,ease(part(.30,.52,t))));
  };
  const shape=tall=>{const as=tall?1.42:AS;W=tall?3.6:SW;HH=W/as;face.scale.set(W,HH,1);frame.scale.set(W+.09,HH+.09,.07);edge.scale.set(W+.03,HH+.03,.02);const k=as/AS;tx.repeat.set(k,1);tx.offset.set(1-k,0)};
  // Everything that repeats (arm parts, robot limbs, crates) is drawn in one go per shape instead of one by one.
  const packs=new Map(),same=g=>/^(Box|Cylinder|Sphere)Geometry$/.test(g.type)&&!g.userData.moved?g.type+JSON.stringify(g.parameters):g.uuid;
  R.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o===bay||[face,frame,edge].includes(o))return;const k=[same(o.geometry),o.material.uuid,o.castShadow].join();packs.has(k)||packs.set(k,[]);packs.get(k).push(o)});
  const batches=[];
  let was=null;
  const flip=new T.Group();scene.add(flip);flip.matrixAutoUpdate=false;flip.add(R);
  for(const l of packs.values()){const tint=l[0].userData.tint;if(l.length<2&&!tint)continue;const o=new T.InstancedMesh(l[0].geometry,l[0].material,l.length);o.renderOrder=l[0].renderOrder;o.frustumCulled=false;flip.add(o);l.forEach(c=>c.layers.set(31));batches.push([o,l]);if(tint)l.forEach((c,i)=>o.setColorAt(i,new T.Color(c.userData.tint)))}
  const none=new T.Matrix4().makeScale(0,0,0),sync=()=>{scene.updateMatrixWorld(true);for(const[o,l]of batches){for(let i=0;i<l.length;i++)o.setMatrixAt(i,l[i].visible?l[i].matrixWorld:none);o.instanceMatrix.needsUpdate=true}};
  return {scene,cam,arrive,ahead(){fetched(OFFICE).catch(()=>{});fetched(PEOPLE).catch(()=>{})},get ready(){return ready},look(c,t,close=true){if(was===null)shape(was=c.aspect<1);for(const[o]of batches)o.visible=close&&ready>0;bare();bay.visible=false;eyeZ=99;if(close){animate(t,time.value);sync()}else if(posed!==ready){posed=ready;scene.updateMatrixWorld(true)}},
    frame(t,asp,fov,tall){if(was!==tall)shape(was=tall);const k=way(t);for(const[o]of batches)o.visible=ready>0;bare();bay.visible=ready>0;animate(t,time.value);sync();
      // stop where the screen exactly fills the width
      const end=SZ+W/(2*Math.tan(fov*Math.PI/360)*asp)*(tall?1.12:1.0)+.041,q=ease(part(.58,.97,t)),z=lerp(k[3],end,q);eyeZ=z;
      p0.set(k[1],lerp(k[2],2.02,q),z);cam.position.copy(R.localToWorld(p0));p0.set(0,lerp(k[4],2.02,q),Math.min(k[5],z-1));cam.up.set(0,1,0);cam.lookAt(R.localToWorld(p0));cam.fov=fov;cam.aspect=asp;cam.updateProjectionMatrix();cam.updateMatrixWorld();return z-SZ},
    rect(w,h){const f=s=>{const v=V(s*W/2,s*HH/2,.041).applyMatrix4(panel.matrixWorld).project(cam);return[(v.x*.5+.5)*w,(-v.y*.5+.5)*h]},a=f(-1),b=f(1);return{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,w:b[0]-a[0],h:a[1]-b[1]}}};
}

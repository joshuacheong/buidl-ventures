import {T,V,lerp,clamp,part,ease,rnd,time,std,mesh,box,cyl,turn,inst,merge,lights,path} from './common.js';
import {HERO} from './city.js';
// A coworking floor inside the tower: a long oak table, lounge, booths, a reception desk and a coffee bar.
// Robots work here too. At the far end hangs the screen the flight ends on.
// Local axes: x is right, y is up, -z is the way we fly. One unit is one metre.
const UP=V(0,1,0),SZ=-24.6,TOP=3.9,SW=5.2;
const G={};const geo=(k,f)=>G[k]||(G[k]=f());
const soft=(w,h,d,r=.03)=>{const s=new T.Shape(),a=w/2-r,b=h/2-r;s.moveTo(-a,-b);s.lineTo(a,-b);s.lineTo(a,b);s.lineTo(-a,b);const g=new T.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*r),bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3});g.translate(0,0,-(d-2*r)/2);return g};
const cap=(r,l)=>new T.CapsuleGeometry(r,l,8,20);

export function makeRoom(load,pm,shot,small){
  const scene=new T.Scene(),R=new T.Group(),cam=new T.PerspectiveCamera(40,1,.05,300);scene.add(R);R.position.set(HERO.face[0],HERO.floor,HERO.face[1]);R.rotation.y=HERO.rot;scene.environmentRotation.y=HERO.rot;
  const shell=std('#e9ebee',{roughness:.30,metalness:.05}),joint=std('#23272d',{roughness:.42,metalness:.6}),visor=std('#050608',{roughness:.08,metalness:.4}),accent=std('#e8762c',{roughness:.45}),alu=std('#aab2bc',{metalness:.9,roughness:.32}),lampB=new T.MeshBasicMaterial({color:new T.Color(1.6,3.2,4.6)});
  const m=(g,mt,p,par,r)=>mesh(g,mt,p,par,r);

  // ---- surfaces, painted once
  const paint=(w,h,f,rep,srgb=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...rep)}if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
  const grain=(x,X,Y,w,h,n,c)=>{for(let i=0;i<n;i++){const y=Y+rnd(h);x.strokeStyle=c;x.globalAlpha=rnd(.03,.16);x.lineWidth=rnd(.6,2);x.beginPath();x.moveTo(X,y);x.bezierCurveTo(X+w*.3,y+rnd(-5,5),X+w*.7,y+rnd(-5,5),X+w,y+rnd(-3,3));x.stroke()}x.globalAlpha=1};
  const planks=paint(1024,1024,(x,w,h)=>{const rows=10,H=h/rows;for(let j=0;j<rows;j++){let X=-rnd(500);while(X<w){const L=rnd(420,720),v=rnd(-9,9);x.fillStyle=`rgb(${213+v},${181+v},${140+v*1.1})`;x.fillRect(X,j*H,L,H);x.save();x.beginPath();x.rect(X,j*H,L,H);x.clip();grain(x,X,j*H,L,H,22,'#8a6238');x.restore();x.fillStyle='rgba(84,58,34,.55)';x.fillRect(X,j*H,1.5,H);X+=L}x.fillStyle='rgba(84,58,34,.55)';x.fillRect(0,j*H,w,1.5)}});
  const oakT=paint(512,512,(x,w,h)=>{x.fillStyle='#c99b62';x.fillRect(0,0,w,h);grain(x,0,0,w,h,150,'#7a4f26')},[1,1]);
  const rugT=paint(512,512,(x,w,h)=>{x.fillStyle='#3a3b40';x.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const v=rnd(40,96)|0;x.fillStyle=`rgba(${v},${v},${v+5},.6)`;x.fillRect(rnd(w),rnd(h),rnd(2,9),rnd(2,5))}},[1,1]);
  // light that the ceiling spots leave on the white walls
  const wallT=paint(1024,256,(x,w,h)=>{x.fillStyle='#c9c4bb';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){const X=(i+.5)*w/8,g=x.createRadialGradient(X,10,4,X,70,150);g.addColorStop(0,'rgba(255,250,238,.95)');g.addColorStop(.4,'rgba(255,248,234,.45)');g.addColorStop(1,'rgba(255,248,234,0)');x.fillStyle=g;x.fillRect(X-150,0,300,h)}const g=x.createLinearGradient(0,h*.8,0,h);g.addColorStop(0,'rgba(90,70,50,0)');g.addColorStop(1,'rgba(90,70,50,.35)');x.fillStyle=g;x.fillRect(0,0,w,h)});

  // ---- materials
  const M={wall:std('#ffffff',{map:wallT,roughness:.9}),ceil:std('#f4f1ea',{roughness:.95,emissive:'#f1f3ff',emissiveIntensity:.42}),oak:std('#ffffff',{map:oakT,roughness:.5}),white:std('#f3f2ef',{roughness:.45}),black:std('#1b1c1f',{roughness:.5,metalness:.3}),orange:std('#e2702a',{roughness:.75}),tan:std('#e08a45',{roughness:.6,side:T.DoubleSide}),grey:std('#74777d',{roughness:.95}),shellG:std('#8b8d92',{roughness:.8,side:T.DoubleSide}),plum:std('#583a52',{roughness:.9}),wine:std('#6d3140',{roughness:.9}),rug:std('#ffffff',{map:rugT,roughness:1}),steel:std('#b9bdc3',{metalness:.9,roughness:.3}),mesh:std('#3a3d43',{roughness:.8}),part:std('#aab4c0',{roughness:.9}),leaf:std('#4d7a3c',{roughness:.7,side:T.DoubleSide}),pot:std('#3c4047',{roughness:.8}),
    gold:new T.MeshBasicMaterial({color:new T.Color(1.9,1.25,.42),side:T.BackSide}),glow:new T.MeshBasicMaterial({color:new T.Color(4.6,4.0,3.1)}),warm:new T.MeshBasicMaterial({color:new T.Color(3.2,2.3,1.25)}),frost:std('#cfe0da',{roughness:.25,transparent:true,opacity:.42,depthWrite:false}),glass:std('#a9c4c2',{roughness:.06,metalness:.2,transparent:true,opacity:.16,depthWrite:false}),scr:new T.MeshBasicMaterial({color:new T.Color(.55,.72,.95)})};
  // everything that stands still goes into one piece per material
  const still=new Map(),put=(k,g,p=[0,0,0],r=[0,0,0],s=[1,1,1])=>{still.has(k)||still.set(k,[]);still.get(k).push([g,p,r,s])};
  // furniture made of several pieces, placed and turned as a whole
  const set=(parts,x,z,a=0,y=0)=>{const q=new T.Matrix4().makeRotationY(a).setPosition(x,y,z);for(const[k,g,p,r,s]of parts){const h=g.clone().applyMatrix4(new T.Matrix4().compose(V(...(p||[0,0,0])),new T.Quaternion().setFromEuler(new T.Euler(...(r||[0,0,0]))),V(...(s||[1,1,1]))));h.applyMatrix4(q);put(k,h)}};
  const shade=[],foot=(x,z,w,d,a=0,k=.5)=>shade.push([x,z,w,d,a,Math.min(1,k*1.5)]);

  // ---- the shell of the floor
  const D=25.4;planks.repeat.set(34/3.2,D/3.2);planks.wrapS=planks.wrapT=T.RepeatWrapping;planks.rotation=Math.PI/2;
  mesh(new T.PlaneGeometry(34,D).rotateX(-Math.PI/2),std('#ffffff',{map:planks,roughness:.36}),[0,0,-D/2],R);
  put('ceil',box(34,.2,D),[0,TOP+.1,-D/2]);for(const s of[-1,1])put('wall',new T.PlaneGeometry(D,TOP),[s*17,TOP/2,-D/2],[0,-s*Math.PI/2,0]);put('wall',new T.PlaneGeometry(34,TOP),[0,TOP/2,-D+.02]);put('white',box(34,.12,.05),[0,.06,-D+.06]);
  // glass front, open where we enter
  for(const x of[-16.9,-13.6,-10.3,-7,-3.6,3.6,7,10.3,13.6,16.9])put('steel',box(.08,TOP,.16),[x,TOP/2,0]);put('steel',box(34,.10,.18),[0,.05,0]);put('steel',box(34,.12,.18),[0,TOP-.05,0]);
  // ceiling: round spots, black air slots, one hanging line of light
  for(let i=0;i<9;i++)for(let j=0;j<7;j++){if((i+j)%2&&i%3===1)continue;const x=-15.2+i*3.8+(j%2?.9:0),z=-1.8-j*3.5;put('glow',new T.CircleGeometry(.10,20),[x,TOP-.012,z],[Math.PI/2,0,0]);put('white',new T.RingGeometry(.10,.135,20),[x,TOP-.010,z],[Math.PI/2,0,0])}
  for(const[x,z,l,a]of[[-3.4,-3,2.4,0],[3.6,-3,2.4,0],[-6.8,-9,3,0],[6.4,-9.6,3,0],[-1.6,-13,2.6,0],[2.4,-17,2.6,0],[-9,-17,3,0],[10,-15,3,0]])for(const e of[-.045,.045])put('black',box(.045,.012,l),[x+e,TOP-.008,z],[0,a,0]);
  put('black',box(5.4,.07,.07),[5.6,2.95,-13.4]);put('glow',box(5.2,.012,.045),[5.6,2.91,-13.4]);for(const x of[3.4,7.8])put('black',cyl(.006,.006,.92,5),[x,3.44,-13.4]);
  for(const[x,z]of[[-5.4,-15.6],[10.4,-11.6]]){put('white',box(.75,TOP,.75),[x,TOP/2,z]);foot(x,z,.8,.8)}

  // ---- furniture
  // moulded tub chair on four legs with castors
  const tub=(()=>{const N=30,K=9,P=[],I=[];for(let k=0;k<=K;k++)for(let i=0;i<=N;i++){const a=i/N*6.2832,b=.5-.5*Math.cos(a),top=.10+.30*Math.pow(b,.8),u=k/K,r=u<.55?.285*Math.sin(u/.55*1.571):.285+.045*(u-.55)/.45,y=u<.55?.08*(1-Math.cos(u/.55*1.571)):lerp(.08,.08+top,(u-.55)/.45);P.push(Math.sin(a)*r*1.04,y,Math.cos(a)*r)}for(let k=0;k<K;k++)for(let i=0;i<N;i++){const a=k*(N+1)+i;I.push(a,a+1,a+N+1,a+1,a+N+2,a+N+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g})();
  const star=(n,r)=>{const l=[['black',cyl(.025,.03,.30,10),[0,.27,0]]];for(let i=0;i<n;i++){const a=i/n*6.283+.6,c=Math.cos(a),s=Math.sin(a);l.push(['black',cyl(.013,.018,r*1.08,8),[c*r*.5,.155,s*r*.5],[0,-a,1.571+.24]],['black',new T.SphereGeometry(.032,10,8),[c*r,.034,s*r]])}return l};
  const chair=[['tan',tub,[0,.40,0]],...star(4,.30)],task=[['mesh',soft(.48,.07,.46,.03),[0,.47,0]],['mesh',soft(.46,.56,.035,.015),[0,.84,-.25],[-.12,0,0]],['black',box(.05,.35,.05),[0,.60,-.25],[-.15,0,0]],...[-1,1].map(s=>['black',box(.05,.03,.26),[s*.27,.68,0]]),...[-1,1].map(s=>['black',box(.03,.2,.04),[s*.27,.58,-.05]]),...star(5,.30)];
  const seat=(x,z,a,k=chair)=>{set(k,x,z,a);foot(x,z,.62,.62,0,.42)};
  // the long oak table, with cut corners
  {const s=new T.Shape([[-2.9,-.45],[-1.5,-.86],[1.5,-.86],[2.9,-.45],[2.9,.45],[1.5,.86],[-1.5,.86],[-2.9,.45]].map(p=>new T.Vector2(...p))),g=new T.ExtrudeGeometry(s,{depth:.045,bevelEnabled:true,bevelSize:.02,bevelThickness:.012,bevelSegments:2});g.rotateX(-Math.PI/2);{const u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)*.35,p.getZ(i)*.6)}
   put('oak',g,[0,.70,-5]);for(const x of[-1.45,1.45])put('oak',box(.7,.70,.9),[x,.35,-5]);foot(0,-5,5.6,1.7,0,.62);for(const x of[-1.95,-.65,.65,1.95]){seat(x,-3.75,Math.PI+rnd(-.25,.25));seat(x,-6.25,rnd(-.25,.25))}seat(-3.45,-5,Math.PI/2+.1);seat(3.45,-5,-Math.PI/2-.1);
   for(const[x,z,a]of[[-1.95,-5.45,0],[.66,-4.50,Math.PI]]){put('steel',box(.32,.012,.22),[x,.77,z],[0,a,0]);const f=a?1:-1;put('steel',box(.32,.21,.010),[x,.875,z-f*.13],[f*.22,0,0]);put('scr',new T.PlaneGeometry(.30,.19),[x,.875,z-f*.13+f*.007],[f*.22,f>0?0:Math.PI,0])}
   for(const x of[-.2,2.3])put('white',cyl(.038,.03,.085,16),[x,.80,-5.1])}
  // faceted pendants, gold inside
  for(const x of[-1.55,1.55]){put('black',new T.CylinderGeometry(.15,.36,.26,7,1,true),[x,2.52,-5]);put('black',new T.CylinderGeometry(.09,.15,.10,7),[x,2.70,-5]);put('gold',new T.CylinderGeometry(.14,.345,.25,7,1,true),[x,2.515,-5]);put('glow',new T.SphereGeometry(.05,12,8),[x,2.50,-5]);put('black',cyl(.007,.007,1.2,6),[x,3.32,-5]);put('black',cyl(.06,.06,.02,16),[x,TOP-.02,-5])}
  const cone=(x,z,y=2.35)=>{put('black',new T.CylinderGeometry(.03,.125,.17,20,1,true),[x,y,z]);put('gold',new T.CylinderGeometry(.025,.118,.165,20,1,true),[x,y-.003,z]);put('glow',new T.CircleGeometry(.05,14),[x,y-.06,z],[Math.PI/2,0,0]);put('black',cyl(.005,.005,TOP-y-.08,5),[x,(TOP+y+.08)/2,z])};
  const dome=(x,z,y=2.3)=>{put('black',new T.SphereGeometry(.33,28,12,0,6.283,0,1.571),[x,y,z]);put('gold',new T.SphereGeometry(.32,28,12,0,6.283,0,1.571),[x,y,z]);put('glow',new T.SphereGeometry(.05,12,8),[x,y+.06,z]);put('black',cyl(.006,.006,TOP-y-.32,5),[x,(TOP+y+.32)/2,z])};
  // reception: white counter with light under it, slatted oak and frosted glass behind
  {const X=-9.2,Z=-10.2;put('white',box(.75,1.06,6.2),[X,.60,Z]);put('white',box(2.6,1.06,.75),[X-1.6,.60,Z+2.72]);put('warm',box(.62,.03,6.0),[X+.02,.055,Z]);put('warm',box(2.5,.03,.62),[X-1.6,.055,Z+2.74]);foot(X,Z,1.1,6.6,0,.35);
   for(let i=0;i<64;i++)put('oak',box(.05,1.30,.07),[X-4.05,.65,Z-4.1+i*.13]);put('oak',box(.04,1.30,8.3),[X-4.10,.65,Z]);put('frost',box(.03,2.5,8.3),[X-4.08,2.58,Z]);for(let i=0;i<=4;i++)put('black',box(.05,2.6,.05),[X-4.08,2.58,Z-4.15+i*2.07]);put('warm',box(.05,.03,8.2),[X-4.0,1.325,Z]);
   for(const z of[-1.9,-.5,.9])cone(X,Z+z);for(const z of[-1.4,.4]){put('black',soft(.035,.36,.60,.012),[X-.18,1.36,Z+z]);put('scr',new T.PlaneGeometry(.55,.31),[X-.205,1.36,Z+z],[0,-Math.PI/2,0]);seat(X-1.05,Z+z,Math.PI/2,task)}
   put('pot',cyl(.10,.08,.16,18),[X+.1,1.21,Z+2.4]);for(let i=0;i<26;i++){const a=rnd(6.28),r=rnd(.13);put('white',new T.SphereGeometry(.032,8,6),[X+.1+Math.cos(a)*r,1.36+rnd(.10),Z+2.4+Math.sin(a)*r]);}for(let i=0;i<8;i++)put('leaf',new T.SphereGeometry(.05,8,6),[X+.1+rnd(-.12,.12),1.31,Z+2.4+rnd(-.12,.12)],[0,0,0],[1,.5,1])}
  // lounge
  {const sofa=(k,l)=>[[k,soft(l,.26,.86,.06),[0,.30,0]],[k,soft(l,.46,.22,.08),[0,.60,-.36],[-.12,0,0]],...[-1,1].map(s=>[k,soft(.18,.42,.86,.06),[s*(l/2-.05),.42,0]]),...Array.from({length:Math.round(l/.8)},(_,i,n=Math.round(l/.8))=>[k,soft(l/n-.12,.13,.62,.05),[(i+.5)*l/n-l/2,.47,.06]]),...[-1,1].flatMap(s=>[-1,1].map(e=>['black',cyl(.018,.014,.17,8),[s*(l/2-.12),.085,e*.34]]))];
   put('rug',new T.PlaneGeometry(6.2,4.6).rotateX(-Math.PI/2),[-3.4,.006,-11.4]);put('rug',new T.PlaneGeometry(1.5,11.6).rotateX(-Math.PI/2),[2.55,.007,-14.2]);
   set(sofa('grey',2.3),-3.4,-9.7,Math.PI);foot(-3.4,-9.7,2.5,1,0,.6);set(sofa('orange',2.1),-5.4,-11.7,Math.PI/2);foot(-5.4,-11.7,1,2.3,0,.6);
   const arm2=[['shellG',tub,[0,.36,0],[0,0,0],[1.5,1.45,1.45]],...[0,1,2,3].map(i=>['oak',cyl(.018,.026,.52,8),[Math.cos(i*1.571+.78)*.17,.19,Math.sin(i*1.571+.78)*.17],[Math.sin(i*1.571+.78)*.75,0,-Math.cos(i*1.571+.78)*-.75]])];set(arm2,-1.7,-12.4,-1.15);foot(-1.7,-12.4,.9,.9);set(arm2,-3.4,-13.4,0);foot(-3.4,-13.4,.9,.9);
   for(const[x,z,r,h]of[[-3.7,-11.6,.42,.40],[-3.0,-11.9,.32,.48]]){put('black',cyl(r,r,.022,36),[x,h,z]);for(let i=0;i<3;i++){const a=i*2.094;put('black',cyl(.009,.009,h,6),[x+Math.cos(a)*r*.7,h/2,z+Math.sin(a)*r*.7])}foot(x,z,r*2,r*2,0,.35)}
   put('white',cyl(.05,.04,.10,14),[-3.75,.46,-11.6]);for(let i=0;i<6;i++)put('leaf',new T.SphereGeometry(.045,8,6),[-3.75+rnd(-.05,.05),.56+rnd(.07),-11.6+rnd(-.05,.05)]);dome(-3.6,-11.7,2.35);
   set([['orange',soft(2.2,.13,.55,.04),[0,.45,0]],['oak',box(2.2,.06,.55),[0,.36,0]],...[-1,1].flatMap(s=>[-1,1].map(e=>['oak',box(.055,.34,.055),[s*1.02,.17,e*.22]]))],4.8,-9.1,.02);foot(4.8,-9.1,2.3,.6,0,.45)}
  // booths: oak frame, upholstery in bands
  for(const z of[-3.1,-6.5]){const X=11.2,parts=[];put('oak',box(3.4,.16,.14),[X,2.75,z+1.6]);for(const e of[-1.6,1.6])put('oak',box(3.4,2.75,.10),[X,1.375,z+e]);put('oak',box(.16,.16,3.3),[X-1.62,2.75,z]);put('oak',box(3.4,.08,3.3),[X,2.80,z]);
    const bands=['plum','orange','wine','plum'];bands.forEach((k,i)=>{const y=[2.35,1.80,1.30,.86][i],h=[.62,.50,.44,.36][i];put(k,soft(.10,h-.02,3.06,.03),[X+1.62,y,z]);for(const e of[-1.5,1.5])put(k,soft(2.9,h-.02,.09,.03),[X+.05,y,z+e])});for(const e of[-1.15,1.15]){put('wine',soft(2.7,.18,.62,.05),[X+.1,.50,z+e]);put('plum',box(2.7,.40,.56),[X+.1,.20,z+e])}
    put('white',soft(1.9,.045,.80,.02),[X+.1,.76,z]);put('black',cyl(.035,.035,.74,10),[X+.1,.37,z]);cone(X+.1,z,2.05);foot(X,z,3.4,3.3,0,.4)}
  // shared desks with screens
  for(const z of[-12.4,-16.6]){const X=6.6;put('white',box(4.4,.035,1.5),[X,.735,z]);for(const s of[-1,1])put('white',box(.05,.72,1.4),[X+s*2.1,.36,z]);put('part',box(4.3,.42,.045),[X,.96,z]);foot(X,z,4.4,1.5,0,.45);for(const s of[-1,1])for(const x of[-1.4,0,1.4]){const f=s;put('black',soft(.56,.34,.03,.01),[X+x,1.12,z+f*.22]);put('black',cyl(.02,.02,.2,8),[X+x,.86,z+f*.20]);put('scr',new T.PlaneGeometry(.52,.30),[X+x,1.12,z+f*.237],[0,f>0?0:Math.PI,0]);put('steel',box(.42,.012,.13),[X+x,.76,z+f*.45]);seat(X+x,z+f*1.02,f>0?Math.PI:0,task)}}
  // coffee bar with wood shelving
  {const X=13.6,Z=-20.6;put('wine',box(6.4,TOP,.08),[X,TOP/2,Z-2.6]);put('oak',box(6.2,.06,.42),[X,1.72,Z-2.35]);put('oak',box(6.2,.06,.42),[X,2.22,Z-2.35]);put('warm',box(6.0,.02,.05),[X,1.68,Z-2.16]);put('black',box(6.2,.92,.65),[X,.46,Z-2.2]);put('white',box(6.3,.05,.72),[X,.94,Z-2.2]);for(let i=0;i<34;i++){const y=rnd()<.5?1.75:2.25;put(['white','black','tan'][rnd(3)|0],cyl(.04,.032,rnd(.09,.2),12),[X-2.9+rnd(5.8),y+.07,Z-2.35])}
   put('steel',soft(.72,.44,.46,.04),[X-1.6,1.19,Z-2.2]);put('oak',box(4.6,1.02,.7),[X-.4,.51,Z+.2]);put('white',box(4.8,.05,.8),[X-.4,1.05,Z+.2]);foot(X-.4,Z+.2,4.8,1,0,.5);for(const x of[-1.6,-.2,1.2])cone(X+x-.2,Z+.2,2.2)}
  // glazed meeting rooms at the back left
  {const X=-9.4,Z=-21.2;for(let i=0;i<=5;i++)put('black',box(.05,TOP,.05),[X-4.4+i*2.2,TOP/2,Z+2.2]);put('black',box(11,.06,.06),[X+1.1,2.6,Z+2.2]);put('glass',box(11,TOP,.02),[X+1.1,TOP/2,Z+2.2]);put('frost',box(11,.9,.022),[X+1.1,1.25,Z+2.21]);put('oak',box(.12,TOP,4.0),[X+6.6,TOP/2,Z+.2]);put('white',box(3.6,.04,1.3),[X,.74,Z]);put('black',box(1.8,.70,.12),[X,.36,Z]);foot(X,Z,3.6,1.3);for(const x of[-1.2,0,1.2])for(const e of[-1,1])seat(X+x,Z+e*1.0,e>0?Math.PI:0,task);dome(X,Z,2.4)}
  // plants
  const blade=(()=>{const P=[],I=[];for(let i=0;i<=7;i++){const u=i/7,w=.045*Math.sin(Math.PI*(.16+.84*(1-u))),z=.10*u*u;P.push(-w,u,z,w,u,z);if(i){const a=2*i-2;I.push(a,a+1,a+2,a+1,a+3,a+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g})();
  const plant=(x,z,h=1)=>{put('pot',cyl(.24,.17,.62,4),[x,.31,z],[0,.785,0]);for(let i=0;i<20;i++){const a=rnd(6.28),r=rnd(.12),t=rnd(.05,.30);put('leaf',blade,[x+Math.cos(a)*r,.58,z+Math.sin(a)*r],[t*Math.cos(a),-a+1.57,0],[1.1,h*rnd(.55,1),1.6])}foot(x,z,.6,.6)};
  for(const p of[[-4.9,-1.6,1.1],[4.9,-1.8,1],[-6.6,-7.1],[8.9,-9.3,1.1],[-4.2,-23.9,1.2],[4.2,-23.9,1.2],[9.6,-23.6]])plant(...p);
  // the wall that carries the screen: oak panel, two pictures
  put('oak',box(7.4,TOP,.10),[0,TOP/2,-D+.12]);for(let i=0;i<38;i++)for(const s of[-1,1])put('oak',box(.045,TOP,.06),[s*(3.78+i*.09>7.2?9e3:3.78+i*.09),TOP/2,-D+.10]);
  for(const[x,c]of[[-8.2,'#2f5f9c'],[8.4,'#26292f']])mesh(box(1.5,1.0,.04),std(c,{roughness:.6}),[x,1.75,-D+.08],R);

  for(const[k,l]of still)mesh(merge(l),M[k],null,R).renderOrder=M[k].transparent?2:0;
  // soft shadows on the floor, painted from the footprints of the furniture
  {const w=small?512:1024,h=Math.round(w*D/34),k=w/34,t=paint(w,h,x=>{x.translate(w/2,h);for(const[X,Z,a,b,r,o]of shade)for(const[g,e]of[[.35,.5],[.12,.55]]){x.save();x.translate(X*k,Z*k);x.rotate(-r);x.shadowColor=`rgba(38,22,10,${o*e})`;x.shadowBlur=g*k*2.2;x.shadowOffsetX=5000;x.fillStyle='#000';x.fillRect(-a*k/2-5000,-b*k/2,a*k,b*k);x.restore()}});
   const o=mesh(new T.PlaneGeometry(34,D).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),[0,.012,-D/2],R);o.renderOrder=1}
  const blobT=paint(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(38,22,10,.62)');g.addColorStop(.5,'rgba(38,22,10,.26)');g.addColorStop(1,'rgba(38,22,10,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}),blobM=new T.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false}),blobG=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const blob=(g,w,d)=>{const o=mesh(blobG,blobM,[0,.018,0],g);o.scale.set(w,1,d);o.renderOrder=1};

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
  const barista=makeArm(12.3,-21.6),cup=m(cyl(.04,.032,.10,16),M.white,null,R),hand=V(),helper=makeArm(1.25,-5.62,shell,.745,.40),maker=makeArm(-3.35,-18.45);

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
  m(cyl(.21,.20,.018,28),M.oak,[0,.30,.42],H[1].sp);for(const s of[-.08,.08])m(cyl(.038,.03,.085,14),M.white,[s,.352,.42],H[1].sp);
  const put2=(r,x,z,a)=>{r.g.position.set(x,0,z);r.g.rotation.y=a};put2(H[0],-10.35,-9.3,Math.PI/2);put2(H[2],-1.80,-17.35,-Math.PI/2);put2(H[3],-.65,-6.25,0);put2(H[4],8.72,-13.62,-.35);put2(H[5],6.6,-11.38,Math.PI);put2(H[6],-5.3,-11.5,Math.PI/2);put2(H[7],-9.4,-22.2,0);

  // ---- people. Bodies are lofted from cross-sections; they share the robots' joints, so both can use the same movements
  const loft=(rows,o={})=>{const c=new T.CatmullRomCurve3(rows.map((_,i)=>V(i,0,0))),n=o.n||22,K=(rows.length-1)*(o.k||4),P=[],I=[],cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
    for(let k=0;k<=K;k++){const f=k/K*(rows.length-1),i=Math.min(rows.length-2,Math.floor(f)),t=f-i,g=j=>rows[clamp(j,0,rows.length-1)],q=[0,1,2,3,4].map(e=>cr(g(i-1)[e]||0,g(i)[e]||0,g(i+1)[e]||0,g(i+2)[e]||0,t));
      for(let a=0;a<=n;a++){const A=a/n*6.2832,s=Math.sin(A),d=Math.cos(A);let v=[s*Math.max(q[1],.001)+q[3],q[0],d*Math.max(q[2],.001)+q[4]];if(o.w){const y=q[0],e=1+o.w*(Math.sin(y*74+2.2*Math.sin(A*2+1)+y*y*90)*.6+Math.sin(y*131-3*Math.cos(A+y*9))*.4);v[0]*=e;v[2]*=e}if(o.f)v=o.f(v,A);P.push(...v);if(k<K&&a<n){const u=k*(n+1)+a;I.push(u,u+1,u+n+1,u+1,u+n+2,u+n+1)}}}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setIndex(I);G.computeVertexNormals();
    // close the seam at the back of the loop
    const N=G.attributes.normal;for(let k=0;k<=K;k++){const a=k*(n+1),b=a+n,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}return G};
  const cloth=std('#ffffff',{roughness:.92}),skinM=std('#ffffff',{roughness:.58}),hairM=std('#ffffff',{roughness:.62});
  const headRows=[[-.120,.010,.012,0,.050],[-.110,.032,.032,0,.044],[-.086,.047,.056,0,.026],[-.050,.060,.079,0,.011],[-.005,.069,.091,0,.003],[.040,.074,.097,0,-.003],[.080,.067,.088,0,-.006],[.106,.045,.060,0,-.006],[.120,.004,.004,0,-.006]];
  const sm=(a,b,x)=>ease(part(a,b,x)),hairOf=long=>loft(headRows.map(r=>[r[0],r[1],r[2],0,r[4]]),{n:36,k:6,f:([x,y,z])=>{const front=sm(-.015,.045,z),line=lerp(long?-.10:-.075,.060+.012*Math.sin(x*60),front),w=sm(line-.007,line+.007,y),k=lerp(.93,long?1.115:1.085,w);return[x*k,y*lerp(.97,1.085,w)+.002*w,(z+.004)*k-.004]}});
  const person=(o={})=>{const h=new T.Group();R.add(h);const J=(p,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g},t=(g,mt,c,p,par,r)=>{const e=m(g,mt,p,par,r);e.userData.tint=c;return e};
    const S=o.skin||'#c98f68',C=o.top||'#e9ecef',L=o.legs||'#23262e',HR=o.hair||'#16110f',f=o.f?1:0;
    const hip=J(h,0,.94,0);t(geo('ppe'+f,()=>loft([[.10,.02,.02],[.095,f?.128:.142,.102],[.0,f?.158:.156,.116],[-.08,f?.160:.152,.116],[-.13,.10,.08],[-.14,.01,.01]])),cloth,L,null,hip);
    const sp=J(hip,0,.08,0),wide=f?.90:1;t(geo('pto'+f,()=>loft([[-.10,.152,.112],[-.02,f?.136:.148,.105],[.10,f?.126:.148,.100],[.22,f?.146:.166,f?.120:.114,0,f?.008:0],[.33,f?.166:.194,f?.124:.118,0,f?.006:0],[.42,f?.178:.212,.100],[.468,f?.166:.198,.080],[.505,f?.112:.128,.068],[.540,.060,.060]],{n:30,k:7,w:.006})),cloth,C,null,sp);
    if(o.jacket)t(geo('pja'+f,()=>loft([[-.17,f?.172:.176,.132],[-.05,f?.154:.166,.120],[.10,f?.142:.162,.112],[.22,f?.160:.180,.127],[.33,f?.180:.208,.131],[.42,f?.191:.226,.113],[.472,f?.178:.210,.092],[.512,f?.120:.138,.080],[.548,.069,.069]],{n:44,k:7,w:.005,f:([x,y,z],A)=>{const a=Math.min(A,6.2832-A),open=.05+.62*Math.pow(part(.05,.55,y),1.3)+.20*part(.0,-.17,y),k=lerp(.72,1,sm(open-.10,open+.06,a));return[x*k,y,z*k]}})),cloth,o.jacket,null,sp);
    const sleeve=o.jacket||C;
    t(geo('pco',()=>merge([[new T.TorusGeometry(.056,.0105,8,24,4.5).rotateZ(-2.25+1.571).rotateX(-1.40),[0,.548,.002]],...[-1,1].map(s=>[soft(.052,.034,.009,.004),[s*.030,.522,.066],[-.75,s*.30,s*-.62]])])),cloth,C,null,sp);t(geo('pvn',()=>new T.SphereGeometry(.036,16,12).scale(.80,1.15,.45)),skinM,S,[0,.507,.052],sp);
    const nk=J(sp,0,.57,0);t(geo('pnk',()=>loft([[-.07,.060,.060],[.0,.050,.054],[.07,.049,.056,0,.006],[.11,.05,.06,0,.006]])),skinM,S,null,nk);
    const hd=J(nk,0,.144,.012);hd.scale.set(1.05,1,1.02);t(geo('phd',()=>merge([[loft(headRows,{n:30,k:5})],[loft([[.022,.006,.004,0,.092],[-.004,.009,.011,0,.094],[-.022,.013,.017,0,.095],[-.032,.004,.004,0,.092]],{n:14})],...[-1,1].map(s=>[new T.SphereGeometry(.02,12,10),[s*.073,-.012,-.006],[0,s*.3,0],[.35,1.25,.8]])])),skinM,S,null,hd);
    t(geo('pey',()=>merge([...[-1,1].map(s=>[new T.SphereGeometry(.0085,12,8),[s*.029,.012,.0835],0,[1.15,.62,.55]]),...[-1,1].map(s=>[soft(.027,.0038,.005,.0015),[s*.030,.0335,.0855],[0,s*.28,s*-.07]])])),hairM,'#17100d',null,hd);t(geo('pmo',()=>new T.SphereGeometry(.02,14,8).scale(1,.18,.35)),skinM,'#94504a',[0,-.060,.0855],hd);
    t(geo('pha'+(o.long?1:0),()=>hairOf(o.long)),hairM,HR,null,hd);
    if(o.long)t(geo('phl',()=>loft([[.05,.066,.050,0,-.050],[-.03,.082,.052,0,-.050],[-.11,.084,.042,0,-.056],[-.18,.074,.030,0,-.064],[-.215,.03,.012,0,-.066]],{n:24})),hairM,HR,null,hd);
    if(o.bun)t(geo('phb',()=>new T.SphereGeometry(.042,18,14)),hairM,HR,[0,.055,-.112],hd);
    if(o.specs)t(geo('psp',()=>merge([...[-1,1].map(s=>[new T.TorusGeometry(.021,.0022,6,22),[s*.030,.010,.096]]),[box(.018,.003,.003),[0,.014,.098]],...[-1,1].map(s=>[box(.003,.004,.095),[s*.062,.014,.050],[0,s*-.22,0]])])),hairM,'#0e0e10',null,hd);
    const arms=[-1,1].map(s=>{const j=J(sp,s*(f?.166:.193),.432,0),r=f?.86:1;t(geo('pua'+f,()=>loft([[.047,.010,.012],[.036,.034*r,.040*r],[.0,.049*r,.056*r],[-.08,.048*r,.053*r],[-.20,.043*r,.046*r],[-.29,.041*r,.042*r],[-.325,.030*r,.030*r],[-.332,.002,.002]],{w:.035,k:6})),cloth,sleeve,null,j);const k=J(j,0,-.29,0);
      t(geo('pfa'+f,()=>loft([[.036,.004,.004],[.028,.030*r,.030*r],[.0,.0415*r,.042*r],[-.10,.038*r,.040*r],[-.20,.031*r,.032*r],[-.232,.030*r,.031*r],[-.236,.02,.02]],{w:.04,k:6})),cloth,sleeve,null,k);
      t(geo('phn',()=>merge([[loft([[-.20,.021,.023],[-.245,.019,.024],[-.28,.016,.037],[-.325,.013,.038],[-.345,.009,.034],[-.35,.001,.001]],{n:18})],...[-.026,-.009,.009,.026].map((z,i)=>[cap(.0085,.050-.008*Math.abs(i-1.4)),[0,-.365,z],[0,0,0]]),[cap(.010,.042),[0,-.300,.046],[-.55,0,0]]])),skinM,S,null,k).scale.set(s,1,1);return[j,k]});
    const legs=[-1,1].map(s=>{const j=J(hip,s*.088,-.04,0),k=J(j,0,-.42,0),ft=J(k,0,-.42,0);t(geo('pth',()=>loft([[.05,.02,.02],[.04,.066,.080],[-.02,.083,.092],[-.14,.078,.085],[-.30,.063,.068],[-.42,.056,.060],[-.46,.045,.045],[-.47,.002,.002]],{w:.02,k:6})),cloth,L,null,j);
      t(geo('psh',()=>loft([[.045,.004,.004],[.035,.042,.042],[.0,.056,.060],[-.12,.054,.060,0,-.006],[-.28,.046,.050],[-.385,.045,.050],[-.390,.03,.03]],{w:.03,k:7})),cloth,L,null,k);t(geo('pft',()=>loft([[-.10,.004,.004],[-.095,.030,.024],[-.03,.036,.036],[.06,.042,.030],[.13,.036,.022],[.158,.012,.010],[.16,.001,.001]]).rotateX(1.571).translate(0,-.035,0)),hairM,o.shoe||'#1a1716',null,ft);return[j,k,ft]});
    h.scale.setScalar(o.size||(f?.96:1.02));return{g:h,hip,sp,hd,arms,legs}};

  // ---- four-legged inspector
  const dog=(()=>{const g=new T.Group();R.add(g);const b=new T.Group();b.position.y=.56;g.add(b);m(soft(.26,.17,.78,.05),accent,null,b);m(soft(.2,.13,.16,.03),joint,[0,.02,.45],b);m(cyl(.03,.03,.03,16),lampB,[.05,.03,.54],b,[1.571,0,0]);m(cyl(.03,.03,.03,16),lampB,[-.05,.03,.54],b,[1.571,0,0]);m(soft(.16,.07,.3,.02),joint,[0,.12,-.1],b);
    const L=[];for(const z of[.3,-.3])for(const s of[-1,1]){const j=new T.Group();j.position.set(s*.17,-.02,z);b.add(j);m(geo('d1',()=>merge([[new T.SphereGeometry(.07,16,12)],[cap(.045,.2),[0,-.15,0]]])),joint,null,j);const k=new T.Group();k.position.y=-.29;j.add(k);m(geo('d2',()=>merge([[cap(.026,.22),[0,-.13,0]],[new T.SphereGeometry(.035,12,10),[0,-.27,0]]])),shell,null,k);L.push([j,k])}
    return{g,b,L}})();

  blob(dog.g,.7,1.2);
  // who works here, and with whom
  const P=[{top:'#dfe7f2',legs:'#2a3040',skin:'#d9a57e',specs:1},{top:'#f1f1ee',jacket:'#27324a',legs:'#27324a',skin:'#e0b08c'},{f:1,top:'#f3f1ec',jacket:'#8a3b2e',legs:'#23242a',skin:'#dba680',long:1},{top:'#5e6b57',legs:'#3a3b40',skin:'#8f5b3e'},{f:1,top:'#c9d6e6',legs:'#1f2430',skin:'#a86d49',bun:1},{top:'#2f3a46',legs:'#5b5347',skin:'#d6a07a'},
    {f:1,top:'#efe9df',jacket:'#c9b79b',legs:'#2c2c33',skin:'#e2b492',long:1,hair:'#2a1a12'},{top:'#f4f4f2',jacket:'#3a3d44',legs:'#3a3d44',skin:'#c18a62'},{f:1,top:'#f0eeea',jacket:'#1f2b3d',legs:'#1f2b3d',skin:'#dca882',bun:1},{top:'#7d93ad',legs:'#2b2f38',skin:'#7c4b33',specs:1},{f:1,top:'#b25f4a',legs:'#24262d',skin:'#d49f78',long:1},{top:'#e6e8ea',legs:'#2c3444',skin:'#dcaa84'}].map(person);
  P.forEach(p=>blob(p.g,.85,.85));put2(P[0],-1.95,-6.25,.12);put2(P[1],.65,-3.75,Math.PI-.08);put2(P[2],1.95,-6.25,-.15);put2(P[3],-4.85,-17.35,Math.PI/2);put2(P[4],8,-13.42,0);put2(P[5],5.2,-11.38,Math.PI);put2(P[6],13.0,-19.45,Math.PI+.2);put2(P[7],-7.95,-9.3,-Math.PI/2);put2(P[9],-1.78,-12.36,-1.15);put2(P[10],-10.6,-22.2,.1);put2(P[11],-3.4,-13.3,.2);
  const tablet=p=>{m(geo('tb',()=>soft(.25,.012,.18,.005)),M.black,[0,.27,.36],p.sp,[-.45,0,0]).rotation.x=.45;m(geo('ts',()=>new T.PlaneGeometry(.23,.16).rotateX(-Math.PI/2)),M.scr,[0,.2765,.363],p.sp,[.45,0,0])};tablet(P[3]);tablet(P[8]);
  // the bench where an arm, a robot and an engineer build one machine together, and the small arm on the table
  m(soft(2.5,.06,.86,.015),M.oak,[-3.35,.90,-17.35],R);for(const s of[-1,1])m(box(.07,.87,.76),M.black,[-3.35+s*1.12,.435,-17.35],R);m(box(2.2,.03,.6),M.black,[-3.35,.30,-17.35],R);
  const part1=()=>merge([[soft(.30,.13,.20,.03)],[cyl(.05,.05,.05,20),[.07,.08,0]],[cyl(.03,.03,.06,16),[-.08,.08,.03]]]),pg=part1(),carry=m(pg,accent,null,R);for(const[x,a]of[[-4.15,.2],[-4.2,1.3]])m(pg,accent,[x,1.0,-17.45],R,[0,a,0]);m(soft(.62,.10,.42,.03),alu,[-2.75,.98,-17.35],R);m(soft(.5,.20,.34,.04),shell,[-2.75,1.12,-17.35],R);
  const brick=soft(.075,.075,.075,.008),bit=m(brick,accent,null,R);m(soft(.46,.02,.34,.006),M.black,[1.62,.755,-4.86],R);for(const[x,y,z]of[[0,0,0],[.085,0,0],[-.085,0,0],[0,0,.085],[.085,0,.085],[-.085,0,.085],[0,1,0],[-.085,1,0]])m(brick,y?accent:shell,[1.62+x,.805+y*.078,-4.90+z],R);for(let i=0;i<4;i++)m(brick,accent,[.80+i%2*.10,.785,-5.0+(i>>1)*.11],R);

  // ---- the screen on the far wall
  const tx=load(shot,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter}),AS=2210/1022;
  const panel=new T.Group();panel.position.set(0,2.02,SZ);R.add(panel);const ui=new T.MeshBasicMaterial({map:tx}),face=mesh(new T.PlaneGeometry(1,1),ui,[0,0,.041],panel),frame=m(new T.BoxGeometry(1,1,1),M.black,null,panel),edge=mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:new T.Color(1.5,1.2,.8)}),[0,0,-.06],panel);
  let W=SW,HH=SW/AS;

  // ---- light: a bright white ceiling, warm wood below, the evening outside
  const env=new T.Scene();{const e=(c,p,s)=>{const o=mesh(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(...c)}),p,env);o.scale.set(...s)};env.background=new T.Color(.62,.57,.50);e([1.05,.99,.90],[0,4,0],[34,.1,28]);e([.55,.42,.28],[0,-2,0],[34,.1,28]);for(let i=0;i<5;i++)for(let j=0;j<4;j++)e([15,13.4,11],[-12+i*6,3.8,-10+j*6.5],[.7,.1,.7]);e([.07,.11,.30],[0,1,14],[34,5,.1])}
  scene.environment=pm.fromScene(env,.02).texture;scene.environmentIntensity=.80;
  scene.add(new T.HemisphereLight('#fff8ee','#c4b49c',.60));const top=new T.DirectionalLight('#fff0dc',.75);R.add(top,top.target);top.position.set(3,14,4);top.target.position.set(0,0,-10);

  const way=path([[0,0,2.5,2,2.25,-90],[.2,.06,2.12,-4.5,1.9,-60],[.42,-.05,1.80,-11.5,1.75,-30],[.62,0,1.85,-16.2,1.85,SZ],[.80,0,2.0,-18.6,2.0,SZ],[1,0,2.02,-20.4,2.02,SZ]]);
  const p0=V(),lx=V();
  // there and back along the aisle, turning on the spot at each end
  const stroll=(r,x,sp,off,carry,t)=>{const len=6.8,turnT=1.3,leg=len/sp+turnT,k=(time.value+off)/leg,n=Math.floor(k),u=(k-n)*leg,go=Math.min(1,u/(len/sp)),spin=ease(part(len/sp,leg,u)),b=((n%2)+2)%2,z=b?-14.9+go*len:-8.1-go*len;
    r.g.position.set(x*(1+.06*part(.30,.50,t)),0,z);r.g.rotation.y=(b?0:Math.PI)+spin*Math.PI;walk(r,time.value*sp*3.45+off,go<1?1:.35,carry)};
  const animate=(t,T1)=>{
    stroll(H[1],2.30,.90,3,1,t);stroll(P[8],1.52,.90,3,1,t);H[1].hd.rotation.y=(Math.sin(T1*.5)>.2?1:0)*-.0;P[8].hd.rotation.x=.22;
    work(H[0],T1,1,.5);talk(P[7],T1,2,1);work(H[2],T1,4,.9);hold(P[3],T1,1);sit(H[3],T1,0);H[3].hd.rotation.y=-.55+Math.sin(T1*.4)*.2;chat(P[0],T1,1);P[0].hd.rotation.y=.50+Math.sin(T1*.37)*.25;sit(P[1],T1,2.4);
    sit(P[2],T1,3);P[2].hd.rotation.set(.30,-.45+Math.sin(T1*.5)*.12,0);P[2].arms[0][0].rotation.x=-.75+Math.sin(T1*.8)*.12;
    sit(P[4],T1,5);point(H[4],T1);sit(P[5],T1,1.7);P[5].hd.rotation.y=-.4+Math.sin(T1*.3)*.35;sit(H[5],T1,4.1);talk(P[6],T1,5,0);sit(H[6],T1,1);chat(P[9],T1,2);chat(P[11],T1,4);sit(P[10],T1,3);chat(H[7],T1,5);
    // the big arm sets a part down between the engineer and the robot; the small one stacks a model
    {const u=(T1/7)%1,q=ease(part(.10,.40,u))-ease(part(.62,.92,u));hand.set(lerp(-3.75,-2.75,q),lerp(1.02,1.34,q)+Math.sin(q*Math.PI)*.42,lerp(-17.5,-17.35,q));maker.reach(hand.x,hand.y+.10,hand.z,DOWN);carry.position.copy(hand)}
    {const u=(T1/5+.3)%1,q=ease(part(.12,.42,u))-ease(part(.60,.90,u));hand.set(lerp(1.02,1.705,q),lerp(.825,.885,q)+Math.sin(q*Math.PI)*.22,lerp(-5.0,-4.90,q));helper.reach(hand.x,hand.y+.03,hand.z,DOWN);bit.position.copy(hand)}
    {const z=(T1*.7+3)%22,b=z>11,zz=b?22-z:z,ph=T1*7;dog.g.position.set(3.42+Math.sin(T1*.3)*.15,0,-18.8+zz);dog.g.rotation.y=b?Math.PI:0;dog.b.position.y=.55+Math.sin(ph*2)*.012;dog.L.forEach(([j,k],i)=>{const p=ph+(i===0||i===3?0:Math.PI);j.rotation.x=.55+Math.sin(p)*.34;k.rotation.x=-1.05-Math.max(0,Math.cos(p))*.42})}
    // the arm brings cups from the machine to the counter
    {const u=(T1/6)%1,q=ease(part(.08,.42,u))-ease(part(.58,.92,u));hand.set(lerp(11.9,12.7,q),1.30+Math.sin(q*Math.PI)*.35,lerp(-22.5,-20.7,q));barista.reach(hand.x,hand.y+.10,hand.z,DOWN);if(u<.5)cup.position.copy(hand).y-=.03;else cup.position.set(12.7,1.13,-20.7)}
    ui.color.setScalar(lerp(.05,1.04,ease(part(.30,.52,t))));
  };
  const shape=tall=>{const as=tall?1.42:AS;W=tall?3.6:SW;HH=W/as;face.scale.set(W,HH,1);frame.scale.set(W+.09,HH+.09,.07);edge.scale.set(W+.03,HH+.03,.02);const k=as/AS;tx.repeat.set(k,1);tx.offset.set(1-k,0)};
  // Everything that repeats (arm parts, robot limbs, crates) is drawn in one go per shape instead of one by one.
  const packs=new Map(),same=g=>/^(Box|Cylinder|Sphere)Geometry$/.test(g.type)&&!g.userData.moved?g.type+JSON.stringify(g.parameters):g.uuid;
  R.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||[face,frame,edge].includes(o))return;const k=[same(o.geometry),o.material.uuid,o.castShadow].join();packs.has(k)||packs.set(k,[]);packs.get(k).push(o)});
  const batches=[];
  let was=null;
  const flip=new T.Group();scene.add(flip);flip.matrixAutoUpdate=false;flip.add(R);
  for(const l of packs.values()){const tint=l[0].userData.tint;if(l.length<2&&!tint)continue;const o=new T.InstancedMesh(l[0].geometry,l[0].material,l.length);o.renderOrder=l[0].renderOrder;o.frustumCulled=false;flip.add(o);l.forEach(c=>c.layers.set(31));batches.push([o,l]);if(tint)l.forEach((c,i)=>o.setColorAt(i,new T.Color(c.userData.tint)))}
  const none=new T.Matrix4().makeScale(0,0,0),sync=()=>{scene.updateMatrixWorld(true);for(const[o,l]of batches){for(let i=0;i<l.length;i++)o.setMatrixAt(i,l[i].visible?l[i].matrixWorld:none);o.instanceMatrix.needsUpdate=true}};
  return {scene,cam,look(c,t,close=true){if(was===null)shape(was=c.aspect<1);for(const[o]of batches)o.visible=close;if(close){animate(t,time.value);sync()}else scene.updateMatrixWorld()},
    frame(t,asp,fov,tall){if(was!==tall)shape(was=tall);const k=way(t);for(const[o]of batches)o.visible=true;animate(t,time.value);sync();
      // stop where the screen exactly fills the width
      const end=SZ+W/(2*Math.tan(fov*Math.PI/360)*asp)*(tall?1.12:1.0)+.041,q=ease(part(.58,.97,t)),z=lerp(k[3],end,q);
      p0.set(k[1],lerp(k[2],2.02,q),z);cam.position.copy(R.localToWorld(p0));p0.set(0,lerp(k[4],2.02,q),Math.min(k[5],z-1));cam.up.set(0,1,0);cam.lookAt(R.localToWorld(p0));cam.fov=fov;cam.aspect=asp;cam.updateProjectionMatrix();cam.updateMatrixWorld();return z-SZ},
    rect(w,h){const f=s=>{const v=V(s*W/2,s*HH/2,.041).applyMatrix4(panel.matrixWorld).project(cam);return[(v.x*.5+.5)*w,(-v.y*.5+.5)*h]},a=f(-1),b=f(1);return{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,w:b[0]-a[0],h:a[1]-b[1]}}};
}

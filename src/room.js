import {T,V,lerp,clamp,part,ease,rnd,time,std,mesh,box,cyl,turn,inst,merge,lights,path} from './common.js';
import {HERO} from './city.js';
// The robot floor. Two arms and two humanoids finish a large screen, then lift it into view.
// Local axes: x is right, y is up, -z is the way we fly. One unit is one metre.
const UP=V(0,1,0),SZ=-24.5,SW=5.2;
const G={};const geo=(k,f)=>G[k]||(G[k]=f());
const soft=(w,h,d,r=.03)=>{const s=new T.Shape(),a=w/2-r,b=h/2-r;s.moveTo(-a,-b);s.lineTo(a,-b);s.lineTo(a,b);s.lineTo(-a,b);const g=new T.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*r),bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3});g.translate(0,0,-(d-2*r)/2);return g};
const cap=(r,l)=>new T.CapsuleGeometry(r,l,8,20);

export function makeRoom(load,pm,shot,small){
  const scene=new T.Scene(),R=new T.Group(),cam=new T.PerspectiveCamera(40,1,.05,300);scene.add(R);R.position.set(HERO.face[0],HERO.floor,HERO.face[1]);R.rotation.y=HERO.rot;scene.environmentRotation.y=HERO.rot;
  const shell=std('#e4e8ee',{roughness:.28,metalness:.05}),joint=std('#23272d',{roughness:.42,metalness:.6}),visor=std('#050608',{roughness:.08,metalness:.4}),accent=std('#ff8a3c',{roughness:.4}),alu=std('#aab2bc',{metalness:.9,roughness:.32}),lampB=new T.MeshBasicMaterial({color:new T.Color(1.6,3.2,4.6)}),lampW=new T.MeshBasicMaterial({color:new T.Color(5,4.7,4.2)}),lampO=new T.MeshBasicMaterial({color:new T.Color(5,2.1,.6)});
  const m=(g,mt,p,par,r)=>{const o=mesh(g,mt,p,par,r);o.castShadow=o.receiveShadow=true;return o};

  // ---- the hall
  const mirror={tR:{value:null},uR:{value:new T.Vector2(1,1)}},floor=std('#4a5058',{roughness:.34,metalness:.15}),wall=std('#39404a',{roughness:.75}),dark=std('#1a1e24',{roughness:.6,metalness:.3});
  // polished concrete: the hall is drawn once more upside down and shows faintly in the floor
  floor.onBeforeCompile=s=>{Object.assign(s.uniforms,mirror);s.vertexShader='varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');
    s.fragmentShader='varying vec3 vL;uniform sampler2D tR;uniform vec2 uR;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec2 jt=abs(fract(vL.xz/vec2(3.,3.))-.5)*3.,jw=fwidth(vL.xz)+.004;float seam=max(1.-smoothstep(.0,jw.x,1.5-jt.x),1.-smoothstep(.0,jw.y,1.5-jt.y));diffuseColor.rgb*=1.-.45*seam;')
      .replace('#include <opaque_fragment>','vec2 ru=gl_FragCoord.xy/uR;vec3 rr=vec3(0.);float nz=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<6;i++){float o=float(i)-3.+nz;rr+=min(texture2D(tR,ru+vec2(o*.0012,o*.0045)).rgb,vec3(6.));}float rf=.10+.75*pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);outgoingLight=outgoingLight*(1.-rf*.5)+rr/6.*rf*(1.-.6*seam);\n#include <opaque_fragment>')};
  const fl=mesh(box(36,.3,32),floor,[0,-.15,-15.5],R);fl.receiveShadow=true;
  mesh(box(36,.4,32),dark,[0,8.8,-15.5],R);for(const s of[-1,1])mesh(box(.4,9,32),wall,[s*17,4.4,-15.5],R).receiveShadow=true;mesh(box(36,9,.4),wall,[0,4.4,-30.5],R).receiveShadow=true;
  const strips=[],beams=[];for(const x of[-10.5,-5.4,-1.75,1.75,5.4,10.5])strips.push([box(.16,.06,25),[x,7.55,-14.5]]);for(let i=0;i<8;i++)beams.push([box(34,.5,.28),[0,8.25,-1.5-i*3.9]]);for(const x of[-10.5,-5.4,-1.75,1.75,5.4,10.5])beams.push([box(.3,.14,25.2),[x,7.65,-14.5]]);
  mesh(merge(strips),lampW,null,R);mesh(merge(beams),dark,null,R);
  mesh(merge([[box(.05,.012,27),[-2.7,.008,-13.5]],[box(.05,.012,27),[2.7,.008,-13.5]]]),lampB,null,R);
  mesh(merge([[box(12,.07,.07),[0,5.3,-30.2]],[box(12,.07,.07),[0,.35,-30.2]]]),lampO,null,R);
  // window frame, open where we enter
  const fr=[];for(const x of[-14.6,-8.8,-3,3,8.8,14.6])fr.push([box(.16,8.8,.3),[x,4.3,0]]);for(const x of[-11.7,-5.9,5.9,11.7])fr.push([box(5.8,.12,.22),[x,3,0]]);fr.push([box(34,.3,.4),[0,.05,0]],[box(34,.3,.4),[0,8.5,0]]);mesh(merge(fr),alu,null,R);
  // shelves of parts, wall panels and a travelling gantry
  {const s1=[],s2=[],cc=['#e4e8ee','#ff8a3c','#59616c','#8d97a5'];for(const s of[-1,1])for(let i=0;i<5;i++){const z=-4-i*4.4;for(const y of[.5,1.45,2.4,3.35])s1.push([[s*11.8,y,z],[1.1,.05,3.6]]);for(const d of[-1.8,1.8])s1.push([[s*12.3,2,z+d],[.07,4,.07]],[[s*11.3,2,z+d],[.07,4,.07]]);for(let k=0;k<22;k++){const y=[.5,1.45,2.4,3.35][rnd(4)|0],h=rnd(.22,.6);s2.push([[s*11.8+rnd(-.25,.25),y+h/2+.025,z+rnd(-1.6,1.6)],[rnd(.3,.6),h,rnd(.25,.5)],turn(0),cc[rnd(4)|0]])}}
   const a=inst(box(1,1,1),alu,s1,R),b=inst(box(1,1,1),std('#fff',{roughness:.5}),s2,R);b.castShadow=a.castShadow=true;
   const pn=[];for(const s of[-1,1])for(let i=0;i<10;i++)pn.push([[s*16.75,6.4,-2-i*3],[.1,3.4,2.85]]);for(let i=0;i<11;i++)for(const y of[2.4,6.4])pn.push([[-15+i*3,y,-30.25],[2.88,3.7,.1]]);inst(box(1,1,1),std('#5b6572',{roughness:.55,metalness:.2}),pn,R)}
  const gantry=new T.Group();R.add(gantry);m(merge([[box(26,.34,.34),[0,6.5,-.5]],[box(26,.34,.34),[0,6.5,.5]]]),accent,null,gantry);const trolley=new T.Group();gantry.add(trolley);m(merge([[box(1.1,.4,1.5),[0,6.75,0]],[cyl(.03,.03,1.9,8),[0,5.7,0]],[box(.5,.16,.5),[0,4.75,0]]]),joint,null,trolley);m(soft(1.3,.8,.9,.04),shell,[0,4.25,0],trolley);
  // racks with status lights
  const rk=[],dots=[];for(const s of[-1,1])for(let i=0;i<12;i++){rk.push([[s*15.6,1.7,-3-i*2.1],[1.6,3.4,1.9]]);for(let k=0;k<16;k++)dots.push({a:[s*14.78,.4+rnd(2.8),-3-i*2.1+rnd(-.8,.8)],c:rnd()<.7?[.5,1.8,2.4]:[2.6,1.2,.4],s:.10,k:rnd()<.3?rnd(.4,1.4):0})}inst(box(1,1,1),dark,rk,R);lights(dots,R);

  // ---- six-axis arms
  const L1=1.35,L2=1.25,H0=.82,TL=.42;
  const makeArm=(x,z,colour=shell)=>{const g=new T.Group();g.position.set(x,0,z);R.add(g);
    m(geo('ab',()=>cyl(.34,.42,.34,32)),joint,[0,.17,0],g);const yaw=new T.Group();g.add(yaw);m(geo('at',()=>cyl(.27,.31,.42,32)),colour,[0,.52,0],yaw);m(geo('as',()=>cyl(.2,.2,.56,28)),joint,[0,H0,0],yaw,[0,0,1.571]);
    const s=new T.Group();s.position.y=H0;yaw.add(s);m(geo('au',()=>merge([[cap(.135,L1-.1),[0,L1/2,0]],[cyl(.19,.19,.34,28),0,[0,0,1.571]],[cyl(.17,.17,.36,28),[0,L1,0],[0,0,1.571]]])),colour,null,s);m(geo('ar',()=>cyl(.112,.112,.38,24)),accent,[0,L1,0],s,[0,0,1.571]);
    const e=new T.Group();e.position.y=L1;s.add(e);m(geo('af',()=>merge([[cap(.10,L2-.2),[0,L2/2+.02,0]],[cyl(.125,.125,.3,24),[0,.05,0]]])),colour,null,e);m(geo('ac',()=>merge([[cap(.03,L2-.3),[.13,L2/2,0]]])),joint,null,e);
    const w=new T.Group();g.add(w);m(geo('aw',()=>merge([[new T.SphereGeometry(.12,24,16)],[cyl(.085,.085,.24,24),[0,.13,0]]])),joint,null,w);m(geo('ah',()=>merge([[box(.26,.05,.12),[0,.27,0]],[box(.035,.17,.09),[.10,.36,0]],[box(.035,.17,.09),[-.10,.36,0]]])),alu,null,w);m(geo('al',()=>cyl(.088,.088,.02,24)),lampB,[0,.2,0],w);
    const wr=V(),q=V();
    g.userData.reach=(tx,ty,tz,dir)=>{wr.set(tx-x,ty,tz-z).addScaledVector(dir,-TL);const r=Math.hypot(wr.x,wr.z),y=wr.y-H0,d=clamp(Math.hypot(r,y),.4,L1+L2-.01),a=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),b=Math.PI-Math.acos(clamp((L1*L1+L2*L2-d*d)/(2*L1*L2),-1,1));
      yaw.rotation.y=Math.atan2(wr.x,wr.z);s.rotation.x=Math.atan2(r,y)-a;e.rotation.x=b;w.position.copy(wr);w.quaternion.setFromUnitVectors(UP,dir)};
    return g.userData};
  const DOWN=V(0,-1,0),crate=geo('cr',()=>soft(.34,.26,.34,.02));

  // ---- picking cells: a belt brings parts, the arm moves them to the way out
  const cells=[];const beltM=std('#14171b',{roughness:.8});
  for(const s of[-1,1])for(const[i,z]of[-5.2,-11,-16.8].entries()){const b=new T.Group();R.add(b);
    m(box(.62,.1,5.2),beltM,[s*6.7,.78,z],b);m(box(.7,.06,5.2),alu,[s*6.7,.70,z],b);m(box(.62,.1,5.2),beltM,[s*3.9,.52,z],b);m(box(.7,.06,5.2),alu,[s*3.9,.45,z],b);
    for(const dz of[-2.2,2.2]){m(box(.5,.7,.08),joint,[s*6.7,.34,z+dz],b);m(box(.5,.44,.08),joint,[s*3.9,.22,z+dz],b)}m(box(.03,.03,5.2),lampO,[s*(3.9-.36),.47,z],b);
    const parts=[];for(let k=0;k<9;k++)parts.push(m(crate,k%3?shell:accent,null,b));cells.push({s,z,arm:makeArm(s*5.3,z,i===1?accent:shell),parts,off:i*1.7+(s>0?.9:0)})}
  const pick=V(),drop=V(),hand=V();
  const runCells=T1=>cells.forEach(c=>{const TT=4.6,k=(T1+c.off)/TT,n=Math.floor(k),u=k-n,X=c.s*6.7,O=c.s*3.9;pick.set(X,.98+.13,c.z);drop.set(O,.72+.13,c.z);
    const go=ease(part(.10,.42,u)),back=ease(part(.56,.90,u)),q=go-back,lift=Math.sin(q*Math.PI)*.75;hand.lerpVectors(pick,drop,q);hand.y+=lift+.16*(ease(part(.0,.04,u))-1)*0;hand.z+=Math.sin(q*Math.PI)*.25;
    const near=Math.max(1-Math.abs(u-.03)/.07,1-Math.abs(u-.49)/.06,0);hand.y+=.16*(1-clamp(near))*(q<.02||q>.98?1:0);
    c.arm.reach(hand.x,hand.y+.10,hand.z,DOWN);const adv=ease(part(.2,.85,u)),pt=.78;
    c.parts.forEach((o,i)=>{o.visible=true;o.rotation.y=0;
      if(i===0){if(u<.50)o.position.set(hand.x,hand.y,hand.z);else o.position.set(O,.72,c.z+ease(part(.5,.95,u))*pt)}
      else if(i<5)o.position.set(X,.98,c.z-(i-adv)*pt*.62-.0);
      else o.position.set(O,.72,c.z+(i-5+1+ease(part(.5,.95,u)))*pt);
      if(Math.abs(o.position.z-c.z)>2.6)o.visible=false})});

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
  const H=Array.from({length:7},humanoid);
  for(const i of[0,2]){const b=m(geo('cb',()=>soft(.42,.3,.32,.02)),i?shell:accent,[0,.27,.40],H[i].sp);m(geo('cbl',()=>box(.44,.02,.03)),lampB,[0,.27,.565],H[i].sp)}

  // ---- four-legged inspector
  const dog=(()=>{const g=new T.Group();R.add(g);const b=new T.Group();b.position.y=.56;g.add(b);m(soft(.26,.17,.78,.05),accent,null,b);m(soft(.2,.13,.16,.03),joint,[0,.02,.45],b);m(cyl(.03,.03,.03,16),lampB,[.05,.03,.54],b,[1.571,0,0]);m(cyl(.03,.03,.03,16),lampB,[-.05,.03,.54],b,[1.571,0,0]);m(soft(.16,.07,.3,.02),joint,[0,.12,-.1],b);
    const L=[];for(const z of[.3,-.3])for(const s of[-1,1]){const j=new T.Group();j.position.set(s*.17,-.02,z);b.add(j);m(geo('d1',()=>merge([[new T.SphereGeometry(.07,16,12)],[cap(.045,.2),[0,-.15,0]]])),joint,null,j);const k=new T.Group();k.position.y=-.29;j.add(k);m(geo('d2',()=>merge([[cap(.026,.22),[0,-.13,0]],[new T.SphereGeometry(.035,12,10),[0,-.27,0]]])),shell,null,k);L.push([j,k])}
    return{g,b,L}})();

  // ---- the screen and the two arms that carry it
  const tx=load(shot,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter}),AS=2210/1022;
  const panel=new T.Group();R.add(panel);const ui=new T.MeshBasicMaterial({map:tx}),face=mesh(new T.PlaneGeometry(1,1),ui,[0,0,.041],panel),frame=m(new T.BoxGeometry(1,1,1),joint,null,panel),edge=mesh(new T.BoxGeometry(1,1,1),lampB,[0,0,-.02],panel);
  const back=m(soft(2.4,.7,.08),alu,[0,0,-.08],panel);
  let W=SW,HH=SW/AS;
  const holders=[-1,1].map(s=>makeArm(s*4.25,SZ-.5,shell)),grip=[V(),V()],dir=V(),sparks=lights(Array.from({length:40},()=>({a:[0,0,0],b:[0,0,0],c:[7,4,1.6],s:.035,v:1.5+rnd(2.2),p:rnd()})),R);
  // stand under the panel while it is being built
  const jig=m(merge([[box(3.4,.08,.5),[0,.82,SZ]],[box(.1,.8,.4),[-1.4,.4,SZ]],[box(.1,.8,.4),[1.4,.4,SZ]]]),alu,null,R);

  // ---- light
  const env=new T.Scene();{const e=(c,p,s)=>{const o=mesh(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(...c)}),p,env);o.scale.set(...s)};env.background=new T.Color(.055,.062,.075);for(const x of[-10.5,-5.4,-1.75,1.75,5.4,10.5])e([13,12,10.5],[x,6,0],[.5,.1,24]);e([.10,.11,.13],[0,-3,0],[40,.1,40]);e([.45,.30,.42],[0,1.5,17],[34,6,.1]);e([1.6,.8,.3],[0,3,-17],[12,.2,.1])}
  scene.environment=pm.fromScene(env,.015).texture;scene.environmentIntensity=.85;
  scene.add(new T.HemisphereLight('#cfdcf2','#4a4038',.55));
  const spot=new T.DirectionalLight('#fff1dc',1.9);R.add(spot,spot.target);spot.position.set(4,16,-6);spot.target.position.set(0,0,-13);spot.castShadow=true;spot.shadow.mapSize.set(small?1024:2048,small?1024:2048);Object.assign(spot.shadow.camera,{left:-12,right:12,top:16,bottom:-16,near:1,far:36});spot.shadow.bias=-.0006;spot.shadow.normalBias=.02;spot.shadow.radius=5;

  const way=path([[0,0,2.7,2,2.6,-90],[.2,.12,2.35,-4.5,2.2,-60],[.42,-.10,1.95,-11.5,1.7,-30],[.62,0,1.95,-16.6,1.75,SZ],[.80,0,2.12,-19.4,2.12,SZ],[1,0,2.15,-21,2.15,SZ]]);
  const p0=V(),mt=new T.Matrix4(),lx=V(),ly=V(),lz=V();
  const animate=(t,T1)=>{
    runCells(T1);gantry.position.z=-14+Math.sin(T1*.16)*9;trolley.position.x=Math.sin(T1*.23)*7.5;
    // two carriers walk the aisle, one inspector trots
    const lane=(r,x,sp,off,back,carry)=>{const len=21,z=((T1*sp+off)%len);r.g.position.set(x*(1+1.2*part(.36,.56,t)),0,back?-22+z:-1-z);r.g.rotation.y=back?0:Math.PI;walk(r,T1*sp*3.45+off,1,carry)};
    lane(H[0],1.55,1.05,5,0,1);lane(H[1],-1.75,1.12,8,1,0);lane(H[2],-1.35,1.0,16.5,0,1);
    H[3].g.position.set(9.3,0,-8.2);H[3].g.rotation.y=-1.571;work(H[3],T1,1);H[4].g.position.set(-9.3,0,-14);H[4].g.rotation.y=1.571;work(H[4],T1,3);
    const up=ease(part(.36,.70,t)),off=ease(part(.26,.44,t));
    [H[5],H[6]].forEach((r,i)=>{const s=i?1:-1;r.g.position.set(s*lerp(.95,2.7,off),0,lerp(SZ+1.72,SZ+1.4,off));r.g.rotation.y=lerp(Math.PI,Math.PI-s*.55,off);if(off>0&&off<1)walk(r,off*9,.7);else work(r,T1,i*2,1-off)});
    {const z=((T1*.8+3)%19),ph=T1*7;dog.g.position.set(.35+Math.sin(T1*.3)*.2,0,-21+z);dog.b.position.y=.55+Math.sin(ph*2)*.012;dog.L.forEach(([j,k],i)=>{const p=ph+(i===0||i===3?0:Math.PI);j.rotation.x=.55+Math.sin(p)*.34;k.rotation.x=-1.05-Math.max(0,Math.cos(p))*.42})}
    panel.position.set(0,lerp(1.02,2.15,up),lerp(SZ+.05,SZ,up));panel.rotation.x=lerp(-1.571,0,up);panel.updateMatrix();
    ui.color.setScalar(lerp(.05,1.04,ease(part(.40,.66,t))));edge.visible=t>.4;
    holders.forEach((a,i)=>{const s=i?1:-1;grip[i].set(s*(W/2+.02),0,-.02).applyMatrix4(panel.matrix);dir.set(-s,.0,0);a.reach(grip[i].x,grip[i].y,grip[i].z,dir)});
    jig.position.y=-1.2*ease(part(.52,.66,t));
    const a=sparks.geometry.attributes,on=t<.34;sparks.visible=on;if(on)for(let i=0;i<40;i++){const s=i%2?1:-1,x=s*.95+Math.sin(T1*.8+s)*.12,z=SZ+.85;a.position.setXYZ(i,x,1.1,z);a.aB.setXYZ(i,x+Math.sin(i*12.9)*.5,1.1+Math.abs(Math.sin(i*7.3))*.5-.12,z+Math.cos(i*4.1)*.45)}a.position.needsUpdate=a.aB.needsUpdate=true;
  };
  const shape=tall=>{const as=tall?1.42:AS;W=tall?3.6:SW;HH=W/as;face.scale.set(W,HH,1);frame.scale.set(W+.09,HH+.09,.07);edge.scale.set(W+.13,HH+.13,.02);const k=as/AS;tx.repeat.set(k,1);tx.offset.set(1-k,0)};
  // Everything that repeats (arm parts, robot limbs, crates) is drawn in one go per shape instead of one by one.
  const packs=new Map(),same=g=>/^(Box|Cylinder|Sphere)Geometry$/.test(g.type)&&!g.userData.moved?g.type+JSON.stringify(g.parameters):g.uuid;
  R.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||[fl,face,frame,edge].includes(o))return;const k=[same(o.geometry),o.material.uuid,o.castShadow].join();packs.has(k)||packs.set(k,[]);packs.get(k).push(o)});
  const batches=[];
  let was=null;
  const flip=new T.Group();scene.add(flip);flip.matrixAutoUpdate=false;flip.add(R);
  for(const l of packs.values()){if(l.length<2)continue;const o=new T.InstancedMesh(l[0].geometry,l[0].material,l.length);o.castShadow=l[0].castShadow;o.receiveShadow=l[0].receiveShadow;o.frustumCulled=false;flip.add(o);l.forEach(c=>c.layers.set(31));batches.push([o,l])}
  const none=new T.Matrix4().makeScale(0,0,0),sync=()=>{scene.updateMatrixWorld(true);for(const[o,l]of batches){for(let i=0;i<l.length;i++)o.setMatrixAt(i,l[i].visible?l[i].matrixWorld:none);o.instanceMatrix.needsUpdate=true}};
  return {scene,cam,mirror,flip(on){flip.matrix.makeScale(1,on?-1:1,1);if(on)flip.matrix.setPosition(0,2*HERO.floor,0);flip.matrixWorldNeedsUpdate=true;fl.visible=!on;scene.updateMatrixWorld(true)},shadow:spot.shadow,look(c,t){if(was===null)shape(was=c.aspect<1);animate(t,time.value);sync()},
    frame(t,asp,fov,tall){if(was!==tall)shape(was=tall);const k=way(t);animate(t,time.value);sync();
      // stop where the screen exactly fills the width
      const end=SZ+W/(2*Math.tan(fov*Math.PI/360)*asp)*(tall?1.12:1.0)+.041,q=ease(part(.58,.97,t)),z=lerp(k[3],end,q);
      p0.set(k[1],lerp(k[2],2.15,q),z);cam.position.copy(R.localToWorld(p0));p0.set(0,lerp(k[4],2.15,q),Math.min(k[5],z-1));cam.up.set(0,1,0);cam.lookAt(R.localToWorld(p0));cam.fov=fov;cam.aspect=asp;cam.updateProjectionMatrix();cam.updateMatrixWorld();return z-SZ},
    rect(w,h){const f=s=>{const v=V(s*W/2,s*HH/2,.041).applyMatrix4(panel.matrixWorld).project(cam);return[(v.x*.5+.5)*w,(-v.y*.5+.5)*h]},a=f(-1),b=f(1);return{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,w:b[0]-a[0],h:a[1]-b[1]}}};
}

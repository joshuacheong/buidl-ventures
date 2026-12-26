import CITIES from './cities.js';
import {T,V,lerp,clamp,part,ease,rnd,time,SKY,std,mesh,box,cyl,inst,merge,turn,lights,path} from './common.js';
// Low orbit above South-East Asia: a steel spaceship releases a line of satellites.
const R=6371,RAD=Math.PI/180,LON=[60,150],LAT=[-20,40],SG=[1.2868,103.8545];
const at=(la,lo,r)=>V(Math.cos(la*RAD)*Math.sin(lo*RAD),Math.sin(la*RAD),Math.cos(la*RAD)*Math.cos(lo*RAD)).multiplyScalar(r);

export function makeSpace(load){
  const earth=new T.Scene(),near=new T.Scene(),camE=new T.PerspectiveCamera(40,1,2,9000),camN=new T.PerspectiveCamera(40,1,.3,4000);
  const sunE=at(62,-9,1).normalize();
  const tex=(f,n)=>load(f,t=>{t.anisotropy=n;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter});
  const land=tex('media/earth/land.webp',8),glow=tex('media/earth/glow.webp',4);
  const g=new T.SphereGeometry(R,220,150,(LON[0]-90)*RAD+Math.PI,(LON[1]-LON[0])*RAD,(90-LAT[1])*RAD,(LAT[1]-LAT[0])*RAD);
  // place vertices by longitude and latitude, so that the map lines up exactly
  {const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const v=at(lerp(LAT[0],LAT[1],u.getY(i)),lerp(LON[0],LON[1],u.getX(i)),R);p.setXYZ(i,v.x,v.y,v.z)}}
  const atmos=`vec3 air(vec3 n,vec3 v,vec3 s){float d=dot(n,s),r=pow(1.-max(dot(n,v),0.),3.2);return (mix(vec3(.02,.10,.42),vec3(.30,.62,1.5),smoothstep(-.15,.35,d))*smoothstep(-.42,.25,d)+vec3(.012,.035,.10))*r;}`;
  const em=new T.ShaderMaterial({uniforms:{uL:{value:land},uG:{value:glow},uS:{value:sunE},uT:time},side:T.DoubleSide,
    vertexShader:'varying vec2 vU;varying vec3 vP;void main(){vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:SKY+atmos+`uniform sampler2D uL,uG;uniform vec3 uS;uniform float uT;varying vec2 vU;varying vec3 vP;
      void main(){vec3 n=normalize(vP),v=normalize(cameraPosition-vP);float d=dot(n,uS),day=smoothstep(-.06,.30,d);
      vec3 l=texture2D(uL,vU).rgb;l*=l;vec2 q=vec2(vU.x,vU.y*.5);
      float cl=texture2D(uG,q+vec2(uT*.00012,0.)).r,sh=texture2D(uG,q+vec2(uT*.00012+.0012,.0006)).r,li=texture2D(uG,q+vec2(0.,.5)).r;
      cl=smoothstep(.12,.8,cl)*(.72+.5*vnoise(vU*vec2(900.,600.)));
      float sea=smoothstep(.0,.05,l.b-l.r*1.05);vec3 h=normalize(v+uS);
      vec3 moon=vec3(.10,.17,.34)*.62;
      vec3 c=l*(vec3(1.3,1.2,1.05)*day*2.+moon)+sea*pow(max(dot(n,h),0.),60.)*vec3(1.,.72,.45)*1.4*smoothstep(-.02,.2,d);
      c*=1.-.55*sh*day;c=mix(c,vec3(1.,.93,.86)*day*1.5+moon*.8,cl*.85);
      c+=vec3(1.,.55,.22)*pow(li,2.4)*.55*(1.-day)*(1.-cl*.75);
      c+=air(n,v,uS);gl_FragColor=vec4(c,1.);}`});
  mesh(g,em,null,earth);
  // the ocean and atmosphere beyond the map
  mesh(new T.SphereGeometry(R-6,96,64),new T.ShaderMaterial({uniforms:{uS:{value:sunE}},vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:atmos+'uniform vec3 uS;varying vec3 vP;void main(){vec3 n=normalize(vP),v=normalize(cameraPosition-vP);gl_FragColor=vec4(vec3(.004,.010,.03)+vec3(.02,.06,.16)*smoothstep(-.05,.4,dot(n,uS))+air(n,v,uS),1.);}'}),null,earth);
  mesh(new T.SphereGeometry(R*1.028,128,96),new T.ShaderMaterial({uniforms:{uS:{value:sunE}},side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uS;varying vec3 vP;void main(){vec3 v=normalize(vP-cameraPosition);float b=length(cross(cameraPosition,v));float h=(b-${R}.)/${(R*.028).toFixed(1)};
      if(h<0.)h=0.;float a=exp(-h*7.)*(1.-smoothstep(.6,1.,h));vec3 n=normalize(vP);float d=dot(n,uS);
      vec3 c=mix(vec3(.03,.12,.5),vec3(.45,.75,1.6),smoothstep(-.2,.3,d));c=mix(c,vec3(1.7,.75,.32),exp(-abs(d+.02)*9.)*exp(-h*5.)*.75);
      gl_FragColor=vec4(c*a*(.14+1.5*smoothstep(-.35,.15,d)),1.);}`}),null,earth);
  {const b=Uint8Array.from(atob(CITIES),c=>c.charCodeAt(0)),d=new DataView(b.buffer),l=[];for(let i=0;i<b.length;i+=5){const s=b[i+4]/255,lo=d.getInt16(i,true)/200,la=d.getInt16(i+2,true)/200;
     l.push({a:at(la,lo,R+2).toArray(),c:[3.2*(.4+s),1.75*(.4+s),.72*(.4+s)],s:5+20*s*s});if(s>.36)for(let k=0;k<s*16;k++){const r=Math.sqrt(rnd())*s*.55,f=rnd(6.28);l.push({a:at(la+Math.sin(f)*r,lo+Math.cos(f)*r,R+2).toArray(),c:[2.4,1.3,.5],s:rnd(3,6)})}}lights(l,earth,{lift:.05})}
  // stars and the sun
  {const l=[];for(let i=0;i<1500;i++){const v=V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(3500),b=Math.pow(rnd(),5);l.push({a:v.toArray(),c:[2+b*9,2.2+b*9,2.8+b*9],s:4+b*12})}near.add(near.userData.sky=new T.Group());lights(l,near.userData.sky);
   lights([{a:[0,0,0],c:[60,44,30],s:230},{a:[0,0,0],c:[2.2,1.3,.7],s:1500}],near.userData.sun=new T.Group());near.add(near.userData.sun)}

  // ---- the ship, 50 metres of stainless steel, nose towards +Y
  const ship=new T.Group();near.add(ship);
  const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t};
  const hi=Math.min(screen.width,screen.height)<700?1024:2048,skin=canvas(hi,hi,(x,w,h)=>{x.fillStyle='#d5d9de';x.fillRect(0,0,w,h);for(let j=0;j<27;j++){const y=j*h/27;for(let i=0;i<8;i++){const v=208+rnd(9)|0;x.fillStyle=`rgb(${v},${v+3},${v+7})`;x.fillRect((i+(j%2)*.5)*w/8,y,w/8,h/27)}x.fillStyle='#9aa1a8';x.fillRect(0,y,w,1)}
    // dark heat tiles on the belly
    const T0=w*.5;x.fillStyle='#090a0b';x.fillRect(T0,0,w*.5,h);for(let j=0;j<230;j++)for(let i=0;i<72;i++){const v=20+rnd(11)|0;x.fillStyle=`rgb(${v},${v},${v+2})`;x.fillRect(T0+(i+(j%2)*.5)*w*.5/72,j*h/230,w*.5/72-1,h/230-1)}
    x.fillStyle='#0a0b0c';x.fillRect(T0-3,0,3,h)});skin.colorSpace=T.SRGBColorSpace;
  const rough=canvas(1024,1024,(x,w,h)=>{x.fillStyle='rgb(0,72,255)';x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){x.fillStyle=`rgba(0,${50+rnd(90)|0},255,.16)`;x.fillRect(rnd(w*.5),rnd(h),rnd(4,90),rnd(1,14))}x.fillStyle='rgb(0,150,0)';x.fillRect(w*.5,0,w*.5,h);
    for(let j=0;j<27;j++){x.fillStyle='rgb(0,130,210)';x.fillRect(0,j*h/27,w*.5,3)}});
  const steel=new T.MeshStandardMaterial({map:skin,roughnessMap:rough,metalnessMap:rough,roughness:1,metalness:1,envMapIntensity:1.25}),plain=std('#c9ced4',{metalness:1,roughness:.24}),tile=std('#131416',{roughness:.62}),dark=std('#1b1d20',{metalness:.8,roughness:.4});
  const prof=[[0,50.2],[.35,50.1],[.9,49.6],[1.7,48.3],[2.5,46.4],[3.2,44],[3.75,41.3],[4.15,38.4],[4.4,35.6],[4.5,33],[4.5,0]].reverse().map(p=>new T.Vector2(...p));
  const body=new T.LatheGeometry(prof,128,-Math.PI/2);{const u=body.attributes.uv,p=body.attributes.position;for(let i=0;i<u.count;i++)u.setY(i,p.getY(i)/50.2)}
  mesh(body,steel,null,ship);
  // four steering flaps on the seam between steel and tiles: two swept ones at the nose, two larger ones at the tail.
  // Each is a dark tiled slab with ribbed steel let into the sky side, turning on a hinge along the hull.
  // brushed steel, stiffened by raised ribs: bright on the edge towards the light, a soft shadow behind
  const sheet=canvas(256,1024,(x,w,h)=>{const n=18,H=h/n;for(let i=0;i<n;i++){const v=134+rnd(-13,13),g=x.createLinearGradient(0,i*H,0,(i+1)*H);[[0,1.95],[.10,1.75],[.17,.42],[.42,.86],[.8,1.05],[1,1.18]].forEach(([o,k])=>{const c=Math.min(250,v*k)|0;g.addColorStop(o,`rgb(${c},${c+3},${Math.min(255,c+9)})`)});x.fillStyle=g;x.fillRect(0,i*H,w,H+1)}
    for(let i=0;i<1500;i++){const v=rnd()<.5?0:255;x.fillStyle=`rgba(${v},${v},${v},${rnd(.02,.07)})`;x.fillRect(rnd(w),rnd(h),rnd(20,120),1)}
    const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(4,8,16,.62)');g.addColorStop(.35,'rgba(4,8,16,.12)');g.addColorStop(.8,'rgba(4,8,16,0)');g.addColorStop(1,'rgba(4,8,16,.30)');x.fillStyle=g;x.fillRect(0,0,w,h)});sheet.colorSpace=T.SRGBColorSpace;sheet.repeat.set(1/3.8,1/10.2);
  const ribbed=std('#ffffff',{map:sheet,metalness:.45,roughness:.42,envMapIntensity:1.4}),flap=pts=>{
    const poly=k=>{const n=pts.length,c=pts.map((p,i)=>{const a=pts[(i+n-1)%n],b=pts[(i+1)%n],e=[p[0]-a[0],p[1]-a[1]],f=[b[0]-p[0],b[1]-p[1]],le=Math.hypot(...e),lf=Math.hypot(...f),n1=[-e[1]/le,e[0]/le],n2=[-f[1]/lf,f[0]/lf],s=k/(1+n1[0]*n2[0]+n1[1]*n2[1]);return[p[0]+(n1[0]+n2[0])*s,p[1]+(n1[1]+n2[1])*s]});return c};
    const slab=(p,d,z,b)=>{const g=new T.ExtrudeGeometry(new T.Shape(p.map(q=>new T.Vector2(...q))),{depth:d,bevelEnabled:!!b,bevelSize:b,bevelThickness:b,bevelSegments:3});g.translate(0,0,z);return g};
    const L=pts[3][1]-pts[0][1],inner=poly(.24);
    return{L,dark:merge([[slab(poly(.06),.26,-.13,.07)]]),steel:merge([[slab(inner,.03,.20,0)]])}};
  const flaps=[];for(const[pts,x,y,lean]of[[[[.25,-.15],[3.28,-1.18],[3.76,1.17],[.25,7.5]],4.12,38.4,.20],[[[.25,-.1],[3.3,-.1],[3.3,5.4],[.25,10]],4.55,2.7,0]]){const F=flap(pts);
    for(const s of[-1,1]){const side=new T.Group();side.position.set(s*x,y,0);side.rotation.z=s*lean;ship.add(side);
      // the fairing that covers the hinge, and the hinge itself
      const fair=new T.SphereGeometry(1,24,24);fair.scale(.42,F.L*.60,.52);mesh(fair,tile,[-s*.12,F.L*.50,0],side);mesh(cyl(.20,.20,F.L*.96,16),dark,[s*.18,F.L*.5,0],side);
      const turn=new T.Group();side.add(turn);turn.position.x=s*.18;for(const[g,mt]of[[F.dark,tile],[F.steel,ribbed]]){let k=g;if(s<0){k=g.clone();k.scale(-1,1,1);const i=k.index;if(i){for(let j=0;j<i.count;j+=3){const a=i.getX(j);i.setX(j,i.getX(j+1));i.setX(j+1,a)}}else for(const a of Object.values(k.attributes))for(let j=0;j<a.count;j+=3)for(let c=0;c<a.itemSize;c++){const v=a.getComponent(j,c);a.setComponent(j,c,a.getComponent(j+1,c));a.setComponent(j+1,c,v)}}mesh(k,mt,null,turn)}
      flaps.push([turn,s])}}
  // engines
  const bell=(r,h)=>new T.LatheGeometry([[.28,1],[.34,.85],[.55,.6],[.78,.3],[.95,.08],[1,0],[.94,0],[.7,.3],[.3,.8]].map(p=>new T.Vector2(p[0]*r,p[1]*h)),40);
  mesh(cyl(4.3,4.3,.4,48),dark,[0,.6,0],ship);const bm=std('#8b8f95',{metalness:1,roughness:.3,side:T.DoubleSide});
  for(let i=0;i<3;i++){const a=i*2.094+.5;mesh(bell(1.25,3),bm,[Math.cos(a)*2.75,-2.3,Math.sin(a)*2.75],ship);mesh(bell(.68,2),bm,[Math.cos(a+1.05)*1.25,-1.5,Math.sin(a+1.05)*1.25],ship)}
  // landing-style lamps and a soft running light, no markings of any kind
  const runner=lights([{a:[0,49.7,.9],c:[.6,3,1],s:1.1,k:.6},{a:[4.7,12,.6],c:[3,.5,.3],s:1.1,k:.6,p:.5}],ship);

  // ---- satellites
  const cell=canvas(512,256,(x,w,h)=>{x.fillStyle='#0a1428';x.fillRect(0,0,w,h);for(let i=0;i<16;i++)for(let j=0;j<6;j++){const v=rnd();x.fillStyle=`rgb(${22+v*14},${38+v*20},${70+v*36})`;x.fillRect(i*w/16+2,j*h/6+2,w/16-4,h/6-4)}});cell.colorSpace=T.SRGBColorSpace;
  const sat=new T.Group(),pan=new T.MeshStandardMaterial({map:cell,metalness:.6,roughness:.6,envMapIntensity:.6,emissive:'#a9bce6',emissiveMap:cell,emissiveIntensity:1.5}),bus=std('#dfe3e8',{metalness:.7,roughness:.5,envMapIntensity:.7,emissive:'#5a6068',emissiveIntensity:.5}),gold=std('#c99a4a',{metalness:1,roughness:.32});
  const SATS=3,geoBus=merge([[box(4.1,.24,2.7)],[box(3.7,.1,.5),[0,-.17,.7]],[box(3.7,.1,.5),[0,-.17,-.1]],[box(.5,.4,.5),[1.5,.3,-.9]],[cyl(.32,.2,.3,20),[-1.4,.27,-.8]],[cyl(.32,.2,.3,20),[-.5,.27,-.8]],[box(.12,.12,1.2),[0,0,-1.9]],[box(.12,.12,1.2),[0,0,1.9]]]);
  const geoPan=merge([[box(3.7,.05,8.2),[0,.05,6.6]],[box(3.7,.05,8.2),[0,.05,-6.6]]]);
  const geoFoil=merge([[box(1.2,.3,1.2),[.6,.25,.5]],[cyl(.09,.09,.9,10),[-1.7,.5,.9]]]);
  const iB=new T.InstancedMesh(geoBus,bus,SATS),iP=new T.InstancedMesh(geoPan,pan,SATS),iF=new T.InstancedMesh(geoFoil,gold,SATS);for(const i of[iB,iP,iF]){i.frustumCulled=false;near.add(i)}
  const beacons=lights(Array.from({length:SATS},(_,i)=>({a:[0,0,0],c:[2.4,2.8,3.4],s:1.5})),near);

  // light: a hard sun, blue earthshine from below
  const env=new T.Scene();{const e=(c,p,s)=>{const m=mesh(new T.SphereGeometry(1,24,16),new T.MeshBasicMaterial({color:new T.Color(...c)}),p,env);m.scale.set(...s)};env.background=new T.Color(.003,.005,.010);
    const gm=new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;void main(){float y=v.y+.28;vec3 c=vec3(.004,.007,.014);c+=vec3(.05,.10,.20)*smoothstep(0.,-.35,y);c+=vec3(.35,.72,1.5)*exp(-abs(y)*22.)*(.35+1.8*pow(max(dot(normalize(v.xz),normalize(vec2(-.36,-.93))),0.),3.));gl_FragColor=vec4(c,1.);}`});
    mesh(new T.SphereGeometry(50,64,48),gm,null,env);e([60,46,34],[-14,-4,-34],[3,3,3]);e([2.6,3,3.8],[-30,14,14],[9,9,9]);e([1.1,1.0,1.2],[26,20,20],[8,8,8])}
  near.userData.env=env;
  const key=new T.DirectionalLight('#ffd9b0',3.4);near.add(key,key.target);const fill=new T.DirectionalLight('#c4d6f5',1.05);fill.position.set(-30,35,80);near.add(fill,fill.target);near.add(new T.HemisphereLight('#0a1020','#29507e',1.1));

  // ---- the camera. Orbit first, then a fall to Singapore.
  const q=new T.Quaternion(),basis=new T.Matrix4(),frame=new T.Quaternion(),look=new T.Matrix4(),tmp=V(),up=V(),e=new T.Euler();
  // t, latitude, longitude, altitude in km, yaw, pitch, roll
  const orbit=path([[0,-10.5,101.2,550,-.07,-.27,.06],[.3,-8.8,101.8,535,-.02,-.34,.05],[.55,-5.6,102.6,470,.02,-.52,0],[.78,-2.2,103.35,300,0,-.92,0],[1,.55,103.79,60,0,-1.25,0]]);
  // the camera beside the ship, in metres
  const beside=path([[0,-3,6,74],[.3,3,10,60],[.55,16,26,42],[.75,42,64,16],[1,80,140,-40]]);
  const LINE=[[-36,-7,-42],[-98,-12,-128],[-205,-22,-262]],TALL=[[-24,2,-128],[-66,6,-262],[-126,12,-400]],bp=beacons.geometry.attributes;
  const sx=V(),sy=V(),sz=V(),m4=new T.Matrix4(),dq=new T.Quaternion();
  return {earth,near,camE,camN,frame(t,asp,fov,tall){
    const [,la,lo,alt,yaw,pitch,roll]=orbit(t);
    const p=at(la,lo,R+alt);up.copy(p).normalize();const north=V(0,1,0).addScaledVector(up,-up.y).normalize(),east=V().crossVectors(north,up);
    basis.makeBasis(east,up,north.clone().negate());frame.setFromRotationMatrix(basis);
    e.set(pitch,-yaw,roll,'YXZ');q.setFromEuler(e);
    camE.position.copy(p);camE.quaternion.copy(frame).multiply(q);
    const [,x,y,z]=beside(t),T1=time.value;
    camN.position.set(tall?x*.4+10:x,y+Math.sin(T1*.22)*.5,z*(tall?1.5:1)+Math.sin(T1*.17)*.8);camN.quaternion.copy(q);
    for(const c of[camE,camN]){c.fov=fov;c.aspect=asp;c.updateProjectionMatrix();c.updateMatrixWorld()}
    near.userData.sky.quaternion.copy(frame).invert();near.userData.sky.position.copy(camN.position);
    const sl=sunE.clone().applyQuaternion(frame.clone().invert());near.userData.sun.position.copy(camN.position).addScaledVector(sl,3300);
    near.userData.sun.visible=camE.position.clone().addScaledVector(sunE,-camE.position.dot(sunE)).length()>R*1.002;
    key.position.copy(sl).multiplyScalar(100);
    // the ship hangs to the right of the headline, nose towards the horizon
    sy.set(-.66,.14+Math.sin(T1*.13)*.012,-.80).normalize();flaps.forEach(([f,s],i)=>f.rotation.y=-s*(.10+.07*Math.sin(T1*.45+i*1.3)));
    sz.set(-.30,.42,.86).addScaledVector(sy,-sz.dot(sy)).normalize();sx.crossVectors(sy,sz);ship.quaternion.setFromRotationMatrix(m4.makeBasis(sx,sy,sz));ship.position.set(37,-8,8);
    // three satellites fly in line, far beyond the ship and never near it
    for(let i=0;i<SATS;i++){const[a,b,c]=(tall?TALL:LINE)[i];tmp.set(a+Math.sin(T1*.05+i)*1.2,b+Math.sin(T1*.07+i*2.1)*.5,c);
      dq.setFromEuler(e.set(.62+.05*Math.sin(i*5+T1*.11),.95+.06*Math.sin(i*2.3+T1*.08),.10,'YXZ'));m4.compose(tmp,dq,sx.set(1,1,1));
      iB.setMatrixAt(i,m4);iF.setMatrixAt(i,m4);iP.setMatrixAt(i,m4);bp.position.setXYZ(i,tmp.x,tmp.y,tmp.z);bp.aB.setXYZ(i,tmp.x,tmp.y,tmp.z)}
    iB.instanceMatrix.needsUpdate=iP.instanceMatrix.needsUpdate=iF.instanceMatrix.needsUpdate=bp.position.needsUpdate=bp.aB.needsUpdate=true;
    ship.visible=iB.visible=iP.visible=iF.visible=beacons.visible=t<.82;return alt*1000}};
}

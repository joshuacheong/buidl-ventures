import {T,V,lerp,clamp,part,rnd,time,SKY,HAZE,HAZEGLSL,std,mesh,box,cyl,place,turn,inst,merge,tube,lights,path} from './common.js';
// Marina Bay, Singapore, at dusk. One unit is one metre. x is east, z is south, and the
// origin is the middle of the bay. Landmarks stand where they stand in the real city.
export const HERO={x:-560,z:120,w:44,d:44,h:236,floor:96,face:-538};
const COAST=[[-14000,-2600],[-6000,-3000],[-3500,-2400],[-2700,-2300],[-1700,-2100],[-1100,-1900],[-400,-1800],[400,-1750],[1000,-1500],[1560,-800],[1560,-600],[1260,-160],[1000,70],[760,180],[500,215],[330,200],[262,120],[240,-100],[200,-350],[120,-500],[-130,-560],[-330,-480],[-405,-300],[-388,-100],[-360,40],[-430,95],[-690,150],[-900,60],[-905,98],[-690,192],[-420,140],[-335,185],[-300,330],[-150,350],[0,365],[180,400],[330,420],[430,395],[620,310],[900,235],[1230,235],[1480,480],[1560,1000],[1480,1650],[1700,1900],[2100,1800],[2250,1500],[2100,900],[1950,300],[1820,-560],[2500,-700],[4000,-150],[7000,700],[14000,2300],[14000,14000],[-14000,14000]];
const inside=(x,n)=>{let c=false;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const[a,b]=COAST[i],[d,e]=COAST[j];if(b>n!==e>n&&x<(d-a)*(n-b)/(e-b)+a)c=!c}return c};
const shore=(x,n)=>{let m=1e9;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const[a,b]=COAST[j],[d,e]=COAST[i],dx=d-a,dy=e-b,t=clamp(((x-a)*dx+(n-b)*dy)/(dx*dx+dy*dy));m=Math.min(m,Math.hypot(x-a-t*dx,n-b-t*dy))}return m};
const GRID=.32,CELL=118;
const C=Math.cos(GRID),S=Math.sin(GRID);

const WIN=/*glsl*/`
uniform float uT;varying vec3 vW,vN,vV;flat varying vec4 vS;
vec3 lamp(float r){return r<.62?vec3(1.,.66,.36):r<.9?vec3(1.,.86,.66):vec3(.66,.82,1.);}
vec3 facade(vec3 n,vec3 vd){
  vec3 t=normalize(cross(vec3(0,1,0),n));float u=dot(vW,t),h=vW.y,st=vS.y;
  vec2 cs=st<.5?vec2(3.1,3.9):st<1.5?vec2(3.3,2.9):st<2.5?vec2(9.,4.1):st<3.5?vec2(5.6,4.3):vec2(4.2,3.4);
  vec2 q=vec2(u,h)/cs,id=floor(q),f=fract(q),w=max(fwidth(q),1e-4);
  vec4 e=st<.5?vec4(.07,.93,.2,.92):st<1.5?vec4(.24,.76,.28,.78):st<2.5?vec4(.015,.985,.30,.86):st<3.5?vec4(.03,.97,.10,.94):vec4(.10,.90,.26,.84);
  vec2 a=smoothstep(e.xz-w,e.xz+w,f)*(1.-smoothstep(e.yw-w,e.yw+w,f));float mk=a.x*a.y;
  float k=1.-smoothstep(.28,.75,max(w.x,w.y));
  float r=hash(id+vS.x*91.7),fl=hash(vec2(id.y,vS.x*37.)),r2=hash(id*1.7+vS.x*13.),lit=vS.z;
  float on=step(1.-lit,r*.62+fl*.38);vec3 lc=lamp(fract(r2*7.3+vS.w));
  vec3 ref=reflect(-vd,n);float fr=.06+.94*pow(1.-max(dot(vd,n),0.),5.);
  vec3 glass=skyCol(vec3(ref.x,abs(ref.y)+.02,ref.z))*(fr*.8+(st<.5||st>2.5?.16:.04));
  vec3 wall=st<.5?vec3(.040,.050,.066):st<1.5?vec3(.24,.225,.215):st<2.5?vec3(.085,.09,.10):st<3.5?vec3(.030,.036,.046):vec3(.20,.18,.16);
  vec3 amb=mix(vec3(.055,.08,.16),vec3(.62,.30,.19),pow(max(dot(n,SUN),0.),1.))*(.35+.65*smoothstep(0.,60.,h));
  vec3 c=wall*amb*1.6+glass*mix(.75,mk,k);
  vec3 room=lc*(.35+1.25*r2)*(.55+.6*f.y);
  if(st>2.5&&st<3.5&&w.x<.12){ // look into the rooms of the tower we fly towards
    vec3 rd=vec3(dot(-vd,t),-vd.y,max(dot(vd,n),.05)),sz=vec3(cs,8.);vec3 p=vec3(f*cs,0.);
    vec3 tt=(step(0.,rd)*sz-p)/rd;float m=min(tt.x,min(tt.y,tt.z));vec3 h3=p+rd*m;
    vec3 rc=lc*(.24+.3*r2);if(m==tt.y&&rd.y>0.)rc=lc*(.35+5.*step(abs(fract(h3.z/2.6)-.5),.07)*step(.5,h3.x)*step(h3.x,sz.x-.5));else if(m==tt.y)rc*=.42;else if(m==tt.x)rc*=.62;
    else{float d=step(h3.y,1.1+.5*hash(vec2(floor(h3.x*1.4),id.x)))*step(.35,hash(vec2(floor(h3.x*1.4),id.y+id.x)));rc=mix(rc,rc*.18,d);}
    room=mix(rc*(1.15-h3.z/14.),room*.6,smoothstep(.06,.12,w.x));}
  // far away, whole groups of windows share one brightness, which keeps the sparkle without the shimmer
  float lv=exp2(max(0.,floor(log2(max(w.x,w.y)*2.6))));vec2 g=floor(q/lv);float rg=hash(g+vS.x*57.);vec3 avg=lamp(rg)*lit*(.06+1.15*rg*rg*rg)*mix(.9,.45,clamp(lv/16.,0.,1.));
  c+=mix(avg,room*on*mk,k)*(st>.5&&st<1.5?.62:1.);
  return c;}
void shade(){vec3 n=normalize(vN);float d=length(vV);vec3 vd=-vV/d;vec3 c;
  if(abs(n.y)>.6){c=vec3(.03,.036,.05)+vec3(.05,.03,.03)*hash(floor(vW.xz/4.));c*=n.y>0.?1.:.4;}else c=facade(n,vd);
  c=haze(c,vV);gl_FragColor=vec4(c,1.);}`;
const bldMat=(o={})=>new T.ShaderMaterial({uniforms:{uT:time,uS:{value:new T.Vector4(...(o.s||[.3,0,.4,0]))},...(o.u||{})},side:o.side||T.FrontSide,
  vertexShader:`varying vec3 vW,vN,vV;flat varying vec4 vS;uniform vec4 uS;
    #ifdef USE_INSTANCING
    attribute vec4 aS;
    #endif
    void main(){vec4 p=vec4(position,1.);vec3 n=normal;vS=uS;
    #ifdef USE_INSTANCING
    p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vS=aS;
    #endif
    vW=p.xyz;vN=normalize(n);vec4 w=modelMatrix*p;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:SKY+HAZEGLSL+WIN+'void main(){'+(o.cut||'')+'shade();}'});

export function makeCity(){
  const scene=new T.Scene(),W=new T.Group(),U=new T.Group();scene.add(W,U);scene.fog=new T.FogExp2(0,HAZE);
  W.matrixAutoUpdate=false;
  scene.add(new T.HemisphereLight('#7d98d8','#3a2a2c',.85));const sun=new T.DirectionalLight('#ff9a5c',2.0);sun.position.set(-98,14,20);scene.add(sun);
  // sky
  const dome=mesh(new T.SphereGeometry(15000,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uT:time},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:SKY+`uniform float uT;varying vec3 v;void main(){vec3 d=normalize(v);vec3 c=skyCol(d);
      if(d.y>.004){vec2 p=d.xz/(d.y+.09);float n=fbm(p*vec2(.55,1.5)+vec2(uT*.004,2.)),m=smoothstep(.46,.80,n)*smoothstep(.0,.07,d.y)*(1.-smoothstep(.35,.8,d.y));
        float w=pow(max(dot(normalize(d.xz),normalize(SUN.xz)),0.),2.);c=mix(c,mix(vec3(.05,.07,.14),vec3(1.05,.36,.20),w*exp(-d.y*3.2)),m*.72);
        c+=vec3(.7,.8,1.)*step(.9985,hash(floor(d.xz/(d.y+.3)*260.)))*smoothstep(.25,.7,d.y)*.35;}
      gl_FragColor=vec4(c,1.);}`}),null,U);dome.renderOrder=-10;

  // ---- ground
  const sh=new T.Shape(COAST.map(p=>new T.Vector2(...p))),gg=new T.ExtrudeGeometry(sh,{depth:3,bevelEnabled:false});gg.rotateX(-Math.PI/2);
  const ground=new T.ShaderMaterial({uniforms:{uT:time},vertexShader:'varying vec3 vW,vV,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=position;vN=normal;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:SKY+HAZEGLSL+`uniform float uT;varying vec3 vW,vV,vN;
      float road(vec2 p,float cell,float wd,out float along){vec2 q=p/cell,f=abs(fract(q)-.5)*cell,w=fwidth(p)+.01;vec2 l=1.-smoothstep(wd-w,wd+w,cell*.5-f);along=l.x>l.y?p.y:p.x;return max(l.x,l.y)*min(1.,wd*2./max(w.x,w.y));}
      void main(){vec2 p=vW.xz;float n=fbm(p*.012),park=smoothstep(60.,20.,abs(p.x-830.)-330.)*smoothstep(60.,20.,abs(p.y-420.)-430.);
      vec3 c=mix(vec3(.030,.034,.042),vec3(.016,.030,.020),smoothstep(.42,.62,n+park));
      vec2 g=mat2(${C.toFixed(4)},${S.toFixed(4)},${(-S).toFixed(4)},${C.toFixed(4)})*p;float a,b;float r=road(g,${CELL}.,5.,a),big=road(g+37.,${CELL*5}.,8.,b);
      r*=1.-park;c=mix(c,vec3(.035),r);
      float far=clamp(length(vV)/2600.,0.,1.);
      float la=exp(-pow((fract(a/28.)-.5)*28./5.,2.));c+=vec3(1.,.60,.28)*r*mix(la*.8+.05,.17,far);
      c+=vec3(1.,.56,.24)*big*(.12+.16*far)*(1.-park);
      if(vN.y<.5)c=vec3(.10,.085,.08);gl_FragColor=vec4(haze(c,vV),1.);}`});
  mesh(gg,ground,null,W);

  // ---- water. The city is drawn once more upside down, and the waves break that picture up.
  const refl={value:null},res={value:new T.Vector2(1,1)};
  const water=mesh(new T.PlaneGeometry(30000,30000).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{uT:time,tR:refl,uR:res,uK:{value:1}},vertexShader:'varying vec3 vW,vV;void main(){vW=position;vV=vW-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader:SKY+HAZEGLSL+`uniform sampler2D tR;uniform vec2 uR;uniform float uT,uK;varying vec3 vW,vV;
      vec2 wave(vec2 p,float s){float e=.35;float a=vnoise(p*s+uT*.35),b=vnoise((p+vec2(e,0))*s+uT*.35),c=vnoise((p+vec2(0,e))*s+uT*.35);return vec2(b-a,c-a)/e;}
      void main(){float d=length(vV);vec3 v=-vV/d;vec2 p=vW.xz;float fd=1./(1.+d*.0035);
      vec2 g=wave(p,.045)*.9+wave(p*vec2(1.,1.4)+40.,.17)*.55*fd+wave(p+9.,.6)*.28*fd*fd;
      vec3 n=normalize(vec3(-g.x,1.,-g.y)*vec3(.55,1.,.55));float fr=.025+.975*pow(1.-max(dot(n,v),0.),5.);
      vec3 r=reflect(-v,n);r.y=abs(r.y)+.01;vec3 sky=skyCol(normalize(r));
      vec2 uv=gl_FragCoord.xy/uR;vec2 k=g*vec2(.05,.11)*(.35+.65*fd);vec4 m=vec4(0);
      for(int i=0;i<4;i++){float o=float(i)-1.5;m+=texture2D(tR,uv+k*(1.+o*.35)+vec2(0.,o*.012*fd));}m*=.25*uK;
      vec3 c=mix(vec3(.006,.018,.030),sky*(1.-clamp(m.a,0.,1.))+m.rgb,clamp(fr*1.25+.16,0.,1.));
      gl_FragColor=vec4(haze(c,vV),1.);}`}),[0,0,0],U);

  // ---- buildings
  const B=[],add=(x,n,w,d,h,st,lit,rot=GRID,y=2,seed=rnd())=>B.push([[x,y,-n],[w,h,d],rot,[seed,st,lit,rnd(-.2,.2)]]);
  const roofs=[],trees=[],L=[];
  // the towers people know, by position
  const tower=(x,n,w,d,h,st=0,lit=.42,top)=>{add(x,n,w,d,h,st,lit);if(top==='step'){add(x,n,w*.72,d*.72,h*1.1,st,lit*.8);add(x,n,w*.4,d*.4,h*1.17,st,.2)}if(top==='turn'){add(x,n,w*.92,d*.92,h*1.0,st,lit,GRID+.785);add(x,n,w*.66,d*.66,h*1.1,st,lit)}
    roofs.push({a:[x,h*(top?1.17:1)+7,-n],c:[5,.35,.2],s:3.2,k:.45})};
  tower(-755,-55,42,42,250,0,.5,'turn');tower(-800,-20,36,36,150,0,.4,'turn');       // UOB Plaza
  tower(-705,-215,40,34,252,0,.44);tower(-745,-250,34,26,212,2,.5);                     // One Raffles Place
  tower(-690,-330,44,44,250,2,.46,'turn');                                               // Republic Plaza
  tower(-905,-100,52,26,198,1,.55);                                                      // OCBC Centre
  tower(-830,-190,40,40,252,2,.5);                                                       // CapitaSpring
  tower(-395,-650,52,38,236,2,.6);tower(-330,-720,50,38,232,2,.55);tower(-440,-740,54,40,184,2,.6); // Marina Bay Financial Centre
  tower(-505,-585,46,26,245,4,.5,'step');tower(-560,-620,34,24,214,4,.5);                // The Sail
  tower(-610,-520,40,40,240,0,.55);tower(-655,-590,38,38,168,0,.5);                     // One Raffles Quay
  tower(-1320,-1020,52,44,284,2,.5,'step');tower(-980,-560,40,40,232,0,.42,'step');tower(-1080,-420,38,36,220,2,.4);tower(-880,-420,40,34,234,0,.46);tower(-660,-440,40,36,206,2,.52);tower(-560,-360,38,38,190,0,.5);
  add(-486,32,52,86,34,4,.78,.12);add(-486,32,30,60,42,4,.6,.12);                        // Fullerton Hotel
  for(const[x,n,h]of[[60,640,170],[150,700,184],[245,655,170],[120,800,184],[215,790,172]])tower(x,n,40,32,h,0,.5);
  for(const[x,n,h,w]of[[330,560,96,70],[430,600,86,80],[520,520,82,70],[-70,560,80,64],[-330,620,226,38],[-420,560,120,44],[-560,560,70,90],[-640,360,38,90]])add(x,n,w,44,h,h>200?0:4,.55);
  add(-200,-880,60,60,152,0,.5);add(-120,-930,60,60,152,0,.5);
  const v0=()=>rnd();
  const taken=[[HERO.x,-HERO.z,62],[-486,32,70]].concat(B.map(b=>[b[0][0],-b[0][2],Math.max(b[1][0],b[1][2])*.8]));
  for(let i=-62;i<62;i++)for(let j=-22;j<62;j++)for(let k=0;k<4;k++){
    const gx=(i+.5)*CELL+(k%2?27:-27),gz=-(j+.5)*CELL+(k>1?27:-27),x=C*gx+S*gz,z=-S*gx+C*gz,n=-z;
    if(x<-6500||x>6800||n>6500||!inside(x,n)||shore(x,n)<48)continue;
    if(x>-170&&x<1600&&n<230&&!(n<-620&&x<380&&v0()<.6))continue;if(x>-620&&x<-300&&n>-440&&n<330)continue;if(taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]+26))continue;
    if(x>1400&&x<2400&&n>1500&&n<2500)continue;
    const cbd=Math.exp(-(((x+800)/420)**2)-(((n+420)/520)**2)),orch=Math.exp(-(((x+1900)/700)**2)-(((n-1900)/420)**2)),far=Math.hypot(x,n),v=rnd();
    if(cbd>.16){const h=30+cbd*rnd(50,205);add(x,n,rnd(26,42),rnd(26,42),h,v<.5?0:v<.8?2:4,rnd(.3,.6));if(h>140&&rnd()<.5)add(x,n,20,20,h+rnd(8,22),0,.2);continue}
    if(orch>.25&&v<.7){add(x,n,rnd(28,44),rnd(28,44),rnd(50,150),v<.35?4:0,.5);continue}
    if(far<1700&&n>150){if(v<.8)add(x,n,rnd(30,46),rnd(20,40),rnd(12,46),4,.5);continue}
    if(v<.33){if(k%2)continue;add(x+S*0,n,rnd(74,104),13,rnd(34,62),1,.40,GRID+(rnd()<.35?1.571:0))}
    else if(v<.42)add(x,n,rnd(20,30),rnd(20,30),rnd(70,130),1,.42);
    else if(v<.80)add(x,n,rnd(22,46),rnd(16,40),rnd(9,24),4,.38);
    else for(let q=0;q<3;q++)trees.push([x+rnd(-26,26),n+rnd(-26,26),rnd(6,12)]);
  }
  {const g=box(1,1,1);g.translate(0,.5,0);const o=new T.InstancedMesh(g,bldMat(),B.length),a=new Float32Array(B.length*4);B.forEach((b,i)=>{place(o,i,b[0],b[1],turn(b[2]));a.set(b[3],i*4)});g.setAttribute('aS',new T.InstancedBufferAttribute(a,4));o.frustumCulled=false;W.add(o)}

  // the tower at the end of the flight, with its robot floor cut open
  {const H=HERO,g=box(H.d,H.h,H.w);const cut=`if(vW.x>${H.face-1}.&&abs(vW.z-${H.z}.)<17.&&vW.y>${H.floor}.&&vW.y<${H.floor+8.6})discard;if(vW.x<${H.face-1}.&&vW.y>1e5)discard;`;
   mesh(g,bldMat({s:[.37,3,.66,0],cut,side:T.FrontSide}),[0,0,0],W).geometry.translate(H.x,H.h/2+2,H.z);
   const fin=std('#8f9aa8',{metalness:.6,roughness:.55}),F=[];for(const z of[-22,-17.2,17.2,22])F.push([box(1.1,H.h+7,.8),[H.face+.3,H.h/2+4,H.z+z]]);for(let i=0;i<5;i++)F.push([box(.7,.7,44),[H.face+.2,H.floor-.5+(i-2)*47,H.z]]);F.push([box(46,1.2,46),[H.x,H.h+8,H.z]]);mesh(merge(F),fin,null,W);
   mesh(box(.3,.5,44.5),new T.MeshBasicMaterial({color:new T.Color(4,3.4,2.6),fog:false}),[H.face+1,H.h+6.6,H.z],W);mesh(box(.3,.22,34),new T.MeshBasicMaterial({color:new T.Color(3,3.4,4.2),fog:false}),[H.face+.8,H.floor-.35,H.z],W);
   roofs.push({a:[H.x,H.h+16,H.z],c:[6,.4,.2],s:3.4,k:.45})}

  // ---- Marina Bay Sands: three splayed towers under one long deck
  const white=std('#dfe3ea',{roughness:.55}),glow=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)}),warm=glow(3.4,2.2,1.2);
  const mbs=new T.Group();W.add(mbs);const ma=.21,mx=350,mn=-290;                          // axis leans east of north
  const along=(s,o=0)=>[mx+Math.sin(ma)*s+Math.cos(ma)*o,mn+Math.cos(ma)*s-Math.sin(ma)*o];
  const leg=(side)=>{const sp=new T.Shape(),N=16,a=[],b=[];for(let i=0;i<=N;i++){const t=i/N,y=t*194,c=side>0?4+25*Math.pow(1-t,1.9):-4-7*Math.pow(1-t,1.5);a.push([c-7.5,y]);b.push([c+7.5,y])}[...a,...b.reverse()].forEach((p,i)=>i?sp.lineTo(...p):sp.moveTo(...p));return new T.ExtrudeGeometry(sp,{depth:66,bevelEnabled:false})};
  const legs=[leg(1),leg(-1)],mM=bldMat({s:[.61,4,.62,.1]}),q=new T.Quaternion();
  for(const s of[-122,0,122])for(const g0 of legs){const g=g0.clone();g.translate(0,0,-33);g.rotateY(-ma);const[x,n]=along(s);g.translate(x,2,-n);mesh(g,mM,null,mbs)}
  {const sp=new T.Shape(),N=40,w=u=>19.5*Math.pow(Math.max(0,1-Math.pow(Math.abs(u),4.5)),.55);for(let i=0;i<=N;i++){const u=-1+2*i/N;i?sp.lineTo(w(u)+6*(1-u*u),u*170):sp.moveTo(w(u)+6*(1-u*u),u*170)}for(let i=N;i>=0;i--){const u=-1+2*i/N;sp.lineTo(-w(u)+6*(1-u*u),u*170)}
   const deck=(d,y,m,k=1)=>{const g=new T.ExtrudeGeometry(sp,{depth:d,bevelEnabled:k===1,bevelSize:1.5,bevelThickness:2,bevelSegments:3});g.scale(k,1,1);g.rotateX(-Math.PI/2);g.rotateY(-ma);const[x,n]=along(16);g.translate(x-4,y,-n);return mesh(g,m,null,mbs)};
   deck(6,200,white);deck(.5,198.9,glow(1.6,1.15,.75),.84);deck(.3,208.2,std('#3b2f28'),.95);
   const pool=box(4,.4,146),[px,pn]=along(10,-15);mesh(pool,glow(.5,2.2,2.8),[px,208.7,-pn],mbs,[0,-ma,0]);
   for(let i=0;i<90;i++){const s=rnd(-140,178),[x,n]=along(s,rnd(-4,12));trees.push([x,n,rnd(3,5),208])}
   for(const[s,l]of[[150,16],[-120,22],[40,14]]){const[x,n]=along(s,4);mesh(box(12,5,l),new T.MeshStandardMaterial({color:'#c9b8a6',emissive:'#ffb26b',emissiveIntensity:1.1}),[x,211,-n],mbs,[0,-ma,0])}
   for(let i=0;i<=64;i++){const u=-1+2*i/64;for(const e of[-1,1]){const[x,n]=along(16+u*170,-4+e*(w(u)+1.6)+6*(1-u*u));L.push({a:[x,204,-n],c:[2.2,1.6,1],s:1.6})}}}
  // the podium and its long glass roofs
  {const G=[];for(const[s,w]of[[-110,86],[-8,86],[94,86]]){const[x,n]=along(s,-78);const g=new T.CylinderGeometry(34,34,w,40,1,false,-.95,1.9);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);G.push([g,[x,-9,-n],[0,-ma,0]])}
   mesh(merge(G),new T.MeshStandardMaterial({color:'#c4ccd6',emissive:'#ffb873',emissiveIntensity:.42,roughness:.35}),null,mbs)}

  // ---- ArtScience Museum: ten white petals
  {const G=[],P=10;for(let k=0;k<P;k++){const a=k/P*6.283+.3,H=20+26*Math.pow(.5+.5*Math.cos(a-2.4),1.3),N=18,M=12,pos=[],idx=[];
     for(let i=0;i<=N;i++){const t=i/N,r=4+37*Math.pow(t,.85),y=7+H*Math.pow(t,1.8),w=3.6+9.6*Math.pow(t,.7),dp=2+7*Math.sin(Math.min(1,t*1.15)*2.4);for(let j=0;j<=M;j++){const f=j/M*Math.PI,cx=Math.cos(f)*w,cy=-Math.sin(f)*dp;pos.push(Math.cos(a)*(r-cy*.55)-Math.sin(a)*cx,y+cy,Math.sin(a)*(r-cy*.55)+Math.cos(a)*cx)}}
     for(let i=0;i<N;i++){for(let j=0;j<M;j++){const p=i*(M+1)+j;idx.push(p,p+1,p+M+1,p+1,p+M+2,p+M+1)}const p=i*(M+1);idx.push(p,p+M+1,p+M,p+M,p+M+1,p+2*M+1)}
     const c=pos.length/3;pos.push(...[0,1,2].map(q=>(pos[(N*(M+1))*3+q]+pos[(N*(M+1)+M)*3+q])/2));for(let j=0;j<M;j++)idx.push(N*(M+1)+j,N*(M+1)+j+1,c);
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();G.push([g])}
   mesh(merge(G),new T.MeshStandardMaterial({color:'#f3f1ee',roughness:.5,side:T.DoubleSide,emissive:'#8f8a94',emissiveIntensity:.40}),[196,3,-22],W);mesh(cyl(24,28,3,48),std('#7a7f88'),[196,3.5,-22],W);mesh(new T.RingGeometry(32,46,60),glow(.015,.09,.14),[196,3.3,-22],W,[-1.571,0,0])
   for(let k=0;k<30;k++){const a=k/30*6.283;L.push({a:[196+Math.cos(a)*30,5,-22+Math.sin(a)*30],c:[2.4,1.4,2.2],s:4})}}

  // ---- Esplanade: two spiked domes
  {const sp=[],D=[[-215,430,48,31,34,.5],[-140,450,40,27,30,-.35]],gd=new T.SphereGeometry(1,48,20,0,6.283,0,1.571);
   for(const[x,n,a,h,b,r]of D){const m=mesh(gd,new T.MeshStandardMaterial({color:'#5d6470',metalness:.5,roughness:.35,emissive:'#ff9d4d',emissiveIntensity:.55}),[x,3,-n],W,[0,r,0]);m.scale.set(a,h,b);
     for(let i=1;i<17;i++){const f=i/17*1.5,c=Math.round(46*Math.sin(f)+4);for(let j=0;j<c;j++){const g=(j+(i%2)*.5)/c*6.283,p=V(Math.sin(f)*Math.cos(g)*a,Math.cos(f)*h,Math.sin(f)*Math.sin(g)*b),nr=V(p.x/a/a,p.y/h/h,p.z/b/b).normalize();p.addScaledVector(nr,1).applyAxisAngle(V(0,1,0),r);nr.applyAxisAngle(V(0,1,0),r);sp.push([[p.x+x,p.y+3,p.z-n],[1.9,3.4,1.1],new T.Quaternion().setFromUnitVectors(V(0,1,0),nr.add(V(0,-.35,0)).normalize())])}}}
   inst(new T.ConeGeometry(1,1,4),std('#e9dcc4',{metalness:.55,roughness:.35,emissive:'#6b4a26',emissiveIntensity:.5}),sp,W)}

  // ---- Singapore Flyer
  const fly=new T.Group();fly.position.set(640,92,-352);fly.rotation.y=.62;W.add(fly);const wheel=new T.Group();fly.add(wheel);
  {const m=std('#e6ebf2',{emissive:'#3b55c8',emissiveIntensity:.9});for(const z of[-3.2,3.2])mesh(new T.TorusGeometry(75,.7,8,160),m,[0,0,z],wheel);mesh(new T.TorusGeometry(71.5,.35,6,160),m,null,wheel);
   const sp=[];for(let i=0;i<56;i++){const a=i/56*6.283;sp.push([cyl(.13,.13,74,4),[Math.cos(a)*37,Math.sin(a)*37,0],[0,0,a+1.571]])}mesh(merge(sp),std('#aab4cc',{emissive:'#2a3a8a',emissiveIntensity:.7}),null,wheel);
   const pod=[];for(let i=0;i<28;i++){const a=i/28*6.283;pod.push([[Math.cos(a)*79.5,Math.sin(a)*79.5,0],[2.1,2.1,3.6]]);L.push({a:[0,0,0],c:[0,0,0],s:.1})}inst(new T.SphereGeometry(1,16,12),new T.MeshStandardMaterial({color:'#dfe8f5',emissive:'#ffd9a0',emissiveIntensity:1.5}),pod,wheel);
   const rl=[];for(let i=0;i<168;i++){const a=i/168*6.283;rl.push({a:[Math.cos(a)*75.5,Math.sin(a)*75.5,0],c:i%6<3?[.5,1.1,4]:[2.6,.7,3.4],s:3})}lights(rl,wheel,{fog:1});
   const lg=std('#d5dbe5');for(const z of[-1,1])for(const x of[-1,1])mesh(tube([[x*34,-90,z*24],[x*16,-42,z*12],[0,0,z*5]],1.5,16,8),lg,null,fly);mesh(cyl(3.4,3.4,14,24),lg,null,fly,[1.571,0,0]);mesh(cyl(40,44,12,40),new T.MeshStandardMaterial({color:'#aab',emissive:'#ffb676',emissiveIntensity:.6}),[0,-84,0],fly)}

  // ---- Gardens by the Bay: Supertrees, skyway and the two glass domes
  {const trunk=new T.LatheGeometry([[2.9,0],[2.1,.12],[1.75,.4],[1.9,.62],[2.7,.78],[4.4,.88]].map(p=>new T.Vector2(p[0],p[1]*42)),20),ribs=[],N=22;
   for(let i=0;i<N;i++){const a=i/N*6.283,c=Math.cos(a),s=Math.sin(a),r=(q,y,tw=0)=>[Math.cos(a+tw)*q,y*42,Math.sin(a+tw)*q];ribs.push([tube([r(2.8,.0),r(2.2,.4),r(3.1,.70),r(6.2,.86),r(11,.965),r(14.5,1)],.11,14,4)]);ribs.push([tube([r(3.1,.70),r(6.2,.86,.14),r(11,.965,.2),r(14.5,1,.14)],.09,9,4)])}
   for(const[q,y]of[[6.2,.862],[9.5,.94],[14.5,1]]){const g=new T.TorusGeometry(q,.1,4,60);g.rotateX(1.571);ribs.push([g,[0,y*42,0]])}
   const T1=[[705,-455,50],[672,-430,42],[738,-482,42],[690,-500,37],[728,-425,37],[655,-470,30],[752,-440,30],[700,-405,30],[668,-515,25],[765,-515,25],[640,-440,25],[718,-530,30],[860,-560,30],[885,-590,25],[905,-545,37],[600,-330,30],[585,-360,25],[620,-300,37]];
   const gr=merge(ribs);
   const li=T1.map(([x,n,h])=>[[x,3,-n],[h/42,h/42,h/42]]);inst(trunk,new T.MeshStandardMaterial({color:'#2b4a33',roughness:.9,emissive:'#6a1f9a',emissiveIntensity:.85}),li,W);
   inst(gr,new T.MeshStandardMaterial({color:'#c88ad8',emissive:'#c23aa8',emissiveIntensity:1.1,roughness:.5}),li,W);
   for(const[x,n,h]of T1){for(let i=0;i<26;i++){const a=i/26*6.283,q=14.4*h/42;L.push({a:[x+Math.cos(a)*q,3+h,-n+Math.sin(a)*q],c:i%2?[3.2,.8,2.6]:[1.1,1.4,4],s:1.5})}L.push({a:[x,8,-n],c:[1.6,.4,1.8],s:26});L.push({a:[x,3+h*.8,-n],c:[.9,.25,1.0],s:22})}
   const sk=[];for(let i=0;i<=14;i++){const a=-.9+i/14*2.5;sk.push([705+Math.cos(a)*34,25,455-Math.sin(a)*34])}mesh(tube(sk,.9,60,6),new T.MeshStandardMaterial({color:'#ffd75a',emissive:'#ffb020',emissiveIntensity:1.2}),null,W);
   for(const[x,n,a,h,b,r,c]of[[815,-150,86,38,48,.5,'#ffc27a'],[950,-250,54,58,38,.75,'#8fd0ff']]){const g=new T.SphereGeometry(1,64,24,0,6.283,0,1.571),p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i);p.setXYZ(i,X+.30*Y*Y,Y,p.getZ(i))}g.computeVertexNormals();
     const G=new T.Group();G.position.set(x,3,-n);G.rotation.y=r;G.scale.set(a,h,b);W.add(G);mesh(g,new T.MeshStandardMaterial({color:'#33434f',metalness:.6,roughness:.16,emissive:c,emissiveIntensity:.34}),null,G);
     const rb=[];for(let i=1;i<20;i++){const u=-1+2*i/20,w=Math.sqrt(1-u*u),pt=[];for(let j=0;j<=16;j++){const f=j/16*Math.PI,Y=Math.sin(f)*w;pt.push([u+.30*Y*Y,Y*1.012,Math.cos(f)*w*1.012])}rb.push([tube(pt,.011,26,4)])}mesh(merge(rb),std('#eef2f6',{emissive:c,emissiveIntensity:.35}),null,G)}
   for(let i=0;i<2300;i++){const x=rnd(420,1480),n=rnd(-1350,150);if(inside(x,n)&&shore(x,n)>14&&Math.hypot(x-815,n+150)>92&&Math.hypot(x-950,n+250)>66&&Math.hypot(x-705,n+455)>26)trees.push([x,n,rnd(4,8)])}
   for(let i=0;i<260;i++){const x=rnd(450,1400),n=rnd(-1100,120);if(inside(x,n)&&shore(x,n)>10)L.push({a:[x,6,-n],c:rnd()<.8?[1.7,1.1,.55]:[.6,1.5,.8],s:3})}}

  // ---- Merlion, its jet, and the Helix Bridge
  {const m=new T.MeshStandardMaterial({color:'#f4f2ec',emissive:'#a08a70',emissiveIntensity:.8,roughness:.6}),g=new T.Group();g.position.set(-326,2,-92);g.rotation.y=.15;W.add(g);
   mesh(merge([[new T.LatheGeometry([[0,0],[3.4,0],[3,1],[2.1,2.2],[2.4,4],[2.3,6],[1.7,7.4],[0,7.6]].map(p=>new T.Vector2(...p)),24)],[new T.SphereGeometry(1.9,24,18),[.35,8.3,0]],[new T.SphereGeometry(1,16,12),[1.9,7.9,0],0,[1.1,.8,.9]],[new T.TorusGeometry(1.7,.62,8,20),[-.2,8.4,0],[0,1.571,0]],[new T.ConeGeometry(.45,.9,8),[.1,10.2,.9]],[new T.ConeGeometry(.45,.9,8),[.1,10.2,-.9]],[new T.TorusGeometry(2.4,.7,8,20,3.6),[-1.8,2.6,0],[0,0,1.6]]]),m,null,g);mesh(cyl(4.4,5,2,28),std('#9a9a98'),[0,0,0],g);
   const jet=[];for(let i=0;i<150;i++){const u=i/150;jet.push({a:[2.8+u*17,8+u*3.2-u*u*13,rnd(-.4,.4)*u],c:[1.6,1.9,2.3],s:.9+u*1.2})}lights(jet,g,{fog:1});L.push({a:[-322,6,-92],c:[2.2,1.7,1.1],s:18});
   const a=[250,150],b=[455,402],h1=[],h2=[],h3=[],hn=90,lp=[];for(let i=0;i<=hn;i++){const u=i/hn,f=u*6.283*5.5,bx=lerp(a[0],b[0],u)+Math.sin(u*Math.PI)*34,bn=lerp(a[1],b[1],u)-Math.sin(u*Math.PI)*10;const o=(r,p)=>[bx+Math.cos(f+p)*r*.75,9.5+Math.sin(f+p)*r,-bn+Math.cos(f+p)*r*.6];h1.push(o(5.4,0));h2.push(o(4.7,3.14));h3.push([bx,6.6,-bn]);lp.push({a:h1[i],c:[3.4,1.0,2.6],s:1.6},{a:h2[i],c:[.9,1.2,3.8],s:1.6})}
   const hm=std('#cfd6e2',{metalness:.8,roughness:.3,emissive:'#5a2a8a',emissiveIntensity:.6});mesh(tube(h1,.32,360,6),hm,null,W);mesh(tube(h2,.26,360,6),hm,null,W);mesh(tube(h3,1.5,120,6),std('#555b66'),null,W);L.push(...lp)}

  // ---- National Stadium, bridges, barrage and roads with traffic
  {const s=mesh(new T.SphereGeometry(1,64,20,0,6.283,0,1.571),new T.MeshStandardMaterial({color:'#e8edf4',emissive:'#8ea6d8',emissiveIntensity:.5}),[1880,2,-2060],W);s.scale.set(155,82,155)}
  const roads=[[[-3000,-1650],[-1500,-1500],[-300,-1380],[600,-1100],[1000,-560],[1090,-120],[1010,200],[930,520],[1150,980],[1900,1250],[3200,1000],[7000,1500]],[[430,430],[250,470],[-60,500],[-330,420],[-380,170],[-440,-60],[-470,-330],[-420,-520],[-250,-620],[60,-620],[420,-560]],[[-900,1400],[-420,560],[-330,420]],[[-4200,1200],[-1800,1500],[-900,1400],[600,1500],[1500,2700],[5200,3600]],[[520,-1040],[500,-700],[470,-300],[430,60],[440,430],[620,620],[1100,900]]];
  for(const r of roads){const hgt=p=>{const d=Math.abs(p[1]-40);return p[0]>850&&p[0]<1300&&d<620?3+27*Math.pow(1-d/620,1.0):3.4},c=new T.CatmullRomCurve3(r.map(p=>V(p[0],hgt(p),-p[1]))),len=c.getLength(),n=Math.round(len/46),P=c.getSpacedPoints(n);
    const pos=[],id=[];P.forEach((p,i)=>{const t=c.getTangentAt(i/n),sx=-t.z,sz=t.x,k=1/Math.hypot(sx,sz);p.y=hgt([p.x,-p.z]);for(const w of[-13,13])pos.push(p.x+sx*k*w,p.y,p.z+sz*k*w);if(i)id.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);
      for(const w of[-14,14])L.push({a:[p.x+sx*k*w,p.y+9,p.z+sz*k*w],c:[2.1,1.25,.55],s:3.1});
      if(i&&p.y>9&&i%2)mesh(box(5,p.y,20),std('#3d4350'),[p.x,p.y/2-1,p.z],W);
      if(i)for(let q=0;q<(p.y>9||r===roads[0]?5:3);q++)for(const w of[-1,1]){const o=w*(3+rnd()*7),A=P[i-1],BB=p,f=[A.x+sx*k*o,A.y+1.4,A.z+sz*k*o],g=[BB.x+sx*k*o,BB.y+1.4,BB.z+sz*k*o];L.push({a:w>0?f:g,b:w>0?g:f,c:w>0?[3,.35,.18]:[3,2.7,2.1],s:1.7,v:.30,p:rnd()})}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(id);g.computeVertexNormals();mesh(g,std('#30343d',{roughness:1,side:T.DoubleSide,emissive:'#5a4020',emissiveIntensity:.2}),null,W)}
  {const bs=[];for(let i=0;i<9;i++)bs.push([box(18,9,12),[1572+i*30,4,602-i*4]]);mesh(merge(bs),std('#b9bec8'),null,W);mesh(box(280,2,10),std('#8a8f99'),[1690,9,586],W)}
  // promenade lamps around the bay
  for(let i=11;i<41;i++){const[a,b]=COAST[i],[c,d]=COAST[i+1],n=Math.max(1,Math.round(Math.hypot(c-a,d-b)/13));for(let j=0;j<n;j++)L.push({a:[lerp(a,c,j/n),6.5,-lerp(b,d,j/n)],c:[2.6,1.65,.85],s:3})}

  // ---- port, ships and boats
  {const cr=[],bx=[],col=['#a63a2b','#2d5f8a','#c98a2b','#3f7a55','#8a8f96','#d8dadc'],crane=merge([[box(2,42,2),[-9,21,-8]],[box(2,42,2),[-9,21,8]],[box(2,42,2),[9,21,-8]],[box(2,42,2),[9,21,8]],[box(3,3,92),[0,43,-26]],[box(20,3,3),[0,42,-8]],[box(20,3,3),[0,42,8]],[box(2,24,2),[0,55,4]],[tube([[0,66,4],[0,45,-66]],.4,6,4)]]);
   for(let i=0;i<16;i++){const x=-1750-i*105,n=lerp(-2110,-2330,i/16);cr.push([[x,3,-n+4],[1,1,1],turn(Math.PI),i%3?'#3a6ea5':'#b9493a']);for(let j=0;j<16;j++)bx.push([[x+rnd(-48,48),3+rnd(2,7),-n-50-(j%4)*26],[24,rnd(6,18),12],turn(0),col[rnd(6)|0]]);L.push({a:[x,46,-n],c:[3,2.4,1.5],s:9})}
   inst(crane,std('#ffffff',{roughness:.7}),cr,W);
   const sh=[],sb=[],sc=[],ship=(x,n,l,r)=>{const u=turn(r),w=l*.15,o=(a,y,b=0)=>{const p=V(a,0,b).applyQuaternion(u);return[x+p.x,y,-n+p.z]};sh.push([o(0,3),[l,9,w],u,rnd()<.5?'#5a2320':'#1d2a3c']);sb.push([o(-l*.38,17),[l*.09,22,w*.9],u]);for(let i=0;i<12;i++)sc.push([o(lerp(-l*.28,l*.42,i/11),9+rnd(3,8)),[l*.054,rnd(9,17),w*.92],u,col[rnd(6)|0]]);
     L.push({a:o(l*.46,18),c:[3,2.6,1.9],s:5},{a:o(-l*.38,31),c:[3.4,2.7,1.8],s:7},{a:o(-l*.33,14),c:[2.6,1.8,1],s:9},{a:o(0,14),c:[2,1.4,.8],s:5})};
   [[2300,-1500,240,.3],[2900,-2100,300,.5],[1500,-2300,260,.15],[3500,-1300,210,.4],[700,-2900,320,.1],[4300,-2400,280,.55],[-400,-2700,230,-.1],[2000,-3300,300,.2],[5200,-1500,240,.5],[3300,-3300,330,.35],[-1700,-2235,300,3.2],[-2350,-2350,300,3.2],[200,-3700,260,.2],[5000,-3500,300,.3],[1300,-4300,280,.1]].forEach(a=>ship(...a));
   for(let i=0;i<40;i++)L.push({a:[rnd(-3000,8000),12,rnd(2600,8000)],c:[2.4,1.8,1.1],s:9});
   const ub=box(1,1,1);inst(ub,std('#fff',{roughness:.7}),sh.concat(sc,bx),W);inst(ub,new T.MeshStandardMaterial({color:'#e8e8e4',emissive:'#ffcf94',emissiveIntensity:.5}),sb,W);
   const bt=[];for(const[x,n,r]of[[-120,-60,.4],[40,120,1.2],[-220,-260,2],[70,-330,.8],[640,235,.5],[-60,250,2.6],[960,150,.2]]){bt.push([[x,1.6,-n],[14,2,4.4],turn(r)],[[x,3.4,-n],[8,1.8,3.8],turn(r)]);for(let i=0;i<8;i++){const p=V(-6+i*1.7,0,0).applyQuaternion(turn(r));L.push({a:[x+p.x,4.9,-n+p.z],c:[3,1.4,.6],s:1.4})}}inst(ub,std('#7a4a30',{emissive:'#ff9a50',emissiveIntensity:.35}),bt,W)}
  // trees beside the flight path are round and reflected in the bay; the thousands further off are simple shapes
  {const mat=std('#ffffff',{roughness:1,flatShading:true,emissive:'#22351d',emissiveIntensity:.9}),near=([x,n])=>x>-450&&x<1500&&n>-1360&&n<520,
    leaf=([x,n,r,y=3])=>[[x,y+r*.75,-n],[r,r*.95,r],turn(rnd(6)),['#41684a','#557a4a','#35604e'][rnd(3)|0]];
  inst(new T.IcosahedronGeometry(1,1),mat,trees.filter(near).map(leaf),W);inst(new T.IcosahedronGeometry(1,0),mat,trees.filter(t=>!near(t)).map(leaf),U)}
  // light on Marina Bay Sands from the plaza, planes on approach to Changi
  for(let i=0;i<5;i++){const y=560+i*170;L.push({a:[2600+i*1500,y,-2600-i*150],c:[4,3.8,3.4],s:11},{a:[2600+i*1500,y,-2612-i*150],c:[5,.3,.3],s:7,k:.8})}
  lights(L.concat(roofs),W,{fog:1});

  // ---- delivery drones that cross the bay with us
  const DR=9,dg=merge([[box(.9,.28,.9)],[box(3.4,.1,.14),0,[0,.785,0]],[box(3.4,.1,.14),0,[0,-.785,0]],...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,b])=>[new T.TorusGeometry(.72,.07,6,24),[a*1.2,.12,b*1.2],[1.571,0,0]]),[box(.7,.6,.7),[0,-.5,0]]]),dr=new T.InstancedMesh(dg,std('#dfe5ec',{metalness:.3,roughness:.4,emissive:'#59657a',emissiveIntensity:.35}),DR);dr.frustumCulled=false;U.add(dr);
  const dl=lights(Array.from({length:DR*2},(_,i)=>({a:[0,0,0],c:i%2?[4,.5,.4]:[.7,3.4,4],s:.8})),U,{fog:1}),dS=Array.from({length:DR},(_,i)=>[rnd(-30,30),rnd(-16,2),rnd(-15,130),rnd(6)]);
  const dm=new T.Matrix4();

  const cam=new T.PerspectiveCamera(40,1,.5,16000),H=HERO;
  // time, x, height, north, then the point we look at
  const way=path([[0,4700,2350,-3300,900,0,-500],[.16,3500,1230,-2380,500,60,-350],[.34,2050,470,-1420,250,90,-210],[.50,1120,150,-770,300,95,-220],[.60,640,118,-420,-20,96,-90],[.675,366,122,-222,-120,88,20],[.725,250,106,-182,20,52,170],[.785,40,96,-160,-420,84,10],[.86,-170,102,-122,-600,100,-119],[.94,-440,H.floor+3.4,-H.z,-640,H.floor+3.1,-H.z],[1,-536,H.floor+2.7,-H.z,-640,H.floor+2.6,-H.z]]);
  const target=V(),pos=V();
  return {scene,cam,water,refl,res,W,U,frame(t,asp,fov){
    const [,x,y,n,lx,ly,ln]=way(t);pos.set(x,y,-n);target.set(lx,ly,-ln);
    pos.y+=Math.sin(time.value*.6)*.25*(1-part(.8,.95,t));cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(target);
    cam.rotateZ(Math.sin(part(.34,.76,t)*Math.PI)*-.07);
    cam.near=lerp(6,.3,part(.5,.75,t));cam.fov=fov;cam.aspect=asp;cam.updateProjectionMatrix();cam.updateMatrixWorld();dome.position.set(x,0,-n);
    wheel.rotation.z=time.value*.03;
    const a=dl.geometry.attributes;dS.forEach(([dx,dy,dz,p],i)=>{const T1=time.value,f=130-((dz+T1*5.5)%150),X=x-60-f*1.5,Y=y+dy+Math.sin(T1*.9+p)*1.2+4,Z=-n+dx+Math.sin(T1*.4+p)*4+(dx>0?8:-8);dm.compose(V(X,Y,Z),turn(.4*Math.sin(p),.05,.16),V(.7,.7,.7));dr.setMatrixAt(i,dm);for(const k of[0,1]){a.position.setXYZ(i*2+k,X+(k?-1.2:1.2),Y+.1,Z);a.aB.setXYZ(i*2+k,X+(k?-1.2:1.2),Y+.1,Z)}});
    const seen=t>.5&&t<.93;dr.visible=dl.visible=seen;dr.instanceMatrix.needsUpdate=a.position.needsUpdate=a.aB.needsUpdate=true;
    return Math.hypot(x+562,y-H.floor,n+H.z)}};
}

import {T,V,lerp,clamp,part,rnd,time,SKY,HAZE,HAZEGLSL,HAZEV,std,mesh,box,cyl,place,turn,inst,merge,tube,lights,path} from './common.js';
import {PLAN,plan} from './bake.js';
// Marina Bay, Singapore, at dusk. One unit is one metre. x is east, z is south, and the
// origin is the middle of the bay. Landmarks stand where they stand in the real city.
// Marina Bay Financial Centre Tower 3, where the flight goes in. `face` is the middle of the wall we enter,
// `rot` turns the hall so that its -z axis points into the building.
const HR=Math.PI-.305,HN=[-Math.sin(HR)*-1,Math.cos(HR)]; // the wall's outward direction, as x and z
export const HERO={x:-255,z:760,h:239,floor:95,rot:HR,out:HN,face:[-255+HN[0]*20,760+HN[1]*20]};
// a point in front of the wall: metres out, metres sideways, as x and north
const front=(o,s=0)=>[HERO.face[0]+HN[0]*o-HN[1]*s,-(HERO.face[1]+HN[1]*o+HN[0]*s)];
const COAST=[[-14000,-2600],[-6000,-3000],[-3500,-2400],[-2700,-2300],[-1700,-2100],[-1100,-1900],[-400,-1800],[400,-1750],[1000,-1500],[1560,-800],[1560,-600],[1260,-160],[1000,70],[760,180],[500,215],[330,200],[262,120],[240,-100],[200,-350],[120,-500],[-130,-560],[-330,-480],[-405,-300],[-388,-100],[-360,40],[-430,95],[-690,150],[-900,60],[-905,98],[-690,192],[-420,140],[-335,185],[-300,330],[-150,350],[0,365],[180,400],[330,420],[430,395],[620,310],[900,235],[1230,235],[1480,480],[1560,1000],[1480,1650],[1700,1900],[2100,1800],[2250,1500],[2100,900],[1950,300],[1820,-560],[2500,-700],[4000,-150],[7000,700],[14000,2300],[14000,14000],[-14000,14000]];
const inside=(x,n)=>{let c=false;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const[a,b]=COAST[i],[d,e]=COAST[j];if(b>n!==e>n&&x<(d-a)*(n-b)/(e-b)+a)c=!c}return c};
const shore=(x,n)=>{let m=1e9;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const[a,b]=COAST[j],[d,e]=COAST[i],dx=d-a,dy=e-b,t=clamp(((x-a)*dx+(n-b)*dy)/(dx*dx+dy*dy));m=Math.min(m,Math.hypot(x-a-t*dx,n-b-t*dy))}return m};
const vnoise2=(x,y)=>{const h=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)};
const GRID=.32,CELL=118;
const C=Math.cos(GRID),S=Math.sin(GRID);

// what makeCity is given by bake.js, shared by every surface below
let BK;const light={value:null},map={value:null};
const LOOK=/*glsl*/`
uniform sampler2D uSky,uNoise,uLight;
vec4 skyAt(vec3 d){return texture2D(uSky,vec2(atan(d.z,d.x)*.1591549+.5,sqrt(clamp(d.y,0.,1.))*.995+.0025));}
vec2 planUv(vec2 p){return (p-vec2(${PLAN.x0}.,${PLAN.z0}.))/vec2(${PLAN.w}.,${PLAN.h}.);}
// light that street lamps, paths and shopfronts throw on whatever stands near them
vec3 street(vec2 p){vec2 u=planUv(p);vec2 e=smoothstep(vec2(0.),vec2(.04),u)*(1.-smoothstep(vec2(.96),vec2(1.),u));vec3 c=texture2D(uLight,u).rgb;return mix(vec3(.20,.115,.05),c*c*4.2,e.x*e.y);}
const vec3 UPSKY=vec3(.046,.066,.155);
`;
const looks=()=>({uSky:BK.sky,uNoise:BK.noise,uLight:light});
const EAST=`vec3(${Math.cos(.21).toFixed(5)},0.,${Math.sin(.21).toFixed(5)})`,AXIS=`vec3(${Math.sin(.21).toFixed(5)},0.,${(-Math.cos(.21)).toFixed(5)})`;
// Walls. Kinds: 0 curtain wall, 1 flats, 2 banded, 3 Tower 3, 4 stone, 5 the hotel, 7 ribbed.
const WALLS=/*glsl*/`
uniform highp sampler2DArray uWall;varying vec3 vW,vN,vV;varying vec4 vF;flat varying vec4 vS,vB,vC;flat varying vec3 vE,vT;
vec3 lamp(float r){return r<.55?vec3(1.,.74,.46):r<.88?vec3(1.,.88,.70):vec3(.78,.90,1.);}
float P(float x,float d){return d*floor(x)+min(fract(x),d);}
float bar(float x,float a,float b,float w){x-=a;return (P(x+w*.5,b-a)-P(x-w*.5,b-a))/w;}
vec3 wall(vec3 n,vec3 vd){
  vec3 t=normalize(cross(vec3(0,1,0),n));float u=dot(vW,t),h=vW.y,lit=vS.z,tone=vC.z;
  float sunny=max(dot(n,SUN),0.);vec4 nz=texture2D(uNoise,vec2(u,h)/83.+vS.xw*7.);vec3 lm=vec3(0.);if(h<75.)lm=street(vW.xz+n.xz*7.)*exp(-max(h-4.,0.)/17.);
  vec3 amb=UPSKY*(.62+.38*smoothstep(0.,60.,h))+vec3(.42,.19,.10)*sunny*sunny*(.35+.65*smoothstep(10.,90.,h));
  vec3 base=vB.rgb,glow=vE;vec2 cs=vC.xy;float k=vB.a;
  if(k==5.){
    if(abs(dot(n,${AXIS}))>.75){float seam=1.-.16*bar(h/4.1,.0,.04,max(fwidth(h/4.1),1e-4));vec3 c=vec3(.52,.49,.46)*(.86+.28*nz.b)*seam;return c*(amb*1.2+vec3(.30,.33,.72)*(.16+1.05*exp(-h/40.)+.50*exp(-(200.-h)/34.))+vec3(1.,.7,.4)*.35*exp(-h/9.));}
    if(dot(n,${EAST})<=0.){k=4.;base=vec3(.050,.066,.095);}}
  // one read of the prepared wall. Each stack of sixteen floors starts at another window, so nothing repeats.
  vec2 q=vec2(u,h)/(cs*16.),dx=dFdx(q),dy=dFdy(q);float row=floor(q.y+tone*7.);q+=vec2(floor(hash(vec2(row,vS.x*53.))*16.)/16.+vS.x,floor(tone*16.)/16.);vec4 w=textureGrad(uWall,vec3(q,k),dx*1.25,dy*1.25);if(k==4.||k==5.)w.rgb*=vec3(1.25,.92,.58);
  float glass=w.a;vec3 e=w.rgb*glow;
  #ifdef HERO
  {vec2 qh=vec2(u,h)/vec2(5.6,4.3),wd=max(fwidth(qh),1e-4);float near=1.-smoothstep(.025,.075,wd.x);if(near>0.){ // look into the rooms of the tower we fly towards
    vec2 id=floor(qh),f=fract(qh);float r2=hash(id*1.7+vS.x*13.),fl=hash(vec2(id.y,vS.x*37.)),on=step(.62,hash(vec2(floor(id.x*.5+fl*3.),id.y)+7.)*.6+fl*.4);vec3 lc=lamp(fract(r2*7.3));
    float mk=bar(qh.x,.02,.98,wd.x)*bar(qh.y,.10,.95,wd.y)*(1.-.75*bar(qh.x*2.,.48,.52,wd.x*2.));vec3 rd=vec3(dot(-vd,t),-vd.y,max(dot(vd,n),.05)),sz=vec3(5.6,4.3,9.);rd=mix(rd,vec3(1e-4),lessThan(abs(rd),vec3(1e-4)));vec3 p=vec3(f*sz.xy,0.);
    vec3 tt=(step(0.,rd)*sz-p)/rd;float m=min(tt.x,min(tt.y,tt.z));vec3 h3=p+rd*m;vec3 rc=lc*(.26+.20*r2);
    if(m==tt.y&&rd.y>0.)rc=lc*(.30+2.*smoothstep(.10,.05,abs(fract(h3.z/2.6)-.5))*step(.5,h3.x)*step(h3.x,sz.x-.5));else if(m==tt.y)rc*=.34+.05*step(.5,fract(h3.x*.5+floor(h3.z*.5)*.5));else if(m==tt.x)rc*=.55+.10*step(.5,fract(h3.z*.4));
    else{float dk=step(h3.y,1.1+.5*hash(vec2(floor(h3.x*1.4),id.x)))*step(.35,hash(vec2(floor(h3.x*1.4),id.y+id.x)));rc=mix(rc*(.8+.4*step(.5,hash(vec2(floor(h3.x*.8),id.y)))),rc*.16,dk);}
    e=mix(e,rc*(1.12-h3.z/16.)*on*mk+lc*.012*mk,near);glass=mix(glass,mk,near);}}
  base=vec3(.05,.07,.10);
  #endif
  // glass: never quite flat, so the sky and the other towers bend a little from panel to panel
  float fr=pow(1.-max(dot(n,vd),0.),5.);vec2 pq=vec2(u,h)/(k==0.?vec2(1.6,4.05):cs),pi=floor(pq);float pf=1.-smoothstep(.10,.38,max(fwidth(pq.x),fwidth(pq.y)));vec2 wv=vec2(0.);if(pf>0.)wv=vec2(hash(pi+vS.x*31.),hash(pi+vS.x*17.+5.))-.5;vec3 nn=normalize(n+pf*(t*wv.x*.014+vec3(0.,wv.y*.010,0.)));vec3 r=reflect(-vd,nn);r.y=abs(r.y)*.9+.012;
  vec4 s=skyAt(normalize(r));vec3 seen=mix(s.rgb,vec3(.018,.027,.048)+vec3(.55,.38,.20)*(1.-smoothstep(.40,.60,s.a))*step(.05,s.a)*.22,s.a*.62);
  vec3 tint=k==4.?vec3(.62,.80,1.10):vT;float body=k==4.?.40:vC.w;
  vec3 c=base*(1.-glass)*(amb+lm*1.15)*(.88+.24*nz.b);
  c+=glass*(seen*(tint*body+fr*.8)+tint*lm*.05)*(k==5.?.8:1.);
  if(k==3.&&lit>.8)c+=vec3(1.,.50,.13)*(.05+.95*exp(-mod(h-2.,88.)/25.))*(1.-glass)*.78*(.80+.4*nz.b);
  // a bright lobby at street level, between columns
  if(h<11.&&k!=1.&&k!=3.){float y=(h-3.)/7.5,col=bar(u/8.,.10,.90,max(fwidth(u/8.),1e-3)),l=smoothstep(.02,.08,y)*(1.-smoothstep(.86,.92,y))*col;e=mix(e*step(1.,y),vec3(1.,.70,.42)*(.10+.24*y)*(.45+1.1*nz.b),l);}
  return c+e*(1.-fr*.7);}
void shade(){if(vF.a>.985){gl_FragColor=vec4(vF.rgb,1.);return;}vec3 n=normalize(vN);float d=length(vV);vec3 vd=-vV/d,c;
  if(abs(n.y)>.6){vec4 nz=texture2D(uNoise,vW.xz/41.);c=mix(vec3(.17,.18,.19),vec3(.30,.30,.30),nz.b*nz.a*1.6)*UPSKY*1.5;if(vS.y>3.5&&vS.y<4.5&&vW.y<30.)c=vec3(.42,.20,.12)*(.7+.5*nz.a)*(UPSKY*1.3+street(vW.xz)*.25);c*=n.y>0.?1.:.35;}else c=wall(n,vd);
  gl_FragColor=vec4(mix(c,vF.rgb,vF.a),1.);}`;
// what is the same all over a building is worked out once per corner instead of once per point on the screen
const KINDS=`flat varying vec4 vB,vC;flat varying vec3 vE,vT;
void kind(){float st=vS.y,lit=vS.z,tone=hash(vec2(vS.x*71.,3.)),k;vec3 base;vec2 cs;
  if(st>4.5&&st<5.5){cs=vec2(3.5,3.4);k=5.;base=vec3(.74,.70,.66);}
  else if(st<.5||st>2.5&&st<3.5){cs=vec2(3.2,4.05);k=0.;base=mix(vec3(.055,.070,.095),vec3(.10,.11,.12),tone);}
  else if(st<1.5){cs=vec2(3.5,2.9);k=1.;base=mix(vec3(.50,.50,.51),vec3(.56,.48,.41),tone);}
  else if(st<2.5){cs=vec2(3.,3.9);k=2.;base=mix(vec3(.30,.32,.35),vec3(.50,.48,.45),tone);}
  else if(st<4.5){cs=vec2(3.4,4.1);k=3.;base=lit>.8?vec3(.56,.44,.28):vec3(.52,.46,.38);}
  else{cs=vec2(2.4,3.9);k=6.;base=vec3(.44,.46,.49);}
  vB=vec4(base,k);vC=vec4(cs,tone,k==5.?.34:k==1.||k==3.?.14:.40);vT=mix(vec3(.70,.88,1.08),vec3(.86,.94,.98),tone);
  vE=2.*(.62+lit*1.55)*(k==0.||k==2.||k==6.?1.05*mix(vec3(1.08,.92,.74),vec3(.88,.97,1.08),smoothstep(.50,.80,fract(tone*5.7)))*(.50+.85*fract(tone*9.3)):vec3(1.15));}
`;
const bldMat=(o={})=>new T.ShaderMaterial({uniforms:{uT:time,uWall:BK.wall,...looks(),uS:{value:new T.Vector4(...(o.s||[.3,0,.4,0]))}},side:o.side||T.FrontSide,defines:{...(o.own?{OWN:1}:{}),...(o.hero?{HERO:1}:{})},
  userData:{cut:o.cut||''},vertexShader:SKY+HAZEV+`invariant gl_Position;varying vec4 vF;varying vec3 vW,vN,vV;flat varying vec4 vS;uniform vec4 uS;`+KINDS+`
    #if defined(USE_INSTANCING)||defined(OWN)
    attribute vec4 aS;
    #endif
    void main(){vec4 p=vec4(position,1.);vec3 n=normal;vS=uS;
    #ifdef USE_INSTANCING
    p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vS=aS;
    #endif
    #ifdef OWN
    vS=aS;
    #endif
    #ifndef BARE
    kind();
    #endif
    vW=p.xyz;vN=normalize(n);vec4 w=modelMatrix*p;vV=w.xyz-cameraPosition;vF=hazeAt(vV);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:SKY+LOOK+WALLS+'void main(){'+(o.cut||'')+'shade();}'});

export function makeCity(baked,pm){
  BK=baked;
  const scene=new T.Scene(),W=new T.Group(),U=new T.Group();scene.add(W,U);scene.fog=new T.FogExp2(0,HAZE);
  W.matrixAutoUpdate=false;
  scene.add(new T.HemisphereLight('#6f86d8','#4a3428',.30));const sun=new T.DirectionalLight('#ffb48a',1.15);sun.position.set(-98,14,20);scene.add(sun);
  // sky, drawn last so that it only fills what is left
  const dome=mesh(new T.SphereGeometry(100,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:looks(),vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:SKY+LOOK+`varying vec3 v;void main(){vec3 d=normalize(v);vec3 c=skyAt(d).rgb;c+=vec3(.7,.8,1.)*step(.9988,hash(floor(d.xz/(d.y+.3)*260.)))*smoothstep(.30,.75,d.y)*.35;gl_FragColor=vec4(c,1.);}`}),null,U);dome.renderOrder=10;dome.frustumCulled=false;
  {const e=new T.Scene();e.add(new T.Mesh(dome.geometry,dome.material));scene.environment=pm.fromScene(e,.01,1,500).texture;scene.environmentIntensity=.85}

  // ---- ground
  const sh=new T.Shape(COAST.map(p=>new T.Vector2(...p))),gg=new T.ExtrudeGeometry(sh,{depth:3,bevelEnabled:false});gg.rotateX(-Math.PI/2);
  const ground=new T.ShaderMaterial({uniforms:{...looks(),uMap:map},vertexShader:'varying vec3 vW,vV,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=position;vN=normal;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:SKY+HAZEGLSL+LOOK+`uniform sampler2D uMap;varying vec3 vW,vV,vN;
      float road(vec2 p,float cell,float wd){vec2 f=abs(fract(p/cell)-.5)*cell,w=fwidth(p)+.01;vec2 l=1.-smoothstep(wd-w,wd+w,cell*.5-f);return max(l.x,l.y)*min(1.,wd*2./max(w.x,w.y));}
      void main(){vec2 p=vW.xz,u=planUv(p);vec4 a=texture2D(uNoise,p/310.),b=texture2D(uNoise,p/23.);vec3 c;
      vec2 e=smoothstep(vec2(0.),vec2(.03),u)*(1.-smoothstep(vec2(.97),vec2(1.),u));float in1=e.x*e.y;
      vec3 near=texture2D(uMap,u).rgb;near*=(.72+.56*b.b)*(.85+.3*a.b);
      // streets close up: asphalt, lane lines, kerbs, crossings and paving slabs
      float town=max(1.-smoothstep(30.,60.,p.x),smoothstep(440.,470.,-p.y))*in1;vec2 g0=mat2(${C.toFixed(4)},${S.toFixed(4)},${(-S).toFixed(4)},${C.toFixed(4)})*p;
      if(town>.0){vec2 q=(fract(g0/${CELL}.+.5)-.5)*${CELL}.,aq=abs(q);bool ns=aq.x<aq.y;float d0=ns?aq.x:aq.y,al=ns?q.y:q.x,side=ns?q.x:q.y,cr=max(aq.x,aq.y),fw=max(fwidth(side),.02);float asf=1.-smoothstep(7.2-fw,7.2+fw,d0);
        vec3 pave=near*(.92+.16*step(.5,fract((floor(g0.x/2.4)+floor(g0.y/2.4))*.5))*(1.-smoothstep(.4,2.,fw)));pave=mix(pave,vec3(.30,.29,.27)*(.8+.4*b.b),1.-smoothstep(11.-fw,11.+fw,d0));
        vec3 as=vec3(.060,.061,.066)*(.75+.5*b.a);float open=smoothstep(9.,10.,cr);float ln=(1.-smoothstep(.10,.10+fw,abs(d0-.35)))+(1.-smoothstep(.08,.08+fw,abs(d0-3.7)))*step(.5,fract(al/9.))+(1.-smoothstep(.08,.08+fw,abs(d0-6.9)));
        ln=ln*open*min(1.,.22/fw);ln=max(ln,step(.5,fract(side/1.1))*step(9.5,cr)*step(cr,12.8)*(1.-smoothstep(.3,.9,fw))*step(d0,6.8));as=mix(as,vec3(.50,.48,.42),ln*.75);
        near=mix(near,mix(pave,as,asf),town);}
      near*=UPSKY*2.1+street(p)*2.0;
      vec2 g=mat2(${C.toFixed(4)},${S.toFixed(4)},${(-S).toFixed(4)},${C.toFixed(4)})*p;float r=road(g,${CELL}.,3.6),big=road(g+37.,${CELL*5}.,8.);
      vec3 far=mix(vec3(.11,.12,.12),vec3(.035,.075,.040),smoothstep(.40,.56,a.b))*(UPSKY+.03);far+=vec3(1.,.60,.28)*r*.07+vec3(1.,.56,.24)*big*.12;
      c=mix(far,near,in1);if(vN.y<.5)c=vec3(.26,.24,.22)*(UPSKY+street(p)*.6);gl_FragColor=vec4(haze(c,vV),1.);}`});
  mesh(gg,ground,null,W).renderOrder=5;

  // ---- water. The city is drawn once more upside down, and the waves break that picture up into long streaks.
  const refl={value:null},res={value:new T.Vector2(1,1)};
  const water=mesh(new T.PlaneGeometry(30000,30000).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...looks(),uT:time,tR:refl,uR:res,uVP:{value:new T.Matrix4()},uK:{value:1}},vertexShader:'uniform mat4 uVP;varying vec4 vR;varying vec3 vW,vV;void main(){vW=position;vR=uVP*vec4(vW,1.);vV=vW-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader:SKY+HAZEGLSL+LOOK+`uniform sampler2D tR;uniform vec2 uR;uniform float uT,uK;varying vec4 vR;varying vec3 vW,vV;
      void main(){float d=length(vV);vec3 v=-vV/d;vec2 p=vW.xz;float fd=1./(1.+d*.0030);
      vec2 g=(texture2D(uNoise,p/410.+vec2(uT*.0021,uT*.0013)).rg-.5)*.55+(texture2D(uNoise,p.yx/97.-vec2(uT*.007,uT*.004)).rg-.5)*.60*(.35+.65*fd)+(texture2D(uNoise,p/29.+vec2(uT*.017,-uT*.013)).rg-.5)*.45*fd;
      vec3 n=normalize(vec3(-g.x*.42,1.,-g.y*.42));float fr=.022+.978*pow(1.-max(dot(n,v),0.),5.);
      vec3 r=reflect(-v,n);r.y=abs(r.y)+.008;vec3 sky=skyAt(normalize(r)).rgb;
      vec2 uv=vR.xy/vR.w*.5+.5,k=vec2(g.x*.022,g.y*.075)*(.45+.55*fd);float j=hash(gl_FragCoord.xy)-.5;vec4 m=vec4(0);
      for(int i=0;i<5;i++){float o=(float(i)-2.+j)*.5;m+=min(texture2D(tR,uv+k*(1.+o*.25)+vec2(o*.0008,o*.046*(.35+.65*fd))),vec4(.62));}m*=.2*uK;
      float gy=dot(m.rgb,vec3(.3,.5,.2));m.rgb=max(mix(vec3(gy),m.rgb,1.45),0.)*1.75;vec3 c=mix(vec3(.003,.009,.022),sky*(1.-clamp(m.a,0.,1.))+m.rgb,clamp(fr*1.2+.17,0.,1.));
      gl_FragColor=vec4(haze(c,vV),1.);}`}),[0,0,0],U);water.renderOrder=6;

  // ---- buildings
  const B=[],add=(x,n,w,d,h,st,lit,rot=GRID,y=2,seed=rnd())=>B.push([[x,y,-n],[w,h,d],rot,[seed,st,lit,rnd(-.2,.2)]]);
  const roofs=[],trees=[],L=[],taken=[[-486,32,70],[-215,430,80],[-140,450,74]];
  const beacon=(x,n,h)=>roofs.push({a:[x,h+3,-n],c:[4,.3,.2],s:2.6,k:.45});
  // machine rooms, cooling towers and water tanks, as on every real roof
  const beams=[],neon=[],palms=[],eq=[],rooftop=(x,y,z,r,rot)=>{const q=turn(rot),o=(a,b,w,h,d,c)=>{const p=V(a,0,b).applyQuaternion(q);eq.push([[x+p.x,y+h/2,z+p.z],[w,h,d],q,c])};o(-r*.12,0,r*.75,rnd(3,5.5),r*.62,'#8b9097');for(let i=0;i<3;i++)o(r*(.38+.1*rnd()),r*(-.42+i*.36),rnd(2.4,4),rnd(1.6,2.8),rnd(2.4,4),'#a9adb2');o(-r*.55,r*.45,2.6,rnd(4,7),2.6,'#74797f')};
  // Towers with their own outline: rings of points stacked from the ground to the crown.
  const own={p:[],n:[],s:[]},bright=[],cool=[];
  const loft=(x,n,rot,s,rings)=>{const c=Math.cos(rot),d=Math.sin(rot),R=rings.map(r=>r.map(([a,b,y])=>V(x+c*a+d*b,y+2,-n-d*a+c*b)));let sg=0;{const r=R[0];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];sg+=a.x*b.z-b.x*a.z}}
    const tri=(a,b,e)=>{const t=sg>0?[a,e,b]:[a,b,e],m=V().crossVectors(V().subVectors(t[1],t[0]),V().subVectors(t[2],t[0]));if(m.lengthSq()<1e-6)return;m.normalize();for(const v of t){own.p.push(v.x,v.y,v.z);own.n.push(m.x,m.y,m.z);own.s.push(...s)}};
    for(let k=0;k<R.length-1;k++){const a=R[k],b=R[k+1],N=a.length;for(let i=0;i<N;i++){const j=(i+1)%N;tri(a[i],a[j],b[j]);tri(a[i],b[j],b[i])}}
    const t=R[R.length-1],m=t.reduce((q,v)=>q.add(v),V()).divideScalar(t.length);for(let i=0;i<t.length;i++)tri(t[i],t[(i+1)%t.length],m);const ys=t.map(v=>v.y),rr=Math.min(...t.map(v=>Math.hypot(v.x-m.x,v.z-m.z)));if(Math.max(...ys)-Math.min(...ys)<2&&rr>8)rooftop(m.x,m.y,m.z,rr*1.15,rot)};
  const ring=(pts,y,k=1)=>pts.map(([a,b])=>[a*k,b*k,typeof y==='function'?y(a*k,b*k):y]);
  const rect=(w,d,c=0)=>c?[[-w/2+c,-d/2],[w/2-c,-d/2],[w/2,-d/2+c],[w/2,d/2-c],[w/2-c,d/2],[-w/2+c,d/2],[-w/2,d/2-c],[-w/2,-d/2+c]]:[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
  const oval=(a,b,N=28)=>Array.from({length:N},(_,i)=>[Math.cos(i/N*6.2832)*a,Math.sin(i/N*6.2832)*b]);
  const T0=(x,n,r,st,lit,rings,rot=GRID,seed=rnd())=>{loft(x,n,rot,[seed,st,lit,rnd(-.15,.15)],rings);taken.push([x,n,r])};
  const plain=(x,n,w,d,h,st,lit,rot=GRID,c=0)=>{T0(x,n,Math.max(w,d)*.7,st,lit,[ring(rect(w,d,c),0),ring(rect(w,d,c),h)],rot);beacon(x,n,h)};
  // thin line of light around a roof edge
  const halo=(x,n,w,d,h,rot=GRID,to=bright,th=.7)=>{const q=turn(rot);for(const[a,b,l,m]of[[0,-d/2,w,th],[0,d/2,w,th],[-w/2,0,th,d],[w/2,0,th,d]]){const p=V(a,0,b).applyQuaternion(q);to.push([[x+p.x,h+2,-n+p.z],[l,th,m],q])}};
  // Raffles Place
  {const x=-790,n=-70,s=[.62,4,.86,-.1];                                                   // stacked, turned squares in pale granite, lit in gold
   loft(x,n,GRID,s,[ring(rect(46,46,9),0),ring(rect(46,46,9),88)]);loft(x,n,GRID+.785,s,[ring(rect(41,41,9),88),ring(rect(41,41,9),176)]);loft(x,n,GRID,s,[ring(rect(37,37,8),176),ring(rect(37,37,8),252),ring(rect(27,27,7),256),ring(rect(27,27,7),278)]);
   taken.push([x,n,40]);halo(x,n,27,27,279);beacon(x,n,282);T0(-838,-20,34,4,.84,[ring(rect(36,36,8),0),ring(rect(36,36,8),88),ring(rect(28,28,7),90),ring(rect(28,28,7),160)],GRID)}
  {const x=-738,n=-205,t=[[-19,-17],[21,-17],[21,12],[-8,17]];T0(x,n,34,7,.26,[ring(t,0),ring(t,(a)=>248+(a+19)*.80)]);cool.push([[x+17,282,-n],[1,1.2,30],turn(GRID)]);beacon(x+18,n,284);
   T0(-790,-262,30,0,.42,[ring(rect(36,30,5),0),ring(rect(36,30,5),(a)=>196+a*.7)])}
  {const x=-742,n=-365,p=rect(43,43,10);T0(x,n,34,0,.36,[ring(p,0),ring(p,150),ring(rect(38,38,12),158),ring(rect(38,38,12),250),ring(rect(30,30,9),260),ring(rect(30,30,9),276)],GRID);halo(x,n,30,30,277,GRID,cool)}
  {const w=62,d=24;T0(-640,-392,40,2,.52,[ring(rect(w,d,6),0),ring(rect(w,d,6),170),...[.2,.4,.6,.8,1].map(k=>ring(rect(w,d,6),a=>170+(75*(1-Math.pow((a/w+.5),2.2)))*k))],GRID+1.25);beacon(-640,-392,240)}  // the curved crown on Collyer Quay
  {const x=-890,n=-262,p=rect(42,42,6);T0(x,n,34,7,.44,[ring(p,0),ring(p,92)]);loft(x,n,GRID,[.3,0,.9,0],[ring(rect(33,33,5),92),ring(rect(33,33,5),110)]);loft(x,n,GRID,[.44,7,.44,0],[ring(p,110),ring(p,280)]);for(let i=0;i<46;i++){const a=i/46*6.283;trees.push([x+Math.cos(a)*rnd(15,19),n+Math.sin(a)*rnd(15,19),rnd(2.4,4),94])}beacon(x,n,282)} // green gap half way up
  plain(-975,-140,56,24,197,2,.34);plain(-830,-520,40,40,242,0,.38,GRID,9);plain(-690,-500,44,38,176,2,.44);plain(-662,-262,46,34,156,2,.40);plain(-690,-140,42,34,124,2,.50);plain(-606,-290,40,30,112,2,.62);plain(-610,-215,36,30,88,0,.44);
  // the waterfront in front of them: hotel, pier and terraces, low and warm
  {const P=[];for(let i=0;i<=10;i++){const a=-.62+i/10*1.24;P.push([Math.sin(a)*58,Math.cos(a)*58-52])}for(let i=10;i>=0;i--){const a=-.62+i/10*1.24;P.push([Math.sin(a)*34,Math.cos(a)*34-52])}T0(-492,-345,44,2,.62,[ring(P,0),ring(P,76)],-1.35)}
  plain(-436,-250,34,74,26,2,.7,.1);T0(-428,-160,34,4,.93,[ring(rect(26,70),0),ring(rect(26,70),9),ring(rect(16,70),15),ring(rect(4,70),18)],.05);T0(-402,-14,46,4,.88,[ring(rect(20,84),0),ring(rect(20,84),10)],.1);T0(-440,-318,14,4,.88,[ring(rect(16,16,4),0),ring(rect(16,16,4),14)]);
  plain(-575,-92,38,36,174,2,.44);plain(-606,-128,18,34,152,7,.2);plain(-628,-50,38,32,120,2,.46);plain(-520,-228,38,34,62,0,.5);plain(-545,-300,36,30,84,2,.5);plain(-636,-455,34,30,150,0,.42);plain(-566,-420,40,34,92,7,.5);plain(-505,-470,46,32,58,2,.55);
  // Marina Boulevard
  T0(-648,-585,36,0,.40,[ring(oval(29,19),0),ring(oval(29,19),a=>232+a*.35)],GRID+.4);plain(-705,-640,46,34,140,0,.44);
  for(const[x,n,h,l,s]of[[-515,-640,243,30,1],[-572,-676,213,27,-1]]){const P=k=>{const o=[],N=14;for(let i=0;i<=N;i++){const u=-1+2*i/N;o.push([u*l*k,-6-9*(1-u*u)])}for(let i=N;i>=0;i--){const u=-1+2*i/N;o.push([u*l*k,6+5*(1-u*u)])}return o};   // two sails
    T0(x,n,34,0,.42,[ring(P(1),0),ring(P(1),h*.45),ring(P(.97),h*.72),ring(P(.90),(a)=>h*.90+a*s*.9)],GRID+.95);const q=turn(GRID+.95),e=V(-s*l,0,0).applyQuaternion(q);cool.push([[x+e.x*-.93,h*.47,-n+e.z*-.93],[.7,h*.86,.7],q])}
  // the financial centre by the water: three crystal office towers and two slim blocks of flats
  {const r=.30;T0(-372,-640,34,0,.40,[ring(rect(50,36,3),0),ring(rect(50,36,3),(a,b)=>150+a*-.72)],r);loft(-378,-652,r,[.2,0,.40,0],[ring(rect(40,24,2),0),ring(rect(40,24,2),(a)=>184-a*.45)]);
   T0(-352,-772,34,0,.40,[ring(rect(50,38,7),0),ring(rect(50,38,7),(a)=>240+a*.14)],r);taken.push([HERO.x,-HERO.z,40]);
   {const P=[];for(let i=0;i<=8;i++){const u=-1+i/4;P.push([u*21,-13+3.2*u*u])}for(let i=8;i>=0;i--){const u=-1+i/4;P.push([u*21,13-1.5*u*u])}T0(-158,-690,32,0,.34,[ring(P,0),ring(P,a=>216-a*.55)],r+.35)}
   T0(-292,-850,30,0,.34,[ring(rect(36,26,5),0),ring(rect(36,26,5),226)],r);
   plain(-300,-705,70,16,14,2,.8,r);plain(-228,-705,34,18,10,2,.8,r)}
  plain(-678,-868,48,40,227,0,.44,GRID,6);plain(-760,-915,44,38,219,0,.42,GRID,6);plain(-545,-1000,40,54,223,0,.42,GRID,12);plain(-470,-1060,40,54,223,0,.40,GRID,12);
  // Tanjong Pagar and Shenton Way
  {const x=-1323,n=-1050;T0(x,n,36,0,.40,[ring(rect(48,40,6),0),ring(rect(48,40,6),200),ring(rect(40,34,6),204),ring(rect(40,34,6),282)]);halo(x,n,40,34,283,GRID,cool)}
  T0(-1112,-950,32,0,.36,[ring(rect(44,38,4),0),ring(rect(44,38,4),225),ring(rect(36,30,4),229),ring(rect(36,30,4),252)]);plain(-1168,-745,40,40,233,0,.42,GRID,12);plain(-930,-970,40,30,236,7,.36);plain(-1440,-1290,30,26,249,1,.34);plain(-1372,-1320,28,26,248,1,.34);plain(-985,-690,42,34,199,2,.36);plain(-880,-760,44,30,176,0,.40);plain(-960,-820,40,30,186,2,.36);plain(-1060,-560,38,34,172,2,.36);
  // City Hall, Suntec and Marina Centre
  T0(-456,774,32,1,.36,[ring(oval(20,20,32),0),ring(oval(20,20,32),224)]);halo(-456,774,26,26,225,GRID);plain(-520,720,46,40,136,1,.36);plain(-420,690,90,60,48,2,.5);
  for(const[x,n]of[[70,860],[150,900],[60,960],[150,985]])plain(x,n,40,30,179,2,.40,.5);plain(238,870,36,30,92,2,.40,.5);
  T0(292,700,32,7,.38,[ring(rect(40,40,11),0),ring(rect(40,40,11),196),ring(rect(28,28,8),200),ring(rect(4,4,1),222)],.785);for(const[x,n,s]of[[-150,925,1],[-92,985,-1]])T0(x,n,30,0,.42,[ring(rect(48,22,4),0),ring(rect(48,22,4),a=>198+a*s*.7)],.9);
  T0(108,560,40,1,.44,[ring(oval(46,24),0),ring(oval(46,24),92)],.3);plain(196,520,74,24,76,1,.46,.9);plain(330,480,96,26,104,1,.46,.35);plain(40,640,60,40,42,2,.6,.2);plain(-20,520,80,36,24,4,.6,.2);plain(560,640,70,24,46,1,.4,.4);
  plain(420,1230,46,34,174,0,.34);plain(80,1450,44,30,184,1,.34,.6);plain(10,1500,40,30,170,0,.38,.6);
  // the Fullerton: a long stone palace on the waterfront, washed in gold
  for(const[w,d,y,h]of[[56,96,0,27],[46,84,27,7],[26,56,34,8]])loft(-486,32,.12,[.2,4,.92,-.1],[ring(rect(w,d),y),ring(rect(w,d),y+h)]);halo(-486,32,56,96,27.6,.12,bright,.5);halo(-486,32,46,84,34.4,.12,bright,.5);
  // the civic district: museum, old courts and Parliament around the green
  for(const[x,n,w,d,h]of[[-640,420,44,110,24],[-700,300,60,50,20],[-610,250,40,40,18],[-560,330,34,50,16]]){loft(x,n,.15,[rnd(),4,.86,-.1],[ring(rect(w,d),0),ring(rect(w,d),h)]);taken.push([x,n,Math.max(w,d)*.6])}
  {const dm=mesh(new T.SphereGeometry(13,32,16,0,6.283,0,1.571),std('#7f9a94',{roughness:.6,emissive:'#5a6a50',emissiveIntensity:.35}),[-640,32,-388],W);dm.scale.y=1.15;mesh(cyl(12,12,8,32),std('#cbb89a',{emissive:'#b0702c',emissiveIntensity:.7}),[-640,29,-388],W)}
  // the rest of the city, in the mix you see from a rooftop: slabs of flats, low streets with clay roofs, and a lot of trees
  for(let i=-52;i<52;i++)for(let j=-20;j<48;j++)for(let k=0;k<4;k++){
    const gx=(i+.5)*CELL+(k%2?27:-27),gz=-(j+.5)*CELL+(k>1?27:-27),x=C*gx+S*gz,z=-S*gx+C*gz,n=-z,v=rnd(),v2=rnd();
    if(x<-5200||x>5400||n>5200||!inside(x,n)||shore(x,n)<44)continue;
    if(x>-660&&x<-330&&n>-440&&n<200){if(v<.8&&Math.hypot(x+486,n-32)>66)for(let q=0;q<4;q++)trees.push([x+rnd(-24,24),n+rnd(-24,24),rnd(4,7)]);continue}if(x>-330&&x<-30&&n>200&&n<530){if(taken.every(t=>Math.hypot(t[0]-x,t[1]-n)>t[2]))for(let q=0;q<3;q++)trees.push([x+rnd(-20,20),n+rnd(-20,20),rnd(5,8)]);continue}if(taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]+24))continue;
    const green=()=>{for(let q=0;q<2;q++)trees.push([x+rnd(-26,26),n+rnd(-26,26),rnd(6,11)])};
    if(x>-420&&x<1650&&n<230){if(n<-620&&(x>420||v<.35)||x>1000)green();continue}                             // gardens and open land
    if(x>-560&&x<-250&&n>200&&n<560){if(x<-430||x>-330)green();continue}                      // the Padang and Esplanade Park
    if(x>1400&&x<2400&&n>1500&&n<2500)continue;
    const cbd=Math.exp(-(((x+860)/330)**2)-(((n+480)/440)**2)),orch=Math.exp(-(((x+1900)/700)**2)-(((n-1900)/420)**2)),far=Math.hypot(x,n);
    if(cbd>.22){if(v<.90){const h=24+cbd*rnd(40,150);add(x,n,rnd(26,40),rnd(24,38),h,v2<.4?0:v2<.8?2:7,rnd(.28,.46))}else green();continue}
    if(orch>.25&&v<.7){add(x,n,rnd(28,44),rnd(24,34),rnd(50,140),v2<.4?2:v2<.7?0:1,.36);continue}
    if(far<1900){if(v<.55){const h=rnd(9,18);add(x,n,rnd(34,50),rnd(14,20),h,4,.5)}else if(v<.68)add(x,n,rnd(30,44),rnd(18,28),rnd(30,84),v2<.5?1:2,.36);else green();continue}
    if(v<.26){if(k%2)continue;add(x,n,rnd(74,104),12,rnd(36,64),1,.30,GRID+(v2<.35?1.571:0))}
    else if(v<.31)add(x,n,rnd(20,28),rnd(20,28),rnd(70,120),1,.32);
    else if(v<.58)add(x,n,rnd(24,46),rnd(14,28),rnd(8,18),4,.3);
    else green();
  }
  // podiums, arcades and car parks: towers in the business district stand on something
  for(const[x,n,r]of taken.slice()){if(r>44||r<28||!(x<-250&&n>-1200&&n<0||x>-420&&x<-60&&n<-600)||shore(x,n)<r*1.5||Math.hypot(x-HERO.x,n+HERO.z)<8)continue;add(x+rnd(-5,5),n+rnd(-5,5),r*rnd(1.7,2.05),r*rnd(1.5,1.8),rnd(9,19),2,.80,n<-600&&x>-420?.30:GRID)}
  // the blocks behind the financial centre
  for(const[x,n,w,d,h,st]of[[-190,-930,46,30,142,2],[-118,-890,30,44,118,0],[-215,-1010,44,34,176,0],[-120,-1000,40,34,96,2],[-330,-960,42,36,205,0],[-395,-900,40,36,168,7],[-420,-1010,44,36,190,0],[-300,-1060,46,30,140,1],[-200,-1110,50,28,120,1],[-90,-1090,46,28,104,1],[-50,-960,34,34,82,2],[-470,-800,38,34,150,7],[-450,-900,36,34,132,0]]){if(taken.every(t=>Math.hypot(t[0]-x,t[1]-n)>t[2]+14)&&inside(x,n)&&shore(x,n)>40){plain(x,n,w,d,h,st,rnd(.34,.50),.30);add(x,n,w*1.35,d*1.4,rnd(8,15),2,.8,.30)}}
  const boxes=(list,parent)=>{const g=box(1,1,1);g.translate(0,.5,0);const o=new T.InstancedMesh(g,bldMat(),list.length),a=new Float32Array(list.length*4);list.forEach((b,i)=>{place(o,i,b[0],b[1],turn(b[2]));a.set(b[3],i*4)});g.setAttribute('aS',new T.InstancedBufferAttribute(a,4));parent.add(o)};
  // only what stands near the bay is drawn a second time for the reflection
  const nearBay=b=>Math.hypot(b[0][0]+250,b[0][2]-100)<1150;boxes(B.filter(nearBay),W);
  // the rest of the island in squares, so that what lies outside the picture costs nothing
  {const sq=new Map();for(const b of B)if(!nearBay(b)){const k=Math.floor(b[0][0]/1900)+'_'+Math.floor(b[0][2]/1900);sq.has(k)||sq.set(k,[]);sq.get(k).push(b)}for(const l of sq.values())boxes(l,U)}
  for(const b of B)if(Math.hypot(b[0][0],b[0][2])<2200&&b[1][1]>22&&b[1][0]<60)rooftop(b[0][0],b[1][1]+2,b[0][2],Math.min(b[1][0],b[1][2])*.52,b[2]);inst(box(1,1,1),std('#ffffff',{roughness:.8}),eq,U);
  inst(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(1.35,.95,.50)}),bright,W);inst(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(.85,1.05,1.35)}),cool,W);

  // coloured crowns and edge lights, the way the business district looks after dark. No names, only light.
  {const N=(x,n,y,w,h,d,rot,c)=>neon.push([[x,y,-n],[w,h,d],turn(rot),new T.Color(...c)]),blue=[.25,.85,3.2],red=[2.4,.20,.22],mag=[1.5,.35,1.7],ice=[1.9,2.3,2.8],gold=[3.0,1.7,.6],teal=[.2,2.4,2.2];
   const crown=(x,n,w,d,y,rot,c,h=2.4)=>{const q=turn(rot);for(const[a,b,l,m]of[[0,-d/2,w,.5],[0,d/2,w,.5],[-w/2,0,.5,d],[w/2,0,.5,d]]){const p=V(a,0,b).applyQuaternion(q);N(x+p.x,n-p.z,y,l*.98,h*.42,m,rot,c.map(v=>v*.22))}};
   crown(-975,-140,57,25,196,GRID,blue,4);crown(-830,-520,41,41,240,GRID,red,3);crown(-690,-500,45,39,174,GRID,ice,3);crown(-662,-262,47,35,154,GRID,blue,3);crown(-690,-140,43,35,122,GRID,gold,3);crown(-575,-92,39,37,172,GRID,ice,2);crown(-628,-50,39,33,118,GRID,mag,2);crown(-636,-455,35,31,148,GRID,teal,3);
   crown(-705,-640,47,35,138,GRID,ice,3);crown(-678,-868,49,41,225,GRID,red,3);crown(-545,-1000,41,55,221,GRID,ice,2);crown(-470,-1060,41,55,221,GRID,blue,2);crown(-1168,-745,41,41,231,GRID,gold,3);crown(-930,-970,41,31,234,GRID,blue,3);crown(-880,-760,45,31,174,GRID,mag,2);crown(-985,-690,43,35,197,GRID,ice,2);
   crown(-606,-290,41,31,110,GRID,ice,5);crown(-520,-228,39,35,60,GRID,blue,2);crown(-505,-470,47,33,56,GRID,mag,2);crown(-292,-850,37,27,226,.30,ice,2);for(const[x,n]of[[70,860],[150,900],[60,960],[150,985]])crown(x,n,41,31,178,.5,[1.6,1.9,2.6],2);
   // slim vertical lines of light
   for(const[x,n,w,d,h,c]of[[-690,-500,44,38,170,blue],[-662,-262,46,34,150,mag],[-975,-140,56,24,190,blue],[-575,-92,38,36,168,ice],[-930,-970,40,30,230,blue],[-606,-128,18,34,146,red],[-705,-640,46,34,134,ice]]){const q=turn(GRID);for(const e of[-1,1]){const p=V(e*w/2,0,d/2).applyQuaternion(q);N(x+p.x,n-p.z,2+h/2,.7,h,.7,GRID,c.map(v=>v*.22))}}
   inst(box(1,1,1),new T.MeshBasicMaterial({color:'#ffffff'}),neon,W)}
  // streets of lights that run on to the horizon
  for(let i=0;i<8200;i++){const g=rnd()<.5,u=(Math.floor(rnd(-46,46))+.5)*CELL,v=rnd(-5400,5400),gx=g?u:v,gz=g?v:u,x=C*gx+S*gz,n=S*gx-C*gz;if(Math.hypot(x,n)<900||n>5400||!inside(x,n))continue;const r=rnd();L.push({a:[x,9,-n],c:r<.72?[2.3,1.25,.45]:r<.94?[2.2,2.0,1.6]:r<.97?[.4,1.4,2.8]:[2.8,.3,.4],s:rnd(3.5,6)})}

  // the tower at the end of the flight, with its robot floor cut open
  {const H=HERO,[fx,fz]=H.face,cut=`{vec2 q=vW.xz-vec2(${fx.toFixed(3)},${fz.toFixed(3)});float o=dot(q,vec2(${HN[0].toFixed(5)},${HN[1].toFixed(5)})),a=dot(q,vec2(${(-HN[1]).toFixed(5)},${HN[0].toFixed(5)}));if(o>-1.&&abs(a)<17.&&vW.y>${H.floor}.&&vW.y<${(H.floor+3.42).toFixed(2)})discard;}`;
   // one long side leans in towards a sharp glass crown
   const n0=own.p.length,rg=(l,y0,y1)=>[[-l,20,y1+(y1>200?5:0)],[27,20,y0],[27,-20,y0],[-l-3,-20,y1],[-l-3,12,y1]];
   loft(H.x,-H.z,H.rot,[.37,3,.40,0],[rg(29,0,0),rg(25,70,70),rg(20,140,140),rg(14,H.h-6,H.h)]);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(own.p.splice(n0),3));g.setAttribute('normal',new T.Float32BufferAttribute(own.n.splice(n0),3));g.setAttribute('aS',new T.Float32BufferAttribute(own.s.splice(n0/3*4),4));mesh(g,bldMat({own:1,hero:1,cut}),null,W);
   const G=new T.Group();G.position.set(fx,0,fz);G.rotation.y=H.rot;W.add(G);const fin=std('#5f7288',{metalness:.6,roughness:.5}),F=[];for(const a of[-17.2,17.2])F.push([box(.4,3.7,.5),[a,H.floor+1.7,.1]]);for(let i=1;i<27;i++)F.push([box(41,.16,.5),[6.5,i*8.6,.2]]);mesh(merge(F),fin,null,G);
   mesh(box(34,.22,.3),new T.MeshBasicMaterial({color:new T.Color(2.0,1.6,1.05),fog:false}),[0,H.floor-.35,.3],G);beacon(H.x-8,-H.z,H.h)}
  {const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(own.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(own.n,3));g.setAttribute('aS',new T.Float32BufferAttribute(own.s,4));mesh(g,bldMat({own:1}),null,W)}

  // ---- Marina Bay Sands: three splayed towers under one long deck
  const white=std('#dfe3ea',{roughness:.55}),glow=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)}),warm=glow(3.4,2.2,1.2);
  const mbs=new T.Group();W.add(mbs);const ma=.21,mx=350,mn=-290;                          // axis leans east of north
  const along=(s,o=0)=>[mx+Math.sin(ma)*s+Math.cos(ma)*o,mn+Math.cos(ma)*s-Math.sin(ma)*o];
  const leg=(side)=>{const sp=new T.Shape(),N=16,a=[],b=[];for(let i=0;i<=N;i++){const t=i/N,y=t*194,c=side>0?4+25*Math.pow(1-t,1.9):-4-7*Math.pow(1-t,1.5);a.push([c-7.5,y]);b.push([c+7.5,y])}[...a,...b.reverse()].forEach((p,i)=>i?sp.lineTo(...p):sp.moveTo(...p));return new T.ExtrudeGeometry(sp,{depth:66,bevelEnabled:false})};
  const legs=[leg(1),leg(-1)],mM=bldMat({s:[.61,5,.33,-.22]});
  for(const s of[-122,0,122]){for(const g0 of legs){const g=g0.clone();g.translate(0,0,-33);g.rotateY(-ma);const[x,n]=along(s);g.translate(x,2,-n);mesh(g,mM,null,mbs)}
    const[x,n]=along(s);mesh(box(24,7,64),std('#2a3040',{roughness:.4}),[x,199,-n],mbs,[0,-ma,0]);for(const o of[-12.6,12.6]){const[a,b]=along(s,o);mesh(box(.5,.9,64),glow(.85,.70,1.6),[a,197,-b],mbs,[0,-ma,0])}
    for(const o of[-3,14])for(const y of[10,34]){const[a,b]=along(s,o);mesh(box(9,1,60),glow(1.5,.95,.5),[a,y,-b],mbs,[0,-ma,0])}}
  // the deck is a hull: round belly, pointed bow hanging out over the north end
  {const N=70,M=14,s0=-160,s1=196,hw=u=>19.5*Math.pow(Math.max(0,1-Math.pow(clamp((u-.52)/.48),2.3)),.72)*Math.pow(clamp(u/.035),.45),bend=u=>9*(1-Math.pow(2*u-1,2))-6,P=[],I=[],ends=[],cap=[],ci=[];
   for(let i=0;i<=N;i++){const u=i/N,w=Math.max(hw(u),.05),dp=9.5*Math.pow(w/19.5,.6),s=lerp(s0,s1,u);for(let j=0;j<=M;j++){const f=j/M*Math.PI,[x,n]=along(s,bend(u)+Math.cos(f)*w);P.push(x,208.5-Math.pow(Math.sin(f),.8)*dp,-n)}
     for(const e of[-1,1]){const[x,n]=along(s,bend(u)+e*w);cap.push(x,208.5,-n);if(i%2===0&&w>2)L.push({a:[x,210,-n],c:[2.6,2.1,1.4],s:1.3})}
     if(i){for(let j=0;j<M;j++){const a=(i-1)*(M+1)+j,b=i*(M+1)+j;I.push(a,a+1,b,b,a+1,b+1)}const a=2*i-2;ci.push(a,a+2,a+1,a+1,a+2,a+3)}}
   const mk=(p,i)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals();return g};
   const hm=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:'varying vec3 vP,vN,vV;void main(){vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
     fragmentShader:SKY+HAZEGLSL+'varying vec3 vP,vN,vV;void main(){vec3 n=normalize(vN);if(n.y>0.)n=-n;vec3 v=-normalize(vV);float d=clamp(-n.y,0.,1.);vec3 c=vec3(.42,.43,.47)*(vec3(.05,.08,.20)*(1.3-d*.7)+vec3(.42,.40,.74)*(.20+.80*d*d));vec3 r=reflect(-v,n);c+=skyCol(vec3(r.x,abs(r.y)+.02,r.z))*(.05+.5*pow(1.-max(dot(n,v),0.),4.));gl_FragColor=vec4(haze(c,vV),1.);}'});
   mesh(mk(P,I),hm,null,mbs);mesh(mk(cap,ci),std('#4a4640',{side:T.DoubleSide,roughness:.9,emissive:'#7a5530',emissiveIntensity:.25}),null,mbs);
   const[px,pn]=along(-20,-9);mesh(box(5,.5,146),glow(.30,1.15,1.5),[px,209,-pn],mbs,[0,-ma,0]);
   for(let i=0;i<110;i++){const s=rnd(-146,150),[x,n]=along(s,rnd(0,14));trees.push([x,n,rnd(1.4,2.6),208])}
   const deck=(g,m,s,o,y)=>{const[x,n]=along(s,o);g.rotateY(-ma);g.translate(x,y,-n);return mesh(g,m,null,mbs)};
   for(const[s,l,h]of[[122,24,11],[-122,26,11],[0,14,6]]){deck(box(15,h,l),bldMat({s:[.2,7,.5,0]}),s,8,208.5+h/2);deck(box(16.5,.5,l+1.5),std('#a7abb0'),s,8,208.8+h);for(let i=0;i<3;i++)deck(box(3,2.2,3.4),std('#8b9095'),s-l*.3+i*l*.3,8,210+h);deck(box(15.3,.35,l+.3),glow(1.5,.95,.5),s,8,209.2)}
   // sail-like canopies, sun loungers beside the pool and a timber bow
   {const cn=[],lg=[],um=[],wd=[];for(let i=0;i<24;i++){const s=-92+i*6.4;if(Math.abs(s)<11)continue;const[x,n]=along(s,7.5);cn.push([[x,212.6,-n],[9,.22,4.6],turn(-ma,0,.10)]);for(const e of[-1,1]){const[a,b]=along(s,7.5+e*3.8);um.push([[a,210.5,-b],[.22,4,.22]])}}
    for(let i=0;i<64;i++){const[x,n]=along(-92+i*2.25,-4.6);lg.push([[x,209.2,-n],[2.1,.45,.8],turn(-ma)])}for(let i=0;i<11;i++){const s=140+i*4.6,u=(s-s0)/(s1-s0),[x,n]=along(s,bend(u));wd.push([[x,208.75,-n],[Math.max(1,hw(u)*1.72),.25,4.5],turn(-ma)])}
    inst(box(1,1,1),std('#f1ede6',{emissive:'#ffc58a',emissiveIntensity:.42}),cn,mbs);inst(box(1,1,1),white,um.concat(lg),mbs);inst(box(1,1,1),std('#8a6646',{roughness:.8,emissive:'#7a4a22',emissiveIntensity:.35}),wd,mbs);
    for(let i=0;i<46;i++){const[x,n]=along(-150+i*6.7+rnd(-1,1),i%2?-12.5:13);palms.push([x,208.6,-n,rnd(5.5,8.5)])}}
   for(const[s,l]of[[62,40],[-62,46],[150,20]]){const[x,n]=along(s,5);mesh(box(10,3.4,l),std('#d8c4a8',{emissive:'#ffb06a',emissiveIntensity:.75}),[x,210.4,-n],mbs,[0,-ma,0])}}
  // the evening light show: blue beams that sweep slowly from the deck
  {const g=new T.CylinderGeometry(8,.6,1500,20,1,true);g.translate(0,750,0);const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying vec3 n,v;varying float h;void main(){h=position.y/1500.;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*vec3(normal.x,0.,normal.z);gl_Position=projectionMatrix*p;}',
     fragmentShader:'varying vec3 n,v;varying float h;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(.10,.34,1.6)*pow(f,2.2)*(.34*exp(-h*4.2)+.012)*(1.-smoothstep(.7,1.,h)),1.);}'});
   for(const[s,rx,rz]of[[-118,-.35,.95],[-52,-.12,.38],[40,.10,-.55],[118,.30,-1.0],[128,-.55,-.30]]){const[x,n]=along(s,2),o=mesh(g,m,[x,221,-n],W,[rx,0,rz]);o.frustumCulled=false;beams.push([o,rx,rz]);L.push({a:[x,222,-n],c:[1.2,2.6,7],s:5})}}
  // three halls along the water: ribbed shell roofs over a lit glass arcade
  {const sh=[],gl2=[],ms=[],au=[],bl=[];for(const[s,w,R0=46]of[[-262,150,62],[-128,92],[-22,92],[84,86]]){for(let i=0;i<17;i++){const k=i/16*2-1,sc=1-.30*k*k,[x,n]=along(s+k*w/2,-84);const g=new T.CylinderGeometry(R0*sc,R0*sc,w/17*.86,28,1,true,-1.02,2.04);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);if(i<16){const k2=(k+(i+1)/16*2-1)/2,s2=(1-.30*k2*k2)*R0,[a,b]=along(s+k2*w/2,-84),h=new T.CylinderGeometry(s2-.9,s2-.9,w/17*.5,28,1,true,-1.0,2.0);h.rotateZ(Math.PI/2);h.rotateY(Math.PI/2);au.push([h,[a,R0*.52*s2/R0-s2+5,-b],[0,-ma,0]])}sh.push([g,[x,R0*.52*sc-R0*sc+5,-n],[0,-ma,0]]);}
      const[x,n]=along(s,-84);{const[a,b]=along(s,-84-R0*.88);gl2.push([[a,6.5,-b],[9,9,w*.96],turn(-ma)]);bl.push([[a,11.6,-b],[10,.7,w*.96],turn(-ma)])}for(const e of[-.44,.44]){const[a,b]=along(s+e*w,-84);ms.push([[a,R0*.5,-b],[.7,R0*.95,.7]]);L.push({a:[a,R0*1.02,-b],c:[2.4,2.4,2.6],s:2})}}
   mesh(merge(au),new T.MeshBasicMaterial({color:new T.Color(.46,.37,.27),side:T.DoubleSide}),null,mbs);inst(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(.62,.44,.26)}),bl,mbs);
   mesh(merge(sh),std('#c3c6cb',{side:T.DoubleSide,roughness:.5,metalness:.1,emissive:'#6b5d6c',emissiveIntensity:.16}),null,mbs);const am=bldMat({s:[.3,4,.97,-.2]});for(const[p,z,q]of gl2){const o=mesh(box(...z),am,null,mbs);o.geometry.applyQuaternion(q);o.geometry.translate(...p)}inst(box(1,1,1),std('#dfe5ee'),ms,mbs);
   // the crystal pavilion on the water
   const cr=(x,n,k,r)=>{const g=new T.Group();g.position.set(x,1,-n);g.rotation.y=r;W.add(g);const ge=new T.CylinderGeometry(15*k,20*k,17*k,5,1).toNonIndexed(),p=ge.attributes.position;for(let i=0;i<p.count;i++){if(p.getY(i)>0){p.setY(i,p.getY(i)+p.getX(i)*.42);p.setX(i,p.getX(i)*1.35)}}ge.translate(0,9*k,0);ge.computeVertexNormals();
     const m2=new T.ShaderMaterial({vertexShader:'varying vec3 vP,vN,vV;void main(){vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:SKY+HAZEGLSL+'varying vec3 vP,vN,vV;void main(){vec3 n=normalize(vN),t=normalize(cross(vec3(0,1,0),n)+1e-4);vec2 q=vec2(dot(vP,t),vP.y)/2.4,w=fwidth(q)+1e-4;vec2 l=smoothstep(.04+w,vec2(.04),abs(fract(q-.5)-.5));float g=max(l.x,l.y)*(1.-smoothstep(.4,1.,max(w.x,w.y)));vec3 c=mix(vec3(1.0,.62,.26)*(.55+.5*vnoise(q*.7)),vec3(.12,.12,.13),g*.8);if(n.y>.6)c*=.5;gl_FragColor=vec4(haze(c,vV),1.);}'});mesh(ge,m2,null,g);mesh(cyl(23*k,22*k,2,5),std('#33383f'),null,g)};
   cr(212,-242,1.05,.4);
   mesh(new T.SphereGeometry(15,48,24,0,6.283,0,1.95),new T.ShaderMaterial({vertexShader:'varying vec3 vP,vV;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:SKY+HAZEGLSL+'varying vec3 vP,vV;void main(){float a=atan(vP.z,vP.x)*4.,y=vP.y/1.6,w=fwidth(y)+1e-4;float k=smoothstep(.10+w,.10,abs(fract(y)-.5))*(1.-smoothstep(.4,1.,w));vec3 c=vec3(1.,.66,.32)*(.42+.40*smoothstep(12.,-6.,vP.y))*(.85+.3*vnoise(vec2(a,y)));c=mix(c,vec3(.10,.13,.20),k*.6);gl_FragColor=vec4(haze(c,vV),1.);}'}),[172,5,352],W);mesh(cyl(17,16,2,48),std('#33383f'),[172,1.4,352],W);
   // the grandstand by the floating platform: along the promenade, on land, with the platform moored in front of it
   const g=new T.Group();g.position.set(134,3,-411);g.rotation.y=-2.95;W.add(g);const rows=[];for(let i=0;i<14;i++)for(let j=0;j<16;j++)rows.push([[-75+j*10,1+i*1.5,i*2.8],[9.4,1.6,2.6],undefined,['#3d5f9c','#3d5f9c','#b89a3c','#a34a3c','#4f8a5c'][(j/3.4+(i>7?1:0))|0]||'#3d5f9c']);{const m=std('#ffffff',{roughness:.9});m.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vec3(.17,.14,.12);')};inst(box(1,1,1),m,rows,g)}mesh(box(160,22,3),std('#7d8590'),[0,10,41],g);
   {const w=new T.ExtrudeGeometry(new T.Shape([[1.5,-3],[-39.5,-3],[-39.5,20],[1.5,.4]].map(q=>new T.Vector2(...q))),{depth:159,bevelEnabled:false});w.rotateY(Math.PI/2);w.translate(-79.5,0,0);mesh(w,std('#6d737c',{roughness:.9}),null,g)}
   mesh(box(120,2.2,83),std('#5d636b',{roughness:.85,emissive:'#6a6d72',emissiveIntensity:.12}),[0,-1.5,-79],g);mesh(box(100,.12,64),std('#3d5238',{roughness:1,emissive:'#4a5c40',emissiveIntensity:.16}),[0,-.35,-79],g);for(const x of[-48,0,48])mesh(box(6,.7,24),std('#7d8590'),[x,-1,-27],g)}

  // ---- ArtScience Museum: ten white petals
  {const G=[],P=10;for(let k=0;k<P;k++){const a=k/P*6.283+.3,H=20+26*Math.pow(.5+.5*Math.cos(a-2.4),1.3),N=18,M=12,pos=[],idx=[];
     for(let i=0;i<=N;i++){const t=i/N,r=4+37*Math.pow(t,.85),y=7+H*Math.pow(t,1.8),w=3.6+9.6*Math.pow(t,.7),dp=2+7*Math.sin(Math.min(1,t*1.15)*2.4);for(let j=0;j<=M;j++){const f=j/M*Math.PI,cx=Math.cos(f)*w,cy=-Math.sin(f)*dp;pos.push(Math.cos(a)*(r-cy*.55)-Math.sin(a)*cx,y+cy,Math.sin(a)*(r-cy*.55)+Math.cos(a)*cx)}}
     for(let i=0;i<N;i++){for(let j=0;j<M;j++){const p=i*(M+1)+j;idx.push(p,p+1,p+M+1,p+1,p+M+2,p+M+1)}const p=i*(M+1);idx.push(p,p+M+1,p+M,p+M,p+M+1,p+2*M+1)}
     const c=pos.length/3;pos.push(...[0,1,2].map(q=>(pos[(N*(M+1))*3+q]+pos[(N*(M+1)+M)*3+q])/2));for(let j=0;j<M;j++)idx.push(N*(M+1)+j,N*(M+1)+j+1,c);
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();G.push([g])}
   mesh(merge(G),new T.MeshStandardMaterial({color:'#f3f1ee',roughness:.5,side:T.DoubleSide,emissive:'#b9b4c8',emissiveIntensity:.17}),[196,3,-22],W);mesh(cyl(24,28,3,48),std('#7a7f88'),[196,3.5,-22],W);mesh(new T.RingGeometry(32,46,60),glow(.015,.09,.14),[196,3.3,-22],W,[-1.571,0,0])
   for(let k=0;k<30;k++){const a=k/30*6.283;L.push({a:[196+Math.cos(a)*30,5,-22+Math.sin(a)*30],c:[2.4,1.4,2.2],s:4})}}

  // ---- Esplanade: two spiked domes
  {const sp=[],D=[[-215,430,48,31,34,.5],[-140,450,40,27,30,-.35]],gd=new T.SphereGeometry(1,48,20,0,6.283,0,1.571);
   for(const[x,n,a,h,b,r]of D){const m=mesh(gd,new T.MeshStandardMaterial({color:'#5d6470',metalness:.5,roughness:.35,emissive:'#ffa040',emissiveIntensity:.95}),[x,3,-n],W,[0,r,0]);m.scale.set(a,h,b);
     for(let i=1;i<17;i++){const f=i/17*1.5,c=Math.round(46*Math.sin(f)+4);for(let j=0;j<c;j++){const g=(j+(i%2)*.5)/c*6.283,p=V(Math.sin(f)*Math.cos(g)*a,Math.cos(f)*h,Math.sin(f)*Math.sin(g)*b),nr=V(p.x/a/a,p.y/h/h,p.z/b/b).normalize();p.addScaledVector(nr,1).applyAxisAngle(V(0,1,0),r);nr.applyAxisAngle(V(0,1,0),r);sp.push([[p.x+x,p.y+3,p.z-n],[1.9,3.4,1.1],new T.Quaternion().setFromUnitVectors(V(0,1,0),nr.add(V(0,-.35,0)).normalize())])}}}
   inst(new T.ConeGeometry(1,1,4),std('#c9ccd0',{metalness:.35,roughness:.5,emissive:'#c08a4a',emissiveIntensity:.50}),sp,W)}

  // ---- Singapore Flyer
  const fly=new T.Group();fly.position.set(640,92,-352);fly.rotation.y=.62;W.add(fly);const wheel=new T.Group();fly.add(wheel);
  {const m=std('#e6ebf2',{emissive:'#3b55c8',emissiveIntensity:.9});for(const z of[-3.2,3.2])mesh(new T.TorusGeometry(75,.7,8,160),m,[0,0,z],wheel);mesh(new T.TorusGeometry(71.5,.35,6,160),m,null,wheel);
   const sp=[];for(let i=0;i<56;i++){const a=i/56*6.283;sp.push([cyl(.13,.13,74,4),[Math.cos(a)*37,Math.sin(a)*37,0],[0,0,a+1.571]])}mesh(merge(sp),std('#aab4cc',{emissive:'#2a3a8a',emissiveIntensity:.7}),null,wheel);
   const pod=[];for(let i=0;i<28;i++){const a=i/28*6.283;pod.push([[Math.cos(a)*79.5,Math.sin(a)*79.5,0],[2.1,2.1,3.6]]);L.push({a:[0,0,0],c:[0,0,0],s:.1})}inst(new T.SphereGeometry(1,16,12),new T.MeshStandardMaterial({color:'#dfe8f5',emissive:'#ffd9a0',emissiveIntensity:1.5}),pod,wheel);
   const rl=[];for(let i=0;i<168;i++){const a=i/168*6.283;rl.push({a:[Math.cos(a)*75.5,Math.sin(a)*75.5,0],c:i%6<3?[.5,1.1,4]:[2.6,.7,3.4],s:3})}lights(rl,wheel,{fog:1});
   const lg=std('#d5dbe5');for(const z of[-1,1])for(const x of[-1,1])mesh(tube([[x*34,-90,z*24],[x*16,-42,z*12],[0,0,z*5]],1.5,16,8),lg,null,fly);mesh(cyl(3.4,3.4,14,24),lg,null,fly,[1.571,0,0]);mesh(cyl(40,44,12,40),new T.MeshStandardMaterial({color:'#aab',emissive:'#ffb676',emissiveIntensity:.6}),[0,-84,0],fly)}

  // ---- Gardens by the Bay: Supertrees, skyway and the two glass domes
  {const trunk=new T.LatheGeometry([[2.9,0],[2.1,.12],[1.75,.4],[1.9,.62],[2.7,.78],[4.4,.88]].map(p=>new T.Vector2(p[0],p[1]*42)),20),ribs=[],N=22;
   for(let i=0;i<N;i++){const a=i/N*6.283,c=Math.cos(a),s=Math.sin(a),r=(q,y,tw=0)=>[Math.cos(a+tw)*q,y*42,Math.sin(a+tw)*q];ribs.push([tube([r(2.8,.0),r(2.2,.4),r(3.1,.70),r(6.2,.86),r(11,.965),r(14.5,1)],.20,12,4)]);ribs.push([tube([r(3.1,.70),r(6.2,.86,.14),r(11,.965,.2),r(14.5,1,.14)],.15,7,4)])}
   for(const[q,y]of[[6.2,.862],[9.5,.94],[14.5,1]]){const g=new T.TorusGeometry(q,.2,4,44);g.rotateX(1.571);ribs.push([g,[0,y*42,0]])}
   const T1=[[705,-455,50],[672,-430,42],[738,-482,42],[690,-500,37],[728,-425,37],[655,-470,30],[752,-440,30],[700,-405,30],[668,-515,25],[765,-515,25],[640,-440,25],[718,-530,30],[860,-560,30],[885,-590,25],[905,-545,37],[600,-330,30],[585,-360,25],[620,-300,37]];
   const gr=merge(ribs);
   const li=T1.map(([x,n,h])=>[[x,3,-n],[h/42,h/42,h/42]]);inst(trunk,new T.MeshStandardMaterial({color:'#2f4a30',roughness:.95,emissive:'#4a2a66',emissiveIntensity:.24}),li,U);
   inst(gr,new T.MeshStandardMaterial({color:'#8c7088',emissive:'#9a4aa8',emissiveIntensity:.24,roughness:.6}),li,U);
   // planted canopies between the branches
   inst(new T.LatheGeometry([[3,.70],[4.4,.79],[6.1,.857],[8.5,.915],[11,.962],[14.3,.997]].map(p=>new T.Vector2(p[0],p[1]*42)),32),new T.MeshStandardMaterial({color:'#3a5a34',emissive:'#6a2a7a',emissiveIntensity:.20,roughness:.9,side:T.DoubleSide,transparent:true,opacity:.5,depthWrite:false}),li,U);
   for(const[x,n,h]of T1){for(let i=0;i<26;i++){const a=i/26*6.283,q=14.4*h/42;L.push({a:[x+Math.cos(a)*q,3+h,-n+Math.sin(a)*q],c:i%2?[1.9,.7,3.0]:[1.0,1.2,3.4],s:1.3})}L.push({a:[x,8,-n],c:[1.0,.35,1.7],s:24});L.push({a:[x,3+h*.8,-n],c:[.55,.2,1.0],s:20})}
   const sk=[];for(let i=0;i<=14;i++){const a=-.9+i/14*2.5;sk.push([705+Math.cos(a)*34,25,455-Math.sin(a)*34])}mesh(tube(sk,.9,60,6),new T.MeshStandardMaterial({color:'#ffd75a',emissive:'#ffb020',emissiveIntensity:1.2}),null,W);
   for(const[x,n,a,h,b,r,c]of[[815,-150,86,38,48,.5,'#8fb4d8'],[950,-250,54,58,38,.75,'#86c0d4']]){const g=new T.SphereGeometry(1,64,24,0,6.283,0,1.571),p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i);p.setXYZ(i,X+.30*Y*Y,Y,p.getZ(i))}g.computeVertexNormals();
     const G=new T.Group();G.position.set(x,3,-n);G.rotation.y=r;G.scale.set(a,h,b);U.add(G);mesh(g,new T.MeshStandardMaterial({color:'#33434f',metalness:.6,roughness:.16,emissive:c,emissiveIntensity:.24}),null,G);
     const rb=[];for(let i=1;i<20;i++){const u=-1+2*i/20,w=Math.sqrt(1-u*u),pt=[];for(let j=0;j<=16;j++){const f=j/16*Math.PI,Y=Math.sin(f)*w;pt.push([u+.30*Y*Y,Y*1.012,Math.cos(f)*w*1.012])}rb.push([tube(pt,.007,26,4)])}mesh(merge(rb),std('#f4f7fa',{emissive:'#aab6c4',emissiveIntensity:.45}),null,G)}
   const lanes=[[[470,-120],[560,-260],[640,-380],[700,-455],[790,-520],[900,-570],[1040,-700],[1180,-900]],[[700,-455],[740,-340],[790,-230],[900,-160],[1040,-90]],[[640,-380],[560,-520],[600,-700],[760,-850],[980,-960]],[[900,-570],[1020,-430],[1150,-330],[1290,-260]],[[760,-850],[1000,-760],[1230,-620],[1400,-560]]].map(p=>new T.CatmullRomCurve3(p.map(([x,n])=>V(x,3.3,-n)))),lp=[];
   for(const c of lanes){const n=Math.round(c.getLength()/9),P=c.getSpacedPoints(n),pos=[],id=[];P.forEach((p,i)=>{lp.push(p);const t=c.getTangentAt(i/n);for(const w of[-3.6,3.6])pos.push(p.x-t.z*w,p.y,p.z+t.x*w);if(i)id.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);if(i%3===0)for(const w of[-6,6])L.push({a:[p.x-t.z*w,6,p.z+t.x*w],c:[2.4,1.8,1.05],s:2.4},{a:[p.x-t.z*w,5,p.z+t.x*w],c:[.16,.16,.08],s:26})});
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(id);g.computeVertexNormals();mesh(g,std('#8c8478',{roughness:1,side:T.DoubleSide,emissive:'#c89a60',emissiveIntensity:.28}),null,W)}
   for(let i=0;i<7600;i++){const x=rnd(420,1480),n=rnd(-1350,150);if(vnoise2(x*.012,n*.012)>.34&&lp.every(p=>Math.hypot(p.x-x,p.z+n)>9)&&inside(x,n)&&shore(x,n)>14&&Math.hypot(x-815,n+150)>92&&Math.hypot(x-950,n+250)>66&&Math.hypot(x-705,n+455)>30)trees.push([x,n,rnd()<.3?rnd(8,11.5):rnd(4.2,7.5)])}
   for(let i=0;i<260;i++){const x=rnd(450,1400),n=rnd(-1100,120);if(inside(x,n)&&shore(x,n)>10)L.push({a:[x,6,-n],c:rnd()<.8?[1.7,1.1,.55]:[.6,1.5,.8],s:3})}}

  // ---- Merlion, its jet, and the Helix Bridge
  {const m=new T.MeshStandardMaterial({color:'#f4f2ec',emissive:'#a08a70',emissiveIntensity:.8,roughness:.6}),g=new T.Group();g.position.set(-326,2,-92);g.rotation.y=.15;W.add(g);
   mesh(merge([[new T.LatheGeometry([[0,0],[3.4,0],[3,1],[2.1,2.2],[2.4,4],[2.3,6],[1.7,7.4],[0,7.6]].map(p=>new T.Vector2(...p)),24)],[new T.SphereGeometry(1.9,24,18),[.35,8.3,0]],[new T.SphereGeometry(1,16,12),[1.9,7.9,0],0,[1.1,.8,.9]],[new T.TorusGeometry(1.7,.62,8,20),[-.2,8.4,0],[0,1.571,0]],[new T.ConeGeometry(.45,.9,8),[.1,10.2,.9]],[new T.ConeGeometry(.45,.9,8),[.1,10.2,-.9]],[new T.TorusGeometry(2.4,.7,8,20,3.6),[-1.8,2.6,0],[0,0,1.6]]]),m,null,g);mesh(cyl(4.4,5,2,28),std('#9a9a98'),[0,0,0],g);
   const jet=[];for(let i=0;i<150;i++){const u=i/150;jet.push({a:[2.8+u*17,8+u*3.2-u*u*13,rnd(-.4,.4)*u],c:[.55,.65,.8],s:.7+u*1.0})}lights(jet,g,{fog:1});L.push({a:[-322,6,-92],c:[2.2,1.7,1.1],s:18});
   const a=[250,150],b=[455,402],h1=[],h2=[],h3=[],hn=90,lp=[];for(let i=0;i<=hn;i++){const u=i/hn,f=u*6.283*5.5,bx=lerp(a[0],b[0],u)+Math.sin(u*Math.PI)*34,bn=lerp(a[1],b[1],u)-Math.sin(u*Math.PI)*10;const o=(r,p)=>[bx+Math.cos(f+p)*r*.75,9.5+Math.sin(f+p)*r,-bn+Math.cos(f+p)*r*.6];h1.push(o(5.4,0));h2.push(o(4.7,3.14));h3.push([bx,6.6,-bn]);lp.push({a:h1[i],c:[3.4,1.0,2.6],s:1.6},{a:h2[i],c:[.9,1.2,3.8],s:1.6})}
   const hm=std('#cfd6e2',{metalness:.8,roughness:.3,emissive:'#5a2a8a',emissiveIntensity:.6});mesh(tube(h1,.32,360,6),hm,null,W);mesh(tube(h2,.26,360,6),hm,null,W);mesh(tube(h3,1.5,120,6),std('#555b66'),null,W);L.push(...lp)}

  // ---- National Stadium, bridges, barrage and roads with traffic
  {const s=mesh(new T.SphereGeometry(1,64,20,0,6.283,0,1.571),new T.MeshStandardMaterial({color:'#e8edf4',emissive:'#8ea6d8',emissiveIntensity:.5}),[1880,2,-2060],W);s.scale.set(155,82,155)}
  const roads=[[[-3000,-1650],[-1500,-1500],[-300,-1380],[600,-1100],[1000,-560],[1090,-120],[1010,200],[930,520],[1150,980],[1900,1250],[3200,1000],[7000,1500]],[[430,430],[250,470],[-60,500],[-330,420],[-380,170],[-440,-60],[-470,-330],[-420,-520],[-250,-620],[60,-620],[420,-560]],[[-900,1400],[-420,560],[-330,420]],[[-4200,1200],[-1800,1500],[-900,1400],[600,1500],[1500,2700],[5200,3600]],[[520,-1040],[500,-700],[470,-300],[430,60],[440,430],[620,620],[1100,900]]];
  const trail=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...looks(),uT:time},vertexShader:SKY+HAZEV+'varying vec2 q;varying vec3 vW;varying vec4 vF;void main(){q=uv;vW=position;vec4 w=modelMatrix*vec4(position,1.);vF=hazeAt(w.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:SKY+LOOK+`uniform float uT;varying vec2 q;varying vec3 vW;varying vec4 vF;void main(){float s=sign(q.y),a=abs(q.y),l=(a-1.6)/3.3,id=floor(l),f=fract(l)-.5,w=max(fwidth(l),.001),on=step(0.,l)*step(l,3.);
      vec3 c=vec3(.060,.062,.068)*(UPSKY*2.+street(vW.xz)*.55);float px=fwidth(q.x),line=(1.-smoothstep(.03+w,.05+w,abs(abs(f)-.5)))*step(.5,fract(q.x/12.));c+=vec3(.16,.15,.13)*line*on*(1.-smoothstep(.3,1.,w))*.5;
      float u=q.x*s*-1.+uT*(17.+id*3.),k=floor(u/38.+id*.37),t=fract(u/38.+id*.37),h=hash(vec2(k,id+s*7.));
      float car=step(.34,h)*smoothstep(.0,.42,t)*(1.-smoothstep(.93,.97,t)),core=exp(-f*f/(.018+w*w*.5))*.13/sqrt(.018+w*w*.5);float av=.27;car=mix(car,av,smoothstep(6.,30.,px));
      vec3 tl=s>0.?vec3(2.6,.16,.06):vec3(2.7,2.05,1.25);c+=tl*car*core*on*(.7+.6*h);gl_FragColor=vec4(mix(c,vF.rgb,vF.a),1.);}`});
  for(const r of roads){const hgt=p=>{const d=Math.abs(p[1]-40);return p[0]>850&&p[0]<1300&&d<620?3+27*Math.pow(1-d/620,1.0):3.4},c=new T.CatmullRomCurve3(r.map(p=>V(p[0],hgt(p),-p[1]))),len=c.getLength(),n=Math.round(len/46),P=c.getSpacedPoints(n);
    const pos=[],id=[];P.forEach((p,i)=>{const t=c.getTangentAt(i/n),sx=-t.z,sz=t.x,k=1/Math.hypot(sx,sz);p.y=hgt([p.x,-p.z]);for(const w of[-13,13])pos.push(p.x+sx*k*w,p.y,p.z+sz*k*w);if(i)id.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);
      for(const w of[-14,14])L.push({a:[p.x+sx*k*w,p.y+9,p.z+sz*k*w],c:[2.2,1.62,1.0],s:3.1});
      if(i&&p.y>9&&i%2)mesh(box(5,p.y,20),std('#3d4350'),[p.x,p.y/2-1,p.z],W);
      if(i)for(let q=0;q<(p.y>9||r===roads[0]?1:1);q++)for(const w of[-1,1]){const o=w*(3+rnd()*7),A=P[i-1],BB=p,f=[A.x+sx*k*o,A.y+1.4,A.z+sz*k*o],g=[BB.x+sx*k*o,BB.y+1.4,BB.z+sz*k*o];L.push({a:w>0?f:g,b:w>0?g:f,c:w>0?[1.5,.32,.12]:[3.0,2.3,1.4],s:2.2,v:.30,p:rnd()})}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(P.flatMap((_,i)=>[i*len/n,-13,i*len/n,13]),2));g.setIndex(id);mesh(g,trail,null,W)}
  {const bs=[];for(let i=0;i<9;i++)bs.push([box(18,9,12),[1572+i*30,4,602-i*4]]);mesh(merge(bs),std('#b9bec8'),null,W);mesh(box(280,2,10),std('#8a8f99'),[1690,9,586],W)}
  // promenade lamps around the bay
  for(let i=11;i<41;i++){const[a,b]=COAST[i],[c,d]=COAST[i+1],n=Math.max(1,Math.round(Math.hypot(c-a,d-b)/13));for(let j=0;j<n;j++){const x=lerp(a,c,j/n),y=lerp(b,d,j/n),k=9/Math.hypot(c-a,d-b);for(const s of[1,-1]){const X=x-(d-b)*k*s*1.6,Y=y+(c-a)*k*s*1.6;if(inside(X,Y)){if(j%3===1)palms.push([X,3,-Y,rnd(9,13)]);else if(rnd()<.8)trees.push([X,Y,rnd(3,4.6)])}}}for(let j=0;j<n;j++)L.push({a:[lerp(a,c,j/n),6.5,-lerp(b,d,j/n)],c:[2.6,1.65,.85],s:3})}

  // ---- port, ships and boats
  {const cr=[],bx=[],col=['#a63a2b','#2d5f8a','#c98a2b','#3f7a55','#8a8f96','#d8dadc'],crane=merge([[box(2,42,2),[-9,21,-8]],[box(2,42,2),[-9,21,8]],[box(2,42,2),[9,21,-8]],[box(2,42,2),[9,21,8]],[box(3,3,92),[0,43,-26]],[box(20,3,3),[0,42,-8]],[box(20,3,3),[0,42,8]],[box(2,24,2),[0,55,4]],[tube([[0,66,4],[0,45,-66]],.4,6,4)]]);
   for(let i=0;i<16;i++){const x=-1750-i*105,n=lerp(-2110,-2330,i/16);cr.push([[x,3,-n+4],[1,1,1],turn(Math.PI),i%3?'#3a6ea5':'#b9493a']);for(let j=0;j<16;j++)bx.push([[x+rnd(-48,48),3+rnd(2,7),-n-50-(j%4)*26],[24,rnd(6,18),12],turn(0),col[rnd(6)|0]]);L.push({a:[x,46,-n],c:[3,2.4,1.5],s:9})}
   inst(crane,std('#ffffff',{roughness:.7}),cr,W);
   const sh=[],sb=[],sc=[],ship=(x,n,l,r)=>{const u=turn(r),w=l*.15,o=(a,y,b=0)=>{const p=V(a,0,b).applyQuaternion(u);return[x+p.x,y,-n+p.z]};sh.push([o(0,3),[l,9,w],u,rnd()<.5?'#5a2320':'#1d2a3c']);sb.push([o(-l*.38,17),[l*.09,22,w*.9],u]);for(let i=0;i<12;i++)sc.push([o(lerp(-l*.28,l*.42,i/11),9+rnd(3,8)),[l*.054,rnd(9,17),w*.92],u,col[rnd(6)|0]]);
     L.push({a:o(l*.46,18),c:[3,2.6,1.9],s:5},{a:o(-l*.38,31),c:[3.4,2.7,1.8],s:7},{a:o(-l*.33,14),c:[2.6,1.8,1],s:9},{a:o(0,14),c:[2,1.4,.8],s:5})};
   [[2300,-1500,240,.3],[2900,-2100,300,.5],[1500,-2300,260,.15],[3500,-1300,210,.4],[700,-2900,320,.1],[4300,-2400,280,.55],[-400,-2700,230,-.1],[2000,-3300,300,.2],[5200,-1500,240,.5],[3300,-3300,330,.35],[-1700,-2235,300,3.2],[-2350,-2350,300,3.2],[200,-3700,260,.2],[5000,-3500,300,.3],[1300,-4300,280,.1]].forEach(a=>ship(...a));
   for(let i=0;i<40;i++)L.push({a:[rnd(-3000,8000),12,rnd(2600,8000)],c:[2.4,1.8,1.1],s:9});
   const ub=box(1,1,1);inst(ub,std('#fff',{roughness:.7}),sh.concat(sc,bx),W);inst(ub,new T.MeshStandardMaterial({color:'#e8e8e4',emissive:'#ffcf94',emissiveIntensity:.5}),sb,W);
   const bt=[];for(const[x,n,r]of[[-120,-60,.4],[40,120,1.2],[-220,-260,2],[70,-330,.8],[640,235,.5],[-60,250,2.6],[960,150,.2]]){bt.push([[x,1.6,-n],[14,2,4.4],turn(r)],[[x,3.4,-n],[8,1.8,3.8],turn(r)]);for(let i=0;i<8;i++){const p=V(-6+i*1.7,0,0).applyQuaternion(turn(r));L.push({a:[x+p.x,4.9,-n+p.z],c:[3,1.4,.6],s:1.4})}}inst(ub,std('#4a3a30',{emissive:'#c08048',emissiveIntensity:.16}),bt,W)}
  // street trees around the hotel and on the open land behind the towers
  for(let i=0;i<260;i++){const s=rnd(-250,240),[x,n]=along(s,rnd()<.5?rnd(48,64):rnd(70,96));if(inside(x,n)&&shore(x,n)>10&&x<540)trees.push([x,n,rnd(4,7)])}
  for(let i=0;i<1500;i++){const x=rnd(-1500,60),n=rnd(-1750,-640);if(vnoise2(x*.009+4,n*.009)>.42&&inside(x,n)&&shore(x,n)>12&&taken.every(t=>Math.hypot(t[0]-x,t[1]-n)>t[2]+8))trees.push([x,n,rnd(4,8.5)])}
  // the greenery of the district stands in the middle of its blocks, and lamps, not trees, line the streets
  for(let i=-10;i<3;i++)for(let j=-10;j<12;j++)for(let q=0;q<7;q++){const gx=(i+.5)*CELL+rnd(-31,31),gz=(j+.5)*CELL+rnd(-31,31),x=C*gx+S*gz,n=S*gx-C*gz,r=rnd(3.4,6);
    if(x<-1000||x>60||n<-1250||n>-560&&x>-420||n>200||!inside(x,n)||shore(x,n)<30||taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]*.9)||B.some(b=>Math.hypot(b[0][0]-x,b[0][2]+n)<Math.hypot(b[1][0],b[1][2])/2+r))continue;trees.push([x,n,r])}
  for(let i=-16;i<3;i++)for(let k=-1000;k<1100;k+=60)for(const o of[-9,9])for(const g of[0,1]){if(rnd()<.35)continue;const gx=g?k:i*CELL+o,gz=g?-i*CELL+o:-k,x=C*gx+S*gz,n=S*gx-C*gz;
    if(x<-1000||x>60||n<-1250||n>-560&&x>-420||n>200||!inside(x,n)||shore(x,n)<30||taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]*.9))continue;L.push({a:[x,7,-n],c:[2.4,1.7,1.0],s:2.6})}
  // cars on the streets of the business district
  for(let i=0;i<420;i++){const g=rnd()<.5,u=Math.floor(rnd(-14,3))*CELL,k=rnd(-900,900),w=rnd()<.5?1:-1,at=(q)=>{const gx=g?q:u+w*2.6,gz=g?-u+w*2.6:-q;return[C*gx+S*gz,S*gx-C*gz]},[x,n]=at(k),[x2,n2]=at(k+w*90);
    if(x<-1050||x>80||n<-1250||n>-560&&x>-420||n>200||!inside(x,n)||!inside(x2,n2)||shore(x,n)<34||taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]||Math.hypot(t[0]-x2,t[1]-n2)<t[2]))continue;const p=rnd();L.push({a:[x,3.6,-n],b:[x2,3.6,-n2],c:rnd()<.5?[2.6,.30,.12]:[3.0,2.5,1.7],s:1.7,v:.10,p})}
  {const cars=[],paint=['#c9ccd0','#e6e7e8','#2a2c30','#101114','#6c7077','#7a1f1c','#1f3352','#b8a98a'];
   for(let i=0;i<1500;i++){const g=rnd()<.5,u=Math.floor(rnd(-14,3))*CELL,k=rnd(-1000,1000),w=rnd()<.5?1:-1,o=w*(rnd()<.55?6.0:2.2),gx=g?k:u+o,gz=g?-u+o:-k,x=C*gx+S*gz,n=S*gx-C*gz;if(Math.abs(((k/CELL%1)+1)%1-.5)>.42)continue;
     if(x<-1050||x>40||n<-1250||n>-560&&x>-420||n>200||!inside(x,n)||shore(x,n)<34||taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]*.9))continue;const back=w>0?1:-1;cars.push([[x,3.05,-n],[1,1,1],turn((g?0:1.5708)+GRID),paint[rnd(8)|0]]);if(Math.abs(o)<4){const q=turn((g?0:1.5708)+GRID),p=V(2.3*back,.7,0).applyQuaternion(q);L.push({a:[x+p.x,3.7,-n+p.z],c:[2.4,2.0,1.4],s:1.2},{a:[x-p.x,3.7,-n-p.z],c:[2.0,.16,.08],s:1.0})}}
   inst(merge([[box(4.5,.75,1.8),[0,.62,0]],[box(2.4,.62,1.6),[-.15,1.28,0]]]),std('#ffffff',{roughness:.28,metalness:.35}),cars,U)}
  // light on Marina Bay Sands from the plaza, planes on approach to Changi
  for(let i=0;i<5;i++){const y=560+i*170;L.push({a:[2600+i*1500,y,-2600-i*150],c:[4,3.8,3.4],s:11},{a:[2600+i*1500,y,-2612-i*150],c:[5,.3,.3],s:7,k:.8})}
  for(let i=0;i<2600;i++){const x=rnd(-1100,60),n=rnd(-1250,560);if(!inside(x,n)||shore(x,n)<16||taken.some(t=>Math.hypot(t[0]-x,t[1]-n)<t[2]*.85))continue;const k=rnd();L.push({a:[x,rnd(3.5,9),-n],c:k<.74?[2.6,1.5,.62]:k<.93?[2.4,2.1,1.6]:k<.97?[.5,1.5,2.4]:[2.6,.5,.4],s:rnd(1.4,3.2)})}
  lights(L.concat(roofs),W,{fog:1});
  const lawn=x=>{x.beginPath();[[430,60],[420,-560],[60,-640],[60,-1500],[1700,-1500],[1700,300],[900,180],[620,250]].forEach(([a,b],i)=>i?x.lineTo(a,-b):x.moveTo(a,-b));x.fill()};
  map.value=plan(BK.small?1024:2048,x=>{const N=(x0,n0,w,h,c)=>{x.fillStyle=c;x.fillRect(x0,-n0-h,w,h)};
    x.fillStyle='#6d6c68';x.fillRect(PLAN.x0,PLAN.z0,PLAN.w,PLAN.h);
    // paving, block by block, then streets with a paler centre line
    x.save();x.rotate(-GRID);for(let i=-26;i<26;i++)for(let j=-26;j<26;j++){const v=rnd();x.fillStyle=v<.14?'#3c5236':v<.5?'#6b6964':v<.75?'#7c7973':'#565a5f';x.fillRect(i*CELL+7,j*CELL+7,CELL-14,CELL-14);for(let q=0;q<5;q++){x.fillStyle=rnd()<.3?'#425a3a':'#85817a';x.fillRect(i*CELL+10+rnd(76),j*CELL+10+rnd(76),rnd(8,26),rnd(8,26))}}
    for(let i=-27;i<27;i++){x.fillStyle='#4b4c4f';x.fillRect(i*CELL-5,-3400,10,6800);x.fillRect(-3400,i*CELL-5,6800,10);x.fillStyle='#8f8a7c';x.fillRect(i*CELL-.4,-3400,.8,6800);x.fillRect(-3400,i*CELL-.4,6800,.8)}x.restore();
    // the gardens and the open lawns south of the hotel
    x.fillStyle='#3d5a34';lawn(x);
    for(let i=0;i<900;i++){x.fillStyle=['#4b6b3a','#35502e','#5b7340','#456238'][rnd(4)|0];x.globalAlpha=.5;x.beginPath();x.ellipse(rnd(430,1650),rnd(-150,1450),rnd(10,46),rnd(8,30),rnd(3),0,7);x.fill()}x.globalAlpha=1;
    for(const[a,b,w,h,r]of[[70,-760,150,120,.2],[250,-770,150,130,.2],[90,-930,170,130,.2],[300,-950,130,140,.2],[-120,-930,150,120,.3]]){x.save();x.translate(a+w/2,-b-h/2);x.rotate(-r);x.fillStyle='#5f7a3c';x.fillRect(-w/2,-h/2,w,h);x.fillStyle='#8b8a4e';x.fillRect(-w*.1,-h/2,w*.22,h);x.strokeStyle='#8d877a';x.lineWidth=4;x.strokeRect(-w/2,-h/2,w,h);x.restore()}
    // the Padang: two playing fields
    for(const[a,b]of[[-470,330],[-470,440]]){x.save();x.translate(a+45,-b-48);x.rotate(-.15);x.fillStyle='#4f7a3f';x.fillRect(-46,-50,92,98);x.strokeStyle='#a9bc9a';x.lineWidth=1.2;x.strokeRect(-38,-42,76,82);x.beginPath();x.arc(0,-1,10,0,7);x.stroke();x.restore()}
    // pale paving along the water
    x.strokeStyle='#8f877a';x.lineJoin='round';x.lineWidth=26;x.beginPath();COAST.slice(11,42).forEach(([a,b],i)=>i?x.lineTo(a,-b):x.moveTo(a,-b));x.stroke();
    // footprints darken the ground around them
    x.shadowColor='rgba(0,0,0,.85)';x.shadowBlur=BK.small?14:26;x.fillStyle='rgba(10,12,16,.75)';for(const t of taken){x.beginPath();x.arc(t[0],-t[1],t[2]*.62,0,7);x.fill()}for(const b of B){if(Math.abs(b[0][0])>1700||Math.abs(b[0][2])>1700)continue;x.save();x.translate(b[0][0],b[0][2]);x.rotate(-b[2]);x.fillRect(-b[1][0]/2,-b[1][2]/2,b[1][0],b[1][2]);x.restore()}x.shadowBlur=0});
  light.value=plan(BK.small?512:1024,x=>{x.fillStyle='#150f09';x.fillRect(PLAN.x0,PLAN.z0,PLAN.w,PLAN.h);x.globalCompositeOperation='lighter';const dot={};
    // streets glow along their length, but not across the lawns
    x.globalAlpha=.34;x.save();x.rotate(-GRID);x.fillStyle='#ffc590';for(let i=-34;i<34;i++){x.fillRect(i*CELL-9,-3400,18,6800);x.fillRect(-3400,i*CELL-9,6800,18)}x.restore();x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle='#150f09';lawn(x);x.globalCompositeOperation='lighter';
    const blob=(X,Z,r,c,k)=>{const m=Math.max(...c),h=c.map(v=>Math.round(Math.pow(v/m,.6)*7)*36),id=h.join();const d=dot[id]||(dot[id]=(()=>{const o=document.createElement('canvas');o.width=o.height=64;const g=o.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,`rgba(${id},1)`);q.addColorStop(.35,`rgba(${id},.42)`);q.addColorStop(1,`rgba(${id},0)`);g.fillStyle=q;g.fillRect(0,0,64,64);return o})());x.globalAlpha=k;x.drawImage(d,X-r,Z-r,r*2,r*2)};
    for(const l of L)if(!l.b&&l.a[1]<16&&l.s>=1.5)blob(l.a[0],l.a[2],l.s>8?30:19,l.c,l.s>8?.10:.34);
    for(const t of taken)blob(t[0],-t[1],t[2]*2.,[1,.78,.52],.62);for(const b of B)if(Math.hypot(b[0][0],b[0][2])<1900)blob(b[0][0],b[0][2],Math.max(b[1][0],b[1][2])*.95,[1,.68,.36],.26);
    x.globalAlpha=1;x.globalCompositeOperation='source-over'});light.value.colorSpace=T.NoColorSpace;

  // ---- delivery drones that cross the bay with us
  const DR=9,dg=merge([[box(.9,.28,.9)],[box(3.4,.1,.14),0,[0,.785,0]],[box(3.4,.1,.14),0,[0,-.785,0]],...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,b])=>[new T.TorusGeometry(.72,.07,6,24),[a*1.2,.12,b*1.2],[1.571,0,0]]),[box(.7,.6,.7),[0,-.5,0]]]),dr=new T.InstancedMesh(dg,std('#dfe5ec',{metalness:.3,roughness:.4,emissive:'#59657a',emissiveIntensity:.35}),DR);dr.frustumCulled=false;U.add(dr);
  const dl=lights(Array.from({length:DR*2},(_,i)=>({a:[0,0,0],c:i%2?[4,.5,.4]:[.7,3.4,4],s:.8})),U,{fog:1}),dS=Array.from({length:DR},(_,i)=>[rnd(-30,30),rnd(-16,2),rnd(-15,130),rnd(6)]);
  const dm=new T.Matrix4();

  // First only the outlines of all buildings, so that no wall is painted that another wall then covers.
  const pre=[],walls=[];scene.traverse(o=>{if(o.isMesh&&o.material.uniforms?.uWall)walls.push(o)});
  for(const o of walls){const w=o.material,m=new T.ShaderMaterial({uniforms:{uS:w.uniforms.uS},defines:{...w.defines,BARE:1},side:w.side,vertexShader:w.vertexShader,colorWrite:false,fragmentShader:'varying vec3 vW;void main(){'+w.userData.cut+'gl_FragColor=vec4(0.);}'});
    const d=o.isInstancedMesh?new T.InstancedMesh(o.geometry,m,0):new T.Mesh(o.geometry,m);if(o.isInstancedMesh){d.instanceMatrix=o.instanceMatrix;d.count=o.count}d.position.copy(o.position);d.quaternion.copy(o.quaternion);d.scale.copy(o.scale);d.frustumCulled=o.frustumCulled;d.renderOrder=-5;o.parent.add(d);pre.push(d)}
  const cam=new T.PerspectiveCamera(40,1,.5,16000),H=HERO;
  // time, x, height, north, then the point we look at
  const E=(o,s,y)=>{const[a,b]=front(o,s);return[a,y,b]},K=(t,p,l)=>[t,...p,...l],F=H.floor;
  const way=path([K(0,[4700,2350,-3300],[900,0,-500]),K(.16,[3350,1180,-2250],[470,60,-350]),K(.31,[1980,480,-1210],[220,90,-250]),K(.44,[1130,186,-600],[200,96,-240]),K(.53,[690,136,-350],[-20,96,-170]),K(.59,[378,122,-232],[-330,90,-130]),
    K(.66,[205,112,-186],[-420,86,-290]),K(.74,[40,105,-200],[-400,90,-560]),K(.83,E(370,10,102),E(0,-26,F+4)),K(.92,E(112,0,F+3.0),E(-102,0,F+2.6)),K(1,E(2.7,0,F+2.7),E(-102,0,F+2.6))]);
  
  // Trees: a photographed rain-tree crown, seen from eight sides and three heights (see CREDITS), always turned to the viewer.
  // Red is the light it gets from the evening sky, green the light from lamps below, blue the tone of its leaves.
  {const leafy=new T.ShaderMaterial({alphaToCoverage:true,uniforms:{...looks(),tT:BK.tree},vertexShader:SKY+HAZEV+LOOK+`varying vec4 vF;varying vec2 vQ;flat varying vec4 vA;varying vec3 vL;varying float vG,vB;
      void main(){vec3 o=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz,e=cameraPosition-o;float s=length(instanceMatrix[0].xyz),t=length(instanceMatrix[1].xyz),up=modelMatrix[1][1],rn=fract(sin(dot(instanceMatrix[3].xz,vec2(12.99,78.23)))*43758.5);
        vec3 z=normalize(e),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);float el=degrees(asin(clamp(z.y*up,-1.,1.)));
        float row=el<15.?0.:el<38.?1.:2.,a=fract((atan(-e.z,e.x)*up)/6.28318+rn)*8.,f=fract(a);
        vA=vec4(floor(a),mod(floor(a)+1.,8.),smoothstep(.35,.65,f),row);vQ=position.xy*.5+.5;vG=rn;vB=vQ.y;
        vec3 w=o+x*position.x*s+(row<.5?vec3(0,1,0):y)*position.y*t*up;vL=street(instanceMatrix[3].xz);vF=hazeAt(w-cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader:SKY+LOOK+`uniform sampler2D tT;varying vec4 vF;varying vec2 vQ;flat varying vec4 vA;varying vec3 vL;varying float vG,vB;
      vec4 leafAt(float c){vec2 q=(clamp(vQ,.004,.996)+vec2(c,vA.w))/vec2(8.,3.);return texture2D(tT,q);}
      void main(){vec4 m=leafAt(vA.x);if(vA.z>.01)m=mix(m,leafAt(vA.y),vA.z);float a=clamp((m.a-.36)/max(fwidth(m.a),.08)+.5,0.,1.);if(a<.08)discard;m.rgb/=max(m.a,.05);
        vec3 leaf=mix(vec3(.10,.15,.055),mix(vec3(.17,.23,.075),vec3(.21,.21,.07),vG),m.b);
        vec3 c=leaf*(UPSKY*3.2*m.r+vL*(.10+1.55*m.g)+vec3(.55,.30,.17)*m.r*.16);gl_FragColor=vec4(mix(c,vF.rgb,vF.a),a);}`});
   const quad=new T.PlaneGeometry(2,2),bay=([x,n,,y])=>y||x<420&&n>-640&&n<520&&shore(x,n)<46,tiles=new Map();
   const stand=([x,n])=>{const a=x-134,b=411-n,c=Math.cos(2.95),d=Math.sin(2.95);return Math.abs(a*c+b*d)<84&&Math.abs(b*c-a*d-20)<26};
   // roads stay open to view: no crown comes near a carriageway or a street of the business district
   const lanes=roads.flatMap(r=>new T.CatmullRomCurve3(r.map(p=>V(p[0],0,-p[1]))).getSpacedPoints(Math.ceil(r.length*28))),near=new Map(),cell=v=>Math.floor(v/80);for(const p of lanes){const k=cell(p.x)+','+cell(-p.z);near.has(k)||near.set(k,[]);near.get(k).push(p)}
   const onRoad=(x,n,r)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of near.get(cell(x)+i+','+(cell(n)+j))||[])if(Math.hypot(p.x-x,p.z+n)<r+30)return true;
     if(x>60&&n<440)return false;const e=v=>Math.abs(v-Math.round(v/CELL)*CELL);return Math.min(e(C*x+S*n),e(S*x-C*n))<r+12};
   for(const t of trees){if(stand(t)||t[3]===undefined&&onRoad(t[0],t[1],t[2]*1.45))continue;const w=bay(t)?1:0,k=[w,Math.floor(t[0]/1500),Math.floor(t[1]/1500)].join(),[x,n,r,y=3]=t,q=r*1.45,h=q*rnd(.85,1.15);tiles.has(k)||tiles.set(k,[w,[]]);tiles.get(k)[1].push([[x,y+h*.74,-n],[q,h,q]])}
   for(const[w,list]of tiles.values())inst(quad,leafy,list,w?W:U);
   // palms
   const fr=[],fi=[];for(let f=0;f<11;f++){const a=f/11*6.283,up=f%2?.35:.12,b=fr.length/3;for(let k=0;k<=4;k++){const u=k/4,r=u*.42,y=1+up*u-.62*u*u,w=.055*Math.sin(Math.PI*(.18+.82*(1-u)));for(const e of[-1,1])fr.push(Math.cos(a)*r-Math.sin(a)*w*e,y-Math.abs(w)*.5,Math.sin(a)*r+Math.cos(a)*w*e);if(k)fi.push(b+2*k-2,b+2*k,b+2*k-1,b+2*k-1,b+2*k,b+2*k+1)}}
   const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(fr,3));fg.setIndex(fi);fg.computeVertexNormals();const pl=palms.filter(([x,,z,h])=>!onRoad(x,-z,h*.42)).map(([x,y,z,h])=>[[x,y,z],[h,h,h],turn(rnd(6),rnd(-.06,.06))]);
   inst(fg,std('#4c6a34',{side:T.DoubleSide,roughness:.7,emissive:'#5a4a22',emissiveIntensity:.35}),pl,W);inst(cyl(.013,.021,1,6).translate(0,.5,0),std('#7a6a58',{emissive:'#6a4a2a',emissiveIntensity:.4}),pl,W)}
  const target=V(),pos=V();
  // Everything that stands still and shares a finish is joined, so that it goes to the graphics card in one piece.
  {scene.updateMatrixWorld(true);const sets=new Map(),still=o=>{for(let x=o;x;x=x.parent)if(x===wheel)return false;return true};
   scene.traverse(o=>{const k=o.material;if(!o.isMesh||o.isInstancedMesh||!(k.isMeshStandardMaterial||k.isMeshBasicMaterial)||k.map||k.transparent||!o.frustumCulled||!o.geometry.attributes.normal||!still(o))return;let root=o;while(root.parent&&root!==W&&root!==U)root=root.parent;if(root!==W&&root!==U)return;
    const key=[root===W,k.type,k.color.toArray(),k.roughness,k.metalness,k.emissive&&k.emissive.toArray(),k.emissiveIntensity,k.side,k.fog,o.renderOrder].join();sets.has(key)||sets.set(key,[root,k,[]]);sets.get(key)[2].push(o)});
   for(const[root,k,l]of sets.values()){if(l.length<2)continue;const P=[],N=[],I=[];let at=0;
    for(const o of l){const g=o.geometry.clone().applyMatrix4(o.matrixWorld),p=g.attributes.position,n=p.count,flip=o.matrixWorld.determinant()<0;for(let i=0;i<n*3;i++){P.push(p.array[i]);N.push(g.attributes.normal.array[i])}const ix=g.index?g.index.array:null,m=ix?ix.length:n;for(let i=0;i<m;i+=3){const a=ix?ix[i]:i,b=ix?ix[i+1]:i+1,c=ix?ix[i+2]:i+2;I.push(a+at,(flip?c:b)+at,(flip?b:c)+at)}at+=n;o.removeFromParent()}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);const o=mesh(g,k,null,root);o.renderOrder=l[0].renderOrder}}
  // only a few things in this scene ever move: the rest keeps the place it was given
  scene.traverse(o=>{if(o===wheel||beams.some(b=>b[0]===o))return;if(o!==W)o.updateMatrix();o.matrixAutoUpdate=false});
  return {pre,scene,cam,water,refl,res,W,U,frame(t,asp,fov){
    const [,x,y,n,lx,ly,ln]=way(t);pos.set(x,y,-n);target.set(lx,ly,-ln);
    pos.y+=Math.sin(time.value*.6)*.25*(1-part(.8,.95,t));cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(target);
    cam.rotateZ(Math.sin(part(.34,.90,t)*Math.PI)*-.06);
    cam.near=t<.44?lerp(60,8,part(.1,.44,t)):lerp(8,.3,part(.68,.92,t));cam.fov=fov;cam.aspect=asp;cam.updateProjectionMatrix();cam.updateMatrixWorld();dome.position.set(x,y,-n);dome.updateMatrix();
    wheel.rotation.z=time.value*.03;beams.forEach(([o,a,b],i)=>o.rotation.set(a+.16*Math.sin(time.value*.13+i*1.9),0,b+.20*Math.sin(time.value*.10+i*2.7)));
    const a=dl.geometry.attributes,fl=Math.hypot(lx-x,ln-n),fx=(lx-x)/fl,fz=-(ln-n)/fl;dS.forEach(([dx,dy,dz,p],i)=>{const T1=time.value,f=130-((dz+T1*5.5)%150),far=60+f*1.5,side=dx+Math.sin(T1*.4+p)*4+(dx>0?8:-8),X=x+fx*far-fz*side,Y=y+dy+Math.sin(T1*.9+p)*1.2+4,Z=-n+fz*far+fx*side;dm.compose(V(X,Y,Z),turn(.4*Math.sin(p),.05,.16),V(.7,.7,.7));dr.setMatrixAt(i,dm);for(const k of[0,1]){a.position.setXYZ(i*2+k,X+(k?-1.2:1.2),Y+.1,Z);a.aB.setXYZ(i*2+k,X+(k?-1.2:1.2),Y+.1,Z)}});
    const seen=t>.5&&t<.93;dr.visible=dl.visible=seen;dr.instanceMatrix.needsUpdate=a.position.needsUpdate=a.aB.needsUpdate=true;
    return Math.hypot(x-H.face[0],y-H.floor,n+H.face[1])+24}};
}

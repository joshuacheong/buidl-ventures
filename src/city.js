import {T,V,lerp,clamp,part,rnd,time,SKY,HAZE,HAZEGLSL,std,mesh,box,cyl,place,turn,inst,merge,tube,lights,path} from './common.js';
// Marina Bay, Singapore, at dusk. One unit is one metre. x is east, z is south, and the
// origin is the middle of the bay. Landmarks stand where they stand in the real city.
// Marina Bay Financial Centre Tower 3, where the flight goes in. `face` is the middle of the wall we enter,
// `rot` turns the hall so that its -z axis points into the building.
const HR=Math.PI-.305,HN=[-Math.sin(HR)*-1,Math.cos(HR)]; // the wall's outward direction, as x and z
export const HERO={x:-255,z:760,h:239,floor:96,rot:HR,out:HN,face:[-255+HN[0]*20,760+HN[1]*20]};
// a point in front of the wall: metres out, metres sideways, as x and north
const front=(o,s=0)=>[HERO.face[0]+HN[0]*o-HN[1]*s,-(HERO.face[1]+HN[1]*o+HN[0]*s)];
const COAST=[[-14000,-2600],[-6000,-3000],[-3500,-2400],[-2700,-2300],[-1700,-2100],[-1100,-1900],[-400,-1800],[400,-1750],[1000,-1500],[1560,-800],[1560,-600],[1260,-160],[1000,70],[760,180],[500,215],[330,200],[262,120],[240,-100],[200,-350],[120,-500],[-130,-560],[-330,-480],[-405,-300],[-388,-100],[-360,40],[-430,95],[-690,150],[-900,60],[-905,98],[-690,192],[-420,140],[-335,185],[-300,330],[-150,350],[0,365],[180,400],[330,420],[430,395],[620,310],[900,235],[1230,235],[1480,480],[1560,1000],[1480,1650],[1700,1900],[2100,1800],[2250,1500],[2100,900],[1950,300],[1820,-560],[2500,-700],[4000,-150],[7000,700],[14000,2300],[14000,14000],[-14000,14000]];
const inside=(x,n)=>{let c=false;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const[a,b]=COAST[i],[d,e]=COAST[j];if(b>n!==e>n&&x<(d-a)*(n-b)/(e-b)+a)c=!c}return c};
const shore=(x,n)=>{let m=1e9;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const[a,b]=COAST[j],[d,e]=COAST[i],dx=d-a,dy=e-b,t=clamp(((x-a)*dx+(n-b)*dy)/(dx*dx+dy*dy));m=Math.min(m,Math.hypot(x-a-t*dx,n-b-t*dy))}return m};
const vnoise2=(x,y)=>{const h=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)};
const GRID=.32,CELL=118;
const C=Math.cos(GRID),S=Math.sin(GRID);

const WIN=/*glsl*/`
uniform float uT;varying vec3 vW,vN,vV;flat varying vec4 vS;
vec3 lamp(float r){return r<.55?vec3(1.,.74,.46):r<.88?vec3(1.,.88,.70):vec3(.78,.90,1.);}
// how much of a pixel a repeating bar covers. This is exact at any distance, so edges never crawl.
float P(float x,float d){return d*floor(x)+min(fract(x),d);}
float bar(float x,float a,float b,float w){x-=a;return (P(x+w*.5,b-a)-P(x-w*.5,b-a))/w;}
vec3 facade(vec3 n,vec3 vd){
  vec3 t=normalize(cross(vec3(0,1,0),n));float u=dot(vW,t),h=vW.y,st=vS.y,lit=vS.z;
  bool office=st<.5,hdb=st>.5&&st<1.5,band=st>1.5&&st<2.5,hero=st>2.5&&st<3.5,stone=st>3.5&&st<4.5,hotel=st>4.5&&st<5.5,rib=st>6.5;
  if(hotel&&abs(dot(n,AXIS))>.75||st>5.5&&st<6.5){ // the plain end walls of the hotel, lit from below
    vec3 c=vec3(.44,.40,.37)*(vec3(.13,.18,.30)+vec3(1.,.74,.50)*(.10+.62*exp(-h/62.)));
    return c*(1.-.10*bar(h/4.1,.0,.05,max(fwidth(h/4.1),1e-4)));}
  vec2 cs=office?vec2(1.6,4.05):hdb?vec2(3.5,2.9):band?vec2(3.,3.9):hero?vec2(5.6,4.3):stone?vec2(3.4,4.1):hotel?vec2(3.5,3.4):vec2(2.4,3.9);
  vec4 e=office?vec4(.05,.95,.20,.90):hdb?vec4(.22,.78,.30,.76):band?vec4(.02,.98,.36,.84):hero?vec4(.03,.97,.10,.94):stone?vec4(.24,.76,.18,.80):hotel?vec4(.06,.94,.12,.88):vec4(.34,.98,.10,.92);
  float bl=office?6.:band?4.:rib?3.:hero?2.:1.;   // offices light up in runs along a floor
  vec2 q=vec2(u,h)/cs,w=clamp(fwidth(q),1e-4,4.),id=floor(q),f=fract(q);
  float mk=bar(q.x,e.x,e.y,w.x)*bar(q.y,e.z,e.w,w.y),area=(e.y-e.x)*(e.w-e.z);
  float fl=hash(vec2(id.y,vS.x*37.)),bx=floor(q.x/bl+fl*7.);
  float r=hash(vec2(bx,id.y)+vS.x*91.7),r2=hash(vec2(bx,id.y)*1.7+vS.x*13.);
  // guests' rooms cluster in columns, office floors work late together
  float bias=hotel||hdb?vnoise(vec2(q.x*.33,q.y*.10)+vS.x*50.):fl,th=1.-lit;
  float v=r*.60+bias*.40,on=smoothstep(th,th+.05,v*.82+.09);vec3 lc=lamp(fract(r2*7.3+vS.w)*(hotel?.7:1.));if(hotel)lc*=vec3(1.05,.86,.66);
  vec3 ref=reflect(-vd,n);float fr=.05+.95*pow(1.-max(dot(vd,n),0.),5.);
  float glassy=office||hero||hotel?1.:band||rib?.7:.35;
  float wob=.72+.56*vnoise(vec2(u*.021,h*.011)+vS.x*31.);
  vec3 glass=skyCol(vec3(ref.x,abs(ref.y)*.8+.03,ref.z))*(fr*.9+.19)*glassy*wob*(hero?1.7:1.);
  float tone=hash(vec2(vS.x*71.,3.));
  vec3 wall=office?vec3(.045,.060,.085):hdb?mix(vec3(.42,.42,.43),vec3(.46,.40,.35),tone):band?mix(vec3(.30,.32,.35),vec3(.44,.42,.40),tone):hero?vec3(.030,.036,.046):stone?(lit>.8?vec3(.34,.25,.15):vec3(.46,.40,.33)):hotel?vec3(.035,.050,.080):vec3(.42,.44,.47);
  vec3 amb=mix(vec3(.10,.155,.29),vec3(.60,.38,.30),pow(max(dot(n,SUN),0.),1.))*(.55+.45*smoothstep(0.,70.,h))+vec3(1.,.62,.32)*.16*exp(-h/16.);
  vec3 c=wall*amb*1.15+glass*mk;
  if(hotel&&dot(n,EAST)>0.){float fm=bar(q.x,.16,.94,w.x)*bar(q.y,.30,.90,w.y);vec3 cc=vec3(.62,.60,.58)*(amb*1.35+vec3(1.,.72,.46)*.12*exp(-h/70.));
    vec3 deep=vec3(.05,.065,.09)+vec3(.02,.05,.025)*step(f.y,.46)*(1.-smoothstep(.2,.5,w.y));c=mix(cc,deep,fm);mk=fm*(.75+.25*f.y);area=.47;}
  vec3 room=lc*(.30+.85*r2)*(.62+.45*f.y)*(office||band||rib?.52:hotel?.85:lit>.8?.45:.72);
  if(stone&&lit>.8)c+=vec3(1.,.40,.06)*(.07+.78*exp(-mod(h-2.,88.)/26.))*(1.-mk*.6);
  if(hero&&w.x<.12){ // look into the rooms of the tower we fly towards
    vec3 rd=vec3(dot(-vd,t),-vd.y,max(dot(vd,n),.05)),sz=vec3(cs,8.);rd=mix(rd,vec3(1e-4),lessThan(abs(rd),vec3(1e-4)));vec3 p=vec3(f*cs,0.);
    vec3 tt=(step(0.,rd)*sz-p)/rd;float m=min(tt.x,min(tt.y,tt.z));vec3 h3=p+rd*m;
    vec3 rc=lc*(.24+.3*r2);if(m==tt.y&&rd.y>0.)rc=lc*(.35+4.*step(abs(fract(h3.z/2.6)-.5),.07)*step(.5,h3.x)*step(h3.x,sz.x-.5));else if(m==tt.y)rc*=.42;else if(m==tt.x)rc*=.62;
    else{float d=step(h3.y,1.1+.5*hash(vec2(floor(h3.x*1.4),id.x)))*step(.35,hash(vec2(floor(h3.x*1.4),id.y+id.x)));rc=mix(rc,rc*.18,d);}
    room=mix(rc*(1.15-h3.z/14.),room*.6,smoothstep(.06,.12,w.x));}
  // once a window is smaller than a pixel its light melts into a soft, steady glow of the same average
  float far=smoothstep(.20,.58,max(w.x/bl,w.y)),lg=log2(max(max(w.x/bl,w.y),.25)*5.),g0=exp2(floor(lg));vec2 qb=vec2(q.x/bl,q.y);
  float ns=mix(vnoise(qb/g0+vS.x*57.),vnoise(qb/(g0*2.)+vS.x*57.),fract(lg));
  vec3 avg=vec3(1.,.82,.60)*lit*area*(.22+.55*ns*ns)*(office||band||rib?.62:.85);
  c+=mix(room*on*mk,avg,far);
  return c;}
void shade(){vec3 n=normalize(vN);float d=length(vV);vec3 vd=-vV/d;vec3 c;
  if(abs(n.y)>.6){c=mix(vec3(.050,.066,.10),vec3(.075,.090,.12),vnoise(vW.xz/9.));if(vS.y>3.5&&vS.y<4.5&&vW.y<30.)c=vec3(.13,.075,.055);c*=n.y>0.?1.:.4;}else c=facade(n,vd);
  c=haze(c,vV);gl_FragColor=vec4(c,1.);}`.replace('EAST',`vec3(${Math.cos(.21).toFixed(5)},0.,${Math.sin(.21).toFixed(5)})`).replace('AXIS',`vec3(${Math.sin(.21).toFixed(5)},0.,${(-Math.cos(.21)).toFixed(5)})`);
const bldMat=(o={})=>new T.ShaderMaterial({uniforms:{uT:time,uS:{value:new T.Vector4(...(o.s||[.3,0,.4,0]))},...(o.u||{})},side:o.side||T.FrontSide,defines:o.own?{OWN:1}:{},
  vertexShader:`varying vec3 vW,vN,vV;flat varying vec4 vS;uniform vec4 uS;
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
    vW=p.xyz;vN=normalize(n);vec4 w=modelMatrix*p;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:SKY+HAZEGLSL+WIN+'void main(){'+(o.cut||'')+'shade();}'});

export function makeCity(){
  const scene=new T.Scene(),W=new T.Group(),U=new T.Group();scene.add(W,U);scene.fog=new T.FogExp2(0,HAZE);
  W.matrixAutoUpdate=false;
  scene.add(new T.HemisphereLight('#86a6e6','#3a3436',1.0));const sun=new T.DirectionalLight('#ffb48a',1.15);sun.position.set(-98,14,20);scene.add(sun);
  // sky
  const dome=mesh(new T.SphereGeometry(15000,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uT:time},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:SKY+`uniform float uT;varying vec3 v;void main(){vec3 d=normalize(v);vec3 c=skyCol(d);
      if(d.y>.004){vec2 p=d.xz/(d.y+.09);float n=fbm(p*vec2(.55,1.5)+vec2(uT*.004,2.)),m=smoothstep(.46,.80,n)*smoothstep(.0,.07,d.y)*(1.-smoothstep(.35,.8,d.y));
        float w=pow(max(dot(normalize(d.xz),normalize(SUN.xz)),0.),2.);c=mix(c,mix(vec3(.050,.090,.205),vec3(.80,.40,.36),w*exp(-d.y*5.)),m*.55);
        c+=vec3(.7,.8,1.)*step(.9985,hash(floor(d.xz/(d.y+.3)*260.)))*smoothstep(.25,.7,d.y)*.35;}
      gl_FragColor=vec4(c,1.);}`}),null,U);dome.renderOrder=-10;

  // ---- ground
  const sh=new T.Shape(COAST.map(p=>new T.Vector2(...p))),gg=new T.ExtrudeGeometry(sh,{depth:3,bevelEnabled:false});gg.rotateX(-Math.PI/2);
  const ground=new T.ShaderMaterial({uniforms:{uT:time},vertexShader:'varying vec3 vW,vV,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=position;vN=normal;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:SKY+HAZEGLSL+`uniform float uT;varying vec3 vW,vV,vN;
      float road(vec2 p,float cell,float wd,out float along){vec2 q=p/cell,f=abs(fract(q)-.5)*cell,w=fwidth(p)+.01;vec2 l=1.-smoothstep(wd-w,wd+w,cell*.5-f);along=l.x>l.y?p.y:p.x;return max(l.x,l.y)*min(1.,wd*2./max(w.x,w.y));}
      void main(){vec2 p=vW.xz;float n=fbm(p*.012),park=smoothstep(60.,20.,abs(p.x-830.)-330.)*smoothstep(60.,20.,abs(p.y-420.)-430.);
      park=max(park,smoothstep(330.,470.,p.x)*smoothstep(-300.,0.,p.y)*(1.-smoothstep(1500.,1700.,p.x)));vec3 c=mix(vec3(.040,.050,.066),vec3(.018,.036,.028),smoothstep(.34,.56,n+park));
      vec2 g=mat2(${C.toFixed(4)},${S.toFixed(4)},${(-S).toFixed(4)},${C.toFixed(4)})*p;float a,b;float r=road(g,${CELL}.,3.6,a),big=road(g+37.,${CELL*5}.,8.,b);
      r*=1.-park;c=mix(c,vec3(.035),r);
      float far=clamp(length(vV)/2600.,0.,1.);
      c+=vec3(1.,.60,.28)*r*.085;
      c+=vec3(1.,.56,.24)*big*.13*(1.-park);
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
  const roofs=[],trees=[],L=[],taken=[[-486,32,70],[-215,430,80],[-140,450,74]];
  const beacon=(x,n,h)=>roofs.push({a:[x,h+3,-n],c:[4,.3,.2],s:2.6,k:.45});
  // Towers with their own outline: rings of points stacked from the ground to the crown.
  const own={p:[],n:[],s:[]},bright=[],cool=[];
  const loft=(x,n,rot,s,rings)=>{const c=Math.cos(rot),d=Math.sin(rot),R=rings.map(r=>r.map(([a,b,y])=>V(x+c*a+d*b,y+2,-n-d*a+c*b)));let sg=0;{const r=R[0];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];sg+=a.x*b.z-b.x*a.z}}
    const tri=(a,b,e)=>{const t=sg>0?[a,e,b]:[a,b,e],m=V().crossVectors(V().subVectors(t[1],t[0]),V().subVectors(t[2],t[0]));if(m.lengthSq()<1e-6)return;m.normalize();for(const v of t){own.p.push(v.x,v.y,v.z);own.n.push(m.x,m.y,m.z);own.s.push(...s)}};
    for(let k=0;k<R.length-1;k++){const a=R[k],b=R[k+1],N=a.length;for(let i=0;i<N;i++){const j=(i+1)%N;tri(a[i],a[j],b[j]);tri(a[i],b[j],b[i])}}
    const t=R[R.length-1],m=t.reduce((q,v)=>q.add(v),V()).divideScalar(t.length);for(let i=0;i<t.length;i++)tri(t[i],t[(i+1)%t.length],m)};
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
    if(cbd>.22){if(v<.72){const h=24+cbd*rnd(30,130);add(x,n,rnd(26,40),rnd(24,38),h,v2<.4?0:v2<.8?2:7,rnd(.28,.46))}else green();continue}
    if(orch>.25&&v<.7){add(x,n,rnd(28,44),rnd(24,34),rnd(50,140),v2<.4?2:v2<.7?0:1,.36);continue}
    if(far<1900){if(v<.55){const h=rnd(9,18);add(x,n,rnd(34,50),rnd(14,20),h,4,.5)}else if(v<.68)add(x,n,rnd(30,44),rnd(18,28),rnd(30,84),v2<.5?1:2,.36);else green();continue}
    if(v<.26){if(k%2)continue;add(x,n,rnd(74,104),12,rnd(36,64),1,.30,GRID+(v2<.35?1.571:0))}
    else if(v<.31)add(x,n,rnd(20,28),rnd(20,28),rnd(70,120),1,.32);
    else if(v<.58)add(x,n,rnd(24,46),rnd(14,28),rnd(8,18),4,.3);
    else green();
  }
  const boxes=(list,parent)=>{const g=box(1,1,1);g.translate(0,.5,0);const o=new T.InstancedMesh(g,bldMat(),list.length),a=new Float32Array(list.length*4);list.forEach((b,i)=>{place(o,i,b[0],b[1],turn(b[2]));a.set(b[3],i*4)});g.setAttribute('aS',new T.InstancedBufferAttribute(a,4));o.frustumCulled=false;parent.add(o)};
  // only what stands near the bay is drawn a second time for the reflection
  const nearBay=b=>Math.hypot(b[0][0]+250,b[0][2]-100)<1150;boxes(B.filter(nearBay),W);boxes(B.filter(b=>!nearBay(b)),U);
  inst(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(1.35,.95,.50)}),bright,W);inst(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(.85,1.05,1.35)}),cool,W);

  // the tower at the end of the flight, with its robot floor cut open
  {const H=HERO,[fx,fz]=H.face,cut=`{vec2 q=vW.xz-vec2(${fx.toFixed(3)},${fz.toFixed(3)});float o=dot(q,vec2(${HN[0].toFixed(5)},${HN[1].toFixed(5)})),a=dot(q,vec2(${(-HN[1]).toFixed(5)},${HN[0].toFixed(5)}));if(o>-1.&&abs(a)<17.&&vW.y>${H.floor}.&&vW.y<${H.floor+8.6})discard;}`;
   // one long side leans in towards a sharp glass crown
   const n0=own.p.length,rg=(l,y0,y1)=>[[-l,20,y1+(y1>200?5:0)],[27,20,y0],[27,-20,y0],[-l-3,-20,y1],[-l-3,12,y1]];
   loft(H.x,-H.z,H.rot,[.37,3,.40,0],[rg(29,0,0),rg(25,70,70),rg(20,140,140),rg(14,H.h-6,H.h)]);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(own.p.splice(n0),3));g.setAttribute('normal',new T.Float32BufferAttribute(own.n.splice(n0),3));g.setAttribute('aS',new T.Float32BufferAttribute(own.s.splice(n0/3*4),4));mesh(g,bldMat({own:1,cut}),null,W);
   const G=new T.Group();G.position.set(fx,0,fz);G.rotation.y=H.rot;W.add(G);const fin=std('#5f7288',{metalness:.6,roughness:.5}),F=[];for(const a of[-17.2,17.2])F.push([box(.5,9.6,.5),[a,H.floor+4.4,.1]]);for(let i=1;i<27;i++)if(Math.abs(i*8.6-H.floor-4)>7)F.push([box(41,.16,.5),[6.5,i*8.6,.2]]);mesh(merge(F),fin,null,G);
   mesh(box(34,.22,.3),new T.MeshBasicMaterial({color:new T.Color(1.5,1.8,2.3),fog:false}),[0,H.floor-.35,.3],G);beacon(H.x-8,-H.z,H.h)}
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
     fragmentShader:SKY+HAZEGLSL+'varying vec3 vP,vN,vV;void main(){vec3 n=normalize(vN);if(n.y>0.)n=-n;vec3 v=-normalize(vV);float d=clamp(-n.y,0.,1.);vec3 c=vec3(.42,.43,.47)*(vec3(.17,.23,.38)*(1.3-d*.7)+vec3(1.,.66,.40)*(.12+.42*d*d));vec3 r=reflect(-v,n);c+=skyCol(vec3(r.x,abs(r.y)+.02,r.z))*(.05+.5*pow(1.-max(dot(n,v),0.),4.));gl_FragColor=vec4(haze(c,vV),1.);}'});
   mesh(mk(P,I),hm,null,mbs);mesh(mk(cap,ci),std('#4a4640',{side:T.DoubleSide,roughness:.9,emissive:'#7a5530',emissiveIntensity:.25}),null,mbs);
   const[px,pn]=along(-20,-9);mesh(box(5,.5,146),glow(.30,1.15,1.5),[px,209,-pn],mbs,[0,-ma,0]);
   for(let i=0;i<110;i++){const s=rnd(-146,150),[x,n]=along(s,rnd(0,14));trees.push([x,n,rnd(2,3.8),208])}
   for(const[s,l,h]of[[122,24,13],[-122,26,13],[0,14,6]]){const[x,n]=along(s,8);mesh(box(15,h,l),std('#8f96a3',{roughness:.7,emissive:'#46403c',emissiveIntensity:.5}),[x,208+h/2,-n],mbs,[0,-ma,0])}
   for(const[s,l]of[[62,40],[-62,46],[150,20]]){const[x,n]=along(s,5);mesh(box(10,3.4,l),std('#d8c4a8',{emissive:'#ffb06a',emissiveIntensity:.75}),[x,210.4,-n],mbs,[0,-ma,0])}}
  // three halls along the water: ribbed shell roofs over a lit glass arcade
  {const sh=[],gl2=[],ms=[],au=[],bl=[];for(const[s,w,R0=46]of[[-262,150,62],[-128,92],[-22,92],[84,86]]){for(let i=0;i<17;i++){const k=i/16*2-1,sc=1-.30*k*k,[x,n]=along(s+k*w/2,-84);const g=new T.CylinderGeometry(R0*sc,R0*sc,w/17*.86,28,1,true,-1.02,2.04);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);if(i<16){const k2=(k+(i+1)/16*2-1)/2,s2=(1-.30*k2*k2)*R0,[a,b]=along(s+k2*w/2,-84),h=new T.CylinderGeometry(s2-.9,s2-.9,w/17*.5,28,1,true,-1.0,2.0);h.rotateZ(Math.PI/2);h.rotateY(Math.PI/2);au.push([h,[a,R0*.52*s2/R0-s2+5,-b],[0,-ma,0]])}sh.push([g,[x,R0*.52*sc-R0*sc+5,-n],[0,-ma,0]]);}
      const[x,n]=along(s,-84);{const[a,b]=along(s,-84-R0*.88);gl2.push([[a,6.5,-b],[9,9,w*.96],turn(-ma)]);bl.push([[a,11.6,-b],[10,.7,w*.96],turn(-ma)])}for(const e of[-.44,.44]){const[a,b]=along(s+e*w,-84);ms.push([[a,R0*.5,-b],[.7,R0*.95,.7]]);L.push({a:[a,R0*1.02,-b],c:[2.4,2.4,2.6],s:2})}}
   mesh(merge(au),new T.MeshBasicMaterial({color:new T.Color(1.0,.60,.20),side:T.DoubleSide}),null,mbs);inst(box(1,1,1),new T.MeshBasicMaterial({color:new T.Color(.07,.10,.62)}),bl,mbs);
   mesh(merge(sh),std('#b9c4d4',{side:T.DoubleSide,roughness:.45,metalness:.2,emissive:'#5a5866',emissiveIntensity:.45}),null,mbs);const am=bldMat({s:[.3,4,.97,-.2]});for(const[p,z,q]of gl2){const o=mesh(box(...z),am,null,mbs);o.geometry.applyQuaternion(q);o.geometry.translate(...p)}inst(box(1,1,1),std('#dfe5ee'),ms,mbs);
   // the crystal pavilion on the water
   const cr=(x,n,k,r)=>{const g=new T.Group();g.position.set(x,1,-n);g.rotation.y=r;W.add(g);const ge=new T.CylinderGeometry(15*k,20*k,17*k,5,1).toNonIndexed(),p=ge.attributes.position;for(let i=0;i<p.count;i++){if(p.getY(i)>0){p.setY(i,p.getY(i)+p.getX(i)*.42);p.setX(i,p.getX(i)*1.35)}}ge.translate(0,9*k,0);ge.computeVertexNormals();
     const m2=new T.ShaderMaterial({vertexShader:'varying vec3 vP,vN,vV;void main(){vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:SKY+HAZEGLSL+'varying vec3 vP,vN,vV;void main(){vec3 n=normalize(vN),t=normalize(cross(vec3(0,1,0),n)+1e-4);vec2 q=vec2(dot(vP,t),vP.y)/2.4,w=fwidth(q)+1e-4;vec2 l=smoothstep(.04+w,vec2(.04),abs(fract(q-.5)-.5));float g=max(l.x,l.y)*(1.-smoothstep(.4,1.,max(w.x,w.y)));vec3 c=mix(vec3(1.0,.62,.26)*(.55+.5*vnoise(q*.7)),vec3(.12,.12,.13),g*.8);if(n.y>.6)c*=.5;gl_FragColor=vec4(haze(c,vV),1.);}'});mesh(ge,m2,null,g);mesh(cyl(23*k,22*k,2,5),std('#33383f'),null,g)};
   cr(212,-242,1.05,.4);
   mesh(new T.SphereGeometry(15,48,24,0,6.283,0,1.95),new T.ShaderMaterial({vertexShader:'varying vec3 vP,vV;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:SKY+HAZEGLSL+'varying vec3 vP,vV;void main(){float a=atan(vP.z,vP.x)*4.,y=vP.y/1.6,w=fwidth(y)+1e-4;float k=smoothstep(.10+w,.10,abs(fract(y)-.5))*(1.-smoothstep(.4,1.,w));vec3 c=vec3(1.,.66,.32)*(.42+.40*smoothstep(12.,-6.,vP.y))*(.85+.3*vnoise(vec2(a,y)));c=mix(c,vec3(.10,.13,.20),k*.6);gl_FragColor=vec4(haze(c,vV),1.);}'}),[172,5,352],W);mesh(cyl(17,16,2,48),std('#33383f'),[172,1.4,352],W);
   // the floating platform's stand, with its rows of coloured seats
   const g=new T.Group();g.position.set(150,3,-392);g.rotation.y=2.95;W.add(g);const rows=[];for(let i=0;i<14;i++)for(let j=0;j<16;j++)rows.push([[-75+j*10,1+i*1.5,i*2.8],[9.4,1.6,2.6],undefined,['#3d5f9c','#3d5f9c','#b89a3c','#a34a3c','#4f8a5c'][(j/3.4+(i>7?1:0))|0]||'#3d5f9c']);inst(box(1,1,1),std('#ffffff',{roughness:.9}),rows,g);mesh(box(160,22,3),std('#7d8590'),[0,10,41],g)}

  // ---- ArtScience Museum: ten white petals
  {const G=[],P=10;for(let k=0;k<P;k++){const a=k/P*6.283+.3,H=20+26*Math.pow(.5+.5*Math.cos(a-2.4),1.3),N=18,M=12,pos=[],idx=[];
     for(let i=0;i<=N;i++){const t=i/N,r=4+37*Math.pow(t,.85),y=7+H*Math.pow(t,1.8),w=3.6+9.6*Math.pow(t,.7),dp=2+7*Math.sin(Math.min(1,t*1.15)*2.4);for(let j=0;j<=M;j++){const f=j/M*Math.PI,cx=Math.cos(f)*w,cy=-Math.sin(f)*dp;pos.push(Math.cos(a)*(r-cy*.55)-Math.sin(a)*cx,y+cy,Math.sin(a)*(r-cy*.55)+Math.cos(a)*cx)}}
     for(let i=0;i<N;i++){for(let j=0;j<M;j++){const p=i*(M+1)+j;idx.push(p,p+1,p+M+1,p+1,p+M+2,p+M+1)}const p=i*(M+1);idx.push(p,p+M+1,p+M,p+M,p+M+1,p+2*M+1)}
     const c=pos.length/3;pos.push(...[0,1,2].map(q=>(pos[(N*(M+1))*3+q]+pos[(N*(M+1)+M)*3+q])/2));for(let j=0;j<M;j++)idx.push(N*(M+1)+j,N*(M+1)+j+1,c);
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();G.push([g])}
   mesh(merge(G),new T.MeshStandardMaterial({color:'#f3f1ee',roughness:.5,side:T.DoubleSide,emissive:'#c98a34',emissiveIntensity:.20}),[196,3,-22],W);mesh(cyl(24,28,3,48),std('#7a7f88'),[196,3.5,-22],W);mesh(new T.RingGeometry(32,46,60),glow(.015,.09,.14),[196,3.3,-22],W,[-1.571,0,0])
   for(let k=0;k<30;k++){const a=k/30*6.283;L.push({a:[196+Math.cos(a)*30,5,-22+Math.sin(a)*30],c:[2.4,1.4,2.2],s:4})}}

  // ---- Esplanade: two spiked domes
  {const sp=[],D=[[-215,430,48,31,34,.5],[-140,450,40,27,30,-.35]],gd=new T.SphereGeometry(1,48,20,0,6.283,0,1.571);
   for(const[x,n,a,h,b,r]of D){const m=mesh(gd,new T.MeshStandardMaterial({color:'#5d6470',metalness:.5,roughness:.35,emissive:'#d99350',emissiveIntensity:.15}),[x,3,-n],W,[0,r,0]);m.scale.set(a,h,b);
     for(let i=1;i<17;i++){const f=i/17*1.5,c=Math.round(46*Math.sin(f)+4);for(let j=0;j<c;j++){const g=(j+(i%2)*.5)/c*6.283,p=V(Math.sin(f)*Math.cos(g)*a,Math.cos(f)*h,Math.sin(f)*Math.sin(g)*b),nr=V(p.x/a/a,p.y/h/h,p.z/b/b).normalize();p.addScaledVector(nr,1).applyAxisAngle(V(0,1,0),r);nr.applyAxisAngle(V(0,1,0),r);sp.push([[p.x+x,p.y+3,p.z-n],[1.9,3.4,1.1],new T.Quaternion().setFromUnitVectors(V(0,1,0),nr.add(V(0,-.35,0)).normalize())])}}}
   inst(new T.ConeGeometry(1,1,4),std('#c9ccd0',{metalness:.35,roughness:.5,emissive:'#4a4238',emissiveIntensity:.45}),sp,W)}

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
   inst(gr,new T.MeshStandardMaterial({color:'#b48ae0',emissive:'#8a35d0',emissiveIntensity:1.15,roughness:.5}),li,W);
   for(const[x,n,h]of T1){for(let i=0;i<26;i++){const a=i/26*6.283,q=14.4*h/42;L.push({a:[x+Math.cos(a)*q,3+h,-n+Math.sin(a)*q],c:i%2?[1.9,.7,3.0]:[1.0,1.2,3.4],s:1.3})}L.push({a:[x,8,-n],c:[1.0,.35,1.7],s:24});L.push({a:[x,3+h*.8,-n],c:[.55,.2,1.0],s:20})}
   const sk=[];for(let i=0;i<=14;i++){const a=-.9+i/14*2.5;sk.push([705+Math.cos(a)*34,25,455-Math.sin(a)*34])}mesh(tube(sk,.9,60,6),new T.MeshStandardMaterial({color:'#ffd75a',emissive:'#ffb020',emissiveIntensity:1.2}),null,W);
   for(const[x,n,a,h,b,r,c]of[[815,-150,86,38,48,.5,'#b9c9a0'],[950,-250,54,58,38,.75,'#a9d0c0']]){const g=new T.SphereGeometry(1,64,24,0,6.283,0,1.571),p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i);p.setXYZ(i,X+.30*Y*Y,Y,p.getZ(i))}g.computeVertexNormals();
     const G=new T.Group();G.position.set(x,3,-n);G.rotation.y=r;G.scale.set(a,h,b);W.add(G);mesh(g,new T.MeshStandardMaterial({color:'#33434f',metalness:.6,roughness:.16,emissive:c,emissiveIntensity:.13}),null,G);
     const rb=[];for(let i=1;i<20;i++){const u=-1+2*i/20,w=Math.sqrt(1-u*u),pt=[];for(let j=0;j<=16;j++){const f=j/16*Math.PI,Y=Math.sin(f)*w;pt.push([u+.30*Y*Y,Y*1.012,Math.cos(f)*w*1.012])}rb.push([tube(pt,.011,26,4)])}mesh(merge(rb),std('#f4f7fa',{emissive:'#aab6c4',emissiveIntensity:.55}),null,G)}
   const lanes=[[[470,-120],[560,-260],[640,-380],[700,-455],[790,-520],[900,-570],[1040,-700],[1180,-900]],[[700,-455],[740,-340],[790,-230],[900,-160],[1040,-90]],[[640,-380],[560,-520],[600,-700],[760,-850],[980,-960]],[[900,-570],[1020,-430],[1150,-330],[1290,-260]],[[760,-850],[1000,-760],[1230,-620],[1400,-560]]].map(p=>new T.CatmullRomCurve3(p.map(([x,n])=>V(x,3.3,-n)))),lp=[];
   for(const c of lanes){const n=Math.round(c.getLength()/9),P=c.getSpacedPoints(n),pos=[],id=[];P.forEach((p,i)=>{lp.push(p);const t=c.getTangentAt(i/n);for(const w of[-3.6,3.6])pos.push(p.x-t.z*w,p.y,p.z+t.x*w);if(i)id.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);if(i%3===0)for(const w of[-6,6])L.push({a:[p.x-t.z*w,6,p.z+t.x*w],c:[2.4,1.8,1.05],s:2.4},{a:[p.x-t.z*w,5,p.z+t.x*w],c:[.16,.16,.08],s:26})});
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(id);g.computeVertexNormals();mesh(g,std('#8c8478',{roughness:1,side:T.DoubleSide,emissive:'#c89a60',emissiveIntensity:.28}),null,W)}
   for(let i=0;i<3400;i++){const x=rnd(420,1480),n=rnd(-1350,150);if(vnoise2(x*.012,n*.012)>.40&&lp.every(p=>Math.hypot(p.x-x,p.z+n)>9)&&inside(x,n)&&shore(x,n)>14&&Math.hypot(x-815,n+150)>92&&Math.hypot(x-950,n+250)>66&&Math.hypot(x-705,n+455)>30)trees.push([x,n,rnd()<.25?rnd(7.5,10.5):rnd(3.2,6.5)])}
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
  for(const r of roads){const hgt=p=>{const d=Math.abs(p[1]-40);return p[0]>850&&p[0]<1300&&d<620?3+27*Math.pow(1-d/620,1.0):3.4},c=new T.CatmullRomCurve3(r.map(p=>V(p[0],hgt(p),-p[1]))),len=c.getLength(),n=Math.round(len/46),P=c.getSpacedPoints(n);
    const pos=[],id=[];P.forEach((p,i)=>{const t=c.getTangentAt(i/n),sx=-t.z,sz=t.x,k=1/Math.hypot(sx,sz);p.y=hgt([p.x,-p.z]);for(const w of[-13,13])pos.push(p.x+sx*k*w,p.y,p.z+sz*k*w);if(i)id.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);
      for(const w of[-14,14])L.push({a:[p.x+sx*k*w,p.y+9,p.z+sz*k*w],c:[2.1,1.25,.55],s:3.1});
      if(i&&p.y>9&&i%2)mesh(box(5,p.y,20),std('#3d4350'),[p.x,p.y/2-1,p.z],W);
      if(i)for(let q=0;q<(p.y>9||r===roads[0]?5:3);q++)for(const w of[-1,1]){const o=w*(3+rnd()*7),A=P[i-1],BB=p,f=[A.x+sx*k*o,A.y+1.4,A.z+sz*k*o],g=[BB.x+sx*k*o,BB.y+1.4,BB.z+sz*k*o];L.push({a:w>0?f:g,b:w>0?g:f,c:w>0?[1.5,.32,.12]:[3.0,2.3,1.4],s:2.2,v:.30,p:rnd()})}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(id);g.computeVertexNormals();mesh(g,std('#30343d',{roughness:1,side:T.DoubleSide,emissive:'#ffdcb4',emissiveIntensity:.05}),null,W)}
  {const bs=[];for(let i=0;i<9;i++)bs.push([box(18,9,12),[1572+i*30,4,602-i*4]]);mesh(merge(bs),std('#b9bec8'),null,W);mesh(box(280,2,10),std('#8a8f99'),[1690,9,586],W)}
  // promenade lamps around the bay
  for(let i=11;i<41;i++){const[a,b]=COAST[i],[c,d]=COAST[i+1],n=Math.max(1,Math.round(Math.hypot(c-a,d-b)/13));for(let j=0;j<n;j++){const x=lerp(a,c,j/n),y=lerp(b,d,j/n),k=9/Math.hypot(c-a,d-b);for(const s of[1,-1]){const X=x-(d-b)*k*s*1.6,Y=y+(c-a)*k*s*1.6;if(inside(X,Y)&&rnd()<.8)trees.push([X,Y,rnd(3,4.6)])}}for(let j=0;j<n;j++)L.push({a:[lerp(a,c,j/n),6.5,-lerp(b,d,j/n)],c:[2.6,1.65,.85],s:3})}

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
  // trees beside the flight path are round and reflected in the bay; the thousands further off are simple shapes
  {const mat=std('#ffffff',{roughness:1,flatShading:true,emissive:'#22351d',emissiveIntensity:.9}),near=([x,n])=>x>-450&&x<1500&&n>-1360&&n<520,
    leaf=([x,n,r,y=3])=>[[x,y+r*.75,-n],[r,r*.95,r],turn(rnd(6)),['#3c6248','#56784a','#2f5648','#6d8450'][rnd(4)|0]];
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
  const E=(o,s,y)=>{const[a,b]=front(o,s);return[a,y,b]},K=(t,p,l)=>[t,...p,...l],F=H.floor;
  const way=path([K(0,[4700,2350,-3300],[900,0,-500]),K(.16,[3350,1180,-2250],[470,60,-350]),K(.31,[1980,480,-1210],[220,90,-250]),K(.44,[1130,186,-600],[200,96,-240]),K(.53,[690,136,-350],[-20,96,-170]),K(.59,[378,122,-232],[-330,90,-130]),
    K(.66,[205,112,-186],[-420,86,-290]),K(.74,[40,105,-200],[-400,90,-560]),K(.83,E(370,10,102),E(0,-26,F+7)),K(.92,E(112,0,F+3.4),E(-102,0,F+3.1)),K(1,E(2.7,0,F+2.7),E(-102,0,F+2.6))]);
  const target=V(),pos=V();
  return {scene,cam,water,refl,res,W,U,frame(t,asp,fov){
    const [,x,y,n,lx,ly,ln]=way(t);pos.set(x,y,-n);target.set(lx,ly,-ln);
    pos.y+=Math.sin(time.value*.6)*.25*(1-part(.8,.95,t));cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(target);
    cam.rotateZ(Math.sin(part(.34,.90,t)*Math.PI)*-.06);
    cam.near=t<.44?lerp(60,8,part(.1,.44,t)):lerp(8,.3,part(.68,.92,t));cam.fov=fov;cam.aspect=asp;cam.updateProjectionMatrix();cam.updateMatrixWorld();dome.position.set(x,0,-n);
    wheel.rotation.z=time.value*.03;
    const a=dl.geometry.attributes,fl=Math.hypot(lx-x,ln-n),fx=(lx-x)/fl,fz=-(ln-n)/fl;dS.forEach(([dx,dy,dz,p],i)=>{const T1=time.value,f=130-((dz+T1*5.5)%150),far=60+f*1.5,side=dx+Math.sin(T1*.4+p)*4+(dx>0?8:-8),X=x+fx*far-fz*side,Y=y+dy+Math.sin(T1*.9+p)*1.2+4,Z=-n+fz*far+fx*side;dm.compose(V(X,Y,Z),turn(.4*Math.sin(p),.05,.16),V(.7,.7,.7));dr.setMatrixAt(i,dm);for(const k of[0,1]){a.position.setXYZ(i*2+k,X+(k?-1.2:1.2),Y+.1,Z);a.aB.setXYZ(i*2+k,X+(k?-1.2:1.2),Y+.1,Z)}});
    const seen=t>.5&&t<.93;dr.visible=dl.visible=seen;dr.instanceMatrix.needsUpdate=a.position.needsUpdate=a.aB.needsUpdate=true;
    return Math.hypot(x-H.face[0],y-H.floor,n+H.face[1])+24}};
}

import {T,SKY} from './common.js';
// Surfaces that are worked out once, when the page loads, and then only looked up. This is what keeps
// the flight quick: a lit office floor costs the graphics card one texture read instead of a page of sums.
const FULL='varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

// The evening sky. Left to right is the compass, bottom to top is the height above the horizon (as a square root,
// so the horizon gets most of the detail). Alpha holds the skyline that glass towers reflect.
const SKYMAP=SKY+`varying vec2 vU;
float ridge(vec2 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.52;}return s;}
float cumulus(vec2 q){vec2 w=vec2(ridge(q*1.3+7.),ridge(q*1.3+19.))-.5;return ridge(q+w*.55);}
void main(){float a=(vU.x-.5)*6.28318,y=vU.y*vU.y,h=sqrt(max(1.-y*y,0.));vec3 d=vec3(cos(a)*h,y,sin(a)*h);vec3 c=skyCol(d);
  float sun=max(dot(normalize(d.xz),normalize(SUN.xz)),0.),near=pow(sun,3.);
  // high, thin streaks that still catch the sun
  vec2 p=d.xz/(y+.16);float st=ridge(p*vec2(.9,2.3)+vec2(4.,2.)),hi=smoothstep(.50,.80,st)*smoothstep(.05,.20,y)*(1.-smoothstep(.55,.95,y));
  c=mix(c,mix(vec3(.045,.075,.200),vec3(.50,.26,.30),near*exp(-y*2.4)+.10),hi*.55);
  // a broken bank of dark evening cloud, bright along the edge that faces the sun
  vec2 s=p*.62+vec2(11.,3.);vec2 to=normalize(SUN.xz)*.10;float n=cumulus(s),n2=cumulus(s+to);
  float bank=smoothstep(.02,.09,y)*(1.-smoothstep(.30,.62,y)),m=smoothstep(.50,.66,n)*bank,edge=clamp((n-n2)*6.+.25,0.,1.);
  vec3 body=mix(vec3(.012,.022,.066),vec3(.034,.040,.098),near),rim=mix(vec3(.050,.080,.200),vec3(.74,.36,.26),near*exp(-y*2.));
  c=mix(c,mix(body,rim,edge*(1.-smoothstep(.62,.80,n)*.8)),m*.86);
  // low haze layers near the horizon
  float lay=ridge(vec2(abs(abs(a+1.77)-3.14159)*3.2,y*46.));c=mix(c,c*mix(vec3(.62,.68,.86),vec3(.80,.62,.60),near),smoothstep(.50,.70,lay)*smoothstep(.012,.035,y)*(1.-smoothstep(.07,.15,y))*.6);
  // what the towers see of each other
  float k=a*13.,b=floor(k),r=hash(vec2(b,3.)),top=.035+.20*r*r+.05*hash(vec2(b,9.)),in1=step(fract(k),.62+.3*r),city=in1*(1.-smoothstep(top-.003,top+.003,y));
  float w2=step(.72,hash(vec2(floor(k*14.),floor(y*210.))))*city;gl_FragColor=vec4(c,city*(1.-.55*w2));}`;

// Sixteen by sixteen windows of every kind of wall. Colour is the light coming out, alpha is how much is glass.
const WALL=SKY+`varying vec2 vU;uniform float kind;
// how strongly a room is lit: most are gentle, a few are bright
float dim(vec2 g){float r=hash(g+61.);return .34+.95*r*r*r+.30*r;}
vec3 lamp(float r){return r<.62?vec3(1.,.66,.30):r<.88?vec3(1.,.84,.60):vec3(.70,.88,1.);}
// offices are lit floor by floor: some all the way round, some in long parts, some dark but for a room or two
vec3 cold(float r){return r<.38?vec3(1.,.74,.44):r<.86?vec3(1.,.87,.68):vec3(.82,.93,1.);}
float floors(float fl,vec2 g){float h=hash(g+2.);return (fl>.64?step(.14,h)*(.34+.42*fract(fl*17.)):fl>.30?step(.56,h)*(.34+.52*fract(fl*23.)):step(.86,h)*.55)*(.55+.75*hash(g+8.));}
float box2(vec2 f,vec4 e,vec2 s){vec2 a=smoothstep(e.xz-s,e.xz+s,f)*(1.-smoothstep(e.yw-s,e.yw+s,f));return a.x*a.y;}
// a furnished room behind the window: ceiling lights, a back wall, desks, blinds and sometimes a person
vec3 office(vec2 f,vec2 g,vec3 lc,float r){float fl=hash(g+3.);vec3 c=lc*(.20+.16*f.y);
  float back=smoothstep(.12,.16,f.x)*(1.-smoothstep(.84,.88,f.x))*smoothstep(.20,.24,f.y)*(1.-smoothstep(.70,.74,f.y));c=mix(c,lc*(.34+.12*hash(g)),back);
  float yy=(f.y-.72)/.28;if(yy>0.){float px=(f.x-.5)/(1.-.42*yy*0.-.35*(1.-yy));c=lc*.30;c+=lc*2.6*smoothstep(.055,.03,abs(abs(px)-.22))*step(.12,yy);}
  float desk=step(f.y,.24+.13*hash(vec2(floor(f.x*5.),g.x+g.y*7.)));c=mix(c,c*.20,desk*.9);
  float scr=box2(fract(vec2(f.x*3.,1.))*vec2(1.,0.)+vec2(0.,f.y),vec4(.34,.66,.27,.36),vec2(.02));c+=vec3(.35,.55,.8)*scr*step(.55,hash(vec2(floor(f.x*3.),g.x*3.+g.y)))*.5;
  float man=step(.86,hash(g+31.));vec2 q=(f-vec2(.3+.4*fl,.36))*vec2(1.,.62);float body=max(1.-smoothstep(.045,.06,length(q*vec2(1.,.42))),1.-smoothstep(.025,.035,length(q-vec2(0.,.12))));c=mix(c,c*.10,body*man);
  float bl=step(.62,r)*step(1.-(r-.62)*1.9,f.y);c=mix(c,lc*(.42+.10*sin(f.y*150.)),bl);return c;}
vec3 home(vec2 f,vec2 g,vec3 lc,float r){vec3 c=lc*(.34+.30*exp(-length(f-vec2(.5,.82))*3.));c+=lc*1.7*smoothstep(.05,.02,length((f-vec2(.35+.3*r,.84))*vec2(1.,1.6)));
  float cur=smoothstep(.20,.15,f.x)+smoothstep(.80,.85,f.x);c=mix(c,lc*vec3(1.,.86,.72)*(.30+.10*sin(f.x*130.)),clamp(cur,0.,1.));c=mix(c,c*.22,step(f.y,.20+.10*hash(vec2(floor(f.x*4.),g.x+5.*g.y))));
  if(r>.55)c=lc*vec3(1.,.90,.80)*(.40+.07*sin(f.x*150.))*(.75+.4*f.y);return c;}
void main(){float cols=kind<.5?32.:16.;vec2 q=vU*vec2(cols,16.),id=floor(q),f=fract(q);float px=1./64.,s=kind<.5?.02:.012;
  float r=hash(id+kind*17.),r2=hash(id*1.7+kind*5.),fl=hash(vec2(id.y,kind*7.+1.));vec3 e=vec3(0.);float gl=0.;vec2 sp=vec2(s*(cols/16.),s);
  if(kind<.5){ // curtain wall: three panels to a bay, floors that light up in runs
    float run=floor((id.x+floor(fl*32.))/6.);run=mod(run,6.);vec2 g=vec2(run,id.y);float on=floors(fl,g);vec2 rf=vec2(fract((q.x+floor(fl*32.))/3.),f.y);vec2 rg=vec2(floor((q.x+floor(fl*32.))/3.),id.y);
    gl=box2(f,vec4(.045,.955,.0,1.),sp);float vis=box2(f,vec4(.045,.955,.17,.93),sp);vec3 lc=cold(fract(fl*7.3));e=office(vec2(rf.x,(f.y-.17)/.76),rg,lc,hash(rg+4.))*on*vis;gl*=mix(.72,1.,vis);
    gl*=1.-.5*box2(f,vec4(-1.,2.,.145,.165),sp);}
  else if(kind<1.5){ // public housing: painted walls, a window and an air conditioner ledge, corridor lights
    vec4 w=vec4(.20,.74,.32,.78);gl=box2(f,w,sp);float on=step(.60,r*.7+.3*vnoise(id*.4))*dim(id)*1.1;vec2 h=(f-w.xz)/(w.yw-w.xz);e=home(h,id,lamp(r2),hash(id+8.))*on*gl;gl*=.9;
    gl*=1.-.8*box2(vec2(fract(h.x*2.),h.y),vec4(-.02,.04,0.,1.),sp*2.);e+=vec3(1.,.95,.8)*.10*box2(f,vec4(.0,1.,.93,.97),sp)*step(.5,fl);}
  else if(kind<2.5){ // stone or metal bands between strips of glass
    float run=floor((id.x+floor(fl*16.))/4.);run=mod(run,4.);vec2 g=vec2(run,id.y);float on=floors(fl,g);vec4 w=vec4(.02,.98,.36,.86);gl=box2(f,w,sp);e=office((f-w.xz)/(w.yw-w.xz),id,cold(fract(fl*7.3)),hash(id+4.))*on*gl;}
  else if(kind<3.5){ // carved stone: tall windows between columns
    vec4 w=vec4(.25,.75,.18,.82);vec2 h=(f-w.xz)/(w.yw-w.xz);gl=box2(f,w,sp)*(1.-smoothstep(1.,1.06,length(vec2((h.x-.5)*2.,max(h.y-.78,0.)/.22))));e=home(h,id,lamp(r2*.6),.3)*step(.40,r)*gl;gl*=1.-.8*box2(vec2(h.x,fract(h.y*3.)),vec4(-1.,2.,-.03,.05),sp*2.);gl*=1.-.8*smoothstep(.05,.03,abs(h.x-.5));}
  else if(kind<4.5){ // the hotel's city side: dark glass with slim fins
    vec4 w=vec4(.05,.95,.10,.90);gl=box2(f,w,sp);float col=vnoise(vec2(id.x*.6,id.y*.16)+3.);float on=step(.58,r*.60+col*.44)*dim(id)*1.25;e=home((f-w.xz)/(w.yw-w.xz),id,lamp(r2*.55)*vec3(1.05,.88,.70),hash(id+8.))*on*gl;gl*=.95;}
  else if(kind<5.5){ // the hotel's garden side: deep balconies with plants
    vec4 w=vec4(.09,.98,.40,.90);float open=box2(f,w,sp);vec2 h=(f-w.xz)/(w.yw-w.xz);float col=vnoise(vec2(id.x*.5,id.y*.2)+9.);float on=step(.57,r*.62+col*.42)*dim(id)*1.55;
    vec3 in1=home(vec2(h.x,h.y),id,lamp(r2*.6)*vec3(1.05,.88,.70),hash(id+8.))*(.35+.65*smoothstep(0.,.35,h.x));e=in1*on*open;float leaf=smoothstep(.42,.60,vnoise(q*vec2(9.,11.)))*(1.-smoothstep(.10,.36,h.y))*open;e=mix(e,vec3(.010,.022,.008)+e*.25,leaf);gl=open*(1.-leaf*.5)*.35;
    gl+=.65*open;}
  else{ // upright ribs
    vec4 w=vec4(.34,.98,.10,.92);gl=box2(f,w,sp);float run=floor((id.x+floor(fl*16.))/4.);run=mod(run,4.);vec2 g=vec2(run,id.y);float on=floors(fl,g);e=office((f-w.xz)/(w.yw-w.xz),id,cold(fract(fl*7.3)),hash(id+4.))*on*gl;}
  // brightness is stored at half strength; the graphics card keeps it in the eye's own scale
  e=clamp(e*.5,0.,1.);gl_FragColor=vec4(e,gl);}`;

// Soft noise that repeats: red and green are the slopes, blue the height, alpha a finer grain.
const NOISE=`varying vec2 vU;float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p,float m){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(mod(i,m)),hash(mod(i+vec2(1,0),m)),f.x),mix(hash(mod(i+vec2(0,1),m)),hash(mod(i+vec2(1,1),m)),f.x),f.y);}
float fb(vec2 u,float m){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(u*m+float(i)*7.,m);m*=2.;a*=.5;}return s;}
void main(){float e=1./256.,h=fb(vU,8.),x=fb(vU+vec2(e,0.),8.),y=fb(vU+vec2(0.,e),8.);gl_FragColor=vec4(clamp((vec2(x,y)-h)*9.+.5,0.,1.),h,fb(vU+.37,32.));}`;

export function bake(gl,small){
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)),quad=new T.Mesh(g),cam=new T.Camera(),old=gl.getRenderTarget();quad.frustumCulled=false;
  const run=(fs,u,to)=>{const m=new T.ShaderMaterial({uniforms:u,vertexShader:FULL,fragmentShader:fs,depthTest:false,depthWrite:false});quad.material=m;gl.setRenderTarget(to);gl.render(quad,cam);return m};
  const aniso=Math.min(small?2:4,gl.capabilities.getMaxAnisotropy());
  const sky=new T.WebGLRenderTarget(small?2048:4096,small?512:896,{type:T.HalfFloatType,depthBuffer:false,wrapS:T.RepeatWrapping});run(SKYMAP,{},sky).dispose();
  const N=new T.WebGLRenderTarget(256,256,{depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});run(NOISE,{},N).dispose();
  // every kind of wall is painted straight into its own layer of one stack of pictures, on the graphics card
  const S=small?512:1024,K=7,walls=new T.WebGLArrayRenderTarget(S,S,K,{depthBuffer:false}),wm=new T.ShaderMaterial({uniforms:{kind:{value:0}},vertexShader:FULL,fragmentShader:WALL,depthTest:false,depthWrite:false}),wall=Object.assign(walls.texture,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,anisotropy:aniso,colorSpace:T.SRGBColorSpace,type:T.UnsignedByteType});
  quad.material=wm;for(let k=0;k<K;k++){wm.uniforms.kind.value=k;wm.uniformsNeedUpdate=true;if(k===K-1)wall.generateMipmaps=true;gl.setRenderTarget(walls,k);gl.render(quad,cam)}wm.dispose();
  gl.setRenderTarget(old);g.dispose();return {sky:{value:sky.texture},noise:{value:N.texture},wall:{value:wall},aniso};
}

// Ground seen from above: streets, lawns and paths on one sheet, and the light of every street lamp on another.
export const PLAN={x0:-1700,z0:-1500,w:3400,h:3200};
export function plan(px,draw){
  const k=px/PLAN.w,c=document.createElement('canvas');c.width=px;c.height=Math.round(PLAN.h*k);const x=c.getContext('2d');x.setTransform(k,0,0,k,-PLAN.x0*k,-PLAN.z0*k);draw(x);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t;
}

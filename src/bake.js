import {T,SKY} from './common.js';
// Surfaces that are worked out once, when the page loads, and then only looked up. This is what keeps
// the flight quick: a lit office floor costs the graphics card one texture read instead of a page of sums.
const FULL='varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

// The evening sky. Left to right is the compass, bottom to top is the height above the horizon (as a square root,
// so the horizon gets most of the detail). Alpha holds the skyline that glass towers reflect.
// The evening sky is a photograph (see CREDITS). Alpha holds what the towers see of each other.
const SKYMAP=SKY+`varying vec2 vU;uniform sampler2D t;
void main(){float a=(vU.x-.5)*6.28318,y=vU.y*vU.y,h=sqrt(max(1.-y*y,0.));vec3 c=mix(skyCol(vec3(cos(a)*h,y,sin(a)*h)),texture2D(t,vU).rgb*1.5,smoothstep(.0,.085,y));
  float k=a*13.,b=floor(k),r=hash(vec2(b,3.)),top=.035+.20*r*r+.05*hash(vec2(b,9.)),in1=step(fract(k),.62+.3*r),city=in1*(1.-smoothstep(top-.003,top+.003,y));
  float w2=step(.72,hash(vec2(floor(k*14.),floor(y*210.))))*city;gl_FragColor=vec4(c,city*(1.-.55*w2));}`;

// Sixteen by sixteen windows of every kind of wall. Colour is the light coming out, from rooms rendered in advance
// (one sheet of seven walls). Alpha is how much is glass.
const WALL=`varying vec2 vU;uniform float kind;uniform sampler2D t;
float box2(vec2 f,vec4 e,vec2 s){vec2 a=smoothstep(e.xz-s,e.xz+s,f)*(1.-smoothstep(e.yw-s,e.yw+s,f));return a.x*a.y;}
void main(){float cols=kind<.5?32.:16.;vec2 q=vU*vec2(cols,16.),f=fract(q);float s=kind<.5?.02:.012,gl;vec2 sp=vec2(s*(cols/16.),s);
  if(kind<.5)gl=box2(f,vec4(.045,.955,.0,1.),sp)*mix(.72,1.,box2(f,vec4(.045,.955,.17,.93),sp))*(1.-.5*box2(f,vec4(-1.,2.,.145,.165),sp));
  else if(kind<1.5)gl=box2(f,vec4(.18,.76,.32,.80),sp)*.9;
  else if(kind<2.5)gl=box2(f,vec4(.02,.98,.34,.86),sp);
  else if(kind<3.5)gl=box2(f,vec4(.26,.74,.16,.84),sp);
  else if(kind<4.5)gl=box2(f,vec4(.03,.97,.07,.93),sp)*.95;
  else if(kind<5.5)gl=box2(f,vec4(.05,.95,.10,.90),sp)*.75;
  else gl=box2(f,vec4(.34,.98,.10,.92),sp);
  gl_FragColor=vec4(texture2D(t,vec2(vU.x,(kind+clamp(vU.y,.0005,.9995))/7.)).rgb,gl);}`;

// Soft noise that repeats: red and green are the slopes, blue the height, alpha a finer grain.
const NOISE=`varying vec2 vU;float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p,float m){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(mod(i,m)),hash(mod(i+vec2(1,0),m)),f.x),mix(hash(mod(i+vec2(0,1),m)),hash(mod(i+vec2(1,1),m)),f.x),f.y);}
float fb(vec2 u,float m){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(u*m+float(i)*7.,m);m*=2.;a*=.5;}return s;}
void main(){float e=1./256.,h=fb(vU,8.),x=fb(vU+vec2(e,0.),8.),y=fb(vU+vec2(0.,e),8.);gl_FragColor=vec4(clamp((vec2(x,y)-h)*9.+.5,0.,1.),h,fb(vU+.37,32.));}`;

export function bake(gl,small,pics){
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)),quad=new T.Mesh(g),cam=new T.Camera(),old=gl.getRenderTarget();quad.frustumCulled=false;
  const run=(fs,u,to)=>{const m=new T.ShaderMaterial({uniforms:u,vertexShader:FULL,fragmentShader:fs,depthTest:false,depthWrite:false});quad.material=m;gl.setRenderTarget(to);gl.render(quad,cam);return m};
  const aniso=Math.min(small?2:4,gl.capabilities.getMaxAnisotropy());
  const sky=new T.WebGLRenderTarget(small?2048:4096,small?512:896,{type:T.HalfFloatType,depthBuffer:false,wrapS:T.RepeatWrapping});run(SKYMAP,{t:{value:pics.sky}},sky).dispose();
  const N=new T.WebGLRenderTarget(256,256,{depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});run(NOISE,{},N).dispose();
  // every kind of wall is painted straight into its own layer of one stack of pictures, on the graphics card
  const S=small?512:1024,K=7,walls=new T.WebGLArrayRenderTarget(S,S,K,{depthBuffer:false}),wm=new T.ShaderMaterial({uniforms:{kind:{value:0},t:{value:pics.walls}},vertexShader:FULL,fragmentShader:WALL,depthTest:false,depthWrite:false}),wall=Object.assign(walls.texture,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,anisotropy:aniso,colorSpace:T.SRGBColorSpace,type:T.UnsignedByteType});
  quad.material=wm;for(let k=0;k<K;k++){wm.uniforms.kind.value=k;wm.uniformsNeedUpdate=true;if(k===K-1)wall.generateMipmaps=true;gl.setRenderTarget(walls,k);gl.render(quad,cam)}wm.dispose();
  pics.sky.dispose();pics.walls.dispose();gl.setRenderTarget(old);g.dispose();return {sky:{value:sky.texture},noise:{value:N.texture},wall:{value:wall},tree:{value:pics.tree},aniso};
}

// Ground seen from above: streets, lawns and paths on one sheet, and the light of every street lamp on another.
export const PLAN={x0:-1700,z0:-1500,w:3400,h:3200};
export function plan(px,draw){
  const k=px/PLAN.w,c=document.createElement('canvas');c.width=px;c.height=Math.round(PLAN.h*k);const x=c.getContext('2d');x.setTransform(k,0,0,k,-PLAN.x0*k,-PLAN.z0*k);draw(x);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t;
}

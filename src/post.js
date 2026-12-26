import {T,SKY,time} from './common.js';
// Bloom, film tone, and the clouds the camera falls through.
export function makePost(gl){
  const quad=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))),cam=new T.Camera();quad.frustumCulled=false;
  const mat=(f,u)=>new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vU;'+f});
  const o={type:T.HalfFloatType,depthBuffer:false};
  const main=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:2}),N=5,mips=Array.from({length:N},()=>new T.WebGLRenderTarget(4,4,o));
  const down=mat(`uniform sampler2D t;uniform vec2 p;uniform float first;vec3 s(vec2 o){vec3 c=texture2D(t,vU+o*p).rgb;if(first>.5){if(!(c.r+c.g+c.b<1e4))c=vec3(0.);c=clamp(c,0.,14.);float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.9,l);}return c;}
    void main(){vec3 c=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));if(first<.5)c=(c+s(vec2(0))*4.)*.5;gl_FragColor=vec4(c/4.,1.);}`,{t:{value:null},p:{value:new T.Vector2},first:{value:0}});
  const up=mat(`uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0);c+=texture2D(t,vU+vec2(-2,0)*p).rgb+texture2D(t,vU+vec2(2,0)*p).rgb+texture2D(t,vU+vec2(0,2)*p).rgb+texture2D(t,vU+vec2(0,-2)*p).rgb;
    c+=2.*(texture2D(t,vU+vec2(-1,1)*p).rgb+texture2D(t,vU+vec2(1,1)*p).rgb+texture2D(t,vU+vec2(1,-1)*p).rgb+texture2D(t,vU+vec2(-1,-1)*p).rgb);gl_FragColor=vec4(c/12.*k,1.);}`,{t:{value:null},p:{value:new T.Vector2},k:{value:1}});
  up.blending=T.AdditiveBlending;up.transparent=true;
  // the clouds are worked out once and looked up: one layer in each of red, green and blue
  const puff=new T.WebGLRenderTarget(1024,512,{type:T.HalfFloatType,depthBuffer:false,wrapS:T.MirroredRepeatWrapping,wrapT:T.MirroredRepeatWrapping});
  {const m=mat(SKY+`void main(){vec2 p=vU*vec2(16.,8.)-vec2(8.,3.);gl_FragColor=vec4(fbm(p),fbm(p+17.3),fbm(p+34.6),1.);}`,{});quad.material=m;gl.setRenderTarget(puff);gl.render(quad,cam);gl.setRenderTarget(null);m.dispose()}
  const out=mat(SKY+`uniform sampler2D t,b,uPuff;vec3 puff(vec2 p){return texture2D(uPuff,(p+vec2(8.,3.))/vec2(16.,8.)).rgb;}uniform vec2 px;uniform float sharp,soft,expo,cloud,fall,uT,asp,glow,fade;
    vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
    vec3 tap(vec2 o){vec3 c=texture2D(t,vU+o*px).rgb;if(!(c.r+c.g+c.b<1e4))c=vec3(0.);return c/(1.+max(c.r,max(c.g,c.b)));}
    float lum(vec3 c){return sqrt(dot(c,vec3(.3,.59,.11)));}
    void main(){vec3 c=tap(vec2(0)),n=tap(vec2(0,1)),s=tap(vec2(0,-1)),e=tap(vec2(1,0)),w=tap(vec2(-1,0));
      // smooth stair-stepped edges along their own direction, and crisp up everything else without halos
      float lc=lum(c),ln=lum(n),ls=lum(s),le=lum(e),lw=lum(w),mn=min(lc,min(min(ln,ls),min(le,lw))),mx=max(lc,max(max(ln,ls),max(le,lw)));
      if(soft>.5&&mx-mn>max(.045,mx*.14)){float nw=lum(tap(vec2(-1,1))),ne=lum(tap(vec2(1,1))),sw=lum(tap(vec2(-1,-1))),se=lum(tap(vec2(1,-1)));
        vec2 g=vec2((sw+se)-(nw+ne)+(ls-ln),(sw+nw)-(se+ne)+(lw-le));g=vec2(g.x,-g.y);float k=1./(min(abs(g.x),abs(g.y))+.02);g=clamp(g*k,-4.,4.);
        c=mix(c,.4*c+.3*(tap(g*.32)+tap(g*-.32)),smoothstep(1.,2.2,(mx-mn)/max(.045,mx*.14)));}
      else{
      vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));c=clamp(c+(c*4.-n-s-e-w)*sharp,lo,hi);}
      c/=max(1.-max(c.r,max(c.g,c.b)),1e-3);c+=texture2D(b,vU).rgb*glow;
      if(cloud>.001){vec2 d=(vU-.5)*vec2(asp,1.);float r=length(d),a=0.;vec3 cc=vec3(0);
        for(int i=0;i<3;i++){float z=fract(fall*2.2+float(i)/3.),k=mix(3.4,.35,z);vec3 q=puff(d*k+vec2(uT*.01,0.));float n=i==0?q.r:i==1?q.g:q.b;float m=smoothstep(.62-.34*cloud,.92-.30*cloud,n)*sin(z*3.1416);a=1.-(1.-a)*(1.-m);cc+=m*n;}
        float whole=smoothstep(.55,1.,cloud);a=max(a*min(1.,cloud*1.6),whole);
        vec3 k=mix(vec3(.16,.15,.24),vec3(.62,.36,.30),smoothstep(-.6,.6,-d.x*.5+d.y*.7+.15))*(.55+.75*puff(d*2.2+fall*3.).r);c=mix(c,k,a);}
      vec2 v=vU-.5;c*=1.-dot(v,v)*.55;c=aces(c*expo)*fade;c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
      c+=(hash(gl_FragCoord.xy)-.5)/220.;gl_FragColor=vec4(c,1.);}`,{t:{value:main.texture},b:{value:mips[0].texture},uPuff:{value:puff.texture},cloud:{value:0},fall:{value:0},uT:time,asp:{value:1},glow:{value:.55},fade:{value:1},px:{value:new T.Vector2},sharp:{value:.12},soft:{value:1},expo:{value:1.18}});
  const pass=(m,to)=>{quad.material=m;gl.setRenderTarget(to);gl.render(quad,cam)};
  return {main,out:out.uniforms,size(w,h){main.setSize(w,h);mips.forEach((m,i)=>m.setSize(Math.max(2,w>>i+2),Math.max(2,h>>i+2)));out.uniforms.asp.value=w/h;out.uniforms.px.value.set(1/w,1/h);out.uniforms.sharp.value=w<gl.domElement.width-2?.16:.03},
    get W(){return main.width},run(){let src=main;mips.forEach((m,i)=>{down.uniforms.t.value=src.texture;down.uniforms.p.value.set(1/src.width,1/src.height);down.uniforms.first.value=i?0:1;pass(down,m);src=m});
      for(let i=N-2;i>=0;i--){up.uniforms.t.value=mips[i+1].texture;up.uniforms.p.value.set(1/mips[i+1].width,1/mips[i+1].height);up.uniforms.k.value=.85;pass(up,mips[i])}
      pass(out,null)}};
}

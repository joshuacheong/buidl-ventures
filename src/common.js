import * as T from 'three';
export {T};
export const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.min(Math.max(v,a),b),part=(a,b,v)=>clamp((v-a)/(b-a)),ease=t=>t*t*(3-2*t);
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
// seeded, so that every visitor gets the same city
let s=7;export const rnd=(a=1,b)=>{s=(s*1664525+1013904223)>>>0;const r=s/4294967296;return b===undefined?r*a:a+r*(b-a)};
export const time={value:0};

// One dusk sky, shared by the dome, the haze, the glass and the water.
export const SKY=/*glsl*/`
const vec3 SUN=vec3(-.9803,.03,.1951);
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 skyCol(vec3 d){
  float y=max(d.y,0.),c=dot(normalize(d.xz+1e-5),normalize(SUN.xz));
  float w=pow(max(c*.5+.5,0.),3.);
  vec3 low=mix(vec3(.060,.080,.200),vec3(1.02,.46,.17),w*w*w);
  vec3 mid=mix(vec3(.014,.040,.150),vec3(.046,.070,.225),w);
  vec3 k=mix(vec3(.003,.012,.060),mid,exp(-y*2.6));
  k=mix(k,low,exp(-y*mix(11.,10.,w)));
  return k+vec3(1.,.50,.22)*pow(max(dot(d,SUN),0.),80.)*.30;
}`;

// The haze takes the colour of the sky behind it, so distance glows towards the sunset.
T.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
T.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFogV=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFogV;\nuniform float fogDensity;\n'+SKY+'\n#endif';
T.ShaderChunk.fog_fragment='#ifdef USE_FOG\n{float d=length(vFogV);vec3 r=vFogV/d;float f=1.-exp(-d*fogDensity);f+=(1.-f)*smoothstep(4500.,13500.,d);gl_FragColor.rgb=mix(gl_FragColor.rgb,skyCol(vec3(r.x,max(r.y,.003),r.z))*(.86+.14*f*f),f);}\n#endif';
export const HAZE=1/10000;
// Two layers: the clear evening air, and the thin warm glow that hangs over lit streets.
const AIR=`vec4 hazeAt(vec3 v){float d=length(v),f=1.-exp(-d*${HAZE.toFixed(8)});f+=(1.-f)*smoothstep(4500.,13500.,d);vec3 r=v/d,a=skyCol(vec3(r.x,max(r.y,.003),r.z))*(.86+.14*f*f);
  float h0=cameraPosition.y/85.,h1=h0+v.y/85.,dh=h1-h0;h0=max(h0,0.);h1=max(h1,0.);float dens=abs(dh)<.02?exp(-h0):abs(exp(-h0)-exp(-h1))/abs(dh),g=.62*(1.-exp(-d*.00030*dens))*(1.-smoothstep(3500.,9000.,d));
  float k=1.-(1.-f)*(1.-g);return vec4((a*f*(1.-g)+vec3(.34,.205,.125)*g)/max(k,1e-4),k);}`;
export const HAZEGLSL=AIR+'vec3 haze(vec3 c,vec3 v){vec4 h=hazeAt(v);return mix(c,h.rgb,h.a);}';

// the same haze worked out per corner, for things small or far enough that nobody can tell
export const HAZEV=AIR;

export const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.5,metalness:0,...o});
export const mesh=(g,m,p,parent,r)=>{const o=new T.Mesh(g,m);if(p)o.position.set(...p);if(r)o.rotation.set(...r);parent&&parent.add(o);return o};
export const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
export const cyl=(a,b,h,n=24)=>new T.CylinderGeometry(a,b,h,n);
export const place=(o,i,p,sc=[1,1,1],q)=>{const m=new T.Matrix4().compose(V(...p),q||new T.Quaternion(),V(...sc));o.setMatrixAt(i,m)};
export const turn=(y,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
export const inst=(g,m,list,parent)=>{const o=new T.InstancedMesh(g,m,list.length);list.forEach((l,i)=>{place(o,i,l[0],l[1],l[2]);if(l[3])o.setColorAt(i,new T.Color(l[3]))});o.computeBoundingSphere();parent&&parent.add(o);return o};
// joins simple geometries into one draw
export const merge=list=>{
  const P=[],N=[],U=[],I=[];let k=0;
  for(const [g0,p,r,sc] of list){
    const g=g0.clone().applyMatrix4(new T.Matrix4().compose(V(...(p||[0,0,0])),new T.Quaternion().setFromEuler(new T.Euler(...(r||[0,0,0]))),V(...(sc||[1,1,1]))));
    const n=g.attributes.position.count;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);U.push(...(g.attributes.uv?g.attributes.uv.array:new Array(n*2).fill(0)));
    if(g.index)for(const i of g.index.array)I.push(i+k);else for(let i=0;i<n;i++)I.push(i+k);k+=n;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);return g;
};
export const tube=(pts,r,n=pts.length*3,m=6)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,m);

// Every small light in the scene. A light with two ends travels between them.
export const lights=(list,parent,o={})=>{
  const g=new T.BufferGeometry(),n=list.length,A=new Float32Array(n*3),B=new Float32Array(n*3),C=new Float32Array(n*3),S=new Float32Array(n*4);
  list.forEach((l,i)=>{A.set(l.a,i*3);B.set(l.b||l.a,i*3);C.set(l.c,i*3);S.set([l.s||2,l.v||0,l.p??rnd(),l.k||0],i*4)});
  g.setAttribute('position',new T.BufferAttribute(A,3));g.setAttribute('aB',new T.BufferAttribute(B,3));g.setAttribute('aC',new T.BufferAttribute(C,3));g.setAttribute('aS',new T.BufferAttribute(S,4));
  const m=new T.ShaderMaterial({uniforms:{uT:time,uH:lights.h},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 aB,aC;attribute vec4 aS;uniform float uT,uH;varying vec3 vC;
      void main(){vec3 p=mix(position,aB,fract(aS.z+uT*aS.y));vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;${o.lift?`{vec4 q=projectionMatrix*vec4(v.xyz*${(1-o.lift).toFixed(3)},1.);gl_Position.z=q.z/q.w*gl_Position.w;}`:''}
      float s=aS.x*uH*projectionMatrix[1][1]/max(-v.z,.1),z=max(s,1.6);gl_PointSize=min(z,uH*.12);
      float b=aS.w>0.?step(.82,fract(uT*aS.w+aS.z)):1.;vC=aC*b*min(1.,s*s/(z*z)+.10)*exp(v.z*${o.fog?HAZE.toFixed(8):'0.'}*.6);}`,
    fragmentShader:`varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*4.5)*(1.-smoothstep(.8,1.,d));gl_FragColor=vec4(vC*a,a*.4);}`});
  const p=new T.Points(g,m);p.frustumCulled=false;parent.add(p);return p;
};
lights.h={value:900};

// a smooth path through timed keys
export const path=keys=>{
  const n=keys.length,d=keys.map((k,i)=>{const a=keys[Math.max(i-1,0)],b=keys[Math.min(i+1,n-1)];return k.map((_,j)=>(b[j]-a[j])/(b[0]-a[0]))});
  return t=>{let i=0;while(i<n-2&&t>keys[i+1][0])i++;const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h),u2=u*u,u3=u2*u;
    return a.map((_,j)=>a[j]*(2*u3-3*u2+1)+d[i][j]*h*(u3-2*u2+u)+b[j]*(3*u2-2*u3)+d[i+1][j]*h*(u3-u2))};
};

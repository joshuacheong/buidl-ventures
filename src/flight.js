import {T,lerp,clamp,part,ease,time,lights} from './common.js';
import {makeSpace} from './space.js';
import {makeCity} from './city.js';
import {makeRoom} from './room.js';
import {makePost} from './post.js';
// The scroll-driven flight: orbit, Singapore, the robot floor, the product screen.
// render(p, seconds) draws one moment. Nothing is pre-recorded.
export async function createFlight(canvas,{base='',screen}={}){
  const gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});gl.autoClear=false;gl.setPixelRatio(1);gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
  const wait=[],load=(f,cb)=>{const l=new T.TextureLoader();let t;wait.push(new Promise(ok=>{t=l.load(base+f,x=>{cb&&cb(x);ok()},undefined,ok)}));return t};
  const post=makePost(gl),pm=new T.PMREMGenerator(gl);
  const space=makeSpace(load);space.near.environment=pm.fromScene(space.near.userData.env,.02,.1,200).texture;
  let city,room,W=1,H=1,mirror=true;const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType});
  const state={W:0};
  // The canvas keeps its size. Only the pictures behind it get smaller on slow machines, so nothing blinks.
  let q=1;const inner=()=>{const w=Math.round(W*q),h=Math.round(H*q);post.size(w,h);rt.setSize(w>>1,h>>1);if(city)city.res.value.set(w,h);if(room)room.mirror.uR.value.set(w,h)};
  const size=(w,h,ratio)=>{const a=Math.round(w*ratio),b=Math.round(h*ratio);state.w=w;state.h=h;if(a===W&&b===H)return false;W=a;H=b;gl.setSize(W,H,false);inner();return true};
  const A=.30,B=.685;  // where the shots meet
  // the floor's mirror picture, drawn before the hall itself
  const reflect=cam=>{if(!mirror)return blank();gl.shadowMap.autoUpdate=false;room.flip(true);gl.setRenderTarget(rt);gl.setClearColor(0,1);gl.clear();gl.render(room.scene,cam);room.flip(false);gl.shadowMap.autoUpdate=true;gl.setRenderTarget(post.main)};
  const blank=()=>{gl.setRenderTarget(rt);gl.setClearColor(0,1);gl.clear();gl.setRenderTarget(post.main)};
  const api={size,gl,get quality(){return q},set quality(v){if(v!==q){q=v;inner()}},info:()=>gl.info.render,lowPower(){mirror=false},full(){mirror=true;api.quality=1},
    ready:Promise.all(wait),
    async build(){city=makeCity();city.refl.value=rt.texture;room=makeRoom(load,pm,screen);room.mirror.tR.value=rt.texture;inner();await Promise.all(wait);
      // compile everything before it is needed, without blocking the page
      for(const[s,c]of[[city.scene,city.cam],[room.scene,room.cam]])if(gl.compileAsync)await (gl.setRenderTarget(post.main),gl.compileAsync(s,c)).catch(()=>{});
      // draw a few moments out of sight, so that nothing has to load mid-flight, and time the heaviest one to pick a resolution
      const px=new Uint8Array(4),g=gl.getContext(),draw=p=>{const t=performance.now();api.render(p,1,true);gl.setRenderTarget(null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);return performance.now()-t},rest=()=>new Promise(r=>setTimeout(r,30));
      api.built=true;for(const p of[.45,.56,.66,.70,.9]){draw(p);await rest()}
      let ms=1e9;for(let i=0;i<3;i++){ms=Math.min(ms,draw(.56));await rest()}api.ms=ms;if(ms>10)api.quality=Math.max(.55,Math.min(1,Math.sqrt(10/ms)));if(ms>40)mirror=false},
    render(p,sec,hidden){
      time.value=sec;const asp=W/H,tall=asp<1,fov=tall?lerp(56,46,clamp(asp)):asp>1.9?33:38;lights.h.value=H*q*.5;let m;
      const u=post.out;u.cloud.value=0;u.glow.value=.55;gl.setRenderTarget(post.main);gl.setClearColor(0,1);
      if(p<A||!room){const t=clamp(p/A);m=space.frame(t,asp,fov,tall);gl.clear();gl.render(space.earth,space.camE);gl.clearDepth();gl.render(space.near,space.camN);u.cloud.value=ease(part(.74,1,t));u.fall.value=t}
      else if(p<B){const t=part(A,B,p);m=city.frame(t,asp,fov);
        const inRoom=t>.55;
        if(mirror&&t<.93){city.W.matrix.makeScale(1,-1,1);city.U.visible=false;gl.setRenderTarget(rt);gl.setClearColor(0,0);gl.clear();gl.render(city.scene,city.cam);city.U.visible=true;city.W.matrix.identity();gl.setRenderTarget(post.main);gl.setClearColor(0,1)}
        city.water.material.uniforms.uK.value=mirror?1:0;
        gl.clear();gl.render(city.scene,city.cam);
        if(inRoom){room.look(city.cam,0);if(t>.8)reflect(city.cam);else if(t<.8)blank();gl.render(room.scene,city.cam)}
        u.cloud.value=1-ease(part(0,.13,t));u.fall.value=1+t*2;u.glow.value=lerp(.55,.42,part(.8,1,t))}
      else{const t=part(B,1,p);m=room.frame(t,asp,fov,tall);reflect(room.cam);gl.clear();gl.render(room.scene,room.cam);u.glow.value=lerp(.42,.16,part(.5,.9,t))}
      if(!hidden)post.run();return m},
    screenRect:()=>room&&room.rect(state.w,state.h)};
  return api;
}

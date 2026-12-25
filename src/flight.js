import {T,lerp,clamp,part,ease,time,lights} from './common.js';
import {makeSpace} from './space.js';
import {makeCity} from './city.js';
import {makeRoom} from './room.js';
import {makePost} from './post.js';
import {bake} from './bake.js';
// The scroll-driven flight: orbit, Singapore, the robot floor, the product screen.
// render(p, seconds) draws one moment. Nothing is pre-recorded.
const screen_=globalThis.screen||{width:1440,height:900};
export async function createFlight(canvas,{base='',screen}={}){
  const gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});gl.autoClear=false;gl.setPixelRatio(1);gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
  const wait=[],load=(f,cb)=>{const l=new T.TextureLoader();let t;wait.push(new Promise(ok=>{t=l.load(base+f,x=>{cb&&cb(x);ok()},undefined,ok)}));return t};
  const post=makePost(gl),pm=new T.PMREMGenerator(gl);
  const space=makeSpace(load);space.near.environment=pm.fromScene(space.near.userData.env,.02,.1,200).texture;
  let city,room,W=1,H=1,mirror=true;const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:2});
  const state={W:0},small=Math.min(screen_.width,screen_.height)<700;
  // The canvas keeps its size. Only the pictures behind it get smaller on slow machines, so nothing blinks.
  let q=1;const most=small?.95e6:1.5e6,inner=()=>{const k=Math.min(1,q*Math.min(1,Math.sqrt(most/(W*H)))),w=Math.round(W*k),h=Math.round(H*k);state.H=h;post.size(w,h);rt.setSize(w>>1,h>>1);if(city)city.res.value.set(w,h);if(room)room.mirror.uR.value.set(w,h)};
  const size=(w,h,ratio)=>{const a=Math.round(w*ratio),b=Math.round(h*ratio);state.w=w;state.h=h;if(a===W&&b===H)return false;W=a;H=b;gl.setSize(W,H,false);inner();return true};
  const A=.30,B=.685;  // where the shots meet
  // the floor's mirror picture, drawn before the hall itself
  const reflect=cam=>{if(!mirror)return blank();gl.shadowMap.autoUpdate=false;room.flip(true);gl.setRenderTarget(rt);gl.setClearColor(0,1);gl.clear();gl.render(room.scene,cam);room.flip(false);gl.shadowMap.autoUpdate=true;gl.setRenderTarget(post.main)};
  const blank=()=>{gl.setRenderTarget(rt);gl.setClearColor(0,1);gl.clear();gl.setRenderTarget(post.main)};
  // How long the graphics card really takes, where the browser can say. The resolution follows it, up as well as down.
  const FLOOR=.62,g2=gl.getContext(),ext=g2.getExtension('EXT_disjoint_timer_query_webgl2'),busy=[];let cost=0,seen=0,slow=0,last=0,set=0;
  const time0=()=>{if(!ext||busy.length>3)return null;const k=g2.createQuery();g2.beginQuery(ext.TIME_ELAPSED_EXT,k);return k},time1=k=>{if(k){g2.endQuery(ext.TIME_ELAPSED_EXT);busy.push(k)}};
  const read=()=>{while(busy.length&&g2.getQueryParameter(busy[0],g2.QUERY_RESULT_AVAILABLE)){const k=busy.shift(),bad=g2.getParameter(ext.GPU_DISJOINT_EXT);if(!bad){const v=g2.getQueryParameter(k,g2.QUERY_RESULT)/1e6;if(v>0){cost+=(v-cost)*(seen?.12:1);seen++}}g2.deleteQuery(k)}};
  const tune=now=>{const dt=now-last;last=now;if(dt<400)slow=Math.max(0,slow+(dt>24?1:-.5));if(now-set<900)return;let v=q;
    if(seen>12){if(cost>13)v=q*Math.max(.8,Math.sqrt(11.5/cost));else if(cost<7&&slow<4)v=q*1.12;if(v<=FLOOR&&cost>20)mirror=false}else if(slow>24){v=q*.88;if(q<=FLOOR)mirror=false}
    v=clamp(v,FLOOR,W*H>most?1.35:1);if(Math.abs(v-q)>.03){api.quality=v;set=now;seen=cost=slow=0}};
  const api={size,gl,get quality(){return q},set quality(v){if(v!==q){q=v;inner()}},info:()=>gl.info.render,lowPower(){mirror=false},full(){mirror=true;api.quality=1},
    ready:Promise.all(wait),
    async build(){const K=bake(gl,small);K.small=small;city=makeCity(K,pm);city.refl.value=rt.texture;room=makeRoom(load,pm,screen,small);room.mirror.tR.value=rt.texture;inner();await Promise.all(wait);
      // compile everything before it is needed, without blocking the page
      for(const[s,c]of[[city.scene,city.cam],[room.scene,room.cam]])if(gl.compileAsync)await (gl.setRenderTarget(post.main),gl.compileAsync(s,c)).catch(()=>{});
      // draw a few moments out of sight, so that nothing has to load mid-flight, and time the heaviest one to pick a resolution
      const px=new Uint8Array(4),g=gl.getContext(),draw=p=>{const t=performance.now();api.render(p,1,true);gl.setRenderTarget(null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);return performance.now()-t},rest=()=>new Promise(r=>setTimeout(r,30));
      api.built=true;for(const p of[.45,.56,.66,.70,.9]){draw(p);await rest()}
      let ms=1e9;for(let i=0;i<3;i++){ms=Math.min(ms,draw(.56));await rest()}api.ms=ms;if(ms>13)api.quality=Math.max(FLOOR,Math.sqrt(13/ms));if(ms>45)mirror=false;
      // no real graphics card: say so, and the page keeps its still pictures
      if(ms>80){await rest();if(draw(.56)>80)return false}return true},
    render(p,sec,hidden){
      time.value=sec;const asp=W/H,tall=asp<1,fov=tall?lerp(56,46,clamp(asp)):asp>1.9?33:38;lights.h.value=state.H*.5;let m;
      const u=post.out;u.cloud.value=0;u.glow.value=.55;u.expo.value=p<A||p>=B?1.18:lerp(1.42,1.18,part(.80,1,part(A,B,p)));gl.setRenderTarget(post.main);gl.setClearColor(0,1);
      if(p<A||!room){const t=clamp(p/A);m=space.frame(t,asp,fov,tall);gl.clear();gl.render(space.earth,space.camE);gl.clearDepth();gl.render(space.near,space.camN);u.cloud.value=ease(part(.74,1,t));u.fall.value=t}
      else if(p<B){const t=part(A,B,p);m=city.frame(t,asp,fov);
        const inRoom=t>.60;room.shadow.autoUpdate=t>.80;if(!room.lit){room.lit=room.shadow.needsUpdate=true}
        if(mirror&&t<.93){city.W.matrix.makeScale(1,-1,1);city.U.visible=false;for(const o of city.pre)o.visible=false;gl.setRenderTarget(rt);gl.setClearColor(0,0);gl.clear();gl.render(city.scene,city.cam);city.U.visible=true;for(const o of city.pre)o.visible=true;city.W.matrix.identity();gl.setRenderTarget(post.main);gl.setClearColor(0,1)}
        city.water.material.uniforms.uK.value=mirror&&t<.93?1:0;
        gl.clear();gl.render(city.scene,city.cam);
        if(inRoom){room.look(city.cam,0);if(t>.8)reflect(city.cam);else if(t<.8)blank();gl.render(room.scene,city.cam)}
        u.cloud.value=1-ease(part(0,.13,t));u.fall.value=1+t*2;u.glow.value=lerp(.55,.42,part(.8,1,t))}
      else{const t=part(B,1,p);room.shadow.autoUpdate=true;m=room.frame(t,asp,fov,tall);reflect(room.cam);gl.clear();gl.render(room.scene,room.cam);u.glow.value=lerp(.42,.16,part(.5,.9,t))}
      if(!hidden)post.run();return m},
    // one frame of the live page: draws it, times it and adjusts
    play(p,sec,now){if(ext)read();const k=api.built?time0():null,m=api.render(p,sec);time1(k);if(api.built)tune(now);return m},
    screenRect:()=>room&&room.rect(state.w,state.h)};
  return api;
}

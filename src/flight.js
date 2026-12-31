import {T,lerp,clamp,part,ease,time,lights} from './common.js';
import {makeSpace} from './space.js';
import {makeCity} from './city.js';
import {makeRoom} from './room.js';
import {makePost} from './post.js';
import {bake} from './bake.js';
// The scroll-driven flight: orbit, Singapore, the office and the company sign.
// render(p, seconds) draws one moment. Nothing is pre-recorded.
const screen_=globalThis.screen||{width:1440,height:900};
export async function createFlight(canvas,{base=''}={}){
  const gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});gl.autoClear=false;gl.setPixelRatio(1);
  const wait=[],load=(f,cb)=>{const l=new T.TextureLoader();let t;wait.push(new Promise(ok=>{t=l.load(base+f,x=>{cb&&cb(x);ok()},undefined,ok)}));return t};
  const post=makePost(gl),pm=new T.PMREMGenerator(gl);
  // two prepared pictures the city is made with: the evening sky and the rooms behind its windows
  const pic=f=>new T.TextureLoader().loadAsync(base+f).then(t=>{t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t}),pics=Promise.all([pic('media/sky.webp'),pic('media/rooms.webp'),pic('media/tree.webp').then(t=>{t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=2;return t})]);pics.catch(()=>{});
  const space=makeSpace(load);space.near.environment=pm.fromScene(space.near.userData.env,.02,.1,200).texture;
  let city,room,W=1,H=1,mirror=true,live=false,wasWet=false,turn=0;const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:2});
  const state={W:0},small=Math.min(screen_.width,screen_.height)<700;
  // The canvas keeps its size. Only the pictures behind it get smaller on slow machines, so nothing blinks.
  let q=1;const most=small?.95e6:1.5e6,inner=()=>{const k=Math.min(1,q*Math.min(1,Math.sqrt(most/(W*H)))),w=Math.round(W*k),h=Math.round(H*k);state.H=h;post.size(w,h);rt.setSize(Math.round(w*.4),Math.round(h*.4));if(city)city.res.value.set(w,h);};
  const size=(w,h,ratio)=>{const a=Math.round(w*ratio),b=Math.round(h*ratio);state.w=w;state.h=h;if(a===W&&b===H)return false;W=a;H=b;gl.setSize(W,H,false);inner();return true};
  const A=.30,B=.685;  // where the shots meet
  // The resolution follows the pace of the page. It climbs while frames arrive on time, and if a step up costs
  // smoothness it goes back and leaves that step alone for a while. Where a lower resolution brings no extra speed the
  // browser is holding the pace itself (to save power, say), so the picture stays sharp.
  const FLOOR=.62;let n=0,late=0,last=0,since=0,beat=16.7,cap=9,capAt=0,from=0,held=0,was=null;
  const tune=now=>{const dt=now-last;last=now;if(dt>400||!since){since=now;n=late=0;return}
    beat=Math.min(beat+.02,Math.max(dt,6.5));n++;if(dt>Math.max(21,beat*1.7,held*1.35))late++;const share=late/n,span=now-since,avg=span/n;let v=q;
    if(held&&n>30&&avg<held*.75)held=0;
    if(was&&n>20&&span>700){if(avg>was[1]*.92&&avg<45){held=avg;v=was[0]}was=null}else
    if(from&&n>14&&share>.25){cap=q;capAt=now;v=from;from=0}
    else if(n>24&&span>900&&share>.35){was=[q,avg];v=q*.72;from=0;if(q<=FLOOR+.01)mirror=false}
    else if(n>40&&span>1300){if(now-capAt>25e3)cap=9;if(share<.06&&q*1.16<cap)v=q*1.16;else from=0;since=now;n=late=0}
    v=clamp(v,FLOOR,W*H>most?1.35:1);if(Math.abs(v-q)>.02){from=v>q?q:0;api.quality=v;since=now;n=late=0}};
  const api={size,gl,get quality(){return q},set quality(v){if(v!==q){q=v;inner()}},info:()=>gl.info.render,lowPower(){mirror=false},full(){mirror=true;api.quality=1},
    ready:Promise.all(wait),
    async build(){const[sky,walls,tree]=await pics,K=bake(gl,small,{sky,walls,tree});K.small=small;city=makeCity(K,pm);city.refl.value=rt.texture;room=makeRoom(load,pm,small,gl,base);room.ahead();inner();await Promise.all(wait);
      // the office, its light and its people come in the background. The flight does not wait long for them.
      const full=room.arrive();await Promise.race([full,new Promise(r=>setTimeout(r,2500))]);
      // compile everything before it is needed, without blocking the page
      for(const[s,c]of[[city.scene,city.cam],[room.scene,room.cam]])if(gl.compileAsync)await (gl.setRenderTarget(post.main),gl.compileAsync(s,c)).catch(()=>{});
      // draw a few moments out of sight, so that nothing has to load mid-flight, and time the heaviest one to pick a resolution
      const px=new Uint8Array(4),g=gl.getContext(),draw=p=>{const t=performance.now();api.render(p,time.value||1,true);gl.setRenderTarget(null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);return performance.now()-t},rest=()=>new Promise(r=>setTimeout(r,30));
      api.built=true;for(const p of[.45,.56,.66,.70,.9]){draw(p);await rest()}
      let ms=1e9;for(let i=0;i<5;i++){ms=Math.min(ms,draw(.56));await rest()}api.ms=ms;if(ms>13)api.quality=Math.max(.8,Math.sqrt(14/ms));if(ms>45)mirror=false;
      // no real graphics card: say so, and the page keeps its still pictures
      if(ms>80){await rest();if(draw(.56)>80)return false}return true},
    render(p,sec,hidden){
      time.value=sec;const asp=W/H,tall=asp<1,fov=tall?lerp(56,46,clamp(asp)):asp>1.9?33:38;lights.h.value=state.H*.5;let m;
      const u=post.out;u.cloud.value=0;u.soft.value=1;u.glow.value=.55;u.expo.value=p<A||p>=B?1.18:lerp(1.42,1.18,part(.80,1,part(A,B,p)));gl.setRenderTarget(post.main);gl.setClearColor(0,1);
      if(p<A||!room||p>=B)wasWet=false;
      if(p<A||!room){const t=clamp(p/A);m=space.frame(t,asp,fov,tall);gl.clear();gl.render(space.earth,space.camE);gl.clearDepth();gl.render(space.near,space.camN);u.cloud.value=ease(part(.74,1,t));u.fall.value=t}
      else if(p<B){const t=part(A,B,p);m=city.frame(t,asp,fov);
        const inRoom=t>.60,wet=mirror&&t<.93;
        // The upside-down city is drawn every other frame, and every fourth once the bay is only a strip between the towers.
        // The water remembers where it was seen from, so it stays in place.
        if(wet&&(!live||!wasWet||!(turn=(turn+1)%(t>.74?4:2)))){city.water.material.uniforms.uVP.value.multiplyMatrices(city.cam.projectionMatrix,city.cam.matrixWorldInverse);city.W.matrix.makeScale(1,-1,1);city.W.matrixWorldNeedsUpdate=true;city.U.visible=false;for(const o of city.pre)o.visible=false;gl.setRenderTarget(rt);gl.setClearColor(0,0);gl.clear();gl.render(city.scene,city.cam);city.U.visible=true;for(const o of city.pre)o.visible=true;city.W.matrix.identity();city.W.matrixWorldNeedsUpdate=true;gl.setRenderTarget(post.main);gl.setClearColor(0,1)}
        if(wet&&!wasWet)turn=0;wasWet=wet;city.water.material.uniforms.uK.value=wet?1:0;
        gl.clear();gl.render(city.scene,city.cam);
        if(inRoom){room.look(city.cam,0,t>.80);gl.render(room.scene,city.cam)}
        u.cloud.value=1-ease(part(0,.13,t));u.fall.value=1+t*2;u.glow.value=lerp(.55,.42,part(.8,1,t))}
      else{const t=part(B,1,p);m=room.frame(t,asp,fov,tall);gl.clear();gl.render(room.scene,room.cam);u.glow.value=lerp(.42,.16,part(.5,.9,t));u.soft.value=t<.5?1:0}
      if(!hidden)post.run();return m},
    // one frame of the live page: draws it, times it and adjusts
    play(p,sec,now){live=true;const m=api.render(p,sec);live=false;if(api.built)tune(now);return m},
    parts:()=>({space,city,room,post}),setT:v=>{time.value=v},
    signRect:()=>room&&room.rect(state.w,state.h)};
  return api;
}

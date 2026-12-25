{
const root=document.documentElement,$=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const motion=root.classList.contains('motion'),clamp=(v,a=0,b=1)=>Math.min(Math.max(v,a),b),part=(a,b,v)=>clamp((v-a)/(b-a));

// menu and in-page links
const bar=$('.bar'),btn=$('button',bar),setMenu=o=>{bar.classList.toggle('open',o);btn.setAttribute('aria-expanded',o)};
btn.addEventListener('click',()=>setMenu(!bar.classList.contains('open')));
document.addEventListener('click',e=>{if(!bar.contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bar.classList.contains('open')){setMenu(false);btn.focus()}});
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
  const id=a.getAttribute('href').slice(1),t=document.getElementById(id);if(!t)return;
  e.preventDefault();setMenu(false);
  scrollTo({top:id==='top'?0:t.getBoundingClientRect().top+scrollY,behavior:motion?'smooth':'auto'});
  t.setAttribute('tabindex','-1');t.focus({preventScroll:true});
}));

// type of business
const tabs=$$('[role=tab]'),pick=(t,f)=>{tabs.forEach(o=>{const on=o===t;o.setAttribute('aria-selected',on);o.tabIndex=on?0:-1;document.getElementById(o.getAttribute('aria-controls')).hidden=!on});if(f)t.focus()};
tabs.forEach((t,i)=>{t.addEventListener('click',()=>pick(t));t.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();pick(tabs[(i+d+tabs.length)%tabs.length],true)}})});
pick(tabs[0]);

// the header follows the light and dark parts of the page
const light=$('.light'),header=()=>{const r=light.getBoundingClientRect();return r.top<40&&r.bottom>40};
if(!motion){const f=()=>bar.classList.toggle('day',header());addEventListener('scroll',f,{passive:true});f()}

if(motion){
  const film=$('.film'),stage=$('.film .stage'),cv=$('.film canvas'),cx=cv.getContext('2d'),beats=$$('.beat'),box=$('.beats'),ui=$('.ui'),gauge=$('.gauge'),read=$('.gauge b'),frames=[];
  // three shots joined into one descent: Earth, city, office
  const COUNT=82,CITY=20,ROOM=60,ease=t=>t*t*(3-2*t);
  // metres from the desk at each frame, which is also how far apart the frames are in scale
  const dist=i=>i<CITY?3950e3*(669/3950)**ease(i/19):i<ROOM?2350*(24/2350)**((i-CITY)/39):31.76*(3.35/31.76)**((i-ROOM)/21);
  const zoom=i=>i<CITY?1.02:dist(i)/dist(i+1);
  // coarse frames arrive first, so the descent can be scrubbed before everything has loaded
  const order=[0,...[8,4,2,1].flatMap(s=>Array.from({length:COUNT},(_,i)=>i).filter(i=>i%s===0||i===COUNT-1||i===CITY||i===CITY-1))].filter((v,i,a)=>a.indexOf(v)===i);
  let next=0;const load=()=>{const i=order[next++];if(i===undefined)return;const im=new Image();im.onload=()=>{im.decode().catch(()=>{}).then(()=>{frames[i]=im;shown=-1;wake();load()})};im.onerror=load;im.src=`media/flight/${String(i).padStart(2,'0')}.webp`};
  let W,H,cover,shown=-1,pos=scrollY,raf=0;
  const paint=(im,k)=>{const w=1280*cover*k,h=720*cover*k;cx.drawImage(im,(W-w)/2,(H-h)/2,w,h)};
  const near=(i,d)=>{while(i>=0&&i<COUNT&&!frames[i])i+=d;return i};
  // zooming each frame towards the next hides the step between them
  const drawFilm=t=>{
    if(Math.abs(t-shown)<.002)return;const i=Math.min(Math.floor(t),COUNT-1),a=near(i,-1),b=near(Math.min(i+1,COUNT-1),1);if(a<0)return;shown=t;
    const span=b<COUNT&&b>a?b-a:1,f=clamp((t-a)/span);let z=1;for(let k=a;k<a+span&&k<COUNT-1;k++)z*=zoom(k);
    if(a<CITY&&b>=CITY)z=1.3;
    cx.globalAlpha=1;cx.fillStyle='#030507';cx.fillRect(0,0,W,H);paint(frames[a],z**f);
    if(b<COUNT&&b>a&&f>.01){cx.globalAlpha=a<CITY&&b>=CITY?f:part(.2,.8,f);paint(frames[b],a<CITY?1:z**(f-1));cx.globalAlpha=1}
  };
  const metres=d=>d>=1e4?Math.round(d/1e3).toLocaleString('en')+' km':d>=1e3?(d/1e3).toFixed(1)+' km':d>=100?Math.round(d/10)*10+' m':Math.round(d)+' m';
  const size=()=>{W=innerWidth;H=stage.clientHeight;cover=Math.max(W/1280,H/720);const d=Math.min(devicePixelRatio||1,1.5);cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0);cx.imageSmoothingQuality='high';shown=-1};

  const creed=$('.creed p');creed.innerHTML=creed.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ');
  const words=$$('span',creed),fronts=$$('.front'),imgs=fronts.map(f=>$('img',f)),wrap=$('.fronts');
  const y0=e=>e.getBoundingClientRect().top+scrollY-pos;
  const SPAN=[[0,.10],[.20,.31],[.41,.53],[.64,.76]];
  const draw=()=>{
    root.style.setProperty('--p',clamp(pos/(root.scrollHeight-H))*100);
    const top=-y0(film),p=clamp(top/(film.offsetHeight-H));
    bar.classList.toggle('day',header()||p>.955&&film.offsetHeight-top>40);
    if(top<film.offsetHeight){
      const q=clamp(p/.86),t=q<.3?q/.3*(CITY-1):q<.36?CITY-1+(q-.3)/.06:CITY+(q-.36)/.64*(COUNT-1-CITY);drawFilm(t);
      const i=Math.min(Math.floor(t),COUNT-2);read.textContent=metres(dist(i)*(dist(i+1)/dist(i))**(t-i));
      beats.forEach((b,i)=>{const [s,e]=SPAN[i],inn=i?part(s,s+.05,p):1,off=part(e,e+.04,p),v=inn*(1-off);b.style.opacity=v;b.style.transform=`translateY(${(1-inn)*44-off*44}px)`;b.style.visibility=v>.01?'visible':'hidden'});
      gauge.style.opacity=1-part(.82,.86,p);
      // the screen on the wall becomes the real product
      const on=part(.85,.88,p),out=ease(part(.89,.985,p)),w0=W<=900?H*.95*1.42:1290*cover,pad=parseFloat(getComputedStyle(box).left),w1=Math.min(W-2*pad,H*.72*2.16);
      ui.style.visibility=on?'visible':'hidden';ui.style.opacity=on;ui.style.width=w1+'px';ui.style.transform=`translate(-50%,-50%) scale(${(w0/w1)**(1-out)})`;
      ui.style.borderRadius=out*10+'px';ui.style.boxShadow=`0 2rem 4rem -2.4rem rgba(11,22,34,${out*.55})`;
      stage.style.setProperty('--scrim',1-part(.75,.81,p));stage.style.setProperty('--dawn',part(.88,.95,p));
    }
    const c=y0(creed),q=part(H*.82,H*.30-creed.offsetHeight*.55,c)*words.length;
    words.forEach((w,i)=>w.style.opacity=clamp(q-i,.16,1));
    const f=y0(wrap);
    imgs.forEach((im,i)=>{const t=clamp((-(f+i*H)+H)/(2*H));im.style.transform=`scale(${1.22-.22*t})`;im.style.opacity=1-.75*part(H*.1,H,-(f+i*H))});
  };
  const tick=()=>{const d=scrollY-pos;pos+=d*.14;if(Math.abs(d)<.4)pos=scrollY;draw();raf=pos===scrollY?0:requestAnimationFrame(tick)};
  const wake=()=>{if(!raf)raf=requestAnimationFrame(tick)};
  addEventListener('scroll',wake,{passive:true});addEventListener('resize',()=>{size();draw()});
  size();draw();for(let k=0;k<4;k++)load();
}
}

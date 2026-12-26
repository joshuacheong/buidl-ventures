{
const root=document.documentElement,$=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const motion=root.classList.contains('motion'),clamp=(v,a=0,b=1)=>Math.min(Math.max(v,a),b),part=(a,b,v)=>clamp((v-a)/(b-a)),ease=t=>t*t*(3-2*t);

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
  const film=$('.film'),stage=$('.film .stage'),cv=$('.film canvas'),beats=$$('.beat'),box=$('.beats'),ui=$('.ui'),gauge=$('.gauge'),read=$('.gauge b');
  let W,H,pos=scrollY,speed=0,then=0,raf=0,flight=null;
  const metres=d=>d>=1e4?Math.round(d/1e3).toLocaleString('en')+' km':d>=1e3?(d/1e3).toFixed(1)+' km':d>=100?Math.round(d/10)*10+' m':Math.round(d)+' m';
  const size=()=>{W=innerWidth;H=stage.clientHeight;if(flight)flight.size(W,H,Math.min(devicePixelRatio||1,W>900?1.5:1.75,Math.max(1,Math.sqrt(3.4e6/(W*H)))))};
  // the flight is drawn live. It loads after the first paint, over a still of its first moment.
  const FLY=.84,stills=[];
  const fly=p=>{
    const t=clamp(p/FLY),now=performance.now(),m=flight.play(t,now/1000,now);read.textContent=metres(m);
  };
  const start=async()=>{
    try{
      const {createFlight}=await import('./flight.js?v=10');const f=await createFlight(cv,{screen:'media/petawork-front-desk.webp'});
      flight=f;size();await f.ready;f.render(clamp(pos/(film.offsetHeight-H)/FLY),performance.now()/1000);stage.classList.add('live');wake();
      await new Promise(r=>setTimeout(r,60));if(!await f.build()&&location.search!=='?live')throw 0;wake();
    }catch(e){flight=null;stage.classList.remove('live');gauge.hidden=true;film.classList.add('plain');
      // without a graphics card the same journey is told in three pictures
      for(const s of ['city','window']){const i=new Image();i.className='poster';i.alt='';i.src=`media/${s}.webp`;i.style.opacity=0;cv.before(i);stills.push(i)}size();wake()}
  };
  cv.addEventListener('webglcontextlost',()=>{flight=null;stage.classList.remove('live')});

  const creed=$('.creed p');creed.innerHTML=creed.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ');
  const words=$$('span',creed),fronts=$$('.front'),imgs=fronts.map(f=>$('img',f)),wrap=$('.fronts');
  const y0=e=>e.getBoundingClientRect().top+scrollY-pos;
  const SPAN=[[0,.075],[.125,.20],[.33,.44],[.545,.62]];
  const draw=()=>{
    root.style.setProperty('--p',clamp(pos/(root.scrollHeight-H))*100);
    const top=-y0(film),p=clamp(top/(film.offsetHeight-H));
    bar.classList.toggle('day',header()||p>.945&&film.offsetHeight-top>40);
    if(top<film.offsetHeight){
      if(flight)fly(p);
      beats.forEach((b,i)=>{const [s,e]=SPAN[i],inn=i?part(s,s+.03,p):1,off=part(e,e+.03,p),v=inn*(1-off);b.style.opacity=v;b.style.transform=`translateY(${(1-inn)*44-off*44}px)`;b.style.visibility=v>.01?'visible':'hidden'});
      stills.forEach((i,k)=>i.style.opacity=part([.22,.46][k],[.31,.54][k],p));
      gauge.style.opacity=flight?1-part(.76,.80,p):0;
      // the screen on the wall becomes the real product
      const on=part(.835,.86,p),out=ease(part(.87,.98,p)),sr=on&&flight&&flight.screenRect(),pad=parseFloat(getComputedStyle(box).left),w1=Math.min(W-2*pad,H*.72*2.16),w0=sr?sr.w:w1*1.12;
      ui.style.visibility=on?'visible':'hidden';ui.style.opacity=on;ui.style.width=w1+'px';ui.style.transform=`translate(-50%,-50%) scale(${(w0/w1)**(1-out)})`;
      ui.style.borderRadius=out*10+'px';ui.style.boxShadow=`0 2rem 4rem -2.4rem rgba(11,22,34,${out*.55})`;
      stage.style.setProperty('--scrim',1-.8*part(.62,.67,p));stage.style.setProperty('--dawn',part(.865,.94,p));
    }
    const c=y0(creed),q=part(H*.82,H*.30-creed.offsetHeight*.55,c)*words.length;
    words.forEach((w,i)=>w.style.opacity=clamp(q-i,.16,1));
    const f=y0(wrap);
    imgs.forEach((im,i)=>{const t=clamp((-(f+i*H)+H)/(2*H));im.style.transform=`scale(${1.22-.22*t})`;im.style.opacity=1-.75*part(H*.1,H,-(f+i*H))});
  };
  // keeps running while the flight is on screen, because its robots, ships and traffic move by themselves
  // the camera follows the scroll like a weight on a soft spring, at the same pace on every screen
  const tick=now=>{const dt=Math.min(.05,(now-then)/1000||.016),k=15;then=now;for(let i=0;i<4;i++){speed+=((scrollY-pos)*k*k-2*k*speed)*dt/4;pos+=speed*dt/4}if(Math.abs(scrollY-pos)<.4&&Math.abs(speed)<4){pos=scrollY;speed=0}draw();const alive=flight&&!document.hidden&&scrollY<film.offsetTop+film.offsetHeight;raf=pos===scrollY&&!alive?0:requestAnimationFrame(tick)};
  const wake=()=>{if(!raf){then=0;raf=requestAnimationFrame(tick)}};
  addEventListener('scroll',wake,{passive:true});addEventListener('resize',()=>{if(innerWidth!==W||stage.clientHeight!==H){size();draw()}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
  size();draw();requestAnimationFrame(()=>setTimeout(start));
}
}

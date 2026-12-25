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

// the dial around the horizon ring
const TICKS=120;
$('.ticks').innerHTML=Array.from({length:TICKS},(_,i)=>{const a=(i/TICKS*360-90)*Math.PI/180,r=i%10?352:366;return `<line x1="${400+344*Math.cos(a)}" y1="${400+344*Math.sin(a)}" x2="${400+r*Math.cos(a)}" y2="${400+r*Math.sin(a)}"/>`}).join('');
const ticks=$$('.ticks line');

if(motion){
  const film=$('.film'),cv=$('.film canvas'),cx=cv.getContext('2d'),beats=$$('.beat'),cue=$('.cue'),COUNT=48,frames=[];
  // coarse frames arrive first, so the scene can be scrubbed before everything has loaded
  const order=[0,...[8,4,2,1].flatMap(s=>Array.from({length:COUNT},(_,i)=>i).filter(i=>i%s===0||i===COUNT-1))].filter((v,i,a)=>a.indexOf(v)===i);
  let next=0;const load=()=>{const i=order[next++];if(i===undefined)return;const im=new Image();im.onload=()=>{im.decode().catch(()=>{}).then(()=>{frames[i]=im;shown=-1;wake();load()})};im.onerror=load;im.src=`media/ring/${String(i).padStart(2,'0')}.webp`};
  let W,H,shown=-1,pos=scrollY,raf=0;
  const paint=im=>{
    const w=im.naturalWidth,h=im.naturalHeight,tall=W/H<1.05,s=tall?Math.max(W/(w*.60),H*.5/h):Math.max(W/w,H/h),dw=w*s,dh=h*s,x=(W-dw)/2,y=tall?H*.70-dh*.76:(H-dh)*.62;
    cx.drawImage(im,x,y,dw,dh);
    if(tall){for(const [a,b] of [[y,y+dh*.22],[y+dh,y+dh*.86]]){const g=cx.createLinearGradient(0,a,0,b);g.addColorStop(0,'#030507');g.addColorStop(1,'#03050700');cx.fillStyle=g;cx.fillRect(0,Math.min(a,b)-1,W,Math.abs(b-a)+2)}}
  };
  const near=(i,d)=>{while(i>=0&&i<COUNT&&!frames[i])i+=d;return frames[i]};
  const drawFilm=t=>{
    if(Math.abs(t-shown)<.002)return;const i=Math.floor(t),a=near(i,-1),b=near(Math.min(i+1,COUNT-1),1);if(!a&&!b)return;shown=t;
    cx.globalAlpha=1;cx.fillStyle='#030507';cx.fillRect(0,0,W,H);paint(a||b);
    if(a&&b&&a!==b&&frames[i]&&t-i>.02){cx.globalAlpha=t-i;paint(b);cx.globalAlpha=1}
  };
  const size=()=>{W=innerWidth;H=$('.film .stage').clientHeight;const d=Math.min(devicePixelRatio||1,1.5);cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0);cx.imageSmoothingQuality='high';shown=-1};

  const creed=$('.creed p');creed.innerHTML=creed.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ');
  const words=$$('span',creed),fronts=$$('.front'),imgs=fronts.map(f=>$('img',f)),wrap=$('.fronts'),hor=$('.horizon'),steps=$$('.horizon li'),svg=$('.horizon svg'),last=$('.contact img'),contact=$('.contact');
  const y0=e=>e.getBoundingClientRect().top+scrollY-pos;
  const SPAN=[[0,.17],[.27,.43],[.50,.66],[.76,1.2]];
  const draw=()=>{
    root.style.setProperty('--p',clamp(pos/(root.scrollHeight-H))*100);
    const p=clamp(-y0(film)/(film.offsetHeight-H));
    if(-y0(film)<film.offsetHeight){
      drawFilm(clamp(p/.9)*(COUNT-1));
      beats.forEach((b,i)=>{const [s,e]=SPAN[i],inn=i?part(s,s+.06,p):1,off=part(e,e+.05,p);b.style.opacity=inn*(1-off);b.style.transform=`translateY(${(1-inn)*44-off*44}px)`;b.style.visibility=inn*(1-off)>.01?'visible':'hidden'});
      cue.style.opacity=1-part(.02,.08,p);
    }
    const c=y0(creed),q=part(H*.82,H*.30-creed.offsetHeight*.55,c)*words.length;
    words.forEach((w,i)=>w.style.opacity=clamp(q-i,.16,1));
    const f=y0(wrap);
    imgs.forEach((im,i)=>{const t=clamp((-(f+i*H)+H)/(2*H));im.style.transform=`scale(${1.22-.22*t})`;im.style.opacity=1-.75*part(H*.1,H,-(f+i*H))});
    const h=clamp((-y0(hor)+H*.35)/(hor.offsetHeight-H*.75));
    svg.style.setProperty('--a',h*100);svg.style.transform=`rotate(${(1-h)*-40}deg)`;
    ticks.forEach((t,i)=>t.classList.toggle('on',i<h*TICKS));steps.forEach((s,i)=>s.classList.toggle('on',h>[.12,.42,.74][i]));
    last.style.transform=`scale(${1.25-.25*part(H,0,y0(contact))})`;
  };
  const tick=()=>{const d=scrollY-pos;pos+=d*.14;if(Math.abs(d)<.4)pos=scrollY;draw();raf=pos===scrollY?0:requestAnimationFrame(tick)};
  const wake=()=>{if(!raf)raf=requestAnimationFrame(tick)};
  addEventListener('scroll',wake,{passive:true});addEventListener('resize',()=>{size();draw()});
  size();draw();for(let k=0;k<4;k++)load();
}
}

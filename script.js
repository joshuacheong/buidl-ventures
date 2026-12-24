{
const root=document.documentElement,$=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const motion=root.classList.contains('motion');
const clamp=(v,a=0,b=1)=>Math.min(Math.max(v,a),b),part=(a,b,v)=>clamp((v-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t;
const out=t=>1-(1-t)**3;

// menu
const menu=$('.menu'),pill=$('button',menu);
const setMenu=o=>{menu.classList.toggle('open',o);pill.setAttribute('aria-expanded',o)};
pill.addEventListener('click',()=>setMenu(!menu.classList.contains('open')));
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){setMenu(false);pill.focus()}});
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
  const id=a.getAttribute('href').slice(1),t=document.getElementById(id);if(!t)return;
  e.preventDefault();setMenu(false);
  window.scrollTo({top:id==='top'?0:t.getBoundingClientRect().top+scrollY,behavior:motion?'smooth':'auto'});
  t.setAttribute('tabindex','-1');t.focus({preventScroll:true});
}));

// BUIDL <-> BUILD: the crane lifts the D over while the L slides under it
const word=$('.word'),hint=$('#hint'),D=$('.D',word),L=$('.L',word),SHIFT={D:.1828,L:-.204};
let fixed=false,busy=[];
word.addEventListener('click',()=>{
  const w=parseFloat(getComputedStyle($('.set',word)).width),from=fixed?1:0,to=1-from,d=SHIFT.D*w,l=SHIFT.L*w,up=w*.13;
  fixed=!fixed;busy.forEach(a=>a.cancel());
  const x=(n,y=0,r=0)=>`translate(${n}px,${-y}px) rotate(${r}deg)`,o={duration:motion?1500:1,fill:'forwards',easing:'ease-in-out'},s=to>from?1:-1;
  D.style.animation=L.style.animation='none';
  busy=[D.animate([{transform:x(d*from)},{transform:x(d*from,up,-2*s),offset:.3},{transform:x(d*to,up,2.5*s),offset:.7},{transform:x(d*to,-w*.004),offset:.94},{transform:x(d*to)}],o),
        L.animate([{transform:x(l*from)},{transform:x(l*from),offset:.25},{transform:x(l*to),offset:.72},{transform:x(l*to)}],o)];
  word.setAttribute('aria-pressed',fixed);
  hint.textContent=fixed?'Build. That works too.':'Yes, we spell it that way. Press the letters to fix it.';
});

if(motion){
  // the word WHAT CHANGES is a window onto the city; scrolling falls through it
  const changes=$('.changes'),svg=$('.sheet'),cut=$('#cutword'),city=$('.city'),notes=$$('.notes li');
  const cases=$$('.case');let W,H,target=[0,0];
  const top=e=>{let y=0;while(e){y+=e.offsetTop;e=e.offsetParent}return y};
  const layout=()=>{
    W=innerWidth;H=$('.stage').clientHeight;
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    $$('.full',svg).forEach(r=>{r.setAttribute('width',W);r.setAttribute('height',H)});
    $('#cut').setAttribute('width',W);$('#cut').setAttribute('height',H);$('#cut').setAttribute('x',0);$('#cut').setAttribute('y',0);
    cases.forEach(e=>{e.style.position='relative';e.style.top=0});cases.forEach(e=>e._y=top(e));cases.forEach(e=>{e.style.position='';e.style.top=''});
    cut.innerHTML='';
    const lines=['WHAT','CHANGES'].map(t=>{const e=document.createElementNS('http://www.w3.org/2000/svg','text');e.textContent=t;e.setAttribute('font-size',100);e.setAttribute('letter-spacing',-2);cut.append(e);return e});
    const tallness=W<H?1.55:1.12,cap=.76*tallness,g=W*.025;let hs=lines.map(e=>Math.min(100*W*.94/e.getComputedTextLength(),H*.52/cap));
    const tall=Math.max(1,(hs[0]+hs[1])*cap/(H*.86));hs=hs.map(h=>h/tall);
    let y=(H-(hs[0]+hs[1])*cap-g)/2;
    lines.forEach((e,i)=>{y+=hs[i]*cap;e.setAttribute('font-size',hs[i]);e.setAttribute('letter-spacing',-hs[i]*.02);e.setAttribute('transform',`translate(${W/2} ${y}) scale(1 ${tallness})`);e._y=y;y+=g});
    // zoom into the solid left stem of the N in CHANGES
    const b=lines[1].getExtentOfChar(3);target=[W/2+b.x+b.width*.2,lines[1]._y-hs[1]*cap/2];
  };
  const slides=$$('[data-slide]'),cards=$$('.cards li'),giant=$('[data-drift]'),wipe=$('.wipe'),contact=$('.contact'),team=$('.team');
  let pos=scrollY,raf=0;
  const near=(y,h)=>pos+H*1.6>y&&pos-H*.6<y+h;
  const draw=()=>{
    const wide=W>800;
    for(const e of slides){const t=out(part(H*1.05,H*.45,top(e)-pos));e.style.transform=`translateX(${(1-t)*W*.45*e.dataset.slide}px)`}
    cards.forEach((e,i)=>{const t=out(part(H*1.1,H*.5,top(e)-pos-(wide?i*H*.1:0)+(wide?0:H*.05)));e.style.transform=`translateY(${(1-t)*H*.35}px) rotate(${(1-t)*[-14,9,16][i]}deg)`});
    const cy=top(changes),ch=changes.offsetHeight;
    if(near(cy,ch)){
      const p=clamp((pos-cy)/(ch-H)),z=part(.03,.44,p)**2.6,s=mix(1,34,z),k=out(part(0,.35,z));
      cut.setAttribute('transform',`translate(${mix(target[0],W/2,k)} ${mix(target[1],H/2,k)}) scale(${s}) translate(${-target[0]} ${-target[1]})`);
      svg.style.opacity=1-part(.41,.46,p);svg.style.visibility=p>.46?'hidden':'visible';
      city.style.transform=`scale(${mix(1.22,1,part(0,.5,p))})`;
      notes.forEach((n,i)=>{const a=.5+i*.12,t=out(part(a,a+.15,p)),w=Math.sin(part(a,a+.24,p)*Math.PI*3)*(1-part(a,a+.24,p))*5;n.style.transform=`translateY(${(t-1)*(H+200)}px) rotate(${w}deg)`});
    }
    giant.style.transform=`translateX(${mix(W*.35,0,out(part(H,H*.3,top(giant)-pos)))}px)`;
    cases.forEach((e,i)=>{
      const y=e._y-pos,t=out(part(H*1.05,H*.3,y));
      e.style.transform=`rotate(${(1-t)*(i%2?9:-9)}deg)`;
      $('img',e).style.transform=`translateY(${(1-t)*18}%) rotate(${(1-t)*(i%2?-14:14)}deg)`;$('b i',e).style.transform=`translateX(${mix(18,-18,part(H,-H*.2,y))}%)`;
    });
    const c=contact.getBoundingClientRect().top,q=part(H*1.22,H*.3,c);
    wipe.style.setProperty('--s',mix(.02,1,q**1.6));
    team.style.transform=`translateY(${(1-out(part(H*.75,0,c)))*60}%)`;
  };
  const tick=()=>{const d=scrollY-pos;pos+=d*.16;if(Math.abs(d)<.4)pos=scrollY;draw();raf=pos===scrollY?0:requestAnimationFrame(tick)};
  const wake=()=>{if(!raf)raf=requestAnimationFrame(tick)};
  const again=()=>{layout();draw()};
  addEventListener('scroll',wake,{passive:true});addEventListener('resize',again);addEventListener('load',again);
  again();document.fonts.load('100px "Dela Gothic One"').then(again);
  setTimeout(()=>$('.curtain').remove(),1700);
}
}

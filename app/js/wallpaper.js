/* Halftone wallpaper: fits the 1920x1080 stage to the screen and paints the theme and wallpaper pattern.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// clientWidth/Height, not innerWidth/Height: on the TV the layout viewport grows to fit overflowing content
// (innerWidth read 2400 on an S90H), which scaled the stage 1.5x past the screen edges.
const fit=()=>{const de=document.documentElement,k=Math.min((de.clientWidth||innerWidth)/1920,(de.clientHeight||innerHeight)/1080);stage.style.transform=`scale(${k}) translate(-50%,-50%)`;stage.dataset.k=k};
addEventListener('resize',fit);fit();

const now=()=>{const d=new Date();if(prev.hour!==null)d.setHours(prev.hour,d.getMinutes());return d};
const themeKey=()=>HC.resolveTheme(st.theme,now().getHours());
const wx=()=>CITIES[st.city]||CITIES.Melbourne;
let shown='';

function apply(){
  const tk=themeKey(),t=THEMES[tk],r=stage.style,mix=p=>`color-mix(in srgb,${t.ink} ${p}%,${t.paper})`;shown=tk;
  r.setProperty('--paper',t.paper);r.setProperty('--ink',t.ink);r.setProperty('--accent',t.accent);
  t.c.forEach((c,i)=>r.setProperty('--c'+(i+1),c));
  r.setProperty('--soft',mix(t.dark?68:66));r.setProperty('--rule',mix(t.dark?30:22));r.setProperty('--line',mix(18));
  r.setProperty('--card',`color-mix(in srgb,${t.paper} 82%,transparent)`);r.setProperty('--dim',`color-mix(in srgb,${t.paper} 55%,transparent)`);
  r.setProperty('--bo',t.dark?'.55':'.8');r.setProperty('--fo',t.dark?'.25':'.55');
  const [pk,rot]=HC.resolvePattern(st.pattern,wx().i,PATTERNS[st.pattern].r),P=PATTERNS[pk];
  r.setProperty('--pm',P.m(st.psize==='coarse'?14:8));r.setProperty('--rot',rot+'deg');
  $('inks').style.animation=$('scr').style.animation=st.pattern==='weather'&&pk==='lines'&&st.motion!=='still'?'rain 1.6s steps(4) infinite':'';
  $('wp').classList.toggle('smooth',pk==='none');
  $('wp').classList.toggle('still',st.motion==='still');stage.classList.toggle('eink',st.motion==='eink');
  r.setProperty('--ease',st.motion==='eink'?'steps(14,jump-none)':'ease-in-out');r.setProperty('--spd',st.motion==='eink'?'.7':'1');
  document.querySelectorAll('[data-sec]').forEach(el=>el.classList.toggle('hide',!st.show[el.dataset.sec]));
  tick();weather();
}
function flash(){if(st.motion==='still')return;const f=$('flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}

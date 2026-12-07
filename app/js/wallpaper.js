/* Halftone wallpaper: fits the 1920x1080 stage to the screen and paints the theme and wallpaper pattern.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// clientWidth/Height, not innerWidth/Height: on the TV the layout viewport grows to fit overflowing content
// (innerWidth read 2400 on an S90H), which scaled the stage 1.5x past the screen edges.
const fit=()=>{const de=document.documentElement,k=Math.min((de.clientWidth||innerWidth)/1920,(de.clientHeight||innerHeight)/1080);stage.style.transform=`scale(${k}) translate(-50%,-50%)`;stage.dataset.k=k};
addEventListener('resize',fit);fit();

const isoDate=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
/** Today's sunrise and sunset at the weather location (minutes after midnight), or null without a forecast. */
const sunToday=()=>HC.sunTimes(wx(),isoDate(new Date()));
/** The time shown, or a moment inside the previewed part of the day. */
const now=()=>{const d=new Date();if(prev.part){const m=HC.dayPartMiddle(prev.part,sunToday());d.setHours(Math.floor(m/60),m%60)}return d};
const themeKey=()=>{const d=now();return HC.resolveTheme(st.theme,d.getHours(),{minute:d.getMinutes(),sun:sunToday(),themes:st.dayThemes})};
let shown='';

function apply(){
  const tk=themeKey(),t=THEMES[tk],r=stage.style,mix=p=>`color-mix(in srgb,${t.ink} ${p}%,${t.paper})`;shown=tk;
  r.setProperty('--paper',t.paper);r.setProperty('--ink',t.ink);r.setProperty('--accent',t.accent);
  t.c.forEach((c,i)=>r.setProperty('--c'+(i+1),c));
  r.setProperty('--soft',mix(t.dark?68:66));r.setProperty('--rule',mix(t.dark?30:22));r.setProperty('--line',mix(18));
  r.setProperty('--card',`color-mix(in srgb,${t.paper} 82%,transparent)`);r.setProperty('--dim',`color-mix(in srgb,${t.paper} 55%,transparent)`);
  r.setProperty('--bo',t.dark?'.55':'.8');r.setProperty('--fo',t.dark?'.25':'.55');
  const [pk,rot,fall]=HC.resolvePattern(st.pattern,wx().i,PATTERNS[st.pattern].r,wx().isDay),P=PATTERNS[pk];
  r.setProperty('--pm',P.m(st.psize==='coarse'?14:8));r.setProperty('--rot',rot+'deg');
  $('inks').style.animation=$('scr').style.animation=fall&&st.motion!=='still'?FALL[fall]:'';$('wp').dataset.look=pk+(fall?' '+fall:'');
  $('wp').classList.toggle('smooth',pk==='none');
  $('wp').classList.toggle('still',st.motion==='still');stage.classList.toggle('eink',st.motion==='eink');
  r.setProperty('--ease',st.motion==='eink'?'steps(14,jump-none)':'ease-in-out');r.setProperty('--spd',st.motion==='eink'?'.7':'1');
  pixelShift();
  document.querySelectorAll('[data-sec]').forEach(el=>el.classList.toggle('hide',!st.show[el.dataset.sec]));
  tick();weather();
}
/** Falling motion for rain, storms and snow: the screen slides down in steps, which is cheap on the TV. */
const FALL={rain:'rain 1.6s steps(4) infinite',storm:'rain .9s steps(4) infinite',snow:'rain 6s steps(8) infinite'};
/**
 * Change the wallpaper gently when the weather turns: the inks fade out, the pattern changes, and they fade back.
 * Only opacity animates (a compositor-only change, cheap on the TV GPU); Still motion swaps at once.
 */
let fadeT;
function weatherFade(){
  const inks=$('inks');
  if(st.motion==='still'){apply();return}
  clearTimeout(fadeT);inks.style.transition='opacity .9s ease';inks.style.opacity='0';
  fadeT=setTimeout(()=>{apply();inks.style.opacity='';fadeT=setTimeout(()=>{inks.style.transition=''},950)},950);
}
function flash(){if(st.motion==='still')return;const f=$('flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}

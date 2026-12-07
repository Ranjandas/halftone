/* Halftone home: home screen: rows, clock, morning edition, session timer and weather card.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- home ----
const hue=k=>`--hi:var(--c${k%5+1})`;
const POSTER=[
  '<i style="width:170px;height:170px;border-radius:50%;background:var(--b);right:44px;top:18px"></i><i style="left:0;right:0;bottom:0;height:78px;background:var(--k)"></i>',
  '<i style="width:520px;height:90px;background:var(--b);left:-60px;top:40px;transform:rotate(-18deg)"></i><i style="width:520px;height:60px;background:var(--k);left:-20px;top:140px;transform:rotate(-18deg)"></i>',
  '<i style="width:300px;height:300px;border-radius:50%;background:var(--b);left:-70px;top:60px"></i><i style="width:180px;height:180px;border-radius:50%;background:var(--k);left:200px;top:-50px"></i>',
  '<i style="width:110px;height:110px;border-radius:50%;background:var(--b);left:40px;top:24px"></i><i style="width:110px;height:110px;border-radius:50%;background:var(--k);left:130px;top:70px"></i><i style="width:110px;height:110px;border-radius:50%;background:var(--b);left:220px;top:24px"></i>'];
function renderHome(){
  $('keyHints').innerHTML=KEYS.filter(([c])=>st.keys[c]!=='none').map(([c,,ink,n])=>`<span><i class="key" style="background:${ink}"></i>${n} ${esc(keyLabel(st.keys[c]))}</span>`).join('');
  const p=profile(store.cur);
  $('profChip').style.setProperty('--hi',`var(--c${p.ink+1})`);
  $('profChip').innerHTML=avatar(p,52)+`<span>${esc(p.name)}</span>`;
  const row=HC.rowApps(st);
  $('contH').textContent=st.row==='pinned'?'Pinned':'Recent apps';
  $('cont').closest('section').classList.toggle('hide',st.row==='off');
  $('cont').innerHTML=row.length?row.map(({name,t},k)=>{const j=Math.max(0,APPS.findIndex(a=>a[0]===name))+k;return `<button class="f glass tint rounded-[20px] p-3 w-[340px] flex flex-col gap-2.5 text-left" style="color:var(--ink);${hue(j+1)}" data-app="${esc(name)}">
    <div class="poster w-full" style="--a:var(--c${j%5+1});--b:var(--c${(j+2)%5+1});--k:var(--c${(j+3)%5+1})">${POSTER[j%POSTER.length]}<span class="t">${esc(name)}</span></div>
    <div class="flex justify-between px-1 text-[22px]"><span class="soft">${t?HC.agoText(t):'Pinned'}</span></div></button>`}).join('')
    :`<p class="soft text-[26px] m-0 py-6">${st.row==='pinned'?'Pin apps in Settings › First row.':'Apps you open from Halftone show up here.'}</p>`;
  const vis=st.order.filter(n=>!st.hidden.includes(n));
  $('apps').innerHTML=vis.map((n,j)=>{const k=APPS.findIndex(a=>a[0]===n),icon=k<0&&st.icons!=='letter'?appIcon(n):'';
    const glyph=k<0?`<span class="mark serif">${esc(HC.appInitials(n))}</span>`:`<span class="ico">${svg(APPS[k][1],40)}</span>`;
    const img=icon?`<img alt="" class="appicon ${st.icons==='printed'?'printing':''}" data-src="${esc(icon)}" onerror="this.outerHTML=this.dataset.g" data-g="${esc(glyph)}">`:'';
    return `<button class="f glass tint rounded-[22px] w-[160px] h-[124px] flex flex-col items-center justify-center gap-3 text-[24px] ${moving===n?'moving':''}" style="color:var(--ink);${hue(k<0?j:k)}" data-app="${esc(n)}" data-tile="${esc(n)}">${img||glyph}<span class="truncate max-w-[140px]">${esc(n)}</span></button>`}).join('')
   +`<button class="f glass rounded-[22px] w-[150px] h-[124px] flex flex-col items-center justify-center gap-3 text-[24px]" style="color:var(--ink)" data-act="settings"><span class="ico">${svg('gear',40)}</span><span>Settings</span></button>`;
  loadIcons();
  $('inputs').innerHTML=inputs().map((x,k)=>`<button class="f glass tint rounded-[24px] px-7 py-4 flex items-center gap-4 text-[24px]" style="color:var(--ink);${hue(k+2)}" data-input="${esc(x.key)}"><span class="ico">${svg('hdmi',34)}</span><span class="font-medium">${esc(x.label)}</span>${x.detail?`<span class="soft">${esc(x.detail)}</span>`:''}</button>`).join('')
    +`<button class="f glass rounded-[24px] px-7 py-4 flex items-center gap-4 text-[24px]" style="color:var(--ink)" data-input="all"><span class="ico">${svg('grid',34)}</span><span class="font-medium">All sources</span></button>`;
}

let sessionT0=Date.now(),lastTick=Date.now(),lastMin;
/** A new viewing session, after ambient mode. */
function resetSession(){sessionT0=Date.now()}
function tick(){
  const d=now(),h=d.getHours(),cp=HC.clockParts(d,st.h24),hh=cp.hours,m=cp.minutes,ap=cp.suffix?' '+cp.suffix:'';
  $('time').innerHTML=hh+'<span class="colon">:</span>'+m;$('ampm').textContent=cp.suffix;
  const ds=d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});$('date').textContent=ds;
  $('greet').textContent=HC.greeting(h);
  const t=Date.now();sessionT0=HC.sessionStart({start:sessionT0,lastTick,now:t});lastTick=t;
  const limit=+st.breakAfter*60,s=Math.floor((t-sessionT0)/1000)+(prev.late?(limit||7200)+900:0);
  $('sess').textContent=HC.formatDuration(s);
  const late=HC.isLongSession(s,st.wind,limit);$('sessChip').classList.toggle('late',late);$('sessLbl').textContent=late?'Time for a break?':'Watching for';
  stage.classList.toggle('warm',HC.isQuietHour(h,st.wind,+st.quietFrom,+st.quietTo));
  const doy=HC.dayOfYear(d),w=HC.wordOfTheDay(d,WORDS);
  $('edNo').textContent='Edition No. '+doy;$('wotd').textContent=w[0];$('wotdM').textContent=', '+w[1];$('cal').textContent=calLine();$('sunset').textContent=wx().sunset[0]?'Sunset '+HC.formatLocalTime(wx().sunset[0],st.h24):'';
  $('aTime').innerHTML=hh+'<span class="colon">:</span>'+m+`<span class="text-[60px] soft">${ap}</span>`;$('aDate').textContent=ds;
  if(themeKey()!==shown){flash();apply();return}
  if(lastMin!==undefined&&lastMin!==m){if(st.motion==='eink'||ambOn)flash();if(ambOn)shift()}
  lastMin=m;
}
setInterval(tick,1000);

const deg=c=>HC.temperature(c,st.unit);
const weekday=date=>{const [y,mo,d]=String(date).split('-').map(Number);return new Date(y,mo-1,d).toLocaleDateString(undefined,{weekday:'short'})};
function weather(){
  const w=wx(),has=w.t!==null,status=HC.weatherStatus({cache:wxCache,failed:wxFailed,nowMs:Date.now(),h24:st.h24});
  $('wCity').textContent=place().name;$('wStat').textContent=status.text;$('wStat').dataset.state=status.state;
  $('wIcon').innerHTML=has?svg(w.i,100):'';$('wTemp').textContent=has?deg(w.t):'–';$('wCond').textContent=has?w.c:(status.state==='none'?'No connection':'');
  $('wMeta').innerHTML=has?`<span>H ${deg(w.hi)}  L ${deg(w.lo)}</span><span>Humidity ${w.h}%</span><span>Wind ${HC.windSpeed(w.w,st.unit)}</span>`:'<span>Weather by Open-Meteo</span>';
  $('wDays').innerHTML=w.d.map(([i,hi,lo,date])=>`<div class="flex flex-col items-center gap-1 text-[22px]"><span class="soft">${weekday(date)}</span>${svg(i,36)}<span class="tnum">${deg(hi)} <span class="soft">${deg(lo)}</span></span></div>`).join('');
  $('aW').innerHTML=st.show.weather&&has?`<span style="color:var(--c3)">${svg(w.i,48)}</span>${deg(w.t)} · ${w.c} in ${place().name}`:'';
}

// ---- OLED care: every 3 minutes the home screen glides a few pixels along a small loop ----
let shiftN=0;
function pixelShift(){
  const p=st.shift?HC.pixelShift(shiftN):{x:0,y:0};
  // `translate` is separate from the transform that scrolls #home, and only moves a composited layer
  home.style.translate=p.x||p.y?`${p.x}px ${p.y}px`:'';
}
setInterval(()=>{shiftN++;pixelShift()},3*60e3);
// the app row can grow past the screen edge once apps are added, so keep the focused tile in view
$('apps').addEventListener('focusin',e=>{const row=$('apps'),t=e.target,pad=24;
  if(t.offsetLeft-pad<row.scrollLeft)row.scrollLeft=t.offsetLeft-pad;
  else if(t.offsetLeft+t.offsetWidth+pad>row.scrollLeft+row.clientWidth)row.scrollLeft=t.offsetLeft+t.offsetWidth+pad-row.clientWidth});

// ---- app icons: the TV's own logos, printed as a dot screen in the theme's ink so they sit on the paper ----
const printed=new Map();   // icon path + ink -> data URL (drawn once, then reused)
function loadIcons(){
  for(const img of $('apps').querySelectorAll('img.appicon')){
    const src=img.dataset.src;
    if(!img.classList.contains('printing')){img.src=src;continue}
    // print in the same ink as the built-in glyphs on this tile
    const probe=document.createElement('span');probe.className='ico';img.parentNode.appendChild(probe);
    const ink=getComputedStyle(probe).color||'#222';probe.remove();
    const key=src+'|'+ink;
    if(printed.has(key)){const v=printed.get(key);if(v)img.src=v;else{img.classList.add('mono');img.src=src}img.classList.remove('printing');continue}
    const pic=new Image();
    pic.onload=()=>{let url=null;try{url=printIcon(pic,ink)}catch(e){/* the TV wouldn't let us read the pixels */}
      printed.set(key,url);if(!img.isConnected)return;img.classList.remove('printing');if(url)img.src=url;else{img.classList.add('mono');img.src=src}};
    pic.onerror=()=>{if(img.isConnected)img.outerHTML=img.dataset.g};
    pic.src=src;
  }
}
/** Redraw a logo as round dots in one ink: darker parts of the logo get bigger dots, like newsprint. */
function printIcon(pic,ink){
  const N=88,cell=8,c=document.createElement('canvas');c.width=c.height=N;
  const x=c.getContext('2d');x.drawImage(pic,0,0,N,N);
  const px=x.getImageData(0,0,N,N).data;   // throws when the image is off-limits
  const lum=HC.iconDarkness(px,N,cell);
  x.clearRect(0,0,N,N);x.fillStyle=ink;
  for(let i=0;i<lum.length;i++){const r=lum[i]*cell*.72;if(r<1)continue;x.beginPath();x.arc((i%(N/cell))*cell+cell/2,Math.floor(i/(N/cell))*cell+cell/2,r,0,7);x.fill()}
  return c.toDataURL('image/png');
}

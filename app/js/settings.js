/* Halftone settings: settings panel.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- settings ----
const clockText=(mins,h24)=>{const d=new Date();d.setHours(Math.floor(((mins%1440)+1440)%1440/60),((mins%60)+60)%60);const c=HC.clockParts(d,h24);return c.hours+':'+c.minutes+(c.suffix?' '+c.suffix.toLowerCase():'')};
/** Follows the day: which theme each part of the day uses, and when each part starts today. */
function renderDayThemes(){
  const sun=sunToday(),b=HC.dayPartBounds(sun);
  $('dayNote').textContent=sun?`Times follow sunrise and sunset in ${place().name}`:'Fixed times until the weather loads';
  $('dayThemes').innerHTML=DAYPART.map(([,,label,key])=>`<div class="flex items-center justify-between gap-6 text-[26px]"><span>${label} <span class="soft text-[22px]">from ${clockText(b[key],st.h24)}</span></span><div class="flex gap-2">${
    Object.entries(THEMES).map(([k,t])=>`<button class="f seg swp rounded-[14px] w-[58px] h-[50px] flex items-center justify-center" style="background:${t.paper}" data-dpart="${key}" data-val="${k}" aria-pressed="${st.dayThemes[key]===k}" aria-label="${label}: ${t.name}" title="${t.name}"><span style="width:22px;height:22px;border-radius:50%;background:${t.c[0]};border:2px solid ${t.ink}"></span></button>`).join('')}</div></div>`).join('');
}

function renderSettings(){
  $('setFor').textContent='for '+profile(store.cur).name;
  renderProfiles();renderBackup();
  const dayBands=DAYPART.map(p=>THEMES[st.dayThemes[p[3]]]).map(t=>`<span style="flex:1;background:${t.paper}"><span style="display:block;margin:18px auto;width:34px;height:34px;border-radius:50%;background:${t.c[0]}"></span></span>`).join('');
  renderDayThemes();
  $('themes').innerHTML=`<button class="f rounded-[22px] p-3 flex flex-col gap-3 text-left ${st.theme==='auto'?'glass':''}" style="color:var(--ink)" data-theme="auto" aria-pressed="${st.theme==='auto'}"><div class="sw flex">${dayBands}</div><div class="px-2 text-[24px]">Follows the day</div></button>`
   +Object.entries(THEMES).map(([k,t])=>`<button class="f rounded-[22px] p-3 flex flex-col gap-3 text-left ${st.theme===k?'glass':''}" style="color:var(--ink);--hi:${t.c[0]}" data-theme="${k}" aria-pressed="${st.theme===k}">
    <div class="sw" style="background:${t.paper};--p:${t.paper}">${t.c.slice(0,4).map((c,i)=>`<i style="background:${c};left:${[-20,50,0,90][i]}px;top:${[-30,0,40,-20][i]}px"></i>`).join('')}<b></b><em style="color:${t.ink}">Aa</em></div>
    <div class="px-2 text-[24px]">${t.name}</div></button>`).join('');
  $('patterns').innerHTML=Object.entries(PATTERNS).map(([k,p])=>{let m=p.m(8),r=p.r;if(k==='weather'){const x=HC.resolvePattern('weather',wx().i,0,wx().isDay);m=PATTERNS[x[0]].m(8);r=x[1]}
    return `<button class="f rounded-[18px] p-2.5 flex flex-col gap-2 text-left ${st.pattern===k?'glass':''}" style="color:var(--ink)" data-pat="${k}" aria-pressed="${st.pattern===k}"><div class="pv"><i style="--pm:${m.replace(/"/g,'&quot;')};--rot:${r}deg"></i></div><span class="px-1 text-[22px]">${p.name}</span></button>`}).join('');
  $('keyset').innerHTML=KEYS.map(([c,label,ink])=>`<button class="f glass rounded-[22px] px-6 py-3 flex items-center gap-4 text-[24px]" style="color:var(--ink);--hi:${ink}" data-key="${c}"><i class="key" style="background:${ink}"></i><span class="soft">${label}</span><span class="font-medium ml-auto">${esc(keyLabel(st.keys[c]))}</span></button>`).join('');
  $('toggles').innerHTML=SECS.map(([k,n],j)=>`<button class="f glass rounded-[22px] px-6 py-3 flex justify-between items-center text-[24px] ${st.show[k]?'on':''}" style="color:var(--ink);--hi:var(--c${j%5+1})" data-tog="${k}" role="switch" aria-checked="${st.show[k]}"><span>${n}</span><span class="tg"></span></button>`).join('');
  const seg=(label,key,opts,cur=st[key],kind='pref')=>`<div class="flex items-center justify-between gap-6 text-[26px]"><span>${label}</span><div class="glass rounded-full p-1.5 flex">${opts.map(([v,l])=>`<button class="f seg rounded-full px-5 py-3 text-[23px] whitespace-nowrap" style="color:inherit" data-${kind}="${key}" data-val="${v}" aria-pressed="${String(cur)===String(v)}">${l}</button>`).join('')}</div></div>`;
  $('prefs').innerHTML=seg('Wallpaper motion','motion',[['still','Still'],['calm','Flowing'],['eink','E-ink steps']])
    +seg('Pattern size','psize',[['fine','Fine'],['coarse','Coarse']])
    +seg('Clock','h24',[['false','12-hour'],['true','24-hour']])
    +seg('Temperature','unit',[['C','°C'],['F','°F']])
    +`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Calendar line</span><button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-act="cal">${store.calendar?'Linked · Change':'Add iCal link'}</button></div>`
    +`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Weather location</span><button class="f glass rounded-full px-6 py-3 text-[23px] flex items-center gap-3" style="color:var(--ink)" data-act="place"><span class="ico">${svg('pin',28)}</span>${esc(place().name)} · Change</button></div>`
    +seg('Pixel shift (OLED care)','shift',[['true','On'],['false','Off']])
    +seg('Ambient mode after','ambient',[['off','Never'],['1','1 min'],['5','5 min'],['15','15 min']])
    +seg('Ambient mode lasts','ambFor',[['30','30 min'],['60','1 h'],['120','2 h'],['0','Always']])
    +seg('Gentle wind-down','wind',[['true','On'],['false','Off']])
    +seg('Quiet hours from','quietFrom',[['20','8 pm'],['21','9 pm'],['22','10 pm'],['23','11 pm'],['0','12 am']])
    +seg('Quiet hours until','quietTo',[['5','5 am'],['6','6 am'],['7','7 am'],['8','8 am']])
    +seg('Break reminder after','breakAfter',[['60','1 h'],['90','1½ h'],['120','2 h'],['180','3 h'],['0','Never']])
    +seg("Ask who's watching at start",'ask',[['true','Yes'],['false','No']],store.ask)
    +seg('First row','row',[['recent','Recent apps'],['pinned','Pinned apps'],['off','Hidden']])
    +(st.row==='pinned'?`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Pinned apps</span><button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-act="pins">${st.pinned.length?`${st.pinned.length} pinned · Change`:'Choose apps'}</button></div>`:'')
    +`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Apps on the home screen</span><button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-act="addApp">Add an app</button></div>`
    +seg('When an app closes','comeBack',[['true','Back to Halftone'],['false',"Samsung's home"]])
    +seg('Added app icons','icons',[['printed','Printed'],['letter','Letters'],['original','Original']])
    +`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Hidden apps</span>${st.hidden.length?`<button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-act="unhide">Show ${st.hidden.length} hidden</button>`:'<span class="soft text-[23px]">None hidden</span>'}</div>`;
  $('preview').innerHTML=seg('Time of day','part',[['live','Live'],['dawn','Dawn'],['day','Day'],['golden','Golden'],['night','Night']],prev.part||'live','prev')
    +seg('Session length','late',[['false','Live'],['true','Past the reminder']],prev.late,'prev')
    +`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Ambient mode</span><button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-act="ambient">Start now</button></div>`
    +`<div class="flex items-center justify-between gap-6 text-[26px]"><span>Profiles</span><button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-act="who">Switch profile</button></div>`;
}

/* Halftone overlays: overlays (settings, who's watching, ambient), toasts, moving and hiding tiles, opening apps.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- overlays ----
let layer='home';
const layers={home,settings:setEl,who:whoEl,amb:ambEl,place:placeEl,calp:calEl};
function show(name,focusSel){
  for(const k of ['settings','who','amb','place','calp'])layers[k].classList.toggle('off',k!==name);
  if(layer==='amb'&&name!=='amb')resetSession();
  layer=name;ambOn=name==='amb';
  home.style.visibility=name==='amb'?'hidden':'';
  if(name==='settings'){$('panel').style.transform='';$('panel').dataset.off=0;renderSettings()}
  if(name==='who')$('whoList').innerHTML=PROFILES.map(([id,n,c])=>`<button class="f rounded-[28px] p-6 flex flex-col items-center gap-5 text-[34px]" style="color:var(--ink);--hi:var(--c${c+1})" data-prof="${id}"><span class="av">${n[0]}</span><span>${n}</span></button>`).join('');
  if(name==='amb'){shift();flash()}
  if(name==='place')renderPlaces('')
  if(name==='calp'){$('calQ').value=store.calendar||'';$('calMsg').textContent=''}
  const sc=name==='home'?home:layers[name];
  (sc.querySelector(focusSel||'.f'))?.focus({preventScroll:true});
}
let ambOn=false;
function shift(){const n=HC.ambientNudge();$('ambClk').style.transform=`translate(${n.x}px,${n.y}px)`}
let tt;function toast(m,ms=1800){const e=$('toast');e.textContent=m;e.classList.remove('off');clearTimeout(tt);tt=setTimeout(()=>e.classList.add('off'),ms)}
function rerender(sel){apply();renderHome();save();renderSettings();setEl.querySelector(sel)?.focus({preventScroll:true})}
function switchProfile(id){save();store.cur=id;st=load(id);save();flash();apply();renderHome();show('home','[data-app]');toast(`Hi, ${PROFILES.find(x=>x[0]===id)[1]}`)}

// ---- weather location picker: search Open-Meteo's place names, or detect from the internet address ----
let placeResults=[];
function renderPlaces(msg){
  $('placeNow').textContent='Now: '+place().name;
  $('placeList').innerHTML=msg?`<p class="soft text-[26px] m-0 px-2">${esc(msg)}</p>`:placeResults.map((p,i)=>`<button class="f glass tint rounded-[20px] px-7 py-4 flex items-baseline gap-4 text-[28px] text-left" style="color:var(--ink);--hi:var(--c${i%5+1})" data-place="${i}"><span class="font-medium">${esc(p.name)}</span><span class="soft text-[22px]">${esc(p.detail)}</span></button>`).join('');
}
const focusFirstPlace=()=>placeEl.querySelector('[data-place]')?.focus({preventScroll:true});
async function searchPlaces(){
  const q=$('placeQ').value.trim();
  if(!q){renderPlaces('Type a town or city first.');return}
  renderPlaces('Searching…');
  try{placeResults=HC.parsePlaces(await getJSON(HC.placeSearchUrl(q)));renderPlaces(placeResults.length?'':`Nothing found for “${q}”.`);focusFirstPlace()}
  catch(e){placeResults=[];renderPlaces("Couldn't search. Check the TV's internet connection.")}
}
async function detectPlace(){
  renderPlaces('Looking up your internet address…');
  try{
    const j=await getJSON('https://ipapi.co/json/');
    if(typeof j.latitude!=='number'||typeof j.longitude!=='number')throw new Error('No location');
    placeResults=[{name:j.city||'Your area',detail:[j.region,j.country_name].filter(Boolean).join(', '),lat:j.latitude,lon:j.longitude}];
    renderPlaces('');focusFirstPlace();
  }catch(e){placeResults=[];renderPlaces("Couldn't detect a location. Search for your town instead.")}
}
function pickPlace(i){const p=placeResults[i];if(!p)return;setPlace(p);toast('Weather for '+p.name);show('settings','[data-act=place]')}

// ---- move / hide app tiles ----
let moving=null;
function startMove(n){moving=n;renderHome();home.querySelector(`[data-tile="${n}"]`)?.focus({preventScroll:true});toast('Left and right to move · Down to hide · OK to drop',2600)}
function moveStep(dir){st.order=HC.moveTile(st.order,st.hidden,moving,dir);renderHome();home.querySelector(`[data-tile="${moving}"]`)?.focus({preventScroll:true})}
function endMove(hide){const n=moving;moving=null;if(hide){st.hidden.push(n);toast(`${n} hidden. Bring it back in Settings`)}save();renderHome();
  (home.querySelector(`[data-tile="${hide?st.order.filter(x=>!st.hidden.includes(x))[0]:n}"]`)||home.querySelector('.f'))?.focus({preventScroll:true})}

// ---- opening real apps on the TV (uses Halftone's application.info and application.launch permissions) ----
let installed=null;
try{tizen.application.getAppsInfo(list=>{installed=list},()=>{installed=null})}catch(e){}
function openApp(name){
  const id=installed&&HC.findInstalledApp(name,installed);
  if(!id){toast(installed?`${name} isn't installed on this TV`:`Opening ${name}…`);return}
  toast(`Opening ${name}…`);
  try{tizen.application.launch(id,null,()=>toast(`Couldn't open ${name}`))}catch(e){toast(`Couldn't open ${name}`)}
}

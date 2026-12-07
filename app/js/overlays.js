/* Halftone overlays: overlays (settings, who's watching, ambient), toasts, moving and hiding tiles, opening apps.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- overlays ----
let layer='home';
const layers={home,settings:setEl,who:whoEl,amb:ambEl,place:placeEl,calp:calEl,ask:askEl,pin:pinEl,addapp:addEl,pins:pinsEl};
function show(name,focusSel){
  for(const k of ['settings','who','amb','place','calp','ask','pin','addapp','pins'])layers[k].classList.toggle('off',k!==name);
  const wasAmb=layer==='amb';
  if(wasAmb&&name!=='amb'){resetSession();ambientEnd()}
  layer=name;ambOn=name==='amb';
  home.style.visibility=name==='amb'?'hidden':'';
  if(name==='settings'){$('panel').style.transform='';$('panel').dataset.off=0;renderSettings()}
  if(name==='who')$('whoList').innerHTML=profiles().map(p=>`<button class="f rounded-[28px] p-6 flex flex-col items-center gap-5 text-[34px]" style="color:var(--ink);--hi:var(--c${p.ink%5+1})" data-prof="${p.id}">${avatar(p)}<span>${esc(p.name)}</span></button>`).join('');
  if(name==='amb'){shift();flash();if(!wasAmb)ambientStart()}
  if(name==='place')renderPlaces('')
  if(name==='addapp')renderAddApps();
  if(name==='pins')renderPins();
  if(name==='calp'){$('calQ').value=store.calendar||'';$('calMsg').textContent=''}
  const sc=name==='home'?home:layers[name];
  (sc.querySelector(focusSel||'.f'))?.focus({preventScroll:true});
}
let ambOn=false;

// ---- ambient mode and the TV's screensaver (OLED care) ----
// While ambient mode shows, the TV's own screensaver is held off so it doesn't cover the clock. Ambient mode dims
// after a while and, once its time is up (Settings › Ambient mode lasts), goes black and hands the screensaver
// back to the TV. webapis (Samsung's product API) is only on the TV.
const tvScreenSaver=on=>{try{const a=webapis.appcommon;a.setScreenSaver(on?a.AppCommonScreenSaverState.SCREEN_SAVER_ON:a.AppCommonScreenSaverState.SCREEN_SAVER_OFF,()=>note('screensaver',on?'on':'off'),e=>note('screensaver failed',e))}catch(e){}};
let ambT0=0,ambTick=null;
function ambientStage(){
  const now=HC.ambientStage((Date.now()-ambT0)/60000,+st.ambFor);
  if(ambEl.dataset.stage===now)return;
  ambEl.dataset.stage=now;stage.classList.toggle('sleep',now==='off');
  if(now==='off'){tvScreenSaver(true);clearInterval(ambTick);ambTick=null}
}
function ambientStart(){ambT0=Date.now();delete ambEl.dataset.stage;tvScreenSaver(false);ambientStage();clearInterval(ambTick);ambTick=setInterval(ambientStage,30000)}
// if something else takes the screen (the TV, another app), leave ambient mode so the screensaver is the TV's again
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&layer==='amb')show('home')});
function ambientEnd(){clearInterval(ambTick);ambTick=null;delete ambEl.dataset.stage;stage.classList.remove('sleep');tvScreenSaver(true)}
function shift(){const n=HC.ambientNudge();$('ambClk').style.transform=`translate(${n.x}px,${n.y}px)`}
let tt;function toast(m,ms=1800){const e=$('toast');e.textContent=m;e.classList.remove('off');clearTimeout(tt);tt=setTimeout(()=>e.classList.add('off'),ms)}
function rerender(sel){apply();renderHome();save();renderSettings();setEl.querySelector(sel)?.focus({preventScroll:true})}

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
const HAS_APPS=typeof tizen!=='undefined'&&!!tizen.application;
try{tizen.application.getAppsInfo(list=>{installed=list;renderHome()},()=>{installed=null})}catch(e){}
const SELF_ID=(()=>{try{return tizen.application.getCurrentApplication().appInfo.id}catch(e){return 'HltnLnchr0.Halftone'}})();
/** The installed apps people can add as tiles (a sample list in a browser, so the demo works). */
const catalog=()=>HC.appCatalog(HAS_APPS?installed:SAMPLE_INSTALLED,SELF_ID);
const addedApp=name=>st.added.find(a=>a.name===name);
const appIdFor=name=>addedApp(name)?.id||HC.findInstalledApp(name,HAS_APPS?installed:SAMPLE_INSTALLED);
/** The TV's own icon for an added app, when it has one. */
const appIcon=name=>{const a=addedApp(name);if(!a)return '';const c=catalog().find(x=>x.id===a.id);return c&&c.icon?c.icon:''};
function openApp(name){
  const id=addedApp(name)?.id||(installed&&HC.findInstalledApp(name,installed));
  if(!id&&installed){toast(`${name} isn't installed on this TV`);return}
  st.recent=HC.recordRecent(st.recent,name);save();
  if(layer==='home')setTimeout(renderHomeKeepFocus,400);
  if(!id){toast(`Opening ${name}…`);return}
  toast(`Opening ${name}…`);
  // the TV viewer shows whatever source was last on, so Live TV switches back to the tuner first
  const tuner=id==='org.tizen.tv-viewer'&&HAS_SOURCES&&HC.tunerSource(sources);
  if(tuner){watchSource(tuner,name);return}
  openAsChild(id,name);
}

/** Re-render the home rows, keeping focus on the same app (the recent row reorders when an app opens). */
function renderHomeKeepFocus(){const a=document.activeElement,sel=a&&a.dataset&&a.dataset.tile?`[data-tile="${a.dataset.tile}"]`:a&&a.dataset&&a.dataset.app?`[data-app="${a.dataset.app}"]`:null;renderHome();if(sel)(home.querySelector(sel)||home.querySelector('[data-app]'))?.focus({preventScroll:true})}

// ---- choosing pinned apps ----
function renderPins(){
  const names=st.order.filter(n=>!st.hidden.includes(n));
  $('pinList').innerHTML=names.map((n,i)=>`<button class="f glass seg rounded-[20px] px-6 py-4 flex items-center justify-between gap-4 text-[26px] text-left" style="color:var(--ink);--hi:var(--c${i%5+1})" data-pinapp="${esc(n)}" aria-pressed="${st.pinned.includes(n)}"><span>${esc(n)}</span><span class="soft text-[22px]">${st.pinned.includes(n)?'Pinned':''}</span></button>`).join('');
}
function togglePin(n){
  st.pinned=st.pinned.includes(n)?st.pinned.filter(x=>x!==n):[...st.pinned,n];save();renderHome();renderPins();
  pinsEl.querySelector(`[data-pinapp="${CSS.escape(n)}"]`)?.focus({preventScroll:true});
}

// ---- adding an installed app as a tile ----
let addChoices=[];
function renderAddApps(){
  addChoices=HC.addableApps(catalog(),st.order,appIdFor);
  $('addList').innerHTML=addChoices.length?addChoices.map((a,i)=>`<button class="f glass tint rounded-[20px] px-6 py-4 flex items-center gap-4 text-[26px] text-left" style="color:var(--ink);--hi:var(--c${i%5+1})" data-addapp="${i}">${a.icon?`<img src="${esc(a.icon)}" alt="" class="w-[44px] h-[44px] rounded-[10px] object-contain" onerror="this.remove()">`:''}<span>${esc(a.name)}</span></button>`).join('')
    :`<p class="soft text-[26px] m-0 px-2 col-span-4">${installed===null&&HAS_APPS?"Couldn't read this TV's apps.":'Every installed app is on your row already.'}</p>`;
}
$('addList').addEventListener('focusin',e=>e.target.scrollIntoView({block:'nearest'}));
function addApp(i){
  const a=addChoices[i];if(!a)return;
  st.added=[...st.added,{id:a.id,name:a.name}];st.order=[...st.order,a.name];
  save();renderHome();toast(`${a.name} added to your apps`);
  renderAddApps();(addEl.querySelector(`[data-addapp="${Math.min(i,addChoices.length-1)}"]`)||addEl.querySelector('[data-act=addClose]'))?.focus({preventScroll:true});
}

// ---- inputs: switch the TV to a connected source ----
// tvwindow.setSource changes the TV's main source; the TV's own viewer then shows it full screen,
// with the remote going to the device (HDMI-CEC) as usual.
let sources=null;
const HAS_SOURCES=typeof tizen!=='undefined'&&!!tizen.systeminfo&&!!tizen.tvwindow;
try{tizen.systeminfo.getPropertyValue('VIDEOSOURCE',v=>{sources=v;renderHome()},()=>{sources=null})}catch(e){}
const inputs=()=>HC.inputList(HAS_SOURCES?sources:SAMPLE_SOURCES);
/** Tell the diagnostics build (if any) what happened, since failure callbacks never reach window.onerror. */
const note=(what,detail)=>{try{dispatchEvent(new CustomEvent('halftone:note',{detail:{what,detail:String(detail&&(detail.name?detail.name+': '+detail.message:detail)||'')}}))}catch(e){}};
/** Send Halftone to the background, so the app or source it just opened is what's on screen. */
const hideSelf=()=>{try{tizen.application.getCurrentApplication().hide()}catch(e){note('hide failed',e)}};
function launchId(id,label,then){
  try{tizen.application.launch(id,()=>{note('launched',id);then&&then()},e=>{note('launch failed '+id,e);toast(`Couldn't open ${label}`)})}
  catch(e){note('launch threw '+id,e);toast(`Couldn't open ${label}`)}
}
function openInput(key){
  // the Source menu opens over the current picture, so step aside for it too
  const x=inputs().find(i=>i.key===key);if(!x)return;
  toast(`Switching to ${x.label}…`);
  if(!HAS_SOURCES)return;
  // the TV's viewer is always running underneath; set its source, open it, then step aside so it shows
  watchSource(x.source,x.label);
}
/** Set the TV viewer's source, open the viewer, then step aside so it shows. */
function watchSource(source,label){
  const watch=()=>launchId('org.tizen.tv-viewer',label,hideSelf);
  try{tizen.tvwindow.setSource(source,()=>{note('source set',label);watch()},e=>{note('setSource failed',e);watch()},'MAIN')}
  catch(e){note('setSource threw',e);watch()}
}

// ---- coming back to Halftone when an app closes ----
// Samsung sends Back/Exit in any app to its own home, and tells other apps nothing (a GROUP launch and
// addAppStatusChangeListener were both tried on the S90H and ignored). Halftone keeps running while hidden,
// so it checks every second whether the app it opened is still running, and comes back once it has closed.
// Apps the TV keeps resident (YouTube, Netflix, Prime Video) never leave the list, so they can't be followed.
let childApp=null,childPoll=null;
function stopChildPoll(){clearInterval(childPoll);childPoll=null;childApp=null}
function openAsChild(id,label){
  if(!st.comeBack){launchId(id,label);return}
  // an app that's already running before it opens is one the TV keeps resident: it never leaves the list, so don't follow it
  try{tizen.application.getAppsContext(list=>{const resident=list.some(c=>c.appId===id);launchId(id,label,resident?null:()=>watchChild(id))},()=>launchId(id,label))}
  catch(e){launchId(id,label)}
}
function watchChild(id){
  stopChildPoll();childApp=id;let checks=0,seen=false,last='';
  childPoll=setInterval(()=>{
    if(++checks>4*3600){stopChildPoll();return}
    try{tizen.application.getAppsContext(list=>{
      if(childApp!==id)return;
      // for the diagnostics build: report the running list whenever it changes (looking for a sign of leaving resident apps)
      const ids=list.map(c=>c.appId+':'+c.id).join(' ');if(ids!==last){last=ids;note('contexts',ids)}
      if(list.some(c=>c.appId===id)){seen=true;return}
      if(seen&&document.visibilityState==='hidden'){stopChildPoll();note('returning',id);launchId(SELF_ID,'Halftone')}
    },e=>{note('contexts failed',e);stopChildPoll()})}catch(e){note('contexts threw',e);stopChildPoll()}
  },1000);
}
// back on screen some other way (Smart Hub, the apps row): stop following
addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&childPoll)stopChildPoll()});

/* Halftone input: clicks, D-pad spatial navigation, scrolling and remote keys.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- clicks ----
function act(b){
  const d=b.dataset;
  if(d.tile&&moving)return endMove(false);
  if(d.app)openApp(d.app);
  else if(d.input)openInput(d.input);
  else if(d.act==='settings')openSettings();
  else if(d.pact)profileAction(d.pact,d.pid);
  else if(d.bact)backupAction(d.bact);
  else if(d.act==='askSave')submitAsk();
  else if(d.act==='askCancel')cancelAsk();
  else if(d.digit)pinDigit(d.digit);
  else if(d.act==='pinBack')pinBackspace();
  else if(d.act==='pinCancel')cancelPin();
  else if(d.act==='close')show('home','[data-act=settings]');
  else if(d.act==='who')show('who',`[data-prof=${store.cur}]`);
  else if(d.act==='ambient')show('amb');
  else if(d.act==='place'){placeResults=[];$('placeQ').value='';show('place','#placeQ')}
  else if(d.act==='placeSearch')searchPlaces();
  else if(d.act==='placeDetect')detectPlace();
  else if(d.act==='placeClose')show('settings','[data-act=place]');
  else if(d.place)pickPlace(+d.place);
  else if(d.act==='cal')show('calp','#calQ');
  else if(d.act==='addApp')show('addapp');
  else if(d.act==='addClose')show('settings','[data-act=addApp]');
  else if(d.addapp)addApp(+d.addapp);
  else if(d.act==='pins')show('pins');
  else if(d.act==='pinsClose')show('settings','[data-act=pins]');
  else if(d.pinapp)togglePin(d.pinapp);
  else if(d.act==='calSave')saveCalendar();
  else if(d.act==='calRemove'){setCalendar('');toast('Calendar line removed');show('settings','[data-act=cal]')}
  else if(d.act==='calCancel')show('settings','[data-act=cal]');
  else if(d.act==='unhide'){st.hidden=[];rerender('[data-pref=motion]')}
  else if(d.act==='reset'){st=defaultsFor(store.cur);flash();rerender('[data-act=reset]')}
  else if(d.prof)switchProfile(d.prof);
  else if(d.pat){st.pattern=d.pat;flash();rerender(`[data-pat=${d.pat}]`)}
  else if(d.dpart){st.dayThemes={...st.dayThemes,[d.dpart]:d.val};if(st.theme!=='auto')st.theme='auto';flash();rerender(`[data-dpart=${d.dpart}][data-val=${d.val}]`)}
  else if(d.theme){st.theme=d.theme;flash();rerender(`[data-theme=${d.theme}]`)}
  else if(d.tog){st.show[d.tog]=!st.show[d.tog];rerender(`[data-tog=${d.tog}]`)}
  else if(d.key){const choices=HC.keyChoices(KNOWN.apps);st.keys={...st.keys,[d.key]:HC.cycle(choices,st.keys[d.key])};rerender(`[data-key=${d.key}]`)}
  else if(d.pref){const k=d.pref,v=d.val;if(k==='ask')store.ask=v==='true';else st[k]=(k==='h24'||k==='wind'||k==='shift'||k==='comeBack')?v==='true':v;rerender(`[data-pref=${k}][data-val="${v}"]`)}
  else if(d.prev){const k=d.prev,v=d.val;if(k==='part')prev.part=v==='live'?null:v;else prev.late=v==='true';rerender(`[data-prev=${k}][data-val="${v}"]`)}
}
stage.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;b.focus({preventScroll:true});act(b)});
// hovering moves focus, except away from a text field someone is typing in
stage.addEventListener('mouseover',e=>{const b=e.target.closest('.f');if(b&&!moving&&document.activeElement!==b&&document.activeElement?.tagName!=='INPUT')b.focus({preventScroll:true})});

function saveCalendar(){
  const raw=$('calQ').value.trim();
  if(!raw){setCalendar('');show('settings','[data-act=cal]');return}
  const url=HC.calendarUrl(raw);
  if(!url){$('calMsg').textContent='That doesn\'t look like a web link. It should start with https:// or webcal://';return}
  setCalendar(url);toast('Calendar line saved');show('settings','[data-act=cal]');
}

// ---- spatial navigation + keep focus in view ----
// the stage never scrolls natively (rows scroll by transform); typing in a field would otherwise scroll it
const pinStage=()=>{if(stage.scrollTop||stage.scrollLeft){stage.scrollTop=0;stage.scrollLeft=0}};
for(const ev of ['scroll','input','focusin','keyup'])stage.addEventListener(ev,()=>requestAnimationFrame(pinStage));
const focusables=()=>[...layers[layer].querySelectorAll('.f')].filter(el=>el.offsetParent!==null);
function move(dir){
  const all=focusables(),cur=document.activeElement;
  if(!all.includes(cur)){all[0]?.focus({preventScroll:true});return}
  const boxes=all.map(el=>el.getBoundingClientRect()),i=HC.pickNext(boxes[all.indexOf(cur)],boxes,dir);
  if(i>=0)all[i].focus({preventScroll:true});
}
stage.addEventListener('focusin',e=>{
  const sc=e.target.closest('[data-scroll]');if(!sc)return;const k=+stage.dataset.k||1,base=+sc.dataset.base,M=90;
  const er=e.target.getBoundingClientRect(),sr=sc.getBoundingClientRect(),top=(er.top-sr.top)/k,bot=top+er.height/k;
  const off=HC.scrollOffset({top,bottom:bot,base,offset:+(sc.dataset.off||0),margin:M});
  sc.dataset.off=off;sc.style.transform=off?`translateY(${-off}px)`:'';
});

/** Do what a colour button is set to (Settings › Colour buttons). */
function colourKey(action){
  if(action==='theme'){st.theme=HC.cycle(['auto',...KNOWN.themes],st.theme);save();flash();apply();toast('Theme: '+(st.theme==='auto'?'Follows the day':THEMES[st.theme].name))}
  else if(action==='pattern'){st.pattern=HC.cycle(KNOWN.patterns,st.pattern);save();flash();apply();toast('Pattern: '+PATTERNS[st.pattern].name)}
  else if(action==='motion'){st.motion=HC.cycle(['still','calm','eink'],st.motion);save();flash();apply();toast('Motion: '+{still:'Still',calm:'Flowing',eink:'E-ink steps'}[st.motion])}
  else if(action==='ambient')show('amb');
  else if(action==='profiles')show('who',`[data-prof=${store.cur}]`);
  else if(action==='settings')layer==='settings'?show('home','[data-act=settings]'):openSettings();
  else if(action&&action.startsWith('app:'))openApp(action.slice(4));
}

// ---- remote keys (keyboard stand-ins: arrows, Enter, Esc, S, M, 1-4) ----
let holdT=null,held=false,idleT;
function idle(){clearTimeout(idleT);if(st.ambient!=='off'&&layer==='home')idleT=setTimeout(()=>show('amb'),+st.ambient*60000)}
document.addEventListener('keydown',e=>{
  idle();const k=e.key,c=e.keyCode,a=HC.remoteAction(k,c),dir=a&&a.type==='move'?a.dir:null;
  if(layer==='amb'){e.preventDefault();show('home');return}
  // the PIN pad: number keys type digits, Back cancels
  if(layer==='pin'){
    if(/^[0-9]$/.test(k)){e.preventDefault();pinDigit(k);return}
    if(k==='Backspace'){e.preventDefault();pinBackspace();return}
    if(k==='Escape'||c===10009){e.preventDefault();cancelPin();return}
  }
  if(layer==='ask'&&(k==='Escape'||c===10009)){e.preventDefault();cancelAsk();return}
  // typing in a text field (the TV shows its on-screen keyboard): leave keys to the field, except
  // OK or the keyboard's Done (65376) to search, Up and Down to leave it, Right at the end of the text, and Back
  const field=e.target&&e.target.tagName==='INPUT'?e.target:null;
  if(field){
    if(k==='Enter'||c===65376){e.preventDefault();field.id==='calQ'?saveCalendar():field.id==='askQ'?submitAsk():searchPlaces();return}
    const atEnd=field.selectionStart===field.value.length;
    if(!(dir==='u'||dir==='d'||(dir==='r'&&atEnd)||k==='Escape'||c===10009))return;
  }
  if(moving){e.preventDefault();if(dir==='l'||dir==='r')moveStep(dir);else if(dir==='d')endMove(true);else if(k==='Enter'||k==='Escape'||c===10009||k==='m'||k==='M')endMove(false);return}
  if(dir){e.preventDefault();move(dir);return}
  const cur=document.activeElement;
  if(k==='Enter'||k===' '){e.preventDefault();if(e.repeat)return;held=false;
    if(cur?.dataset?.tile){holdT=setTimeout(()=>{held=true;holdT=null;startMove(cur.dataset.tile)},550)}else if(cur?.closest?.('#stage'))act(cur);return}
  if((k==='m'||k==='M')&&cur?.dataset?.tile){e.preventDefault();startMove(cur.dataset.tile);return}
  if(k==='Escape'||k==='Backspace'||c===10009){e.preventDefault();if(layer==='place')show('settings','[data-act=place]');else if(layer==='calp')show('settings','[data-act=cal]');else if(layer==='addapp')show('settings','[data-act=addApp]');else if(layer==='pins')show('settings','[data-act=pins]');else if(layer!=='home')show('home','[data-act=settings]');return}
  if(k==='s'||k==='S'||c===10133){e.preventDefault();layer==='settings'?show('home','[data-act=settings]'):openSettings();return}
  if(!a)return;
  if(HC.COLOURS.includes(a.type))colourKey(st.keys[a.type]);
});
document.addEventListener('keyup',e=>{if((e.key==='Enter'||e.key===' ')&&holdT){clearTimeout(holdT);holdT=null;if(!held)act(document.activeElement)}});
try{tizen.tvinputdevice.registerKeyBatch(['ColorF0Red','ColorF1Green','ColorF2Yellow','ColorF3Blue'])}catch(e){}

/* Halftone profiles: names, pictures and colours, adding and removing, and the optional PIN to leave Kids.
   Also the two small prompts they need: a text prompt (askText) and an on-screen PIN pad (askPin).
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
/** A profile's round picture: its initial, or one of the AVATARS icons, in its own ink. */
function avatar(p,size=150){
  const inner=p.avatar&&p.avatar!=='letter'&&IC[p.avatar]?svg(p.avatar,Math.round(size*.5)):esc((p.name||'?')[0].toUpperCase());
  return `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size*.48)}px;--hi:var(--c${p.ink%5+1})">${inner}</span>`;
}

// ---- switching, guarded by the Kids PIN ----
function switchProfile(id){
  const from=profile(store.cur),to=profile(id);
  if(HC.needsPin(from,to,store.pin))return askPin({title:`PIN to leave ${from.name}`,check:pin=>pin===store.pin,done:()=>doSwitch(id),back:()=>show('who',`[data-prof=${id}]`)});
  doSwitch(id);
}
function doSwitch(id){save();store.cur=id;st=load(id);save();flash();apply();renderHome();show('home','[data-app]');toast(`Hi, ${profile(id).name}`)}
/** Settings are locked behind the PIN while a Kids profile is on. */
function openSettings(focusSel='[data-theme][aria-pressed=true]'){
  if(HC.needsPin(profile(store.cur),null,store.pin))return askPin({title:'PIN to open settings',check:pin=>pin===store.pin,done:()=>show('settings',focusSel),back:()=>show('home','[data-act=settings]')});
  show('settings',focusSel);
}

// ---- the Profiles section in settings ----
const small='f glass rounded-full px-5 py-2.5 text-[22px]';
function renderProfiles(){
  const list=profiles(),cur=store.cur;
  $('profRows').innerHTML=list.map(p=>`<div class="flex items-center gap-5 text-[26px]" data-row="${p.id}">${avatar(p,64)}
    <span class="font-medium min-w-[220px]">${esc(p.name)}${p.kids&&p.name!=='Kids'?' <span class="soft text-[22px]">· Kids</span>':''}${p.id===cur?' <span class="soft text-[22px]">· on now</span>':''}</span>
    <div class="flex gap-3 ml-auto">
      <button class="${small}" style="color:var(--ink)" data-pact="rename" data-pid="${p.id}">Rename</button>
      <button class="${small}" style="color:var(--ink)" data-pact="avatar" data-pid="${p.id}">Picture</button>
      <button class="${small}" style="color:var(--ink);--hi:var(--c${(p.ink+1)%5+1})" data-pact="ink" data-pid="${p.id}">Colour</button>
      ${HC.canToggleKids(list,p.id)?`<button class="${small}" style="color:var(--ink)" data-pact="kids" data-pid="${p.id}">${p.kids?'Not Kids':'Make Kids'}</button>`:''}
      ${HC.canRemoveProfile(list,p.id,cur)?`<button class="${small}" style="color:var(--ink)" data-pact="remove" data-pid="${p.id}">Remove</button>`:''}
    </div></div>`).join('');
  $('profMore').innerHTML=(list.length<HC.MAX_PROFILES?`<button class="${small}" style="color:var(--ink)" data-pact="add">Add a profile</button>`:'')
    +`<button class="${small}" style="color:var(--ink)" data-pact="pin">${HC.validPin(store.pin)?'Change Kids PIN':'Set a Kids PIN'}</button>`
    +(HC.validPin(store.pin)?`<button class="${small}" style="color:var(--ink)" data-pact="nopin">Remove PIN</button>`:'')
    +`<span class="soft text-[22px] self-center ml-3">${HC.validPin(store.pin)?'Leaving a Kids profile, or opening settings in one, needs the PIN.':'With a PIN, Kids can\'t switch profile or open settings on their own.'}</span>`;
}
const backToProfiles=sel=>()=>show('settings',sel||'[data-pact=add],[data-pact=pin]');
function profileAction(act,id){
  const list=profiles(),p=list.find(x=>x.id===id),again=`[data-pact=${act}][data-pid="${id}"]`;
  const changed=sel=>{writeStore();renderHome();show('settings',sel)};
  if(act==='rename')askText({title:'Rename profile',value:p.name,placeholder:'Name',back:backToProfiles(again),save:v=>{const n=HC.cleanName(v);if(!n)return 'Type a name first.';p.name=n;changed(again)}});
  else if(act==='avatar'){p.avatar=HC.cycle(HC.AVATARS,p.avatar||'letter');changed(again)}
  else if(act==='ink'){p.ink=(p.ink+1)%5;changed(again)}
  else if(act==='kids'&&HC.canToggleKids(list,id)){p.kids=!p.kids;if(id===store.cur){st=load(id);apply()}changed(`[data-pact=kids][data-pid="${id}"]`)}
  else if(act==='remove'&&HC.canRemoveProfile(list,id,store.cur)){list.splice(list.indexOf(p),1);delete store.data[id];toast(`${p.name} removed`);changed('[data-pact=add],[data-pact=pin]')}
  else if(act==='add'&&list.length<HC.MAX_PROFILES)askText({title:'New profile',value:'',placeholder:'Name',back:backToProfiles(),save:v=>{const n=HC.cleanName(v);if(!n)return 'Type a name first.';const np={id:HC.newProfileId(list),name:n,ink:list.length%5};list.push(np);changed(`[data-pact=rename][data-pid="${np.id}"]`)}});
  else if(act==='pin')askPin({title:'Choose a 4-digit PIN',back:backToProfiles(),check:()=>true,done:first=>askPin({title:'Enter it again',back:backToProfiles(),check:pin=>pin===first,wrong:"That didn't match. Try again.",done:()=>{store.pin=first;toast('Kids PIN set');changed('[data-pact=pin]')}})});
  else if(act==='nopin'){delete store.pin;toast('Kids PIN removed');changed('[data-pact=pin]')}
}

// ---- text prompt ----
let asking=null;
function askText(o){
  asking=o;$('askTitle').textContent=o.title;$('askQ').value=o.value||'';$('askQ').placeholder=o.placeholder||'';$('askMsg').textContent='';
  show('ask','#askQ');
}
function submitAsk(){if(!asking)return;const err=asking.save($('askQ').value);if(err)$('askMsg').textContent=err;else asking=null}
function cancelAsk(){const o=asking;asking=null;o&&o.back?o.back():show('settings')}

// ---- PIN pad (the remote has no number keys, so OK on the on-screen digits; number keys work too) ----
let pinAsk=null,pinDigits='';
function askPin(o){pinAsk=o;pinDigits='';$('pinTitle').textContent=o.title;$('pinMsg').textContent='';renderPinDots();show('pin','[data-digit="1"]')}
function renderPinDots(){$('pinDots').innerHTML=[0,1,2,3].map(i=>`<span class="pd ${i<pinDigits.length?'on':''}"></span>`).join('')}
function pinDigit(d){
  if(!pinAsk||pinDigits.length>=4)return;
  pinDigits+=d;renderPinDots();
  if(pinDigits.length<4)return;
  const o=pinAsk,pin=pinDigits;
  if(o.check(pin)){pinAsk=null;o.done(pin)}
  else{pinDigits='';renderPinDots();$('pinMsg').textContent=o.wrong||'Wrong PIN. Try again.'}
}
function pinBackspace(){pinDigits=pinDigits.slice(0,-1);renderPinDots()}
function cancelPin(){const o=pinAsk;pinAsk=null;o&&o.back?o.back():show('home','[data-app]')}

/* Halftone backup: export every setting to a file and load it back, on this TV or another.
   On a TV: a USB drive (tizen.filesystem, needs the filesystem.read and filesystem.write permissions).
   In a browser: download and choose a file. Anywhere: load from a web link (such as a raw GitHub gist).
   Loading replaces all settings, so it asks for a second OK first.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
const HAS_FS=typeof tizen!=='undefined'&&tizen.filesystem&&typeof tizen.filesystem.listStorages==='function';

/** Mounted USB drives (their virtual roots, such as "removable_sda1"). */
function usbDrives(){
  return new Promise((res,rej)=>{try{tizen.filesystem.listStorages(list=>res(list.filter(s=>s.type==='EXTERNAL'&&s.state==='MOUNTED').map(s=>s.label)),rej)}catch(e){rej(e)}});
}
async function saveToUsb(){
  try{
    const [drive]=await usbDrives();if(!drive)return toast('Plug in a USB drive first',2600);
    const fh=tizen.filesystem.openFile(`${drive}/${HC.BACKUP_FILE}`,'w');fh.writeString(HC.exportSettings(store));fh.close();
    toast(`Saved ${HC.BACKUP_FILE} to the USB drive`,2600);
  }catch(e){toast("Couldn't write to the USB drive",2600)}
}
async function loadFromUsb(){
  try{
    const drives=await usbDrives();if(!drives.length)return toast('Plug in a USB drive first',2600);
    for(const d of drives){
      let text=null;
      try{const fh=tizen.filesystem.openFile(`${d}/${HC.BACKUP_FILE}`,'r');text=fh.readString();fh.close()}catch(e){}
      if(text!==null)return applyBackup(text);
    }
    toast(`No ${HC.BACKUP_FILE} on the USB drive`,2600);
  }catch(e){toast("Couldn't read the USB drive",2600)}
}
function downloadBackup(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([HC.exportSettings(store)],{type:'application/json'}));a.download=HC.BACKUP_FILE;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast('Downloaded '+HC.BACKUP_FILE);
}
function chooseBackupFile(){
  const i=document.createElement('input');i.type='file';i.accept='.json,application/json';
  i.onchange=()=>{const f=i.files&&i.files[0];if(f)f.text().then(applyBackup)};
  i.click();
}
function loadFromLink(){
  askText({title:'Load from a web link',value:'',placeholder:'https://…/halftone-settings.json',back:()=>show('settings','[data-bact=link]'),save:v=>{
    const url=HC.calendarUrl(v);if(!url)return 'That doesn\'t look like a web link.';
    fetch(url).then(r=>{if(!r.ok)throw new Error();return r.text()}).then(applyBackup).catch(()=>{$('askMsg').textContent="Couldn't download that link."});
    return 'Loading…';
  }});
}

/** Replace every setting with a backup's, then start again from its current profile. */
function applyBackup(text){
  let next;
  try{next=HC.importSettings(text,defaultsFor)}catch(e){toast(e.message,3000);return}
  if(!Array.isArray(next.profiles)||!next.profiles.length)next.profiles=HC.DEFAULT_PROFILES();
  store=next;profileList=store.profiles;
  if(!profiles().some(p=>p.id===store.cur))store.cur=profiles()[0].id;
  st=load(store.cur);writeStore();
  wxCache=null;wxFailed=false;calCache=null;
  apply();renderHome();show('settings','[data-bact]');
  refreshWeather(true);refreshCalendar(true);
  toast(`Settings loaded: ${profiles().length} profiles`,2600);
}

// ---- the Back up and restore section in settings ----
let armed=null,armT;
function renderBackup(){
  const b=(k,label)=>`<button class="f glass rounded-full px-6 py-3 text-[23px]" style="color:var(--ink)" data-bact="${k}">${armed===k?'Press OK again to replace all settings':label}</button>`;
  $('backup').innerHTML=(HAS_FS?b('usbSave','Save to USB drive')+b('usbLoad','Load from USB drive'):'')
    +(!ON_TV?b('download','Download a backup file')+b('file','Load a backup file'):'')
    +b('link','Load from a web link');
}
function backupAction(k){
  const replaces=k==='usbLoad'||k==='file';
  if(replaces&&armed!==k){armed=k;clearTimeout(armT);armT=setTimeout(()=>{armed=null;if(layer==='settings')renderBackup()},4000);renderBackup();setEl.querySelector(`[data-bact=${k}]`)?.focus({preventScroll:true});return}
  armed=null;renderBackup();setEl.querySelector(`[data-bact=${k}]`)?.focus({preventScroll:true});
  if(k==='usbSave')saveToUsb();else if(k==='usbLoad')loadFromUsb();else if(k==='download')downloadBackup();else if(k==='file')chooseBackupFile();else if(k==='link')loadFromLink();
}

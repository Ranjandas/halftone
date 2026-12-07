/* Halftone storage: settings per profile, saved in localStorage (the web app's own storage on the TV).
   Only settings that differ from the defaults are saved, with a version (see HC.loadStore for migrations).
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- profiles + settings, saved per profile ----
const DEF=()=>({theme:'auto',motion:'calm',pattern:'dots',psize:'fine',h24:false,unit:'C',dayThemes:{...HC.DAY_THEMES},ambient:'5',ambFor:'60',shift:true,keys:{...HC.DEFAULT_KEYS},wind:true,quietFrom:'22',quietTo:'5',breakAfter:'120',order:APPS.map(a=>a[0]),hidden:[],added:[],icons:'printed',row:'recent',comeBack:true,pinned:[],recent:[],show:Object.fromEntries(SECS.map(s=>[s[0],true]))});
const KIDS=()=>({...DEF(),theme:'riso',pattern:'ripple',hidden:['Browser','Plex','Live TV'],show:{...DEF().show,weather:false,inputs:false,edition:false}});
const KNOWN={themes:Object.keys(THEMES),patterns:Object.keys(PATTERNS),apps:APPS.map(a=>a[0])};
// profiles live in store.profiles (changed in place, so this reference stays current)
let profileList=null;
const profiles=()=>profileList||HC.DEFAULT_PROFILES();
const profile=id=>profiles().find(p=>p.id===id)||profiles()[0];
const defaultsFor=id=>profile(id).kids?KIDS():DEF();
const readRaw=()=>{const r={};for(const k of [HC.STORAGE_KEY,...HC.LEGACY_KEYS]){try{r[k]=localStorage.getItem(k)}catch(e){r[k]=null}}return r};
const writeStore=()=>{try{localStorage.setItem(HC.STORAGE_KEY,JSON.stringify(store))}catch(e){}};
let {store,migrated}=HC.loadStore(readRaw(),defaultsFor);
if(!Array.isArray(store.profiles)||!store.profiles.length)store.profiles=HC.DEFAULT_PROFILES();
profileList=store.profiles;
if(!profiles().some(p=>p.id===store.cur))store.cur=profiles()[0].id;
if(migrated){writeStore();try{HC.LEGACY_KEYS.forEach(k=>localStorage.removeItem(k))}catch(e){}}
const load=id=>{const s=HC.mergeSettings(defaultsFor(id),store.data[id],KNOWN);s.keys=HC.keyMap(s.keys,KNOWN.apps);return s};
let st=load(store.cur);
const save=()=>{store.data[store.cur]=HC.settingsDiff(defaultsFor(store.cur),st);writeStore()};
const prev={part:null,late:false};   // preview overrides, never saved

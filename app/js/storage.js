/* Halftone storage: settings per profile, saved in localStorage.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
// ---- profiles + settings, saved per profile ----
const DEF=()=>({theme:'auto',motion:'calm',pattern:'dots',psize:'fine',h24:false,unit:'C',city:'Melbourne',ambient:'5',wind:true,order:APPS.map(a=>a[0]),hidden:[],show:Object.fromEntries(SECS.map(s=>[s[0],true]))});
const KIDS=()=>({...DEF(),theme:'riso',pattern:'ripple',hidden:['Browser','Plex','Live TV'],show:{...DEF().show,weather:false,inputs:false,edition:false}});
let store={cur:'you',ask:false,data:{}};
try{const v=JSON.parse(localStorage.getItem('tvl.v4')||'null');if(v)store={...store,...v};else{const o=JSON.parse(localStorage.getItem('tvl.settings')||'null');if(o)store.data.you=o}}catch(e){}
const KNOWN={themes:Object.keys(THEMES),patterns:Object.keys(PATTERNS),apps:APPS.map(a=>a[0])};
const load=id=>HC.mergeSettings(id==='kids'?KIDS():DEF(),store.data[id],KNOWN);
let st=load(store.cur);
const save=()=>{store.data[store.cur]=st;try{localStorage.setItem('tvl.v4',JSON.stringify(store))}catch(e){}};
const prev={hour:null,late:false};   // preview overrides, never saved

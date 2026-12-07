/* Halftone weather: live conditions from Open-Meteo (docs/weather.md), cached so the card shows at once
   after a restart and keeps the last reading when the internet drops. The weather location is one per TV.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
const WX_CACHE='halftone.weather',WX_RETRY_MS=5*60e3;
const place=()=>store.place||HC.DEFAULT_PLACE;
const NO_WX={t:null,c:'',i:'pc',isDay:true,hi:null,lo:null,h:null,w:null,d:[],days:[],sunrise:[],sunset:[]};
let wxCache=null,wxFailed=false,wxBusy=false,wxTried=0;
try{wxCache=JSON.parse(localStorage.getItem(WX_CACHE)||'null')}catch(e){}
if(!wxCache||!wxCache.data||wxCache.key!==HC.placeKey(place()))wxCache=null;
const wx=()=>wxCache?wxCache.data:NO_WX;

function getJSON(url,ms=15000){
  const ctl=typeof AbortController!=='undefined'?new AbortController():null,timer=setTimeout(()=>ctl&&ctl.abort(),ms);
  return fetch(url,ctl?{signal:ctl.signal}:{}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).finally(()=>clearTimeout(timer));
}

/** Fetch a new forecast when due (or now, with force). Repaints the card, and the wallpaper if the conditions changed. */
async function refreshWeather(force){
  const p=place();
  if(wxBusy||(!force&&!HC.needsRefresh(wxCache,p,Date.now())))return;
  if(!force&&wxFailed&&Date.now()-wxTried<WX_RETRY_MS)return;
  wxBusy=true;wxTried=Date.now();
  try{
    const data=HC.parseForecast(await getJSON(HC.forecastUrl(p)));
    if(!data)throw new Error('Unexpected forecast');
    if(HC.placeKey(p)!==HC.placeKey(place()))return;   // the location changed while this was loading
    const look=w=>HC.resolvePattern(st.pattern,w.i,0,w.isDay).join(),had=wxCache!==null,before=look(wx());
    wxCache={key:HC.placeKey(p),at:Date.now(),data};wxFailed=false;
    try{localStorage.setItem(WX_CACHE,JSON.stringify(wxCache))}catch(e){}
    if(!had||before===look(data))apply();   // first reading, or nothing on the wallpaper changes
    else{weather();weatherFade()}
  }catch(e){wxFailed=true;weather()}
  finally{wxBusy=false}
}

function setPlace(p){
  store.place={name:p.name,lat:+p.lat,lon:+p.lon};
  writeStore();wxCache=null;wxFailed=false;
  apply();refreshWeather(true);
}

setInterval(()=>refreshWeather(false),60e3);
addEventListener('online',()=>refreshWeather(true));

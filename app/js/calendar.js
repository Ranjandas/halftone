/* Halftone calendar: one line in the morning edition from a private iCal (.ics) link, such as the
   "secret address in iCal format" of a Google calendar. Refreshed every 30 minutes, cached for offline.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
const CAL_CACHE='halftone.calendar',CAL_REFRESH_MS=30*60e3;
let calCache=null,calBusy=false;
try{calCache=JSON.parse(localStorage.getItem(CAL_CACHE)||'null')}catch(e){}
if(!calCache||calCache.url!==store.calendar)calCache=null;

/** Today's calendar line, or '' when there's no link, nothing today, or the link can't be read. */
const calLine=()=>calCache?HC.calendarLine(calCache.events,now(),st.h24):'';

async function refreshCalendar(force){
  const url=store.calendar;
  if(!url||calBusy||(!force&&calCache&&Date.now()-calCache.at<CAL_REFRESH_MS))return;
  calBusy=true;
  try{
    const ctl=typeof AbortController!=='undefined'?new AbortController():null,timer=setTimeout(()=>ctl&&ctl.abort(),15000);
    const r=await fetch(url,ctl?{signal:ctl.signal}:{}).finally(()=>clearTimeout(timer));
    if(!r.ok)throw new Error('HTTP '+r.status);
    const events=HC.parseIcs(await r.text());
    if(url!==store.calendar)return;
    calCache={url,at:Date.now(),events};
    try{localStorage.setItem(CAL_CACHE,JSON.stringify(calCache))}catch(e){}
    tick();
  }catch(e){/* keep the last line; try again at the next refresh */}
  finally{calBusy=false}
}

function setCalendar(link){
  store.calendar=link||undefined;writeStore();calCache=null;
  try{localStorage.removeItem(CAL_CACHE)}catch(e){}
  tick();if(link)refreshCalendar(true);
}

setInterval(()=>refreshCalendar(false),60e3);

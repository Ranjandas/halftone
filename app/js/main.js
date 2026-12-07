/* Halftone main: start-up.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=svg(el.dataset.icon,30)});
apply();renderHome();idle();refreshWeather(false);refreshCalendar(false);
if(store.ask)show('who',`[data-prof=${store.cur}]`);else setTimeout(()=>show('home','[data-app]'),50);
// Samsung's product API (screensaver control): only on the TV, and the diagnostics build may have loaded it already
if(typeof tizen!=='undefined'&&typeof webapis==='undefined'){const s=document.createElement('script');s.src='$WEBAPIS/webapis/webapis.js';document.head.appendChild(s)}

/* Halftone base: shared helpers and the stage: element lookup, icons, TV detection.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
const HC=window.HalftoneCore,DAYPART=HC.DAYPART,WXPAT=HC.WEATHER_PATTERN;
const svg=(k,s=48)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${S} aria-hidden="true">${IC[k]}</svg>`;
const $=id=>document.getElementById(id),pad=n=>String(n).padStart(2,'0');
/** Escape text from outside (place names, profile names) before putting it in HTML. */
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stage=$('stage'),home=$('home'),setEl=$('settings'),whoEl=$('who'),ambEl=$('amb'),placeEl=$('place'),calEl=$('calp'),askEl=$('ask'),pinEl=$('pin'),addEl=$('addapp'),pinsEl=$('pins');

// TVs get a cheaper wallpaper render path (see .tv in the styles)
const ON_TV=/SMART-TV|Tizen/i.test(navigator.userAgent)||typeof tizen!=='undefined';
if(ON_TV)document.documentElement.classList.add('tv');

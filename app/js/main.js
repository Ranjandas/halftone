/* Halftone main: start-up.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
apply();renderHome();idle();
if(store.ask)show('who',`[data-prof=${store.cur}]`);else setTimeout(()=>show('home','[data-app]'),50);

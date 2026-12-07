/* Halftone data: built-in data: themes, apps, inputs, icons, words, profiles and wallpaper patterns.
   Classic script: top-level names are shared with the other app/js files, which index.html loads in order. */
'use strict';
const THEMES={
  newsprint:{name:'Newsprint',paper:'#efe9dc',ink:'#1f1d1a',c:['#c8604e','#4f6f9a','#d6a54a','#5f8f86','#8a6a8f'],accent:'#c8604e'},
  seaglass:{name:'Sea glass',paper:'#e4eae2',ink:'#1d2a2a',c:['#6fa3a0','#93bfa0','#d9c487','#7f97b8','#c98f7a'],accent:'#3f7f7b'},
  riso:{name:'Riso',paper:'#f4e8e1',ink:'#2a1f2b',c:['#e0708a','#f2a65a','#6b8ec7','#f0bfae','#8fbfa0'],accent:'#d24f72'},
  kraft:{name:'Kraft',paper:'#dcc8a8',ink:'#2b2117',c:['#a4553a','#3f5f6e','#c99645','#6e7b4f','#8c5c3f'],accent:'#8a3f26'},
  moss:{name:'Moss',paper:'#e8e6d5',ink:'#22281f',c:['#7d9566','#b9a35a','#5d7e7a','#c97b5a','#a7b78c'],accent:'#55703f'},
  nightpaper:{name:'Night paper',paper:'#25272b',ink:'#ebe5d8',c:['#5d7fa3','#b07b5b','#7da08f','#c9a55c','#8b6f99'],accent:'#d9b56a',dark:1}
};
const APPS=[['Live TV','tv'],['YouTube','play'],['Netflix','film'],['Prime Video','film'],['Disney+','star'],['Plex','grid'],['Spotify','music'],['Browser','globe']];
/** What a TV's installed apps look like, for the web demo and tests (the TV itself answers getAppsInfo). */
const SAMPLE_INSTALLED=[['org.tizen.tv-viewer','tv-viewer',0],['com.samsung.tv.cobalt-yt','Youtube'],['org.tizen.netflix-app','Netflix'],['org.tizen.primevideo','Prime Video'],
  ['MCmYXNxgcu.DisneyPlus','Disney+'],['rJeHak5zRg.Spotify','Spotify - Music and Podcasts'],['org.tizen.next-browser','Browser'],['com.samsung.tv.aria-video','Apple TV'],
  ['73iTZRTc34.Stan','Stan'],['mWK87Xghap.ABCiview','ABC iview'],['OyE7OuxlUi.SBSOnDemand','SBS On Demand'],['3KA0pm7a7V.TubiTV','Tubi - Free Movies ＆ TV'],
  ['org.tizen.art-app','ArtApp'],['com.samsung.tv.gaminghub','GamingHub']].map(([id,name,show=1])=>({id,name,show:!!show,iconPath:''}));
const INPUTS=[['HDMI 1','Game console'],['HDMI 2','Apple TV'],['HDMI 3','PC'],['USB','Media']];
const S='fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const IC={
  tv:`<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>`,
  play:`<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>`,
  film:`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>`,
  star:`<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>`,
  grid:`<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>`,
  music:`<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>`,
  globe:`<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>`,
  image:`<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>`,
  gear:`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>`,
  hdmi:`<path d="M3 8h18v5l-3 3H6l-3-3z"/><path d="M7 11h10"/>`,
  sun:`<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
  cloud:`<path d="M7 18a4.5 4.5 0 01-.6-9A6 6 0 0118 9.5 4.3 4.3 0 0117.5 18z"/>`,
  pc:`<path d="M8 4.5a3.5 3.5 0 014.9 3.1M5.5 3l.8 1M3 7.5h1"/><path d="M8 20a4 4 0 01-.4-8 5.2 5.2 0 0110 .6 3.7 3.7 0 01-.6 7.4z"/>`,
  rain:`<path d="M7 15a4.5 4.5 0 01-.6-9A6 6 0 0118 6.5 4.3 4.3 0 0117.5 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>`,
  fog:`<path d="M7 13a4.5 4.5 0 01-.6-9A6 6 0 0118 4.5 4.3 4.3 0 0117.5 13z"/><path d="M4 17h16M6 20.5h12"/>`,
  snow:`<path d="M7 15a4.5 4.5 0 01-.6-9A6 6 0 0118 6.5 4.3 4.3 0 0117.5 15z"/><path d="M8 18.5h.01M12 20.5h.01M16 18.5h.01M10 22h.01M14 22h.01" stroke-width="2.6"/>`,
  storm:`<path d="M7 15a4.5 4.5 0 01-.6-9A6 6 0 0118 6.5 4.3 4.3 0 0117.5 15z"/><path d="M12.5 15l-2.5 4h4l-2.5 4"/>`,
  pin:`<path d="M12 21s-6.5-6.1-6.5-11.2a6.5 6.5 0 0113 0C18.5 14.9 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>`,
  search:`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`
};

/** The colour buttons: [key, label, ink on the hint, number key that stands in for it in a browser]. */
const KEYS=[['red','Red','#d8473d','1'],['green','Green','#3f9a54','2'],['yellow','Yellow','#e6b83a','3'],['blue','Blue','#3d6fc4','4']];
const KEY_LABEL={theme:'Theme',pattern:'Pattern',motion:'Motion',ambient:'Ambient',profiles:'Profiles',settings:'Settings',none:'Nothing'};
const keyLabel=a=>a.startsWith('app:')?a.slice(4):KEY_LABEL[a]||a;
const SECS=[['edition','Morning edition'],['greeting','Greeting'],['clock','Clock'],['date','Date'],['session','Session timer'],['weather','Weather'],['forecast','5-day forecast'],['continue','Continue watching'],['apps','Apps'],['inputs','Inputs'],['hints','Remote hints']];
const SHOWS=[['The Long Tide','S2 · E4',.62,0],['Small Kitchens','E7 · 18 min left',.3,1],['Northern Lines','S1 · E2',.8,2],['Orbit Club','Film · 52 min left',.45,3]];
const PATTERNS={
  dots:{name:'Halftone',r:15,m:n=>`radial-gradient(circle,#000 ${n*.3}px,transparent ${n*.46}px) 0 0/${n}px ${n}px`},
  lines:{name:'Engraved',r:-30,m:n=>`repeating-linear-gradient(0deg,#000 0 ${n*.38}px,transparent ${n*.38}px ${n}px)`},
  hatch:{name:'Crosshatch',r:45,m:n=>`repeating-linear-gradient(0deg,#000 0 ${n*.22}px,transparent ${n*.22}px ${n}px),repeating-linear-gradient(90deg,#000 0 ${n*.22}px,transparent ${n*.22}px ${n}px)`},
  dither:{name:'Dither',r:0,m:n=>`conic-gradient(#000 25%,transparent 0 50%,#000 0 75%,transparent 0) 0 0/${Math.round(n*.5)}px ${Math.round(n*.5)}px`},
  stipple:{name:'Stipple',r:0,m:n=>`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${n*20}' height='${n*20}'%3E%3Cfilter id='s'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${(5.6/n).toFixed(2)}' numOctaves='1' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 14 -6.6'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23s)'/%3E%3C/svg%3E") 0 0/${n*20}px ${n*20}px`},
  ripple:{name:'Ripples',r:0,m:n=>`repeating-radial-gradient(circle at 42% 46%,#000 0 ${n*.4}px,transparent ${n*.4}px ${n}px)`},
  none:{name:'Smooth',r:0,m:()=>'none'}
};
PATTERNS.weather={name:'Weather',r:0,m:()=>''};

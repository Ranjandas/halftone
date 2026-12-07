/* Halftone diagnostics for a retail TV, where sdb has no shell and the web inspector is blocked.
   Only `npm run deploy -- --diag` adds this file; release builds never include it.
   It reports to the diagnostics server (scripts/diag-server.js) at window.HALFTONE_DIAG:
     hello   the TV's user agent, screen and viewport sizes
     fps     frames drawn per second, every 5 seconds, with the theme, pattern and stage classes
     key     how long each remote press took to reach the screen (keydown to the second frame after)
     error   uncaught errors
     styles  computed styles of an element, when the server asks for them
   It also polls the server once a second for commands, so the UI can be driven from the laptop:
     { "key": "ArrowDown" }    a remote press (keyboard names: arrows, Enter, Escape, 1-4 for the colour keys)
     { "styles": "#inks" }     report the computed styles of the first element matching a selector */
(function () {
  'use strict';
  const base = window.HALFTONE_DIAG;
  if (!base) return;
  const send = (type, data) => {
    // text/plain keeps it a simple request, so the TV doesn't need a CORS preflight
    try { fetch(base + '/report', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ type, t: Date.now(), ...data }) }).catch(() => {}); } catch (e) { /* offline */ }
  };
  const stage = () => document.getElementById('stage');

  send('hello', {
    ua: navigator.userAgent, screen: [screen.width, screen.height], dpr: devicePixelRatio,
    viewport: [document.documentElement.clientWidth, document.documentElement.clientHeight], inner: [innerWidth, innerHeight],
  });

  let frames = 0;
  let since = performance.now();
  (function count() { frames++; requestAnimationFrame(count); })();
  setInterval(() => {
    const now = performance.now();
    const s = stage();
    send('fps', {
      fps: Math.round((frames * 10000) / (now - since)) / 10,
      paper: s && s.style.getPropertyValue('--paper'), look: (document.getElementById('wp') || {}).dataset?.look || '',
      classes: [document.documentElement.className, s && s.className].join(' | '),
    });
    frames = 0; since = now;
  }, 5000);

  addEventListener('keydown', (e) => {
    const t0 = performance.now();
    requestAnimationFrame(() => requestAnimationFrame(() => send('key', { key: e.key, code: e.keyCode, ms: Math.round(performance.now() - t0) })));
  }, true);
  addEventListener('error', (e) => send('error', { message: e.message, src: e.filename, line: e.lineno }));

  const PROPS = ['transform', 'translate', 'filter', 'opacity', 'mask-image', '-webkit-mask-image', 'mix-blend-mode', 'will-change', 'animation-name', 'animation-duration', 'width', 'height'];
  function styles(selector) {
    const el = document.querySelector(selector);
    if (!el) return send('styles', { selector, missing: true });
    const cs = getComputedStyle(el);
    send('styles', { selector, styles: Object.fromEntries(PROPS.map((p) => [p, cs.getPropertyValue(p)])) });
  }
  function press(key) {
    const target = document.activeElement || document.body;
    for (const type of ['keydown', 'keyup']) target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  }
  setInterval(() => {
    fetch(base + '/next').then((r) => r.json()).then((cmds) => {
      for (const c of cmds || []) {
        if (typeof c.key === 'string') press(c.key);
        else if (typeof c.styles === 'string') styles(c.styles);
      }
    }).catch(() => {});
  }, 1000);
})();

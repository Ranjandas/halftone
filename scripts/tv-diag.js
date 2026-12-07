/* Halftone diagnostics for a retail TV, where sdb has no shell and the web inspector is blocked.
   Only `npm run deploy -- --diag` adds this file; release builds never include it.
   It reports to the diagnostics server (scripts/diag-server.js) at window.HALFTONE_DIAG:
     hello   the TV's user agent, screen and viewport sizes
     fps     frames drawn per second, every 5 seconds, with the theme, pattern and stage classes
     key     how long each remote press took to reach the screen (keydown to the second frame after)
     error   uncaught errors
     visible when the launcher is hidden or shown (another app took the screen, or came back)
     note    what the launcher did with the TV's APIs (launches, source changes and their failures)
     styles  computed styles of an element, when the server asks for them
     probe   what the TV's platform APIs offer: installed apps, supported keys, inputs, usage history
   It also polls the server once a second for commands, so the UI can be driven from the laptop:
     { "key": "ArrowDown" }    a remote press (keyboard names: arrows, Enter, Escape, 1-4 for the colour keys)
     { "styles": "#inks" }     report the computed styles of the first element matching a selector
     { "probe": true }         survey the platform APIs (see probe below) */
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
  document.addEventListener('visibilitychange', () => send('visible', { state: document.visibilityState }));
  addEventListener('halftone:note', (e) => send('note', e.detail || {}));
  addEventListener('error', (e) => send('error', { message: e.message, src: e.filename, line: e.lineno }));

  const PROPS = ['transform', 'translate', 'filter', 'opacity', 'mask-image', '-webkit-mask-image', 'mix-blend-mode', 'will-change', 'animation-name', 'animation-duration', 'width', 'height'];
  function styles(selector) {
    const el = document.querySelector(selector);
    if (!el) return send('styles', { selector, missing: true });
    const cs = getComputedStyle(el);
    send('styles', { selector, styles: Object.fromEntries(PROPS.map((p) => [p, cs.getPropertyValue(p)])) });
  }
  // ---- fixed read-only survey of the platform, for deciding what the launcher can do on this TV ----
  const safe = (fn) => { try { return fn(); } catch (e) { return { error: String((e && e.message) || e) }; } };
  const has = (p) => safe(() => p.split('.').reduce((o, k) => o && o[k], window) !== undefined);
  const why = (e) => String((e && (e.name + ': ' + e.message)) || e);
  const call = (fn) => new Promise((resolve) => {
    try { fn(resolve, (e) => resolve({ error: why(e) })); } catch (e) { resolve({ error: why(e) }); }
    setTimeout(() => resolve({ error: 'timeout' }), 5000);
  });
  const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'function' ? undefined : x)));
  async function probe() {
    const t = window.tizen; const w = window.webapis;
    const out = {
      apis: Object.fromEntries(['tizen.application', 'tizen.tvinputdevice', 'tizen.tvwindow', 'tizen.tvaudiocontrol', 'tizen.tvchannel', 'tizen.systeminfo',
        'tizen.filesystem', 'tizen.power', 'tizen.application.getAppsUsageInfo', 'tizen.application.addAppStatusChangeListener',
        'webapis', 'webapis.appcommon', 'webapis.avinfo', 'webapis.productinfo', 'webapis.tvinfo', 'webapis.network', 'b2bapis'].map((k) => [k, has(k)])),
    };
    out.apps = await call((ok, bad) => t.application.getAppsInfo((list) => ok(list.map((a) => ({ id: a.id, name: a.name, icon: a.iconPath, show: a.show, pkg: a.packageId, categories: a.categories }))), bad));
    out.usage = await call((ok, bad) => t.application.getAppsUsageInfo((list) => ok(plain(list)), bad, 'RECENTLY', null, 20));
    out.keys = safe(() => t.tvinputdevice.getSupportedKeys().map((k) => [k.name, k.code]));
    out.windows = await call((ok, bad) => t.tvwindow.getAvailableWindows(ok, bad));
    out.source = safe(() => plain(t.tvwindow.getSource()));
    out.videoSources = await call((ok, bad) => t.systeminfo.getPropertyValue('VIDEOSOURCE', (v) => ok(plain(v)), bad));
    out.channel = safe(() => plain(t.tvchannel.getCurrentChannel()));
    out.tvinfo = safe(() => ({ ttsOn: w.tvinfo.getMenuValue(w.tvinfo.TvInfoMenuKey.VOICE_GUIDE_KEY) }));
    out.avinfo = safe(() => ({ hdr: w.avinfo.isHdrTvSupport() }));
    out.product = safe(() => ({ model: w.productinfo.getRealModel(), firmware: w.productinfo.getFirmware(), version: w.productinfo.getVersion() }));
    out.appcommon = safe(() => ({ version: w.appcommon.getVersion(), screenSaver: typeof w.appcommon.setScreenSaver }));
    out.running = await call((ok, bad) => t.application.getAppsContext((list) => ok(list.map((c) => c.appId)), bad));
    send('probe', out);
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
        else if (c.probe) probe();
      }
    }).catch(() => {});
  }, 1000);
})();

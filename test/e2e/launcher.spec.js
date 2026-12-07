const { test, expect } = require('@playwright/test');
const { press, focused, openApp, forecastRequests } = require('./helpers');

test.describe('home screen', () => {
  test('loads without errors and shows the core blocks', async ({ page }) => {
    const errors = await openApp(page);
    await expect(page.locator('#time')).toHaveText(/^\d{1,2}:\d{2}$/);
    await expect(page.locator('#sess')).toHaveText(/^0:00:\d{2}$/);
    await expect(page.locator('#wTemp')).toHaveText(/°$/);
    await expect(page.locator('#wDays > div')).toHaveCount(5);
    await expect(page.locator('#cont button')).toHaveCount(0);
    await expect(page.locator('#cont')).toHaveText('Apps you open from Halftone show up here.');
    await expect(page.locator('#apps button')).toHaveCount(9);
    expect(errors).toEqual([]);
  });

  test('uses the bundled typefaces without the internet', async ({ page }) => {
    const external = [];
    page.on('request', (r) => { if (r.resourceType() === 'font' && !/^http:\/\/localhost/.test(r.url())) external.push(r.url()); });
    await openApp(page);
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''));
    });
    expect(loaded).toEqual(expect.arrayContaining(['Literata', 'Figtree']));
    expect(external).toEqual([]);
  });

  test('starts on the first app, and later on the most recent one', async ({ page }) => {
    await openApp(page);
    expect((await focused(page)).tile).toBe('Live TV');
    await press(page, 'ArrowRight', 2);
    await press(page, 'Enter');
    await expect(page.locator('#cont [data-app]')).toHaveText([/Netflix\s*Just now/]);
    expect((await focused(page)).tile).toBe('Netflix');        // focus stays put while the row updates
    await page.reload();
    await expect.poll(() => focused(page).then((f) => f && f.app)).toBe('Netflix');
    expect((await focused(page)).tile).toBeNull();             // the card, not the tile
  });

  test('arrow keys move focus between rows and along a row', async ({ page }) => {
    await openApp(page);
    await press(page, 'Enter');                                 // opening Live TV puts it on the recent row
    await expect(page.locator('#cont [data-app]')).toHaveCount(1);
    expect((await focused(page)).tile).toBe('Live TV');
    await press(page, 'ArrowRight', 2);
    expect((await focused(page)).tile).toBe('Netflix');
    await press(page, 'ArrowLeft', 2);
    await press(page, 'ArrowUp');
    expect((await focused(page)).app).toBe('Live TV');
    expect((await focused(page)).tile).toBeNull();
  });

  test('the session timer counts up', async ({ page }) => {
    await openApp(page);
    const first = await page.locator('#sess').textContent();
    await page.waitForTimeout(2100);
    expect(await page.locator('#sess').textContent()).not.toBe(first);
  });

  test('OK on an app shows that it is opening', async ({ page }) => {
    await openApp(page);
    await press(page, 'Enter');
    await expect(page.locator('#toast')).toHaveText('Opening Live TV…');
  });
});

test.describe('settings', () => {
  test('S opens settings and Back closes it', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await expect(page.locator('#settings')).not.toHaveClass(/off/);
    await press(page, 'Escape');
    await expect(page.locator('#settings')).toHaveClass(/off/);
  });

  test('turning a block off hides it and survives a reload', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-tog="weather"]').click();
    await expect(page.locator('[data-tog="weather"]')).toHaveAttribute('aria-checked', 'false');
    await press(page, 'Escape');
    await expect(page.locator('[data-sec="weather"]')).toBeHidden();
    await page.reload();
    await expect(page.locator('#time')).toBeVisible();
    await expect(page.locator('[data-sec="weather"]')).toBeHidden();
  });

  test('only changed settings are saved, with a version', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-tog="weather"]').click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('halftone.settings')));
    expect(saved.v).toBe(6);
    expect(saved.data.you).toEqual({ show: { weather: false } });
  });

  test('settings saved by v0.2 carry over', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('tvl.v4', JSON.stringify({ cur: 'you', ask: false, data: { you: { theme: 'kraft', unit: 'F', motion: 'calm', show: { weather: true, clock: true } } } }));
    });
    await openApp(page);
    expect(await page.evaluate(() => document.getElementById('stage').style.getPropertyValue('--paper'))).toBe('#dcc8a8');
    await expect(page.locator('#wTemp')).toHaveText(/°$/);
    const stored = await page.evaluate(() => ({ old: localStorage.getItem('tvl.v4'), now: JSON.parse(localStorage.getItem('halftone.settings')) }));
    expect(stored.old).toBeNull();
    expect(stored.now.data.you).toEqual({ theme: 'kraft', unit: 'F' });
  });

  test('picking a theme recolours the paper and is remembered', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-theme="kraft"]').click();
    const paper = () => page.evaluate(() => document.getElementById('stage').style.getPropertyValue('--paper'));
    expect(await paper()).toBe('#dcc8a8');
    await page.reload();
    await expect(page.locator('#time')).toBeVisible();
    expect(await paper()).toBe('#dcc8a8');
  });

  test('every wallpaper pattern can be selected without errors', async ({ page }) => {
    const errors = await openApp(page);
    await press(page, 's');
    const patterns = await page.locator('[data-pat]').evaluateAll((els) => els.map((e) => e.dataset.pat));
    expect(patterns.length).toBeGreaterThanOrEqual(8);
    for (const p of patterns) {
      await page.locator(`[data-pat="${p}"]`).click();
      await expect(page.locator(`[data-pat="${p}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    expect(errors).toEqual([]);
  });

  test('the 24-hour clock drops AM and PM', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-pref="h24"][data-val="true"]').click();
    await expect(page.locator('#ampm')).toHaveText('');
  });

  test('Fahrenheit converts the weather', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-pref="unit"][data-val="F"]').click();
    await expect(page.locator('#wTemp')).toHaveText('72°');
  });

  test('settings scroll to keep the focused control on screen', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await press(page, 'ArrowDown', 12);
    // The column slides in e-ink steps, so wait for it to settle.
    await expect.poll(() => page.evaluate(() => document.activeElement.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1080);
    expect(await page.evaluate(() => Number(document.getElementById('panel').dataset.off))).toBeGreaterThan(0);
  });
});

test.describe('features', () => {
  test('follows the day: previewing night switches to Night paper', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-theme="auto"]').click();
    await page.locator('[data-prev="part"][data-val="night"]').click();
    const paper = await page.evaluate(() => document.getElementById('stage').style.getPropertyValue('--paper'));
    expect(paper).toBe('#25272b');
    await expect(page.locator('#stage')).toHaveClass(/warm/);
  });

  test('follows the day: parts start at the real sunrise and sunset, each with its own theme', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await expect(page.locator('#dayNote')).toHaveText('Times follow sunrise and sunset in Melbourne');
    await expect(page.locator('#dayThemes')).toContainText('Dawn from 5:10 am');
    await expect(page.locator('#dayThemes')).toContainText('Night from 9:11 pm');
    await page.locator('[data-dpart="night"][data-val="moss"]').click();
    await expect(page.locator('[data-dpart="night"][data-val="moss"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-prev="part"][data-val="night"]').click();
    expect(await page.evaluate(() => document.getElementById('stage').style.getPropertyValue('--paper'))).toBe('#e8e6d5');
    await page.reload();
    await press(page, 's');
    await expect(page.locator('[data-dpart="night"][data-val="moss"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('wind-down: a long session shows a gentle nudge', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-prev="late"][data-val="true"]').click();
    await press(page, 'Escape');
    await expect(page.locator('#sessLbl')).toHaveText('Time for a break?');
    await expect(page.locator('#sessChip')).toHaveClass(/late/);
  });

  test('wind-down: the break reminder and quiet hours can be changed', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 7, 20, 30) });
    await openApp(page);
    await expect(page.locator('#stage')).not.toHaveClass(/warm/);
    await press(page, 's');
    await page.locator('[data-pref="quietFrom"][data-val="20"]').click();
    await expect(page.locator('#stage')).toHaveClass(/warm/);
    await page.locator('[data-pref="breakAfter"][data-val="60"]').click();
    await press(page, 'Escape');
    await page.clock.runFor('59:00');
    await expect(page.locator('#sessLbl')).toHaveText('Watching for');
    await page.clock.runFor('02:00');
    await expect(page.locator('#sessLbl')).toHaveText('Time for a break?');
  });

  test('wind-down: a session starts again after ambient mode or the TV being off', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 7, 12, 0) });
    await openApp(page);
    await page.clock.runFor('30:00');
    await expect(page.locator('#sess')).toHaveText(/^0:30:/);
    await press(page, '3');
    await press(page, 'Enter');
    await expect(page.locator('#sess')).toHaveText(/^0:00:0\d$/);
    await page.clock.runFor('05:00');
    await expect(page.locator('#sess')).toHaveText(/^0:05:/);
    await page.clock.pauseAt(new Date(2026, 11, 7, 15, 0));    // the TV slept: no ticks for hours
    await page.clock.resume();
    await expect(page.locator('#sess')).toHaveText(/^0:00:0\d$/);
  });

  test('colour buttons: red changes theme, green changes pattern', async ({ page }) => {
    await openApp(page);
    await press(page, '1');
    await expect(page.locator('#toast')).toContainText('Theme:');
    await press(page, '2');
    await expect(page.locator('#toast')).toContainText('Pattern:');
  });

  test('OLED care: the home screen shifts a few pixels every 3 minutes, unless turned off', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 7, 12, 0) });
    await openApp(page);
    const shift = () => page.evaluate(() => document.getElementById('home').style.translate);
    expect(await shift()).toBe('');
    await page.clock.runFor('03:00');
    expect(await shift()).toBe('4px');
    await page.clock.runFor('03:00');
    expect(await shift()).toBe('4px 4px');
    await press(page, 'Escape');   // ambient mode started after 5 idle minutes; any button returns
    await press(page, 's');
    await page.locator('[data-pref="shift"][data-val="false"]').click();
    expect(await shift()).toBe('');
  });

  test('colour buttons can be remapped, even to open an app', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#keyHints')).toHaveText('1 Theme2 Pattern3 Ambient4 Profiles');
    await press(page, 's');
    const red = page.locator('[data-key="red"]');
    for (let i = 0; i < 8; i++) await red.click();
    await expect(red).toContainText('Netflix');
    const blue = page.locator('[data-key="blue"]');
    while (!(await blue.textContent()).includes('Nothing')) await blue.click();
    await press(page, 'Escape');
    await expect(page.locator('#keyHints')).toHaveText('1 Netflix2 Pattern3 Ambient');
    await press(page, '1');
    await expect(page.locator('#toast')).toHaveText('Opening Netflix…');
    await press(page, '4');
    await expect(page.locator('#who')).toHaveClass(/off/);
    await page.reload();
    await expect(page.locator('#keyHints')).toHaveText('1 Netflix2 Pattern3 Ambient');
  });

  test('ambient mode opens with yellow and any button returns', async ({ page }) => {
    await openApp(page);
    await press(page, '3');
    await expect(page.locator('#amb')).not.toHaveClass(/off/);
    await expect(page.locator('#home')).toBeHidden();
    await press(page, 'ArrowLeft');
    await expect(page.locator('#amb')).toHaveClass(/off/);
    await expect(page.locator('#home')).toBeVisible();
  });

  test('ambient mode starts by itself after the idle time', async ({ page }) => {
    await page.clock.install();
    await openApp(page);
    await page.clock.fastForward('05:05');
    await expect(page.locator('#amb')).not.toHaveClass(/off/);
  });

  test('ambient mode dims, then goes black and hands the screensaver back to the TV', async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      window.__saver = [];
      window.webapis = { appcommon: { AppCommonScreenSaverState: { SCREEN_SAVER_OFF: 0, SCREEN_SAVER_ON: 1 }, setScreenSaver: (v, ok) => { window.__saver.push(v); ok && ok(); } } };
    });
    await openApp(page);
    await press(page, '3');
    await expect(page.locator('#amb')).toHaveAttribute('data-stage', 'bright');
    expect(await page.evaluate(() => window.__saver)).toEqual([0]);
    await page.clock.fastForward('30:30');
    await expect(page.locator('#amb')).toHaveAttribute('data-stage', 'dim');
    await page.clock.fastForward('30:00');
    await expect(page.locator('#amb')).toHaveAttribute('data-stage', 'off');
    await expect(page.locator('#stage')).toHaveClass(/sleep/);
    expect(await page.evaluate(() => window.__saver)).toEqual([0, 1]);
    await press(page, 'ArrowLeft');
    await expect(page.locator('#amb')).toHaveClass(/off/);
    await expect(page.locator('#stage')).not.toHaveClass(/sleep/);
  });

  test('profiles keep separate settings', async ({ page }) => {
    await openApp(page);
    await press(page, '4');
    await expect(page.locator('#who')).not.toHaveClass(/off/);
    await page.locator('[data-prof="kids"]').click();
    await expect(page.locator('#profChip')).toContainText('Kids');
    await expect(page.locator('[data-tile="Browser"]')).toHaveCount(0);
    await expect(page.locator('[data-sec="weather"]')).toBeHidden();
    await press(page, '4');
    await page.locator('[data-prof="you"]').click();
    await expect(page.locator('[data-tile="Browser"]')).toHaveCount(1);
    await expect(page.locator('[data-sec="weather"]')).toBeVisible();
  });

  test('tiles can be moved and hidden with the remote, then restored', async ({ page }) => {
    await openApp(page);
    await press(page, 'm');
    await expect(page.locator('[data-tile="Live TV"]')).toHaveClass(/moving/);
    await press(page, 'ArrowRight');
    const order = () => page.locator('#apps [data-tile]').evaluateAll((els) => els.map((e) => e.dataset.tile));
    expect((await order()).slice(0, 2)).toEqual(['YouTube', 'Live TV']);
    await press(page, 'Enter');
    await expect(page.locator('[data-tile="Live TV"]')).not.toHaveClass(/moving/);
    await press(page, 'm');
    await press(page, 'ArrowDown');
    await expect(page.locator('[data-tile="Live TV"]')).toHaveCount(0);
    await press(page, 's');
    await page.locator('[data-act="unhide"]').click();
    await press(page, 'Escape');
    await expect(page.locator('[data-tile="Live TV"]')).toHaveCount(1);
  });

  test('holding OK on a tile starts moving it', async ({ page }) => {
    await openApp(page);
    await page.keyboard.down('Enter');
    await page.waitForTimeout(700);
    await page.keyboard.up('Enter');
    await expect(page.locator('[data-tile="Live TV"]')).toHaveClass(/moving/);
    await expect(page.locator('#toast')).not.toContainText('Opening');
  });

  test('morning edition shows an edition number and a word of the day', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#edNo')).toHaveText(/^Edition No\. \d+$/);
    await expect(page.locator('#wotd')).not.toBeEmpty();
  });
});

test.describe('opening apps on a TV', () => {
  // Fake the Tizen application API so the launcher behaves as it would on the TV.
  const fakeTizen = () => {
    window.__launched = [];
    window.tizen = { application: {
      getAppsInfo: (ok) => ok([{ id: 'nflx.app', name: 'Netflix', show: true }, { id: 'yt.app', name: 'YouTube', show: true }]),
      launch: (id) => window.__launched.push(id),
    } };
  };

  test('an installed app opens with its TV app id', async ({ page }) => {
    await page.addInitScript(fakeTizen);
    await openApp(page);
    await page.locator('[data-tile="Netflix"]').click();
    await expect(page.locator('#toast')).toHaveText('Opening Netflix…');
    expect(await page.evaluate(() => window.__launched)).toEqual(['nflx.app']);
  });

  test('a tile for an app that is not installed says so', async ({ page }) => {
    await page.addInitScript(fakeTizen);
    await openApp(page);
    await page.locator('[data-tile="Spotify"]').click();
    await expect(page.locator('#toast')).toHaveText("Spotify isn't installed on this TV");
    expect(await page.evaluate(() => window.__launched)).toEqual([]);
  });

  test('an installed app can be added as a tile, and opens by its id', async ({ page }) => {
    await page.addInitScript(() => {
      window.__launched = [];
      window.tizen = { application: {
        getAppsInfo: (ok) => ok([{ id: 'nflx.app', name: 'Netflix', show: true }, { id: '73iTZRTc34.Stan', name: 'Stan', show: true, iconPath: '/nope/stan.png' },
          { id: '3KA0pm7a7V.TubiTV', name: 'Tubi - Free Movies ＆ TV', show: true }, { id: 'yL49PNFmjW.PromotionApp', name: 'Samsung Promotion', show: true }]),
        launch: (id) => window.__launched.push(id),
        getCurrentApplication: () => ({ appInfo: { id: 'HltnLnchr0.Halftone' } }),
      } };
    });
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-act="addApp"]').dispatchEvent('click');
    await expect(page.locator('#addapp')).not.toHaveClass(/off/);
    await expect(page.locator('[data-addapp]')).toHaveText(['Stan', 'Tubi']);
    await page.locator('[data-addapp="0"]').dispatchEvent('click');
    await expect(page.locator('#toast')).toHaveText('Stan added to your apps');
    await expect(page.locator('[data-addapp]')).toHaveText(['Tubi']);
    await press(page, 'Escape');
    await expect(page.locator('#addapp')).toHaveClass(/off/);
    await press(page, 'Escape');
    const tile = page.locator('[data-tile="Stan"]');
    await expect(tile.locator('span').last()).toHaveText('Stan');
    await expect(tile.locator('.mark')).toHaveText('S');      // the TV's icon didn't load, so an initial stands in
    await tile.dispatchEvent('click');
    expect(await page.evaluate(() => window.__launched)).toEqual(['73iTZRTc34.Stan']);
    await page.reload();
    await expect(page.locator('[data-tile="Stan"]')).toHaveCount(1);
  });
});

test('added app icons are printed in the theme ink, or shown as letters', async ({ page }) => {
  // a 2x2 black square as the "installed app" icon; same origin, so its pixels can be read
  const icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#000"/></svg>');
  await page.addInitScript((icon) => {
    window.tizen = { application: {
      getAppsInfo: (ok) => ok([{ id: '73iTZRTc34.Stan', name: 'Stan', show: true, iconPath: icon }]),
      launch: () => {}, getCurrentApplication: () => ({ appInfo: { id: 'HltnLnchr0.Halftone' } }),
    } };
  }, icon);
  await openApp(page);
  await press(page, 's');
  await page.locator('[data-act="addApp"]').dispatchEvent('click');
  await page.locator('[data-addapp="0"]').dispatchEvent('click');
  await press(page, 'Escape', 2);
  const img = page.locator('[data-tile="Stan"] img.appicon');
  await expect(img).toHaveAttribute('src', /^data:image\/png/);
  await expect(img).not.toHaveClass(/printing/);
  await press(page, 's');
  await page.locator('[data-pref="icons"][data-val="original"]').dispatchEvent('click');
  await expect(page.locator('[data-tile="Stan"] img.appicon')).toHaveAttribute('src', icon);
  await page.locator('[data-pref="icons"][data-val="letter"]').dispatchEvent('click');
  await expect(page.locator('[data-tile="Stan"] .mark')).toHaveText('S');
});

test('the first row can show pinned apps, or be hidden', async ({ page }) => {
  await openApp(page);
  await press(page, 's');
  await page.locator('[data-pref="row"][data-val="pinned"]').dispatchEvent('click');
  await expect(page.locator('#contH')).toHaveText('Pinned');
  await expect(page.locator('#cont')).toHaveText('Pin apps in Settings › First row.');
  await page.locator('[data-act="pins"]').dispatchEvent('click');
  await page.locator('[data-pinapp="YouTube"]').dispatchEvent('click');
  await page.locator('[data-pinapp="Spotify"]').dispatchEvent('click');
  await expect(page.locator('[data-pinapp="YouTube"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-pinapp="Spotify"]').dispatchEvent('click');
  await press(page, 'Escape');
  await expect(page.locator('[data-act="pins"]')).toHaveText('1 pinned · Change');
  await press(page, 'Escape');
  await expect(page.locator('#cont [data-app]')).toHaveText([/YouTube\s*Pinned/]);
  await press(page, 's');
  await page.locator('[data-pref="row"][data-val="off"]').dispatchEvent('click');
  await press(page, 'Escape');
  await expect(page.locator('#cont')).toBeHidden();
  await page.reload();
  await expect(page.locator('#cont')).toBeHidden();
});

test('the Inputs row lists the TV\'s connected sources and switches to one', async ({ page }) => {
  await page.addInitScript(() => {
    window.__calls = [];
    window.tizen = {
      application: { getAppsInfo: (ok) => ok([{ id: 'org.tizen.tv-viewer', name: 'tv-viewer', show: false }]), launch: (id, ok) => { window.__calls.push(['launch', id]); if (ok) ok(); },
        getCurrentApplication: () => ({ appInfo: { id: 'x' }, hide: () => window.__calls.push(['hide']) }) },
      systeminfo: { getPropertyValue: (p, ok) => ok({ connected: [{ type: 'TV', number: 1 }, { type: 'HDMI', number: 1, editName: null, signal: true }, { type: 'HDMI', number: 2, editName: 'Apple TV' }] }) },
      tvwindow: { setSource: (src, ok, err, win) => { window.__calls.push(['setSource', src.type + src.number, win]); ok(src); } },
    };
  });
  await openApp(page);
  await expect(page.locator('[data-input]')).toHaveText(['HDMI 1', /HDMI 2\s*Apple TV/]);
  await page.locator('[data-input="HDMI:2"]').dispatchEvent('click');
  await expect(page.locator('#toast')).toHaveText('Switching to HDMI 2…');
  expect(await page.evaluate(() => window.__calls)).toEqual([['setSource', 'HDMI2', 'MAIN'], ['launch', 'org.tizen.tv-viewer'], ['hide']]);
  // Live TV switches back to the antenna before opening the viewer
  await page.locator('[data-app="Live TV"]').first().dispatchEvent('click');
  expect((await page.evaluate(() => window.__calls)).slice(-3)).toEqual([['setSource', 'TV1', 'MAIN'], ['launch', 'org.tizen.tv-viewer'], ['hide']]);
});

test('on a TV, Halftone comes back once an app it opened has closed', async ({ page }) => {
  await page.addInitScript(() => {
    window.__calls = []; window.__running = ['x'];
    Object.defineProperty(document, 'visibilityState', { get: () => window.__vis || 'visible' });
    window.tizen = {
      application: {
        getAppsInfo: (ok) => ok([{ id: 'abc.iview', name: 'ABC iview', show: true }]),
        launch: (id, ok) => { window.__calls.push(['launch', id]); if (id === 'abc.iview') { window.__running.push(id); window.__vis = 'hidden'; } if (ok) ok(); },
        getAppsContext: (ok) => ok(window.__running.map((appId, i) => ({ id: String(i), appId }))),
        getCurrentApplication: () => ({ appInfo: { id: 'x' }, hide: () => {} }),
      },
    };
  });
  await openApp(page);
  await page.evaluate(() => { st.added = [{ id: 'abc.iview', name: 'ABC iview' }]; openApp('ABC iview'); });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__calls)).toEqual([['launch', 'abc.iview']]);
  await page.evaluate(() => { window.__running = ['x']; });
  await expect.poll(() => page.evaluate(() => window.__calls)).toEqual([['launch', 'abc.iview'], ['launch', 'x']]);
  // with "When an app closes: Samsung's home", Halftone stays out of the way
  await page.evaluate(() => { st.comeBack = false; window.__running = ['x']; window.__calls = []; openApp('ABC iview'); window.__running = ['x', 'abc.iview']; });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { window.__running = ['x']; });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__calls)).toEqual([['launch', 'abc.iview']]);
  await page.evaluate(() => { st.comeBack = true; });
  // an app the TV keeps running all the time isn't followed
  await page.evaluate(() => { window.__running = ['x', 'abc.iview']; window.__calls = []; openApp('ABC iview'); window.__running = ['x']; });
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => window.__calls)).toEqual([['launch', 'abc.iview']]);
});

test('the web demo offers sample apps to add', async ({ page }) => {
  await openApp(page);
  await press(page, 's');
  await page.locator('[data-act="addApp"]').dispatchEvent('click');
  await expect(page.locator('[data-addapp]').first()).toBeVisible();
  const names = await page.locator('[data-addapp]').allTextContents();
  expect(names).toContain('Stan');
  expect(names).not.toContain('Netflix');                      // already a tile
});

test('a long app row scrolls to keep the focused tile on screen', async ({ page }) => {
  await openApp(page);
  await press(page, 's');
  await page.locator('[data-act="addApp"]').dispatchEvent('click');
  for (let i = 0; i < 5; i++) await page.locator('[data-addapp="0"]').dispatchEvent('click');
  await press(page, 'Escape', 2);
  await page.locator('[data-act="settings"]').focus();
  await page.evaluate(() => document.activeElement.dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
  const box = await page.locator('[data-act="settings"]').boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(1920);
});

test.describe('live weather', () => {
  test('shows the current conditions, five days and the real sunset', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#wTemp')).toHaveText('22°');
    await expect(page.locator('#wCond')).toHaveText('Partly cloudy');
    await expect(page.locator('#wCity')).toHaveText('Melbourne');
    await expect(page.locator('#wStat')).toHaveText(/^Updated \d{1,2}:\d{2}/);
    await expect(page.locator('#wDays > div')).toHaveCount(5);
    await expect(page.locator('#sunset')).toHaveText('Sunset 8:41 pm');
    await expect(page.locator('[data-sec="weather"]')).toContainText('Open-Meteo');
    expect(forecastRequests(page)[0]).toContain('latitude=-37.81&longitude=144.96');
  });

  test('a recent forecast is reused after a restart instead of fetched again', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#wTemp')).toHaveText('22°');
    await page.reload();
    await expect(page.locator('#wTemp')).toHaveText('22°');
    await page.waitForTimeout(300);
    expect(forecastRequests(page)).toHaveLength(1);
  });

  test('with no internet and nothing cached, the card says so calmly', async ({ page }) => {
    const errors = await openApp(page, { weather: 'offline' });
    await expect(page.locator('#wStat')).toHaveText('Weather unavailable');
    await expect(page.locator('#wTemp')).toHaveText('–');
    await expect(page.locator('#sunset')).toHaveText('');
    expect(errors).toEqual([]);
  });

  test('when the internet drops, the last reading stays with its time', async ({ page }) => {
    await page.addInitScript(() => {
      const d = new Date().toISOString().slice(0, 10);
      localStorage.setItem('halftone.weather', JSON.stringify({ key: '-37.81,144.96', at: Date.now() - 40 * 60e3,
        data: { t: 17, c: 'Light rain', i: 'rain', isDay: true, hi: 19, lo: 11, h: 80, w: 20, d: [], days: [d], sunrise: [`${d}T05:55`], sunset: [`${d}T20:41`] } }));
    });
    await openApp(page, { weather: 'offline' });
    await expect(page.locator('#wStat')).toHaveText(/^Offline · updated \d{1,2}:\d{2}/);
    await expect(page.locator('#wTemp')).toHaveText('17°');
    await expect(page.locator('#wCond')).toHaveText('Light rain');
  });

  test('search for a town and pick it as the weather location', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-act="place"]').click();
    await expect(page.locator('#place')).not.toHaveClass(/off/);
    await expect(page.locator('#placeQ')).toBeFocused();
    await page.keyboard.type('Hobart');
    await expect(page.locator('#placeQ')).toHaveValue('Hobart');
    await expect.poll(() => page.evaluate(() => document.getElementById('stage').scrollTop)).toBe(0);
    await press(page, 'Enter');
    await expect(page.locator('[data-place]')).toHaveCount(2);
    await expect(page.locator('[data-place="0"]')).toBeFocused();
    await expect(page.locator('[data-place="0"]')).toContainText('Tasmania, Australia');
    await press(page, 'Enter');
    await expect(page.locator('#toast')).toHaveText('Weather for Hobart');
    await expect(page.locator('#settings')).not.toHaveClass(/off/);
    await expect(page.locator('[data-act="place"]')).toContainText('Hobart');
    await expect.poll(() => forecastRequests(page).some((u) => u.includes('latitude=-42.88&longitude=147.33'))).toBe(true);
    await press(page, 'Escape');
    await expect(page.locator('#wCity')).toHaveText('Hobart');
    await page.reload();
    await expect(page.locator('#wCity')).toHaveText('Hobart');
  });

  test('Back leaves the location picker for settings', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-act="place"]').click();
    await press(page, 'Escape');
    await expect(page.locator('#place')).toHaveClass(/off/);
    await expect(page.locator('#settings')).not.toHaveClass(/off/);
    await expect(page.locator('[data-act="place"]')).toBeFocused();
  });

  test('detect the location from the internet address', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-act="place"]').click();
    await page.locator('[data-act="placeDetect"]').click();
    await expect(page.locator('[data-place="0"]')).toContainText('Geelong');
    await page.locator('[data-place="0"]').click();
    await expect(page.locator('#wCity')).toHaveText('Geelong');
  });

  test("v0.2's sample city becomes the weather location", async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('tvl.v4', JSON.stringify({ cur: 'you', data: { you: { city: 'London', unit: 'C' } } }));
    });
    await openApp(page);
    await expect(page.locator('#wCity')).toHaveText('London');
    expect(forecastRequests(page)[0]).toContain('latitude=51.51');
  });
});

test.describe('weather wallpaper', () => {
  const seedWeatherPattern = (page, cache) => page.addInitScript((c) => {
    localStorage.setItem('halftone.settings', JSON.stringify({ v: 6, cur: 'you', ask: false, data: { you: { pattern: 'weather' } } }));
    if (c) localStorage.setItem('halftone.weather', JSON.stringify({ ...c, at: Date.now() - 40 * 60e3 }));
  }, cache);
  const look = (page) => page.locator('#wp').getAttribute('data-look');

  test('rain prints falling slanted lines', async ({ page }) => {
    await seedWeatherPattern(page);
    await openApp(page, { weather: { code: 63 } });
    await expect.poll(() => look(page)).toBe('lines rain');
    expect(await page.evaluate(() => document.getElementById('inks').style.animation)).toContain('rain');
  });

  test('a clear night prints soft rings', async ({ page }) => {
    await seedWeatherPattern(page);
    await openApp(page, { weather: { code: 0, isDay: 0 } });
    await expect.poll(() => look(page)).toBe('ripple');
  });

  test('when the weather turns, the inks fade out and back in to the new pattern', async ({ page }) => {
    const d = new Date().toISOString().slice(0, 10);
    await seedWeatherPattern(page, { key: '-37.81,144.96', data: { t: 25, c: 'Clear', i: 'sun', isDay: true, hi: 27, lo: 15, h: 40, w: 9, d: [], days: [d], sunrise: [], sunset: [] } });
    await page.addInitScript(() => {
      window.__opacity = [];
      document.addEventListener('DOMContentLoaded', () => {
        const inks = document.getElementById('inks');
        new MutationObserver(() => window.__opacity.push(inks.style.opacity)).observe(inks, { attributes: true, attributeFilter: ['style'] });
      });
    });
    await openApp(page, { weather: { code: 45 } });
    await expect.poll(() => look(page)).toBe('stipple');
    expect(await page.evaluate(() => window.__opacity)).toContain('0');
    await expect.poll(() => page.evaluate(() => document.getElementById('inks').style.opacity)).toBe('');
  });
});

test.describe('morning edition', () => {
  const ics = () => {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    return ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', `DTSTART:${ymd}T235800`, 'SUMMARY:Late call', 'END:VEVENT',
      'BEGIN:VEVENT', `DTSTART;VALUE=DATE:${ymd}`, 'SUMMARY:Bin night', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  };

  test('a private iCal link adds today\'s next event', async ({ page }) => {
    await page.route('https://calendar.example/private.ics', (r) => r.fulfill({ status: 200, contentType: 'text/calendar', headers: { 'Access-Control-Allow-Origin': '*' }, body: ics() }));
    await openApp(page);
    await expect(page.locator('#cal')).toHaveText('');
    await press(page, 's');
    await page.locator('[data-act="cal"]').click();
    await expect(page.locator('#calQ')).toBeFocused();
    await page.keyboard.type('webcal://calendar.example/private.ics');
    await press(page, 'Enter');
    await expect(page.locator('#toast')).toHaveText('Calendar line saved');
    await expect(page.locator('#cal')).toHaveText('11:58 pm · Late call');
    await expect(page.locator('[data-act="cal"]')).toHaveText('Linked · Change');
    await page.reload();
    await expect(page.locator('#cal')).toHaveText('11:58 pm · Late call');
  });

  test('a calendar link must be a web link', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-act="cal"]').click();
    await page.keyboard.type('my calendar');
    await press(page, 'Enter');
    await expect(page.locator('#calMsg')).toContainText('https://');
    await press(page, 'Escape');
    await expect(page.locator('#settings')).not.toHaveClass(/off/);
  });

  test('there are words for most of a year', async ({ page }) => {
    await openApp(page);
    expect(await page.evaluate(() => WORDS.length)).toBeGreaterThanOrEqual(150);
    expect(await page.evaluate(() => new Set(WORDS.map((w) => w[0])).size)).toBe(await page.evaluate(() => WORDS.length));
  });
});

test.describe('editable profiles', () => {
  const pinPad = async (page, digits) => { for (const d of digits) await page.locator(`#pin [data-digit="${d}"]`).click(); };

  test('rename a profile, give it a picture, and add one', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-pact="rename"][data-pid="you"]').click();
    await expect(page.locator('#askQ')).toBeFocused();
    await expect(page.locator('#askQ')).toHaveValue('You');
    await page.locator('#askQ').fill('');
    await page.keyboard.type('Sam');
    await press(page, 'Enter');
    await expect(page.locator('#settings')).not.toHaveClass(/off/);
    await expect(page.locator('#setFor')).toHaveText('for Sam');
    await page.locator('[data-pact="avatar"][data-pid="you"]').click();
    await expect(page.locator('#profChip svg')).toHaveCount(1);
    await page.locator('[data-pact="add"]').click();
    await page.keyboard.type('Nan');
    await page.locator('[data-act="askSave"]').click();
    await press(page, 'Escape');
    await expect(page.locator('#profChip')).toContainText('Sam');
    await press(page, '4');
    await expect(page.locator('#whoList [data-prof] > span:last-child')).toHaveText(['Sam', 'Guest', 'Kids', 'Nan']);
    await page.locator('#whoList [data-prof]').last().click();
    await expect(page.locator('#toast')).toHaveText('Hi, Nan');
    await page.reload();
    await expect(page.locator('#profChip')).toContainText('Nan');
  });

  test('an empty name is refused', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-pact="add"]').click();
    await press(page, 'Enter');
    await expect(page.locator('#askMsg')).toHaveText('Type a name first.');
    await press(page, 'Escape');
    await expect(page.locator('#settings')).not.toHaveClass(/off/);
  });

  test('remove a profile, but never the one in use or the last grown-up', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await expect(page.locator('[data-pact="remove"][data-pid="you"]')).toHaveCount(0);
    await page.locator('[data-pact="remove"][data-pid="guest"]').click();
    await expect(page.locator('[data-row]')).toHaveCount(2);
    await expect(page.locator('[data-pact="kids"][data-pid="you"]')).toHaveCount(0);
    await expect(page.locator('[data-pact="remove"][data-pid="kids"]')).toHaveCount(1);
  });

  test('with a PIN, leaving Kids and opening settings there need it', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-pact="pin"]').click();
    await expect(page.locator('#pinTitle')).toHaveText('Choose a 4-digit PIN');
    await pinPad(page, '2468');
    await expect(page.locator('#pinTitle')).toHaveText('Enter it again');
    await pinPad(page, '2468');
    await expect(page.locator('#toast')).toHaveText('Kids PIN set');
    await press(page, 'Escape');
    await press(page, '4');
    await page.locator('[data-prof="kids"]').click();
    await expect(page.locator('#toast')).toHaveText('Hi, Kids');
    await press(page, 's');
    await expect(page.locator('#pin')).not.toHaveClass(/off/);
    await expect(page.locator('#pinTitle')).toHaveText('PIN to open settings');
    await press(page, 'Escape');
    await expect(page.locator('#settings')).toHaveClass(/off/);
    await press(page, '4');
    await page.locator('[data-prof="you"]').click();
    await expect(page.locator('#pinTitle')).toHaveText('PIN to leave Kids');
    await pinPad(page, '1111');
    await expect(page.locator('#pinMsg')).toHaveText('Wrong PIN. Try again.');
    for (const d of '2468') await press(page, d);           // number keys work too
    await expect(page.locator('#toast')).toHaveText('Hi, You');
  });
});

test.describe('back up and restore', () => {
  const theme = (page) => page.evaluate(() => document.getElementById('stage').style.getPropertyValue('--paper'));

  test('download a backup in a browser and load it back after changes', async ({ page }) => {
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-theme="kraft"]').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-bact="download"]').click()]);
    expect(download.suggestedFilename()).toBe('halftone-settings.json');
    const file = await download.path();
    const saved = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    expect(saved.kind).toBe('halftone-settings');
    expect(saved.settings.data.you.theme).toBe('kraft');
    await page.locator('[data-theme="moss"]').click();
    expect(await theme(page)).toBe('#e8e6d5');
    await page.locator('[data-bact="file"]').click();
    await expect(page.locator('[data-bact="file"]')).toHaveText('Press OK again to replace all settings');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-bact="file"]').click()]);
    await chooser.setFiles(file);
    await expect(page.locator('#toast')).toHaveText('Settings loaded: 3 profiles');
    expect(await theme(page)).toBe('#dcc8a8');
  });

  test('load a backup from a web link', async ({ page }) => {
    const backup = { kind: 'halftone-settings', version: 6, settings: { v: 6, cur: 'guest', ask: false, data: { guest: { theme: 'riso' } }, place: { name: 'Perth', lat: -31.95, lon: 115.86 } } };
    await page.route('https://backup.example/h.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(backup) }));
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-bact="link"]').click();
    await page.keyboard.type('https://backup.example/h.json');
    await press(page, 'Enter');
    await expect(page.locator('#toast')).toHaveText('Settings loaded: 3 profiles');
    await expect(page.locator('#setFor')).toHaveText('for Guest');
    await expect(page.locator('#wCity')).toHaveText('Perth');
  });

  test('something that is not a backup is refused', async ({ page }) => {
    await page.route('https://backup.example/nope', (r) => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: '<html>' }));
    await openApp(page);
    await press(page, 's');
    await page.locator('[data-bact="link"]').click();
    await page.keyboard.type('https://backup.example/nope');
    await press(page, 'Enter');
    await expect(page.locator('#toast')).toHaveText("That file isn't a Halftone backup.");
  });

  test('on a TV, save to and load from a USB drive', async ({ page }) => {
    await page.addInitScript(() => {
      window.__files = {};
      window.tizen = { filesystem: {
        listStorages: (ok) => ok([{ label: 'internal0', type: 'INTERNAL', state: 'MOUNTED' }, { label: 'removable_sda1', type: 'EXTERNAL', state: 'MOUNTED' }]),
        openFile: (path, mode) => {
          if (mode === 'r' && !(path in window.__files)) throw new Error('NotFoundError');
          return { writeString: (t) => { window.__files[path] = t; }, readString: () => window.__files[path], close: () => {} };
        },
      } };
    });
    await openApp(page);
    // settings scroll smoothly to the focused button, so mouse clicks can miss; send the clicks straight to the buttons
    await press(page, 's');
    await expect(page.locator('[data-bact="download"]')).toHaveCount(0);
    await page.locator('[data-theme="kraft"]').dispatchEvent('click');
    await page.locator('[data-bact="usbSave"]').dispatchEvent('click');
    await expect(page.locator('#toast')).toHaveText('Saved halftone-settings.json to the USB drive');
    expect(Object.keys(await page.evaluate(() => window.__files))).toEqual(['removable_sda1/halftone-settings.json']);
    await page.locator('[data-theme="moss"]').dispatchEvent('click');
    await page.locator('[data-bact="usbLoad"]').dispatchEvent('click');
    await expect(page.locator('[data-bact="usbLoad"]')).toHaveText('Press OK again to replace all settings');
    await page.locator('[data-bact="usbLoad"]').dispatchEvent('click');
    await expect(page.locator('#toast')).toHaveText('Settings loaded: 3 profiles');
    expect(await theme(page)).toBe('#dcc8a8');
  });
});

test('TV diagnostics report frame rate and key latency, and take remote presses from the laptop', async ({ page }) => {
  const reports = [];
  const queue = [{ key: 'ArrowDown' }, { styles: '#inks' }];
  await page.route('http://diag.test/report', (r) => { reports.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204 }); });
  await page.route('http://diag.test/next', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(queue.length ? [queue.shift()] : []) }));
  await page.addInitScript(() => { window.HALFTONE_DIAG = 'http://diag.test'; });
  await openApp(page);
  await page.addScriptTag({ path: require('path').join(__dirname, '../../scripts/tv-diag.js') });
  await expect.poll(() => reports.find((r) => r.type === 'hello')).toBeTruthy();
  await expect.poll(() => reports.find((r) => r.type === 'key' && r.key === 'ArrowDown'), { timeout: 8000 }).toBeTruthy();
  await expect.poll(() => reports.find((r) => r.type === 'styles'), { timeout: 8000 }).toBeTruthy();
  expect(await page.evaluate(() => document.activeElement.dataset.input)).toBeTruthy();   // the press moved focus down to the Inputs row
  await expect.poll(() => reports.find((r) => r.type === 'fps'), { timeout: 8000 }).toBeTruthy();
  expect(reports.find((r) => r.type === 'fps').fps).toBeGreaterThan(0);
});

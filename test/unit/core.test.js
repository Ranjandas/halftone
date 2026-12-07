const test = require('node:test');
const assert = require('node:assert/strict');
const HC = require('../../app/core.js');

test('the Weather pattern follows live conditions, with night variants', () => {
  const look = (icon, isDay) => HC.resolvePattern('weather', icon, 0, isDay);
  assert.deepEqual(look('sun', true), ['dots', 15, null]);        // sun: halftone
  assert.deepEqual(look('pc', true), ['hatch', 45, null]);        // partly cloudy: crosshatch
  assert.deepEqual(look('fog', true), ['stipple', 0, null]);      // fog: stipple
  assert.deepEqual(look('rain', true), ['lines', 72, 'rain']);    // rain: slanted falling lines
  assert.deepEqual(look('storm', true), ['lines', 60, 'storm']);
  assert.deepEqual(look('snow', true), ['dither', 0, 'snow']);
  assert.deepEqual(look('sun', false), ['ripple', 0, null]);      // clear night: soft rings
  assert.deepEqual(look('pc', false), ['hatch', 0, null]);
  assert.deepEqual(look('rain', false), ['lines', 72, 'rain']);
  assert.deepEqual(HC.resolvePattern('dots', 'rain', 15, false), ['dots', 15, null]);
});

test('sun times come from the forecast day that matches', () => {
  const w = { days: ['2026-12-07', '2026-12-08'], sunrise: ['2026-12-07T05:55', '2026-12-08T05:56'], sunset: ['2026-12-07T20:41', '2026-12-08T20:42'] };
  assert.deepEqual(HC.sunTimes(w, '2026-12-08'), { rise: 356, set: 1242 });
  assert.equal(HC.sunTimes(w, '2026-12-09'), null);
  assert.equal(HC.sunTimes({}, '2026-12-07'), null);
});

test('the parts of the day follow sunrise and sunset', () => {
  const sun = { rise: 5 * 60 + 55, set: 20 * 60 + 41 };   // Melbourne in December
  assert.deepEqual(HC.dayPartBounds(sun), { dawn: 310, day: 475, golden: 1151, night: 1271 });
  assert.equal(HC.dayPartAt(5 * 60, sun), 'night');
  assert.equal(HC.dayPartAt(5 * 60 + 10, sun), 'dawn');
  assert.equal(HC.dayPartAt(12 * 60, sun), 'day');
  assert.equal(HC.dayPartAt(17 * 60, sun), 'day');      // fixed hours would call this golden hour
  assert.equal(HC.dayPartAt(19 * 60 + 30, sun), 'golden');
  assert.equal(HC.dayPartAt(21 * 60 + 30, sun), 'night');
  const london = { rise: 8 * 60, set: 15 * 60 + 50 };     // a short winter day
  assert.equal(HC.dayPartAt(9 * 60, london), 'dawn');
  assert.equal(HC.dayPartAt(15 * 60, london), 'golden');
  assert.equal(HC.dayPartAt(17 * 60, london), 'night');
});

test('without sun times the parts fall back to fixed hours', () => {
  assert.equal(HC.dayPartAt(6 * 60, null), 'dawn');
  assert.equal(HC.dayPartAt(17 * 60, null), 'golden');
});

test('each part can use its own theme', () => {
  const sun = { rise: 355, set: 1241 };
  const themes = { dawn: 'riso', day: 'moss', golden: 'kraft', night: 'newsprint' };
  assert.equal(HC.resolveTheme('auto', 12, { sun, themes }), 'moss');
  assert.equal(HC.resolveTheme('auto', 23, { sun, themes }), 'newsprint');
  assert.equal(HC.resolveTheme('auto', 19, { minute: 30, sun }), 'kraft');
  assert.equal(HC.resolveTheme('kraft', 3, { sun, themes }), 'kraft');
});

test('previewing a part lands inside it', () => {
  const sun = { rise: 355, set: 1241 };
  for (const part of ['dawn', 'day', 'golden', 'night']) assert.equal(HC.dayPartAt(HC.dayPartMiddle(part, sun), sun), part);
  for (const part of ['dawn', 'day', 'golden', 'night']) assert.equal(HC.dayPartAt(HC.dayPartMiddle(part, null), null), part);
});

test('saved part-of-day themes are repaired if a theme disappears', () => {
  const defaults = { theme: 'auto', pattern: 'dots', motion: 'calm', order: [], hidden: [], show: {}, dayThemes: { dawn: 'riso', night: 'nightpaper' } };
  const s = HC.mergeSettings(defaults, { dayThemes: { night: 'gone' } }, { themes: ['riso', 'nightpaper'], patterns: ['dots'], apps: [] });
  assert.deepEqual(s.dayThemes, { dawn: 'riso', night: 'nightpaper' });
});

test('dayPart maps hours to the right part of the day', () => {
  assert.equal(HC.dayPart(0)[2], 'Night');
  assert.equal(HC.dayPart(4)[2], 'Night');
  assert.equal(HC.dayPart(5)[2], 'Dawn');
  assert.equal(HC.dayPart(8)[2], 'Dawn');
  assert.equal(HC.dayPart(9)[2], 'Day');
  assert.equal(HC.dayPart(15)[2], 'Day');
  assert.equal(HC.dayPart(16)[2], 'Golden hour');
  assert.equal(HC.dayPart(19)[2], 'Night');
  assert.equal(HC.dayPart(23)[2], 'Night');
});

test('resolveTheme keeps a chosen theme and follows the day for auto', () => {
  assert.equal(HC.resolveTheme('moss', 3), 'moss');
  assert.equal(HC.resolveTheme('auto', 6), 'riso');
  assert.equal(HC.resolveTheme('auto', 12), 'seaglass');
  assert.equal(HC.resolveTheme('auto', 17), 'kraft');
  assert.equal(HC.resolveTheme('auto', 22), 'nightpaper');
});

test('resolvePattern maps weather to a pattern and passes others through', () => {
  assert.deepEqual(HC.resolvePattern('hatch', 'rain', 45), ['hatch', 45, null]);
  assert.deepEqual(HC.resolvePattern('weather', 'rain', 0), ['lines', 72, 'rain']);
  assert.deepEqual(HC.resolvePattern('weather', 'cloud', 0), ['stipple', 0, null]);
  assert.deepEqual(HC.resolvePattern('weather', 'unknown', 0), ['dots', 15, null]);
});

test('greeting changes through the day', () => {
  assert.equal(HC.greeting(3), 'Good night');
  assert.equal(HC.greeting(7), 'Good morning');
  assert.equal(HC.greeting(13), 'Good afternoon');
  assert.equal(HC.greeting(19), 'Good evening');
  assert.equal(HC.greeting(22), 'Good night');
});

test('formatDuration renders h:mm:ss and never goes negative', () => {
  assert.equal(HC.formatDuration(0), '0:00:00');
  assert.equal(HC.formatDuration(59), '0:00:59');
  assert.equal(HC.formatDuration(3661), '1:01:01');
  assert.equal(HC.formatDuration(8100.9), '2:15:00');
  assert.equal(HC.formatDuration(-5), '0:00:00');
});

test('clockParts handles 12 and 24 hour clocks', () => {
  const d = new Date(2026, 11, 6, 0, 5);
  assert.deepEqual(HC.clockParts(d, false), { hours: '12', minutes: '05', suffix: 'AM' });
  assert.deepEqual(HC.clockParts(d, true), { hours: '00', minutes: '05', suffix: '' });
  const pm = new Date(2026, 11, 6, 19, 41);
  assert.deepEqual(HC.clockParts(pm, false), { hours: '7', minutes: '41', suffix: 'PM' });
});

test('temperature and wind convert units', () => {
  assert.equal(HC.temperature(22, 'C'), '22°');
  assert.equal(HC.temperature(22, 'F'), '72°');
  assert.equal(HC.temperature(-40, 'F'), '-40°');
  assert.equal(HC.windSpeed(14, 'C'), '14 km/h');
  assert.equal(HC.windSpeed(14, 'F'), '9 mph');
});

test('dayOfYear and wordOfTheDay are stable for a date', () => {
  assert.equal(HC.dayOfYear(new Date(2026, 0, 1)), 1);
  assert.equal(HC.dayOfYear(new Date(2026, 11, 31)), 365);
  const words = [['a'], ['b'], ['c']];
  assert.deepEqual(HC.wordOfTheDay(new Date(2026, 0, 1), words), ['b']);
});

test('wind-down nudges only after two hours and only when enabled', () => {
  assert.equal(HC.isLongSession(7199, true), false);
  assert.equal(HC.isLongSession(7200, true), true);
  assert.equal(HC.isLongSession(9000, false), false);
  assert.equal(HC.isQuietHour(22, true), true);
  assert.equal(HC.isQuietHour(4, true), true);
  assert.equal(HC.isQuietHour(5, true), false);
  assert.equal(HC.isQuietHour(23, false), false);
});

test('wind-down hours and the break reminder can be changed', () => {
  assert.equal(HC.isLongSession(3600, true, 3600), true);
  assert.equal(HC.isLongSession(3599, true, 3600), false);
  assert.equal(HC.isLongSession(99999, true, 0), false);           // reminder off
  assert.equal(HC.isQuietHour(21, true, 21, 7), true);
  assert.equal(HC.isQuietHour(6, true, 21, 7), true);
  assert.equal(HC.isQuietHour(7, true, 21, 7), false);
  assert.equal(HC.isQuietHour(0, true, 0, 6), true);               // from midnight
  assert.equal(HC.isQuietHour(23, true, 0, 6), false);
  assert.equal(HC.isQuietHour(3, true, 5, 5), false);              // same hour: none
});

test('a session keeps running through other apps and restarts after the TV was off', () => {
  const start = 1000;
  assert.equal(HC.sessionStart({ start, lastTick: 5000, now: 6000 }), start);
  assert.equal(HC.sessionStart({ start, lastTick: 5000, now: 5000 + 9 * 60e3 }), start);     // throttled timers in the background
  assert.equal(HC.sessionStart({ start, lastTick: 5000, now: 5000 + 11 * 60e3 }), 5000 + 11 * 60e3);
  assert.equal(HC.sessionStart({ start, lastTick: 0, now: 9e9 }), start);
});

test('cycle wraps round and starts from the first item for unknown values', () => {
  assert.equal(HC.cycle(['a', 'b', 'c'], 'a'), 'b');
  assert.equal(HC.cycle(['a', 'b', 'c'], 'c'), 'a');
  assert.equal(HC.cycle(['a', 'b', 'c'], 'zzz'), 'a');
});

test('mergeSettings repairs stale saved settings', () => {
  const defaults = { theme: 'auto', pattern: 'dots', motion: 'calm', order: ['A', 'B'], hidden: [], show: { clock: true, weather: true } };
  const known = { themes: ['moss'], patterns: ['dots', 'lines'], apps: ['A', 'B', 'C'] };
  const s = HC.mergeSettings(defaults, { theme: 'sonoma', pattern: 'gone', motion: 'lively', order: ['B', 'Removed'], hidden: ['Removed', 'A'], show: { weather: false } }, known);
  assert.equal(s.theme, 'auto');
  assert.equal(s.pattern, 'dots');
  assert.equal(s.motion, 'calm');
  assert.deepEqual(s.order, ['B', 'A', 'C']);
  assert.deepEqual(s.hidden, ['A']);
  assert.deepEqual(s.show, { clock: true, weather: false });
});

test('mergeSettings copes with missing or broken saved data', () => {
  const defaults = { theme: 'moss', pattern: 'dots', motion: 'calm', order: [], hidden: [], show: { clock: true } };
  const known = { themes: ['moss'], patterns: ['dots'], apps: ['A'] };
  for (const bad of [undefined, null, 'oops', 42]) {
    const s = HC.mergeSettings(defaults, bad, known);
    assert.equal(s.theme, 'moss');
    assert.deepEqual(s.order, ['A']);
  }
});

test('moveTile swaps with the visible neighbour and skips hidden apps', () => {
  assert.deepEqual(HC.moveTile(['A', 'B', 'C'], [], 'B', 'l'), ['B', 'A', 'C']);
  assert.deepEqual(HC.moveTile(['A', 'B', 'C'], [], 'B', 'r'), ['A', 'C', 'B']);
  assert.deepEqual(HC.moveTile(['A', 'H', 'C'], ['H'], 'C', 'l'), ['C', 'H', 'A']);
  assert.deepEqual(HC.moveTile(['A', 'B'], [], 'A', 'l'), ['A', 'B']);
  const order = ['A', 'B'];
  HC.moveTile(order, [], 'A', 'r');
  assert.deepEqual(order, ['A', 'B'], 'input is not changed');
});

test('pickNext chooses the nearest box in the pressed direction', () => {
  const box = (left, top) => ({ left, top, width: 100, height: 100 });
  const cur = box(200, 200);
  const boxes = [cur, box(350, 200), box(600, 200), box(200, 400), box(380, 450), box(0, 200)];
  assert.equal(HC.pickNext(cur, boxes, 'r'), 1);
  assert.equal(HC.pickNext(cur, boxes, 'd'), 3);
  assert.equal(HC.pickNext(cur, boxes, 'l'), 5);
  assert.equal(HC.pickNext(cur, boxes, 'u'), -1);
});

test('scrollOffset keeps the focused item inside the safe area', () => {
  assert.equal(HC.scrollOffset({ top: 100, bottom: 300, base: 0, offset: 0 }), 0);
  assert.equal(HC.scrollOffset({ top: 1000, bottom: 1200, base: 0, offset: 0 }), 210);
  assert.equal(HC.scrollOffset({ top: 50, bottom: 150, base: 0, offset: 300 }), 0);
  assert.equal(HC.scrollOffset({ top: 1000, bottom: 1100, base: 0, offset: 900 }), 900);
});

test('scrollOffset returns to the very top for anything on the first screen', () => {
  // the first focusable item sits below the clock: moving back up to it shows the top, not just the item
  assert.equal(HC.scrollOffset({ top: 500, bottom: 600, base: 0, offset: 450 }), 0);
  assert.equal(HC.scrollOffset({ top: 480, bottom: 560, base: 56, offset: 300 }), 0);
});

test('ambientNudge stays within range', () => {
  assert.deepEqual(HC.ambientNudge(() => 0), { x: -130, y: -100 });
  assert.deepEqual(HC.ambientNudge(() => 1), { x: 130, y: 100 });
  assert.deepEqual(HC.ambientNudge(() => 0.5), { x: 0, y: 0 });
});

test('remoteAction maps Samsung key codes and keyboard stand-ins', () => {
  assert.deepEqual(HC.remoteAction('ArrowUp'), { type: 'move', dir: 'u' });
  assert.deepEqual(HC.remoteAction('Enter'), { type: 'ok' });
  assert.deepEqual(HC.remoteAction('XF86Back', 10009), { type: 'back' });
  assert.deepEqual(HC.remoteAction('Escape'), { type: 'back' });
  assert.deepEqual(HC.remoteAction('', 403), { type: 'red' });
  assert.deepEqual(HC.remoteAction('2'), { type: 'green' });
  assert.deepEqual(HC.remoteAction('', 405), { type: 'yellow' });
  assert.deepEqual(HC.remoteAction('4'), { type: 'blue' });
  assert.equal(HC.remoteAction('q'), null);
});

test('findInstalledApp matches tile names to installed TV apps', () => {
  const apps = [
    { id: 'sys.settings', name: 'Settings', show: false },
    { id: 'netflix.id', name: 'Netflix', show: true },
    { id: 'prime.id', name: 'Amazon Prime Video', show: true },
    { id: 'disney.id', name: 'Disney Plus', show: true },
    { id: 'yt.id', name: 'YouTube', show: true },
    { id: 'ytkids.id', name: 'YouTube Kids', show: true },
  ];
  assert.equal(HC.findInstalledApp('Netflix', apps), 'netflix.id');
  assert.equal(HC.findInstalledApp('Prime Video', apps), 'prime.id');
  assert.equal(HC.findInstalledApp('Disney+', apps), 'disney.id');
  assert.equal(HC.findInstalledApp('YouTube', apps), 'yt.id', 'exact match beats a longer name');
  assert.equal(HC.findInstalledApp('Settings', apps), null, 'hidden system apps are skipped');
  assert.equal(HC.findInstalledApp('Spotify', apps), null);
  assert.equal(HC.findInstalledApp('Netflix', null), null);
});

test('findInstalledApp uses the ids seen on a real Samsung TV', () => {
  // a slice of getAppsInfo() from an S90H (Tizen 10)
  const apps = [
    { id: '9Ur5IzDKqV.TizenYouTube', name: 'YouTube', show: true },
    { id: 'com.samsung.tv.cobalt-yt', name: 'Youtube', show: true },
    { id: 'com.samsung.tv.cobalt-ytkids', name: 'YoutubeKids', show: true },
    { id: 'org.tizen.primevideo-dummy', name: 'Prime Video', show: true },
    { id: 'org.tizen.primevideo', name: 'Prime Video', show: true },
    { id: 'org.tizen.tv-viewer', name: 'tv-viewer', show: false },
    { id: 'rJeHak5zRg.Spotify', name: 'Spotify - Music and Podcasts', show: true },
    { id: 'com.samsung.tv.aria-dummy', name: 'Apple TV', show: true },
    { id: 'com.samsung.tv.aria-video', name: 'Apple TV', show: true },
    { id: '73iTZRTc34.Stan', name: 'Stan', show: true },
  ];
  assert.equal(HC.findInstalledApp('Live TV', apps), 'org.tizen.tv-viewer', 'Live TV is a hidden system app');
  assert.equal(HC.findInstalledApp('YouTube', apps), 'com.samsung.tv.cobalt-yt');
  assert.equal(HC.findInstalledApp('Prime Video', apps), 'org.tizen.primevideo', 'not the -dummy twin');
  assert.equal(HC.findInstalledApp('Apple TV', apps), 'com.samsung.tv.aria-video');
  assert.equal(HC.findInstalledApp('Spotify', apps), 'rJeHak5zRg.Spotify');
  assert.equal(HC.findInstalledApp('Stan', apps), '73iTZRTc34.Stan');
  assert.equal(HC.findInstalledApp('Plex', apps), null);
  assert.equal(HC.findInstalledApp('Prime Video', apps.filter((a) => a.id !== 'org.tizen.primevideo')), null, 'a stand-in alone opens nothing');
});

test.describe('saved settings', () => {
  const defaults = () => ({ theme: 'auto', unit: 'C', order: ['A', 'B'], hidden: [], show: { clock: true, weather: true } });
  const kids = () => ({ ...defaults(), theme: 'riso', hidden: ['B'] });
  const defaultsFor = (id) => (id === 'kids' ? kids() : defaults());

  test('settingsDiff keeps only what differs from the defaults', () => {
    assert.deepEqual(HC.settingsDiff(defaults(), defaults()), {});
    const s = { ...defaults(), unit: 'F', order: ['B', 'A'], show: { clock: true, weather: false } };
    assert.deepEqual(HC.settingsDiff(defaults(), s), { unit: 'F', order: ['B', 'A'], show: { weather: false } });
    assert.deepEqual(HC.settingsDiff(kids(), { ...kids(), hidden: [] }), { hidden: [] });
  });

  test('a new install starts fresh at the current version', () => {
    const { store, migrated } = HC.loadStore({}, defaultsFor);
    assert.equal(migrated, false);
    assert.deepEqual(store, { v: HC.SETTINGS_VERSION, cur: 'you', ask: false, data: {} });
  });

  test('v4 settings, saved in full, keep only the changes', () => {
    const v4 = { cur: 'kids', ask: true, data: { you: { ...defaults(), unit: 'F' }, kids: { ...kids(), theme: 'moss' } } };
    const { store, migrated } = HC.loadStore({ 'tvl.v4': JSON.stringify(v4) }, defaultsFor);
    assert.equal(migrated, true);
    assert.deepEqual(store, { v: HC.SETTINGS_VERSION, cur: 'kids', ask: true, data: { you: { unit: 'F' }, kids: { theme: 'moss' } } });
  });

  test('the oldest single-profile settings become the You profile', () => {
    const { store } = HC.loadStore({ 'tvl.settings': JSON.stringify({ ...defaults(), theme: 'kraft' }) }, defaultsFor);
    assert.deepEqual(store.data, { you: { theme: 'kraft' } });
  });

  test('a changed default reaches settings saved after migration', () => {
    const { store } = HC.loadStore({ 'tvl.v4': JSON.stringify({ data: { you: defaults() } }) }, defaultsFor);
    const newer = { ...defaults(), unit: 'F' };
    const merged = { ...newer, ...store.data.you };
    assert.equal(merged.unit, 'F');
  });

  test('current settings load as saved, and unreadable values start fresh', () => {
    const saved = { v: HC.SETTINGS_VERSION, cur: 'guest', ask: false, data: { guest: { h24: true } } };
    assert.deepEqual(HC.loadStore({ [HC.STORAGE_KEY]: JSON.stringify(saved) }, defaultsFor), { store: saved, migrated: false });
    assert.equal(HC.loadStore({ [HC.STORAGE_KEY]: '{oops' }, defaultsFor).store.cur, 'you');
  });
});

test.describe('live weather', () => {
  const sample = {
    current: { temperature_2m: 21.6, relative_humidity_2m: 57.4, weather_code: 61, wind_speed_10m: 13.5, is_day: 0 },
    daily: {
      time: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
      weather_code: [61, 0, 2, 45, 71, 95], temperature_2m_max: [24.6, 27, 24, 18, 20, 26], temperature_2m_min: [13.5, 15, 14, 12, 13, 16],
      sunrise: ['2026-12-07T05:55'], sunset: ['2026-12-07T20:41'],
    },
  };

  test('parseForecast turns an Open-Meteo response into the card', () => {
    const w = HC.parseForecast(sample);
    assert.equal(w.t, 22); assert.equal(w.c, 'Light rain'); assert.equal(w.i, 'rain'); assert.equal(w.isDay, false);
    assert.equal(w.hi, 25); assert.equal(w.lo, 14); assert.equal(w.h, 57); assert.equal(w.w, 14);
    assert.deepEqual(w.d.map((x) => x[0]), ['sun', 'pc', 'fog', 'snow', 'storm']);
    assert.deepEqual(w.d[0], ['sun', 27, 15, '2026-12-08']);
    assert.equal(w.sunset[0], '2026-12-07T20:41');
  });

  test('parseForecast rejects a response without the needed parts', () => {
    assert.equal(HC.parseForecast(null), null);
    assert.equal(HC.parseForecast({ current: {} }), null);
    assert.equal(HC.parseForecast({ current: { temperature_2m: 3 } }), null);
  });

  test('unknown weather codes fall back to cloudy', () => {
    assert.deepEqual(HC.describeWeather(42), ['cloud', 'Cloudy']);
    for (const [icon] of Object.values(HC.WMO)) assert.ok(HC.WEATHER_PATTERN[icon], `${icon} has a wallpaper pattern`);
  });

  test('forecast and place search URLs', () => {
    const u = HC.forecastUrl({ lat: -37.8136, lon: 144.9631 });
    assert.match(u, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=-37\.81&longitude=144\.96&/);
    assert.match(u, /daily=[^&]*sunset/); assert.match(u, /timezone=auto/);
    assert.equal(HC.placeSearchUrl(' São Paulo '), 'https://geocoding-api.open-meteo.com/v1/search?name=S%C3%A3o%20Paulo&count=5&language=en&format=json');
  });

  test('parsePlaces keeps usable results with a readable region', () => {
    const r = HC.parsePlaces({ results: [{ name: 'Hobart', latitude: -42.88, longitude: 147.33, admin1: 'Tasmania', country: 'Australia' }, { name: 'Broken' }] });
    assert.deepEqual(r, [{ name: 'Hobart', detail: 'Tasmania, Australia', lat: -42.88, lon: 147.33 }]);
    assert.deepEqual(HC.parsePlaces({}), []);
  });

  test("formatLocalTime reads the place's own clock time", () => {
    assert.equal(HC.formatLocalTime('2026-12-07T20:41', false), '8:41 pm');
    assert.equal(HC.formatLocalTime('2026-12-07T05:05', true), '05:05');
    assert.equal(HC.formatLocalTime('', false), '');
  });

  test('needsRefresh: nothing cached, another place, or older than 30 minutes', () => {
    const place = { lat: -37.81, lon: 144.96 };
    const now = 1e12;
    assert.equal(HC.needsRefresh(null, place, now), true);
    assert.equal(HC.needsRefresh({ key: '-37.81,144.96', at: now - 10 * 60e3 }, place, now), false);
    assert.equal(HC.needsRefresh({ key: '-37.81,144.96', at: now - 31 * 60e3 }, place, now), true);
    assert.equal(HC.needsRefresh({ key: '1.00,2.00', at: now }, place, now), true);
  });

  test('weatherStatus describes loading, live, offline and old readings', () => {
    const at = new Date(2026, 11, 7, 9, 41).getTime();
    assert.equal(HC.weatherStatus({ cache: null, failed: false, nowMs: at }).state, 'loading');
    assert.deepEqual(HC.weatherStatus({ cache: null, failed: true, nowMs: at }), { state: 'none', text: 'Weather unavailable' });
    assert.deepEqual(HC.weatherStatus({ cache: { at }, failed: false, nowMs: at + 60e3 }), { state: 'live', text: 'Updated 9:41 am' });
    assert.deepEqual(HC.weatherStatus({ cache: { at }, failed: true, nowMs: at + 60e3, h24: true }), { state: 'offline', text: 'Offline · updated 09:41' });
    assert.equal(HC.weatherStatus({ cache: { at }, failed: true, nowMs: at + 4 * 3600e3 }).state, 'old');
  });

  test('migration moves the sample city to one weather location for the TV', () => {
    const defaultsFor = () => ({ unit: 'C', show: {} });
    const v4 = { cur: 'you', data: { you: { city: 'London', unit: 'F' }, kids: { city: 'Melbourne' } } };
    const { store } = HC.loadStore({ 'tvl.v4': JSON.stringify(v4) }, defaultsFor);
    assert.deepEqual(store.place, { name: 'London', lat: 51.51, lon: -0.13 });
    assert.deepEqual(store.data, { you: { unit: 'F' }, kids: {} });
    const mel = HC.loadStore({ 'tvl.v4': JSON.stringify({ data: { you: { city: 'Melbourne' } } }) }, defaultsFor).store;
    assert.equal(mel.place, undefined);
  });
});

test.describe('calendar line', () => {
  const ics = (...events) => ['BEGIN:VCALENDAR', ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');

  test('parseIcs reads titles, times, all-day events and folded lines', () => {
    const ev = HC.parseIcs(ics(
      ['DTSTART;TZID=Australia/Melbourne:20261207T183000', 'SUMMARY:Dinner with Sam\\, Alex'],
      ['DTSTART;VALUE=DATE:20261207', 'SUMMARY:Bin', '  night'],
      ['DTSTART:20261207T020000Z', 'SUMMARY:Call', 'RRULE:FREQ=WEEKLY'],
    ));
    assert.equal(ev.length, 3);
    assert.deepEqual(ev[0], { title: 'Dinner with Sam, Alex', repeats: false, y: 2026, mo: 12, d: 7, allDay: false, h: 18, mi: 30, utc: false });
    assert.equal(ev[1].title, 'Bin night'); assert.equal(ev[1].allDay, true);
    assert.equal(ev[2].utc, true); assert.equal(ev[2].repeats, true);
  });

  test('calendarLine picks the next event today, then an all-day one', () => {
    const ev = HC.parseIcs(ics(
      ['DTSTART:20261207T183000', 'SUMMARY:Dinner'], ['DTSTART:20261207T090000', 'SUMMARY:Breakfast'],
      ['DTSTART;VALUE=DATE:20261207', 'SUMMARY:Bin night'], ['DTSTART:20261208T090000', 'SUMMARY:Tomorrow'],
      ['DTSTART:20261207T120000', 'SUMMARY:Weekly', 'RRULE:FREQ=WEEKLY'],
    ));
    assert.equal(HC.calendarLine(ev, new Date(2026, 11, 7, 8, 0), false), '9:00 am · Breakfast');
    assert.equal(HC.calendarLine(ev, new Date(2026, 11, 7, 9, 10), false), '9:00 am · Breakfast');   // just started
    assert.equal(HC.calendarLine(ev, new Date(2026, 11, 7, 10, 0), true), '18:30 · Dinner');
    assert.equal(HC.calendarLine(ev, new Date(2026, 11, 7, 20, 0), false), 'Today · Bin night');
    assert.equal(HC.calendarLine(ev, new Date(2026, 11, 9, 8, 0), false), '');
  });

  test('long titles are shortened', () => {
    const ev = HC.parseIcs(ics(['DTSTART;VALUE=DATE:20261207', 'SUMMARY:A very long event title that goes on and on']));
    assert.equal(HC.calendarLine(ev, new Date(2026, 11, 7, 8), false), 'Today · A very long event title tha…');
  });

  test('calendarUrl accepts web and webcal links only', () => {
    assert.equal(HC.calendarUrl(' webcal://x.example/a.ics '), 'https://x.example/a.ics');
    assert.equal(HC.calendarUrl('https://x.example/a.ics'), 'https://x.example/a.ics');
    assert.equal(HC.calendarUrl('javascript:alert(1)'), '');
    assert.equal(HC.calendarUrl('my calendar'), '');
  });
});

test('colour button choices and saved maps', () => {
  assert.deepEqual(HC.keyChoices(['Netflix']), ['theme', 'pattern', 'motion', 'ambient', 'profiles', 'settings', 'app:Netflix', 'none']);
  assert.deepEqual(HC.keyMap(undefined, []), HC.DEFAULT_KEYS);
  assert.deepEqual(HC.keyMap({ red: 'app:Netflix', green: 'app:Gone', yellow: 'none', blue: 'bogus' }, ['Netflix']),
    { red: 'app:Netflix', green: 'pattern', yellow: 'none', blue: 'profiles' });
});

test.describe('profiles', () => {
  const list = () => HC.DEFAULT_PROFILES();
  test('the PIN is needed only to leave Kids for a grown-up profile', () => {
    const [you, , kids] = list();
    assert.equal(HC.needsPin(kids, you, '1234'), true);
    assert.equal(HC.needsPin(kids, null, '1234'), true);           // opening settings
    assert.equal(HC.needsPin(kids, { kids: true }, '1234'), false);
    assert.equal(HC.needsPin(you, kids, '1234'), false);
    assert.equal(HC.needsPin(kids, you, undefined), false);
    assert.equal(HC.needsPin(kids, you, '12a4'), false);
  });
  test('names are tidied and ids are unique', () => {
    assert.equal(HC.cleanName('  Big   Sam  '), 'Big Sam');
    assert.equal(HC.cleanName('A very long name indeed'), 'A very long name');
    assert.equal(HC.cleanName('   '), '');
    assert.equal(HC.newProfileId([{ id: 'p4' }, { id: 'a' }, { id: 'b' }]), 'p5');
  });
  test('there is always a grown-up profile, and the one in use stays', () => {
    const l = list();
    assert.equal(HC.canRemoveProfile(l, 'you', 'you'), false);
    assert.equal(HC.canRemoveProfile(l, 'guest', 'you'), true);
    const two = l.filter((p) => p.id !== 'guest');
    assert.equal(HC.canRemoveProfile(two, 'you', 'kids'), false);   // last grown-up
    assert.equal(HC.canToggleKids(two, 'you'), false);
    assert.equal(HC.canToggleKids(two, 'kids'), true);
    assert.equal(HC.canToggleKids(l, 'guest'), true);
  });
});

test.describe('backup', () => {
  const defaultsFor = () => ({ unit: 'C', show: {} });
  test('a backup round-trips every setting', () => {
    const store = { v: HC.SETTINGS_VERSION, cur: 'kids', ask: true, data: { kids: { theme: 'moss' } }, profiles: HC.DEFAULT_PROFILES(), pin: '1234', place: { name: 'Hobart', lat: -42.88, lon: 147.33 } };
    const text = HC.exportSettings(store, new Date(Date.UTC(2026, 11, 7)));
    const file = JSON.parse(text);
    assert.equal(file.kind, 'halftone-settings'); assert.equal(file.exported, '2026-12-07T00:00:00.000Z');
    assert.deepEqual(HC.importSettings(text, defaultsFor), store);
  });
  test('older backups are upgraded, newer ones and other files refused', () => {
    const old = JSON.stringify({ kind: 'halftone-settings', version: 4, settings: { v: 4, cur: 'you', data: { you: { city: 'London', unit: 'C' } } } });
    const s = HC.importSettings(old, defaultsFor);
    assert.equal(s.v, HC.SETTINGS_VERSION); assert.equal(s.place.name, 'London'); assert.deepEqual(s.data.you, {});
    assert.throws(() => HC.importSettings(JSON.stringify({ kind: 'halftone-settings', settings: { v: 99 } }), defaultsFor), /newer Halftone/);
    assert.throws(() => HC.importSettings('{"a":1}', defaultsFor), /isn't a Halftone backup/);
    assert.throws(() => HC.importSettings('not json', defaultsFor), /isn't a Halftone backup/);
  });
});

test('pixel shift walks a small loop, one step at a time', () => {
  const pts = Array.from({ length: 10 }, (_, n) => HC.pixelShift(n));
  assert.deepEqual(pts[0], { x: 0, y: 0 });
  assert.deepEqual(pts[9], pts[0]);                       // loops
  assert.equal(new Set(pts.slice(0, 9).map((p) => `${p.x},${p.y}`)).size, 9);
  for (let i = 1; i < pts.length; i++) {
    assert.ok(Math.abs(pts[i].x - pts[i - 1].x) <= 4 && Math.abs(pts[i].y - pts[i - 1].y) <= 4, 'never jumps across');
  }
  assert.deepEqual(HC.pixelShift(2, 6), { x: 6, y: 6 });
});

test.describe('installed apps', () => {
  // a slice of getAppsInfo() from an S90H (Tizen 10)
  const tv = [
    { id: '9Ur5IzDKqV.TizenYouTube', name: 'YouTube', show: true, iconPath: '/opt/usr/apps/9Ur5IzDKqV/shared/res/yt.png' },
    { id: 'com.samsung.tv.cobalt-yt', name: 'Youtube', show: true },
    { id: 'org.tizen.primevideo-dummy', name: 'Prime Video', show: true },
    { id: 'org.tizen.primevideo', name: 'Prime Video', show: true, iconPath: '/opt/usr/apps/org.tizen.primevideo/shared/res/ignition.png' },
    { id: 'org.tizen.tv-viewer', name: 'tv-viewer', show: false },
    { id: 'rJeHak5zRg.Spotify', name: 'Spotify - Music and Podcasts', show: true },
    { id: '3KA0pm7a7V.TubiTV', name: 'Tubi - Free Movies ＆ TV', show: true },
    { id: '73iTZRTc34.Stan', name: 'Stan', show: true },
    { id: 'yL49PNFmjW.PromotionApp', name: 'Samsung Promotion', show: true },
    { id: '26emanual3.emanual', name: 'User Guide', show: true },
    { id: 'HltnLnchr0.Halftone', name: 'Halftone', show: true },
    { id: 'org.tizen.wizard.something', name: 'wizard', show: true },
    { id: 'com.samsung.tv.csfs', name: 'csfs', show: false },
    { id: 'HEPsqFNie0.tvplusstandalone', name: 'Samsung TV Plus', show: false },
  ];

  test('appCatalog keeps real apps with friendly names', () => {
    const cat = HC.appCatalog(tv, 'HltnLnchr0.Halftone');
    assert.deepEqual(cat.map((a) => a.name), ['Live TV', 'Prime Video', 'Spotify', 'Stan', 'Tubi', 'YouTube']);
    assert.equal(cat.find((a) => a.name === 'YouTube').id, 'com.samsung.tv.cobalt-yt', 'the alias is dropped');
    assert.equal(cat.find((a) => a.name === 'Prime Video').id, 'org.tizen.primevideo', 'not the stand-in');
    assert.match(cat.find((a) => a.name === 'Prime Video').icon, /ignition\.png$/);
    assert.deepEqual(HC.appCatalog(null), []);
  });

  test('cleanAdded drops broken, duplicate and built-in entries', () => {
    assert.deepEqual(HC.cleanAdded([{ id: 'a.Stan', name: ' Stan ' }, { id: 'a.Stan', name: 'Stan 2' }, { id: 'x', name: 'Netflix' }, { name: 'No id' }, 'junk'], ['Netflix']),
      [{ id: 'a.Stan', name: 'Stan' }]);
    assert.deepEqual(HC.cleanAdded(undefined), []);
  });

  test('addableApps leaves out apps already on the row', () => {
    const cat = HC.appCatalog(tv, 'HltnLnchr0.Halftone');
    const left = HC.addableApps(cat, ['Live TV', 'YouTube', 'Stan'], (n) => HC.findInstalledApp(n, tv));
    assert.deepEqual(left.map((a) => a.name), ['Prime Video', 'Spotify', 'Tubi']);
  });

  test('mergeSettings keeps added tiles in the row order', () => {
    const known = { themes: ['moss'], patterns: ['dots'], apps: ['Netflix', 'YouTube'] };
    const d = { theme: 'auto', pattern: 'dots', motion: 'calm', order: ['Netflix', 'YouTube'], hidden: [], show: {} };
    const s = HC.mergeSettings(d, { added: [{ id: 'a.Stan', name: 'Stan' }], order: ['Stan', 'YouTube'], hidden: ['Stan', 'Gone'] }, known);
    assert.deepEqual(s.order, ['Stan', 'YouTube', 'Netflix']);
    assert.deepEqual(s.hidden, ['Stan']);
    assert.deepEqual(HC.mergeSettings(d, {}, known).added, []);
  });
});

test('appInitials and iconDarkness', () => {
  assert.equal(HC.appInitials('Stan'), 'S');
  assert.equal(HC.appInitials('ABC iview'), 'Ai');
  assert.equal(HC.appInitials('10 play'), '1p');
  assert.equal(HC.appInitials(''), '?');
  // 8x8 icons, 4x4 cells; marks sit inside the top-left cell, away from the edge
  const icon = (plateRgba, markRgba) => {
    const px = new Uint8ClampedArray(8 * 8 * 4);
    for (let i = 0; i < 64; i++) px.set(plateRgba, i * 4);
    for (let y = 1; y < 4; y++) for (let x = 1; x < 4; x++) px.set(markRgba, (y * 8 + x) * 4);
    return px;
  };
  const round = (a) => a.map((v) => Math.round(v * 100) / 100);
  assert.deepEqual(round(HC.iconDarkness(icon([255, 255, 255, 255], [0, 0, 0, 255]), 8, 4)), [1, 0, 0, 0], 'dark mark on a white plate');
  assert.deepEqual(round(HC.iconDarkness(icon([120, 120, 160, 255], [255, 255, 255, 255]), 8, 4)), [1, 0, 0, 0], 'light mark on a coloured plate: the plate is paper');
  assert.deepEqual(round(HC.iconDarkness(icon([0, 0, 0, 0], [255, 255, 255, 255]), 8, 4)), [1, 0, 0, 0], 'on a transparent icon the shape is the mark');
  assert.deepEqual(HC.iconDarkness(new Uint8ClampedArray(64), 4, 2), [0, 0, 0, 0], 'a blank icon stays blank');
});

test.describe('the first row', () => {
  test('recordRecent keeps the newest first, once each, at most eight', () => {
    let r = [];
    for (const [n, t] of [['A', 1], ['B', 2], ['A', 3]]) r = HC.recordRecent(r, n, t);
    assert.deepEqual(r, [{ name: 'A', t: 3 }, { name: 'B', t: 2 }]);
    for (let i = 0; i < 12; i++) r = HC.recordRecent(r, 'X' + i, 10 + i);
    assert.equal(r.length, HC.MAX_RECENT);
    assert.equal(r[0].name, 'X11');
  });

  test('rowApps follows the mode and skips hidden tiles', () => {
    const s = { order: ['A', 'B', 'C'], hidden: ['C'], recent: [{ name: 'C', t: 3 }, { name: 'B', t: 2 }], pinned: ['A', 'C'] };
    assert.deepEqual(HC.rowApps({ ...s, row: 'recent' }), [{ name: 'B', t: 2 }]);
    assert.deepEqual(HC.rowApps({ ...s, row: 'pinned' }), [{ name: 'A' }]);
    assert.deepEqual(HC.rowApps({ ...s, row: 'off' }), []);
  });

  test('agoText reads like a person would say it', () => {
    const now = Date.UTC(2026, 11, 7, 12);
    assert.equal(HC.agoText(now - 20e3, now), 'Just now');
    assert.equal(HC.agoText(now - 12 * 60e3, now), '12 min ago');
    assert.equal(HC.agoText(now - 3 * 3600e3, now), '3 h ago');
    assert.equal(HC.agoText(now - 26 * 3600e3, now), 'Yesterday');
    assert.equal(HC.agoText(now - 4 * 86400e3, now), '4 days ago');
  });

  test('mergeSettings: a hidden Continue watching row becomes row "off", and bad entries are dropped', () => {
    const known = { themes: [], patterns: ['dots'], apps: ['A', 'B'] };
    const d = { pattern: 'dots', order: ['A', 'B'], hidden: [], row: 'recent', pinned: [], recent: [], show: { continue: true, apps: true } };
    const s = HC.mergeSettings(d, { show: { continue: false }, pinned: ['B', 'B', 'Gone'], recent: [{ name: 'A', t: 5 }, { name: 'Gone', t: 4 }, null] }, known);
    assert.equal(s.row, 'off');
    assert.equal('continue' in s.show, false);
    assert.deepEqual(s.pinned, ['B']);
    assert.deepEqual(s.recent, [{ name: 'A', t: 5 }]);
    assert.equal(HC.mergeSettings(d, {}, known).row, 'recent');
    assert.equal(HC.mergeSettings(d, { row: 'pinned' }, known).row, 'pinned');
  });
});

test('inputList turns the TV\'s sources into the Inputs row', () => {
  // VIDEOSOURCE from the S90H
  const vs = { connected: [{ type: 'TV', number: 1, signal: null }, { type: 'HDMI', number: 1, signal: null, editName: null }],
    disconnected: [{ type: 'HDMI', number: 2 }, { type: 'HDMI', number: 3 }] };
  const list = HC.inputList(vs);
  assert.deepEqual(list.map(({ key, label, detail }) => ({ key, label, detail })), [{ key: 'HDMI:1', label: 'HDMI 1', detail: '' }]);
  assert.equal(list[0].source, vs.connected[1], 'the TV\'s own source object, which setSource requires');
  const named = HC.inputList({ connected: [{ type: 'HDMI', number: 2, editName: 'Apple TV' }, { type: 'HDMI', number: 3, signal: false }] });
  assert.deepEqual(named.map((i) => [i.label, i.detail]), [['HDMI 2', 'Apple TV'], ['HDMI 3', 'No signal']]);
  assert.deepEqual(HC.inputList(null), []);
});

test('tunerSource finds the TV tuner so Live TV can switch back to it', () => {
  const tv = { type: 'TV', number: 1 };
  assert.equal(HC.tunerSource({ connected: [{ type: 'HDMI', number: 1 }, tv] }), tv);
  assert.equal(HC.tunerSource({ connected: [{ type: 'HDMI', number: 1 }] }), null);
  assert.equal(HC.tunerSource(null), null);
});

test('ambientStage dims ambient mode, then hands the screen back to the TV', () => {
  assert.equal(HC.ambientStage(0, 60), 'bright');
  assert.equal(HC.ambientStage(29, 60), 'bright');
  assert.equal(HC.ambientStage(30, 60), 'dim');
  assert.equal(HC.ambientStage(60, 60), 'off');
  assert.equal(HC.ambientStage(15, 30), 'dim');
  assert.equal(HC.ambientStage(600, 0), 'dim');
  assert.equal(HC.ambientStage(5, '0'), 'bright');
});

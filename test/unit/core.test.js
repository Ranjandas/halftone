const test = require('node:test');
const assert = require('node:assert/strict');
const HC = require('../../app/core.js');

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
  assert.deepEqual(HC.resolvePattern('hatch', 'rain', 45), ['hatch', 45]);
  assert.deepEqual(HC.resolvePattern('weather', 'rain', 0), ['lines', 72]);
  assert.deepEqual(HC.resolvePattern('weather', 'cloud', 0), ['stipple', 0]);
  assert.deepEqual(HC.resolvePattern('weather', 'unknown', 0), ['dots', 15]);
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

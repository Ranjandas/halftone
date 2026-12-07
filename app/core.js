/* Halftone core: pure logic shared by the launcher UI and the tests.
   No DOM access here, so every function can be unit-tested in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HalftoneCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Parts of the day for the "Follows the day" theme: [fallback start hour, default theme, label, key].
   * With sunrise and sunset known, the parts follow the sun instead (see dayPartBounds).
   */
  const DAYPART = [[5, 'riso', 'Dawn', 'dawn'], [9, 'seaglass', 'Day', 'day'], [16, 'kraft', 'Golden hour', 'golden'], [19, 'nightpaper', 'Night', 'night']];
  const DAY_THEMES = Object.fromEntries(DAYPART.map((p) => [p[3], p[1]]));

  /**
   * Weather icon -> [wallpaper pattern, rotation in degrees, falling motion] for the "Weather" pattern.
   * Falling motion slides the screen downwards: 'rain' (steady), 'storm' (fast) or 'snow' (slow drift).
   */
  const WEATHER_PATTERN = {
    sun: ['dots', 15], pc: ['hatch', 45], cloud: ['stipple', 0], fog: ['stipple', 0],
    rain: ['lines', 72, 'rain'], storm: ['lines', 60, 'storm'], snow: ['dither', 0, 'snow'],
  };
  /** After dark: a clear sky prints as soft rings (moonlight), cloud as a finer, flatter hatch. */
  const WEATHER_PATTERN_NIGHT = { ...WEATHER_PATTERN, sun: ['ripple', 0], pc: ['hatch', 0] };

  /** Which part of the day an hour (0-23) falls in. Hours before 5 am count as night. */
  function dayPart(hour) {
    if (hour < DAYPART[0][0]) return DAYPART[DAYPART.length - 1];
    let part = DAYPART[0];
    for (const p of DAYPART) if (hour >= p[0]) part = p;
    return part;
  }

  /**
   * Sunrise and sunset for a date (YYYY-MM-DD) from a parsed forecast, as minutes after midnight
   * in the place's own time: { rise, set }, or null when the forecast doesn't cover that day.
   */
  function sunTimes(w, date) {
    const i = w && Array.isArray(w.days) ? w.days.indexOf(date) : -1;
    if (i < 0) return null;
    const rise = timeOf((w.sunrise || [])[i]);
    const set = timeOf((w.sunset || [])[i]);
    return rise && set ? { rise: rise.h * 60 + rise.m, set: set.h * 60 + set.m } : null;
  }

  /**
   * When each part of the day starts, in minutes after midnight. Dawn starts 45 minutes before sunrise,
   * day 2 hours after it, golden hour 90 minutes before sunset and night 30 minutes after it.
   * Without sun times, the fixed hours in DAYPART.
   */
  function dayPartBounds(sun) {
    if (!sun) return Object.fromEntries(DAYPART.map((p) => [p[3], p[0] * 60]));
    const golden = sun.set - 90;
    return { dawn: sun.rise - 45, day: Math.min(sun.rise + 120, golden), golden, night: sun.set + 30 };
  }

  /** The part of the day ('dawn', 'day', 'golden' or 'night') at a time in minutes after midnight. */
  function dayPartAt(minutes, sun) {
    const b = dayPartBounds(sun);
    if (minutes >= b.night || minutes < b.dawn) return 'night';
    if (minutes >= b.golden) return 'golden';
    if (minutes >= b.day) return 'day';
    return 'dawn';
  }

  /** A time in the middle of a part of the day, in minutes after midnight (for previewing it). */
  function dayPartMiddle(part, sun) {
    const b = dayPartBounds(sun);
    const next = { dawn: b.day, day: b.golden, golden: b.night, night: b.dawn + 1440 }[part];
    return Math.round((b[part] + next) / 2) % 1440;
  }

  /**
   * The theme actually shown: the chosen one, or for "auto" the theme picked for the part of the day.
   * opts: { minute, sun (from sunTimes), themes (part -> theme key) }.
   */
  function resolveTheme(choice, hour, opts = {}) {
    if (choice !== 'auto') return choice;
    const part = dayPartAt(hour * 60 + (opts.minute || 0), opts.sun || null);
    return (opts.themes && opts.themes[part]) || DAY_THEMES[part];
  }

  /**
   * The concrete [pattern, rotation, falling motion] for a chosen pattern, given the current weather icon
   * and whether the sun is up there. Only the Weather pattern changes with the weather.
   */
  function resolvePattern(choice, weatherIcon, baseRotation, isDay = true) {
    if (choice !== 'weather') return [choice, baseRotation, null];
    const table = isDay === false ? WEATHER_PATTERN_NIGHT : WEATHER_PATTERN;
    const [p, r, fall = null] = table[weatherIcon] || table.sun;
    return [p, r, fall];
  }

  function greeting(hour) {
    if (hour < 5) return 'Good night';
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    if (hour < 21) return 'Good evening';
    return 'Good night';
  }

  const pad = (n) => String(n).padStart(2, '0');

  /** Seconds -> "h:mm:ss". */
  function formatDuration(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }

  /** Clock text parts for a Date: { hours, minutes, suffix }. */
  function clockParts(date, h24) {
    const h = date.getHours();
    return {
      hours: h24 ? pad(h) : String(h % 12 || 12),
      minutes: pad(date.getMinutes()),
      suffix: h24 ? '' : (h < 12 ? 'AM' : 'PM'),
    };
  }

  /** Celsius -> display degrees in the chosen unit ("C" or "F"). */
  function temperature(celsius, unit) {
    return Math.round(unit === 'F' ? celsius * 9 / 5 + 32 : celsius) + '°';
  }

  function windSpeed(kmh, unit) {
    return unit === 'F' ? Math.round(kmh * 0.621) + ' mph' : kmh + ' km/h';
  }

  /** Day of the year, 1-366: used as the morning edition number. */
  function dayOfYear(date) {
    const start = new Date(date.getFullYear(), 0, 0);
    return Math.floor((date - start) / 864e5);
  }

  function wordOfTheDay(date, words) {
    return words[dayOfYear(date) % words.length];
  }

  /** True once a session has run long enough for the gentle wind-down nudge. A threshold of 0 turns it off. */
  function isLongSession(seconds, enabled, thresholdSeconds = 7200) {
    return Boolean(enabled) && thresholdSeconds > 0 && seconds >= thresholdSeconds;
  }

  /**
   * Quiet hours, when the paper warms and dims: from `from` (inclusive) to `to` (exclusive), in hours,
   * wrapping past midnight. Default 10 pm to 5 am. Equal hours mean no quiet hours.
   */
  function isQuietHour(hour, enabled, from = 22, to = 5) {
    if (!enabled || from === to) return false;
    return from < to ? hour >= from && hour < to : hour >= from || hour < to;
  }

  /**
   * What counts as a viewing session: it starts when Halftone opens and keeps running while other apps are
   * on screen (that's the watching). It starts again after ambient mode (nobody was watching), or when the
   * clock jumps by more than `gapMs` between two ticks, which is what happens when the TV was off or asleep.
   * Returns the session's start time.
   */
  function sessionStart({ start, lastTick, now, gapMs = 10 * 60 * 1000 }) {
    return lastTick && now - lastTick > gapMs ? now : start;
  }

  // ---- profiles ----

  const MAX_PROFILES = 6;
  const DEFAULT_PROFILES = () => [
    { id: 'you', name: 'You', ink: 0 }, { id: 'guest', name: 'Guest', ink: 1 }, { id: 'kids', name: 'Kids', ink: 2, kids: true },
  ];
  /** Pictures a profile can show instead of its initial. */
  const AVATARS = ['letter', 'sun', 'star', 'music', 'film', 'globe', 'grid', 'cloud'];

  const validPin = (pin) => /^\d{4}$/.test(String(pin || ''));

  /** Leaving a Kids profile for one that isn't, or opening settings in Kids, needs the PIN when one is set. */
  function needsPin(from, to, pin) {
    return Boolean(validPin(pin) && from && from.kids && !(to && to.kids));
  }

  /** A profile name as typed: trimmed, single-spaced, at most 16 characters. '' when nothing is left. */
  const cleanName = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);

  /** An id no other profile uses. */
  function newProfileId(profiles) {
    const ids = new Set(profiles.map((p) => p.id));
    let n = profiles.length + 1;
    while (ids.has('p' + n)) n++;
    return 'p' + n;
  }

  /** There must always be a grown-up profile, so the Kids PIN can never lock everyone in. */
  const grownUps = (profiles) => profiles.filter((p) => !p.kids).length;
  function canRemoveProfile(profiles, id, current) {
    const p = profiles.find((x) => x.id === id);
    return Boolean(p) && id !== current && profiles.length > 1 && (p.kids || grownUps(profiles) > 1);
  }
  function canToggleKids(profiles, id) {
    const p = profiles.find((x) => x.id === id);
    return Boolean(p) && (p.kids || grownUps(profiles) > 1);
  }

  /** The four colour buttons, in remote order. */
  const COLOURS = ['red', 'green', 'yellow', 'blue'];
  /** What a colour button can do. "app:<name>" opens that app tile. */
  const KEY_ACTIONS = ['theme', 'pattern', 'motion', 'ambient', 'profiles', 'settings', 'none'];
  const DEFAULT_KEYS = { red: 'theme', green: 'pattern', yellow: 'ambient', blue: 'profiles' };

  /** Every choice for a colour button: the fixed actions, then one per app. */
  const keyChoices = (apps) => [...KEY_ACTIONS.slice(0, -1), ...apps.map((a) => 'app:' + a), 'none'];

  /** A saved key map with anything unknown (such as an app that's gone) put back to the default. */
  function keyMap(saved, apps) {
    const ok = keyChoices(apps);
    return Object.fromEntries(COLOURS.map((c) => [c, saved && ok.includes(saved[c]) ? saved[c] : DEFAULT_KEYS[c]]));
  }

  /** Next item in a list, wrapping round; unknown values start from the first. */
  function cycle(list, current) {
    const i = list.indexOf(current);
    return list[(i + 1) % list.length];
  }

  /**
   * Merge saved settings over defaults and repair anything out of date,
   * such as a theme or pattern that no longer exists or apps added since.
   */
  function mergeSettings(defaults, saved, known) {
    const v = saved && typeof saved === 'object' ? saved : {};
    const s = { ...defaults, ...v, show: { ...defaults.show, ...(v.show || {}) } };
    if (s.theme !== 'auto' && !known.themes.includes(s.theme)) s.theme = 'auto';
    if (!known.patterns.includes(s.pattern)) s.pattern = defaults.pattern;
    if (defaults.dayThemes) {
      const dt = { ...defaults.dayThemes, ...(v.dayThemes && typeof v.dayThemes === 'object' ? v.dayThemes : {}) };
      for (const k of Object.keys(defaults.dayThemes)) if (!known.themes.includes(dt[k])) dt[k] = defaults.dayThemes[k];
      s.dayThemes = dt;
    }
    if (!['still', 'calm', 'eink'].includes(s.motion)) s.motion = defaults.motion || 'calm';
    s.added = cleanAdded(s.added, known.apps);
    if (!['printed', 'letter', 'original'].includes(s.icons)) s.icons = defaults.icons || 'printed';
    const apps = [...known.apps, ...s.added.map((a) => a.name)];
    const order = Array.isArray(s.order) ? s.order : [];
    s.order = [...order.filter((n) => apps.includes(n)), ...apps.filter((n) => !order.includes(n))];
    s.hidden = (Array.isArray(s.hidden) ? s.hidden : []).filter((n) => apps.includes(n));
    // the first row: recent apps, pinned apps or nothing (it used to be a "Continue watching" row you could hide)
    if (!ROW_MODES.includes(v.row)) s.row = v.show && v.show.continue === false ? 'off' : (defaults.row || 'recent');
    delete s.show.continue;
    s.pinned = (Array.isArray(s.pinned) ? s.pinned : []).filter((n, i, a) => apps.includes(n) && a.indexOf(n) === i);
    s.recent = (Array.isArray(s.recent) ? s.recent : []).filter((r) => r && apps.includes(r.name) && Number.isFinite(r.t)).slice(0, MAX_RECENT);
    return s;
  }

  // ---- live weather (Open-Meteo, see docs/weather.md) ----

  /** WMO weather codes -> [icon, label]. Icons: sun, pc (partly cloudy), cloud, fog, rain, snow, storm. */
  const WMO = {
    0: ['sun', 'Clear'], 1: ['sun', 'Mainly clear'], 2: ['pc', 'Partly cloudy'], 3: ['cloud', 'Overcast'],
    45: ['fog', 'Fog'], 48: ['fog', 'Fog'],
    51: ['rain', 'Light drizzle'], 53: ['rain', 'Drizzle'], 55: ['rain', 'Heavy drizzle'], 56: ['rain', 'Freezing drizzle'], 57: ['rain', 'Freezing drizzle'],
    61: ['rain', 'Light rain'], 63: ['rain', 'Rain'], 65: ['rain', 'Heavy rain'], 66: ['rain', 'Freezing rain'], 67: ['rain', 'Freezing rain'],
    71: ['snow', 'Light snow'], 73: ['snow', 'Snow'], 75: ['snow', 'Heavy snow'], 77: ['snow', 'Snow grains'],
    80: ['rain', 'Showers'], 81: ['rain', 'Showers'], 82: ['rain', 'Heavy showers'], 85: ['snow', 'Snow showers'], 86: ['snow', 'Snow showers'],
    95: ['storm', 'Thunderstorm'], 96: ['storm', 'Thunderstorm'], 97: ['storm', 'Thunderstorm'], 99: ['storm', 'Thunderstorm'],
  };
  const describeWeather = (code) => WMO[code] || ['cloud', 'Cloudy'];

  /** How often to fetch a new forecast, and when a cached one is too old to call current. */
  const WEATHER_REFRESH_MS = 30 * 60 * 1000;
  const WEATHER_STALE_MS = 3 * 60 * 60 * 1000;

  const DEFAULT_PLACE = { name: 'Melbourne', lat: -37.81, lon: 144.96 };
  /** The sample cities of v0.2 and earlier, for migrating the old "Weather city" setting. */
  const SAMPLE_PLACES = {
    Melbourne: DEFAULT_PLACE,
    London: { name: 'London', lat: 51.51, lon: -0.13 },
    Bengaluru: { name: 'Bengaluru', lat: 12.97, lon: 77.59 },
    'San Francisco': { name: 'San Francisco', lat: 37.77, lon: -122.42 },
  };

  function forecastUrl(place) {
    const q = [
      `latitude=${(+place.lat).toFixed(2)}`, `longitude=${(+place.lon).toFixed(2)}`,
      'current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
      'daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
      'timezone=auto', 'forecast_days=6',
    ];
    return 'https://api.open-meteo.com/v1/forecast?' + q.join('&');
  }

  function placeSearchUrl(name) {
    return `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(String(name).trim())}&count=5&language=en&format=json`;
  }

  /** A cache key for a place, so a cached forecast is only reused for the same spot. */
  const placeKey = (place) => `${(+place.lat).toFixed(2)},${(+place.lon).toFixed(2)}`;

  /** Place search results -> [{ name, detail, lat, lon }]. */
  function parsePlaces(json) {
    const list = json && Array.isArray(json.results) ? json.results : [];
    return list
      .filter((r) => r && typeof r.latitude === 'number' && typeof r.longitude === 'number' && r.name)
      .map((r) => ({ name: r.name, detail: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }));
  }

  /** "HH:MM" from an Open-Meteo local time such as "2026-12-07T20:41". */
  const timeOf = (iso) => { const m = /T(\d{2}):(\d{2})/.exec(iso || ''); return m ? { h: +m[1], m: +m[2] } : null; };

  /** Clock text for an Open-Meteo local time, in the 12- or 24-hour style. */
  function formatLocalTime(iso, h24) {
    const t = timeOf(iso);
    if (!t) return '';
    if (h24) return `${pad(t.h)}:${pad(t.m)}`;
    return `${t.h % 12 || 12}:${pad(t.m)} ${t.h < 12 ? 'am' : 'pm'}`;
  }

  /**
   * An Open-Meteo forecast -> what the weather card shows:
   * { t, c, i, isDay, hi, lo, h, w, d: [[icon, hi, lo, date] x5], sunrise: [iso], sunset: [iso], days: [date] }.
   * Returns null when the response is missing the parts the card needs.
   */
  function parseForecast(json) {
    const c = json && json.current;
    const d = json && json.daily;
    if (!c || !d || !Array.isArray(d.time) || typeof c.temperature_2m !== 'number') return null;
    const [i, label] = describeWeather(c.weather_code);
    const round = (x) => Math.round(x);
    const days = d.time.slice(1, 6).map((date, k) => [describeWeather(d.weather_code[k + 1])[0], round(d.temperature_2m_max[k + 1]), round(d.temperature_2m_min[k + 1]), date]);
    return {
      t: round(c.temperature_2m), c: label, i, isDay: c.is_day !== 0,
      hi: round(d.temperature_2m_max[0]), lo: round(d.temperature_2m_min[0]),
      h: round(c.relative_humidity_2m), w: round(c.wind_speed_10m),
      d: days, days: d.time.slice(), sunrise: (d.sunrise || []).slice(), sunset: (d.sunset || []).slice(),
    };
  }

  /** True when there is no forecast for this place yet, or the cached one is due a refresh. */
  function needsRefresh(cache, place, nowMs, interval = WEATHER_REFRESH_MS) {
    return !cache || cache.key !== placeKey(place) || !(nowMs - cache.at < interval);
  }

  /**
   * The weather card's status line: { state, text }.
   * state is 'loading' (nothing yet), 'live', 'offline' (showing the last good reading after a failure),
   * 'old' (the last reading is hours old) or 'none' (no reading and the last fetch failed).
   */
  function weatherStatus({ cache, failed, nowMs, h24 }) {
    const at = cache && cache.at ? clockParts(new Date(cache.at), h24) : null;
    const when = at ? `${at.hours}:${at.minutes}${at.suffix ? ' ' + at.suffix.toLowerCase() : ''}` : '';
    if (!cache) return failed ? { state: 'none', text: 'Weather unavailable' } : { state: 'loading', text: 'Getting the weather…' };
    if (nowMs - cache.at > WEATHER_STALE_MS) return { state: 'old', text: `Last updated ${when}` };
    if (failed) return { state: 'offline', text: `Offline · updated ${when}` };
    return { state: 'live', text: `Updated ${when}` };
  }

  // ---- calendar line for the morning edition (a private iCal link) ----

  /** Text of an iCal property value: unescape commas, semicolons, backslashes and newlines. */
  const icsText = (v) => String(v).replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

  /**
   * Events from an iCal (.ics) file: [{ title, allDay, utc, y, mo, d, h, mi, repeats }].
   * Times without Z are taken as the TV's own time zone. Repeating events are marked, not expanded.
   */
  function parseIcs(text) {
    const lines = String(text || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const out = [];
    let ev = null;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { ev = {}; continue; }
      if (line === 'END:VEVENT') {
        if (ev && ev.start) out.push({ title: ev.title || 'Event', repeats: Boolean(ev.repeats), ...ev.start });
        ev = null; continue;
      }
      if (!ev) continue;
      const i = line.indexOf(':');
      if (i < 0) continue;
      const name = line.slice(0, i).split(';')[0].toUpperCase();
      const value = line.slice(i + 1);
      if (name === 'SUMMARY') ev.title = icsText(value);
      else if (name === 'RRULE') ev.repeats = true;
      else if (name === 'DTSTART') {
        const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z?))?$/.exec(value.trim());
        if (m) ev.start = { y: +m[1], mo: +m[2], d: +m[3], allDay: !m[4], h: +(m[4] || 0), mi: +(m[5] || 0), utc: m[6] === 'Z' };
      }
    }
    return out;
  }

  /** The TV tuner among the connected sources (the TV's own object), so Live TV can switch back to it. */
  function tunerSource(videoSource) {
    const connected = (videoSource && Array.isArray(videoSource.connected)) ? videoSource.connected : [];
    return connected.find(s => s && s.type === 'TV') || null;
  }

  /** When an event starts, as a Date in the TV's time zone. */
  const eventStart = (e) => (e.utc ? new Date(Date.UTC(e.y, e.mo - 1, e.d, e.h, e.mi)) : new Date(e.y, e.mo - 1, e.d, e.h, e.mi));

  /**
   * The morning edition's calendar line for today: the next timed event that hasn't started more than
   * 15 minutes ago ("6:30 pm · Dinner"), else an all-day event ("Today · Bin night"), else ''.
   */
  function calendarLine(events, now, h24) {
    const sameDay = (a) => a.getFullYear() === now.getFullYear() && a.getMonth() === now.getMonth() && a.getDate() === now.getDate();
    const today = (events || []).filter((e) => !e.repeats).map((e) => ({ e, at: eventStart(e) })).filter((x) => sameDay(x.at));
    const cut = (t) => (t.length > 28 ? t.slice(0, 27).trimEnd() + '…' : t);
    const next = today.filter((x) => !x.e.allDay && x.at.getTime() >= now.getTime() - 15 * 60e3).sort((a, b) => a.at - b.at)[0];
    if (next) {
      const c = clockParts(next.at, h24);
      return `${c.hours}:${c.minutes}${c.suffix ? ' ' + c.suffix.toLowerCase() : ''} · ${cut(next.e.title)}`;
    }
    const allDay = today.find((x) => x.e.allDay);
    return allDay ? `Today · ${cut(allDay.e.title)}` : '';
  }

  /** webcal:// links are https:// links. Anything else that isn't http(s) is refused (returns ''). */
  function calendarUrl(link) {
    const u = String(link || '').trim().replace(/^webcal:\/\//i, 'https://');
    return /^https?:\/\/\S+$/i.test(u) ? u : '';
  }

  /** Where settings live, and the shape they are saved in. Bump the version and add a step to MIGRATIONS to change it. */
  const STORAGE_KEY = 'halftone.settings';
  const SETTINGS_VERSION = 6;
  const LEGACY_KEYS = ['tvl.v4', 'tvl.settings'];

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /**
   * Only the settings that differ from the defaults. Saving these, not everything, means a default
   * changed in a later version reaches people who never touched that setting.
   */
  function settingsDiff(defaults, s) {
    const out = {};
    for (const k of Object.keys(s || {})) {
      if (k === 'show') {
        const show = {};
        for (const [sec, on] of Object.entries(s.show || {})) if (!defaults.show || defaults.show[sec] !== on) show[sec] = on;
        if (Object.keys(show).length) out.show = show;
      } else if (!same(s[k], defaults[k])) out[k] = s[k];
    }
    return out;
  }

  /**
   * Steps that bring a saved store up to the next version. Each takes the store at version n-1 and
   * the per-profile defaults, and returns the store at version n.
   */
  const MIGRATIONS = {
    // v4 saved every setting in full (written on the first run); keep only what differs from the defaults
    5: (store, defaultsFor) => ({
      ...store,
      data: Object.fromEntries(Object.entries(store.data || {}).map(([id, s]) => [id, settingsDiff(defaultsFor(id), s)])),
    }),
    // the sample "Weather city" per profile becomes one real place for the whole TV, taken from the current profile
    6: (store) => {
      const data = Object.fromEntries(Object.entries(store.data || {}).map(([id, s]) => {
        const { city, ...rest } = s || {};
        return [id, rest];
      }));
      const city = ((store.data || {})[store.cur || 'you'] || {}).city || ((store.data || {}).you || {}).city;
      const place = SAMPLE_PLACES[city];
      return place && place !== DEFAULT_PLACE ? { ...store, data, place } : { ...store, data };
    },
  };

  /**
   * Read the saved store from raw storage values ({ key: string or null }), upgrading older formats.
   * Returns { store, migrated }, where migrated is true when the caller should save the result
   * and remove the legacy keys. Unreadable values start fresh.
   */
  function loadStore(raw, defaultsFor) {
    const parse = (k) => { try { return JSON.parse(raw[k] || 'null'); } catch (e) { return null; } };
    const fresh = { v: SETTINGS_VERSION, cur: 'you', ask: false, data: {} };
    let store = parse(STORAGE_KEY);
    let migrated = false;
    if (!store || typeof store !== 'object') {
      const v4 = parse('tvl.v4');
      const v1 = parse('tvl.settings');
      if (v4 && typeof v4 === 'object') store = { ...v4, v: 4 };
      else if (v1 && typeof v1 === 'object') store = { v: 4, data: { you: v1 } };
      else return { store: fresh, migrated: false };
      migrated = true;
    }
    for (let n = (store.v || 4) + 1; n <= SETTINGS_VERSION; n++) { store = { ...MIGRATIONS[n](store, defaultsFor), v: n }; migrated = true; }
    const data = store.data && typeof store.data === 'object' ? store.data : {};
    return { store: { ...fresh, ...store, data }, migrated };
  }

  /**
   * Swap an app tile with its visible neighbour. Hidden apps keep their place.
   * Returns a new order array (the input is not changed).
   */
  function moveTile(order, hidden, name, dir) {
    const out = order.slice();
    const visible = out.filter((n) => !hidden.includes(n));
    const i = visible.indexOf(name);
    const j = i + (dir === 'l' ? -1 : 1);
    if (i < 0 || j < 0 || j >= visible.length) return out;
    const a = out.indexOf(visible[i]);
    const b = out.indexOf(visible[j]);
    [out[a], out[b]] = [out[b], out[a]];
    return out;
  }

  /**
   * Spatial navigation for the D-pad: from the current box, pick the best box in a direction.
   * Boxes are {left, top, width, height}. Returns the index into `boxes`, or -1.
   */
  function pickNext(current, boxes, dir) {
    const ax = current.left + current.width / 2;
    const ay = current.top + current.height / 2;
    let best = -1;
    let bestScore = Infinity;
    boxes.forEach((r, i) => {
      if (r === current) return;
      const dx = r.left + r.width / 2 - ax;
      const dy = r.top + r.height / 2 - ay;
      const primary = { l: -dx, r: dx, u: -dy, d: dy }[dir];
      const offAxis = dir === 'l' || dir === 'r' ? Math.abs(dy) : Math.abs(dx);
      if (primary <= 4) return;
      const score = primary + offAxis * 2.2;
      if (score < bestScore) { bestScore = score; best = i; }
    });
    return best;
  }

  /**
   * How far to scroll a column so a focused item stays inside the screen.
   * top/bottom are the item's edges inside the column; base is where the column starts on screen.
   */
  function scrollOffset({ top, bottom, base, offset, viewport = 1080, margin = 90 }) {
    let off = offset;
    if (base + bottom - off > viewport - margin) off = base + bottom - (viewport - margin);
    if (base + top - off < margin) off = Math.max(0, base + top - margin);
    // Anything that fits on the first screen shows the first screen, so moving back up always
    // returns to the very top (the clock and header above the first focusable item).
    if (base + bottom <= viewport - margin) off = 0;
    return off;
  }

  /**
   * How ambient mode looks after it has been on for `mins` minutes, to spare an OLED panel: 'bright' at first,
   * 'dim' from halfway (at most 30 minutes in), and 'off' (black, handed back to the TV) once `limit` minutes
   * have passed. A limit of 0 means ambient mode stays on, dimmed after 30 minutes.
   */
  function ambientStage(mins, limit) {
    const lim = Number(limit) > 0 ? Number(limit) : 0;
    if (lim && mins >= lim) return 'off';
    return mins >= Math.min(30, lim ? lim / 2 : 30) ? 'dim' : 'bright';
  }

  /** A small random nudge for the ambient clock, so no pixel stays lit in one place. */
  function ambientNudge(random = Math.random, range = { x: 130, y: 100 }) {
    return {
      x: Math.round(random() * range.x * 2 - range.x),
      y: Math.round(random() * range.y * 2 - range.y),
    };
  }

  /**
   * OLED care: where the home screen sits at a step of its slow pixel shift. It walks a 3 x 3 grid of
   * offsets `step` pixels apart (in a loop, never jumping across), so no edge or letter stays on the same
   * pixels for long. Returns { x, y }.
   */
  const SHIFT_PATH = [[0, 0], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  function pixelShift(n, step = 4) {
    const [x, y] = SHIFT_PATH[((n % SHIFT_PATH.length) + SHIFT_PATH.length) % SHIFT_PATH.length];
    return { x: x * step, y: y * step };
  }

  /** Remote keys: Samsung key codes, with keyboard stand-ins for the browser demo. */
  function remoteAction(key, keyCode) {
    const dirs = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
    if (dirs[key]) return { type: 'move', dir: dirs[key] };
    if (key === 'Enter' || key === ' ') return { type: 'ok' };
    if (key === 'Escape' || key === 'Backspace' || keyCode === 10009) return { type: 'back' };
    if (key === 's' || key === 'S' || keyCode === 10133) return { type: 'settings' };
    if (key === 'm' || key === 'M') return { type: 'moveTile' };
    if (key === '1' || keyCode === 403) return { type: 'red' };
    if (key === '2' || keyCode === 404) return { type: 'green' };
    if (key === '3' || keyCode === 405) return { type: 'yellow' };
    if (key === '4' || keyCode === 406) return { type: 'blue' };
    return null;
  }

  /** Compare app names loosely: "Disney+" matches "Disney Plus", "Prime Video" matches "Amazon Prime Video". */
  function normaliseName(name) {
    return String(name || '').toLowerCase().replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '');
  }

  /**
   * Known app ids on Samsung TVs for the default tiles, best first. Live TV is a hidden system app, and some
   * apps have a second "-dummy" entry or a launcher alias, so a name search alone picks the wrong one.
   */
  const KNOWN_APPS = {
    livetv: ['org.tizen.tv-viewer'],
    youtube: ['com.samsung.tv.cobalt-yt', '9Ur5IzDKqV.TizenYouTube'],
    netflix: ['org.tizen.netflix-app', '3201907018807'],
    primevideo: ['org.tizen.primevideo', '3201910019365'],
    disneyplus: ['MCmYXNxgcu.DisneyPlus', '3201901017640'],
    spotify: ['rJeHak5zRg.Spotify', '3201606009684'],
    browser: ['org.tizen.next-browser', 'org.tizen.browser'],
    appletv: ['com.samsung.tv.aria-video'],
  };

  /** Stand-in entries that share a real app's name but don't open it. */
  const isStandIn = (id) => /-dummy$/.test(id);

  /**
   * Find the installed TV app for a tile name in the list from tizen.application.getAppsInfo().
   * Known ids come first (they may be hidden system apps, like Live TV); then an exact name match, then a
   * name that contains the tile name. Other hidden apps and stand-in entries are skipped.
   * Returns the app id, or null when nothing matches.
   */
  function findInstalledApp(tileName, apps) {
    const want = normaliseName(tileName);
    if (!want || !Array.isArray(apps)) return null;
    const ids = new Set(apps.filter((a) => a && a.id).map((a) => a.id));
    const known = (KNOWN_APPS[want] || []).find((id) => ids.has(id));
    if (known) return known;
    const visible = apps.filter((a) => a && a.id && a.show !== false && !isStandIn(a.id));
    const exact = visible.find((a) => normaliseName(a.name) === want);
    if (exact) return exact.id;
    const partial = visible
      .filter((a) => normaliseName(a.name).includes(want))
      .sort((x, y) => normaliseName(x.name).length - normaliseName(y.name).length)[0];
    return partial ? partial.id : null;
  }

  // ---- the first row: recent or pinned apps ----
  // The TV doesn't share app history with other apps (getAppsUsageInfo isn't supported on TVs), so "recent"
  // means the apps opened from Halftone.

  const ROW_MODES = ['recent', 'pinned', 'off'];
  const MAX_RECENT = 8;

  /** Note an app opened from Halftone: newest first, once each. */
  function recordRecent(recent, name, now = Date.now()) {
    return [{ name, t: now }, ...(Array.isArray(recent) ? recent : []).filter((r) => r && r.name !== name)].slice(0, MAX_RECENT);
  }

  /** The apps on the first row: [{ name, t? }]. Hidden tiles stay off it. */
  function rowApps(s) {
    const live = (n) => s.order.includes(n) && !s.hidden.includes(n);
    if (s.row === 'recent') return s.recent.filter((r) => live(r.name));
    if (s.row === 'pinned') return s.pinned.filter(live).map((name) => ({ name }));
    return [];
  }

  /** "Just now", "12 min ago", "3 h ago", "Yesterday", "4 days ago". */
  function agoText(t, now = Date.now()) {
    const min = Math.max(0, Math.round((now - t) / 60000));
    if (min < 1) return 'Just now';
    if (min < 60) return `${min} min ago`;
    const h = Math.round(min / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24);
    return d === 1 ? 'Yesterday' : `${d} days ago`;
  }

  // ---- inputs: the TV's connected sources (systeminfo VIDEOSOURCE) ----

  /**
   * The Inputs row from tizen.systeminfo VIDEOSOURCE: connected sources first, in the TV's order,
   * HDMI with its number and any name set on the TV. The tuner is left out (Live TV is an app tile).
   * Returns [{ key, label, detail, source }], where source is the TV's own entry, as tvwindow.setSource needs.
   */
  function inputList(videoSource) {
    const connected = (videoSource && Array.isArray(videoSource.connected)) ? videoSource.connected : [];
    const out = [];
    for (const s of connected) {
      if (!s || typeof s.type !== 'string' || s.type === 'TV') continue;
      const n = Number.isFinite(s.number) ? s.number : 1;
      const base = s.type === 'HDMI' ? `HDMI ${n}` : s.type === 'AV' ? `AV ${n}` : s.type === 'COMP' ? `Component ${n}` : `${s.type} ${n}`;
      const name = typeof s.editName === 'string' && s.editName.trim() ? s.editName.trim().slice(0, 24) : '';
      // tvwindow.setSource needs the TV's own source object, not a copy
      out.push({ key: `${s.type}:${n}`, label: base, detail: name && name !== base ? name : (s.signal === false ? 'No signal' : ''), source: s });
    }
    return out;
  }

  // ---- the TV's installed apps, for adding tiles ----

  /** Friendly names for Samsung's own apps, whose names on the TV are internal ones. */
  const SYSTEM_APPS = {
    'org.tizen.tv-viewer': 'Live TV', 'com.samsung.tv.cobalt-yt': 'YouTube', 'com.samsung.tv.cobalt-ytkids': 'YouTube Kids',
    'com.samsung.tv.cobalt-yttv': 'YouTube TV', 'org.tizen.netflix-app': 'Netflix', 'org.tizen.primevideo': 'Prime Video',
    'com.samsung.tv.aria-video': 'Apple TV', 'org.tizen.next-browser': 'Browser', 'org.tizen.art-app': 'Art Mode',
    'com.samsung.tv.gaminghub': 'Gaming Hub', 'com.samsung.tv.google-photos-ui': 'Google Photos',
    'com.samsung.tv.SmartThingsApp': 'SmartThings', 'com.samsung.tv.mycontents': 'My Contents', 'com.samsung.tv.store': 'Apps',
  };
  /** Store apps whose ids look like real apps but aren't worth a tile. */
  const NOT_APPS = /\.(PromotionApp|emanual)$/;
  /** Launcher aliases of another app that is listed too. */
  const ALIASES = { '9Ur5IzDKqV.TizenYouTube': 'com.samsung.tv.cobalt-yt' };

  /** "Spotify - Music and Podcasts" -> "Spotify", "Tubi - Free Movies ＆ TV" -> "Tubi". */
  function shortAppName(name) {
    return String(name || '').normalize('NFKC').split(/\s+[-–:|]\s+/)[0].trim().slice(0, 24);
  }

  /**
   * The apps people would want a tile for, from tizen.application.getAppsInfo(). The TV lists hundreds of
   * entries and its `show` flag isn't a useful filter, so this keeps store apps (ids like "9Ur5IzDKqV.Stan")
   * and a list of Samsung's own apps, drops stand-ins, aliases and Halftone itself, and sorts by name.
   * Returns [{ id, name, icon }].
   */
  function appCatalog(list, selfId) {
    if (!Array.isArray(list)) return [];
    const ids = new Set(list.filter((a) => a && a.id).map((a) => a.id));
    const out = [];
    const seen = new Set();
    for (const a of list) {
      if (!a || typeof a.id !== 'string' || a.id === selfId || isStandIn(a.id) || NOT_APPS.test(a.id)) continue;
      if (ALIASES[a.id] && ids.has(ALIASES[a.id])) continue;
      const system = SYSTEM_APPS[a.id];
      if (!system && !(/^[A-Za-z0-9]{10}\.[A-Za-z0-9-]+$/.test(a.id) && a.show !== false)) continue;
      const name = system || shortAppName(a.name);
      const key = normaliseName(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({ id: a.id, name, icon: typeof a.iconPath === 'string' ? a.iconPath : '' });
    }
    return out.sort((x, y) => x.name.localeCompare(y.name));
  }

  /** A short mark for a tile with no glyph: "Stan" -> "S", "ABC iview" -> "Ai". */
  function appInitials(name) {
    const words = String(name || '').normalize('NFKC').split(/[^A-Za-z0-9]+/).filter(Boolean);
    if (!words.length) return '?';
    return words.length === 1 ? words[0][0].toUpperCase() : words[0][0].toUpperCase() + words[1][0].toLowerCase();
  }

  /**
   * How much ink each cell of a logo needs, 0 to 1, from its RGBA pixels (size x size).
   * The logo's plate (the colour around its edge) counts as paper, so only the mark is printed,
   * whether it is light on dark or dark on light. On a transparent icon the shape itself is the mark.
   * Values are stretched to the logo's own range and the mid-tones lifted, so the mark prints solid.
   */
  function iconDarkness(px, size, cell) {
    const n = Math.floor(size / cell);
    let r = 0; let g = 0; let b = 0; let a = 0; let edges = 0;
    for (let k = 0; k < size; k++) for (const [x, y] of [[k, 0], [k, size - 1], [0, k], [size - 1, k]]) {
      const i = (y * size + x) * 4; const al = px[i + 3] / 255;
      r += px[i] * al; g += px[i + 1] * al; b += px[i + 2] * al; a += al; edges++;
    }
    const plate = a / edges > 0.5 ? [r / a, g / a, b / a] : null;
    const ink = (i) => {
      const al = px[i + 3] / 255;
      if (!plate) return al;
      const d = Math.hypot(px[i] - plate[0], px[i + 1] - plate[1], px[i + 2] - plate[2]) / 255;
      return Math.min(1, d * 1.6) * al;
    };
    const out = new Array(n * n).fill(0);
    for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
      let sum = 0;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) sum += ink(((cy * cell + y) * size + cx * cell + x) * 4);
      out[cy * n + cx] = Math.max(0, Math.min(1, sum / (cell * cell)));
    }
    const peak = Math.max(...out);
    return peak > 0 ? out.map((v) => Math.pow(v / peak, 0.6)) : out;
  }

  /** Added app tiles as saved: [{ id, name }], without duplicates or clashes with the built-in tiles. */
  function cleanAdded(added, builtIn = []) {
    const out = [];
    for (const a of Array.isArray(added) ? added : []) {
      if (!a || typeof a.id !== 'string' || typeof a.name !== 'string' || !a.id || !a.name.trim()) continue;
      const name = a.name.trim().slice(0, 24);
      if (builtIn.includes(name) || out.some((b) => b.name === name || b.id === a.id)) continue;
      out.push({ id: a.id, name });
    }
    return out;
  }

  /** Catalog apps that aren't on the row yet (a hidden tile counts as on the row). */
  function addableApps(catalog, onRow, findId) {
    const taken = new Set(onRow.map((n) => findId(n)).filter(Boolean));
    const names = new Set(onRow.map(normaliseName));
    return catalog.filter((a) => !taken.has(a.id) && !names.has(normaliseName(a.name)));
  }

  // ---- backup: export and import ----

  const BACKUP_KIND = 'halftone-settings';
  const BACKUP_FILE = 'halftone-settings.json';

  /** Every setting on this TV (all profiles, location, calendar link, PIN) as a JSON backup file. */
  function exportSettings(store, now = new Date()) {
    return JSON.stringify({ kind: BACKUP_KIND, version: SETTINGS_VERSION, exported: now.toISOString(), settings: store }, null, 2);
  }

  /**
   * Read a backup file. Older versions are upgraded the same way saved settings are.
   * Returns the store; throws an Error with a message for people when the file can't be used.
   */
  function importSettings(text, defaultsFor) {
    let file;
    try { file = JSON.parse(text); } catch (e) { throw new Error("That file isn't a Halftone backup."); }
    if (!file || file.kind !== BACKUP_KIND || !file.settings || typeof file.settings !== 'object') throw new Error("That file isn't a Halftone backup.");
    const v = file.settings.v || file.version;
    if (v > SETTINGS_VERSION) throw new Error('That backup is from a newer Halftone. Update this TV first.');
    const { store } = loadStore({ [STORAGE_KEY]: JSON.stringify({ ...file.settings, v }) }, defaultsFor);
    return store;
  }

  return {
    BACKUP_KIND, BACKUP_FILE, exportSettings, importSettings,
    normaliseName, findInstalledApp, KNOWN_APPS, inputList, tunerSource, ROW_MODES, MAX_RECENT, recordRecent, rowApps, agoText, appCatalog, shortAppName, cleanAdded, addableApps, appInitials, iconDarkness,
    DAYPART, DAY_THEMES, sunTimes, dayPartBounds, dayPartAt, dayPartMiddle, WEATHER_PATTERN, WEATHER_PATTERN_NIGHT, dayPart, resolveTheme, resolvePattern, greeting, formatDuration, clockParts,
    temperature, windSpeed, dayOfYear, wordOfTheDay, isLongSession, isQuietHour, cycle, mergeSettings, MAX_PROFILES, DEFAULT_PROFILES, AVATARS, validPin, needsPin, cleanName, newProfileId, canRemoveProfile, canToggleKids, COLOURS, KEY_ACTIONS, DEFAULT_KEYS, keyChoices, keyMap, sessionStart,
    WMO, describeWeather, WEATHER_REFRESH_MS, WEATHER_STALE_MS, DEFAULT_PLACE, SAMPLE_PLACES, forecastUrl, placeSearchUrl,
    placeKey, parsePlaces, formatLocalTime, parseForecast, needsRefresh, weatherStatus,
    parseIcs, eventStart, calendarLine, calendarUrl,
    STORAGE_KEY, SETTINGS_VERSION, LEGACY_KEYS, settingsDiff, loadStore,
    pixelShift, moveTile, pickNext, scrollOffset, ambientNudge, ambientStage, remoteAction,
  };
});

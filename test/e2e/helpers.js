const { expect } = require('@playwright/test');

/** A day offset from today as YYYY-MM-DD, in the browser's time zone. */
const isoDay = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** An Open-Meteo forecast response, partly cloudy and 22° by default. */
function forecast({ code = 2, temp = 22.4, isDay = 1, sunset = '20:41', sunrise = '05:55' } = {}) {
  const days = [0, 1, 2, 3, 4, 5].map(isoDay);
  return {
    timezone: 'Australia/Melbourne', utc_offset_seconds: 39600,
    current: { time: `${days[0]}T09:00`, interval: 900, temperature_2m: temp, relative_humidity_2m: 58, weather_code: code, wind_speed_10m: 14.2, is_day: isDay },
    daily: {
      time: days, weather_code: [code, 0, 2, 61, 3, 0],
      temperature_2m_max: [25.2, 27, 24, 18, 20, 26], temperature_2m_min: [14, 15, 14, 12, 13, 16],
      sunrise: days.map((d) => `${d}T${sunrise}`), sunset: days.map((d) => `${d}T${sunset}`),
    },
  };
}

const json = (body) => ({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });

/**
 * Open a page with Google Fonts blocked (the site pages use them; the app bundles its own) and collect page errors.
 * Weather and place lookups are answered locally: pass `weather` (forecast options, or 'offline') to change them.
 * forecastRequests(page) lists the forecast URLs the page asked for.
 */
const requests = new WeakMap();
const forecastRequests = (page) => requests.get(page) || [];
async function open(page, url, { weather = {}, places = null } = {}) {
  const errors = [];
  requests.set(page, []);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.route(/api\.open-meteo\.com/, (route) => {
    requests.get(page).push(route.request().url());
    return weather === 'offline' ? route.abort('internetdisconnected') : route.fulfill(json(forecast(weather)));
  });
  await page.route(/geocoding-api\.open-meteo\.com/, (route) => route.fulfill(json(places || { results: [
    { name: 'Hobart', latitude: -42.88, longitude: 147.33, country: 'Australia', admin1: 'Tasmania' },
    { name: 'Hobart', latitude: 41.53, longitude: -87.25, country: 'United States', admin1: 'Indiana' },
  ] })));
  await page.route(/ipapi\.co/, (route) => route.fulfill(json({ city: 'Geelong', region: 'Victoria', country_name: 'Australia', latitude: -38.15, longitude: 144.36 })));
  await page.goto(url);
  return errors;
}

/** Press a remote button (keyboard stand-in) a number of times. */
async function press(page, key, times = 1) {
  for (let i = 0; i < times; i++) await page.keyboard.press(key);
}

const focused = (page) => page.evaluate(() => {
  const el = document.activeElement;
  return el ? { app: el.dataset.app || null, act: el.dataset.act || null, tile: el.dataset.tile || null, text: el.textContent.trim() } : null;
});

async function openApp(page, options) {
  const errors = await open(page, '/app/index.html', options);
  await expect(page.locator('#time')).toBeVisible();
  await expect.poll(() => focused(page).then((f) => f && f.app)).toBeTruthy();
  return errors;
}

module.exports = { open, press, focused, openApp, forecast, forecastRequests };

const { expect } = require('@playwright/test');

/** Open a page with Google Fonts blocked (the site pages use them; the app bundles its own) and collect page errors. */
async function open(page, url) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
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

async function openApp(page) {
  const errors = await open(page, '/app/index.html');
  await expect(page.locator('#time')).toBeVisible();
  await expect.poll(() => focused(page).then((f) => f && f.app)).toBeTruthy();
  return errors;
}

module.exports = { open, press, focused, openApp };

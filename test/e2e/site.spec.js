const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');

// The site is tested as built for GitHub Pages: run `npm run build` first (CI does).
const pages = ['/dist/', '/dist/install.html', '/dist/guide.html'];

for (const url of pages) {
  test(`${url} loads cleanly and every link on it works`, async ({ page, request }) => {
    const errors = await open(page, url);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('header nav a[aria-current="page"], header nav a')).not.toHaveCount(0);
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.href));
    const local = [...new Set(hrefs.filter((h) => h.startsWith('http://localhost')).map((h) => h.split('#')[0]))];
    for (const h of local) {
      const res = await request.get(h);
      expect(res.status(), h).toBe(200);
    }
    const anchors = await page.locator('a[href^="#"]').evaluateAll((as) => as.map((a) => a.getAttribute('href').slice(1)));
    for (const id of anchors) expect(await page.locator(`[id="${id}"]`).count(), `#${id}`).toBe(1);
    expect(errors).toEqual([]);
  });
}

test('the home page runs the live demo', async ({ page }) => {
  await open(page, '/dist/');
  const demo = page.frameLocator('iframe[title="Halftone live demo"]');
  await expect(demo.locator('#time')).toHaveText(/^\d{1,2}:\d{2}$/);
});

test('the demo page is the launcher', async ({ page }) => {
  const errors = await open(page, '/dist/demo/');
  await expect(page.locator('#time')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the site reads well on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const url of pages) {
    await open(page, url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, url).toBeLessThanOrEqual(1);
  }
});

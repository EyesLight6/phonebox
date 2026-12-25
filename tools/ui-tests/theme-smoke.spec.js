// The Smoked glass theme: clear cards over a picture, red only as a mark, gauges drawn as tubes from the ring's value.
const { test, expect } = require('@playwright/test');

async function show(page, display = {}, extra = {}) {
  await page.goto('/panel/style.css');
  await page.evaluate(({ display, extra }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false },
      shortcuts: [{ id: 'mute', label: 'Mute', icon: 'volume-x', color: '#f59e0b', cmd: 'builtin:mute', toggle: true }],
      display: { idleReturnSec: 0, theme: 'smoke', ...display },
      pages: [{ id: 'theme', title: 'Theme', widgets: [
        { id: 'gauge', type: 'gauge', x: 0, y: 0, w: 3, h: 4, options: { metric: 'cpu' } },
        { id: 'media', type: 'media', x: 3, y: 0, w: 6, h: 4 },
        { id: 'keys', type: 'shortcuts', x: 9, y: 0, w: 3, h: 4 },
      ] }], ...extra }));
  }, { display, extra });
  await page.goto('/panel/');
  await expect(page.locator('.w-gauge .g-val')).toContainText('%');
}

const style = (locator, prop, pseudo) => locator.evaluate((n, [p, s]) => getComputedStyle(n, s)[p], [prop, pseudo]);

test('the smoke is drawn from a picture that loads, and the cards need no live blur', async ({ page }) => {
  const seen = page.waitForResponse((r) => r.url().endsWith('/theme-smoke.jpg'));
  await show(page);
  expect((await seen).status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'smoke');
  expect(await style(page.locator('body'), 'backgroundImage', '::before')).toContain('theme-smoke.jpg');
  for (const card of await page.locator('.w.card').all()) expect(await style(card, 'backdropFilter')).toBe('none');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('600 16px "PB Figtree"'))).toBe(true);
});

test('a gauge is a tube filled to the value it shows', async ({ page }) => {
  await show(page);
  await expect.poll(() => page.locator('.w-gauge .g-dial').evaluate((n) =>
    Math.abs(Number(n.style.getPropertyValue('--pct')) - Number.parseInt(n.querySelector('.g-val').textContent, 10)))).toBeLessThanOrEqual(1);
  // the reading is under the tube, inside the card
  const [val, card] = await Promise.all(['.w-gauge .g-val', '.w-gauge'].map((s) => page.locator(s).boundingBox()));
  expect(val.y + val.height).toBeLessThanOrEqual(card.y + card.height);
});

test('a key that is on turns white with a red icon', async ({ page }) => {
  await show(page);
  const key = page.locator('.key.toggle');
  expect(await style(key.locator('.k-icon'), 'color')).toBe('rgb(255, 255, 255)');
  await key.click();
  await expect(key).toHaveClass(/\bon\b/);
  await expect.poll(() => style(key.locator('.k-icon'), 'color')).toBe('rgb(184, 16, 30)');
  expect(await style(key.locator('.k-label'), 'color')).toBe('rgb(16, 18, 20)');
});

test('the red stays the red of the theme whatever is playing, and a font chosen by the user wins', async ({ page }) => {
  await show(page, { fontStyle: 'serif', artTint: true });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ambient').trim())).toBe('229, 50, 60');
  expect(await style(page.locator('body'), 'fontFamily')).not.toContain('PB Figtree');
});

test('with Disable shadows on, a card keeps a hairline', async ({ page }) => {
  await show(page, { noShadows: true });
  expect(await style(page.locator('.w-media'), 'boxShadow')).toBe('none');
  expect(await style(page.locator('.w-media'), 'borderTopColor')).toBe('rgba(255, 255, 255, 0.26)');
});

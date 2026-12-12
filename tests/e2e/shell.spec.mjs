// The page shell in three languages: language and direction, the language switch, a clean console,
// no sideways scroll, prices in dollars, and a keyboard that reaches every control with a visible ring.
import { test, expect } from '@playwright/test';

const LANGS = [
  { code: 'he', dir: 'rtl', base: '/' },
  { code: 'en', dir: 'ltr', base: '/en/' },
  { code: 'es', dir: 'ltr', base: '/es/' },
];
const PAGES = ['', 'accessibility/', 'privacy/'];

// The three portfolio screenshots arrive in phase 7 (docs/superpowers/plans). Until then the draft build
// runs with --allow-missing-images and these three, and only these, may 404. Phase 7 deletes this list.
const PENDING_IMAGES = ['portfolio/romy.webp', 'portfolio/shokogi.webp', 'portfolio/manager.webp'];
const pending = url => PENDING_IMAGES.some(p => url.endsWith(p));

function watchConsole(page) {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !pending(m.location().url || '')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => { if (r.status() >= 400 && !pending(r.url())) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}

for (const lang of LANGS) {
  for (const sub of PAGES) {
    const url = lang.base + sub;

    test(`${url}: lang ${lang.code}, dir ${lang.dir}, a clean console`, async ({ page }) => {
      const errors = watchConsole(page);
      await page.goto(url, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('lang', lang.code);
      await expect(page.locator('html')).toHaveAttribute('dir', lang.dir);
      await page.evaluate(async () => {   // walk the page so lazy images and the scene load
        for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); }
      });
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    });

    for (const width of [360, 400, 768, 1280]) {
      test(`${url}: no sideways scroll at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(url, { waitUntil: 'networkidle' });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over).toBeLessThanOrEqual(0);
      });
    }
  }

  test(`${lang.base}: the language switch leads to the same page in each language`, async ({ page, isMobile }) => {
    for (const sub of PAGES) {
      await page.goto(lang.base + sub);
      for (const target of LANGS) {
        const link = page.locator(`header nav a[hreflang="${target.code}"]`).first();
        const href = await link.getAttribute('href');
        const landed = new URL(href, page.url()).pathname;
        expect(landed, `${lang.base + sub} -> ${target.code}`).toBe(target.base + sub);
      }
    }
    // and following one really lands there
    await page.goto(lang.base);
    const other = LANGS.find(l => l.code !== lang.code);
    if (isMobile) await page.locator('.nav__toggle').click();
    await page.locator(`header nav a[hreflang="${other.code}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${other.base.replace(/\//g, '\\/')}$`));
    await expect(page.locator('html')).toHaveAttribute('lang', other.code);
  });

  test(`${lang.base}: every price is in dollars`, async ({ page }) => {
    await page.goto(lang.base);
    const prices = await page.locator('.svc__price').allTextContents();
    expect(prices.length).toBe(8);
    for (const p of prices) expect(p).toContain('$');
    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/₪|ש"ח|NIS|ILS/);
  });
}

test('/en/: Tab reaches every link and control, each with a visible focus ring', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the keyboard walk runs on the desktop layout');
  await page.goto('/en/', { waitUntil: 'networkidle' });
  // every control a person can see and reach: one radio per group (Tab enters a group once), no tabindex=-1.
  // Each gets a number, since two controls can read the same (the WhatsApp link in the nav and the hero).
  const expected = await page.evaluate(() => {
    const seen = new Set(); const out = [];
    for (const el of document.querySelectorAll('a[href], button, input, select, textarea')) {
      if (el.tabIndex < 0 || el.disabled || !el.checkVisibility({ visibilityProperty: true })) continue;
      if (el.closest('[inert], [aria-hidden="true"]')) continue;
      if (el.type === 'radio') { if (seen.has(el.name)) continue; seen.add(el.name); }
      el.dataset.e2e = out.length;
      out.push(`${out.length} ${el.outerHTML.slice(0, 70)}`);
    }
    return out;
  });
  const reached = []; const unringed = [];
  for (let i = 0; i < expected.length + 40; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const ringOf = e => { const c = getComputedStyle(e); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none'; };
      // a visually hidden input shows its ring on the label it sits in (the chips); the prompt's textarea
      // shows it on its box (fx-prompt: .cx-prompt__box:has(:focus-visible))
      const label = el.closest('label');
      const ring = ringOf(el) || (!!label && [...label.querySelectorAll('*')].some(ringOf))
        || [el.parentElement, el.parentElement?.parentElement].some(p => p && ringOf(p));
      // a radio group is one stop: any radio of the group stands for the one counted
      let id = el.dataset.e2e;
      if (id === undefined && el.type === 'radio') id = document.querySelector(`input[type=radio][name="${el.name}"][data-e2e]`)?.dataset.e2e;
      return { key: `${id} ${el.outerHTML.slice(0, 70)}`, id, ring };
    });
    if (!info) continue;
    if (reached.some(r => r.startsWith(`${info.id} `)) && info.id !== undefined) break;   // came round again
    reached.push(info.key);
    if (!info.ring) unringed.push(info.key);
  }
  const reachedIds = new Set(reached.map(r => r.split(' ')[0]));
  for (const e of expected) expect(reachedIds.has(e.split(' ')[0]), `Tab never reached ${e}`).toBe(true);
  expect(unringed).toEqual([]);
});

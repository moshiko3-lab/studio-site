// Portfolio screenshots for the work section (plan task 7.1): node tools/shoot_portfolio.mjs shokogi
// Shoots the live page at 1440 wide (the laptop frame shows its top; the rest is kept for a scroll inside
// the frame), saves a PNG beside the WebP target and a WebP of it (quality 80) for site/portfolio/*.webp.
// romy (its domain is blocked here: build moshiko3-lab/Romyhovav locally) and manager (the app with demo
// names only) are shot from local builds, never from a page with real people's names.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const JOBS = {
  // its menus open on hover; a full-page shot can leave them showing, so they are kept closed as a visitor sees them
  shokogi: { url: 'https://www.shokogi.com/', width: 1440, height: 900, full: 2400, closed: '.skch__drop' },
};
const which = process.argv.slice(2);
if (!which.length || which.some(w => !JOBS[w])) {
  console.error(`usage: node tools/shoot_portfolio.mjs ${Object.keys(JOBS).join('|')}`);
  process.exit(2);
}
fs.mkdirSync('site/portfolio', { recursive: true });
// through the session's proxy when there is one (a cloud session reaches the web only that way)
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const browser = await chromium.launch(proxy ? { proxy: { server: proxy } } : {});
for (const id of which) {
  const job = JOBS[id];
  const page = await browser.newPage({ viewport: { width: job.width, height: job.height } });
  await page.mouse.move(job.width / 2, job.height - 20);     // off the menu: the pointer starts at 0,0, over the nav
  await page.goto(job.url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4000);
  // a sign-up pop-up is the site's, not its design: close it the way a visitor would, by its close button
  for (let i = 0; i < 3; i++) {
    const closed = await page.evaluate(() => {
      const shown = el => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; };
      const btn = [...document.querySelectorAll('button, [role="button"], a')].find(b => shown(b) &&
        /close|dismiss|סגור|cerrar/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.className?.baseVal ?? b.className ?? '') + ' ' + b.textContent.trim().replace(/^[×✕x]$/i, 'close')));
      if (btn) { btn.click(); return true; }
      return false;
    });
    if (!closed) break;
    await page.waitForTimeout(800);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  // walk the page once so lazy pictures load, then back to the top
  for (let y = 0; y < job.full; y += job.height / 2) { await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(250); }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1200);
  if (job.closed) await page.addStyleTag({ content: `${job.closed} { visibility: hidden !important; opacity: 0 !important; }` });
  const out = `site/portfolio/${id}.png`;
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: job.width, height: job.full }, fullPage: true });
  console.log('shot', out);
  await page.close();
}
await browser.close();

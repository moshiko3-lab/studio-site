// The share pictures (og:image, render.py): one 1200 x 630 card per language, site/og-<lang>.png, shown when a
// link to the site is shared on WhatsApp, Facebook, LinkedIn or X; and the phone's home-screen icon,
// site/apple-touch-icon.png (180 x 180).
//   python3 build.py --out dist && (serve dist on 127.0.0.1:8765) && node tools/og.mjs [base-url]
// The card is drawn inside the built page itself, so its words, fonts and logo are the page's: the logo, the
// hero's fact and headline at the start side, and the gallery's samples (site/img/gallery) on a tilted
// plane at the end side. Run it again whenever the hero's words, the logo or the gallery change.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const LANGS = { he: '/', en: '/en/', es: '/es/' };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const CSS = `
html, body { margin: 0 !important; padding: 0 !important; width: 1200px; height: 630px; overflow: hidden; background: #0c0c0b; }
body::before, body::after { content: none !important; }
.og { position: relative; width: 1200px; height: 630px; overflow: hidden; isolation: isolate; color: #f4f0e8;
  background: radial-gradient(70% 90% at var(--gx) 100%, rgb(29 143 184 / .28), transparent 70%), #0c0c0b; font-family: var(--font-display); }
.og__wall { position: absolute; top: -170px; inset-inline-end: -150px; width: 760px; height: 980px; z-index: 0;
  background: var(--img) 0 0 / 760px auto repeat; transform: perspective(1400px) rotateY(var(--ry)) rotateZ(var(--rz)); transform-origin: 50% 50%;
  -webkit-mask: linear-gradient(var(--fade), transparent 4%, #000 30%); mask: linear-gradient(var(--fade), transparent 4%, #000 30%); opacity: .95; }
.og__text { position: absolute; inset-block: 64px 72px; inset-inline-start: 72px; width: 600px; z-index: 1; display: flex; flex-direction: column; }
.og__logo { height: 40px; width: auto; align-self: flex-start; }
.og__logo svg { height: 40px; width: auto; display: block; }
.og__fact { white-space: nowrap; display: inline-flex; align-items: center; gap: 12px; margin: auto 0 22px; font: 500 22px/1.3 var(--font-text); color: #b4afa6; }
.og__fact i { width: 10px; height: 10px; border-radius: 50%; background: #1d8fb8; box-shadow: 0 0 14px #1d8fb8; flex: none; }
.og__h { margin: 0; font-weight: 600; font-size: 58px; line-height: 1.06; letter-spacing: -0.02em; text-wrap: balance; }
.og__h .hero__tail { display: block; color: #1d8fb8; }
`;

const b = await chromium.launch();
for (const [lang, url] of Object.entries(LANGS)) {
  const page = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem('marea-intro', '1'); } catch {} });
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.evaluate(async ({ css, lang }) => {
    const rtl = document.documentElement.dir === 'rtl';
    const logo = document.querySelector('header .logo svg, header [class*="logo"] svg')?.outerHTML || '';
    const fact = document.querySelector('.hero__kicker')?.textContent.trim() || '';
    const h1 = document.querySelector('#hero-h')?.innerHTML || '';
    // the assets folder as the page links it (one level up on /en/ and /es/)
    const assets = document.querySelector('link[href$="styles.css"]').href.replace(/styles\.css$/, '');
    const img = `${assets}img/gallery/${lang}-2048.webp`;
    document.body.innerHTML = `<div class="og" style="--img: url(${img}); --gx: ${rtl ? '18%' : '82%'};
      --ry: ${rtl ? '18deg' : '-18deg'}; --rz: ${rtl ? '5deg' : '-5deg'}; --fade: ${rtl ? 'to left' : 'to right'}">
      <div class="og__wall"></div>
      <div class="og__text"><span class="og__logo">${logo}</span><p class="og__fact"><i></i>${fact}</p>
      <h1 class="og__h">${h1}</h1></div></div>`;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    document.querySelectorAll('script').forEach(s => s.remove());
    await document.fonts.ready;
    await new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = img; });
  }, { css: CSS, lang });
  await page.waitForTimeout(400);
  const out = path.join(root, 'site', `og-${lang}.png`);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log('wrote', out);
  await page.close();
}
// the icon a phone keeps on its home screen: the mark, square to the edges (the phone rounds it itself)
const mark = (await import('node:fs')).readFileSync(path.join(root, 'site/mark.svg'), 'utf8').replace(/rx="16"/, 'rx="0"');
const icon = await (await b.newContext({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 })).newPage();
await icon.setContent(`<style>html,body{margin:0}svg{display:block;width:180px;height:180px}</style>${mark}`);
await icon.screenshot({ path: path.join(root, 'site/apple-touch-icon.png') });
console.log('wrote site/apple-touch-icon.png');
await b.close();

// The 360° gallery's tiles (sphere.js), baked to one picture per language:
//   python3 build.py --out dist && (serve dist on 127.0.0.1:8765) && node tools/bake_gallery.mjs [base-url]
// Every tile is 1024 x 1024: the product, filled exactly as the page fills it, inside its device (a browser
// window, a phone, a printed sheet, a slide) on a deep ground in the product's own accent colour, and nothing
// else: no name, no tags (the client asked for the work alone). Sixteen tiles on a 4 x 4 grid make site/img/gallery/<lang>-4096.webp (desktops) and
// <lang>-2048.webp (phones). The grid's order is the gallery's: the sphere repeats this block in every
// direction, so the two real sites sit on a diagonal, never side by side. Run it again whenever a product
// template, a palette or the copy changes. The PNG it shoots is kept in the OS temp folder, never in site/.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const LANGS = { he: '/', en: '/en/', es: '/es/' };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const shared = JSON.parse(fs.readFileSync(path.join(root, 'content/shared.json'), 'utf8'));
const ACCENT = { p1: '#0f766e', p2: '#f5b301', p3: '#9a3b14', p4: '#2f6b4f', p5: '#a5322a', p6: '#2563eb', p7: '#1d5c63', p8: '#8a5a2b' };
// the block, row by row: real work on the diagonal, the kinds mixed so no two of a kind touch
const ORDER = [
  'romy', 'h_landing', 'svc_flyer', 'h_app',
  'svc_deck', 'h_social', 'svc_website', 'h_automation',
  's_pilates', 'svc_bot', 'shokogi', 'svc_posts10',
  'svc_app', 'h_flyer', 'svc_landing', 'svc_automation',
];
const REAL = { romy: { frame: 'phone', ground: '#8c5a4e' }, shokogi: { frame: 'browser', ground: '#1d6f86' } };
const FRAME = { landing: 'browser', website: 'browser', app: 'browser', chat: 'phone', social: 'phone', flyer: 'sheet', deck: 'slide', automation: 'bare' };

const CSS = `
html, body { margin: 0; background: #07090b; }
body::before, body::after { content: none !important; }
.bk { display: grid; grid-template-columns: repeat(4, 1024px); width: 4096px; direction: ltr; }   /* the atlas is read left to right in every language */
.t { position: relative; width: 1024px; height: 1024px; overflow: hidden; isolation: isolate;
  background: radial-gradient(130% 95% at 50% 0%, color-mix(in oklab, var(--g) 62%, #0b0d10) 0%, color-mix(in oklab, var(--g) 20%, #06080a) 72%); }
.t::after { content: ""; position: absolute; inset: 0; z-index: 4; pointer-events: none; opacity: .35;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .08 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
.dev { position: absolute; z-index: 1; box-shadow: 0 70px 120px -40px rgb(0 0 0 / .85), 0 0 0 1px rgb(255 255 255 / .06); }
.dev .gal__shot { height: 100%; border-radius: 0; box-shadow: none; transform: none !important; }
.dev img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
.browser { left: 80px; right: 80px; top: 92px; height: 840px; border-radius: 22px; overflow: hidden; background: #fff; }
.browser i { display: flex; align-items: center; gap: 10px; height: 46px; padding-inline: 20px; background: #eceae6; border-bottom: 1px solid rgb(0 0 0 / .08); }
.browser i b { width: 13px; height: 13px; border-radius: 50%; background: #c9c5be; }
.browser i u { flex: 1; height: 24px; margin-inline: 18px 40px; border-radius: 8px; background: #fff; }
.browser .scr { height: calc(100% - 47px); }
.phone { left: 50%; top: 62px; width: 430px; height: 900px; margin-left: -215px; padding: 16px; border-radius: 66px; background: #0d0f12;
  box-shadow: 0 70px 120px -40px rgb(0 0 0 / .9), inset 0 0 0 2px rgb(255 255 255 / .12); }
.phone .scr { height: 100%; border-radius: 52px; overflow: hidden; background: #fff; }
.phone::after { content: ""; position: absolute; top: 30px; left: 50%; width: 120px; height: 32px; margin-left: -60px; border-radius: 20px; background: #0d0f12; z-index: 2; }
.sheet { left: 50%; top: 137px; width: 600px; height: 750px; margin-left: -300px; transform: rotate(-3.5deg); background: #fff; }
.slide { left: 70px; right: 70px; top: 263px; height: 497px; border-radius: 14px; overflow: hidden; background: #fff; transform: perspective(1800px) rotateX(6deg); }
.card { left: 104px; right: 104px; top: 130px; height: 640px; border-radius: 28px; overflow: hidden; background: #fff; }
/* the flow stands on the ground itself, no frame round it */
.bare { left: 70px; right: 70px; top: 162px; height: 700px; box-shadow: none; }
.bare .gal__shot { background: none; }
.bare .gal__shot > .pd { width: 92%; --pd-fs: calc(100cqw * .036); }
/* in the phone the post and the chat fill the screen at a size a phone would show */
.phone .gal__shot { background: #fff; }
.phone .gal__shot > .pd { --w: 100cqw; width: 100%; --pd-fs: calc(100cqw * .052); margin-top: 64px; min-height: calc(100% - 64px); }
/* the flyer is the sheet, the deck is the slide: no ground left round either */
.sheet .gal__shot, .slide .gal__shot { background: none; }
.sheet .gal__shot > .pd { height: 100cqh; width: 100cqw; }
.slide .gal__shot > .pd { width: 100%; align-self: stretch; }
`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-gallery-'));
const out = path.join(root, 'site/img/gallery');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [lang, urlPath] of Object.entries(LANGS)) {
  const c = JSON.parse(fs.readFileSync(path.join(root, `content/${lang}.json`), 'utf8'));
  const page = await browser.newPage({ viewport: { width: 4096, height: 4096 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.goto(BASE + urlPath, { waitUntil: 'networkidle' });
  const tiles = ORDER.map(id => {
    if (REAL[id]) {
      const w = shared.work.find(x => x.id === id), item = c.work.items[id];
      return { id, real: true, frame: REAL[id].frame, ground: REAL[id].ground, img: '/assets/' + w.image,
        name: item.title, tags: [c.wall.tag_client, c.types.website] };
    }
    const d = shared.demos[id];
    return { id, frame: FRAME[d.type], type: d.type, ground: ACCENT[d.palette] || '#1d8fb8',
      name: c.demos[id].business, tags: [c.types[d.type], c.wall.tag_sample] };
  });
  await page.evaluate(({ tiles, css, lang, dir }) => {
    const shots = {};
    for (const card of document.querySelectorAll('.gal__card[data-demo]')) shots[card.dataset.demo] ??= card.querySelector('.gal__shot').outerHTML;
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    const win = t => t.real ? `<img src="${t.img}" alt="">` : shots[t.id];
    const dev = t => t.frame === 'browser' ? `<div class="dev browser"><i><b></b><b></b><b></b><u></u></i><div class="scr">${win(t)}</div></div>`
      : `<div class="dev ${t.frame}"><div class="scr" style="height:100%">${win(t)}</div></div>`;
    document.body.innerHTML = `<style>${css}</style><div class="bk">${tiles.map(t =>
      `<div class="t" dir="${dir}" style="--g:${t.ground}">${dev(t)}</div>`).join('')}</div>`;
    document.documentElement.lang = lang;
    window.scrollTo(0, 0);
  }, { tiles, css: CSS, lang, dir: lang === 'he' ? 'rtl' : 'ltr' });
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))]));
  await page.waitForTimeout(600);
  const png = path.join(tmp, `${lang}.png`);
  await page.screenshot({ path: png, clip: { x: 0, y: 0, width: 4096, height: 4096 } });
  await page.close();
  // WebP at two sizes, made by Pillow (isolated mode: nothing from the working folder is imported)
  execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
im.save(sys.argv[2], 'WEBP', quality=82, method=6)
im.resize((2048, 2048), Image.LANCZOS).save(sys.argv[3], 'WEBP', quality=84, method=6)
`, png, path.join(out, `${lang}-4096.webp`), path.join(out, `${lang}-2048.webp`)]);
  console.log(lang, 'baked');
}
await browser.close();
fs.writeFileSync(path.join(out, 'tiles.json'), JSON.stringify(ORDER) + '\n');
console.log('tiles in', tmp);

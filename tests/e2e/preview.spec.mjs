// The preview renderer (site/preview.js): each of the seven product types is drawn from its own template into
// its own frame, inside the result box and with no sideways scroll, at 1280 and at 390 (the two projects);
// and text from the data stays text: markup in it never becomes an element and never runs.
import { test, expect } from '@playwright/test';

const TYPES = {
  landing: { cls: 'pd--landing', frame: 'laptop-phone', photo: true },
  website: { cls: 'pd--website', frame: 'laptop-phone', photo: true },
  flyer: { cls: 'pd--flyer', frame: 'poster', photo: true },
  social: { cls: 'pd--social', frame: 'square', photo: true },
  deck: { cls: 'pd--deck', frame: 'slide', photo: true },
  app: { cls: 'pd--app', frame: 'laptop', photo: false },
  automation: { cls: 'pd--flow', frame: 'panel', photo: false },
};

// what the AI answers, in the schema's shape: once with ordinary copy, once at every limit (40, 60, 120, 24)
const WORDS = {
  en: { business: 'Maple Street Bakery', headline: 'Fresh bread every morning', sub: 'Sourdough, rolls and cakes, baked before seven.', cta: 'Order now', badge: 'Since 1998',
    item: i => ({ title: `Step ${i + 1}`, text: 'Baked in small batches, every day.' }),
    fill: 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam' },
  he: { business: 'המאפייה של רחוב הדקל', headline: 'לחם טרי כל בוקר', sub: 'מחמצת, לחמניות ועוגות, אפויים לפני שבע.', cta: 'להזמנה', badge: 'מאז 1998',
    item: i => ({ title: `שלב ${i + 1}`, text: 'נאפה במנות קטנות, כל יום.' }),
    fill: 'לורם איפסום דולור סיט אמט קונסקטורר אדיפיסינג אלית סת אלמנקום ניסי נון ניבאה דס איאקוליס וולופטה דיאם וסטיבולום את דולור קראס מונט פוסיליס קוויס' },
};
const ICONS = ['croissant', 'calendar', 'map-pin', 'gift', 'star', 'clock'];

function answer(type, lang, long) {
  const w = WORDS[lang];
  const cut = n => w.fill.slice(0, n);
  const base = long
    ? { business: cut(40), headline: cut(60), sub: cut(120), cta: cut(24), badge: cut(24),
        items: ICONS.map(icon => ({ title: cut(40), text: cut(120), icon })) }
    : { business: w.business, headline: w.headline, sub: w.sub, cta: w.cta, badge: w.badge,
        items: [0, 1, 2, 3, 4].map(i => ({ ...w.item(i), icon: ICONS[i] })) };
  return { type, lang, palette: 'p2', fonts: 'f2', icon: 'croissant', ...base };
}

async function draw(page, data) {
  return page.evaluate(async data => {
    const pv = await import('/assets/preview.js');
    const site = JSON.parse(document.getElementById('site-data').textContent);
    document.dispatchEvent(new Event('hero:hold'));   // the gallery stops turning, so the drawn page stays
    const mount = document.querySelector('[data-hero-product]');
    const safe = pv.renderPreview(data, mount, { iconHref: site.iconSprite, icons: site.icons, lang: site.lang,
      basic: site.basic, basicIcons: site.basicIcons, typeNames: site.text.types,
      photos: site.photos, photoDir: site.photoDir, photoSizes: site.photoSizes });
    await document.fonts.ready;
    const img = mount.querySelector('img.pd-photo');
    if (img) { img.loading = 'eager'; await img.decode().catch(() => {}); }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const root = mount.firstElementChild;
    const I = img?.getBoundingClientRect();
    const R = root.getBoundingClientRect();
    const box = mount;
    const pad = 0;
    const B = box.getBoundingClientRect();
    const P = root.getBoundingClientRect();
    return {
      safe, frame: mount.dataset.frame, type: mount.dataset.type, className: root.className,
      lang: root.lang, dir: root.dir, role: root.getAttribute('role'), label: root.getAttribute('aria-label'),
      headline: root.querySelector('[data-slot="headline"]')?.textContent,
      leftovers: root.querySelectorAll('template, [data-look], use:not([href])').length,
      inside: P.left >= B.left + pad - 1 && P.right <= B.right - pad + 1 && P.top >= B.top + pad - 1 && P.bottom <= B.bottom - pad + 1,
      scroll: document.documentElement.scrollWidth - innerWidth,
      photo: img && { src: img.getAttribute('src'), drawn: img.naturalWidth > 0, w: I.width, h: I.height,
        inside: I.left >= R.left - 1 && I.right <= R.right + 1 && I.top >= R.top - 1 && I.bottom <= R.bottom + 1 },
    };
  }, data);
}

for (const lang of ['en', 'he']) {
  const base = lang === 'he' ? '/' : '/en/';
  for (const [type, want] of Object.entries(TYPES)) {
    for (const long of [false, true]) {
      test(`test 5: ${lang} ${type}${long ? ' at every limit' : ''} draws its template in the ${want.frame} frame`, async ({ page }) => {
        await page.goto(base);
        const got = await draw(page, answer(type, lang, long));
        expect(got.type).toBe(type);
        expect(got.frame).toBe(want.frame);
        expect(got.className).toContain(want.cls);
        expect(got.lang).toBe(lang);
        expect(got.dir).toBe(lang === 'he' ? 'rtl' : 'ltr');
        expect(got.role).toBe('img');
        expect(got.label).toContain(got.safe.headline);
        expect(got.headline).toBe(got.safe.headline);
        expect(got.leftovers).toBe(0);   // every template expanded, every icon pointed at the sprite
        expect(got.inside).toBe(true);
        expect(got.scroll).toBeLessThanOrEqual(0);
        if (want.photo) {   // the business's photograph, from the build's list, drawn whole inside the product
          expect(got.photo?.src).toMatch(/assets\/img\/pv\/croissant-360\.webp$/);
          expect(got.photo.drawn).toBe(true);
          expect(got.photo.w).toBeGreaterThan(40);
          expect(got.photo.h).toBeGreaterThan(40);
          expect(got.photo.inside).toBe(true);
        } else {
          expect(got.photo).toBeFalsy();
        }
      });
    }
  }
}

test('test 7: markup in the data is shown as text, makes no element and runs nothing', async ({ page }) => {
  const dialogs = [];
  page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  await page.goto('/en/');
  const evil = '<img src=x onerror=alert(1)>';
  const before = await page.locator('img:not(.pd-photo)').count();
  const got = await draw(page, {
    type: 'flyer', lang: 'en', headline: evil, business: '<script>alert(2)</script>', sub: '"><svg onload=alert(3)>',
    cta: 'javascript:alert(4)', icon: 'x" onmouseover="alert(5)', palette: 'p9"><b>', fonts: 'f1',
    items: [{ title: evil, text: '<a href="javascript:alert(6)">x</a>', icon: '../../evil#x' }, { title: 'Two' }, { title: 'Three' }],
  });
  await page.waitForTimeout(300);
  expect(got.headline).toBe(evil);
  // the markup made no picture: the only picture drawing may add is the template's own photograph (.pd-photo,
  // from the photo list; the hero's frame starts empty, so there is no earlier piece's photograph it replaces)
  expect(await page.locator('img:not(.pd-photo)').count()).toBeLessThanOrEqual(before);
  const mount = page.locator('[data-hero-product]');
  expect(await mount.locator('img:not(.pd-photo)').count()).toBe(0);
  expect(await mount.locator('script, svg[onload], a, [onerror], [onmouseover], [onload]').count()).toBe(0);
  expect(got.safe.icon).toBe('sparkles');          // not in the sprite's list
  expect(got.safe.palette).toBe('p1');             // not a palette
  expect(got.safe.items[0].icon).toBe('sparkles');
  const hrefs = await mount.locator('use').evaluateAll(us => us.map(u => u.getAttribute('href')));
  expect(hrefs.every(h => /assets\/icons\.svg#i-[a-z0-9-]+$/.test(h))).toBe(true);
  expect(dialogs).toEqual([]);
});

test('a category with no photograph on the list keeps its icon and gets no picture', async ({ page }) => {
  await page.goto('/en/');
  const got = await draw(page, { ...answer('flyer', 'en', false), icon: 'calendar' });
  expect(got.safe.icon).toBe('calendar');
  expect(got.photo).toBeFalsy();
  expect(await page.locator('[data-hero-product] .pd-art use').count()).toBe(1);
});

test('test 7: an unknown type falls back to the landing page, and a type cannot break out of the selector', async ({ page }) => {
  await page.goto('/en/');
  const got = await draw(page, { type: 'flyer"],[data-product="app', headline: 'Hello' });
  expect(got.type).toBe('landing');
  expect(got.className).toContain('pd--landing');
});

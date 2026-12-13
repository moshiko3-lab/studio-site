// The basic preview made to look like the visitor's business: its kind's words (site/preview-kinds.json),
// the name and the place they gave. Run: node --test tests/preview/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basicPreview, detectName, detectPlace, detectKind, sanitize, LIMITS, ITEMS } from '../../site/preview.js';

const read = path => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));
const shared = read('content/shared.json');
const kinds = read('site/preview-kinds.json');
const basic = Object.fromEntries(['he', 'en', 'es'].map(l => [l, read(`content/${l}.json`).preview_basic]));
const opts = { basic, basicIcons: shared.basic_icons, icons: shared.icons, kinds };
const sprite = new Set([...readFileSync(new URL('../../site/icons.svg', import.meta.url), 'utf8').matchAll(/id="i-([a-z0-9-]+)"/g)].map(m => m[1]));

test('every kind the keywords find has words in three languages, within the limits, with icons in the sprite', () => {
  const words = readFileSync(new URL('../../site/preview.js', import.meta.url), 'utf8');
  const found = [...words.matchAll(/^\s*\['([a-z0-9-]+)', '/gm)].map(m => m[1]);
  for (const kind of new Set(found.filter(k => sprite.has(k)))) {
    const entry = kinds.kinds[kind];
    assert.ok(entry, `no words for ${kind}`);
    for (const icon of entry.icons) assert.ok(sprite.has(icon), `${kind}: ${icon} is not in the sprite`);
    for (const lang of ['he', 'en', 'es']) {
      const p = entry[lang];
      assert.equal(p.items.length, 3, `${kind} ${lang}`);
      assert.ok(p.sub.includes('{place}'), `${kind} ${lang}: the subtitle has no place`);
      const longest = { he: ' בבוקאס דל טורו', en: ' in Zichron Yaakov', es: ' en Ciudad de México' }[lang];
      assert.ok(p.sub.replace('{place}', longest).length <= LIMITS.sub, `${kind} ${lang}: sub too long`);
      for (const f of ['headline', 'promo']) assert.ok(p[f].length <= LIMITS.headline, `${kind} ${lang} ${f}`);
      for (const f of ['cta', 'badge']) assert.ok(p[f].length <= LIMITS[f], `${kind} ${lang} ${f}`);
      for (const n of p.names) assert.ok(n.length <= LIMITS.business);
    }
  }
});

test('the place, with the language\'s own preposition', () => {
  assert.equal(detectPlace('מאפייה בוטיק בחיפה, רוצה אתר', 'he'), ' בחיפה');
  assert.equal(detectPlace('סטודיו לפילאטיס בבאר שבע', 'he'), ' בבאר שבע');
  assert.equal(detectPlace('a cafe in Panama City', 'en'), ' in Panama City');
  assert.equal(detectPlace('una clínica en Ciudad de Panamá', 'es'), ' en Ciudad de Panamá');
  assert.equal(detectPlace('una clínica en Boquete', 'es'), ' en Boquete');
  assert.equal(detectPlace('a website for my bakery', 'en'), '');
});

test('the business\'s own name, in quotes or after "called", ends before the place and the request', () => {
  assert.equal(detectName('מספרה בשם "הכיסא של דני" בתל אביב'), 'הכיסא של דני');
  assert.equal(detectName('מאפייה בשם לחם אמא בחיפה, רוצה אתר'), 'לחם אמא');
  assert.equal(detectName('a bakery called Sunrise Bakery in Haifa'), 'Sunrise Bakery');
  assert.equal(detectName('mi clínica dental llamada Sonrisa Feliz en Panamá'), 'Sonrisa Feliz');
  assert.equal(detectName('a page for my shop, it is called to attract people'), '');
  assert.equal(detectName('אתר למסעדה שלי'), '');
});

test('a bakery in Haifa gets a bakery\'s page in Hebrew: name, headline, services, button, the city', () => {
  const p = basicPreview('מאפייה בוטיק בחיפה, רוצה אתר עם הזמנות אונליין', 'he', opts);
  const pack = kinds.kinds.croissant.he;
  assert.equal(p.type, 'website');
  assert.ok(pack.names.includes(p.business));
  assert.equal(p.headline, pack.headline);
  assert.ok(p.sub.includes('בחיפה'));
  assert.equal(p.cta, pack.cta);
  assert.deepEqual(p.items.map(i => i.title), pack.items.map(i => i[0]));
  assert.deepEqual(p.items.map(i => i.icon), kinds.kinds.croissant.icons);
});

test('the name the visitor gave wins over the made-up one; a flyer takes the offer as its headline', () => {
  const p = basicPreview('פלייר לפיצריה בשם "נאפולי של יוסי" ברמת גן', 'he', opts);
  assert.equal(p.type, 'flyer');
  assert.equal(p.business, 'נאפולי של יוסי');
  assert.equal(p.headline, kinds.kinds.pizza.he.promo);
  assert.ok(p.sub.includes('ברמת גן'));
});

test('a deck, an app and an automation keep their own structure and take the name', () => {
  for (const [text, type] of [['מצגת למשרד עורכי דין', 'deck'], ['אפליקציה לחדר כושר', 'app'], ['בוט וואטסאפ למספרה', 'automation']]) {
    const plain = basicPreview(text, 'he', { ...opts, kinds: undefined });
    const p = basicPreview(text, 'he', opts);
    assert.equal(p.type, type);
    assert.deepEqual(p.items.map(i => i.title), plain.items.map(i => i.title));
    assert.notEqual(p.business, plain.business);
  }
});

test('words for no known kind stay general; a given name still shows', () => {
  const p = basicPreview('דף נחיתה לעסק שלי', 'he', opts);
  assert.equal(detectKind('דף נחיתה לעסק שלי'), undefined);
  assert.equal(p.business, basic.he.business);
  assert.equal(basicPreview('דף נחיתה לעסק בשם "אור"', 'he', opts).business, 'אור');
});

test('every tailored preview passes sanitize() unchanged in its words and items', () => {
  for (const text of ['I need a website for my bakery called Sunrise Bakery in Haifa', 'Quiero una página para mi clínica dental en Panamá',
    'פוסטים לאינסטגרם לסטודיו ליוגה בתל אביב', 'מספרה בשם "<b>x</b>" בחולון']) {
    const p = basicPreview(text, 'he', opts);
    const s = sanitize(p, { icons: shared.icons });
    for (const f of ['business', 'headline', 'sub', 'cta', 'badge']) assert.equal(s[f], p[f] || s[f], `${text}: ${f}`);
    assert.ok(s.items.length >= ITEMS.min);
  }
});

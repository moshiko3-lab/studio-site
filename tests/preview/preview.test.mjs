// site/preview.js without a browser: the keyword-based basic preview (type, language, icon, colours) and
// sanitize(), which every preview passes through before it is drawn. Run: node --test tests/preview/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basicPreview, clip, detectIcon, detectLang, detectType, fold, sanitize, tokens, ITEMS, LIMITS } from '../../site/preview.js';

const read = name => JSON.parse(readFileSync(new URL(`../../content/${name}.json`, import.meta.url), 'utf8'));
const shared = read('shared');
const basic = Object.fromEntries(['he', 'en', 'es'].map(l => [l, read(l).preview_basic]));
const opts = { basic, basicIcons: shared.basic_icons, icons: shared.icons };

// four sentences in each language, as a visitor would write them
const SENTENCES = [
  ['en', 'I need a website for my bakery with the menu and opening hours', 'website', 'croissant'],
  ['en', 'A flyer for the opening of our pizza place next Friday', 'flyer', 'pizza'],
  ['en', 'Instagram posts for my yoga studio, three a week', 'social', 'activity'],
  ['en', 'I already have a website, I need a WhatsApp bot that books appointments for my clinic', 'automation', 'stethoscope'],
  ['he', 'אני צריך דף נחיתה למספרה שלי עם כפתור לוואטסאפ', 'landing', 'scissors'],
  ['he', 'מצגת למשקיעים על הסטארטאפ שלנו', 'deck', 'laptop'],
  ['he', 'מערכת לניהול תורים וחשבוניות לחדר כושר', 'app', 'dumbbell'],
  ['he', 'פליירים למבצע בחנות הפרחים', 'flyer', 'flower-2'],
  ['es', 'Quiero una página web para mi panadería', 'website', 'croissant'],
  ['es', 'Una presentación para inversionistas de mi empresa de mudanzas', 'deck', 'truck'],
  ['es', 'Automatizar las reservas de mi restaurante con un chatbot', 'automation', 'utensils'],
  ['es', 'Publicaciones para las redes sociales de mi tienda de ropa', 'social', 'shirt'],
];

for (const [lang, text, type, icon] of SENTENCES) {
  test(`basic preview: "${text}" is a ${type} in ${lang}`, () => {
    assert.equal(detectType(text), type);
    assert.equal(detectLang(text, 'en'), lang);
    assert.equal(detectIcon(text), icon);
  });
}

test('a type the visitor already has is not the one they ask for', () => {
  assert.equal(detectType('כבר יש לי אתר, צריך בוט לוואטסאפ'), 'automation');
  assert.equal(detectType('Ya tengo un sitio web, necesito un folleto'), 'flyer');
  assert.equal(detectType('I want my own website'), 'website');   // "own" is not "have"
});

test('a word inside a longer phrase belongs to the phrase', () => {
  assert.equal(detectType('web app for my gym'), 'app');
  assert.equal(detectType('una página de aterrizaje'), 'landing');
  assert.equal(detectType('ניהול רשתות חברתיות לעסק'), 'social');
});

test('no keyword: a landing page with the sparkles icon; ties in language go to the page', () => {
  assert.equal(detectType('something nice for my business'), 'landing');
  assert.equal(detectIcon('qwerty'), 'sparkles');
  assert.equal(detectLang('Pizza Roma', 'es'), 'es');
  assert.equal(detectLang('Pizza Roma', 'he'), 'he');
  assert.equal(detectLang('Logo for Café Luna', 'en'), 'en');   // an accent alone does not make it Spanish
  assert.equal(detectLang('אתר ל-pilates studio שלי', 'en'), 'he');
});

test('folding: Hebrew finals, niqqud, geresh and accents', () => {
  assert.equal(fold('דַּף'), 'דפ');
  assert.equal(fold('נדל"ן'), 'נדלנ');
  assert.equal(fold('Página'), 'pagina');
  assert.deepEqual(tokens('דף-נחיתה, e-commerce!'), ['דפ', 'נחיתה', 'e', 'commerce']);
});

test('basicPreview: the type\'s words in the visitor\'s language, their text as the subtitle, stable colours', () => {
  const text = 'Quiero una página web para mi panadería en el centro';
  const a = basicPreview(text, 'en', opts);
  const b = basicPreview(text, 'he', opts);
  assert.equal(a.lang, 'es');
  assert.equal(a.type, 'website');
  assert.equal(a.headline, basic.es.types.website.headline);
  assert.equal(a.business, basic.es.business);
  assert.equal(a.sub, text);
  assert.equal(a.items.length, basic.es.types.website.items.length);
  assert.deepEqual(a.items.map(i => i.icon), shared.basic_icons.website);
  assert.equal(a.palette, b.palette);   // same text, same colours, on any page
  assert.equal(a.fonts, b.fonts);
  assert.match(a.palette, /^p[1-8]$/);
  assert.match(a.fonts, /^f[1-4]$/);
  assert.deepEqual(sanitize(a, opts), sanitize(sanitize(a, opts), opts));   // already safe
});

test('basic texts: every language has every type, within the schema\'s limits, and icons from the sprite', () => {
  for (const [lang, b] of Object.entries(basic)) {
    assert.ok(b.business.length <= LIMITS.business, `${lang} business`);
    for (const type of ['landing', 'website', 'flyer', 'social', 'deck', 'app', 'automation']) {
      const t = b.types[type];
      assert.ok(t, `${lang} ${type}`);
      assert.ok([...t.headline].length <= LIMITS.headline && [...t.cta].length <= LIMITS.cta && [...t.badge].length <= LIMITS.badge, `${lang} ${type} lengths`);
      assert.ok(t.items.length >= ITEMS.min && t.items.length <= ITEMS.max, `${lang} ${type} items`);
      assert.equal(t.items.length, shared.basic_icons[type].length, `${lang} ${type} icons`);
    }
  }
  for (const names of Object.values(shared.basic_icons)) for (const n of names) assert.ok(shared.icons.includes(n), n);
});

test('sanitize: unknown values fall back, texts are clipped, items are 3 to 6', () => {
  const s = sanitize({ type: 'video', lang: 'fr', palette: 'p9', fonts: 'f7', icon: 'skull',
    items: Array.from({ length: 9 }, (_, i) => ({ title: `T${i}`, text: 'x', icon: i ? 'star' : 'nope' })) }, { ...opts, lang: 'he' });
  assert.equal(s.type, 'landing');
  assert.equal(s.lang, 'he');           // from the page
  assert.equal(s.palette, 'p1');
  assert.equal(s.fonts, 'f1');
  assert.equal(s.icon, 'sparkles');
  assert.equal(s.items.length, 6);
  assert.equal(s.items[0].icon, 'sparkles');
  assert.equal(s.items[1].icon, 'star');
  assert.equal(s.headline, basic.he.types.landing.headline);   // missing: the type's own words
  assert.equal(s.badge, '');            // optional, stays empty
});

test('sanitize: a short list is filled from the basic texts; empty items are dropped', () => {
  const s = sanitize({ type: 'flyer', lang: 'en', items: [{ title: 'Only one' }, { title: '', text: '  ' }, null] }, opts);
  assert.equal(s.items.length, 3);
  assert.equal(s.items[0].title, 'Only one');
  assert.equal(s.items[1].title, basic.en.types.flyer.items[1].title);
  assert.equal(s.items[2].icon, shared.basic_icons.flyer[2]);
});

test('sanitize: control characters and direction overrides are removed, whitespace collapsed', () => {
  const s = sanitize({ headline: 'Safe\u202E txt\u2066 here\u0000\n\tnow', business: 42, sub: { toString: () => 'x' } }, opts);
  assert.equal(s.headline, 'Safe txt here now');
  assert.equal(s.business, basic.en.business);   // not a string: the basic name
  assert.equal(s.sub, '');
  assert.deepEqual(sanitize(null, opts).type, 'landing');
  assert.deepEqual(sanitize('nonsense', opts).items.length, 3);
});

test('clip: by code points, at a word where one is near, with an ellipsis, never over the limit', () => {
  assert.equal(clip('short', 10), 'short');
  assert.equal(clip('one two three four five', 12), 'one two…');
  assert.equal([...clip('א'.repeat(80), 60)].length, 60);
  const emoji = '😀'.repeat(50);
  assert.equal([...clip(emoji, 40)].length, 40);           // 40 characters, not 40 UTF-16 units
  assert.ok(clip(emoji, 40).endsWith('…'));
  assert.equal(clip('word, word, word, word, word, word', 14), 'word, word…');   // no comma before the ellipsis
});

import assert from '../_shared/assert.ts';
import lists from '../_shared/site/lists.json' with { type: 'json' };
import { checkPreview } from './check.ts';
import { answer } from './fixtures.ts';


type Preview = { [key: string]: unknown; type: string; lang: string; business: string; headline: string; items: { title: string; text: string }[] };
const preview = (r: ReturnType<typeof checkPreview>) => (r.ok ? r.preview : assert.ok(false, (r as { reason: string }).reason)) as Preview;

Deno.test('checkPreview: a valid answer passes as sanitize() leaves it', () => {
  const r = checkPreview(answer(), lists, 'he');
  assert.ok(r.ok);
  const p = preview(r);
  assert.equal(p.type, 'landing');
  assert.equal(p.lang, 'en');
  assert.equal(p.headline, 'Pilates by the sea in Haifa');
  assert.equal(p.items.length, 3);
  assert.deepEqual(Object.keys(p).sort(), ['badge', 'business', 'cta', 'fonts', 'headline', 'icon', 'items', 'lang', 'palette', 'sub', 'type']);
});

Deno.test('checkPreview: a value outside the lists is rejected, not quietly replaced', () => {
  const cases: [Record<string, unknown>, string][] = [
    [{ type: 'poster' }, 'type'], [{ lang: 'fr' }, 'lang'], [{ palette: 'p9' }, 'palette'], [{ fonts: 'f5' }, 'fonts'],
    [{ icon: 'rocket' }, 'icon'], [{ icon: 'calendar' }, 'icon'],   // an icon, but not a business photograph
    [{ type: 3 }, 'type'], [{ headline: 5 }, 'headline'], [{ badge: undefined }, 'badge'], [{ items: 'three' }, 'items'],
  ];
  for (const [over, reason] of cases) assert.deepEqual(checkPreview(answer(over), lists), { ok: false, reason }, reason);
  assert.deepEqual(checkPreview([answer()], lists), { ok: false, reason: 'not_object' });
  assert.deepEqual(checkPreview(null, lists), { ok: false, reason: 'not_object' });
});

Deno.test('checkPreview: fewer than 3 items, or 3 with empty ones, is rejected; a bad item too', () => {
  const two = answer().items.slice(0, 2);
  assert.deepEqual(checkPreview(answer({ items: two }), lists), { ok: false, reason: 'too_few_items' });
  assert.deepEqual(checkPreview(answer({ items: [...two, { title: ' ', text: '', icon: 'star' }] }), lists), { ok: false, reason: 'too_few_items' });
  assert.deepEqual(checkPreview(answer({ items: [...two, { title: 'x', text: 'y', icon: 'rocket' }] }), lists), { ok: false, reason: 'item' });
  assert.deepEqual(checkPreview(answer({ items: [...two, { title: 'x', icon: 'star' }] }), lists), { ok: false, reason: 'item' });
  assert.deepEqual(checkPreview(answer({ items: [...two, 'x'] }), lists), { ok: false, reason: 'item' });
});

Deno.test('checkPreview: texts are clipped at a word with "…", items cut to 6, control characters dropped', () => {
  const long = 'Morning reformer classes for every level on the beach in Haifa, with sea views and small groups';
  const items = Array.from({ length: 8 }, (_, i) => ({ title: `Part ${i + 1}`, text: 'x'.repeat(200), icon: 'star' }));
  const p = preview(checkPreview(answer({ headline: long, business: 'Flow\u0007 \u202EPilates', items }), lists));
  assert.ok(Array.from(p.headline as string).length <= 60, p.headline);
  assert.match(p.headline, /…$/);
  assert.ok(long.startsWith((p.headline as string).slice(0, -1)));
  assert.equal(p.business, 'Flow Pilates');
  assert.equal(p.items.length, 6);
  assert.ok(Array.from(p.items[0].text as string).length <= 120);
});

Deno.test('checkPreview: an empty headline or business is rejected; empty item texts (a deck) are fine', () => {
  assert.deepEqual(checkPreview(answer({ headline: '   ' }), lists), { ok: false, reason: 'empty' });
  assert.deepEqual(checkPreview(answer({ business: '' }), lists), { ok: false, reason: 'empty' });
  const slides = ['Cover', 'Problem', 'Plan', 'Numbers', 'Ask'].map(title => ({ title, text: '', icon: 'target' }));
  const p = preview(checkPreview(answer({ type: 'deck', items: slides, cta: '1 / 5' }), lists));
  assert.equal(p.items.length, 5);
});

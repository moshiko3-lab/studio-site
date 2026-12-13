import assert from './assert.ts';
import { isEmail, isPhone, lines, validateLead, validatePreviewInput } from './validate.ts';

const lead = (over: Record<string, unknown> = {}) =>
  ({ name: 'Dana Levi', contact: 'dana@example.com', service: 'landing', message: 'A page for my studio', lang: 'he', website: '', ...over });

Deno.test('validatePreviewInput: 3 to 300 characters after trimming, and a known language', () => {
  assert.deepEqual(validatePreviewInput({ text: '  abc  ', lang: 'he' }), { ok: true, value: { text: 'abc', lang: 'he' } });
  assert.equal(validatePreviewInput({ text: 'x'.repeat(300), lang: 'es' }).ok, true);
  assert.deepEqual(validatePreviewInput({ text: 'ab', lang: 'en' }), { ok: false, fields: ['text'] });
  assert.deepEqual(validatePreviewInput({ text: '   ab   ', lang: 'en' }), { ok: false, fields: ['text'] });
  assert.deepEqual(validatePreviewInput({ text: 'x'.repeat(301), lang: 'en' }), { ok: false, fields: ['text'] });
  assert.deepEqual(validatePreviewInput({ text: 'a bakery', lang: 'fr' }), { ok: false, fields: ['lang'] });
  assert.deepEqual(validatePreviewInput({ text: 'a bakery' }), { ok: false, fields: ['lang'] });
  assert.deepEqual(validatePreviewInput({ text: 42, lang: 'en' }), { ok: false, fields: ['text'] });
  for (const body of [null, 'text', ['a'], undefined]) assert.equal(validatePreviewInput(body).ok, false);
});

Deno.test('validatePreviewInput: control and bidi-override characters go before counting', () => {
  const r = validatePreviewInput({ text: 'a\u202Eb\u0000c d\r\ne', lang: 'en' });
  assert.deepEqual(r, { ok: true, value: { text: 'abc d\ne', lang: 'en' } });
  assert.equal(validatePreviewInput({ text: '\u202E\u202E\u202Eab', lang: 'en' }).ok, false);
});

Deno.test('validateLead: a valid lead, cleaned', () => {
  const r = validateLead(lead({ name: '  Dana   Levi ', message: 'line one\r\n\r\n\r\nline two  ' }));
  assert.deepEqual(r, { ok: true, value: { name: 'Dana Levi', contact: 'dana@example.com', service: 'landing', message: 'line one\n\nline two', lang: 'he' } });
  assert.equal(validateLead(lead({ contact: '+972 50-123-4567' })).ok, true);
  assert.equal(validateLead(lead({ contact: '050 1234567', message: undefined, lang: undefined })).ok, true);
  assert.deepEqual((validateLead(lead({ message: undefined, lang: undefined })) as { value: unknown }).value,
    { name: 'Dana Levi', contact: 'dana@example.com', service: 'landing', message: '', lang: null });
});

Deno.test('validateLead: each wrong field is named', () => {
  assert.deepEqual(validateLead(lead({ name: 'D' })), { ok: false, fields: ['name'] });
  assert.deepEqual(validateLead(lead({ name: 'x'.repeat(81) })), { ok: false, fields: ['name'] });
  assert.equal(validateLead(lead({ name: 'x'.repeat(80) })).ok, true);
  assert.deepEqual(validateLead(lead({ contact: 'call me' })), { ok: false, fields: ['contact'] });
  assert.deepEqual(validateLead(lead({ contact: '12345' })), { ok: false, fields: ['contact'] });
  assert.deepEqual(validateLead(lead({ service: 'logo' })), { ok: false, fields: ['service'] });
  assert.deepEqual(validateLead(lead({ service: '' })), { ok: false, fields: ['service'] });
  assert.deepEqual(validateLead(lead({ message: 'x'.repeat(1001) })), { ok: false, fields: ['message'] });
  assert.equal(validateLead(lead({ message: 'x'.repeat(1000) })).ok, true);
  assert.deepEqual(validateLead(lead({ message: { a: 1 } })), { ok: false, fields: ['message'] });
  assert.deepEqual(validateLead(lead({ lang: 'de' })), { ok: false, fields: ['lang'] });
  assert.deepEqual(validateLead({}), { ok: false, fields: ['name', 'contact', 'service'] });
  assert.deepEqual(validateLead(null), { ok: false, fields: ['name', 'contact', 'service'] });
});

Deno.test('validateLead: every service the form lists is accepted', () => {
  for (const s of ['landing', 'website', 'flyer', 'posts10', 'deck', 'app', 'automation', 'bot']) {
    assert.equal(validateLead(lead({ service: s })).ok, true, s);
  }
});

Deno.test('isEmail / isPhone', () => {
  for (const e of ['a@b.co', 'dana.levi+site@mail.example.com']) assert.ok(isEmail(e), e);
  for (const e of ['a@b', '@b.co', 'a b@c.co', 'a@b.c', `${'x'.repeat(250)}@b.co`]) assert.ok(!isEmail(e), e);
  for (const p of ['0501234567', '+972-50-123-4567', '(050) 123 4567', '+507 6123 4567']) assert.ok(isPhone(p), p);
  for (const p of ['123456', '+1234567890123456', 'phone 0501234567', '05o1234567']) assert.ok(!isPhone(p), p);
});

Deno.test('lines: keeps one blank line at most, drops control characters', () => {
  assert.equal(lines(' a \t b \n\n\n\n c\u0007 '), 'a b\n\nc');
  assert.equal(lines(5), '');
});

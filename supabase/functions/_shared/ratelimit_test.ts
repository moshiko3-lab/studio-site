import assert from './assert.ts';
import { serviceKey } from './db.ts';
import { fakeDb, pastRows } from './fake_db.ts';
import { countAllSince, countSince, dayStart, envInt, hourBefore } from './ratelimit.ts';
import { clock, NOW } from './test_helpers.ts';

Deno.test('countSince: one visitor in the last hour; countAllSince: everyone since a time', async () => {
  const db = fakeDb(clock, {
    leads: [...pastRows(2, 'a', NOW, 10), ...pastRows(3, 'a', NOW, 61), ...pastRows(4, 'b', NOW, 5)],
  });
  assert.equal(await countSince(db, 'leads', 'a', hourBefore(NOW)), 2);
  assert.equal(await countSince(db, 'leads', 'b', hourBefore(NOW)), 4);
  assert.equal(await countSince(db, 'leads', 'c', hourBefore(NOW)), 0);
  assert.equal(await countAllSince(db, 'leads', hourBefore(NOW)), 6);
  assert.equal(await countAllSince(db, 'previews', hourBefore(NOW)), 0);
});

Deno.test('hourBefore and dayStart (UTC)', () => {
  assert.equal(hourBefore(NOW), '2026-12-13T11:00:00.000Z');
  assert.equal(dayStart(NOW), '2026-12-13T00:00:00.000Z');
  assert.equal(dayStart(new Date('2026-12-31T23:59:59.999Z')), '2026-12-31T00:00:00.000Z');
});

Deno.test('envInt: a whole number >= 0, else the default', () => {
  assert.equal(envInt(undefined, 3), 3);
  assert.equal(envInt('', 3), 3);
  assert.equal(envInt('10', 3), 10);
  assert.equal(envInt(' 0 ', 3), 0);
  assert.equal(envInt('2.5', 3), 3);
  assert.equal(envInt('-1', 3), 3);
  assert.equal(envInt('lots', 3), 3);
});

Deno.test('serviceKey: the new default secret key first, then the legacy service_role key', () => {
  assert.equal(serviceKey({ SUPABASE_SECRET_KEYS: '{"default":"new-key"}', SUPABASE_SERVICE_ROLE_KEY: 'legacy' }), 'new-key');
  assert.equal(serviceKey({ SUPABASE_SECRET_KEYS: '{"other":"x"}', SUPABASE_SERVICE_ROLE_KEY: 'legacy' }), 'legacy');
  assert.equal(serviceKey({ SUPABASE_SECRET_KEYS: 'not json', SUPABASE_SERVICE_ROLE_KEY: 'legacy' }), 'legacy');
  assert.equal(serviceKey({ SUPABASE_SERVICE_ROLE_KEY: 'legacy' }), 'legacy');
  assert.throws(() => serviceKey({}), /no service key/);
});

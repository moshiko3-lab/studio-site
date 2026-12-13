// Test 13 (plan 6.3), with a fake database and a fake notify: nothing leaves the machine.
import assert from '../_shared/assert.ts';
import { fakeDb, pastRows } from '../_shared/fake_db.ts';
import { ipHash } from '../_shared/iphash.ts';
import { clock, ENV, IP, NOW, post } from '../_shared/test_helpers.ts';
import type { Lead } from '../_shared/validate.ts';
import { createLeadHandler } from './handler.ts';
import { chatId, greenApiNotify, leadMessage } from './notify.ts';

const body = (over: Record<string, unknown> = {}) =>
  ({ name: 'Dana Levi', contact: '050-123-4567', service: 'deck', message: 'A deck for investors', lang: 'he', website: '', ...over });

function setup({ env = ENV as Record<string, string>, notify = (_l: Lead) => Promise.resolve(true), seed = {} } = {}) {
  const db = fakeDb(clock, seed);
  const sent: Lead[] = [];
  const handler = createLeadHandler({ db, env, now: clock, notify: lead => { sent.push(lead); return notify(lead); } });
  return { db, sent, handler };
}

Deno.test('lead: valid input: 200, the row is saved with a hashed IP, notify is called, notified = true', async () => {
  const { db, sent, handler } = setup();
  const res = await handler(post(body()));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://moshiko3-lab.github.io');
  assert.equal(db.rows.leads.length, 1);
  const row = db.rows.leads[0];
  assert.equal(row.name, 'Dana Levi');
  assert.equal(row.contact, '050-123-4567');
  assert.equal(row.service, 'deck');
  assert.equal(row.message, 'A deck for investors');
  assert.equal(row.lang, 'he');
  assert.equal(row.ip_hash, await ipHash(IP, ENV.IP_SALT));
  assert.ok(!JSON.stringify(row).includes(IP), 'no plain IP in the row');
  assert.equal(row.notified, true);
  assert.match(String(row.id), /^[0-9a-f-]{36}$/);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].name, 'Dana Levi');
});

Deno.test('lead: short name: 400 naming the field; nothing saved, nobody notified', async () => {
  const { db, sent, handler } = setup();
  const res = await handler(post(body({ name: 'D' })));
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'invalid', fields: ['name'] });
  assert.equal(db.rows.leads.length, 0);
  assert.equal(sent.length, 0);
});

Deno.test('lead: wrong contact or service, or a body that is not JSON: 400', async () => {
  const { db, handler } = setup();
  assert.equal((await handler(post(body({ contact: 'tomorrow' })))).status, 400);
  assert.equal((await handler(post(body({ service: 'tattoo' })))).status, 400);
  assert.equal((await handler(post(null, { raw: 'name=Dana' }))).status, 400);
  assert.equal(db.rows.leads.length, 0);
});

Deno.test('lead: the honeypot filled: 200 like a person, and nothing is saved or sent', async () => {
  const { db, sent, handler } = setup();
  const res = await handler(post(body({ website: 'https://spam.example' })));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(db.rows.leads.length, 0);
  assert.equal(sent.length, 0);
  assert.deepEqual(db.calls, []);
  // even with every other field wrong: a bot learns nothing from the answer
  assert.equal((await handler(post({ website: 'x', name: '' }))).status, 200);
  assert.equal(db.rows.leads.length, 0);
});

Deno.test('lead: the sixth lead in an hour from one visitor: 429; older ones and other visitors do not count', async () => {
  const hash = await ipHash(IP, ENV.IP_SALT);
  const busy = setup({ seed: { leads: pastRows(5, hash, NOW, 30) } });
  const res = await busy.handler(post(body()));
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: 'limit' });
  assert.equal(busy.db.rows.leads.length, 5);
  assert.equal(busy.sent.length, 0);

  const old = setup({ seed: { leads: [...pastRows(5, hash, NOW, 61), ...pastRows(9, 'someone-else', NOW, 5)] } });
  assert.equal((await old.handler(post(body()))).status, 200);

  // five in a row pass, the sixth does not
  const fresh = setup();
  for (let i = 0; i < 5; i++) assert.equal((await fresh.handler(post(body()))).status, 200, `lead ${i + 1}`);
  assert.equal((await fresh.handler(post(body()))).status, 429);
});

Deno.test('lead: LEAD_HOURLY_LIMIT changes the limit', async () => {
  const hash = await ipHash(IP, ENV.IP_SALT);
  const { handler } = setup({ env: { ...ENV, LEAD_HOURLY_LIMIT: '2' }, seed: { leads: pastRows(2, hash, NOW) } });
  assert.equal((await handler(post(body()))).status, 429);
});

Deno.test('lead: notify fails: still 200, the row stays with notified = false', async () => {
  for (const notify of [() => Promise.reject(new Error('Green API down')), () => Promise.resolve(false)]) {
    const { db, sent, handler } = setup({ notify });
    const res = await handler(post(body()));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(sent.length, 1);
    assert.equal(db.rows.leads.length, 1);
    assert.equal(db.rows.leads[0].notified, false);
    assert.ok(!db.calls.includes('update leads'));
  }
});

Deno.test('lead: the row cannot be saved: 500 and the owner is not told about a lead that is not there', async () => {
  const { db, sent, handler } = setup();
  db.fail.insert = true;
  assert.equal((await handler(post(body()))).status, 500);
  assert.equal(sent.length, 0);
});

Deno.test('lead: no IP_SALT or no database: 500, nothing saved', async () => {
  const noSalt = setup({ env: {} });
  assert.equal((await noSalt.handler(post(body()))).status, 500);
  assert.equal(noSalt.db.rows.leads.length, 0);
  const noDb = setup();
  noDb.db.fail.count = true;
  assert.equal((await noDb.handler(post(body()))).status, 500);
  assert.equal(noDb.db.rows.leads.length, 0);
});

Deno.test('lead: CORS: preflight 204, a foreign origin 403 with nothing saved, GET 405', async () => {
  const { db, handler } = setup();
  const pre = await handler(post(null, { method: 'OPTIONS' }));
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://moshiko3-lab.github.io');
  const foreign = await handler(post(body(), { origin: 'https://evil.example' }));
  assert.equal(foreign.status, 403);
  await foreign.body?.cancel();
  assert.equal((await handler(post(null, { method: 'GET' }))).status, 405);
  assert.equal(db.rows.leads.length, 0);
});

// ---------------------------------------------------------------- Green API

const lead: Lead = { name: 'Dana Levi', contact: 'dana@example.com', service: 'app', message: 'Bookings for my salon', lang: 'en' };

Deno.test('notify: posts the message to the instance URL with the owner\'s chat id', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = ((url: string, init: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(new Response('{"idMessage":"1"}', { status: 200 }));
  }) as typeof fetch;
  const env = { GREEN_API_ID_INSTANCE: '7107000001', GREEN_API_TOKEN: 'tok', OWNER_CHAT_ID: '972501234567' };
  assert.equal(await greenApiNotify(env, fetcher)(lead), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://7107.api.greenapi.com/waInstance7107000001/sendMessage/tok');
  assert.equal(calls[0].init.method, 'POST');
  const sent = JSON.parse(String(calls[0].init.body));
  assert.equal(sent.chatId, '972501234567@c.us');
  assert.equal(sent.message, leadMessage(lead));
  assert.match(sent.message, /Dana Levi/);
  assert.match(sent.message, /dana@example\.com/);
  assert.match(sent.message, /app/);
  assert.match(sent.message, /Bookings for my salon/);

  await greenApiNotify({ ...env, GREEN_API_URL: 'https://7103.api.greenapi.com/' }, fetcher)(lead);
  assert.equal(calls[1].url, 'https://7103.api.greenapi.com/waInstance7107000001/sendMessage/tok');
});

Deno.test('notify: not set up, or Green API says no: it throws (the handler then keeps notified = false)', async () => {
  const fetcher = (() => Promise.resolve(new Response('nope', { status: 401 }))) as unknown as typeof fetch;
  await assert.rejects(() => greenApiNotify({}, fetcher)(lead), /not set up/);
  const env = { GREEN_API_ID_INSTANCE: '1', GREEN_API_TOKEN: 'secret-token', OWNER_CHAT_ID: '1@c.us' };
  try {
    await greenApiNotify(env, fetcher)(lead);
    assert.ok(false, 'expected a throw');
  } catch (e) {
    assert.match((e as Error).message, /401/);
    assert.ok(!(e as Error).message.includes('secret-token'), 'the token is not in the error');
  }
});

Deno.test('chatId: digits become @c.us; a full id stays', () => {
  assert.equal(chatId('+972 50-123-4567'), '972501234567@c.us');
  assert.equal(chatId('972501234567@c.us'), '972501234567@c.us');
  assert.equal(chatId('120363000000000000@g.us'), '120363000000000000@g.us');
});

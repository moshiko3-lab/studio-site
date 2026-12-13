import assert from './assert.ts';
import { allowedOrigins, gate, isAllowedOrigin, readJson } from './cors.ts';
import { post } from './test_helpers.ts';

Deno.test('cors: the Pages site, localhost and ALLOWED_ORIGINS are let in; others and no origin are not', () => {
  const env = { ALLOWED_ORIGINS: 'https://marea.digital, https://www.marea.digital/' };
  assert.deepEqual(allowedOrigins(env), ['https://moshiko3-lab.github.io', 'https://marea.digital', 'https://www.marea.digital']);
  for (const o of ['https://moshiko3-lab.github.io', 'https://marea.digital', 'https://www.marea.digital',
    'http://localhost:8000', 'http://localhost', 'http://127.0.0.1:5500']) assert.ok(isAllowedOrigin(o, env), o);
  for (const o of [null, '', 'null', 'https://evil.example', 'https://moshiko3-lab.github.io.evil.example',
    'http://moshiko3-lab.github.io', 'https://localhost:8000', 'http://localhost.evil.example']) assert.ok(!isAllowedOrigin(o, env), String(o));
  assert.ok(!isAllowedOrigin('https://marea.digital', {}));
});

Deno.test('cors: a preflight from the site gets 204 with the CORS headers', () => {
  const door = gate(post(null, { method: 'OPTIONS' }), {});
  assert.ok('done' in door);
  assert.equal(door.done.status, 204);
  assert.equal(door.done.headers.get('access-control-allow-origin'), 'https://moshiko3-lab.github.io');
  assert.match(door.done.headers.get('access-control-allow-methods')!, /POST/);
  assert.match(door.done.headers.get('access-control-allow-headers')!, /content-type/);
  assert.equal(door.done.headers.get('vary'), 'Origin');
});

Deno.test('cors: a foreign origin gets 403 without CORS headers; GET gets 405; POST passes with headers', async () => {
  const foreign = gate(post({}, { origin: 'https://evil.example' }), {});
  assert.ok('done' in foreign);
  assert.equal(foreign.done.status, 403);
  assert.equal(foreign.done.headers.get('access-control-allow-origin'), null);
  const none = gate(post({}, { origin: null }), {});
  assert.ok('done' in none && none.done.status === 403);
  const get = gate(post(null, { method: 'GET' }), {});
  assert.ok('done' in get);
  assert.equal(get.done.status, 405);
  assert.equal(get.done.headers.get('access-control-allow-origin'), 'https://moshiko3-lab.github.io');
  const ok = gate(post({ a: 1 }, { origin: 'http://localhost:4173' }), {});
  assert.ok('headers' in ok);
  assert.equal(ok.headers['access-control-allow-origin'], 'http://localhost:4173');
  await foreign.done.body?.cancel();
});

Deno.test('readJson: a JSON body, or undefined when empty, not JSON or too long', async () => {
  assert.deepEqual(await readJson(post({ text: 'hi' })), { text: 'hi' });
  assert.equal(await readJson(post(null, { raw: '' })), undefined);
  assert.equal(await readJson(post(null, { raw: '{oops' })), undefined);
  assert.equal(await readJson(post(null, { raw: JSON.stringify({ t: 'x'.repeat(20_000) }) })), undefined);
});

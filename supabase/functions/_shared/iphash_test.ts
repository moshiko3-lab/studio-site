import assert from './assert.ts';
import { clientIp, ipHash } from './iphash.ts';
import { post } from './test_helpers.ts';

Deno.test('clientIp: the first address in x-forwarded-for', () => {
  assert.equal(clientIp(post({}, { ip: '198.51.100.4' })), '198.51.100.4');
  assert.equal(clientIp(new Request('https://x.test', { headers: { 'x-forwarded-for': ' 2001:db8::1 ,10.0.0.1' } })), '2001:db8::1');
  assert.equal(clientIp(new Request('https://x.test')), '');
});

Deno.test('ipHash: SHA-256 of ip + salt in hex; the salt changes it; no salt, no hash', async () => {
  // echo -n '203.0.113.7salt' | sha256sum
  const expected = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('203.0.113.7salt'))),
    b => b.toString(16).padStart(2, '0')).join('');
  const h = await ipHash('203.0.113.7', 'salt');
  assert.equal(h, expected);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(!h.includes('203'));
  assert.notEqual(await ipHash('203.0.113.7', 'other'), h);
  await assert.rejects(() => ipHash('203.0.113.7', undefined), /IP_SALT/);
  await assert.rejects(() => ipHash('203.0.113.7', ''), /IP_SALT/);
});

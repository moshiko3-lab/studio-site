// Requests as the site sends them, for the handler tests.
export const ORIGIN = 'https://moshiko3-lab.github.io';
export const IP = '203.0.113.7';
export const ENV = { IP_SALT: 'test-salt' };

export function post(body: unknown, { origin = ORIGIN, ip = IP, method = 'POST', raw }: {
  origin?: string | null; ip?: string; method?: string; raw?: string;
} = {}): Request {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` });
  if (origin) headers.set('origin', origin);
  const hasBody = method === 'POST';
  return new Request('https://project.supabase.co/functions/v1/x', {
    method, headers, body: hasBody ? (raw ?? JSON.stringify(body)) : undefined,
  });
}

/** A fixed clock: 2026-12-13 12:00 UTC. */
export const NOW = new Date('2026-12-13T12:00:00.000Z');
export const clock = () => NOW;

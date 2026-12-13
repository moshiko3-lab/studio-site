// Who may call the functions from a browser: the site on GitHub Pages, its own domain once it has one
// (ALLOWED_ORIGINS, comma-separated, e.g. "https://marea.digital,https://www.marea.digital"), and localhost
// for testing. A request from any other origin, or with none, is turned away before any work is done:
// CORS alone only stops a browser from reading the answer, not the server from paying for it.
import type { Env } from './db.ts';

export const PAGES_ORIGIN = 'https://moshiko3-lab.github.io';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;

export function allowedOrigins(env: Env): string[] {
  const extra = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
  return [PAGES_ORIGIN, ...extra];
}

export function isAllowedOrigin(origin: string | null, env: Env): boolean {
  if (!origin) return false;
  return LOCAL.test(origin) || allowedOrigins(env).includes(origin);
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization, apikey, x-client-info',
    'access-control-max-age': '86400',
    'vary': 'Origin',
  };
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'content-type': 'application/json; charset=utf-8' },
  });
}

/**
 * The door of each function: a Response to send at once (preflight, foreign origin, wrong method), or the
 * CORS headers every answer to this request carries.
 */
export function gate(req: Request, env: Env): { done: Response } | { headers: Record<string, string> } {
  const origin = req.headers.get('origin');
  if (!isAllowedOrigin(origin, env)) return { done: json(403, { error: 'origin' }, { vary: 'Origin' }) };
  const headers = corsHeaders(origin!);
  if (req.method === 'OPTIONS') return { done: new Response(null, { status: 204, headers }) };
  if (req.method !== 'POST') return { done: json(405, { error: 'method' }, { ...headers, allow: 'POST, OPTIONS' }) };
  return { headers };
}

const MAX_BODY = 16_384;   // the form's longest message is 1000 characters

/** The JSON body, or undefined when it is missing, too long or not JSON. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    const text = await req.text();
    if (!text || text.length > MAX_BODY) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

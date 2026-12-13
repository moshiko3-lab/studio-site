// The live preview (spec 7.7): POST { text, lang } from site/live.js. 200 answers the preview object; 429 is
// this visitor's hourly limit (PREVIEW_HOURLY_LIMIT, default 3, content/shared.json); 503 the daily cap of
// all visitors (PREVIEW_DAILY_CAP, default 150, counted from midnight UTC); 400 wrong input; 500 Claude
// declined, failed or answered outside the schema. On any of these the page draws its basic preview.
// Each call to Claude leaves a row in `previews` (ok, model, tokens), which is what the limits count.
//
// Claude is asked with the site's own prompt and schema (site/brief.js, copied by supabase/sync-site.sh):
// the rules as the system prompt, the visitor's words as the user message, between their markers.
import lists from '../_shared/site/lists.json' with { type: 'json' };
import * as brief from '../_shared/site/brief.js';
import { gate, json, readJson } from '../_shared/cors.ts';
import type { Db, Env } from '../_shared/db.ts';
import { clientIp, ipHash } from '../_shared/iphash.ts';
import { countAllSince, countSince, dayStart, envInt, hourBefore } from '../_shared/ratelimit.ts';
import { validatePreviewInput } from '../_shared/validate.ts';
import { checkPreview } from './check.ts';

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const DAILY_CAP = 150;
// Opus 5.5 always thinks (low effort keeps it short), and thinking counts against max_tokens: room for it
// and the JSON, so the answer is not cut. Only what is generated is billed.
export const MAX_TOKENS = 4096;
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** The request this function sends; index.ts checks it against the SDK's own types. */
export interface PreviewRequest {
  model: string;
  max_tokens: number;
  betas: string[];
  fallbacks: 'default';
  output_config: { effort: 'low'; format: { type: 'json_schema'; schema: Record<string, unknown> } };
  system?: string;
  messages: Array<{ role: 'user'; content: string }>;
}

/** The parts of the SDK's BetaMessage this function reads. */
export interface PreviewReply {
  model: string;
  stop_reason: string | null;
  stop_details?: { category?: string | null } | null;
  content: Array<{ type: string; text?: string }>;
  usage: {
    input_tokens: number;
    output_tokens: number;
    iterations?: Array<{ type: string; input_tokens?: number; output_tokens?: number }> | null;
  };
}

/** `new Anthropic()` fits this; the tests pass a fake. */
export interface ClaudeClient {
  beta: { messages: { create: (params: PreviewRequest) => Promise<PreviewReply> } };
}

export interface PreviewDeps { db: Db; claude: ClaudeClient; env: Env; now: () => Date }

// brief.js is plain JavaScript: its signatures, as it documents them
type Choices = { photos: string[]; icons: string[] };
const previewPrompt = brief.previewPrompt as (opts: { text: string; lang: string } & Choices) => string;
const previewSchema = brief.previewSchema as (opts: Choices) => unknown;

// what previewSchema() needs: every keyword in it (type, enum, properties, required, items,
// additionalProperties: false) is one structured outputs accept, so it goes to the API as it is
const SCHEMA = previewSchema({ photos: lists.photos, icons: lists.icons }) as Record<string, unknown>;

/**
 * previewPrompt() as one text: everything before the visitor's markers becomes the system prompt (fixed
 * apart from the page's language), the line that introduces them and the visitor's words the user message.
 */
export function splitPrompt(prompt: string): { system?: string; user: string } {
  const at = prompt.indexOf('\n<<<VISITOR');
  if (at < 0) return { user: prompt };
  const cut = prompt.lastIndexOf('\n', at - 1);
  return { system: prompt.slice(0, cut).trimEnd(), user: prompt.slice(cut + 1) };
}

export function previewRequest(text: string, lang: string, model: string): PreviewRequest {
  const { system, user } = splitPrompt(previewPrompt({ text, lang, photos: lists.photos, icons: lists.icons }));
  return {
    model,
    max_tokens: MAX_TOKENS,
    // a policy decline is retried server-side on the model Anthropic recommends for its category
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    ...(system ? { system } : {}),
    messages: [{ role: 'user', content: user }],
  };
}

/** Tokens of every attempt (a fallback adds one), for the cost in the row. */
export function tokens(usage: PreviewReply['usage'] | undefined): { input_tokens: number | null; output_tokens: number | null } {
  if (!usage) return { input_tokens: null, output_tokens: null };
  const runs = (usage.iterations || []).filter(i => i.type === 'message' || i.type === 'fallback_message');
  if (!runs.length) return { input_tokens: usage.input_tokens, output_tokens: usage.output_tokens };
  const sum = (k: 'input_tokens' | 'output_tokens') => runs.reduce((n, i) => n + (i[k] || 0), 0);
  return { input_tokens: sum('input_tokens'), output_tokens: sum('output_tokens') };
}

/** The JSON Claude wrote: the text after the last fallback switch, if any. */
export function readReply(reply: PreviewReply): { ok: true; data: unknown } | { ok: false; reason: string; raw?: string } {
  if (reply.stop_reason === 'refusal') return { ok: false, reason: `refusal:${reply.stop_details?.category ?? 'none'}` };
  if (reply.stop_reason !== 'end_turn') return { ok: false, reason: `stop:${reply.stop_reason}` };
  const content = reply.content || [];
  const last = content.map(b => b.type).lastIndexOf('fallback');
  const text = content.slice(last + 1).filter(b => b.type === 'text').map(b => b.text || '').join('');
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, reason: 'not_json', raw: text.slice(0, 2000) };
  }
}

export function createPreviewHandler({ db, claude, env, now }: PreviewDeps): (req: Request) => Promise<Response> {
  return async req => {
    const door = gate(req, env);
    if ('done' in door) return door.done;
    const h = door.headers;

    const checked = validatePreviewInput(await readJson(req));
    if (!checked.ok) return json(400, { error: 'invalid', fields: checked.fields }, h);
    const { text, lang } = checked.value;

    let hash: string;
    try {
      hash = await ipHash(clientIp(req), env.IP_SALT);
      const at = now();
      const perHour = envInt(env.PREVIEW_HOURLY_LIMIT, lists.limits.previews_per_hour);
      if (await countSince(db, 'previews', hash, hourBefore(at)) >= perHour) return json(429, { error: 'limit' }, h);
      const cap = envInt(env.PREVIEW_DAILY_CAP, DAILY_CAP);
      if (await countAllSince(db, 'previews', dayStart(at)) >= cap) return json(503, { error: 'daily_cap' }, h);
    } catch (e) {
      // no salt or no database: no way to hold the limits, so no call that costs money
      console.error('preview:', e instanceof Error ? e.message : e);
      return json(500, { error: 'server' }, h);
    }

    const model = env.PREVIEW_MODEL || DEFAULT_MODEL;
    const row: Record<string, unknown> = { lang, text, ip_hash: hash, model, ok: false, input_tokens: null, output_tokens: null };
    let answer: Response;
    try {
      const reply = await claude.beta.messages.create(previewRequest(text, lang, model));
      Object.assign(row, { model: reply.model || model }, tokens(reply.usage));
      const read = readReply(reply);
      const result = read.ok ? checkPreview(read.data, lists, lang) : read;
      if (result.ok) {
        Object.assign(row, { ok: true, result: result.preview });
        answer = json(200, result.preview, h);
      } else {
        row.result = { error: result.reason, ...(read.ok ? { answer: read.data } : 'raw' in read ? { raw: read.raw } : {}) };
        console.error('preview: rejected,', result.reason);
        answer = json(500, { error: 'preview' }, h);
      }
    } catch (e) {
      const status = (e as { status?: number })?.status;
      row.result = { error: 'api', ...(status ? { status } : {}) };
      console.error('preview: Claude call failed', status ?? '', e instanceof Error ? e.message : e);
      answer = json(500, { error: 'preview' }, h);
    }
    await db.insert('previews', row).catch(e => console.error('preview: row not saved', e.message));
    return answer;
  };
}

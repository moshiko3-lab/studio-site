// Input checks, with the limits the site shows (content/shared.json `limits`, via lists.json): the preview
// box's 3 to 300 characters, and the order form's fields (spec 7.6).
import lists from './site/lists.json' with { type: 'json' };

export type Checked<T> = { ok: true; value: T } | { ok: false; fields: string[] };

export interface PreviewInput { text: string; lang: string }
export interface Lead { name: string; contact: string; service: string; message: string; lang: string | null }

const L = lists.limits;
// deno-lint-ignore no-control-regex
const CONTROLS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028\u2029]/g;   // all but \t and \n
const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const chars = (s: string) => Array.from(s).length;

/** One line of plain text: no control or bidi-override characters, single spaces. */
export function line(value: unknown): string {
  return typeof value === 'string'
    ? value.normalize('NFC').replace(/\r\n?|\n|\t/g, ' ').replace(CONTROLS, '').replace(BIDI, '').replace(/\s+/g, ' ').trim()
    : '';
}

/** Several lines: as line(), keeping single line breaks. */
export function lines(value: unknown): string {
  return typeof value === 'string'
    ? value.normalize('NFC').replace(/\r\n?/g, '\n').replace(CONTROLS, '').replace(BIDI, '')
      .split('\n').map(s => s.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
    : '';
}

export const isEmail = (s: string) =>
  s.length <= 254 && /^[^\s@<>()[\]",;:\\]+@[^\s@<>()[\]",;:\\]+\.[^\s@<>()[\]",;:\\]{2,}$/.test(s);

/** A phone number as people type it: digits with spaces, dashes, dots or brackets, maybe a leading +. */
export const isPhone = (s: string) => /^\+?[\d\s().-]{7,24}$/.test(s) && (s.match(/\d/g) || []).length >= 7 &&
  (s.match(/\d/g) || []).length <= 15;

/** The preview box: { text: 3 to 300 characters, as the page counts them; lang: he, en or es }. */
export function validatePreviewInput(body: unknown, limits = { min: L.preview_min_chars, max: L.preview_max_chars }): Checked<PreviewInput> {
  if (!isObject(body)) return { ok: false, fields: ['text', 'lang'] };
  const fields: string[] = [];
  const text = lines(body.text);
  if (text.length < limits.min || text.length > limits.max) fields.push('text');
  const lang = typeof body.lang === 'string' && lists.languages.includes(body.lang) ? body.lang : '';
  if (!lang) fields.push('lang');
  return fields.length ? { ok: false, fields } : { ok: true, value: { text, lang } };
}

/**
 * The order form: { name: 2 to 80 characters, contact: a phone number or an email, service: one of the
 * site's services, message: up to 1000 characters, lang: he, en or es when given }. The honeypot
 * (`website`) is the handler's business, before this.
 */
export function validateLead(body: unknown): Checked<Lead> {
  if (!isObject(body)) return { ok: false, fields: ['name', 'contact', 'service'] };
  const fields: string[] = [];
  const name = line(body.name);
  if (chars(name) < L.lead_name_min || chars(name) > L.lead_name_max) fields.push('name');
  const contact = line(body.contact);
  if (!isEmail(contact) && !isPhone(contact)) fields.push('contact');
  const service = typeof body.service === 'string' ? body.service : '';
  if (!lists.services.includes(service)) fields.push('service');
  if (body.message != null && typeof body.message !== 'string') fields.push('message');
  const message = lines(body.message);
  if (chars(message) > L.lead_message_max) fields.push('message');
  let lang: string | null = null;
  if (body.lang != null && body.lang !== '') {
    if (typeof body.lang === 'string' && lists.languages.includes(body.lang)) lang = body.lang;
    else fields.push('lang');
  }
  return fields.length ? { ok: false, fields } : { ok: true, value: { name, contact, service, message, lang } };
}

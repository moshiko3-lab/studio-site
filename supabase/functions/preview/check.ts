// checkPreview (plan 6.4): Claude's answer is held to the schema it was given before anyone sees it.
// Unknown types, colours, fonts, photographs or icons, a wrong shape, or fewer than 3 items: rejected
// (500, the page draws its basic preview). Then sanitize() from the site's own preview.js clips every text
// to its limit at a word with "…", cuts the items to 6 and drops control and bidi-override characters,
// the same function the browser runs again before drawing.
import { FONTS, ITEMS, LANGS, PALETTES, sanitize, TYPES } from '../_shared/site/preview.js';

export interface Lists { photos: string[]; icons: string[] }
export type Checked = { ok: true; preview: Record<string, unknown> } | { ok: false; reason: string };

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const TEXTS = ['business', 'headline', 'sub', 'cta', 'badge'];

export function checkPreview(data: unknown, lists: Lists, pageLang = 'en'): Checked {
  if (!isObject(data)) return { ok: false, reason: 'not_object' };
  const kinds = lists.photos.length ? lists.photos : lists.icons;   // previewSchema's `icon` enum
  const enums: [string, readonly string[]][] = [['type', TYPES], ['lang', LANGS], ['palette', PALETTES], ['fonts', FONTS], ['icon', kinds]];
  for (const [key, list] of enums) {
    if (typeof data[key] !== 'string' || !list.includes(data[key] as string)) return { ok: false, reason: key };
  }
  for (const key of TEXTS) if (typeof data[key] !== 'string') return { ok: false, reason: key };
  if (!Array.isArray(data.items)) return { ok: false, reason: 'items' };
  if (data.items.length < ITEMS.min) return { ok: false, reason: 'too_few_items' };
  for (const item of data.items.slice(0, ITEMS.max)) {
    if (!isObject(item) || typeof item.title !== 'string' || typeof item.text !== 'string' ||
      typeof item.icon !== 'string' || !lists.icons.includes(item.icon)) return { ok: false, reason: 'item' };
  }

  const preview = sanitize(data, { icons: lists.icons, lang: pageLang });
  // sanitize() drops items with neither title nor text, and has no basic words here to fill a gap
  if (preview.items.length < ITEMS.min) return { ok: false, reason: 'too_few_items' };
  if (!preview.headline || !preview.business) return { ok: false, reason: 'empty' };
  return { ok: true, preview };
}

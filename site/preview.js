// The preview engine. One renderer fills the seven product templates (site/products/*.html, embedded in the
// page as <template data-product="TYPE">) the way site/products/README.md says, so the live preview draws
// the same thing build.py draws. basicPreview() makes a preview in the browser from keywords, for when the
// AI is not available. No imports, no network. Text goes in with textContent only, never as markup.

export const TYPES = ['landing', 'website', 'flyer', 'social', 'deck', 'app', 'automation'];
export const LANGS = ['he', 'en', 'es'];
export const PALETTES = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
export const FONTS = ['f1', 'f2', 'f3', 'f4'];
export const LIMITS = { business: 40, headline: 60, sub: 120, cta: 24, badge: 24, title: 40, text: 120 };
export const ITEMS = { min: 3, max: 6 };
// how many items each product draws; the rest stay in the data
export const SHOWN = { landing: 3, website: 3, flyer: 3, social: 3, deck: 5, app: 4, automation: 5 };
// the frame the result sits in (styles.css, .pv-desk[data-frame])
export const FRAMES = { landing: 'laptop-phone', website: 'laptop-phone', app: 'laptop', flyer: 'poster',
  social: 'square', deck: 'slide', automation: 'panel' };
const DEFAULTS = { type: 'landing', lang: 'en', palette: 'p1', fonts: 'f1', icon: 'sparkles' };
const ROOT_SLOTS = ['business', 'headline', 'sub', 'cta', 'badge'];
const ICON_NAME = /^[a-z][a-z0-9-]{0,31}$/;

// ---------------------------------------------------------------- sanitize

const CONTROLS = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g;   // newlines and tabs become spaces
const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;                   // embeddings and overrides: never from data

/** Clip to `max` code points; a cut text ends at a word where one is near, with "…". */
export function clip(value, max) {
  if (typeof value !== 'string') return '';
  const text = value.normalize('NFC').replace(CONTROLS, ' ').replace(BIDI, '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  let cut = chars.slice(0, max - 1).join('');
  const space = cut.lastIndexOf(' ');
  if (space >= cut.length * 0.6) cut = cut.slice(0, space);
  return cut.replace(/[\s,.;:!?\-–—]+$/u, '') + '…';
}

const pick = (value, list, fallback) => (list.includes(value) ? value : fallback);

/**
 * A preview object anyone can render: known types and colours, texts within their limits, 3 to 6 items,
 * icons from the sprite. `opts`: { icons, lang, basic, basicIcons } (basic: preview_basic by language).
 */
export function sanitize(data, opts = {}) {
  const d = data && typeof data === 'object' ? data : {};
  const iconOk = name => typeof name === 'string' && ICON_NAME.test(name) &&
    (!Array.isArray(opts.icons) || opts.icons.includes(name));
  const type = pick(d.type, TYPES, DEFAULTS.type);
  const lang = pick(d.lang, LANGS, pick(opts.lang, LANGS, DEFAULTS.lang));
  const icon = iconOk(d.icon) ? d.icon : DEFAULTS.icon;
  const basic = opts.basic?.[lang];
  const base = basic?.types?.[type] || {};
  const baseIcons = opts.basicIcons?.[type] || [];

  const items = (Array.isArray(d.items) ? d.items : []).slice(0, ITEMS.max).map(item => ({
    title: clip(item?.title, LIMITS.title),
    text: clip(item?.text, LIMITS.text),
    icon: iconOk(item?.icon) ? item.icon : icon,
  })).filter(item => item.title || item.text);
  for (let i = items.length; i < ITEMS.min && base.items?.[i]; i++) {
    const b = base.items[i];
    items.push({ title: clip(b.title, LIMITS.title), text: clip(b.text, LIMITS.text),
      icon: iconOk(baseIcons[i]) ? baseIcons[i] : icon });
  }

  return {
    type, lang, icon,
    palette: pick(d.palette, PALETTES, DEFAULTS.palette),
    fonts: pick(d.fonts, FONTS, DEFAULTS.fonts),
    business: clip(d.business, LIMITS.business) || clip(basic?.business, LIMITS.business),
    headline: clip(d.headline, LIMITS.headline) || clip(base.headline, LIMITS.headline),
    sub: clip(d.sub, LIMITS.sub),
    cta: clip(d.cta, LIMITS.cta) || clip(base.cta, LIMITS.cta),
    badge: clip(d.badge, LIMITS.badge),
    items,
  };
}

// ---------------------------------------------------------------- render

function fillSlots(scope, values, keys) {
  for (const el of scope.querySelectorAll('[data-slot]')) {
    const key = el.dataset.slot;
    if (keys.includes(key) && el.textContent === '') el.textContent = values[key] || '';
  }
}

function setIcons(scope, href, name) {
  for (const use of scope.querySelectorAll('use[data-icon="icon"]')) {
    if (!use.hasAttribute('href')) use.setAttribute('href', `${href}#i-${name}`);
  }
}

/**
 * Draw `data` into `mount`: the product's template, filled, in place of what the mount held.
 * `opts`: { templates (where the <template data-product> live; default document), iconHref (the sprite's
 * URL), icons, lang, basic, basicIcons, typeNames (for the picture's name) }. Returns the safe data.
 */
export function renderPreview(data, mount, opts = {}) {
  const safe = sanitize(data, opts);
  const scope = opts.templates || document;
  const template = scope.querySelector(`template[data-product="${safe.type}"]`);
  if (!template) throw new Error(`no template for ${safe.type}`);
  const href = opts.iconHref || 'assets/icons.svg';
  const root = template.content.firstElementChild.cloneNode(true);

  const shown = safe.items.slice(0, SHOWN[safe.type]);
  for (const each of root.querySelectorAll('template[data-each="items"]')) {
    const out = document.createDocumentFragment();
    for (const item of shown) {
      const part = each.content.cloneNode(true);
      fillSlots(part, item, ['title', 'text']);
      setIcons(part, href, item.icon);
      out.append(part);
    }
    each.replaceWith(out);
  }
  fillSlots(root, safe, ROOT_SLOTS);
  setIcons(root, href, safe.icon);

  root.removeAttribute('data-look');
  root.setAttribute('data-ui', '');
  root.setAttribute('data-palette', safe.palette);
  root.setAttribute('data-fonts', safe.fonts);
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', [opts.typeNames?.[safe.type], safe.headline].filter(Boolean).join(', '));
  root.lang = safe.lang;
  root.dir = safe.lang === 'he' ? 'rtl' : 'ltr';

  mount.replaceChildren(root);
  mount.dataset.frame = FRAMES[safe.type];
  mount.dataset.type = safe.type;
  return safe;
}

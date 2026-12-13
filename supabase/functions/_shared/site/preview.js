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
// every product as several screens, the first its own template (site/products/TYPE.html), the rest drawn
// from site/products/screens/TYPE-ID.html: [id, shape]. The live preview builds them one after another.
export const SCREENS = {
  landing: [['hero', 'laptop'], ['offer', 'laptop'], ['book', 'laptop'], ['phone', 'phone']],
  website: [['home', 'laptop'], ['services', 'laptop'], ['about', 'laptop'], ['phone', 'phone']],
  flyer: [['front', 'poster'], ['back', 'poster'], ['story', 'story'], ['post', 'square']],
  social: [['post', 'square'], ['story', 'story'], ['carousel', 'square'], ['profile', 'phone']],
  deck: [['cover', 'slide'], ['agenda', 'slide'], ['points', 'slide'], ['close', 'slide']],
  app: [['dash', 'laptop'], ['calendar', 'laptop'], ['clients', 'laptop'], ['phone', 'phone']],
  automation: [['flow', 'panel'], ['chat', 'phone'], ['log', 'laptop'], ['alerts', 'phone']],
};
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

// an icon on the sprite: `<use data-icon="icon">` takes the product's (or the item's) own icon, any other
// name is that icon itself (a check, a calendar), when the sprite has it
function setIcons(scope, href, name, icons) {
  for (const use of scope.querySelectorAll('use[data-icon]')) {
    if (use.hasAttribute('href')) continue;
    const want = use.dataset.icon === 'icon' ? name : use.dataset.icon;
    const ok = ICON_NAME.test(want) && (!Array.isArray(icons) || icons.includes(want));
    use.setAttribute('href', `${href}#i-${ok ? want : name}`);
  }
}

// the screens' own words (preview_basic.ui, in the preview's language): `data-t="KEY"`, {business} in them
// becomes the business's name
function setWords(scope, ui, safe) {
  for (const el of scope.querySelectorAll('[data-t]')) {
    const v = ui?.[el.dataset.t];
    if (typeof v === 'string' && el.textContent === '') el.textContent = v.replace('{business}', safe.business);
  }
}

const initials = name => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0]).join('');

/**
 * The business's photograph: only a name on the build's list (opts.photos, by icon name), from the
 * site's own folder (opts.photoDir). Without one the slot goes, and the icon on the tint shows.
 */
function setPhoto(root, name, opts) {
  const ok = ICON_NAME.test(name) && Array.isArray(opts.photos) && opts.photos.includes(name) && !!opts.photoDir;
  for (const img of root.querySelectorAll('img[data-photo]')) {
    if (!ok) { img.remove(); continue; }
    const src = `${opts.photoDir}${name}`;
    img.setAttribute('data-photo', name);
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('sizes', opts.photoSizes || '360px');
    img.setAttribute('srcset', `${src}-360.webp 360w, ${src}-720.webp 720w`);
    img.setAttribute('src', `${src}-360.webp`);
  }
}

/**
 * One template, filled: `<template data-each="items">` once per item (at most `data-max`, else the type's
 * SHOWN), any other `data-each` once per entry of that list in the screen words (a day, a person: its
 * fields, and the item of the same place for title, text and icon), the slots, the words and the icons.
 */
function draw(safe, template, opts) {
  const href = opts.iconHref || 'assets/icons.svg';
  const ui = opts.basic?.[safe.lang]?.ui || {};
  const root = template.content.firstElementChild.cloneNode(true);
  for (const each of root.querySelectorAll('template[data-each]')) {
    const key = each.dataset.each;
    const max = Number(each.dataset.max) || (key === 'items' ? SHOWN[safe.type] : ITEMS.max + 1);
    const list = key === 'items' ? safe.items : (Array.isArray(ui[key]) ? ui[key] : []);
    const out = document.createDocumentFragment();
    list.slice(0, max).forEach((entry, i) => {
      const item = key === 'items' ? entry : safe.items[i % Math.max(safe.items.length, 1)] || {};
      const values = typeof entry === 'string' ? { ...item, value: entry } : { ...item, ...entry };
      values.initials = initials(values.name);
      const part = each.content.cloneNode(true);
      fillSlots(part, values, ['title', 'text', 'value', 'name', 'time', 'date', 'state', 'initials']);
      setWords(part, ui, safe);
      setIcons(part, href, values.icon || safe.icon, opts.icons);
      out.append(part);
    });
    each.replaceWith(out);
  }
  fillSlots(root, safe, ROOT_SLOTS);
  setWords(root, ui, safe);
  setIcons(root, href, safe.icon, opts.icons);
  setPhoto(root, safe.icon, opts);

  root.removeAttribute('data-look');
  root.setAttribute('data-ui', '');
  root.setAttribute('data-palette', safe.palette);
  root.setAttribute('data-fonts', safe.fonts);
  root.setAttribute('role', 'img');
  root.lang = safe.lang;
  root.dir = safe.lang === 'he' ? 'rtl' : 'ltr';
  return root;
}

const label = (opts, safe, name) => [opts.typeNames?.[safe.type], name, safe.headline].filter(Boolean).join(', ');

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
  const root = draw(safe, template, opts);
  root.setAttribute('aria-label', label(opts, safe));
  mount.replaceChildren(root);
  mount.dataset.frame = FRAMES[safe.type];
  mount.dataset.type = safe.type;
  return safe;
}

/**
 * Every screen of the product, drawn and not yet placed: [{ id, shape, root }], the first the product's own
 * template. A screen whose template is missing is left out. `safe` comes from sanitize(); `names` are the
 * screens' names in the page's language, for each picture's label.
 */
export function drawScreens(safe, opts = {}, names = []) {
  const scope = opts.templates || document;
  return (SCREENS[safe.type] || []).map(([id, shape], i) => {
    const template = i === 0 ? scope.querySelector(`template[data-product="${safe.type}"]`)
      : scope.querySelector(`template[data-screen="${safe.type}-${id}"]`);
    if (!template) return null;
    const root = draw(safe, template, opts);
    root.setAttribute('aria-label', label(opts, safe, names[i]));
    return { id, shape: i === 0 ? FRAMES[safe.type] : shape, root };
  }).filter(Boolean);
}

// ---------------------------------------------------------------- the basic preview

// Words are compared folded: lower case, no accents or niqqud, no apostrophes or geresh, Hebrew final
// letters as their plain forms. A Hebrew word may carry up to two of the prefixes ו ה ב ל מ ש כ.
const FINALS = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const PREFIXES = 'והבלמשכ';
const HEBREW = /[א-ת]/;

export function fold(text) {
  return String(text).normalize('NFD')
    .replace(/[̀-֑ͯ-ׇֽֿׁׂׅׄ]/g, '')
    .replace(/['’`׳״"״]/g, '')
    .toLowerCase()
    .replace(/[ךםןףץ]/g, ch => FINALS[ch]);
}

export const tokens = text => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

function variants(token) {
  const out = [token];
  if (HEBREW.test(token)) {
    for (let i = 0; i < 2 && PREFIXES.includes(token[i]) && token.length - i > 2; i++) out.push(token.slice(i + 1));
  }
  return out;
}

const SUFFIXES = ['s', 'es', 'ימ', 'ות'];   // ים and ות, folded

function wordMatches(token, kw) {
  return variants(token).some(t => t === kw ||
    SUFFIXES.some(s => t === kw + s) ||
    (/[הת]$/.test(kw) && t === kw.slice(0, -1) + 'ות') ||   // מצגת → מצגות, אפליקציה → אפליקציות
    (kw.length >= 5 && !HEBREW.test(kw) && t.startsWith(kw)));
}

/** Each entry: [value, words...]; a word with a space is a phrase of consecutive words. */
function compile(table) {
  return table.flatMap(([value, ...words]) => words.map(w => ({ value, parts: tokens(w) })));
}

/** Every match in the text, earliest first; at one place the longer phrase, then the table's order. */
function matches(toks, entries) {
  const found = [];
  entries.forEach((e, order) => {
    for (let i = 0; i + e.parts.length <= toks.length; i++) {
      if (e.parts.every((p, j) => wordMatches(toks[i + j], p))) found.push({ i, len: e.parts.length, order, value: e.value });
    }
  });
  found.sort((x, y) => x.i - y.i || y.len - x.len || x.order - y.order);
  // a word inside a longer phrase is part of it ("web" in "sitio web"), not a match of its own
  return found.filter((m, k) => !found.some((n, j) => j < k && n.i <= m.i && m.i + m.len <= n.i + n.len));
}

const firstMatch = (toks, entries) => matches(toks, entries)[0]?.value;

const TYPE_WORDS = compile([
  ['landing', 'landing page', 'landing', 'one pager', 'דף נחיתה', 'דפי נחיתה', 'עמוד נחיתה', 'עמודי נחיתה', 'נחיתה',
    'pagina de aterrizaje', 'landing page'],
  ['deck', 'deck', 'presentation', 'slides', 'slide', 'pitch', 'powerpoint', 'keynote', 'מצגת', 'שקופיות', 'פיץ',
    'presentacion', 'diapositivas'],
  ['flyer', 'flyer', 'poster', 'leaflet', 'brochure', 'פלייר', 'עלון', 'פוסטר', 'ברושור', 'מודעה',
    'volante', 'folleto', 'cartel', 'afiche'],
  ['social', 'post', 'instagram', 'facebook', 'tiktok', 'story', 'stories', 'social media', 'פוסט', 'אינסטגרם', 'פייסבוק',
    'טיקטוק', 'סטורי', 'סושיאל', 'רשתות חברתיות', 'ניהול רשתות', 'רשתות', 'publicacion', 'redes sociales', 'redes'],
  ['automation', 'automat', 'workflow', 'zapier', 'bot', 'chatbot', 'reminder', 'reminders', 'אוטומציה', 'אוטומטי', 'אוטומטית',
    'בוט', 'צאטבוט', 'תזכורת', 'תזכורות', 'flujo', 'recordatorio'],
  ['app', 'web app', 'app', 'application', 'dashboard', 'crm', 'system', 'portal', 'אפליקציה', 'אפליקציית', 'מערכת',
    'דשבורד', 'ניהול',
    'aplicacion', 'sistema', 'panel', 'gestion'],
  ['website', 'website', 'web site', 'site', 'web', 'online store', 'online shop', 'ecommerce', 'e commerce', 'אתר',
    'חנות אינטרנטית', 'חנות אונליין', 'חנות וירטואלית', 'sitio web', 'sitio', 'pagina web', 'tienda online',
    'tienda en linea', 'tienda virtual'],
]);

const ICON_WORDS = compile([
  ['coffee', 'coffee', 'cafe', 'coffee shop', 'קפה', 'בית קפה', 'cafeteria'],
  ['croissant', 'bakery', 'bread', 'croissant', 'מאפייה', 'מאפיה', 'לחם', 'panaderia'],
  ['cake-slice', 'cake', 'pastry', 'patisserie', 'cupcake', 'עוגה', 'עוגות', 'קונדיטוריה', 'pasteleria', 'pastel', 'torta'],
  ['pizza', 'pizza', 'pizzeria', 'פיצה', 'פיצריה'],
  ['chef-hat', 'chef', 'שף', 'cocinero'],
  ['utensils', 'restaurant', 'food', 'catering', 'מסעדה', 'אוכל', 'קייטרינג', 'restaurante', 'comida'],
  ['wine', 'wine', 'winery', 'bar', 'pub', 'יין', 'יקב', 'פאב', 'vino', 'bodega'],
  ['dumbbell', 'gym', 'fitness', 'crossfit', 'personal trainer', 'trainer', 'חדר כושר', 'כושר', 'מאמן', 'מאמנת',
    'gimnasio', 'entrenador', 'entrenadora'],
  ['activity', 'pilates', 'yoga', 'פילאטיס', 'יוגה'],
  ['scissors', 'barber', 'hair', 'haircut', 'hairdresser', 'salon', 'מספרה', 'peluqueria', 'barberia'],
  ['sparkles', 'beauty', 'cosmetics', 'nails', 'makeup', 'spa', 'יופי', 'קוסמטיקה', 'קוסמטיקאית', 'ציפורניים', 'איפור',
    'belleza', 'estetica', 'unas', 'maquillaje'],
  ['stethoscope', 'clinic', 'doctor', 'dentist', 'dental', 'מרפאה', 'רופא', 'רופאה', 'שיניים', 'clinica', 'medico',
    'dentista'],
  ['heart-pulse', 'health', 'therapy', 'therapist', 'physio', 'physiotherapy', 'wellness', 'בריאות', 'טיפול', 'מטפלת',
    'מטפל', 'פיזיותרפיה', 'salud', 'terapia', 'fisioterapia'],
  ['home', 'real estate', 'realtor', 'apartments', 'apartment', 'נדלן', 'דירות', 'דירה', 'inmobiliaria', 'departamentos'],
  ['car', 'car', 'cars', 'garage', 'driving school', 'רכב', 'רכבים', 'מוסך', 'נהיגה', 'coche', 'autos'],
  ['wrench', 'plumber', 'plumbing', 'repair', 'repairs', 'handyman', 'mechanic', 'אינסטלטור', 'תיקונים', 'fontanero',
    'plomero', 'reparaciones'],
  ['hammer', 'construction', 'renovation', 'renovations', 'carpenter', 'שיפוצים', 'שיפוץ', 'בנייה', 'נגר', 'נגרייה',
    'construccion', 'reformas', 'carpintero'],
  ['graduation-cap', 'school', 'course', 'courses', 'tutor', 'tutoring', 'lessons', 'academy', 'בית ספר', 'קורס',
    'קורסים', 'שיעורים', 'שיעורי', 'מורה', 'escuela', 'cursos', 'curso', 'clases', 'academia'],
  ['camera', 'photographer', 'photography', 'photo', 'צלם', 'צלמת', 'צילום', 'fotografo', 'fotografa', 'fotografia'],
  ['waves', 'surf', 'surfing', 'swimming', 'pool', 'beach', 'גלישה', 'שחייה', 'בריכה', 'חוף', 'natacion', 'playa'],
  ['music', 'music', 'band', 'dj', 'singer', 'concert', 'מוזיקה', 'להקה', 'זמר', 'זמרת', 'הופעה', 'musica', 'banda', 'cantante',
    'concierto'],
  ['dog', 'dog', 'dogs', 'pet', 'pets', 'vet', 'veterinary', 'כלב', 'כלבים', 'חיות', 'וטרינר', 'perro', 'perros',
    'mascotas', 'veterinario', 'veterinaria'],
  ['baby', 'baby', 'kids', 'children', 'kindergarten', 'daycare', 'תינוק', 'תינוקות', 'ילדים', 'גן ילדים', 'bebe',
    'ninos', 'guarderia'],
  ['flower-2', 'florist', 'flowers', 'flower', 'פרחים', 'flores', 'floristeria'],
  ['leaf', 'garden', 'gardening', 'plants', 'גינון', 'גינה', 'צמחים', 'jardin', 'jardineria', 'plantas'],
  ['shirt', 'fashion', 'clothing', 'clothes', 'אופנה', 'בגדים', 'moda', 'ropa'],
  ['briefcase', 'lawyer', 'law firm', 'accountant', 'consulting', 'consultant', 'עורך דין', 'עורכת דין', 'עורכי דין', 'רואה חשבון',
    'ייעוץ', 'יועץ', 'abogado', 'abogada', 'contador', 'consultoria'],
  ['plane', 'travel', 'tours', 'tourism', 'נסיעות', 'טיולים', 'תיירות', 'viajes', 'turismo'],
  ['sofa', 'furniture', 'interior design', 'רהיטים', 'עיצוב פנים', 'muebles'],
  ['paintbrush', 'art', 'artist', 'painter', 'gallery', 'ceramics', 'pottery', 'אמנות', 'ציור', 'צייר', 'ציירת', 'גלריה',
    'קרמיקה', 'arte', 'pintor', 'pintora', 'galeria', 'ceramica'],
  ['laptop', 'software', 'tech', 'startup', 'saas', 'תוכנה', 'הייטק', 'סטארטאפ', 'tecnologia'],
  ['truck', 'moving', 'movers', 'delivery', 'logistics', 'הובלות', 'הובלה', 'משלוחים', 'mudanzas', 'envios', 'logistica'],
]);
// a shop says less about the business than what it sells: it counts only when nothing else matched
const SHOP_WORDS = compile([['shopping-bag', 'shop', 'store', 'boutique', 'חנות', 'בוטיק', 'tienda']]);

const ES_WORDS = new Set(tokens('de la el los las para mi mis una un con que y en por del al es su sus nuestro nuestra ' +
  'quiero necesito busco tienda negocio pagina sitio clinica panaderia'));
const EN_WORDS = new Set(tokens('the an for my our and with of to in is i need want we shop business website page ' +
  'store clinic bakery looking'));

/** he when Hebrew words are at least as many as Latin ones; Spanish or English by accents and common words. */
export function detectLang(text, pageLang = 'en') {
  const words = String(text).split(/[^\p{L}]+/u).filter(Boolean);
  const he = words.filter(w => HEBREW.test(w)).length;
  const latin = words.filter(w => /[a-zA-ZÀ-ɏ]/.test(w)).length;
  if (he && he >= latin) return 'he';
  if (!latin) return pick(pageLang, LANGS, DEFAULTS.lang);
  // ñ ¿ ¡ are Spanish only; an accented vowel also comes in English loanwords (café)
  let es = (String(text).match(/[ñ¿¡]/gi) || []).length * 2 + (String(text).match(/[áéíóúü]/gi) || []).length;
  let en = 0;
  for (const t of tokens(text)) { if (ES_WORDS.has(t)) es++; if (EN_WORDS.has(t)) en++; }
  if (es > en) return 'es';
  if (en > es) return 'en';
  return pageLang === 'es' || pageLang === 'en' ? pageLang : (pageLang === 'he' ? 'he' : DEFAULTS.lang);
}

// what the visitor already has is not what they ask for: "I have a website and need a bot" asks for the bot
const HAVE = new Set(tokens('have has had already יש כבר tengo tenemos ya'));

/** The product asked for: the earliest type word that does not follow "I have" by two words or less. */
export function detectType(text) {
  const toks = tokens(text);
  const found = matches(toks, TYPE_WORDS);
  const owned = m => toks.slice(Math.max(0, m.i - 2), m.i).some(t => HAVE.has(t));
  return (found.find(m => !owned(m)) || found[0])?.value || DEFAULTS.type;
}
/** The kind of business by its words, or undefined when none matched (the icon then falls back to the default). */
export const detectKind = text => firstMatch(tokens(text), ICON_WORDS) || firstMatch(tokens(text), SHOP_WORDS);
export const detectIcon = text => detectKind(text) || DEFAULTS.icon;

// Places a visitor may name, as each language writes them. A Hebrew one is found with its prefix (בחיפה),
// so is "in Haifa" and "en Haifa"; names that are also common words or first names are left out.
const PLACES = [
  ['תל אביב', 'Tel Aviv', 'Tel Aviv', 'tel aviv', 'תא'], ['ירושלים', 'Jerusalem', 'Jerusalén', 'jerusalem', 'jerusalen'],
  ['חיפה', 'Haifa', 'Haifa', 'haifa'], ['באר שבע', 'Beersheba', 'Beerseba', 'beersheba', 'beer sheva', 'beerseba'],
  ['אילת', 'Eilat', 'Eilat', 'eilat'], ['נתניה', 'Netanya', 'Netanya', 'netanya'], ['הרצליה', 'Herzliya', 'Herzliya', 'herzliya'],
  ['רעננה', 'Raanana', 'Raanana', 'raanana'], ['כפר סבא', 'Kfar Saba', 'Kfar Saba', 'kfar saba'],
  ['רמת גן', 'Ramat Gan', 'Ramat Gan', 'ramat gan'], ['גבעתיים', 'Givatayim', 'Givatayim', 'givatayim'],
  ['חולון', 'Holon', 'Holon', 'holon'], ['בת ים', 'Bat Yam', 'Bat Yam', 'bat yam'],
  ['ראשון לציון', 'Rishon LeZion', 'Rishon LeZion', 'rishon lezion', 'rishon', 'ראשלצ'],
  ['פתח תקווה', 'Petah Tikva', 'Petaj Tikva', 'petah tikva', 'פתח תקוה', 'פת'], ['רחובות', 'Rehovot', 'Rejovot', 'rehovot'],
  ['אשדוד', 'Ashdod', 'Ashdod', 'ashdod'], ['אשקלון', 'Ashkelon', 'Ashkelon', 'ashkelon'], ['מודיעין', 'Modiin', 'Modiin', 'modiin'],
  ['נהריה', 'Nahariya', 'Nahariya', 'nahariya'], ['עכו', 'Acre', 'Acre', 'akko'], ['טבריה', 'Tiberias', 'Tiberíades', 'tiberias'],
  ['נצרת', 'Nazareth', 'Nazaret', 'nazareth', 'nazaret'], ['צפת', 'Safed', 'Safed', 'safed', 'tzfat'],
  ['כרמיאל', 'Karmiel', 'Karmiel', 'karmiel'], ['חדרה', 'Hadera', 'Hadera', 'hadera'], ['עפולה', 'Afula', 'Afula', 'afula'],
  ['זכרון יעקב', 'Zichron Yaakov', 'Zijron Yaakov', 'zichron yaakov', 'זיכרון יעקב'], ['קיסריה', 'Caesarea', 'Cesarea', 'caesarea', 'cesarea'],
  ['יפו', 'Jaffa', 'Jaffa', 'jaffa', 'yafo'], ['הוד השרון', 'Hod HaSharon', 'Hod HaSharon', 'hod hasharon'],
  ['רמת השרון', 'Ramat HaSharon', 'Ramat HaSharon', 'ramat hasharon'], ['נס ציונה', 'Ness Ziona', 'Ness Ziona', 'ness ziona'],
  ['בית שמש', 'Beit Shemesh', 'Beit Shemesh', 'beit shemesh'], ['ראש העין', 'Rosh HaAyin', 'Rosh HaAyin', 'rosh haayin'],
  ['פנמה סיטי', 'Panama City', 'Ciudad de Panamá', 'panama city', 'ciudad de panama'],
  ['פנמה', 'Panama', 'Panamá', 'panama'], ['בוקטה', 'Boquete', 'Boquete', 'boquete'],
  ['בוקאס דל טורו', 'Bocas del Toro', 'Bocas del Toro', 'bocas del toro', 'bocas'], ['קולון', 'Colón', 'Colón', 'colon'],
  ['קורונדו', 'Coronado', 'Coronado', 'coronado'], ['פדסי', 'Pedasí', 'Pedasí', 'pedasi'], ['צ׳יטרה', 'Chitré', 'Chitré', 'chitre'],
  ['אל ואייה', 'El Valle', 'El Valle', 'el valle'], ['סנטה קטלינה', 'Santa Catalina', 'Santa Catalina', 'santa catalina'],
  ['ניו יורק', 'New York', 'Nueva York', 'new york', 'nueva york'], ['מיאמי', 'Miami', 'Miami', 'miami'],
  ['לונדון', 'London', 'Londres', 'london', 'londres'], ['מדריד', 'Madrid', 'Madrid', 'madrid'],
  ['ברצלונה', 'Barcelona', 'Barcelona', 'barcelona'], ['בוגוטה', 'Bogotá', 'Bogotá', 'bogota'], ['מדיין', 'Medellín', 'Medellín', 'medellin'],
  ['מקסיקו סיטי', 'Mexico City', 'Ciudad de México', 'mexico city', 'ciudad de mexico', 'cdmx'],
  ['בואנוס איירס', 'Buenos Aires', 'Buenos Aires', 'buenos aires'], ['לימה', 'Lima', 'Lima', 'lima'],
  ['סן חוסה', 'San José', 'San José', 'san jose'], ['קוסטה ריקה', 'Costa Rica', 'Costa Rica', 'costa rica'],
];
const PLACE_WORDS = compile(PLACES.map((row, i) => [i, row[0], ...row.slice(3)]));

/** The place the visitor named, as the language writes it with its preposition (' בחיפה', ' in Haifa'), or ''. */
export function detectPlace(text, lang = 'en') {
  const i = firstMatch(tokens(text), PLACE_WORDS);
  if (i === undefined) return '';
  const [he, en, es] = PLACES[i];
  return lang === 'he' ? ` ב${he}` : lang === 'es' ? ` en ${es}` : ` in ${en}`;
}

// a name ends at punctuation, or at a word that starts the next part of the request
const NAME_STOP = new Set(tokens('ו ש עם של רוצה רוצים צריך צריכה צריכים מחפש מחפשת אני אנחנו שלי שלנו אתר דף ' +
  'and with for that who in at i we our my want need looking website site page ' +
  'y con para que en de quiero necesito busco mi sitio pagina'));
const NAME_LEAD = /(?:בשם|שנקרא|שנקראת|שקוראים לו|שקוראים לה|קוראים לו|קוראים לה|called|named|llamad[oa]|se llama)\s+/iu;
const QUOTED = /["“”«»״]([^"“”«»״]{2,40})["“”«»״]/u;

/** The business's own name, when the visitor gave one: in quotes, or after "called" / "בשם" / "llamado". */
export function detectName(text) {
  const s = String(text);
  const q = s.match(QUOTED);
  if (q) return clip(q[1], LIMITS.business);
  const lead = s.match(NAME_LEAD);
  if (!lead) return '';
  const rest = s.slice(lead.index + lead[0].length).split(/[,.!?;:\n()\[\]–—-]/)[0];
  const latin = !HEBREW.test(rest.split(/\s+/)[0] || '');
  const words = [];
  for (const w of rest.split(/\s+/).filter(Boolean)) {
    const t = tokens(w)[0];
    if (!t || NAME_STOP.has(t) || firstMatch([t], PLACE_WORDS) !== undefined) break;
    // in English and Spanish a name is capitalised: "called Sunrise Bakery in Haifa" ends before "in"
    if (latin && words.length && !/^\p{Lu}/u.test(w)) break;
    if (HEBREW.test(w) && words.length && /^ב/.test(w) && firstMatch([t.slice(1)], PLACE_WORDS) !== undefined) break;
    words.push(w);
    if (words.length === 3) break;
  }
  if (latin && words.length && !/^\p{Lu}/u.test(words[0])) return '';
  return clip(words.join(' '), LIMITS.business);
}

/**
 * The basic preview made to look like the visitor's own business: its kind's name, headline, services,
 * offer and button (`kinds`: preview-kinds.json), their name and place when they gave them. Types with a
 * structure of their own (a deck, an app, an automation) keep it and take the name and a fitting line.
 */
export function tailor(preview, text, kinds) {
  const kind = detectKind(text);
  const pack = kind && kinds?.kinds?.[kind]?.[preview.lang];
  const common = kinds?.common?.[preview.lang] || {};
  const given = detectName(text);
  if (!pack) return given ? { ...preview, business: given } : preview;
  const business = given || pack.names[hash(text) % pack.names.length] || preview.business;
  const sub = pack.sub.replace('{place}', detectPlace(text, preview.lang));
  const icons = kinds.kinds[kind].icons || [];
  const items = pack.items.map(([title, body], i) => ({ title, text: body, icon: icons[i] || kind }));
  const out = { ...preview, icon: kind, business };
  switch (preview.type) {
    case 'landing': case 'website':
      return { ...out, headline: pack.headline, sub, cta: pack.cta, badge: pack.badge, items };
    case 'flyer':
      return { ...out, headline: pack.promo, sub, cta: pack.cta, badge: pack.badge, items };
    case 'social':
      return { ...out, headline: pack.promo, sub, cta: pack.cta, items: items.map(it => ({ ...it, text: '' })) };
    case 'deck':
      return { ...out, headline: pack.headline, sub: (common.deck_sub || '').replace('{business}', business) || sub };
    case 'app':
      return { ...out, sub: common.app_sub || sub };
    case 'automation':
      return { ...out, sub: common.automation_sub || sub };
    default:
      return out;
  }
}

/** FNV-1a, 32 bits: the same text always gets the same colours. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (const ch of fold(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/**
 * A preview from the visitor's own words, made in the browser: the type and the business's icon by
 * keywords in three languages, colours by a hash of the text, the type's own words in the visitor's
 * language, and their text as the subtitle; with `opts.kinds`, tailored to their kind of business.
 * `opts`: { basic, basicIcons, kinds }.
 */
export function basicPreview(text, pageLang, opts = {}) {
  const lang = detectLang(text, pageLang);
  const type = detectType(text);
  const h = hash(text);
  const basic = opts.basic?.[lang] || {};
  const base = basic.types?.[type] || {};
  const icons = opts.basicIcons?.[type] || [];
  const icon = detectIcon(text);
  const preview = {
    type, lang, icon,
    palette: PALETTES[h % PALETTES.length],
    fonts: FONTS[(h >>> 3) % FONTS.length],
    business: basic.business || '',
    headline: base.headline || '',
    sub: clip(text, LIMITS.sub),
    cta: base.cta || '',
    badge: base.badge || '',
    items: (base.items || []).map((item, i) => ({ ...item, icon: icons[i] || icon })),
  };
  return opts.kinds ? tailor(preview, text, opts.kinds) : preview;
}

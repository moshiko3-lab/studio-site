// The page's own motion (the kit's motion layer does hover, press and the hero's entrance).
//
// The hero's gallery turns (heroCycle), the services play as a showreel (reel), and the small things
// answer the pointer (polish). Every move is slow and even: long power3/expo eases, no bounce, no tilt,
// transforms and opacity only, so nothing reflows.
//
// None of it runs under reduced motion, without GSAP, or with no script: the gallery the build wrote
// stands still. The hero stops while the tab is hidden or it is off screen, and its pause button holds it.

import { renderPreview } from './preview.js';
import { live } from './live.js';
import { gallery } from './gallery.js';
import { sphere } from './sphere.js';
import { heroSea } from './sea.js';
import { heroOcean } from './ocean.js';

const site = readSite();
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function readSite() {
  try { return JSON.parse(document.getElementById('site-data')?.textContent || '{}'); }
  catch { return {}; }
}

/** The headline's words, each in a clipping box, for the rise; built from text, never from markup. */
function splitWords(el) {
  if (!el) return [];
  const text = el.textContent;
  const inner = [];
  const out = document.createDocumentFragment();
  for (const part of text.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) { out.append(document.createTextNode(part)); continue; }
    const box = document.createElement('span');
    box.className = 'pd-w';
    const word = document.createElement('span');
    word.className = 'pd-w__i';
    word.textContent = part;
    box.append(word);
    out.append(box);
    inner.push(word);
  }
  el.replaceChildren(out);
  return inner;
}

/** A figure such as 640, 12 or $18,400 counts up from nothing; anything else is left as written. */
function countUp(tl, el, at) {
  const m = /^(\D*)(\d[\d,]*)(\D*)$/.exec(el.textContent.trim());
  if (!m) return;
  const [, pre, digits, post] = m;
  const end = Number(digits.replace(/,/g, ''));
  const commas = digits.includes(',');
  const st = { v: 0 };
  const show = () => {
    const n = Math.round(st.v);
    el.textContent = pre + (commas ? n.toLocaleString('en-US') : String(n)) + post;
  };
  show();
  tl.to(st, { v: end, duration: 1.1, ease: 'power2.out', onUpdate: show }, at);
}

/** Resolves when the product's photograph can be drawn, or after a short wait, whichever comes first. */
function photoReady(root) {
  const img = root.querySelector('img.pd-photo');
  if (!img) return Promise.resolve();
  img.loading = 'eager';
  return Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
}

/** A product's parts, built in order from `at`: the photograph opens like a curtain and settles, the
    headline rises word by word, the small parts and the list follow, the numbers count up, the button
    lands. `skip` leaves out parts whose own loop shows them arriving (the chat's messages). */
function buildParts(gsap, tl, root, at, skip = '') {
  tl.addLabel('parts', at);
  const photo = root.querySelector('img.pd-photo');
  if (photo) {
    tl.fromTo(photo.parentElement, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, 'parts');
    tl.fromTo(photo, { scale: 1.14 }, { scale: 1, duration: 2.4, ease: 'expo.out' }, 'parts');
  }
  const words = splitWords(root.querySelector('.pd-h'));
  tl.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 1.1, stagger: .06, ease: 'expo.out' }, photo ? 'parts+=.5' : 'parts+=.15');
  const small = root.querySelectorAll('.pd-bar, .pd-nav, .pd-post__head, .pd-slide__top, .pd-side, .pd-badge, .pd-kicker, .pd-sub, .pd-status, .pd-chat__head');
  tl.fromTo(small, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .9, stagger: .05, ease: 'expo.out' }, '<.15');
  const list = [...root.querySelectorAll(':is(.pd-items, .pd-tiles, .pd-thumbs, .pd-strip, .pd-stats, .pd-nodes, .pd-msgs) > li, .pd-rows > i')]
    .filter(el => !(skip && el.matches(skip)));
  if (list.length) tl.fromTo(list, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .9, stagger: .09, ease: 'expo.out' }, '<.2');
  for (const b of root.querySelectorAll('.pd-stats b')) countUp(tl, b, '<');
  tl.fromTo(root.querySelectorAll('.pd-cta'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .9, ease: 'expo.out' }, '<.25');
  return tl;
}

/** The hero's warm light follows the pointer, slowly; with no pointer over the hero it drifts by itself.
    A touch screen keeps the drift only. Nothing tilts. */
function pointerLight(gsap, hero) {
  if (!hero) return;
  const pos = { x: 50, y: 26 };
  const paint = () => { hero.style.setProperty('--mx', pos.x.toFixed(2) + '%'); hero.style.setProperty('--my', pos.y.toFixed(2) + '%'); };
  const toX = gsap.quickTo(pos, 'x', { duration: 2.2, ease: 'power2.out', onUpdate: paint });
  const toY = gsap.quickTo(pos, 'y', { duration: 2.2, ease: 'power2.out', onUpdate: paint });
  const drift = gsap.timeline({ repeat: -1, yoyo: true, defaults: { duration: 9, ease: 'sine.inOut' }, onUpdate: paint })
    .to(pos, { x: 34, y: 40 }).to(pos, { x: 66, y: 22 });
  hero.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') drift.pause(); });
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = hero.getBoundingClientRect();
    toX((e.clientX - r.left) / r.width * 100); toY((e.clientY - r.top) / r.height * 100);
  });
  hero.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') drift.resume(); });
}

/* The hero's gallery (styles.css, the hero as an atelier): three frames of one size, the piece on show in
   front and its neighbours turned back on either side. Every few seconds the next request writes itself
   into the bar, and the gallery turns: the next piece comes round to the front, the one on show steps
   back to the other side, the last one leaves and a new one comes in where it will be next. Long, even
   eases, transforms and opacity only. Below 1024px the neighbours are hidden and the piece on show gives
   way to the next in place, a slow fade. */
function heroCycle() {
  const gsap = window.gsap;
  const stage = document.querySelector('[data-hero-stage]');
  if (!stage || !gsap || reduce.matches) return;
  const ask = stage.querySelector('.hero-ask');
  const brief = stage.querySelector('[data-hero-brief]');
  const button = stage.querySelector('[data-hero-pause]');
  const ids = (site.heroCycle || []).filter(id => site.demos?.[id]);
  const slot = { centre: stage.querySelector('[data-hero-product]'), next: stage.querySelector('.hero-side--next'), prev: stage.querySelector('.hero-side--prev') };
  if (!slot.centre || !slot.next || !slot.prev || !brief || ids.length < 3) return;

  const opts = {
    iconHref: site.iconSprite, icons: site.icons, lang: site.lang, basic: site.basic, basicIcons: site.basicIcons,
    typeNames: site.text?.types, photos: site.photos, photoDir: site.photoDir, photoSizes: site.photoSizes,
  };
  const rtl = document.documentElement.dir === 'rtl';
  const s = rtl ? -1 : 1;                                   // the side the next piece waits on: right, or left in Hebrew
  const wide = matchMedia('(min-width: 1024px)');
  const sideX = () => parseFloat(getComputedStyle(stage).getPropertyValue('--side-x')) || 72;
  const DIM = 'brightness(.62) saturate(.8)', LIT = 'brightness(1) saturate(1)';
  const at = {
    // x: 0 always: GSAP reads the stylesheet's own translate as pixels, which would add to xPercent
    centre: () => ({ x: 0, xPercent: 0, rotationY: 0, scale: 1, autoAlpha: 1, filter: LIT }),
    next: () => ({ x: 0, xPercent: sideX() * s, rotationY: -28 * s, scale: .78, autoAlpha: .4, filter: DIM }),
    prev: () => ({ x: 0, xPercent: -sideX() * s, rotationY: 28 * s, scale: .78, autoAlpha: .4, filter: DIM }),
    gone: () => ({ x: 0, xPercent: -(sideX() + 44) * s, rotationY: 40 * s, scale: .6, autoAlpha: 0, filter: DIM }),
    coming: () => ({ x: 0, xPercent: (sideX() + 44) * s, rotationY: -40 * s, scale: .6, autoAlpha: 0, filter: DIM }),
  };
  const place = () => { for (const role of ['centre', 'next', 'prev']) gsap.set(slot[role], at[role]()); };
  // each frame takes the classes and the attributes of the place it now holds, so a resize, the styles and
  // a screen reader agree with what shows
  const assign = () => {
    for (const [role, el] of Object.entries(slot)) {
      el.classList.toggle('hero-side', role !== 'centre');
      el.classList.toggle('hero-side--next', role === 'next');
      el.classList.toggle('hero-side--prev', role === 'prev');
      if (role === 'centre') { el.setAttribute('data-hero-product', ''); el.removeAttribute('aria-hidden'); el.style.zIndex = ''; }
      else { el.removeAttribute('data-hero-product'); el.setAttribute('aria-hidden', 'true'); el.style.zIndex = ''; }
    }
  };

  let held = false;        // the visitor pressed pause
  let away = false;        // the tab is hidden, or the hero is off screen
  let active = null;       // the timeline playing now
  const stopped = () => held || away || reduce.matches;
  const sync = () => { if (active) stopped() ? active.pause() : active.resume(); };
  const play = tl => { active = tl; if (stopped()) tl.pause(); return tl; };

  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => {
      held = !held;
      button.setAttribute('aria-pressed', String(held));
      button.setAttribute('aria-label', held ? button.dataset.labelPlay : button.dataset.labelPause);
      sync();
    });
  }
  let offscreen = false;
  document.addEventListener('visibilitychange', () => { away = document.hidden || offscreen; sync(); });
  new IntersectionObserver(([e]) => { offscreen = !e.isIntersecting; away = document.hidden || offscreen; sync(); }).observe(stage);
  reduce.addEventListener('change', sync);

  // the request writes itself: the last one runs back out, the next types in at an even pace
  const write = (tl, text) => {
    const old = brief.textContent;
    const out = { n: old.length }, inn = { n: 0 };
    tl.call(() => ask?.classList.add('is-typing'));
    tl.to(out, { n: 0, duration: .22, ease: 'power1.in', onUpdate: () => { brief.textContent = old.slice(0, Math.round(out.n)); } });
    tl.to(inn, { n: text.length, duration: Math.min(1.05, .25 + text.length * .012), ease: 'none',
      onUpdate: () => { brief.textContent = text.slice(0, Math.round(inn.n)); } }, '>.08');
    tl.call(() => { ask?.classList.remove('is-typing'); ask?.classList.add('is-thinking'); });
  };

  // a piece arriving at the front builds itself: a line of ocean light runs down the frame and its parts come
  // up behind it, top to foot, as the visitor's own page does (live.js)
  const scan = document.createElement('i');
  scan.className = 'hero-scan';
  scan.setAttribute('aria-hidden', 'true');
  stage.append(scan);
  const assemble = (tl, frame, at) => {
    tl.call(() => {
      const root = frame.firstElementChild;
      if (!root) return;
      const parts = root.querySelectorAll(':scope > *, :scope > * > *');
      const s = stage.getBoundingClientRect();
      const r = root.getBoundingClientRect();
      gsap.set(scan, { left: r.left - s.left, width: r.width, top: r.top - s.top, autoAlpha: 0 });
      gsap.timeline()
        .to(scan, { autoAlpha: 1, duration: .12 })
        .to(scan, { top: r.bottom - s.top, duration: .75, ease: 'power2.inOut' }, 0)
        .to(scan, { autoAlpha: 0, duration: .25 }, .6);
      gsap.fromTo(parts, { autoAlpha: 0, y: 14, filter: 'blur(4px)' },
        { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: .6, ease: 'expo.out', stagger: { each: .028, from: 'start' },
          clearProps: 'opacity,visibility,transform,filter' });
    }, null, at);
  };

  const turn = (upcoming, text) => {
    const tl = gsap.timeline();
    write(tl, text);
    tl.addLabel('turn', '>.25');
    tl.call(() => document.dispatchEvent(new Event('hero:turn')), null, 'turn+=.3');
    tl.call(() => ask?.classList.remove('is-thinking'), null, 'turn+=.45');
    const { centre, next, prev } = slot;
    if (wide.matches) {
      // a quick, decided swing: the next piece sweeps to the front and builds itself there under a line of
      // light, while the one on show swings back and the last one leaves
      const D = 1.05, ease = 'expo.inOut';
      tl.set(next, { zIndex: 3 }, 'turn');
      tl.to(next, { ...at.centre(), duration: D, ease }, 'turn');
      tl.to(centre, { ...at.prev(), duration: D, ease }, 'turn');
      tl.to(prev, { ...at.gone(), duration: D * .6, ease: 'power3.in' }, 'turn');
      assemble(tl, next, `turn+=${D * .62}`);
      // the frame that left comes back round with the piece after next, from beyond the far side
      tl.call(() => renderPreview(upcoming, prev, opts), null, `turn+=${D * .6}`);
      tl.set(prev, at.coming(), `turn+=${D * .6}`);
      tl.to(prev, { ...at.next(), duration: .9, ease: 'expo.out' }, `turn+=${D * .62}`);
    } else {
      tl.to(centre, { autoAlpha: 0, y: -12, duration: .45, ease: 'power2.in' }, 'turn');
      tl.call(() => { renderPreview(upcoming, prev, opts); }, null, 'turn+=.45');
      tl.set(next, { ...at.centre(), y: 18, autoAlpha: 0 }, 'turn+=.45');
      tl.call(() => { slot.centre = next; slot.next = prev; slot.prev = centre; assign(); }, null, 'turn+=.45');
      tl.to(next, { y: 0, autoAlpha: 1, duration: .8, ease: 'expo.out' }, 'turn+=.5');
      assemble(tl, next, 'turn+=.5');
      tl.set(centre, { ...at.prev(), y: 0 });
      tl.set(prev, at.next());
      return tl;
    }
    tl.call(() => { slot.centre = next; slot.next = prev; slot.prev = centre; assign(); });
    return tl;
  };

  // a visitor's own page takes the front frame (live.js): the gallery stops for good where it stands
  document.addEventListener('hero:hold', () => {
    held = true;
    active?.kill();
    active = null;
    place();
    ask?.classList.remove('is-typing', 'is-thinking');
    if (button) button.hidden = true;
    // the visitor's page is the only one on show: the neighbours step away and the front frame grows (styles.css)
    stage.classList.add('is-yours');
    if (wide.matches) {
      gsap.to(slot.next, { ...at.coming(), duration: 1.1, ease: 'power3.inOut' });
      gsap.to(slot.prev, { ...at.gone(), duration: 1.1, ease: 'power3.inOut' });
    }
  }, { once: true });

  pointerLight(gsap, stage.closest('.hero'));
  place();
  wide.addEventListener('change', place);

  const hold = sec => gsap.timeline().to({}, { duration: sec });
  const preload = id => {
    const name = site.demos[id]?.icon;
    if (name && site.photos?.includes(name)) new Image().src = `${site.photoDir}${name}-720.webp`;
  };

  (async () => {
    let i = 0;
    preload(ids[2 % ids.length]);
    await play(hold(2.2));                       // the gallery the build wrote has just entered with the page
    for (;;) {
      const nextId = ids[(i + 1) % ids.length];
      const upcoming = site.demos[ids[(i + 2) % ids.length]];
      await play(turn(upcoming, site.demos[nextId].brief || ''));
      i = (i + 1) % ids.length;
      preload(ids[(i + 2) % ids.length]);
      await play(hold(2.4));
    }
  })();
}

/* The services as a showreel, from 1024px with motion (styles.css #services.is-reel): the section pins
   while the visitor scrolls, and each service in turn takes the dark stage. Its product comes up into the
   light, each kind a little in its own way but all slow and even (a page rises, the flyer unrolls from the
   top, the deck slides in from the side), builds its parts, then runs its loop. The list beside it jumps
   to any service. Below 1024px, under reduced motion and with no script the cards stay as they are. */
function reel() {
  const gsap = window.gsap;
  const sec = document.getElementById('services');
  if (!gsap || !sec) return;
  const wrap = sec.querySelector(':scope > .wrap');
  const cards = [...sec.querySelectorAll('.svc')];
  const n = cards.length;
  if (!wrap || n < 2) return;
  const mq = matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)');
  const rtl = document.dir === 'rtl' || document.documentElement.dir === 'rtl';
  const part = (c, sel) => c.querySelector(sel);
  const RISE = { y: 70, scale: .96, transformOrigin: '50% 100%' };
  const ARRIVE = {
    landing: RISE, website: RISE, app: RISE, social: RISE, chat: RISE,
    deck: { x: rtl ? -90 : 90, scale: .97, transformOrigin: '50% 50%' },
    flyer: { y: -24, clipPath: 'inset(0% 0% 100% 0%)', transformOrigin: '50% 0%' },
    automation: { scale: .92, transformOrigin: '50% 50%' },
  };
  let on = false, idx = -1, raf = 0, active = null, nav = null;

  const arrive = (card, dir) => {
    const product = part(card, '.svc__product');
    const root = part(product, '.pd');
    const type = product.dataset.type;
    const tl = gsap.timeline();
    product.classList.add('is-building');
    tl.fromTo(root, { autoAlpha: 0, x: 0, y: 0, filter: 'blur(8px)', ...ARRIVE[type] },
      { autoAlpha: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)', clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.out' }, 0);
    buildParts(gsap, tl, root, .45, '.pd-msgs > li');
    tl.call(() => { product.classList.remove('is-building'); gsap.set(root, { clearProps: 'filter,clipPath' }); });
    return tl;
  };

  const go = i => {
    if (active) active.progress(1).kill();
    const dir = i > idx ? 1 : -1;
    const prev = idx >= 0 ? cards[idx] : null;
    const next = cards[i];
    idx = i;
    nav?.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    const accent = getComputedStyle(part(next, '.pd')).getPropertyValue('--pd-accent').trim();
    if (accent) sec.style.setProperty('--glow', accent);
    const tl = gsap.timeline();
    if (prev) {
      const pText = part(prev, '.svc__text'), pPanel = part(prev, '.panel');
      tl.to(pText, { autoAlpha: 0, y: -12 * dir, duration: .4, ease: 'power2.in' }, 0);
      tl.to(part(prev, '.svc__product > .pd'), { autoAlpha: 0, y: -40 * dir, scale: .97, filter: 'blur(6px)', duration: .6, ease: 'power2.in' }, 0);
      tl.call(() => { pText.classList.remove('is-shown'); pPanel.classList.remove('is-shown'); }, null, .6);
    }
    const text = part(next, '.svc__text');
    text.classList.add('is-shown');
    part(next, '.panel').classList.add('is-shown');
    gsap.set(text, { autoAlpha: 1, y: 0 });
    tl.fromTo(text.children, { autoAlpha: 0, y: 16 * dir }, { autoAlpha: 1, y: 0, duration: 1.1, stagger: .08, ease: 'expo.out' }, prev ? .4 : 0);
    tl.add(arrive(next, dir), prev ? .36 : 0);
    active = tl;
  };

  const measure = () => {
    raf = 0;
    if (!on) return;
    const r = sec.getBoundingClientRect();
    const room = Math.max(1, r.height - innerHeight);
    const p = Math.min(1, Math.max(0, -r.top / room));
    nav.style.setProperty('--p', p.toFixed(4));
    if (idx < 0 && r.top > innerHeight * .4) return;     // the first service builds as the stage comes up, not out of sight
    const i = Math.min(n - 1, Math.floor(p * n));
    if (i !== idx) go(i);
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };

  const jump = i => {
    const r = sec.getBoundingClientRect();
    const room = r.height - innerHeight;
    scrollTo({ top: scrollY + r.top + room * (i + .5) / n, behavior: 'smooth' });
  };

  const enable = () => {
    on = true;
    sec.style.setProperty('--n', n);
    sec.classList.add('is-reel');
    nav = document.createElement('ol');
    nav.className = 'reel-nav';
    nav.setAttribute('aria-labelledby', 'services-h');
    cards.forEach((c, k) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      const no = document.createElement('span');
      no.className = 'reel-nav__no';
      no.textContent = String(k + 1).padStart(2, '0');
      b.append(no, document.createTextNode(part(c, 'h3')?.textContent || ''));
      b.addEventListener('click', () => jump(k));
      li.append(b);
      nav.append(li);
    });
    wrap.append(nav);
    idx = -1;
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    measure();
  };
  const disable = () => {
    on = false;
    if (active) active.progress(1).kill();
    active = null;
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    nav?.remove();
    nav = null;
    sec.classList.remove('is-reel');
    sec.style.removeProperty('--n');
    sec.style.removeProperty('--glow');
    for (const c of cards) {
      part(c, '.svc__text').classList.remove('is-shown');
      part(c, '.panel').classList.remove('is-shown');
      part(c, '.svc__product').classList.remove('is-building');
      gsap.set([part(c, '.svc__text'), ...part(c, '.svc__text').children, ...c.querySelectorAll('.svc__product .pd, .svc__product .pd *')], { clearProps: 'all' });
    }
  };
  const sync = () => { if (mq.matches && !on) enable(); else if (!mq.matches && on) disable(); };
  mq.addEventListener('change', sync);
  sync();
}

/* The small things a visitor feels: a button leans a few pixels toward the pointer and settles back
   when it leaves (on its own `translate`, so the motion layer's lift and press still work); a card
   carries a soft light where the pointer is; and each section's heading rises word by word the first
   time it comes into view. A touch screen and reduced motion get none of it. */
function polish() {
  const gsap = window.gsap;
  if (!gsap || reduce.matches) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) {
    for (const b of document.querySelectorAll('.btn')) {
      const at = { x: 0, y: 0 };
      const paint = () => { b.style.translate = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px`; };
      const toX = gsap.quickTo(at, 'x', { duration: .5, ease: 'power3.out', onUpdate: paint });
      const toY = gsap.quickTo(at, 'y', { duration: .5, ease: 'power3.out', onUpdate: paint });
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        toX(((e.clientX - r.left) / r.width - .5) * Math.min(8, r.width * .05));
        toY(((e.clientY - r.top) / r.height - .5) * 4);
      });
      b.addEventListener('pointerleave', () => {
        gsap.to(at, { x: 0, y: 0, duration: .9, ease: 'power3.out', onUpdate: paint, overwrite: true });
      });
    }
    for (const c of document.querySelectorAll('main .card')) {
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--cx', `${e.clientX - r.left}px`);
        c.style.setProperty('--cy', `${e.clientY - r.top}px`);
        c.classList.add('has-spot');
      });
      c.addEventListener('pointerleave', () => c.classList.remove('has-spot'));
    }
  }
  // each heading's letters climb out of their words one after another, turning upright as they come;
  // the heading is put back as written once they are all up (SplitText's revert). Without SplitText
  // the words rise whole, as before. The statement's own moment keeps its heading.
  const Split = window.SplitText;
  if (Split) gsap.registerPlugin(Split);
  const tilt = document.documentElement.dir === 'rtl' ? -14 : 14;
  const heads = [...document.querySelectorAll('main > section:not(.hero) h2')].filter(h => !h.matches('[data-moment]'));
  const splits = new Map();
  const io = new IntersectionObserver(es => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const split = splits.get(e.target);
      if (split) {
        gsap.to(split.chars, { yPercent: 0, rotate: 0, autoAlpha: 1, duration: 1.2, stagger: .02, ease: 'expo.out', onComplete: () => split.revert() });
        continue;
      }
      const words = e.target.querySelectorAll('.pd-w__i');
      gsap.to(words, { yPercent: 0, duration: 1.4, stagger: .07, ease: 'expo.out', onComplete: () => gsap.set(words, { clearProps: 'transform' }) });
    }
  }, { threshold: .6 });
  for (const h of heads) {
    const r = h.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) continue;          // already on screen: it stays as it is
    if (Split) {
      const split = Split.create(h, { type: 'words,chars', mask: 'words' });
      gsap.set(split.chars, { yPercent: 115, rotate: tilt, autoAlpha: 0 });
      splits.set(h, split);
    } else gsap.set(splitWords(h), { yPercent: 110 });
    io.observe(h);
  }
}

/* The effects a visitor notices: the headline's gleam (once after the hero enters, and each time the
   gallery turns: heroCycle sends 'hero:turn'), and a champagne ring that follows the pointer a beat
   behind, opens over anything that can be pressed and closes on press. A touch screen and reduced
   motion get neither; the system pointer always stays. */
function effects() {
  const gsap = window.gsap;
  if (!gsap || reduce.matches) return;
  const h1 = document.querySelector('.hero.hero--split h1');
  if (h1) {
    const gleam = () => {
      if (h1.classList.contains('is-gleam')) return;
      h1.classList.add('is-gleam');
      h1.addEventListener('animationend', () => h1.classList.remove('is-gleam'), { once: true });
    };
    setTimeout(gleam, 2400);
    document.addEventListener('hero:turn', gleam);
  }
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const ring = document.createElement('div');
  ring.className = 'cursor-ring';
  ring.setAttribute('aria-hidden', 'true');
  document.body.append(ring);
  const toX = gsap.quickTo(ring, 'x', { duration: .55, ease: 'power3.out' });
  const toY = gsap.quickTo(ring, 'y', { duration: .55, ease: 'power3.out' });
  const PRESS = 'a, button, [role="button"], label, summary, input, textarea, select, .card, .hero-product';
  // over a product or a piece of work the ring swells into a disc that inverts what is under it and
  // shows an arrow: "look at this"
  const LOOK = '#work .work, .hero-product, .svc__product';
  ring.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  let shown = false;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!shown) { gsap.set(ring, { x: e.clientX, y: e.clientY }); ring.classList.add('is-on'); shown = true; }
    toX(e.clientX); toY(e.clientY);
    const look = !!e.target.closest?.(LOOK);
    ring.classList.toggle('is-view', look);
    ring.classList.toggle('is-over', !look && !!e.target.closest?.(PRESS));
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ring.classList.remove('is-on'); shown = false; });
  addEventListener('pointerdown', () => ring.classList.add('is-down'));
  addEventListener('pointerup', () => ring.classList.remove('is-down'));
}

// the hero's sea: drawn for real with WebGL, else the 2D dotted sea
{
  const hero = document.querySelector('.hero.hero--split');
  let real = false;
  try { real = heroOcean(hero); } catch (e) { console.warn('ocean', e); }
  if (!real) try { heroSea(hero); } catch (e) { console.warn('sea', e); }
}
heroCycle();
live(site);
let ball = false;
try { ball = sphere(); } catch (e) { console.warn('app: sphere', e); }
if (!ball) try { gallery(); } catch (e) { console.warn('app: gallery', e); }
reel();
polish();
effects();

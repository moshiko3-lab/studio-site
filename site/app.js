// The page's own motion (the kit's motion layer does hover, press and the hero's entrance).
//
// The hero's cycle: the request types itself into the bar, and the product builds in front of the
// visitor: the frame lifts in, the photograph opens like a curtain and settles, the headline rises word
// by word, the small parts and the list follow, the numbers count up, the button lands. It holds, clears,
// and the next request starts. One GSAP timeline per stage, transforms and opacity (the photograph's
// curtain is a clip-path), so nothing reflows.
//
// It never runs under reduced motion, without GSAP, or with no script: the flyer the build wrote stands
// still. It stops while the tab is hidden or the hero is off screen, and the pause button holds it.

import { renderPreview } from './preview.js';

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
    tl.fromTo(photo.parentElement, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut' }, 'parts');
    tl.fromTo(photo, { scale: 1.22 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 'parts');
  }
  const words = splitWords(root.querySelector('.pd-h'));
  tl.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: .8, stagger: .05, ease: 'expo.out' }, photo ? 'parts+=.35' : 'parts+=.1');
  const small = root.querySelectorAll('.pd-bar, .pd-nav, .pd-post__head, .pd-slide__top, .pd-side, .pd-badge, .pd-kicker, .pd-sub, .pd-status, .pd-chat__head');
  tl.fromTo(small, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .6, stagger: .04, ease: 'expo.out' }, '<.1');
  const list = [...root.querySelectorAll(':is(.pd-items, .pd-tiles, .pd-thumbs, .pd-strip, .pd-stats, .pd-nodes, .pd-msgs) > li, .pd-rows > i')]
    .filter(el => !(skip && el.matches(skip)));
  if (list.length) tl.fromTo(list, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .6, stagger: .08, ease: 'expo.out' }, '<.2');
  for (const b of root.querySelectorAll('.pd-stats b')) countUp(tl, b, '<');
  tl.fromTo(root.querySelectorAll('.pd-cta'), { autoAlpha: 0, scale: .88 }, { autoAlpha: 1, scale: 1, duration: .6, ease: 'back.out(2.2)' }, '<.25');
  return tl;
}

/** The hero's light follows the pointer, and the product leans toward it a few degrees; with no
    pointer over the hero the light drifts slowly by itself. A touch screen keeps the drift only. */
function pointerLight(gsap, hero, lean) {
  if (!hero) return;
  const pos = { x: 72, y: 30 };
  const paint = () => { hero.style.setProperty('--mx', pos.x.toFixed(2) + '%'); hero.style.setProperty('--my', pos.y.toFixed(2) + '%'); };
  const toX = gsap.quickTo(pos, 'x', { duration: 1.1, ease: 'power3.out', onUpdate: paint });
  const toY = gsap.quickTo(pos, 'y', { duration: 1.1, ease: 'power3.out', onUpdate: paint });
  const drift = gsap.timeline({ repeat: -1, yoyo: true, defaults: { duration: 6, ease: 'sine.inOut' }, onUpdate: paint })
    .to(pos, { x: 38, y: 62 }).to(pos, { x: 80, y: 44 });
  if (lean) gsap.set(lean, { transformPerspective: 1400 });
  const rx = lean && gsap.quickTo(lean, 'rotationX', { duration: .9, ease: 'power3.out' });
  const ry = lean && gsap.quickTo(lean, 'rotationY', { duration: .9, ease: 'power3.out' });
  hero.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') drift.pause(); });
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = hero.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    toX(fx * 100); toY(fy * 100);
    if (rx) { rx((.5 - fy) * 6); ry((fx - .5) * 8); }
  });
  hero.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch') return;
    if (rx) { rx(0); ry(0); }
    drift.resume();
  });
}

function heroCycle() {
  const gsap = window.gsap;
  const stage = document.querySelector('[data-hero-stage]');
  if (!stage || !gsap || reduce.matches) return;
  const mount = stage.querySelector('[data-hero-product]');
  const ask = stage.querySelector('.hero-ask');
  const brief = stage.querySelector('[data-hero-brief]');
  const button = stage.querySelector('[data-hero-pause]');
  const ids = (site.heroCycle || []).filter(id => site.demos?.[id]);
  if (!mount || !brief || ids.length < 2) return;

  const opts = {
    iconHref: site.iconSprite, icons: site.icons, lang: site.lang, basic: site.basic, basicIcons: site.basicIcons,
    typeNames: site.text?.types, photos: site.photos, photoDir: site.photoDir, photoSizes: site.photoSizes,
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

  const type = (tl, text, at) => {
    const st = { n: 0 };
    tl.call(() => ask?.classList.add('is-typing'), null, at);
    tl.to(st, { n: text.length, duration: Math.min(1.2, .25 + text.length * .014), ease: 'none',
      onUpdate: () => { brief.textContent = text.slice(0, Math.round(st.n)); } }, '>');
    tl.call(() => ask?.classList.remove('is-typing'));
  };

  const build = (root, text) => {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    type(tl, text, 0);
    tl.call(() => ask?.classList.add('is-thinking'));
    tl.call(() => glow(root), null, '-=.5');
    // it comes up out of the depth as the request ends, tilted back and soft, and settles
    tl.fromTo(root, { autoAlpha: 0, y: 90, rotateX: 22, scale: .86, filter: 'blur(14px)', transformOrigin: '50% 100%' },
      { autoAlpha: 1, y: 0, rotateX: 0, scale: 1, filter: 'blur(0px)', duration: 1.2 }, '-=.45');
    tl.call(() => ask?.classList.remove('is-thinking'), null, '<.5');
    buildParts(gsap, tl, root, '<.1');
    tl.call(() => gsap.set(root, { clearProps: 'filter' }));
    return tl;
  };

  const clear = prev => {
    const tl = gsap.timeline();
    const text = brief.textContent;
    const st = { n: text.length };
    tl.to(st, { n: 0, duration: .35, ease: 'power1.in', onUpdate: () => { brief.textContent = text.slice(0, Math.round(st.n)); } }, 0);
    for (const g of mount.querySelectorAll(':scope > .pd-ghost')) tl.to(g, { autoAlpha: 0, y: -60, scale: .72, duration: .5, ease: 'power2.in', onComplete: () => g.remove() }, 0);
    if (prev) {
      prev.classList.add('pd-ghost');
      tl.to(prev, { autoAlpha: .22, y: -34, scale: .82, filter: 'blur(4px)', duration: .8, ease: 'power3.inOut' }, 0);
    }
    return tl;
  };

  const hero = stage.closest('.hero');
  const scratch = document.createElement('div');
  const glow = root => {
    const a = root && getComputedStyle(root).getPropertyValue('--pd-accent').trim();
    if (a && hero) hero.style.setProperty('--hglow', a);
  };
  glow(mount.firstElementChild);
  pointerLight(gsap, hero, mount);

  const hold = s => gsap.timeline().to({}, { duration: s });
  const preload = id => {
    const name = site.demos[id]?.icon;
    if (name && site.photos?.includes(name)) new Image().src = `${site.photoDir}${name}-720.webp`;
  };

  (async () => {
    let i = 0;
    preload(ids[1]);
    await play(hold(3.6));                       // the flyer the build wrote has just entered with the page
    for (;;) {
      i = (i + 1) % ids.length;
      const demo = site.demos[ids[i]];
      await play(clear(mount.querySelector(':scope > .pd:not(.pd-ghost)')));
      renderPreview(demo, scratch, opts);
      const root = scratch.firstElementChild;
      mount.append(root);
      gsap.set(root, { autoAlpha: 0 });
      await photoReady(root);
      await play(build(root, demo.brief || ''));
      preload(ids[(i + 1) % ids.length]);
      await play(hold(2.8));
    }
  })();
}

/* The services as a showreel, from 1024px with motion (styles.css #services.is-reel): the section pins
   while the visitor scrolls, and each service in turn takes the dark stage. Its product arrives in its
   own way (a page rises out of the floor, the flyer comes off the printer, the post drops into the feed,
   the deck swings in, the phone rises), builds its parts, then runs its loop; the light behind it takes
   the product's accent. The list beside it jumps to any service. Below 1024px, under reduced motion and
   with no script the cards stay as they are. */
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
  const ARRIVE = {
    landing: { rotateX: 26, y: 160, scale: .82, transformOrigin: '50% 100%' },
    website: { rotateX: 26, y: 160, scale: .82, transformOrigin: '50% 100%' },
    app: { rotateX: -22, y: -120, scale: .84, transformOrigin: '50% 0%' },
    deck: { rotateY: rtl ? 40 : -40, x: rtl ? -160 : 160, scale: .88, transformOrigin: rtl ? '0% 50%' : '100% 50%' },
    flyer: { y: -90, clipPath: 'inset(0% 0% 100% 0%)', transformOrigin: '50% 0%' },
    social: { y: -220, rotate: rtl ? 7 : -7, scale: .9, transformOrigin: '50% 50%' },
    automation: { scale: .7, transformOrigin: '50% 50%' },
    chat: { y: 240, scale: .9, transformOrigin: '50% 100%' },
  };
  const BOUNCE = new Set(['social', 'chat', 'automation']);
  let on = false, idx = -1, raf = 0, active = null, nav = null;

  const arrive = (card, dir) => {
    const product = part(card, '.svc__product');
    const root = part(product, '.pd');
    const type = product.dataset.type;
    const tl = gsap.timeline();
    product.classList.add('is-building');
    tl.fromTo(root, { autoAlpha: 0, x: 0, y: 0, rotateX: 0, rotateY: 0, rotate: 0, filter: 'blur(14px)', transformPerspective: 1500, ...ARRIVE[type] },
      { autoAlpha: 1, x: 0, y: 0, rotateX: 0, rotateY: 0, rotate: 0, scale: 1, filter: 'blur(0px)', clipPath: 'inset(0% 0% 0% 0%)',
        duration: 1.15, ease: BOUNCE.has(type) ? 'back.out(1.5)' : 'expo.out' }, 0);
    buildParts(gsap, tl, root, .35, '.pd-msgs > li');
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
      tl.to(pText, { autoAlpha: 0, y: -18 * dir, duration: .32, ease: 'power2.in' }, 0);
      tl.to(part(prev, '.svc__product > .pd'), { autoAlpha: 0, y: -90 * dir, scale: .9, rotateX: 12 * dir, filter: 'blur(10px)', duration: .5, ease: 'power2.in' }, 0);
      tl.call(() => { pText.classList.remove('is-shown'); pPanel.classList.remove('is-shown'); }, null, .5);
    }
    const text = part(next, '.svc__text');
    text.classList.add('is-shown');
    part(next, '.panel').classList.add('is-shown');
    gsap.set(text, { autoAlpha: 1, y: 0 });
    tl.fromTo(text.children, { autoAlpha: 0, y: 22 * dir }, { autoAlpha: 1, y: 0, duration: .7, stagger: .07, ease: 'expo.out' }, prev ? .3 : 0);
    tl.add(arrive(next, dir), prev ? .28 : 0);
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

/* The small things a visitor feels: a button leans toward the pointer as it comes near and springs back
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
        toX(((e.clientX - r.left) / r.width - .5) * Math.min(14, r.width * .08));
        toY(((e.clientY - r.top) / r.height - .5) * 8);
      });
      b.addEventListener('pointerleave', () => {
        gsap.to(at, { x: 0, y: 0, duration: .8, ease: 'elastic.out(1, .45)', onUpdate: paint, overwrite: true });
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
  const heads = [...document.querySelectorAll('main > section:not(.hero) h2')];
  const io = new IntersectionObserver(es => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const words = e.target.querySelectorAll('.pd-w__i');
      gsap.to(words, { yPercent: 0, duration: 1, stagger: .06, ease: 'expo.out', onComplete: () => gsap.set(words, { clearProps: 'transform' }) });
    }
  }, { threshold: .6 });
  for (const h of heads) {
    const r = h.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) continue;          // already on screen: it stays as it is
    gsap.set(splitWords(h), { yPercent: 110 });
    io.observe(h);
  }
}

heroCycle();
reel();
polish();

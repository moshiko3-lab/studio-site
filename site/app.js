// The page's own motion (the kit's motion layer does hover, press and the hero's entrance).
//
// The hero's sample stands still (heroStage), the services play as a showreel (reel), and the small things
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

/* The hero's stage: one sample stands in the frame, still (the turning frames beside it are gone: the 360
   gallery further down shows the rest). A light follows the pointer over it, and when a visitor's own page
   is built there (live.js sends 'hero:hold') the frame grows so their page reads at full size (styles.css). */
function heroStage() {
  const stage = document.querySelector('[data-hero-stage]');
  if (!stage) return;
  document.addEventListener('hero:hold', () => {
    stage.classList.add('is-yours');
    stage.querySelector('.hero-ask')?.classList.remove('is-typing', 'is-thinking');
  }, { once: true });
  const gsap = window.gsap;
  if (gsap && !reduce.matches) pointerLight(gsap, stage.closest('.hero'));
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

/* The effects a visitor notices: the headline's gleam (once after the hero enters, and again on any
   'hero:turn'), and a champagne ring that follows the pointer a beat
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
heroStage();
live(site);
let ball = false;
try { ball = sphere(); } catch (e) { console.warn('app: sphere', e); }
if (!ball) try { gallery(); } catch (e) { console.warn('app: gallery', e); }
reel();
polish();
effects();

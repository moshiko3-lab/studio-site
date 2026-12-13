// The visitor's product as its screens (plan task #50): the page they asked for, then three more screens of
// the same product (preview.js SCREENS), each one built in the hero's frame in turn. A selection box moves from
// part to part as each comes in, the headline types itself and the photograph wipes in, the way a designer
// lays out a page; a light runs across the finished screen and the next one comes up. About eight seconds a
// screen. The row of segments under the frame fills as each builds, then becomes the screens' tabs: a click,
// the arrow keys or a swipe moves between them. "Show all" ends the build at once, and under reduced motion
// (or without GSAP) every screen is ready from the start.
//
// The labels say only what is on the screen (its name, its number): with no AI the screens come from the
// templates in the browser, and nothing here claims otherwise.
import { drawScreens } from './preview.js';

// the parts that come in one by one; of these, only the outermost (a card comes in whole, not its title)
const PARTS = ['.pd-bar', '.pd-sbar', '.pd-nav', '.pd-side', '.pd-tabs', '.pd-fab', '.pd-art', '.pd-chart', '.pd-search',
  '.pd-band', '.pd-field', '.pd-days', '.pd-tr', 'li', '.pd-cta', '.pd-h', '.pd-sub', '.pd-kicker', '.pd-badge', '.pd-logo',
  '.pd-homebar', '[data-slot]', '[data-t]'].join(', ');
const ENTER = .85;       // the screen coming up
const HOLD = 1.5;        // the finished screen on show before the next
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const fill = (s, vars) => String(s || '').replace(/\{(n|total|name)\}/g, (m, k) => (k in vars ? vars[k] : m));

/**
 * Builds the product's screens in `mount` and runs the tabs in `ui` (render.py, the hero's [data-hero-reel]).
 * Returns { done, stop }: `done` resolves when every screen is built (or "Show all" was pressed), `stop()`
 * ends it and clears the frame, for another wording.
 */
export function playScreens({ safe, opts, mount, ui, T = {}, names = [], gsap, reduce, rtl }) {
  const screens = drawScreens(safe, opts, names);
  const total = screens.length;
  const steps = ui?.querySelector('[data-reel-steps]');
  const label = ui?.querySelector('[data-reel-label]');
  const skip = ui?.querySelector('[data-reel-skip]');
  const prevBtn = ui?.querySelector('[data-reel-prev]');
  const nextBtn = ui?.querySelector('[data-reel-next]');
  const g = reduce ? null : gsap;
  const side = rtl ? -1 : 1;            // "next" comes in from the inline end
  const nameOf = i => names[i] || String(i + 1);
  let cur = -1, ready = false, stopped = false, tl = null, release = null;
  const cleanups = new Map();           // root -> what to undo when its build is cut short

  // the selection box and the light, above the screen in the frame
  const sel = Object.assign(document.createElement('i'), { className: 'reel-sel' });
  const sheen = Object.assign(document.createElement('i'), { className: 'reel-sheen' });
  sel.setAttribute('aria-hidden', 'true');
  sheen.setAttribute('aria-hidden', 'true');

  // the tabs: a segment that fills as its screen builds, and the screen's name
  const tabs = screens.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hero-reel__step';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', 'false');
    b.setAttribute('aria-controls', mount.id || '');
    b.tabIndex = -1;
    b.disabled = true;
    b.setAttribute('aria-label', fill(T.screen, { n: i + 1, name: nameOf(i) }));
    const seg = Object.assign(document.createElement('span'), { className: 'hero-reel__seg' });
    const bar = document.createElement('i');
    seg.append(bar);
    const nm = Object.assign(document.createElement('span'), { className: 'hero-reel__name', textContent: nameOf(i) });
    b.append(seg, nm);
    b.addEventListener('click', () => { if (ready) show(i); });
    return { b, bar };
  });
  steps?.replaceChildren(...tabs.map(t => t.b));
  mount.dataset.type = safe.type;
  mount.dataset.reel = '';
  mount.replaceChildren(sel, sheen);
  if (ui) ui.hidden = false;
  if (skip) skip.hidden = false;
  [prevBtn, nextBtn].forEach(b => { if (b) b.disabled = true; });

  const say = text => { if (label) label.textContent = text; };

  function select(i) {
    cur = i;
    mount.dataset.frame = screens[i].shape;
    tabs.forEach((t, k) => {
      t.b.setAttribute('aria-selected', String(k === i));
      t.b.tabIndex = ready && k === i ? 0 : -1;
      t.b.classList.toggle('is-current', k === i);
      t.b.classList.toggle('is-built', ready || k < i);
    });
  }

  // a screen's parts, outermost first, in the page's order; and those worth the selection box
  function partsOf(root) {
    const all = [...root.querySelectorAll(PARTS)].filter(el => el.getClientRects().length);
    const parts = all.filter(el => !all.some(o => o !== el && o.contains(el)));
    const area = root.offsetWidth * root.offsetHeight || 1;
    return parts.map(el => ({ el, big: el.offsetWidth * el.offsetHeight / area > .008 || el.matches('.pd-h, .pd-art') }));
  }

  // where an element sits in the frame, in the frame's own pixels
  function boxOf(el) {
    const m = mount.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - m.left, y: r.top - m.top, width: r.width, height: r.height };
  }

  // the headline types itself: the text that is still to come keeps its place, unseen, so nothing moves
  function typer(el) {
    const full = el.textContent;
    const shown = document.createElement('span');
    const caret = Object.assign(document.createElement('i'), { className: 'reel-caret' });
    const rest = Object.assign(document.createElement('span'), { className: 'reel-rest', textContent: full });
    el.replaceChildren(shown, caret, rest);
    const n = { v: 0 };
    const restore = () => { el.textContent = full; };
    return { full, n, restore, step: () => { const k = Math.round(n.v); shown.textContent = full.slice(0, k); rest.textContent = full.slice(k); } };
  }

  function finalize(root) {
    const undo = cleanups.get(root);
    if (undo) { undo(); cleanups.delete(root); }
  }

  // one screen: the last one steps aside, this one comes up, its parts come in under the selection box
  function build(i) {
    const { root } = screens[i];
    const prev = screens[cur]?.root;
    select(i);
    say(fill(T.building, { n: i + 1, total, name: nameOf(i) }));
    mount.insertBefore(root, sel);
    const parts = partsOf(root);
    const typed = [];
    const photos = [];
    g.set(parts.map(p => p.el), { autoAlpha: 0 });
    cleanups.set(root, () => {
      g.killTweensOf([root, ...parts.map(p => p.el), ...photos]);
      g.set(parts.map(p => p.el), { clearProps: 'opacity,visibility,transform' });
      g.set(photos, { clearProps: 'clipPath,transform' });
      typed.forEach(t => t.restore());
      g.set(root, { clearProps: 'opacity,visibility,transform' });
    });

    tl = g.timeline();
    if (prev) tl.to(prev, { autoAlpha: 0, x: -side * 48, scale: .96, duration: .5, ease: 'power2.in',
      onComplete: () => { prev.remove(); g.set(prev, { clearProps: 'opacity,visibility,transform' }); } }, 0);
    tl.fromTo(root, { autoAlpha: 0, y: prev ? 0 : 40, x: prev ? side * 60 : 0, scale: prev ? .97 : .9 },
      { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: ENTER, ease: 'back.out(1.25)', clearProps: 'transform' }, prev ? .3 : 0);
    const start = (prev ? .3 : 0) + ENTER * .8;
    const span = clamp(parts.length * .26, 3.2, 5.8);
    const step = span / Math.max(parts.length, 1);
    tl.set(sel, { autoAlpha: 0 }, 0);
    let first = true;
    parts.forEach(({ el, big }, k) => {
      const t = start + k * step;
      if (big) {
        const move = Math.min(.42, step * 2.2);
        tl.call(() => {
          const b = boxOf(el);
          g.to(sel, { ...b, autoAlpha: 1, duration: first ? 0 : move, ease: 'power3.inOut', overwrite: true });
          first = false;
        }, null, Math.max(0, t - move * .6));
      }
      tl.fromTo(el, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .55, ease: 'expo.out', clearProps: 'transform' }, t);
      if (el.matches('.pd-h') && !el.children.length && el.textContent.trim()) {
        const ty = typer(el);
        typed.push(ty);
        tl.to(ty.n, { v: ty.full.length, duration: clamp(ty.full.length * .035, .5, 1.4), ease: 'none', onUpdate: ty.step,
          onComplete: ty.restore }, t + .05);
      }
      for (const img of el.matches('img.pd-photo') ? [el] : el.querySelectorAll('img.pd-photo')) {
        photos.push(img);
        const own = getComputedStyle(img).transform !== 'none';
        tl.fromTo(img, { clipPath: 'inset(0 0 100% 0)', ...(own ? {} : { scale: 1.14 }) },
          { clipPath: 'inset(0 0 0% 0)', ...(own ? {} : { scale: 1 }), duration: 1.3, ease: 'expo.out', clearProps: 'clipPath,transform' }, t + .05);
      }
    });
    const end = Math.max(tl.duration(), start + span + .4);
    tl.to(sel, { autoAlpha: 0, duration: .3 }, end - .1);
    tl.call(() => { const b = boxOf(root); g.set(sheen, { ...b }); }, null, end);
    tl.fromTo(sheen, { autoAlpha: 1, '--sheen': '-60%' }, { '--sheen': '160%', duration: 1.1, ease: 'power2.inOut' }, end);
    tl.set(sheen, { autoAlpha: 0 }, end + 1.1);
    tl.to({}, { duration: HOLD }, end + 1.1);
    tl.fromTo(tabs[i].bar, { scaleX: 0 }, { scaleX: 1, duration: tl.duration(), ease: 'none' }, 0);
    return new Promise(res => { release = res; tl.eventCallback('onComplete', () => { finalize(root); res(); }); });
  }

  // after the build: one screen on show at a time, the others a tab away
  function show(i) {
    i = (i + total) % total;
    if (i === cur || !screens[i]) return;
    const prev = screens[cur]?.root;
    const next = screens[i].root;
    const dir = i > cur ? 1 : -1;
    select(i);
    say(fill(T.viewing, { n: i + 1, total, name: nameOf(i) }));
    for (const s of screens) if (s.root !== prev && s.root !== next) s.root.remove();
    if (!g) {
      if (prev) prev.remove();
      mount.insertBefore(next, sel);
      return;
    }
    g.killTweensOf(screens.map(s => s.root));
    mount.insertBefore(next, sel);
    if (prev) g.to(prev, { autoAlpha: 0, x: -side * dir * 36, duration: .3, ease: 'power2.in',
      onComplete: () => { prev.remove(); g.set(prev, { clearProps: 'opacity,visibility,transform' }); } });
    g.fromTo(next, { autoAlpha: 0, x: side * dir * 48 }, { autoAlpha: 1, x: 0, duration: .55, ease: 'power3.out', delay: prev ? .12 : 0,
      clearProps: 'opacity,visibility,transform' });
  }

  function finish() {
    if (ready || stopped) return;
    ready = true;
    tl?.kill();
    if (g) g.killTweensOf([sel, sheen]);
    screens.forEach(s => finalize(s.root));
    tabs.forEach(t => { t.b.disabled = false; if (g) g.set(t.bar, { scaleX: 1 }); else t.bar.style.transform = 'scaleX(1)'; });
    [prevBtn, nextBtn].forEach(b => { if (b) b.disabled = total < 2; });
    if (skip) skip.hidden = true;
    if (g) g.set([sel, sheen], { autoAlpha: 0 });
    const was = cur;
    cur = -1;
    // back to the first screen, the page they asked for, unless it is the one on show
    if (was <= 0) { for (const s of screens) if (s.root !== screens[0].root) s.root.remove(); if (!screens[0].root.isConnected) mount.insertBefore(screens[0].root, sel); select(0); }
    else { cur = was; show(0); }
    say(fill(T.ready, { total }));
    release?.();
  }

  // the arrow keys move along the tabs, the way the page reads (in Hebrew the left arrow is "next")
  steps?.addEventListener('keydown', e => {
    if (!ready) return;
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    let to = null;
    if (e.key === fwd) to = cur + 1;
    else if (e.key === back) to = cur - 1;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = total - 1;
    if (to === null) return;
    e.preventDefault();
    show(to);
    tabs[cur]?.b.focus();
  });
  prevBtn?.addEventListener('click', () => { if (ready) show(cur - 1); });
  nextBtn?.addEventListener('click', () => { if (ready) show(cur + 1); });
  skip?.addEventListener('click', () => { finish(); tabs[cur]?.b.focus(); });
  // a swipe across the frame on a touch screen
  let x0 = null;
  mount.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') x0 = e.clientX; });
  mount.addEventListener('pointerup', e => {
    if (x0 === null || !ready) { x0 = null; return; }
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? side : -side));
  });

  const done = (async () => {
    if (!g || !total) { finish(); return; }
    for (let i = 0; i < total && !ready && !stopped; i++) await build(i);
    finish();
  })();

  return {
    done,
    stop() {
      stopped = true;
      tl?.kill();
      if (g) g.killTweensOf([sel, sheen, ...screens.map(s => s.root)]);
      screens.forEach(s => finalize(s.root));
      release?.();
      mount.replaceChildren();
      delete mount.dataset.reel;
      if (ui) ui.hidden = true;
    },
  };
}

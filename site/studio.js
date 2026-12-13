// The studio's chrome, on every page: the sound switch (sound.js), and on the home page the entrance gate.
import { sound } from './sound.js';

// The entrance gate: shown once a session when the head's script set html.intro-on (it leaves it off for
// reduced motion, data saving and automated browsers). The page behind is inert until it ends. The logo fills
// with light as the page loads (the inline loader, render.py GATE_LOADER); when it is full the sea rises over the
// screen from the foot, a wavy waterline with foam on it, and the gate is cut away under it, so what the water
// uncovers is the hero's own sea. As the water climbs over the per cent and the logo it washes them away: under
// the waterline they waver, blur and fade, and bubbles leave them for the surface. A browser lets a page play sound only after a press: the sea and its music
// start from the sound chip, or from the first press anywhere on the gate. "Skip" and Esc end it at once.
const SVG = 'http://www.w3.org/2000/svg';
const mix = (a, b, k) => a + (b - a) * k;
function gate(snd) {
  const html = document.documentElement, root = document.querySelector('[data-intro]');
  if (!html.classList.contains('intro-on') || !root) { root?.remove(); return; }
  html.classList.add('gate-ready');
  const behind = [...document.querySelectorAll('body > :not([data-intro], script)')];
  behind.forEach(el => { el.inert = true; });
  const buttons = [...root.querySelectorAll('[data-gate]')];
  const loud = root.querySelector('[data-gate="sound"]');
  let closed = false, rising = false, foam = null, sunk = null;

  const done = () => {
    if (closed) return; closed = true;
    try { sessionStorage.setItem('mo-intro', '1'); } catch (e) { /* not kept */ }
    behind.forEach(el => { el.inert = false; });
    html.classList.remove('intro-on', 'gate-ready');
    root.remove(); foam?.remove(); sunk?.wrap.remove();
  };
  const fade = () => {
    if (root.classList.contains('is-fading')) return;
    root.classList.add('is-fading'); foam?.remove(); sunk?.wrap.remove(); setTimeout(done, 600);
  };

  // what the water covers: a copy of the logo and the per cent below the gate, cut to the water under the
  // waterline, so as the line climbs past them they go under: wavering (an SVG displacement), blurring and fading
  // with depth, a few bubbles leaving them for the surface
  const drown = r => {
    const load = root.querySelector('[data-intro-load]');
    if (!load) return null;
    const lr = load.getBoundingClientRect();
    const wrap = document.createElement('div');
    wrap.className = 'intro__sunk'; wrap.setAttribute('aria-hidden', 'true');
    Object.assign(wrap.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    const copy = load.cloneNode(true);
    ['role', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-label', 'data-intro-load'].forEach(a => copy.removeAttribute(a));
    copy.classList.add('intro__load--sunk');
    // the copy's clips and wave under names of its own
    copy.querySelectorAll('[id]').forEach(el => { el.id += '-sunk'; });
    copy.querySelectorAll('[mask]').forEach(el => el.setAttribute('mask', el.getAttribute('mask').replace(')', '-sunk)')));
    copy.querySelectorAll('use').forEach(el => el.setAttribute('href', el.getAttribute('href') + '-sunk'));
    Object.assign(copy.style, { left: lr.left - r.left + 'px', top: lr.top - r.top + 'px', width: lr.width + 'px', filter: 'url(#intro-wash)' });
    const fx = document.createElementNS(SVG, 'svg');
    fx.innerHTML = '<filter id="intro-wash" x="-15%" y="-40%" width="130%" height="180%" color-interpolation-filters="sRGB">'
      + '<feTurbulence type="fractalNoise" baseFrequency="0.005 0.06" numOctaves="2" seed="4" result="n"/>'
      + '<feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/>'
      + '<feGaussianBlur in="d" stdDeviation="0"/></filter>';
    wrap.append(fx, copy);
    const bubbles = [];
    for (let i = 0; i < 22; i++) {
      const b = document.createElement('i'), s = 3 + Math.random() * 7;
      b.className = 'intro__bubble';
      const x = lr.left - r.left + lr.width * (0.05 + Math.random() * 0.9), y = lr.top - r.top + lr.height * (0.15 + Math.random() * 0.75);
      Object.assign(b.style, { left: x + 'px', top: y + 'px', width: s + 'px', height: s + 'px' });
      b.style.setProperty('--d', (1.2 + Math.random() * 1.1).toFixed(2) + 's');
      b.style.setProperty('--rise', -(120 + Math.random() * 220).toFixed(0) + 'px');
      b.style.setProperty('--sx', ((Math.random() - 0.5) * 18).toFixed(1) + 'px');
      wrap.append(b); bubbles.push({ b, y });
    }
    document.body.append(wrap);
    return { wrap, copy, bubbles, turb: fx.querySelector('feTurbulence'), disp: fx.querySelector('feDisplacementMap'),
      blur: fx.querySelector('feGaussianBlur'), mid: lr.top - r.top + lr.height / 2 };
  };

  // the sea rises: the gate's lower edge is a waterline that climbs from under the foot to over the top
  const rise = () => {
    if (rising || closed) return; rising = true;
    snd?.beat('fill');
    root.classList.add('is-rising');
    const r = root.getBoundingClientRect(), W = r.width, H = r.height, N = 48;
    foam = document.createElementNS(SVG, 'svg');
    foam.setAttribute('class', 'intro__foam'); foam.setAttribute('aria-hidden', 'true');
    foam.setAttribute('viewBox', `0 0 ${W} ${H}`);
    Object.assign(foam.style, { left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
    const line = document.createElementNS(SVG, 'path'), glow = document.createElementNS(SVG, 'path');
    glow.setAttribute('class', 'intro__foam-glow'); line.setAttribute('class', 'intro__foam-line');
    foam.append(glow, line); document.body.append(foam);
    try { sunk = drown(r); } catch (e) { sunk = null; }
    // the water comes up fast to just under the per cent, slows as it washes over it and the logo, then
    // swells away over the top
    const T = 3300, t0 = performance.now();
    const lr = root.querySelector('[data-intro-load]')?.getBoundingClientRect();
    const below = lr ? Math.min(H - 60, lr.bottom - r.top + 50) : H * 0.62, above = lr ? Math.max(60, lr.top - r.top - 70) : H * 0.32;
    const out = x => 1 - Math.pow(1 - x, 3), inn = x => x * x * x, mid = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const at = k => k < 0.3 ? mix(H + 40, below, out(k / 0.3))
      : k < 0.74 ? mix(below, above, mid((k - 0.3) / 0.44))
      : mix(above, -80, inn((k - 0.74) / 0.26));
    const step = now => {
      if (closed) return;
      const k = Math.min(1, (now - t0) / T), t = (now - t0) / 1000;
      const A = 16 + 10 * Math.sin(Math.PI * k), level = at(k);
      let edge = '', clip = '';
      for (let i = N; i >= 0; i--) {
        const x = (i / N) * W;
        const y = level + Math.sin(x * 0.011 + t * 2.1) * A * 0.62 + Math.sin(x * 0.027 - t * 2.9) * A * 0.28 + Math.sin(x * 0.051 + t * 4.3) * A * 0.1;
        clip += `, ${x.toFixed(1)}px ${y.toFixed(1)}px`;
        edge += (edge ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      root.style.clipPath = `polygon(0px -200px, ${W}px -200px${clip}, 0px -200px)`;
      line.setAttribute('d', edge); glow.setAttribute('d', edge);
      if (sunk) {
        // the water under the line: the copy shows there, and fades with its depth below the surface
        sunk.wrap.style.clipPath = `polygon(0px ${H + 200}px, ${W}px ${H + 200}px${clip})`;
        const mask = `linear-gradient(to bottom, #000 ${(level + 30).toFixed(0)}px, transparent ${(level + 260).toFixed(0)}px)`;
        sunk.wrap.style.webkitMaskImage = sunk.wrap.style.maskImage = mask;
        const d = Math.max(0, sunk.mid - level);
        sunk.disp.setAttribute('scale', Math.min(42, 5 + d * 0.16).toFixed(1));
        sunk.blur.setAttribute('stdDeviation', Math.min(3.2, d * 0.014).toFixed(2));
        sunk.turb.setAttribute('baseFrequency', `${(0.005 + 0.0016 * Math.sin(t * 1.7)).toFixed(4)} ${(0.055 + 0.014 * Math.sin(t * 2.3)).toFixed(4)}`);
        sunk.copy.style.transform = `translateY(${(-d * 0.16).toFixed(1)}px)`;
        for (const o of sunk.bubbles) if (!o.on && level < o.y - 4) { o.on = true; o.b.classList.add('is-on'); }
      }
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  };

  const skip = () => { root.classList.add('is-going'); fade(); };
  const toggleSound = async () => {
    if (!snd) return;
    const next = loud.getAttribute('aria-pressed') !== 'true';
    loud.setAttribute('aria-pressed', String(next));
    root.classList.toggle('is-loud', next);
    await snd.set(next);
  };
  loud?.addEventListener('click', toggleSound);
  if (!snd) loud?.remove();
  // the first press anywhere on the gate (not on its chips) starts the sea too
  root.addEventListener('pointerdown', e => {
    if (!snd || snd.on || e.target.closest('[data-gate]') || loud?.getAttribute('aria-pressed') === 'true') return;
    toggleSound();
  });
  root.querySelector('[data-gate="skip"]')?.addEventListener('click', skip);
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); skip(); }
    if (e.key === 'Tab') {                  // keep the keyboard inside the gate
      const live = buttons.filter(b => b.isConnected), i = live.indexOf(document.activeElement), n = live.length;
      e.preventDefault(); live[(i + (e.shiftKey ? n - 1 : 1)) % n]?.focus();
    }
  });
  buttons.find(b => b.isConnected)?.focus({ preventScroll: true, focusVisible: false });

  // the loader is inline (render.py GATE_LOADER): claim it, and let the sea rise a moment after the logo is full
  const L = window.__moGate;
  L?.claim();
  const full = cb => (L ? L.whenFull(cb) : cb());
  full(() => setTimeout(rise, 650));
}



let snd = null;
try { snd = sound(); } catch (e) { console.warn('studio: sound', e); }
try { gate(snd); } catch (e) { console.warn('studio: gate', e); document.documentElement.classList.remove('intro-on'); }

// The studio's desk (#wall): an endless plane of samples. The cards sit on a brick grid that wraps on
// both axes, so dragging never reaches an edge; the plane curves away at the edges like the surface of a
// ball (cards turn and shrink a little with their distance from the middle) and glides on after a throw.
//   mouse: drag in any direction; touch: drag sideways (the page still scrolls up and down);
//   keyboard (the plane is one Tab stop): the arrows move it, Home brings it back to where it started;
//   a trackpad's sideways swipe moves it too (an up-and-down wheel always scrolls the page).
// It drifts slowly while nobody touches it; under reduced motion it neither drifts nor glides, and with
// no script the cards stand in a row that scrolls sideways (fx.css). A click on a card opens its own page
// (dossier.js).
import { dossier } from './dossier.js';

export function gallery() {
  const root = document.querySelector('[data-gallery]');
  if (!root) return;
  const plane = root.querySelector('.gal__plane');
  const cards = [...plane.children];
  const C = +root.dataset.cols || 5, R = Math.ceil(cards.length / C);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rtl = document.documentElement.dir === 'rtl';
  let vw = 0, vh = 0, cw = 0, ch = 0, cellW = 0, cellH = 0, W = 0, H = 0;
  let ox = 0, oy = 0, vx = 0, vy = 0, home = null, hover = false, drag = null, visible = false, raf = 0, last = 0;
  const DRIFT = reduce ? 0 : (rtl ? 0.32 : -0.32);
  const wrap = (v, m) => ((v % m) + m) % m;

  function measure() {
    const r = root.getBoundingClientRect();
    const ratio = W ? { x: ox / W, y: oy / H } : null;
    vw = r.width; vh = r.height;
    cw = Math.round(Math.min(420, Math.max(220, vw * (vw < 640 ? 0.66 : 0.25))));
    ch = Math.round(cw * 0.74);
    const gap = vw < 640 ? 18 : 30;
    cellW = cw + gap; cellH = ch + gap + 40;           // 40: the name and the tag under the sample
    W = C * cellW; H = R * cellH;
    root.style.setProperty('--cw', cw + 'px'); root.style.setProperty('--ch', ch + 'px');
    if (ratio) { ox = ratio.x * W; oy = ratio.y * H; }
    else { ox = -(W - vw) / 2 - cellW / 4; oy = -(H - vh) / 2 + cellH / 3; }
    home = { x: -(W - vw) / 2 - cellW / 4, y: -(H - vh) / 2 + cellH / 3 };
  }

  function draw() {
    const hx = vw / 2, hy = vh / 2;
    for (let i = 0; i < cards.length; i++) {
      const c = i % C, r = (i / C) | 0;
      const x = wrap(c * cellW + (r % 2 ? cellW / 2 : 0) + ox + cellW, W) - cellW;
      const y = wrap(r * cellH + oy + cellH, H) - cellH;
      const nx = (x + cw / 2 - hx) / hx, ny = (y + ch / 2 - hy) / hy;
      const s = 1 - 0.09 * Math.min(2.2, nx * nx + ny * ny);
      cards[i].style.transform =
        `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotateY(${(nx * 14).toFixed(2)}deg) rotateX(${(-ny * 10).toFixed(2)}deg) scale(${s.toFixed(3)})`;
    }
  }

  function frame(t) {
    raf = 0;
    const dt = last ? Math.min(3, (t - last) / 16.67) : 1; last = t;
    if (!drag) {
      if (home) {
        // Home: ease back to the start
        const tx = home.target ? home.x : null;
        if (tx !== null) {
          ox += (home.x - ox) * 0.12 * dt; oy += (home.y - oy) * 0.12 * dt;
          if (Math.abs(home.x - ox) < 0.5 && Math.abs(home.y - oy) < 0.5) { ox = home.x; oy = home.y; home.target = false; }
        }
      }
      if (!home?.target) {
        ox += (vx + (hover || reduce ? 0 : DRIFT)) * dt; oy += vy * dt;
        const k = Math.pow(0.935, dt); vx *= k; vy *= k;
        if (Math.abs(vx) < 0.02) vx = 0; if (Math.abs(vy) < 0.02) vy = 0;
      }
    }
    draw();
    if (visible && !document.hidden && (!reduce || vx || vy || home?.target)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };

  // drag
  root.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), touch: e.pointerType !== 'mouse', moved: 0 };
    vx = vy = 0; if (home) home.target = false;
    root.setPointerCapture(e.pointerId); root.classList.add('is-dragging');
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), dx = e.clientX - drag.x, dy = drag.touch ? 0 : e.clientY - drag.y, dt = Math.max(1, now - drag.t) / 16.67;
    ox += dx; oy += dy; drag.moved += Math.abs(dx) + Math.abs(dy);
    vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    if (drag.moved > 6) root.classList.add('was-dragged');
    draw();
  });
  const page = dossier(root.closest('section'));
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.type === 'pointerup' && drag.moved < 6 && page) {
      const card = document.elementFromPoint(e.clientX, e.clientY)?.closest('.gal__card[data-demo]');
      if (card) page.open(card.dataset.demo, root);
    }
    if (performance.now() - drag.t > 90) vx = vy = 0;   // held still before letting go: no throw
    if (reduce) vx = vy = 0;
    vx = Math.max(-60, Math.min(60, vx)); vy = Math.max(-60, Math.min(60, vy));
    drag = null; root.classList.remove('is-dragging'); kick();
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('lostpointercapture', end);
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
  root.addEventListener('pointerleave', () => { hover = false; kick(); });
  // a sideways trackpad swipe; an up-and-down wheel is left to the page
  root.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); ox -= e.deltaX; vx = 0; draw(); root.classList.add('was-dragged');
  }, { passive: false });

  // the keyboard: arrows push, Home returns
  root.addEventListener('keydown', e => {
    const step = reduce ? cellW / 2 : 16;
    const push = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (push) {
      e.preventDefault();
      if (reduce) { ox += push[0]; oy += push[1]; draw(); }
      else { vx += push[0]; vy += push[1]; if (home) home.target = false; kick(); }
      root.classList.add('was-dragged');
    } else if (e.key === 'Home') {
      e.preventDefault(); vx = vy = 0;
      if (reduce) { ox = home.x; oy = home.y; draw(); } else { home.target = true; kick(); }
    }
  });

  // run only while the plane is on screen and the tab is shown
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { draw(); kick(); } }, { rootMargin: '100px' }).observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { measure(); draw(); }, 120); });

  measure();
  root.classList.add('is-live');
  draw();
}

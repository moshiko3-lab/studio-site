// The wave that ends the entrance (studio.js calls it when the logo is full): one canvas over the whole screen.
// The wave rises from the foot, its top edge peeling across the screen at a slant, a band of light under its lip,
// foam along it and spray thrown off it, faster and faster, until it slams over the whole screen in a burst of
// foam: onCover() runs there (the gate is taken away under the water). Then the water drains down the glass,
// thinning as it goes, foam lace and runs left behind and fading, and the page is there. About two seconds.
// Nothing is drawn but on the canvas, and the canvas takes no presses.
const SURGE = .82, HOLD = .1, WASH = 1.15;
const inOut = p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const rand = (a, b) => a + Math.random() * (b - a);

export function crash({ onCover, onEnd } = {}) {
  const cv = document.createElement('canvas');
  cv.className = 'crash';
  cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const ctx = cv.getContext('2d');
  if (!ctx) { cv.remove(); onCover?.(); onEnd?.(); return; }
  let W = 0, H = 0, S = 1;
  const size = () => {
    S = Math.min(devicePixelRatio || 1, 1.25);   // soft water needs no more, and a phone draws it every frame
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * S); cv.height = Math.round(H * S);
    ctx.setTransform(S, 0, 0, S, 0, 0);
  };
  size();
  addEventListener('resize', size);

  // a soft white dot, drawn once: the foam and the spray are made of it
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const d = dot.getContext('2d'), g = d.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(240,250,253,.75)'); g.addColorStop(1, 'rgba(230,246,251,0)');
  d.fillStyle = g; d.fillRect(0, 0, 64, 64);
  const blob = (x, y, r, a) => { if (a <= 0 || r <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(dot, x - r, y - r, r * 2, r * 2); };

  // the edge's shape: a few slow waves on it, drifting sideways
  const k = [rand(0, 9), rand(0, 9), rand(0, 9)];
  const wav = (x, t) => Math.sin(x * .0065 + t * 2.1 + k[0]) * .55 + Math.sin(x * .017 - t * 3.3 + k[1]) * .3 + Math.sin(x * .041 + t * 5.4 + k[2]) * .15;

  // the burst of foam where it slams, and the lace and runs it leaves on the glass
  const burst = Array.from({ length: 44 }, () => ({ x: Math.random(), y: Math.random(), r: rand(.07, .17), a: rand(.5, .9), v: rand(.2, .5) }));
  const lace = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: rand(.006, .022), a: rand(.25, .6), v: rand(.04, .14) }));
  const runs = Array.from({ length: 26 }, () => ({ x: Math.random(), y: rand(-.2, .6), l: rand(.06, .22), w: rand(1, 2.4), v: rand(.25, .7), a: rand(.12, .3) }));
  const spray = [];
  let covered = false, t0 = 0, last = 0, raf = 0;

  function body(edge, alpha) {
    // the water under an edge: light under the lip, deepening downwards
    let top = Infinity;
    ctx.beginPath();
    ctx.moveTo(0, H + 10);
    for (let x = 0; x <= W + 8; x += 8) { const y = edge(x); top = Math.min(top, y); ctx.lineTo(x, y); }
    ctx.lineTo(W, H + 10); ctx.closePath();
    const gr = ctx.createLinearGradient(0, top, 0, Math.max(top + 1, H));
    gr.addColorStop(0, 'rgba(168,228,243,.96)'); gr.addColorStop(.05, 'rgba(56,170,208,.97)');
    gr.addColorStop(.22, 'rgba(14,98,131,.98)'); gr.addColorStop(1, 'rgba(4,34,49,1)');
    ctx.globalAlpha = alpha; ctx.fillStyle = gr; ctx.fill();
    return top;
  }
  function streaks(edge, t, alpha) {
    // light moving inside the water, following the edge's shape
    ctx.lineWidth = 2;
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      for (let x = 0; x <= W + 12; x += 12) {
        const y = edge(x) + i * (26 + i * 9) + Math.sin(x * .01 + t * (2 + i * .4) + i) * (6 + i * 2);
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.globalAlpha = alpha * (.16 - i * .022);
      ctx.strokeStyle = '#c6eef9'; ctx.stroke();
    }
  }
  function foam(edge, t, alpha, big) {
    for (let x = -10; x <= W + 10; x += 6) {
      const y = edge(x), n = .5 + .5 * Math.sin(x * .05 + t * 7 + Math.sin(x * .013) * 3);
      blob(x, y + 2 + n * 6, (6 + n * 16) * big, alpha * (.55 + n * .4));
      if (n > .62) blob(x + 3, y - 5 - n * 8, (3 + n * 7) * big, alpha * .7);
    }
    ctx.beginPath();
    for (let x = 0; x <= W + 6; x += 6) { const y = edge(x); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.globalAlpha = alpha * .9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
  }
  function throwSpray(edge, n, power) {
    for (let i = 0; i < n; i++) {
      const x = Math.random() * W;
      spray.push({ x, y: edge(x) - 4, vx: rand(-160, 160), vy: -rand(380, 1250) * power, r: rand(1.4, 5.5), life: rand(.45, 1.05), age: 0 });
    }
  }

  function frame(ms) {
    if (!t0) t0 = ms;
    const t = (ms - t0) / 1000, dt = Math.min(.05, last ? (ms - last) / 1000 : .016);
    last = ms;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    if (t < SURGE) {
      // rising: the front climbs faster and faster, slanted at first and level by the time it arrives
      const p = t / SURGE, e = Math.pow(p, 1.75);
      const lift = (H + 140) * e, slant = (1 - e) * H * .32, amp = 14 + 34 * (1 - p);
      const edge = x => H + 30 - lift + slant * (x / W - .5) + wav(x, t) * amp;
      body(edge, 1);
      streaks(edge, t, 1);
      foam(edge, t, 1, 1 + p * .6);
      throwSpray(edge, Math.round((10 + 50 * p) * dt * 60 / 6), .5 + p);
      // the slam: a burst of foam over everything in the last instant
      if (p > .8) { const a = (p - .8) / .2; for (const b of burst) blob(b.x * W, b.y * H, b.r * Math.max(W, H) * (.6 + a * .5), b.a * a * .9); }
    } else {
      if (!covered) { covered = true; try { onCover?.(); } catch (e) { /* the gate's own */ } }
      const w = Math.max(0, t - SURGE - HOLD), q = Math.min(1, w / WASH), e = inOut(q);
      // the water draining down the glass, thinning as it goes
      const top = -60 + (H + 160) * e;
      const edge = x => top + wav(x, t) * 22 + Math.sin(x * .004 + t) * 18;
      // the film left above the edge, and the lace and runs in it
      ctx.globalAlpha = .5 * Math.pow(1 - q, 1.6);
      ctx.fillStyle = '#0b4a64'; ctx.fillRect(0, 0, W, Math.max(0, top + 40));
      for (const l of lace) blob(l.x * W, (l.y + l.v * w) * H, l.r * Math.max(W, H), l.a * Math.pow(1 - q, 1.4));
      ctx.lineCap = 'round'; ctx.strokeStyle = '#d4f1fa';
      for (const r of runs) {
        const y = (r.y + r.v * w) * H;
        ctx.globalAlpha = r.a * Math.pow(1 - q, 1.2);
        ctx.lineWidth = r.w; ctx.beginPath(); ctx.moveTo(r.x * W, y - r.l * H); ctx.lineTo(r.x * W, y); ctx.stroke();
      }
      body(edge, 1 - q * .35);
      streaks(edge, t, 1 - q);
      foam(edge, t, 1 - q * .5, 1.2);
      // the slam's foam, sliding down and breaking up
      const fa = Math.max(0, 1 - w / .38);
      if (fa > 0) for (const b of burst) blob(b.x * W, (b.y + b.v * w) * H, b.r * Math.max(W, H) * (1.1 - w * .5), b.a * fa * .9);
      if (q < .5) throwSpray(edge, Math.round(6 * dt * 60 / 6), .35);
      if (q >= 1 && !spray.length) { finish(); return; }
    }
    // the spray: flung up, falling back, fading
    for (let i = spray.length - 1; i >= 0; i--) {
      const s = spray[i];
      s.age += dt; s.vy += 2400 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.age > s.life) { spray.splice(i, 1); continue; }
      blob(s.x, s.y, s.r * 1.6, (1 - s.age / s.life) * .9);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  function finish() {
    cancelAnimationFrame(raf);
    removeEventListener('resize', size);
    cv.remove();
    try { onEnd?.(); } catch (e) { /* the caller's own */ }
  }
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!covered) { covered = true; onCover?.(); } finish(); } };
}

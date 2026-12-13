// The hero's sea, on one 2D canvas behind it, seen from just above the water: rows of ocean blue dots in
// perspective run back to a horizon behind the gallery, and the waterline crosses the screen at the gallery's
// foot. Under it the view goes below the surface: deep blue water, shafts of light swaying down from the
// surface, a shimmer of caustics just under it, motes drifting and bubbles rising. The work in the gallery
// stands on the water; what lies under the waterline (its reflection) is seen through the water, tinted and
// softened by a layer over it (.hero-under) cut to the same wavy line.
//
// It answers the visitor: the pointer lifts the waves near it, and under the water it lets out bubbles.
// Scrolling the hero away sinks the view: the waterline rises and the gallery goes under. Once the
// visitor has built a page of their own (hero:hold), the water lies low and still under it, so their page
// stays clear.
//
// It draws only while the hero is on screen and the tab is shown; under reduced motion it draws one
// still frame and does not sink; with no 2D canvas it does nothing and the hero keeps its dark ground.

const TAU = Math.PI * 2;

export function heroSea(hero) {
  if (!hero) return;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext?.('2d');
  if (!g) return;
  canvas.className = 'hero-sea';
  canvas.setAttribute('aria-hidden', 'true');
  const under = document.createElement('div');
  under.className = 'hero-under';
  under.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);
  hero.append(under);
  hero.classList.add('has-sea');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 1023px)');
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  let W = 0, H = 0, floor = 0, horizon = 0, yours = false, running = false, raf = 0, last = 0, onScreen = true;
  let px = -1e4, py = -1e4, lastPuff = 0, frame = 0;
  const bubbles = [], motes = [];

  // where the water stands: its line at the foot of the piece on show, its horizon a third of the way down it
  function measure() {
    const r = hero.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    }
    const piece = hero.querySelector('[data-hero-product]');
    const p = piece?.getBoundingClientRect();
    // on the first screen the water must show: its line no lower than a little above the fold, so the
    // gallery stands in it; the horizon a band above that, behind the pieces
    const fold = Math.min(H, window.innerHeight) - (small.matches ? 48 : 70) - (r.top + window.scrollY);
    if (p && p.height > 40) {
      const pd = piece.firstElementChild?.getBoundingClientRect() || p;
      floor = Math.min(H - 24, (Math.max(pd.bottom, p.top + 40) - r.top) + 2, fold);
      horizon = Math.max(40, Math.min((pd.top - r.top) + pd.height * 0.32, floor - Math.min(window.innerHeight, H) * 0.3));
    } else { floor = Math.min(H * 0.84, fold); horizon = floor - H * 0.25; }
    if (yours) { floor = H - 18; horizon = Math.max(40, floor - H * 0.35); }
    seed();
  }

  // the bubbles and motes, made once for the width class (a phone gets fewer)
  function seed() {
    const n = small.matches ? 16 : 30, m = small.matches ? 36 : 70;
    while (bubbles.length < n) bubbles.push(bubble(true));
    bubbles.length = n;
    while (motes.length < m) motes.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.1, s: 0.2 + Math.random() * 0.8, ph: Math.random() * TAU });
    motes.length = m;
  }
  function bubble(anywhere, x, y) {
    return { x: x ?? Math.random() * W, y: y ?? (anywhere ? floor + Math.random() * Math.max(40, H - floor) : H + 10),
      r: 0.8 + Math.random() * 2.6, v: 16 + Math.random() * 34, ph: Math.random() * TAU, w: 6 + Math.random() * 12 };
  }

  // the sea's height at x (a sum of slow waves), and how far the view has sunk
  const wave = (x, t, amp) => amp * (Math.sin(x * 0.011 + t * 0.9) * 0.55 + Math.sin(x * 0.023 - t * 1.3) * 0.3 + Math.sin(x * 0.041 + t * 2.1) * 0.15);
  function sink() {
    if (reduce || yours) return 0;
    const r = hero.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
  }

  function draw(now) {
    const t = now / 1000, dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; frame++;
    const s = sink(), lift = s * H * 0.55;
    const line = floor - lift, sky = horizon - lift;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    // the surface: rows of dots from the horizon to the waterline, the far ones small and faint
    if (line > sky + 20) {
      const R = small.matches ? 12 : 18, C = Math.max(26, Math.ceil(W / (small.matches ? 16 : 13)));
      for (let i = 0; i < R; i++) {
        const z = i / (R - 1), y0 = sky + Math.pow(z, 2.1) * (line - sky), sc = 0.7 + z * 1.4;
        const amp = 2.5 + z * 15, rad = 0.45 + z * 1.4, al = 0.08 + z * 0.52;
        const low = new Path2D(), top = new Path2D();
        for (let j = 0; j < C; j++) {
          const u = j / (C - 1), x = W / 2 + (u - 0.5) * W * sc;
          if (x < -10 || x > W + 10) continue;
          const dx = x - px, dy = y0 - py;
          const bump = Math.exp(-(dx * dx) / 16000 - (dy * dy) / 9000) * 16;
          const w = Math.sin(u * 7 + t * 0.7 + i * 0.55) * 0.55 + Math.sin(u * 15 - t * 1.05 + i * 1.3) * 0.3
            + Math.sin(u * 29 + t * 1.8 + i * 2.1) * 0.15;
          const y = y0 - w * amp - bump;
          const path = w > 0.72 || bump > 6 ? top : low;
          path.moveTo(x + rad, y); path.arc(x, y, rad, 0, TAU);
        }
        g.fillStyle = `rgba(95,179,211,${al})`; g.fill(low);
        g.fillStyle = `rgba(226,242,247,${Math.min(1, al * 1.3)})`; g.fill(top);
      }
    }

    // the water under the line, its edge following the waves
    const step = small.matches ? 24 : 18, amp = 5, edge = [];
    for (let x = -step; x <= W + step; x += step) {
      const dx = x - px, near = Math.exp(-(dx * dx) / 9000) * (Math.abs(py - line) < 140 ? 7 : 0);
      edge.push([x, line + wave(x, t, amp) - near]);
    }
    const body = new Path2D();
    body.moveTo(edge[0][0], edge[0][1]);
    for (const [x, y] of edge) body.lineTo(x, y);
    body.lineTo(W + step, H); body.lineTo(-step, H); body.closePath();
    const deep = g.createLinearGradient(0, line, 0, Math.max(line + 1, H));
    deep.addColorStop(0, 'rgba(26,128,166,0.62)');
    deep.addColorStop(0.18, 'rgba(12,78,104,0.72)');
    deep.addColorStop(0.62, 'rgba(7,40,54,0.86)');
    deep.addColorStop(1, 'rgba(18,18,17,1)');
    g.fillStyle = deep; g.fill(body);

    g.save(); g.clip(body);
    g.globalCompositeOperation = 'lighter';
    // shafts of light, swaying from the surface down into the dark
    const depth = Math.max(80, H - line);
    for (let k = 0; k < 7; k++) {
      const x0 = W * (0.08 + k * 0.14) + Math.sin(t * 0.21 + k * 1.9) * 40, w0 = 26 + (k % 3) * 18;
      const slant = 0.35 + Math.sin(t * 0.13 + k) * 0.08, len = depth * (0.7 + (k % 2) * 0.25);
      const a = 0.05 + 0.035 * (Math.sin(t * 0.7 + k * 2.3) + 1);
      const shaft = g.createLinearGradient(0, line, 0, line + len);
      shaft.addColorStop(0, `rgba(190,232,245,${a})`); shaft.addColorStop(1, 'rgba(190,232,245,0)');
      g.fillStyle = shaft;
      g.beginPath();
      g.moveTo(x0 - w0 / 2, line - 10); g.lineTo(x0 + w0 / 2, line - 10);
      g.lineTo(x0 + slant * len + w0 * 1.6, line + len); g.lineTo(x0 + slant * len - w0 * 0.8, line + len);
      g.closePath(); g.fill();
    }
    // caustics: a few bright threads shimmering just under the surface
    for (let c = 0; c < 3; c++) {
      g.beginPath();
      const off = 7 + c * 9;
      for (let x = 0; x <= W; x += 10) {
        const y = line + off + wave(x * 1.7 + c * 90, t * 1.6 + c, 3.2) + Math.sin(x * 0.07 + t * 3 + c) * 1.4;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = `rgba(200,238,248,${0.16 - c * 0.045})`; g.lineWidth = 1.3; g.stroke();
    }
    // motes drifting in the water
    g.fillStyle = 'rgba(200,232,242,0.22)';
    for (const m of motes) {
      const x = ((m.x * W + Math.sin(t * 0.3 * m.s + m.ph) * 18 + t * 4 * m.s) % W + W) % W;
      const y = line + 8 + ((m.y * depth + Math.cos(t * 0.25 * m.s + m.ph) * 10) % depth);
      g.beginPath(); g.arc(x, y, m.r, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // bubbles, rising and wobbling, gone at the surface
    for (const b of bubbles) {
      b.y -= b.v * dt; b.ph += dt * 3;
      const x = b.x + Math.sin(b.ph) * b.w * 0.3;
      if (b.y < line + 2) { Object.assign(b, bubble(false)); continue; }
      g.beginPath(); g.arc(x, b.y, b.r, 0, TAU);
      g.strokeStyle = 'rgba(214,240,248,0.5)'; g.lineWidth = 0.9; g.stroke();
      g.beginPath(); g.arc(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.32, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill();
    }
    g.restore();

    // the line itself: a bright meniscus with a soft glow
    g.beginPath(); edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = 'rgba(200,236,246,0.08)'; g.lineWidth = 7; g.stroke();
    g.strokeStyle = 'rgba(232,246,250,0.78)'; g.lineWidth = 1.4; g.stroke();

    // the layer that shows what is under the line through the water, cut to the same edge
    if (frame % 2 === 0 || reduce) {
      const pts = edge.map(([x, y]) => `${(x / W * 100).toFixed(2)}% ${y.toFixed(1)}px`).join(',');
      under.style.clipPath = `polygon(${pts}, 100% 100%, 0% 100%)`;
    }
  }

  function loop(now) {
    raf = 0;
    if (!running) return;
    draw(now);
    raf = requestAnimationFrame(loop);
  }
  function play() {
    const want = !reduce && onScreen && !document.hidden;
    if (want && !running) { running = true; last = 0; raf = requestAnimationFrame(loop); }
    if (!want) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  }

  measure();
  draw(performance.now());
  new ResizeObserver(() => { measure(); if (!running) draw(performance.now()); }).observe(hero);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; play(); }).observe(hero);
  document.addEventListener('visibilitychange', play);
  // the gallery moves its pieces: measure again after a turn settles
  setInterval(() => { if (running) measure(); }, 2500);

  hero.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
    const now = performance.now(), line = floor - sink() * H * 0.55;
    if (py > line + 12 && now - lastPuff > 70 && !reduce) {
      lastPuff = now;
      const b = bubbles[Math.floor(Math.random() * bubbles.length)];
      if (b) Object.assign(b, bubble(false, px + (Math.random() - 0.5) * 16, py), { v: 40 + Math.random() * 40 });
    }
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { px = py = -1e4; });

  // the visitor's own page: the water goes down under it and stays still
  document.addEventListener('hero:hold', () => { yours = true; hero.classList.add('is-calm'); setTimeout(measure, 1200); });
  play();
}

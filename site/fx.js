// The loud layer (fx.css holds its looks): the band of service names
// that runs with the scroll, the night road the three steps are driven along, the scroll line at the
// top, and cards that lean with the speed of the scroll. Two scroll scenes come from 21st.dev library
// components, rebuilt here without React: the wall (Hero Parallax) and the zoom (Zoom Parallax).
//
// It needs GSAP and its ScrollTrigger plugin (vendor/). Under reduced motion, or
// without them, nothing here runs: the band stands still and the road lies drawn beside its plain list.

const gsap = window.gsap;
const ST = window.ScrollTrigger;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const html = document.documentElement;
const rtl = html.dir === 'rtl';

/** The scroll's speed in px/s, shared by the band and the lean; eased back to zero between scrolls. */
const speed = { v: 0 };

function scrollSpeed() {
  ST.create({
    onUpdate(self) {
      const v = self.getVelocity();
      if (Math.abs(v) > Math.abs(speed.v)) gsap.to(speed, { v: 0, duration: 1.1, ease: 'power3.out', overwrite: true, startAt: { v } });
    },
  });
}

/* Two rows of names, each two copies long, slide forever in opposite directions; the scroll pushes them
   faster and leans them. A row wraps when it has moved one copy's width, so the seam never shows. */
function band() {
  const rows = [...document.querySelectorAll('.band__row')];
  if (!rows.length) return;
  const state = rows.map((row, i) => ({ row, x: i ? -0.25 : 0, dir: i ? 1 : -1, w: row.firstElementChild.offsetWidth }));
  const measure = () => state.forEach(s => { s.w = s.row.firstElementChild.offsetWidth || 1; });
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);
  let seen = true;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(document.querySelector('.band'));
  gsap.ticker.add((time, dt) => {
    if (!seen) return;
    const push = gsap.utils.clamp(-9, 9, speed.v / 260);
    const lean = gsap.utils.clamp(-10, 10, speed.v / -220);
    for (const s of state) {
      s.x += (s.dir * (60 + Math.abs(push) * 120) * (dt / 1000)) / s.w * (push < 0 ? -1 : 1);
      s.x = ((s.x % 1) + 1) % 1 - 1;                       // keep it in (-1, 0]: one copy's width
      s.row.style.transform = `translate3d(${(s.x * s.w).toFixed(1)}px, 0, 0) skewX(${lean.toFixed(2)}deg)`;
    }
  });
}

/* The road: the light drives from the first stop to the last as the section scrolls past. The map is
   tilted away; the camera keeps the light at a fixed point of the stage while the road slides under it.
   At each stop the stop lights and sends a ring out, its step lights up in the list, and the step's
   window stands up beside the stop on a stem, leaning in as it opens. */
function road() {
  const sec = document.querySelector('#process.road');
  if (!sec) return;
  sec.classList.add('is-live');
  const stage = sec.querySelector('.road__stage');
  const world = sec.querySelector('.road__world');
  const lane = sec.querySelector('.road__lane');
  const trails = [...sec.querySelectorAll('.road__trail')];
  const car = sec.querySelector('.road__car');
  const stops = [...sec.querySelectorAll('.road__stop')];
  const steps = [...sec.querySelectorAll('.road__step')];
  const signs = [...sec.querySelectorAll('.road__sign')];
  const list = sec.querySelector('.road__steps');
  const counter = sec.querySelector('.road__count span');
  const L = lane.getTotalLength();
  for (const t of trails) { t.style.strokeDasharray = `${L} ${L}`; t.style.strokeDashoffset = L; }

  // each stop's place along the road, as a share of its length (the nearest of 800 samples)
  const at = stops.map(s => {
    const x = +s.dataset.x, y = +s.dataset.y;
    let best = 0, min = Infinity;
    for (let i = 0; i <= 800; i++) {
      const pt = lane.getPointAtLength((i / 800) * L);
      const d = (pt.x - x) ** 2 + (pt.y - y) ** 2;
      if (d < min) { min = d; best = i / 800; }
    }
    return best;
  });
  // the drive starts a little before the first stop and ends a little after the last
  const from = Math.max(0, at[0] - .12), to = Math.min(1, at[at.length - 1] + .15);

  // on a narrow stage the map is drawn larger than the stage and the camera follows sideways too
  let W = 0, H = 0, unit = 1, wide = 0;
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    wide = W < 560 ? W * 1.6 : W;
    unit = wide / 600;
    world.style.width = `${wide.toFixed(1)}px`;
    world.style.setProperty('--pivot', `${(H * .64).toFixed(1)}px`);
  };
  measure();

  let active = -2;
  const show = (i) => {
    steps.forEach((s, k) => s.classList.toggle('is-on', k === Math.max(i, 0)));
    signs.forEach((sign, k) => {
      if (k === i) gsap.fromTo(sign, { autoAlpha: 0, rotationX: -80, scale: .86, yPercent: 18 },
        { autoAlpha: 1, rotationX: 0, scale: 1, yPercent: 0, duration: 1.1, ease: 'expo.out', transformPerspective: 900, overwrite: 'auto' });
      else if (+sign.dataset.on) gsap.to(sign, { autoAlpha: 0, rotationX: 70, scale: .9, yPercent: -10, duration: .6, ease: 'power3.in', overwrite: 'auto' });
      sign.dataset.on = k === i ? '1' : '';
    });
    stops.forEach((s, k) => {
      const hit = k <= i;
      if (hit && !s.classList.contains('is-hit')) s.classList.add('is-hit');
      else if (!hit) s.classList.remove('is-hit');
    });
    const shown = String(Math.max(i, 0) + 1).padStart(2, '0');
    if (counter.textContent !== shown) {
      gsap.fromTo(counter, { yPercent: i > active ? 100 : -100 }, { yPercent: 0, duration: .7, ease: 'expo.out' });
      counter.textContent = shown;
    }
  };

  const draw = (p) => {
    const t = from + (to - from) * p;
    const len = t * L;
    const pt = lane.getPointAtLength(len);
    const ahead = lane.getPointAtLength(Math.min(L, len + 2));
    const deg = Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180 / Math.PI;
    car.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${deg.toFixed(1)})`);
    for (const tr of trails) tr.style.strokeDashoffset = (L - len).toFixed(1);
    world.style.setProperty('--cam', `${(H * .64 - pt.y * unit).toFixed(1)}px`);
    world.style.setProperty('--cam-x', `${Math.min(0, Math.max(W - wide, W / 2 - pt.x * unit)).toFixed(1)}px`);
    list.style.setProperty('--road-p', Math.min(1, Math.max(0, (t - at[0]) / (at[at.length - 1] - at[0]))).toFixed(3));
    let i = -1;
    at.forEach((a, k) => { if (t >= a - .006) i = k; });
    if (i !== active) { show(i); active = i; }
    // the open window stands over its stop, kept inside the stage
    const sign = signs[i];
    if (sign) {
      const s = stage.getBoundingClientRect();
      const d = stops[i].querySelector('.road__dot').getBoundingClientRect();
      const px = d.left + d.width / 2 - s.left, py = d.top - s.top;
      const w = sign.offsetWidth, h = sign.offsetHeight, stem = 30;
      const x = Math.min(Math.max(px - w / 2, 14), W - w - 14);
      // over its stop while the stop is in view; once the road has carried the stop off the stage, the
      // window stays at the stage's foot (its stem gone) until the next stop takes over
      const y = Math.min(Math.max(py - h - stem, 64), H - h - 18);
      const reach = py - y - h;
      sign.style.setProperty('--stem-x', `${Math.min(Math.max(px - x, 12), w - 12).toFixed(1)}px`);
      sign.style.setProperty('--stem', `${reach > 0 && py < H ? reach.toFixed(1) : 0}px`);
      gsap.set(sign, { x, y });
    }
  };

  const state = { p: 0 };
  gsap.to(state, {
    p: 1, ease: 'none', onUpdate: () => draw(state.p),
    scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 1.1, onRefresh: () => { measure(); draw(state.p); } },
  });
  draw(0);
}

/* The wall (Hero Parallax from 21st.dev, rebuilt): the three rows lie askew and turned back while the
   section comes up, right themselves over its first fifth, and slide apart all the way through, the middle
   row the other way. Distances follow the screen (on 1440 x 900: 700px down, 1000px across). */
function wall() {
  const sec = document.querySelector('#wall');
  if (!sec) return;
  sec.classList.add('is-live');
  const side = rtl ? -1 : 1;
  const across = () => Math.max(innerWidth * .7, 420);
  const tl = gsap.timeline({ defaults: { ease: 'none' },
    scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: .6, invalidateOnRefresh: true } });
  tl.fromTo(sec.querySelector('.wall__tilt'),
    { rotateX: 15, rotateZ: 20 * side, y: () => -.78 * innerHeight, autoAlpha: .2 },
    { rotateX: 0, rotateZ: 0, y: () => .56 * innerHeight, autoAlpha: 1, duration: .2 }, 0);
  sec.querySelectorAll('.wall__row').forEach((row, i) =>
    tl.fromTo(row, { x: 0 }, { x: () => (i % 2 ? -1 : 1) * side * across(), duration: 1 }, 0));
}

/* The zoom (Zoom Parallax from 21st.dev, rebuilt): while the stage is held, the seven frames grow from the
   middle of the screen at seven speeds; the landing page in the middle ends filling the screen. */
function zoom() {
  const sec = document.querySelector('#zoom');
  if (!sec) return;
  sec.classList.add('is-live');
  const scales = [4, 5, 6, 5, 6, 8, 9];
  const tl = gsap.timeline({ defaults: { ease: 'none' },
    scrollTrigger: { trigger: sec.querySelector('.zoom__track'), start: 'top top', end: 'bottom bottom', scrub: .5 } });
  sec.querySelectorAll('.zoom__tile').forEach((tile, i) => tl.fromTo(tile, { scale: 1 }, { scale: scales[i], duration: 1 }, 0));
}

function progress() {
  const bar = document.createElement('div');
  bar.className = 'fx-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });
}

/* Pieces of work and FAQ rows lean with the speed of the scroll and straighten when it stops. */
function lean() {
  const items = gsap.utils.toArray('#work .work, #faq details');
  if (!items.length) return;
  const set = gsap.quickSetter(items, 'skewY', 'deg');
  gsap.ticker.add(() => set(gsap.utils.clamp(-5, 5, speed.v / -380)));
}

if (gsap && ST && !reduce) {
  gsap.registerPlugin(ST);
  scrollSpeed();
  band();
  wall();
  zoom();
  road();
  progress();
  lean();
}

// The figure at the desk under the hero's box (render.py HERO_DESK). He waits, leaning back, until a visitor
// starts to write; then he sits up and types with them, a key for each of theirs, and their words come up on
// his screen. When they press build (live.js sends 'hero:hold') he works on by himself while a page draws
// itself on the screen; when theirs is ready ('hero:ready') he leans back and stretches, arms up, and
// the screen's light swells, and their page then comes up in front (live.js builds it in the frame, and the
// desk steps away: styles.css). The figure is drawn from a few joints: the torso leans about the hip, the head
// turns on the neck, and each arm and leg is two bones placed by inverse kinematics, so a pose is only where
// the hands and feet should be. Under reduced motion the poses change without moving between them.
const HIP = [170, 170], TORSO = 60, NECK = 12, HEAD = 24;
const ARM = [35, 35], LEG = [52, 54];
const SHOULDER = { near: [2, 0], far: [-3, -1] };
const deg = Math.PI / 180;

// where the hands go in each pose (given the head, for the pose that holds it), the torso's lean and the
// head's turn in degrees (forward is towards the desk), and the elbows' bend (1: down, -1: up)
const POSES = {
  idle: { lean: -9, head: -3, bend: 1, hands: () => [[205, 165], [199, 167]] },
  typing: { lean: 12, head: 7, bend: 1, hands: () => [[244, 139], [253, 138]] },
  working: { lean: 16, head: 10, bend: 1, hands: () => [[244, 139], [253, 138]] },
  done: { lean: -11, head: -8, bend: 1, hands: h => [[h[0] + 14, h[1] - 44], [h[0] + 8, h[1] - 46]] },
};
const FEET = { near: [[226, 228], [244, 232]], far: [[218, 230], [235, 233]] };

// two bones from a root to a target: the middle joint, bent to one side
function ik(a, t, [l1, l2], bend) {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + .01), l1 + l2 - .01);
  const th = Math.atan2(dy, dx), al = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  return [a[0] + l1 * Math.cos(th + bend * al), a[1] + l1 * Math.sin(th + bend * al)];
}
const at = (p, len, ang) => [p[0] + len * Math.sin(ang), p[1] - len * Math.cos(ang)];

export function desk() {
  const root = document.querySelector('[data-hero-desk]');
  const field = document.getElementById('hero-try');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const q = s => root.querySelector(`[data-p="${s}"]`);
  const el = {
    torso: q('torso'), neck: q('neck'), head: q('head'),
    arms: ['near', 'far'].map(k => ({ up: q(`${k}-up`), fore: q(`${k}-fore`), hand: q(`${k}-hand`) })),
    legs: ['near', 'far'].map(k => ({ thigh: q(`${k}-thigh`), shin: q(`${k}-shin`), shoe: q(`${k}-shoe`) })),
  };
  const words = root.querySelector('[data-desk-text]');
  const line = (l, a, b) => { l?.setAttribute('x1', a[0].toFixed(1)); l?.setAttribute('y1', a[1].toFixed(1)); l?.setAttribute('x2', b[0].toFixed(1)); l?.setAttribute('y2', b[1].toFixed(1)); };
  const dot = (c, p) => { c?.setAttribute('cx', p[0].toFixed(1)); c?.setAttribute('cy', p[1].toFixed(1)); };

  let state = 'idle', idleTimer = 0;
  // the figure now: the lean and turn, the hands, the bend, all easing after the pose's
  const now = { lean: POSES.idle.lean, head: POSES.idle.head, bend: 1, hands: POSES.idle.hands() };
  const keys = [0, 0];       // each hand's press, 1 at a key and falling back
  let side = 0, nextKey = 0, t = 0, last = 0, raf = 0, seen = true;

  function set(s) {
    if (state === s) return;
    state = s;
    root.classList.remove('is-idle', 'is-typing', 'is-working', 'is-done');
    root.classList.add(`is-${s}`);
    if (reduce.matches) draw(0, true);
    wake();
  }
  const press = () => { keys[side] = 1; side = 1 - side; };

  function draw(dt, snap) {
    const pose = POSES[state];
    const k = snap ? 1 : 1 - Math.exp(-dt * 7);
    const breath = reduce.matches ? 0 : Math.sin(t * 1.7) * (state === 'idle' ? .9 : .4);
    now.lean += (pose.lean - now.lean) * k;
    now.head += (pose.head - now.head) * k;
    now.bend += (pose.bend - now.bend) * (snap ? 1 : 1 - Math.exp(-dt * 10));
    const lean = (now.lean + breath) * deg;
    const sh = at(HIP, TORSO, lean);
    const neck = at(sh, NECK, lean + now.head * .5 * deg);
    const head = at(sh, HEAD, lean + now.head * deg);
    const target = pose.hands(head);
    now.hands = now.hands.map((h, i) => [h[0] + (target[i][0] - h[0]) * k, h[1] + (target[i][1] - h[1]) * k]);
    line(el.torso, HIP, sh);
    line(el.neck, sh, neck);
    el.head?.setAttribute('transform', `translate(${head[0].toFixed(1)} ${head[1].toFixed(1)}) rotate(${(now.lean + now.head).toFixed(1)})`);
    const bend = now.bend >= 0 ? 1 : -1;
    el.arms.forEach((arm, i) => {
      const s = [sh[0] + SHOULDER[i ? 'far' : 'near'][0], sh[1] + SHOULDER[i ? 'far' : 'near'][1]];
      const tap = state === 'typing' || state === 'working' ? keys[i] * 3.2 : 0;
      const hand = [now.hands[i][0], now.hands[i][1] - tap];
      const elbow = ik(s, hand, ARM, bend);
      line(arm.up, s, elbow); line(arm.fore, elbow, hand); dot(arm.hand, hand);
    });
    el.legs.forEach((leg, i) => {
      const [ankle, toe] = FEET[i ? 'far' : 'near'];
      // the near foot taps while he waits
      const lift = state === 'idle' && i === 0 && !reduce.matches ? Math.max(0, Math.sin(t * 5.2)) * 2.4 : 0;
      const a = [ankle[0], ankle[1] - lift], to = [toe[0], toe[1] - lift * 1.8];
      const knee = ik([HIP[0] + (i ? -3 : 2), HIP[1] + 2], a, LEG, -1);
      line(leg.thigh, [HIP[0] + (i ? -3 : 2), HIP[1] + 2], knee); line(leg.shin, knee, a); line(leg.shoe, a, to);
    });
  }

  function frame(ms) {
    raf = 0;
    const dt = Math.min(.05, last ? (ms - last) / 1000 : .016);
    last = ms; t += dt;
    if (state === 'working' && t > nextKey) { press(); nextKey = t + .06 + Math.random() * .07; }
    for (let i = 0; i < 2; i++) keys[i] = Math.max(0, keys[i] - dt * 9);
    draw(dt, false);
    if (seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (reduce.matches || raf || !seen || document.hidden) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  root.classList.add('is-idle');
  draw(0, true);
  if (!reduce.matches) {
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(root);
    document.addEventListener('visibilitychange', wake);
    wake();
  }

  // the visitor writing: he types with them, and their words come up on his screen
  const echo = () => { if (words && field) words.textContent = field.value.slice(-60); };
  field?.addEventListener('input', () => {
    if (state === 'working' || state === 'done') return;
    echo();
    clearTimeout(idleTimer);
    if (field.value.trim()) { set('typing'); press(); }
    else idleTimer = setTimeout(() => set('idle'), 1400);
  });
  field?.addEventListener('keydown', e => { if (state === 'typing' && e.key.length === 1) press(); });
  field?.addEventListener('blur', () => { if (state === 'typing' && !field.value.trim()) set('idle'); });
  // Claude's headline as it is written (live.js): it comes up on the screen's picture while he works
  const draft = root.querySelector('[data-desk-write]');
  document.addEventListener('hero:writing', e => { if (draft) draft.textContent = String(e.detail || '').slice(0, 90); });
  document.addEventListener('hero:hold', () => { echo(); if (draft) draft.textContent = ''; set('working'); });
  document.addEventListener('hero:ready', () => set('done'));
}

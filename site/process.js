// The process (#process, render.py render_process): a client in an armchair orders on her phone, and the
// phone beside her is hers up close. While the section scrolls past (CSS holds its stage), the chat plays
// the three steps: her request and the preview she made, the reply; the first draft, her change, the
// second; the files and her thanks. Each message has its place in the scroll (data-at, a share of the
// section's travel), and an incoming one is announced by the typing dots just before it. The step it
// belongs to lights in the list, and she takes the moment's pose: the phone in her lap, typing, reading,
// arms up at the end.
//
// She is drawn like the man at the hero's desk (desk.js): the torso leans about the hip, the head turns on
// the neck, and each arm and leg is two bones placed by inverse kinematics, so a pose is only where the
// hands and feet go. Without the script the chat lies written whole and she is not drawn (fx.css); under
// reduced motion the chat lies written whole and she sits with her phone raised, still.

const HIP = [104, 190], TORSO = 56, NECK = 11, HEAD = 23;
const ARM = [31, 31], LEG = [50, 52];
const SHOULDER = { near: [2, 0], far: [-3, -1] };
const deg = Math.PI / 180;

// the torso's lean and the head's turn in degrees (forward is towards her phone), where the hands go, and the
// phone's own turn in her hand
const POSES = {
  idle: { lean: -10, head: 14, hands: () => [[134, 183], [127, 185]], phone: 78 },
  typing: { lean: 3, head: 17, hands: () => [[133, 151], [127, 154]], phone: -14 },
  reading: { lean: -3, head: 6, hands: () => [[130, 133], [125, 136]], phone: -8 },
  done: { lean: -9, head: -12, hands: h => [[h[0] + 30, h[1] - 44], [h[0] + 6, h[1] - 50]], phone: 14 },
};
// her legs crossed: the near ankle over the far knee
const FEET = { near: [[176, 230], [190, 227]], far: [[152, 254], [166, 256]] };
// the scroll's thresholds of the steps: the second starts with the first draft, the third with the delivery day
const STEP_AT = [0, .3, .66];

function ik(a, t, [l1, l2], bend) {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + .01), l1 + l2 - .01);
  const th = Math.atan2(dy, dx), al = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  return [a[0] + l1 * Math.cos(th + bend * al), a[1] + l1 * Math.sin(th + bend * al)];
}
const at = (p, len, ang) => [p[0] + len * Math.sin(ang), p[1] - len * Math.cos(ang)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function processScene() {
  const sec = document.querySelector('#process.proc');
  if (!sec) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = sec.querySelector('.proc__person');
  const q = s => svg.querySelector(`[data-p="${s}"]`);
  const el = {
    torso: q('torso'), neck: q('neck'), head: q('head'), phone: q('phone'), glow: q('glow'), ping: q('ping'),
    arms: ['near', 'far'].map(k => ({ up: q(`${k}-up`), fore: q(`${k}-fore`), hand: q(`${k}-hand`) })),
    legs: ['near', 'far'].map(k => ({ thigh: q(`${k}-thigh`), shin: q(`${k}-shin`), shoe: q(`${k}-shoe`) })),
  };
  const line = (l, a, b) => { l?.setAttribute('x1', a[0].toFixed(1)); l?.setAttribute('y1', a[1].toFixed(1)); l?.setAttribute('x2', b[0].toFixed(1)); l?.setAttribute('y2', b[1].toFixed(1)); };
  const dot = (c, p) => { c?.setAttribute('cx', p[0].toFixed(1)); c?.setAttribute('cy', p[1].toFixed(1)); };

  const msgs = [...sec.querySelectorAll('[data-proc-chat] [data-at]')].map(m => ({
    el: m, at: parseFloat(m.dataset.at), me: m.classList.contains('proc__msg--me'), msg: m.classList.contains('proc__msg'),
  }));
  const typing = sec.querySelector('[data-proc-typing]');
  const steps = [...sec.querySelectorAll('.proc__step')];
  const list = sec.querySelector('.proc__steps');
  const last = msgs.filter(m => m.msg).at(-1);

  let pose = 'idle', t = 0, prev = 0, raf = 0, seen = false, side = 0, nextTap = 0, pingTimer = 0;
  const now = { lean: POSES.idle.lean, head: POSES.idle.head, phone: POSES.idle.phone, hands: POSES.idle.hands() };
  const keys = [0, 0];

  function draw(dt, snap) {
    const P = POSES[pose];
    const still = reduce.matches;
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    const breath = still ? 0 : Math.sin(t * 1.6) * (pose === 'idle' ? 1 : .5);
    now.lean += (P.lean - now.lean) * k;
    now.head += (P.head - now.head) * k;
    now.phone += (P.phone - now.phone) * k;
    const lean = (now.lean + breath) * deg;
    const sh = at(HIP, TORSO, lean);
    const neck = at(sh, NECK, lean + now.head * .5 * deg);
    const head = at(sh, HEAD, lean + now.head * deg);
    const target = P.hands(head);
    now.hands = now.hands.map((h, i) => [h[0] + (target[i][0] - h[0]) * k, h[1] + (target[i][1] - h[1]) * k]);
    line(el.torso, HIP, sh);
    line(el.neck, sh, neck);
    el.head?.setAttribute('transform', `translate(${head[0].toFixed(1)} ${head[1].toFixed(1)}) rotate(${(now.lean + now.head).toFixed(1)})`);
    const hands = el.arms.map((arm, i) => {
      const s = [sh[0] + SHOULDER[i ? 'far' : 'near'][0], sh[1] + SHOULDER[i ? 'far' : 'near'][1]];
      // her thumbs on the glass while she writes, a hand at a time
      const press = pose === 'typing' ? keys[i] * 2.2 : 0;
      const hand = [now.hands[i][0] + press * .6, now.hands[i][1] + press];
      const elbow = ik(s, hand, ARM, 1);
      line(arm.up, s, elbow); line(arm.fore, elbow, hand); dot(arm.hand, hand);
      return hand;
    });
    // the phone in her near hand, its lower end in her palm; its light on her face and hands
    const ph = hands[0];
    el.phone?.setAttribute('transform', `translate(${ph[0].toFixed(1)} ${ph[1].toFixed(1)}) rotate(${now.phone.toFixed(1)}) translate(0 -6)`);
    el.glow?.setAttribute('transform', `translate(${((ph[0] + head[0]) / 2).toFixed(1)} ${((ph[1] + head[1]) / 2).toFixed(1)})`);
    el.ping?.setAttribute('transform', `translate(${(head[0] + 22).toFixed(1)} ${(head[1] - 30).toFixed(1)})`);
    el.legs.forEach((leg, i) => {
      const [ankle, toe] = FEET[i ? 'far' : 'near'];
      // the crossed foot swings while she waits
      const swing = i === 0 && !still ? Math.sin(t * (pose === 'idle' ? 2.4 : 1.3)) * (pose === 'done' ? 0 : 2.2) : 0;
      const a = [ankle[0], ankle[1] - swing], to = [toe[0], toe[1] - swing * 1.6];
      const root = [HIP[0] + (i ? -3 : 2), HIP[1] + 2];
      const knee = ik(root, a, LEG, -1);
      line(leg.thigh, root, knee); line(leg.shin, knee, a); line(leg.shoe, a, to);
    });
  }

  function frame(ms) {
    raf = 0;
    const dt = Math.min(.05, prev ? (ms - prev) / 1000 : .016);
    prev = ms; t += dt;
    if (pose === 'typing' && t > nextTap) { keys[side] = 1; side = 1 - side; nextTap = t + .09 + Math.random() * .12; }
    for (let i = 0; i < 2; i++) keys[i] = Math.max(0, keys[i] - dt * 8);
    draw(dt, false);
    if (seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (reduce.matches || raf || !seen || document.hidden) return;
    prev = 0;
    raf = requestAnimationFrame(frame);
  }
  function setPose(s) {
    if (pose === s) return;
    pose = s;
    svg.dataset.pose = s;
    if (reduce.matches) draw(0, true);
    wake();
  }

  function ping() {
    if (!el.ping) return;
    el.ping.classList.remove('is-on');
    el.ping.getBoundingClientRect();   // so the ring plays again from its start
    el.ping.classList.add('is-on');
    clearTimeout(pingTimer);
    pingTimer = setTimeout(() => el.ping.classList.remove('is-on'), 1200);
  }

  // where the scroll is in the section's travel: 0 as its top reaches the top of the screen, 1 as its foot
  // reaches the foot of the screen
  const progress = () => {
    const r = sec.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
  };

  let shown = -1;
  function update() {
    const p = progress();
    let count = 0;
    for (const m of msgs) {
      const on = p >= m.at;
      // a message that lands while the visitor scrolls on: the ping over her head, if it is the studio's
      if (on && !m.el.classList.contains('is-in') && m.msg && !m.me && shown >= 0) ping();
      m.el.classList.toggle('is-in', on);
      if (on) count++;
    }
    shown = count;
    const next = msgs.find(m => m.msg && p < m.at);
    typing?.classList.toggle('is-on', !!next && !next.me && p >= next.at - .055);
    const step = STEP_AT.reduce((n, s, i) => (p >= s ? i : n), 0);
    steps.forEach((s, i) => s.classList.toggle('is-on', i === step));
    list?.style.setProperty('--proc-p', clamp((p - msgs[0].at) / (last.at - msgs[0].at), 0, 1).toFixed(3));
    setPose(p >= last.at ? 'done' : next && next.me && p >= next.at - .06 ? 'typing' : p < msgs[0].at - .01 ? 'idle' : 'reading');
  }

  sec.classList.add('is-drawn');
  if (reduce.matches) {
    // at rest: the whole chat, every step, and her phone raised at the end
    pose = 'done';
    svg.dataset.pose = 'done';
    draw(0, true);
    return;
  }
  sec.classList.add('is-live');
  svg.dataset.pose = pose;
  draw(0, true);
  let queued = false;
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { update(); wake(); } }, { rootMargin: '10% 0px' }).observe(sec);
  document.addEventListener('visibilitychange', wake);
  update();
}

/* Marea Playa Venao: the page's own behaviour, beside the scroll-craft engine (sc/scrollcraft.js, unchanged).
   1. mounts the engine (reveals, the calm act's line cue);
   2. hero pointer depth (fine pointers only);
   3. the ticker in the bar, which runs faster the faster you scroll;
   4. THE THROTTLE: a tow lane fixed to the bottom of the screen. Scroll position is where the boat is,
      scroll speed is how fast it goes (shown in knots). Past 32 knots the banana capsizes and the riders
      fly into the water, then climb back on. The water rises and the boat grows during the wipeout act.
   Under reduced motion: no ticker, no bounce, no spray, no capsize; the boat still marks your place. */
(function () {
  'use strict';

  var root = document.documentElement;
  var rtl = root.dir === 'rtl';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var small = matchMedia('(max-width: 860px)');

  if (window.ScrollCraft) window.ScrollCraft.mount(document.body);

  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var smooth = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeOut = function (t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };

  // ---------------------------------------------------------------- hero pointer depth
  var hero = document.querySelector('.hero');
  var rig = hero && hero.querySelector('.hero__rig');
  var word = hero && hero.querySelector('.hero__word');
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false };
  if (hero && fine && !reduce) {
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      ptr.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      ptr.on = true;
    });
    hero.addEventListener('pointerleave', function () { ptr.tx = 0; ptr.ty = 0; });
  }

  // ---------------------------------------------------------------- ticker
  var track = document.querySelector('.ticker');
  var tickOff = 0, runW = 0;
  function measureTicker() { runW = track ? track.firstElementChild.getBoundingClientRect().width : 0; }

  // ---------------------------------------------------------------- the lane
  var lane = document.querySelector('.lane');
  var wipeAct = document.getElementById('wipe');
  var wipeH = wipeAct && wipeAct.querySelector('.wipe__h');
  if (!lane) return;
  var sea = lane.querySelector('.lane__sea');
  var rigEl = lane.querySelector('.rig');
  var banana = lane.querySelector('.rig__banana');
  var boat = lane.querySelector('.rig__boat');
  var hull = lane.querySelector('.rig__hull');
  var read = lane.querySelector('.lane__read');
  var knEl = read.querySelector('.lane__kn b');
  var topEl = read.querySelector('.lane__stat--top b');
  var wipeEl = read.querySelector('.lane__stat--wipe b');
  var wipeStat = read.querySelector('.lane__stat--wipe');
  var canvas = lane.querySelector('.lane__fx');
  var ctx = canvas.getContext('2d');
  var RW = +lane.getAttribute('data-rig-w');
  var RH = +lane.getAttribute('data-rig-h');
  var WL = +lane.getAttribute('data-waterline');
  var riders = Array.prototype.map.call(lane.querySelectorAll('.rig__rider'), function (el) {
    return { el: el, x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: +el.getAttribute('width'),
             h: +el.getAttribute('height'), dx: 0, dy: 0, rot: 0, vx: 0, vy: 0, vr: 0, phase: 'seat', t: 0, from: null };
  });
  wipeStat.hidden = true;

  var vw = innerWidth, vh = innerHeight, laneH = lane.clientHeight, dpr = 1;
  function size() {
    vw = innerWidth; vh = innerHeight; laneH = lane.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(laneH * dpr);
    measureTicker();
    dirty = true;
  }

  var lastY = scrollY, lastT = performance.now();
  var vel = 0, kn = 0, top = 0, wipeouts = 0, over = 0;
  var state = 'ride', t0 = 0, cool = 0;
  var hullRot = 0, hullDy = 0;
  var parts = [];
  var dirty = true, shownKn = -1, shownTop = -1, verify = '';
  var geo = { s: 0.2, seaH: 40, x: 0, top: 0, k: 0 };

  function peakLevel() {
    if (!wipeAct || reduce) return 0;
    var r = wipeAct.getBoundingClientRect();
    var enter = smooth((vh * 0.95 - r.top) / (vh * 0.6));
    var leave = smooth((r.bottom - vh * 0.22) / (vh * 0.5));
    return Math.min(enter, leave);
  }

  // rig coordinates (source pixels, travel toward +x) -> lane pixels
  function toLane(rx, ry) {
    var X = rtl ? geo.x + (RW - rx) * geo.s : geo.x + rx * geo.s;
    return [X, geo.top + ry * geo.s];
  }

  function emit(n, rx, ry, o) {
    if (reduce) return;
    var p = toLane(rx, ry), back = rtl ? 1 : -1;
    for (var i = 0; i < n && parts.length < 420; i++) {
      parts.push({
        x: p[0] + (Math.random() - 0.5) * o.spread, y: p[1],
        vx: back * (o.vx0 + Math.random() * o.vx1) + (Math.random() - 0.5) * o.jit,
        vy: -(o.vy0 + Math.random() * o.vy1),
        r: (o.r0 + Math.random() * o.r1) * Math.max(0.6, geo.s / 0.2) * (small.matches ? 0.8 : 1),
        life: 0, max: 0.55 + Math.random() * 0.6
      });
    }
  }

  function startWipe(now) {
    state = 'wipe'; t0 = now; wipeouts++;
    wipeEl.textContent = wipeouts; wipeStat.hidden = false;
    riders.forEach(function (r, i) {
      var order = riders.length - 1 - i;             // the front rider goes first
      r.phase = 'wait'; r.t = order * 0.075;
      r.vx = -(240 + Math.random() * 300); r.vy = -(760 + Math.random() * 420); r.vr = (Math.random() - 0.5) * 900;
    });
    emit(40, RW * 0.28, WL - 10, { spread: 30, vx0: 40, vx1: 160, vy0: 180, vy1: 380, jit: 220, r0: 1.4, r1: 2.6 });
  }

  function stepRiders(dt, now) {
    var el = (now - t0) / 1000;
    var done = true;
    riders.forEach(function (r, i) {
      if (r.phase === 'wait') { if (el >= r.t) r.phase = 'air'; else { done = false; return; } }
      if (r.phase === 'air') {
        r.vy += 2500 * dt; r.dx += r.vx * dt; r.dy += r.vy * dt; r.rot += r.vr * dt;
        if (r.vy > 0 && r.y + r.dy + r.h * 0.62 > WL) {
          r.phase = 'swim'; r.t = el;
          emit(22, r.x + r.dx + r.w / 2, WL, { spread: r.w * 0.6, vx0: -120, vx1: 240, vy0: 160, vy1: 360, jit: 120, r0: 1.4, r1: 2.8 });
        }
        done = false;
      } else if (r.phase === 'swim') {
        var bob = Math.sin((el + i) * 5) * 4;
        r.dy = lerp(r.dy, WL - r.h * 0.5 - r.y + bob, 0.18); r.dx -= 40 * dt; r.rot = lerp(r.rot, 0, 0.08);
        if (el > 1.55 + i * 0.09) { r.phase = 'board'; r.t = el; r.from = { dx: r.dx, dy: r.dy, rot: r.rot }; }
        done = false;
      } else if (r.phase === 'board') {
        var q = (el - r.t) / 0.45, e = easeOut(q);
        r.dx = lerp(r.from.dx, 0, e); r.rot = lerp(r.from.rot, 0, e);
        r.dy = lerp(r.from.dy, 0, e) - Math.sin(Math.PI * clamp(q, 0, 1)) * 70;
        if (q >= 1) { r.phase = 'seat'; r.dx = r.dy = r.rot = 0; } else done = false;
      }
    });
    var hq = el < 1.5 ? easeOut(el / 0.25) : 1 - easeOut((el - 1.5) / 0.4);
    hullRot = -9 * hq; hullDy = 26 * hq;
    if (done && el > 2) { state = 'ride'; cool = 0.5; hullRot = 0; hullDy = 0; }
  }

  function drawSea(now, waveAmp) {
    var W = vw, y0 = laneH - geo.seaH;
    ctx.beginPath();
    ctx.moveTo(0, laneH);
    for (var x = 0; x <= W + 24; x += 24) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.018 + now * 0.0021) * waveAmp + Math.sin(x * 0.047 - now * 0.0033) * waveAmp * 0.45);
    }
    ctx.lineTo(W, laneH); ctx.closePath();
    var g = ctx.createLinearGradient(0, y0 - waveAmp, 0, laneH);
    g.addColorStop(0, '#13627f'); g.addColorStop(Math.min(0.9, 14 / Math.max(geo.seaH, 1)), '#0a4562'); g.addColorStop(1, '#052c3f');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(247,243,232,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function frame(now) {
    var dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    var y = scrollY;
    var inst = Math.abs(y - lastY) / dt;
    lastY = y;
    vel += (inst - vel) * (inst > vel ? 0.35 : 0.07);
    var target = Math.min(60, vel / 60);
    kn += (target - kn) * 0.2;
    if (kn < 0.05) kn = 0;

    // geometry
    var k = peakLevel();
    var sBase = small.matches ? 0.13 : 0.2, sPeak = small.matches ? 0.22 : 0.5;
    var s = lerp(sBase, sPeak, k);
    var seaBase = small.matches ? 32 : 40;
    var seaH = lerp(seaBase, Math.min(vh * 0.3, laneH - RH * s * 0.9), k);
    var maxY = Math.max(document.documentElement.scrollHeight - vh, 1);
    var prog = clamp(y / maxY, 0, 1);
    var pad = Math.max(12, vw * 0.03);
    var span = Math.max(vw - RW * s - pad * 2, 0);
    var xLtr = pad + span * prog;
    geo.s = s; geo.seaH = seaH; geo.k = k;
    geo.x = rtl ? vw - xLtr - RW * s : xLtr;
    geo.top = laneH - seaH - WL * s;

    var moving = kn > 0.3 || state !== 'ride' || parts.length > 0;

    // the wipeout
    if (!reduce) {
      if (cool > 0) cool -= dt;
      if (state === 'ride' && cool <= 0) {
        if (kn > 32) { over += dt; if (over > 0.12) { startWipe(now); over = 0; } } else over = 0;
      }
      if (state === 'wipe') stepRiders(dt, now);
    }

    // rig transforms
    var bobB = 0, bobN = 0, pitch = 0;
    if (!reduce && moving) {
      var a = Math.min(kn, 45) / 45;
      bobN = Math.sin(now * 0.011) * (3 + 10 * a);
      bobB = Math.sin(now * 0.009 + 1.3) * (4 + 14 * a);
      pitch = -a * 3 + Math.sin(now * 0.007) * a * 1.5;
    }
    rigEl.style.transform = 'translate(' + (rtl ? geo.x + RW * s : geo.x).toFixed(1) + 'px,' + geo.top.toFixed(1) + 'px) scale(' + (rtl ? -s : s).toFixed(4) + ',' + s.toFixed(4) + ')';
    boat.style.transform = 'translateY(' + bobN.toFixed(1) + 'px) rotate(' + pitch.toFixed(2) + 'deg)';
    banana.style.transform = 'translateY(' + bobB.toFixed(1) + 'px)';
    hull.style.transform = 'translateY(' + hullDy.toFixed(1) + 'px) rotate(' + hullRot.toFixed(2) + 'deg)';
    for (var i = 0; i < riders.length; i++) {
      var r = riders[i];
      r.el.style.transform = r.phase === 'seat' ? (hullDy ? 'translateY(' + hullDy.toFixed(1) + 'px)' : '')
        : 'translate(' + r.dx.toFixed(1) + 'px,' + r.dy.toFixed(1) + 'px) rotate(' + r.rot.toFixed(1) + 'deg)';
    }
    sea.style.transform = 'translateY(' + (laneH - seaH - 8 - 10 * k).toFixed(1) + 'px)';

    // readout
    var kr = Math.round(kn);
    if (kr !== shownKn) { knEl.textContent = kr; shownKn = kr; }
    if (kn > top) top = kn;
    var tr = Math.round(top);
    if (tr !== shownTop) { topEl.textContent = tr; shownTop = tr; }
    var rs = lerp(1, small.matches ? 1.6 : 3, k);
    read.style.transform = 'translateY(' + (-(seaH - seaBase) * 0.5).toFixed(1) + 'px) scale(' + rs.toFixed(3) + ')';
    read.style.height = seaBase + 'px';

    // spray, splash and sea
    if (!reduce && kn > 1.5 && state === 'ride') {
      var rate = kn * 7 * dt + Math.random();
      emit(Math.floor(rate * 0.6), RW - 470, WL - 6, { spread: 8, vx0: 60, vx1: 140 + kn * 6, vy0: 40, vy1: 90 + kn * 5, jit: 40, r0: 0.9, r1: 1.8 });
      emit(Math.floor(rate * 0.4), 40, WL - 4, { spread: 10, vx0: 40, vx1: 90 + kn * 4, vy0: 30, vy1: 60 + kn * 3, jit: 30, r0: 0.8, r1: 1.6 });
    }
    if (moving || dirty || k !== geo.lastK) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, laneH);
      ctx.fillStyle = 'rgba(247,243,232,0.85)';
      for (var p = parts.length - 1; p >= 0; p--) {
        var q = parts[p];
        q.life += dt; q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.life > q.max) { parts.splice(p, 1); continue; }
        ctx.globalAlpha = 1 - q.life / q.max;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawSea(reduce ? 0 : now, reduce ? 0 : 2 + Math.min(kn, 40) * 0.12 + k * 5);
      dirty = false; geo.lastK = k;
    }

    // the wipeout headline leans with your speed
    if (wipeH && !reduce) wipeH.style.setProperty('--lean', Math.min(kn, 42) * 0.28 | 0);

    // ticker
    if (track && runW && !reduce) {
      tickOff = (tickOff + (34 + kn * 16) * dt) % runW;
      track.style.transform = 'translateX(' + (rtl ? tickOff : -tickOff).toFixed(1) + 'px)';
    }

    // hero depth
    if (rig && fine && !reduce && (ptr.on || ptr.x || ptr.y)) {
      ptr.x += (ptr.tx - ptr.x) * 0.08; ptr.y += (ptr.ty - ptr.y) * 0.08;
      if (Math.abs(ptr.x) < 0.001 && Math.abs(ptr.y) < 0.001 && !ptr.tx && !ptr.ty) { ptr.x = ptr.y = 0; ptr.on = false; }
      rig.style.setProperty('--rx', (-ptr.x * 22).toFixed(2)); rig.style.setProperty('--ry', (-ptr.y * 14).toFixed(2));
      word.style.setProperty('--wx', (-ptr.x * 6).toFixed(2)); word.style.setProperty('--wy', (-ptr.y * 4).toFixed(2));
    }

    // what the lane is actually painting, for the verification harness
    var v = 'x' + Math.round(geo.x / 4) + '|k' + Math.round(k * 20) + '|' + state;
    if (v !== verify) { lane.setAttribute('data-sc-verify-state', v); verify = v; }

    requestAnimationFrame(frame);
  }

  size();
  addEventListener('resize', size, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureTicker);
  requestAnimationFrame(function (t) { lastT = t; lastY = scrollY; requestAnimationFrame(frame); });
})();

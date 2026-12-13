// The studio's desk (#wall) as a ball you stand inside: the whole screen is one endless wall of big tiles
// that bends away at every edge, and it turns in any direction you drag it.
//
// One WebGL quad draws it. For every pixel the shader bends the screen outward from the middle (a barrel:
// the further from the centre, the more of the wall one pixel covers, so the tiles shrink and crowd towards
// the edges as on a globe), finds the tile under it on a grid that repeats a 4 x 4 block forever, and reads
// that tile from one baked picture per language (tools/bake_gallery.mjs: site/img/gallery/<lang>-4096.webp,
// -2048.webp on phones). Corners are rounded and smoothed per pixel; the edge of the screen falls into shade.
//
//   mouse: drag in any direction, a throw glides on; hover lifts a tile; a click opens that piece's own page
//   (dossier.js), a click between tiles the full screen
//   scroll: the section is held on screen for a while and the page's scroll turns the wall up and down
//   touch: drag sideways; up and down is the scroll (in the full screen a finger turns it every way); a tap
//   on a tile opens its page
//   keyboard (one Tab stop): the arrows turn it, Enter opens the piece in the middle, Home brings it back,
//   Escape leaves the full screen
//   full screen: the wheel and the trackpad turn it in both directions
// It drifts slowly while nobody touches it. Under reduced motion it neither drifts, glides nor rolls with
// the scroll. Without WebGL, or if the picture fails, sphere() returns false and gallery.js runs instead.

import { dossier } from './dossier.js';

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;        // the canvas, in device pixels
uniform vec2 uOff;        // where the wall stands, in tiles
uniform float uTile;      // one tile and its gap at the centre of the screen, in device pixels
uniform float uK;         // how hard the screen bends
uniform float uGap;       // the gap, as a share of a tile
uniform float uRad;       // the corner, as a share of a tile
uniform sampler2D uTex;
uniform float uReady;     // 0 until the picture is in, then 1 (eased)
uniform vec2 uHover;      // the tile under the pointer
uniform float uLift;      // 0..1, how far that tile has come forward
uniform vec3 uBg;
uniform vec3 uAccent;

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 c = 0.5 * uRes;
  vec2 q = (frag - c) / c;                         // each axis against its own half: the top and the foot
  float r2 = 0.5 * dot(q, q);                      // bend as hard as the sides; the corners reach 1
  float warp = 1.0 + uK * r2;
  vec2 w = (frag - c) * warp / uTile + uOff;      // the wall, in tiles
  vec2 cell = floor(w);
  vec2 f = w - cell;

  float inner = 1.0 - uGap;
  vec2 t = (f - 0.5 * uGap) / inner;               // 0..1 across the tile itself
  float hov = (abs(cell.x - uHover.x) + abs(cell.y - uHover.y) < 0.5) ? uLift : 0.0;
  t = 0.5 + (t - 0.5) * (1.0 + 0.035 * hov);       // the tile comes forward: it grows into its gap
  // one screen pixel, in tile units (the bend stretches it most along the radius)
  float px = (1.0 + 3.0 * uK * r2) / (uTile * inner) * (1.0 + 0.035 * hov);

  vec2 d = abs(t - 0.5) - (0.5 - uRad);
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uRad;
  float inside = 1.0 - smoothstep(-px, px, sd);

  vec2 id = mod(cell, 4.0);
  vec2 uv = (id + mix(vec2(0.004), vec2(0.996), clamp(t, 0.0, 1.0))) / 4.0;
  vec3 tex = texture2D(uTex, uv).rgb;
  vec3 wait = uBg + vec3(0.035) + 0.03 * (1.0 - t.y);   // the tile before its picture arrives
  vec3 col = mix(wait, tex, uReady);
  col *= 1.0 + 0.07 * hov;
  float ring = (1.0 - smoothstep(0.0, 2.0 * px, abs(sd + 1.5 * px))) * hov;
  col = mix(col, uAccent, ring * 0.9);

  vec3 o = mix(uBg, col, inside);
  // the wall turns away from you at the edges: it falls into shade
  float r = sqrt(r2) * 1.2;
  o = mix(uBg * 0.7, o, 0.18 + 0.82 * smoothstep(1.12, 0.32, r));
  gl_FragColor = vec4(o, 1.0);
}`;

export function sphere() {
  const root = document.querySelector('[data-gallery]');
  const section = root?.closest('section');
  if (!root || !section) return false;
  const canvas = document.createElement('canvas');
  canvas.className = 'gal__ball';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return false;

  const prog = link(gl, VERT, FRAG);
  if (!prog) return false;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ['uRes', 'uOff', 'uTile', 'uK', 'uGap', 'uRad', 'uTex', 'uReady', 'uHover', 'uLift', 'uBg', 'uAccent']) U[n] = gl.getUniformLocation(prog, n);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 22, 24, 255]));
  gl.uniform1i(U.uTex, 0);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const rtl = document.documentElement.dir === 'rtl';
  const lang = (document.documentElement.lang || 'he').slice(0, 2);
  const css = getComputedStyle(section);
  const bg = rgb(css.backgroundColor) || [0.047, 0.047, 0.043];
  const accent = rgb(css.getPropertyValue('--accent')) || [0.11, 0.56, 0.72];

  root.prepend(canvas);
  // the stage holds the heading, the wall and the close button on screen while the page scrolls through the
  // section (fx.css makes the section taller and the stage sticky): that scroll turns the wall up and down
  const stage = document.createElement('div');
  stage.className = 'gallery__stage';
  stage.append(...section.children);
  section.append(stage);
  section.classList.add('is-sphere');
  root.classList.add('is-live');

  // the wall's state, in tiles
  let ox = 0.5, oy = 0.62, vx = 0, vy = 0, sy = 0;            // sy: the roll that follows the page's scroll
  let tile = 300, dpr = 1, W = 0, H = 0, ready = 0, readyTo = 0;
  let hover = [-999, -999], lift = 0, liftTo = 0, pointer = null, drag = null, moved = 0;
  let visible = false, raf = 0, last = 0, idle = 0, immersive = false;
  const home = { x: ox, y: oy };
  const DRIFT = reduce ? 0 : (rtl ? -0.05 : 0.05);              // tiles a second
  const K = 0.3;                                                // how hard the screen bends at its edges

  function size() {
    const r = root.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, coarse ? 2 : 1.75);
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    canvas.width = W; canvas.height = H;
    const cssTile = r.width < 700 ? r.width * 0.76 : Math.min(640, Math.max(320, r.height * 0.6));
    tile = cssTile * dpr;
    gl.viewport(0, 0, W, H);
    draw();
  }

  // the picture: 4096 where a tile is shown large on a screen that can hold it, else 2048
  let asked = false;
  function load() {
    if (asked) return; asked = true;
    const big = !coarse && tile > 560 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      readyTo = 1; section.classList.add('is-ready'); kick();
    };
    img.onerror = () => { readyTo = 0; section.classList.add('is-failed'); };
    img.src = new URL(`./img/gallery/${lang}-${big ? 4096 : 2048}.webp`, import.meta.url).href;
  }

  function draw() {
    gl.uniform2f(U.uRes, W, H);
    gl.uniform2f(U.uOff, ox, oy + sy);
    gl.uniform1f(U.uTile, tile);
    gl.uniform1f(U.uK, K);
    gl.uniform1f(U.uGap, 0.05);
    gl.uniform1f(U.uRad, 0.022);
    gl.uniform1f(U.uReady, ready);
    gl.uniform2f(U.uHover, hover[0], hover[1]);
    gl.uniform1f(U.uLift, lift);
    gl.uniform3f(U.uBg, bg[0], bg[1], bg[2]);
    gl.uniform3f(U.uAccent, accent[0], accent[1], accent[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // the tile under a point of the screen: the shader's own sum, run once
  function cellAt(x, y, loose = false) {
    const cx = W / 2, cy = H / 2;
    const px = x * dpr - cx, py = y * dpr - cy;
    const warp = 1 + K * 0.5 * ((px / cx) ** 2 + (py / cy) ** 2);
    const wx = px * warp / tile + ox, wy = py * warp / tile + oy + sy;
    const fx = wx - Math.floor(wx), fy = wy - Math.floor(wy), g = 0.025;
    if (!loose && (fx < g || fx > 1 - g || fy < g || fy > 1 - g)) return null;
    return [Math.floor(wx), Math.floor(wy)];
  }

  function frame(t) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t;
    if (!drag) {
      if (home.go) {
        ox += (home.x - ox) * Math.min(1, dt * 7); oy += (home.y - oy) * Math.min(1, dt * 7);
        if (Math.abs(home.x - ox) + Math.abs(home.y - oy) < 0.002) { ox = home.x; oy = home.y; home.go = false; }
      } else {
        ox += vx * dt; oy += vy * dt;
        const fr = Math.pow(0.04, dt);                     // a throw loses 96% of its speed in a second
        vx *= fr; vy *= fr;
        idle += dt;
        const calm = Math.min(1, Math.max(0, (idle - 1.2) / 2));   // the drift comes back slowly after a touch
        if (!hover.on && !immersive) { ox += DRIFT * calm * dt; oy += DRIFT * 0.3 * calm * dt; }
      }
    }
    if (!immersive) {
      // while the stage is held, every pixel the page scrolls moves the wall one pixel up: before and after,
      // the stage itself moves, so the wall goes on under the finger at one even speed the whole way
      const r = section.getBoundingClientRect();
      const held = Math.min(Math.max(-r.top, 0), Math.max(0, r.height - stage.offsetHeight));
      sy = held * dpr / tile;
    }
    ready += (readyTo - ready) * Math.min(1, dt * 3);
    lift += (liftTo - lift) * Math.min(1, dt * 10);
    draw();
    const busy = visible && (!reduce || drag || home.go || Math.abs(vx) + Math.abs(vy) > 0.001 || Math.abs(readyTo - ready) > 0.002 || Math.abs(liftTo - lift) > 0.002);
    if (busy) raf = requestAnimationFrame(frame); else last = 0;
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  // ---- the pointer
  root.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType,
      x0: e.clientX, y0: e.clientY, t0: performance.now() };
    const r = root.getBoundingClientRect();
    pointer = [e.clientX - r.left, e.clientY - r.top];
    moved = 0; vx = vy = 0; home.go = false; idle = 0;
    root.classList.add('is-dragging');
    if (e.pointerType === 'mouse') root.setPointerCapture(e.pointerId);
    kick();
  });
  root.addEventListener('pointermove', e => {
    const r = root.getBoundingClientRect();
    pointer = [e.clientX - r.left, e.clientY - r.top];
    if (drag && e.pointerId === drag.id) {
      const now = performance.now();
      const dx = e.clientX - drag.x, dy = drag.type === 'touch' && !immersive ? 0 : e.clientY - drag.y;   // a finger's up and down scrolls the page, which turns the wall too
      const k = dpr / tile;
      ox -= dx * k; oy -= dy * k;
      const span = Math.max(8, now - drag.t) / 1000;
      vx = vx * 0.3 + (-dx * k / span) * 0.7; vy = vy * 0.3 + (-dy * k / span) * 0.7;
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) { root.classList.add('was-dragged'); setHover(null); }
      kick();
    } else if (e.pointerType === 'mouse') {
      setHover(cellAt(pointer[0], pointer[1]));
    }
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    // a click or a tap: let go where it began (a finger's up and down scrolls the page, so the wall's own
    // movement is not enough to tell), and soon
    const click = e.type === 'pointerup' && moved < 6 && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10 &&
      performance.now() - drag.t0 < 650;
    if (performance.now() - drag.t > 90) { vx = 0; vy = 0; }  // held still before letting go: no throw
    if (reduce) { vx = 0; vy = 0; }
    drag = null; idle = 0;
    root.classList.remove('is-dragging');
    if (click) {
      const c = pointer && cellAt(pointer[0], pointer[1]);
      if (!(c && showPiece(c))) { if (!immersive && e.pointerType === 'mouse') open(); }
    }
    kick();
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('pointerleave', () => { setHover(null); });
  function setHover(c) {
    if (c) { hover = c; hover.on = true; liftTo = 1; }
    else { hover.on = false; liftTo = 0; }
    root.classList.toggle('is-over', !!c);
    kick();
  }

  // a trackpad's sideways swipe turns it on the page; in full screen every wheel does
  root.addEventListener('wheel', e => {
    const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (!immersive && !sideways) return;
    e.preventDefault();
    const k = dpr / tile * (e.deltaMode === 1 ? 32 : 1);
    ox += e.deltaX * k; if (immersive) oy += e.deltaY * k;
    idle = 0; home.go = false; kick();
  }, { passive: false });

  // ---- the keyboard
  root.addEventListener('keydown', e => {
    const step = 0.5;
    const m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (m) { e.preventDefault(); vx = 0; vy = 0; ox += m[0]; oy += m[1]; idle = 0; kick(); return; }
    if (e.key === 'Home') { e.preventDefault(); home.go = true; kick(); }
    if (e.key === 'Enter' || e.key === ' ') {
      const r = root.getBoundingClientRect();
      const c = cellAt(r.width / 2, r.height / 2, true);
      if (c && showPiece(c)) e.preventDefault();
    }
    if (e.key === 'Escape' && immersive) { e.preventDefault(); close(); }
  });

  // ---- the full screen: the section itself, fixed over the page
  const openBtn = section.querySelector('[data-gallery-open]');
  const closeBtn = section.querySelector('[data-gallery-close]');
  function open() {
    if (immersive) return;
    immersive = true;
    section.classList.add('is-immersive');
    document.documentElement.classList.add('gal-open');
    if (closeBtn) closeBtn.hidden = false;
    requestAnimationFrame(() => { size(); root.focus({ preventScroll: true }); });
  }
  function close() {
    if (!immersive) return;
    immersive = false;
    section.classList.remove('is-immersive');
    document.documentElement.classList.remove('gal-open');
    if (closeBtn) closeBtn.hidden = true;
    requestAnimationFrame(() => { size(); openBtn?.focus({ preventScroll: true }); });
  }
  openBtn?.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);

  // ---- a piece's own page: tile i of the baked 4 x 4 picture (row by row) is the page's i-th sheet
  const page = dossier(section);
  function showPiece([cx, cy]) {
    if (!page) return false;
    const col = ((cx % 4) + 4) % 4, row = ((cy % 4) + 4) % 4;
    const id = page.ids[row * 4 + col];
    if (!id) return false;
    setHover(null); vx = 0; vy = 0;
    return page.open(id, root);
  }
  document.addEventListener('gallery:leave', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && immersive && !page?.isOpen) close(); });

  // ---- size, sight and the picture
  new ResizeObserver(size).observe(root);
  addEventListener('scroll', kick, { passive: true });
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible) { load(); kick(); }
  }, { rootMargin: '300px 0px' }).observe(section);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); cancelAnimationFrame(raf); raf = 0;
    section.classList.remove('is-sphere'); canvas.remove();
    import('./gallery.js').then(m => m.gallery()).catch(() => {});
  });
  size();
  return true;
}

function link(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('sphere:', gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  const p = gl.createProgram();
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('sphere:', gl.getProgramInfoLog(p)); return null; }
  return p;
}

// "rgb(12, 12, 11)" or "#1d8fb8" to three 0..1 numbers
function rgb(s) {
  s = (s || '').trim();
  let m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) { const n = parseInt(m[1], 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  m = s.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/);
  if (m && (m[4] === undefined || +m[4] > 0)) return [m[1] / 255, m[2] / 255, m[3] / 255];
  return null;
}

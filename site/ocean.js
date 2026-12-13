// The hero's sea, drawn for real on the graphics card: the open sea at night, near-black blue water rolling in
// tall swells, stars over it and a moon above the frame, unseen, its light broken into a path across the waves,
// seen from a camera just above it. The lens sits at the waterline,
// so the bottom of the frame already looks below the surface. Scrolling dives the camera: the waterline climbs
// the screen until the whole view is under the sea.
//
// Under the water it is lit as water is: shafts of light fall through the waves in perspective, swaying as the
// surface moves; the light dies off with depth and the reds go first; below there is only clear open water,
// no floor and no rocks, the blue deepening into the dark; marine snow drifts at several depths and small
// bubbles rise, each a bright rim and a glint. A second, transparent canvas lies over the gallery, so the work itself is under the
// water too: a blue haze, the shafts and a caustic shimmer in front of it, the waterline crossing over it.
//
// Both canvases stick to the screen while the hero passes and draw fewer pixels on a slow device. The pointer
// sends ripples across the water near it. Under reduced motion they draw one still frame and do not dive.
// heroOcean() returns false when WebGL is missing or a shader fails, so the caller can use the 2D sea.

const VERT = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

// what both canvases share: noise, the camera, the waterline, the light under the surface, snow and bubbles
const COMMON = `
precision highp float;
uniform vec2 uRes;      // canvas pixels
uniform float uScale;   // canvas pixels per CSS pixel
uniform float uTime;
uniform float uSplit;   // CSS px from the top: the waterline at the lens
uniform float uHorU;    // CSS px from the top: level gaze under the water
uniform float uDepth;   // camera depth under the water
uniform float uAmp;     // the waterline's wave height, CSS px
uniform vec3 uPtr;      // pointer: CSS x, y and strength

const float FOCAL = 1.55;
const vec3 LD = vec3(-0.262, 0.935, 0.24);   // toward the light, seen from under the water

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// a ray from the camera through CSS point q, its level gaze at screen height lv
vec3 camRay(vec2 q, float lv) {
  float hgt = uRes.y / uScale;
  vec2 p = vec2(q.x - uRes.x / uScale * 0.5, hgt * 0.5 - q.y) / hgt;
  float th = atan((lv - hgt * 0.5) / hgt / FOCAL);
  vec3 fw = vec3(0.0, sin(th), cos(th)), up = vec3(0.0, cos(th), -sin(th));
  return normalize(p.x * vec3(1.0, 0.0, 0.0) + p.y * up + FOCAL * fw);
}

float waterline(float x, float t) {
  float near = exp(-pow(x - uPtr.x, 2.0) / 9000.0) * (abs(uPtr.y - uSplit) < 140.0 ? 7.0 * uPtr.z : 0.0);
  return uSplit + uAmp * (sin(x * 0.011 + t * 0.6) * 0.55 + sin(x * 0.023 - t * 0.85) * 0.3 + sin(x * 0.041 + t * 1.35) * 0.15) - near;
}

// light focused by the waves where it crosses the surface at s: bright threads where two ridges meet
float surfLight(vec2 s, float t) {
  vec2 a = s + vec2(t * 0.11, t * 0.07);
  float r1 = 1.0 - abs(2.0 * noise(a) - 1.0);
  float r2 = 1.0 - abs(2.0 * noise(a * 1.63 + vec2(-t * 0.13, t * 0.09) + 9.0) - 1.0);
  return pow(r1 * r2, 2.6);
}

// the shafts: light gathered along the view ray, each point lit by where its light crossed the surface
float shafts(vec3 ro, vec3 rd, float maxd, float t) {
  float stepd = maxd / 10.0, acc = 0.0;
  float d = 0.5 * stepd;
  for (int i = 0; i < 10; i++) {
    vec3 P = ro + rd * d;
    float dep = -P.y;
    if (dep > 0.0) {
      vec2 S = P.xz + LD.xz * (dep / LD.y);
      acc += surfLight(S * 0.42, t) * exp(-dep * 0.2) * exp(-d * 0.085) * stepd;
    }
    d += stepd;
  }
  return acc;
}

// marine snow: specks at one depth, drifting
float snow(vec2 q, float sz, float rad, float t, float sp) {
  vec2 g = q / sz; g.y -= t * sp; g.x += sin(g.y * 0.4 + t * 0.15) * 0.3 + t * 0.02;
  vec2 id = floor(g), f = fract(g) - 0.5;
  float h = hash(id);
  if (h < 0.45) return 0.0;
  vec2 o = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.7;
  float r = rad / sz * (0.6 + h * 0.8);
  return smoothstep(r, r * 0.25, length(f - o)) * (0.5 + 0.5 * h);
}

// small bubbles rising and wobbling: a bright rim, a faint body and a glint
float bubbles(vec2 q, float sz, float t, float sp, float rmin, float rmax, float keep) {
  vec2 g = q / sz; g.y += t * sp;
  vec2 id = floor(g), f = fract(g) - 0.5;
  float h = hash(id + 11.0);
  if (h < keep) return 0.0;
  f.x += sin(t * 2.6 + id.y * 1.7 + h * 9.0) * 0.07;
  vec2 o = (vec2(hash(id + 5.3), hash(id + 1.9)) - 0.5) * 0.6;
  float rad = mix(rmin, rmax, pow(hash(id + 9.1), 2.0)) / sz;
  vec2 v = (f - o) / rad;
  float d = length(v);
  if (d > 1.3) return 0.0;
  float rim = smoothstep(1.05, 0.85, d) * smoothstep(0.45, 0.92, d);
  float hl = smoothstep(0.4, 0.0, length(v + vec2(0.36, 0.42)));
  return rim * 0.75 + smoothstep(1.0, 0.85, d) * 0.1 + hl;
}
`;

const FRAG_SEA = COMMON + `
uniform float uHor;     // CSS px from the top: the horizon above the water
uniform float uCamH;    // camera height above the water
uniform vec3 uSun;      // direction to the sun
uniform vec2 uPtrW;     // pointer on the water, world x, z
uniform float uThread;  // draw the bright waterline thread here (when no canvas lies over the gallery)

// the sea's height at p (about its mean level) and its slope. A long swell rolls in from far out; shorter waves
// ride on it from more and more directions, each pushed along by the slope of the ones under it, so they bunch
// on the crests and spread out in the troughs, as wind waves do. Every wave moves at the true deep-water speed
// for its length, slowed a little (TS) so the sea reads big and calm; each fades out with distance before it
// would shimmer. The push is carried through the slope exactly, so the light on the water follows the shapes.
const float TS = 0.6, K0 = 0.12;
vec3 sea(vec2 p, float t, float dist, int n) {
  float h = 0.0; vec2 g = vec2(0.0), q = p;
  vec2 j0 = vec2(1.0, 0.0), j1 = vec2(0.0, 1.0);   // how q moves with p
  float k = K0, a = 0.8, wgt = 1.0;
  for (int i = 0; i < 12; i++) {
    if (i >= n) break;
    float fi = float(i);
    float ang = (0.16 + 0.11 * fi) * sin(fi * 2.17 + 0.5);
    vec2 d = vec2(sin(ang), cos(ang));
    float ph = dot(d, q) * k + t * sqrt(9.8 * k) * TS + fi * 1.31;
    float sn = sin(ph), cs = cos(ph), e = exp(sn - 1.0);
    float fade = clamp(1.0 - dist * k * 0.011, 0.0, 1.0);
    vec2 v = vec2(dot(j0, d), dot(j1, d));
    h += a * (e - 0.466) * fade;
    g += a * e * cs * k * v * fade;
    float pull = wgt * 2.6 * fade;
    q -= d * (e * cs * pull);
    float dc = pull * e * (cs * cs - sn) * k;
    j0 -= d * (dc * v.x); j1 -= d * (dc * v.y);
    k *= 1.3; a *= 0.64; wgt *= 0.66;
  }
  return vec3(h, g);
}

// rings spreading from the pointer on the water
vec3 ripple(vec2 p, float t) {
  if (uPtr.z < 0.01) return vec3(0.0);
  vec2 d = p - uPtrW; float r = length(d) + 1e-3;
  float env = exp(-r * 0.32) * uPtr.z * 0.09;
  float ph = r * 2.4 - t * 4.0;
  return vec3(sin(ph) * env, (cos(ph) * 2.4 - 0.32 * sin(ph)) * env * d / r);
}

float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }

// the sea at night: a deep navy sky going black overhead, stars, the glow of a moon that stays above the frame,
// a few dark clouds silvered on the side it shines from
vec3 sky(vec3 r) {
  float y = max(r.y, 0.0);
  vec3 c = mix(vec3(0.045, 0.075, 0.12), vec3(0.012, 0.022, 0.05), 1.0 - exp(-y * 6.0));
  c = mix(c, vec3(0.003, 0.006, 0.016), smoothstep(0.18, 0.8, y));
  // stars: a fine grid of points on the sky, a few bright, all twinkling a little
  vec2 g = vec2(atan(r.x, r.z), asin(clamp(r.y, -1.0, 1.0))) * 210.0;
  vec2 id = floor(g), f = fract(g) - 0.5;
  float h = hash(id);
  float star = smoothstep(0.16, 0.0, length(f - (vec2(hash(id + 4.1), hash(id + 8.3)) - 0.5) * 0.6))
    * step(0.986, h) * (0.55 + 0.45 * sin(uTime * (1.5 + h * 3.0) + h * 40.0)) * smoothstep(0.03, 0.22, y);
  c += vec3(0.85, 0.9, 1.0) * star * (0.5 + 1.6 * step(0.997, h));
  // the moon itself is never seen (it is above the frame); only its light, a soft glow in that corner of the sky
  float m = max(dot(r, uSun), 0.0);
  c += vec3(0.5, 0.6, 0.78) * (pow(m, 6.0) * 0.08 + pow(m, 40.0) * 0.06);
  vec2 cp = r.xz / (r.y + 0.06) * 0.35 + vec2(uTime * 0.006, 0.0);
  float cl = smoothstep(0.55, 0.85, fbm(cp)) * smoothstep(0.0, 0.03, r.y) * (1.0 - smoothstep(0.06, 0.2, r.y));
  c = mix(c, vec3(0.025, 0.035, 0.055) + vec3(0.25, 0.3, 0.38) * pow(m, 30.0), cl * 0.7);
  return c;
}

vec3 above(vec2 q, float t) {
  vec3 rd = camRay(q, uHor);
  if (rd.y >= -0.002) return sky(rd);
  float d = uCamH / -rd.y;
  vec2 p;
  for (int i = 0; i < 3; i++) { p = rd.xz * d; float h = sea(p, t, d, 5).x; d = (uCamH - h) / -rd.y; }
  p = rd.xz * d;
  vec3 s = sea(p, t, d, 11) + ripple(p, t);
  // fine ripples over the waves: two sets drifting against each other, so they change instead of sliding;
  // strong close to the lens, gone in the distance where a pixel already covers many of them
  float near = exp(-d * 0.05);
  vec2 m1 = p * vec2(3.6, 4.4) + vec2(t * 0.16, -t * 0.27);
  vec2 m2 = p * vec2(7.3, 8.1) + vec2(-t * 0.23, t * 0.12) + 17.0;
  float n1 = noise(m1), n2 = noise(m2);
  vec2 mg = (vec2(noise(m1 + vec2(0.06, 0.0)) - n1, noise(m1 + vec2(0.0, 0.06)) - n1) * vec2(3.6, 4.4) * 0.6
           + vec2(noise(m2 + vec2(0.06, 0.0)) - n2, noise(m2 + vec2(0.0, 0.06)) - n2) * vec2(7.3, 8.1) * 0.4) / 0.06;
  vec2 slope = s.yz + mg * vec2(0.022, 0.016) * near;
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 r = reflect(rd, n); r.y = abs(r.y);
  // the water's own colour: near-black blue, a little lighter in the crests the light comes through
  float lit = max(dot(n, uSun), 0.0);
  float crest = clamp(0.45 + s.x * 0.55, 0.0, 1.0);
  vec3 body = vec3(0.0, 0.006, 0.018) + vec3(0.0, 0.05, 0.075) * crest * crest * (0.4 + 0.6 * lit);
  vec3 col = mix(body, sky(r), fres);
  // the moon's path, as glitter on a real sea is: each bit of water flashes when its tilt sends the moon's light
  // to the lens. Close by the tilts are drawn, so it breaks into small sharp glints on the ripples; further out a
  // pixel holds more waves than are drawn, so their spread of tilts is counted instead (Cox and Munk's sea
  // glitter) and the path becomes one steady column reaching to the horizon, never flickering
  float far = smoothstep(1.5, 70.0, d);
  float sig2 = 0.0006 + 0.02 * far;
  vec3 hv = normalize(uSun - rd);
  float ct = max(dot(hv, n), 0.05), tan2 = (1.0 - ct * ct) / (ct * ct);
  float glit = exp(-tan2 / (2.0 * sig2)) / (6.2832 * sig2 * ct * ct * ct * ct);
  col += vec3(0.86, 0.9, 1.0) * min(glit * 0.0024 / max(dot(n, -rd), 0.08), 2.2);
  // and the soft sheen of the moonlit sky over the waves on that side, which shows their shapes
  col += vec3(0.32, 0.4, 0.55) * pow(max(dot(r, uSun), 0.0), 5.0) * 0.11 * fres;
  col += vec3(0.5, 0.6, 0.72) * smoothstep(0.35, 0.8, s.x) * 0.05 * exp(-d * 0.02); // pale on the crests
  float fog = 1.0 - exp(-d * 0.011);
  return mix(col, sky(normalize(vec3(rd.x, 0.004, rd.z))), fog);
}

vec3 under(vec2 q, float t) {
  float hgt = uRes.y / uScale;
  vec3 rd = camRay(q, uHorU), ro = vec3(0.0, -uDepth, 0.0);
  // the water itself: bright turquoise looking up, deepening to dark blue looking down and with depth
  float dim = exp(-uDepth * 0.09);
  vec3 wc = mix(vec3(0.0, 0.008, 0.022), vec3(0.008, 0.085, 0.13) * dim, smoothstep(-0.85, 0.3, rd.y));
  vec3 col = wc;
  float maxd = 30.0;
  if (rd.y > 0.0) {
    // the underside of the waves: a bright, rippling mirror; straight up, Snell's window to the sky
    float d = uDepth / rd.y; vec2 p = rd.xz * d;
    vec3 s = sea(p, t, d * 0.6, 9);
    vec3 n = normalize(vec3(-s.y, 1.0, -s.z));
    float rip = clamp(0.5 + s.y * 1.2 + s.z * 0.8, 0.0, 1.0);
    vec3 tir = mix(vec3(0.012, 0.08, 0.12), vec3(0.08, 0.19, 0.26), rip * rip);
    tir += vec3(0.6, 0.75, 0.92) * pow(surfLight(p * 0.42, t), 2.0) * 0.18 * exp(-d * 0.05);
    tir = mix(tir, vec3(0.3, 0.4, 0.52), smoothstep(0.62, 0.76, dot(rd, n)));
    col = mix(tir, wc, 1.0 - exp(-d * 0.045));
    maxd = d;
  } else {
    // looking down: open water and nothing else, no floor, no rocks: the blue simply deepens into the dark
    maxd = 30.0;
    col = mix(wc, vec3(0.0, 0.004, 0.014), smoothstep(-0.05, -0.75, rd.y) * 0.6);
  }
  col += vec3(0.55, 0.7, 0.9) * shafts(ro, rd, min(maxd, 20.0), t) * 0.11 * dim;
  float yb = max(q.y - max(uSplit, 0.0), 0.0) / hgt;
  col += vec3(0.08, 0.22, 0.32) * exp(-yb * 8.0) * 0.14;
  col += vec3(0.7, 0.86, 0.9) * (snow(q, 26.0, 0.9, t, 0.02) * 0.04 + snow(q + 400.0, 58.0, 1.6, t, 0.035) * 0.07);
  float b = bubbles(q, 34.0, t, 1.6, 1.0, 3.6, 0.84) + bubbles(q + 900.0, 96.0, t, 0.9, 2.5, 6.0, 0.94);
  col += vec3(0.8, 0.93, 0.97) * b * 0.45 * smoothstep(0.0, 12.0, q.y - uSplit);
  return col;
}

void main() {
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;   // CSS px from the top left
  float t = uTime;
  float dl = q.y - waterline(q.x, t);
  vec3 col = dl < 0.0 ? above(q, t) : under(q, t);
  col += (vec3(0.82, 0.94, 0.98) * exp(-dl * dl / 1.6) * 0.75 + vec3(0.4, 0.7, 0.8) * exp(-abs(dl) / 7.0) * 0.07) * uThread;
  col *= 1.0 - 0.3 * exp(-max(dl - 2.0, 0.0) / 9.0) * step(0.0, dl - 2.0);
  vec2 uv = gl_FragCoord.xy / uRes;
  col *= 1.0 - 0.2 * pow(length((uv - 0.5) * vec2(1.1, 0.9)), 2.4);
  col += (hash(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) * 0.006;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

// the canvas over the gallery: transparent above the water; under it, haze, light, snow and bubbles in front
const FRAG_FX = COMMON + `
uniform float uDive;
uniform float uBottom;  // CSS px from the top: the hero's foot

void main() {
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  float t = uTime, hgt = uRes.y / uScale;
  float dl = q.y - waterline(q.x, t);
  float foot = smoothstep(uBottom, uBottom - 220.0, q.y);
  if (dl < -4.0 || foot <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float wet = smoothstep(-0.5, 1.5, dl);
  float yb = max(q.y - max(uSplit, 0.0), 0.0) / hgt;
  vec3 rd = camRay(q, uHorU), ro = vec3(0.0, -uDepth, 0.0);
  // the water between the lens and the work: a blue haze that thickens with depth
  float a = (0.1 + 0.18 * uDive + 0.08 * smoothstep(0.0, 0.9, yb)) * wet;
  vec3 haze = mix(vec3(0.01, 0.09, 0.14), vec3(0.004, 0.03, 0.06), uDive) * a;
  // light in front of the work: near shafts, a caustic shimmer, close snow out of focus, a few bubbles
  float sh = shafts(ro, rd, 5.0, t);
  float cs = pow(surfLight(q / 150.0 + vec2(0.0, t * 0.02), t * 0.9), 1.6) * exp(-yb * 1.4);
  float bokeh = snow(q + 77.0, 170.0, 9.0, t, 0.025) * 0.02 + snow(q, 44.0, 1.2, t, 0.03) * 0.04;
  float b = bubbles(q + 300.0, 120.0, t, 1.1, 1.5, 4.5, 0.9);
  vec3 light = (vec3(0.5, 0.82, 0.92) * (sh * 0.1 + cs * 0.05) + vec3(0.6, 0.8, 0.86) * bokeh
    + vec3(0.78, 0.93, 0.98) * b * 0.4) * wet;
  // the waterline across the work: a bright thread and its glow
  vec3 thread = vec3(0.82, 0.94, 0.98) * exp(-dl * dl / 1.6) * 0.8 + vec3(0.4, 0.7, 0.8) * exp(-abs(dl) / 7.0) * 0.06;
  gl_FragColor = vec4((haze + light + thread) * foot, a * foot);
}`;

function program(gl, frag) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('ocean', gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('ocean', gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = new Proxy({}, { get: (c, n) => (n in c ? c[n] : (c[n] = gl.getUniformLocation(prog, n))) });
  return U;
}

// a canvas that sticks to the screen inside a holder spread over the hero
function layer(cls, opts) {
  const holder = document.createElement('div');
  holder.className = cls;
  holder.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  holder.append(canvas);
  let gl = null;
  try { gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', ...opts }); } catch { gl = null; }
  return { holder, canvas, gl };
}

const lineWave = (x, t, amp) => amp * (Math.sin(x * 0.011 + t * 0.6) * 0.55 + Math.sin(x * 0.023 - t * 0.85) * 0.3 + Math.sin(x * 0.041 + t * 1.35) * 0.15);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);

export function heroOcean(hero) {
  if (!hero) return false;
  const sea = layer('hero-ocean', { alpha: false });
  if (!sea.gl) return false;
  const U = program(sea.gl, FRAG_SEA);
  if (!U) return false;
  const fx = layer('hero-ocean-fx', { alpha: true, premultipliedAlpha: true });
  const F = fx.gl ? program(fx.gl, FRAG_FX) : null;
  if (F) fx.gl.clearColor(0, 0, 0, 0);

  // without the canvas over the gallery, a tinted layer cut to the waterline stands in for it
  const under = document.createElement('div');
  under.className = 'hero-under';
  under.setAttribute('aria-hidden', 'true');
  hero.prepend(sea.holder);
  if (F) hero.append(fx.holder); else hero.append(under);
  hero.classList.add('has-ocean');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 1023px)');
  let W = 0, VH = 0, scale = 0, fxScale = 0;
  let horRest = 0, splitRest = 0, horAt = 0, splitAt = 0, yours = false;
  let running = false, raf = 0, onScreen = true, frame = 0, slow = 0, settle = 0, lastNow = 0;
  let px = -1e4, py = -1e4, pAmp = 0;
  const t0 = performance.now() - 8000;

  // the canvases: as tall as the screen, sized to a pixel budget; the one over the gallery at half that
  function size() {
    const w = Math.round(sea.holder.clientWidth || hero.clientWidth), h = window.innerHeight;
    if (w !== W || Math.abs(h - VH) > 140 || !VH) {
      W = w; VH = h;
      sea.canvas.style.height = VH + 'px';
      fx.canvas.style.height = VH + 'px';
    }
    const budget = small.matches ? 420000 : 1000000;
    const top = Math.min(window.devicePixelRatio || 1, Math.sqrt(budget / Math.max(1, W * VH)));
    scale = scale ? Math.min(scale, top) : top;
    fxScale = Math.min(scale, 1) * 0.55;
    const fit = (c, s) => {
      const cw = Math.max(2, Math.round(W * s)), ch = Math.max(2, Math.round(VH * s));
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    };
    fit(sea.canvas, scale);
    if (F) fit(fx.canvas, fxScale);
  }

  // where the horizon and the waterline rest: the horizon a little above the brief chip, the waterline
  // across the lower part of the gallery, so the first screen already shows a strip under the sea
  function measure() {
    size();
    const r = hero.getBoundingClientRect();
    const ask = hero.querySelector('.hero-ask')?.getBoundingClientRect();
    const piece = hero.querySelector('[data-hero-product]')?.getBoundingClientRect();
    horRest = ask && ask.height ? ask.top - r.top + ask.height * 0.5 - VH * 0.035 : VH * 0.58;
    horRest = clamp(horRest, VH * 0.42, VH * 0.7);
    const pTop = piece && piece.height > 40 ? piece.top - r.top : VH * 0.78;
    splitRest = clamp(pTop + (VH - pTop) * 0.5, horRest + VH * 0.12, VH - (small.matches ? 36 : 54));
    if (yours) splitRest = VH * 1.2;
    if (!horAt) { horAt = horRest; splitAt = splitRest; }
  }

  const sun = () => { const a = Math.min(1, W / Math.max(1, VH)); const v = [-0.36 * a * (a < 1 ? 0.62 : 1), 0.26, 1]; const l = Math.hypot(...v); return v.map(c => c / l); };

  function draw(now) {
    const t = reduce ? 14 : (now - t0) / 1000;
    const dt = Math.min(0.05, (now - (lastNow || now)) / 1000); lastNow = now; frame++;
    const r = hero.getBoundingClientRect();
    const cTop = r.top > 0 ? r.top : (r.bottom < VH ? r.bottom - VH : 0);   // the canvases' top on screen
    const sunk = reduce || yours ? 0 : Math.max(0, -r.top);
    const dive = clamp(sunk / (VH * 0.9), 0, 1);
    // a new measurement (a resize, the page settling) glides the horizon and the waterline over, never jumps them
    const ease = reduce ? 1 : 1 - Math.exp(-dt * 2.5);
    horAt += (horRest - horAt) * ease; splitAt += (splitRest - splitAt) * ease;
    const split = splitAt - sunk * 1.65;
    const hor = Math.min(horAt - sunk * 0.7, split - VH * 0.05);
    const horU = Math.max(split, VH * 0.36);
    const camH = mix(2.1, 0.12, smooth(dive)), depth = mix(0.7, 4.8, smooth(dive));
    const amp = small.matches ? 4 : 6;
    pAmp *= Math.exp(-dt * 1.4);
    const cx = px, cy = py - cTop, pz = reduce ? 0 : pAmp;

    const shared = (g, u, c, s) => {
      g.viewport(0, 0, c.width, c.height);
      g.uniform2f(u.uRes, c.width, c.height);
      g.uniform1f(u.uScale, s);
      g.uniform1f(u.uTime, t);
      g.uniform1f(u.uSplit, split);
      g.uniform1f(u.uHorU, horU);
      g.uniform1f(u.uDepth, depth);
      g.uniform1f(u.uAmp, amp);
      g.uniform3f(u.uPtr, cx, cy, pz);
    };

    const g = sea.gl;
    shared(g, U, sea.canvas, scale);
    g.uniform1f(U.uHor, hor);
    g.uniform1f(U.uCamH, camH);
    g.uniform3fv(U.uSun, sun());
    g.uniform1f(U.uThread, F ? 0 : 1);
    // where the pointer's ray meets the water, for the ripples
    const pxN = (cx - W / 2) / VH, pyN = (VH / 2 - cy) / VH;
    const th = Math.atan((hor - VH / 2) / VH / 1.55);
    const ry = pyN * Math.cos(th) + 1.55 * Math.sin(th), rz = -pyN * Math.sin(th) + 1.55 * Math.cos(th);
    if (ry < -0.01) { const d = camH / -ry; g.uniform2f(U.uPtrW, pxN * d, rz * d); } else g.uniform2f(U.uPtrW, 1e4, 1e4);
    g.drawArrays(g.TRIANGLES, 0, 3);

    if (F) {
      const f = fx.gl;
      shared(f, F, fx.canvas, fxScale);
      f.uniform1f(F.uDive, dive);
      f.uniform1f(F.uBottom, r.bottom - cTop);
      f.clear(f.COLOR_BUFFER_BIT);
      f.drawArrays(f.TRIANGLES, 0, 3);
    } else if (frame % 2 === 0 || reduce) {
      // the stand-in tint, cut to the same wavy line
      const off = cTop - r.top;
      if (split + off + amp < 0) under.style.clipPath = 'none';
      else if (split + off - amp > r.height) under.style.clipPath = 'polygon(0 100%, 100% 100%, 100% 100%, 0 100%)';
      else {
        const pts = [];
        for (let x = 0; x <= W; x += small.matches ? 26 : 20) pts.push(`${(x / W * 100).toFixed(2)}% ${(split + off + lineWave(x, t, amp)).toFixed(1)}px`);
        pts.push(`100% ${(split + off + lineWave(W, t, amp)).toFixed(1)}px`);
        under.style.clipPath = `polygon(${pts.join(',')}, 100% 100%, 0% 100%)`;
      }
    }
  }

  // keep it smooth: on a slow device, draw fewer pixels
  function loop(now) {
    raf = 0;
    if (!running) return;
    // under the entrance gate nothing shows until its sea starts to rise: draw then, not before
    const gated = document.documentElement.classList.contains('intro-on') && !document.querySelector('.intro.is-rising');
    if (gated) { lastNow = 0; raf = requestAnimationFrame(loop); return; }
    const gap = lastNow ? now - lastNow : 16;
    draw(now);
    // a slow device draws fewer pixels: decided in the first few seconds, then left alone, so the picture never
    // visibly changes while someone is looking at it
    if (settle < 240) {
      settle++;
      if (gap > 26) slow++; else slow = Math.max(0, slow - 1);
      if (slow > 20 && scale > 0.45) { scale *= 0.8; slow = 0; size(); }
    }
    raf = requestAnimationFrame(loop);
  }
  function play() {
    const want = !reduce && onScreen && !document.hidden;
    if (want && !running) { running = true; lastNow = 0; raf = requestAnimationFrame(loop); }
    if (!want && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  }

  sea.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; sea.holder.hidden = true; fx.holder.hidden = true; });
  fx.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fx.holder.hidden = true; });

  measure();
  draw(performance.now());
  new ResizeObserver(() => { measure(); if (!running) draw(performance.now()); }).observe(hero);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; play(); }).observe(hero);
  document.addEventListener('visibilitychange', play);
  setInterval(() => { if (running) measure(); }, 3000);
  if (reduce) addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });

  hero.addEventListener('pointermove', e => {
    px = e.clientX - sea.holder.getBoundingClientRect().left;   // x on the canvas
    py = e.clientY;                                              // y on screen; draw() moves it onto the canvas
    pAmp = Math.min(1, pAmp + 0.25);
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { px = py = -1e4; });

  // the visitor's own page: the water lies below it and the camera stays up
  document.addEventListener('hero:hold', () => { yours = true; hero.classList.add('is-calm'); setTimeout(measure, 1200); });
  play();
  return true;
}

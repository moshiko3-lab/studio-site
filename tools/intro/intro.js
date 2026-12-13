// The entrance gate (source; bundled with three.js into site/vendor/mo-intro.js by tools/intro/build.mjs).
// The Mo.Studio mark in 3D: the M and the o are thick pieces of polished metal with bevelled edges and the
// dot a coral sphere. While the gate waits it is swept into being and then floats, leaning after the
// pointer, STUDIO spread out under it. On play (the visitor pressed one of the gate's buttons) the M sweeps
// away and back while the whole mark spins once, the o rolls, the dot jumps and lands bouncing, and
// the screen closes into the coral dot to show the page. Each beat is announced (onBeat) so sound.js can
// play to it. The geometry is the logo's own (site/logo.svg: the numbers below).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, Path, ExtrudeGeometry, SphereGeometry,
  Vector3, Plane, MeshPhysicalMaterial, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  DirectionalLight, PointLight, Box3,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// the logo's numbers (its y runs down from the arches' top at 0 to the baseline at 100)
const H = 100, w = 16, R = 34, r = R - w;
const cy = R, cx1 = R, cx2 = cx1 + 2 * R - w;
const half = R - w / 2, dy = Math.sqrt(R * R - half * half), xm = (cx1 + cx2) / 2;
const gap = w * 0.9, OX = cx2 + R + gap + R, OY = H - R;
const DR = w * 0.62, DX = OX + R + gap * 0.9 + DR, DY = H - DR;
const MIDX = (DX + DR) / 2, MIDY = H / 2;
const X = x => x - MIDX, Y = y => MIDY - y;                 // to the scene: centred, y up
const theta = Math.atan2(dy, xm - cx1);                      // where the two outer arcs meet

function mShape() {
  const s = new Shape();
  s.moveTo(X(cx1 - R), Y(H));
  s.lineTo(X(cx1 - R), Y(cy));
  s.absarc(X(cx1), Y(cy), R, Math.PI, theta, true);
  s.absarc(X(cx2), Y(cy), R, Math.PI - theta, 0, true);
  s.lineTo(X(cx2 + R), Y(H));
  s.lineTo(X(cx2 + r), Y(H));
  s.lineTo(X(cx2 + r), Y(cy));
  s.absarc(X(cx2), Y(cy), r, 0, Math.PI, false);
  s.lineTo(X(cx2 - r), Y(H));
  s.lineTo(X(cx1 + r), Y(H));
  s.lineTo(X(cx1 + r), Y(cy));
  s.absarc(X(cx1), Y(cy), r, 0, Math.PI, false);
  s.lineTo(X(cx1 - r), Y(H));
  s.closePath();
  return s;
}
function oShape() {                                           // centred on its own origin, so it can roll
  const s = new Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false);
  const hole = new Path(); hole.absarc(0, 0, R - w, 0, Math.PI * 2, true); s.holes.push(hole);
  return s;
}

const ease = {
  io: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  back: t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  bounce: t => { const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};
const span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

export function intro(root, { onBeat = () => {}, onDone = () => {} } = {}) {
  const canvas = root.querySelector('canvas');
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  const camera = new PerspectiveCamera(30, 1, 1, 4000);
  const warm = new DirectionalLight(0xffd8c8, 1.4); warm.position.set(-160, 200, 260); scene.add(warm);
  const coral = new PointLight(0xff5a3c, 12000, 900, 2); coral.position.set(220, -60, 140); scene.add(coral);

  // the sweep: a plane that keeps what lies left of it, moving across the M
  const sweep = new Plane(new Vector3(-1, 0, 0), 0);
  const metalM = new MeshPhysicalMaterial({ color: 0xf1ebe0, metalness: 1, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.12, clippingPlanes: [sweep] });
  const metalO = new MeshPhysicalMaterial({ color: 0xf1ebe0, metalness: 1, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  const dotMat = new MeshPhysicalMaterial({ color: 0xff5a3c, metalness: 0, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06 });
  const depth = w * 0.9;
  const ex = { depth, bevelEnabled: true, bevelThickness: 2.4, bevelSize: 1.8, bevelSegments: 6, curveSegments: 72 };

  const mark = new Group();
  const mGeo = new ExtrudeGeometry(mShape(), ex); mGeo.translate(0, 0, -depth / 2);
  const M = new Mesh(mGeo, metalM);
  const oGeo = new ExtrudeGeometry(oShape(), ex); oGeo.translate(0, 0, -depth / 2);
  const O = new Mesh(oGeo, metalO);
  const oRest = new Vector3(X(OX), Y(OY), 0);
  const dot = new Mesh(new SphereGeometry(DR, 48, 32), dotMat);
  const dotRest = new Vector3(X(DX), Y(DY), 0);
  mark.add(M, O, dot);
  scene.add(mark);
  const mBox = new Box3().setFromObject(M);
  const sweepAt = s => { sweep.constant = mBox.min.x - 4 + (mBox.max.x - mBox.min.x + 12) * s; };

  const word = root.querySelector('.intro__word');
  const size = () => {
    const width = root.clientWidth, height = root.clientHeight;
    renderer.setSize(width, height, false); camera.aspect = width / height;
    // the mark's share of the screen's width, kept low enough that mark, word and buttons fit the height
    const across = DX + DR, share = Math.min(width < 640 ? 0.7 : 0.36, (height * 0.42 / 138) * across / width);
    // the camera sits level with the middle of mark and word together (the word hangs 22 units under the mark)
    camera.position.set(0, -19, (across / share) / (2 * Math.tan((camera.fov * Math.PI / 180) / 2) * camera.aspect));
    camera.updateProjectionMatrix();
    root.style.setProperty('--u', (width * share / across).toFixed(3) + 'px');   // one logo unit on screen
  };
  size(); addEventListener('resize', size);

  let px = 0, py = 0, lx = 0, ly = 0;
  const move = e => { px = (e.clientX / innerWidth - 0.5) * 2; py = (e.clientY / innerHeight - 0.5) * 2; };
  addEventListener('pointermove', move, { passive: true });

  const t0 = performance.now();
  let raf = 0, finished = false, leaving = false, playAt = 0;
  const fired = new Set();
  const beat = (key, at, t, kind, extra) => { if (t >= at && !fired.has(key)) { fired.add(key); onBeat(kind, extra); } };
  // the dot's landings in the bounce curve (as shares of the fall)
  const LAND = [1 / 2.75, 2 / 2.75, 2.5 / 2.75, 1];

  function frame(now) {
    const t = (now - t0) / 1000;
    lx += (px - lx) * 0.06; ly += (py - ly) * 0.06;
    if (!playAt) {
      // the gate: the mark arrives (swept in, the o rolls in, the dot drops) and then floats
      sweepAt(ease.io(span(t, 0.15, 1.3)));
      const o = ease.back(span(t, 0.8, 1.7));
      O.visible = t > 0.8;
      O.position.set(oRest.x + (1 - o) * 120, oRest.y, 0); O.rotation.set(0, (1 - o) * 0.9, (1 - o) * -Math.PI * 1.6);
      const d = span(t, 1.5, 2.2);
      dot.visible = d > 0; dot.position.set(dotRest.x, dotRest.y + (1 - ease.bounce(d)) * 90, 0);
      const turn = ease.out(span(t, 0, 2.4));
      mark.rotation.y = -0.85 * (1 - turn) + lx * 0.22 * turn;
      mark.rotation.x = 0.32 * (1 - turn) + ly * 0.12 * turn;
      mark.position.y = 8 * (1 - turn) + Math.sin(t * 1.4) * 2.2 * turn;
      coral.position.x = 220 * Math.cos(t * 0.6); coral.position.y = -60 + 40 * Math.sin(t * 0.8);
      if (word && t > 2) word.classList.add('is-in');
    } else {
      const p = (now - playAt) / 1000;
      beat('whoosh', 0, p, 'whoosh');
      // the M sweeps away to the left and back in while the whole mark spins once
      sweepAt(p < 0.4 ? 1 - ease.io(span(p, 0, 0.4)) : ease.io(span(p, 0.45, 1.25)));
      const spin = ease.io(span(p, 0, 1.6));
      mark.rotation.y = lx * 0.22 * (1 - spin) + spin * Math.PI * 2;
      mark.rotation.x = ly * 0.12 * (1 - spin);
      mark.position.y = Math.sin(p * 3) * 3 * (1 - spin);
      O.position.copy(oRest); O.rotation.set(0, 0, -Math.PI * 4 * ease.io(span(p, 0.2, 1.5)));
      // the dot jumps, hangs, and lands bouncing: a note on each landing
      const up = ease.out(span(p, 0.1, 0.6)), fall = span(p, 1.35, 2.05);
      dot.position.set(dotRest.x, dotRest.y + (fall > 0 ? (1 - ease.bounce(fall)) * 130 : up * 130), 0);
      LAND.forEach((l, i) => beat('land' + i, 1.35 + 0.7 * l, p, 'land', i));
      beat('boom', 1.6, p, 'boom');
      coral.position.x = 220 - 440 * ease.io(span(p, 0, 2.4));
      if (word) word.classList.add('is-in');
      if (!leaving && p >= 2.75) exit();
    }
    renderer.render(scene, camera);
    if (!finished) raf = requestAnimationFrame(frame);
  }

  // the screen closes into the coral dot, where the page shows through
  function exit() {
    if (leaving || finished) return; leaving = true;
    const v = dotRest.clone(); mark.localToWorld(v); v.project(camera);
    root.style.setProperty('--ix', ((v.x + 1) / 2 * 100).toFixed(2) + '%');
    root.style.setProperty('--iy', ((1 - v.y) / 2 * 100).toFixed(2) + '%');
    root.classList.add('is-leaving');
    onBeat('close');
    setTimeout(finish, 820);
  }
  function finish() {
    if (finished) return; finished = true;
    cancelAnimationFrame(raf);
    removeEventListener('resize', size); removeEventListener('pointermove', move);
    mGeo.dispose(); oGeo.dispose(); dot.geometry.dispose();
    metalM.dispose(); metalO.dispose(); dotMat.dispose(); env.dispose(); pmrem.dispose();
    renderer.dispose(); renderer.forceContextLoss?.();
    onDone();
  }
  O.visible = false; dot.visible = false; sweepAt(0);
  root.classList.add('is-3d');
  raf = requestAnimationFrame(frame);
  return { play() { if (!playAt) playAt = performance.now(); }, skip: exit };
}

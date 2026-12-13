// The studio's sound, made in the browser with Web Audio: no audio files, so nothing to license or load.
// Off until the visitor presses the switch in the header (browsers refuse sound before a gesture anyway);
// the choice is kept for the next visit, and a kept "on" waits for the first press anywhere to start.
//   - the bed: a slow warm chord loop (four chords, eight seconds each) through a soft low-pass, very quiet,
//     with a high bell note now and then from the same scale, the studio's "magic" sparkle
//   - the touches: a soft tick when the pointer reaches something that can be pressed, a short pluck on press
//   - the entrance's beats (studio.js passes them on from the 3D gate): a whoosh as the mark spins, a bell
//     note on each landing of the dot, a low boom when it settles (the bed starts there), a shimmer at the close
// sound() returns { set(on, { bed }), beat(kind, i) }, or null where the browser has no Web Audio.
const KEY = 'mo-sound';
const CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]];   // Cmaj7, Am7, Fmaj7, G6 (MIDI)
const BELLS = [72, 74, 76, 79, 81, 84];                                                       // C major pentatonic, high
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export function sound() {
  const button = document.querySelector('[data-sound]');
  if (!button || !(window.AudioContext || window.webkitAudioContext)) { button?.remove(); return null; }
  let ctx = null, master = null, bedGain = null, fxGain = null, timer = 0, bellTimer = 0, step = 0, on = false, noise = null;

  function graph() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.4; lp.connect(master);
    // a short, soft room: two feedback delays a little apart, so the chords breathe without a reverb file
    const wet = ctx.createGain(); wet.gain.value = 0.32; wet.connect(master);
    for (const t of [0.19, 0.27]) {
      const d = ctx.createDelay(1); d.delayTime.value = t; const fb = ctx.createGain(); fb.gain.value = 0.38;
      const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2200;
      lp.connect(d); d.connect(tone); tone.connect(fb); fb.connect(d); tone.connect(wet);
    }
    bedGain = ctx.createGain(); bedGain.gain.value = 0.05; bedGain.connect(lp);
    fxGain = ctx.createGain(); fxGain.gain.value = 0.11; fxGain.connect(master);
  }

  function voice(freq, at, len, gain, type = 'sine', dest = bedGain, detune = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + (dest === fxGain ? 0.005 : Math.min(2.2, len * 0.3)));
    g.gain.setTargetAtTime(0, at + len * 0.62, len * 0.18);
    o.connect(g); g.connect(dest); o.start(at); o.stop(at + len + 1.5);
  }

  function chord() {
    const at = ctx.currentTime + 0.05, notes = CHORDS[step++ % CHORDS.length];
    notes.forEach((m, i) => { voice(hz(m), at + i * 0.09, 9, 0.22, 'triangle', bedGain, -6); voice(hz(m), at + i * 0.09, 9, 0.16, 'sine', bedGain, 7); });
    voice(hz(notes[0] - 12), at, 9, 0.28, 'sine');
  }

  function bell() {
    const at = ctx.currentTime + 0.02, m = BELLS[Math.floor(Math.random() * BELLS.length)];
    voice(hz(m), at, 2.4, 0.06, 'sine', bedGain); voice(hz(m) * 2.01, at, 1.6, 0.02, 'sine', bedGain);
    bellTimer = setTimeout(bell, 3500 + Math.random() * 6000);
  }

  function touch(kind) {
    if (!on || !ctx || ctx.state !== 'running') return;
    const at = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    if (kind === 'tick') { o.type = 'sine'; o.frequency.setValueAtTime(1900, at); o.frequency.exponentialRampToValueAtTime(1300, at + 0.04); }
    else { o.type = 'triangle'; o.frequency.setValueAtTime(880, at); o.frequency.exponentialRampToValueAtTime(440, at + 0.12); }
    const peak = kind === 'tick' ? 0.08 : 0.32, len = kind === 'tick' ? 0.05 : 0.22;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(fxGain); o.start(at); o.stop(at + len + 0.05);
  }

  function bed() { if (!timer && on) { chord(); timer = setInterval(chord, 8000); bellTimer = setTimeout(bell, 2500); } }

  function start(withBed = true) {
    if (!ctx) graph();
    return ctx.resume().then(() => {
      if (!on) return;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(1, ctx.currentTime, withBed ? 0.6 : 0.02);
      if (withBed) bed();
    });
  }

  // the entrance's beats
  function noiseBuffer() {
    if (noise) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  function beat(kind, i = 0) {
    if (!on || !ctx || ctx.state !== 'running') return;
    const at = ctx.currentTime;
    if (kind === 'whoosh') {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(260, at); bp.frequency.exponentialRampToValueAtTime(3200, at + 0.9); bp.frequency.exponentialRampToValueAtTime(900, at + 1.4);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.5, at + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.45);
      src.connect(bp); bp.connect(g); g.connect(fxGain); src.start(at); src.stop(at + 1.5);
    } else if (kind === 'land') {
      const m = [84, 79, 76, 72][i] || 72, peak = [0.5, 0.36, 0.26, 0.2][i] || 0.2;
      voice(hz(m), at, 1.8, peak, 'sine', fxGain); voice(hz(m) * 2.01, at, 1.1, peak * 0.25, 'sine', fxGain);
    } else if (kind === 'boom') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(70, at); o.frequency.exponentialRampToValueAtTime(38, at + 1.4);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.9, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.8);
      o.connect(g); g.connect(fxGain); o.start(at); o.stop(at + 1.9);
      bed();
    } else if (kind === 'close') {
      [76, 79, 84, 88].forEach((m, k) => voice(hz(m), at + k * 0.07, 1.4, 0.12, 'triangle', fxGain));
    }
  }

  function stop() {
    clearInterval(timer); clearTimeout(bellTimer); timer = 0;
    if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => !on && ctx.suspend(), 1200); }
  }

  function set(next, { save = true, withBed = true } = {}) {
    on = next;
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? button.dataset.on : button.dataset.off);
    button.classList.toggle('is-on', on);
    if (save) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* private mode: not kept */ } }
    return on ? start(withBed) : (stop(), Promise.resolve());
  }

  button.addEventListener('click', () => { set(!on); if (on) setTimeout(() => touch('pluck'), 120); });

  // a kept "on": shown as on, and the sound starts at the first press anywhere on the page
  let kept = false; try { kept = localStorage.getItem(KEY) === 'on'; } catch (e) { /* no storage */ }
  // (not under the entrance gate: there the visitor chooses again, and the gate's button turns it on)
  if (kept && !document.documentElement.classList.contains('intro-on')) {
    on = true; button.setAttribute('aria-pressed', 'true'); button.setAttribute('aria-label', button.dataset.on); button.classList.add('is-on');
    const first = e => { if (button.contains(e.target)) return; removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); if (on) start(); };
    addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
  }

  // the touches, on anything that can be pressed; a tick at most every 70ms
  const pressable = 'a, button, [role="button"], input[type="submit"], label.chip, summary';
  let last = 0, over = null;
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const t = e.target.closest?.(pressable); if (!t || t === over) return; over = t;
    const now = performance.now(); if (now - last < 70) return; last = now; touch('tick');
  });
  document.addEventListener('pointerout', e => { if (over && !over.contains(e.relatedTarget)) over = null; });
  document.addEventListener('pointerdown', e => { if (e.target.closest?.(pressable) && !button.contains(e.target)) touch('pluck'); });
  // a hidden tab goes quiet and comes back when it is shown again
  document.addEventListener('visibilitychange', () => { if (!ctx || !on) return; document.hidden ? ctx.suspend() : ctx.resume(); });
  return { set, beat, get on() { return on; } };
}

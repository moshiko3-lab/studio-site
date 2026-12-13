// The studio's chrome, on every page: the sound switch in the header (sound.js), the header's glass, and on the
// home page the entrance gate.
import { sound } from './sound.js';
import { crash } from './wave.js';

// The entrance gate: shown once a session when the head's script set html.intro-on (it leaves it off for a
// visitor who asks for less motion, saves data or has seen it in this tab). The logo fills with light as the page
// loads (render.py GATE_LOADER); when it is full a wave crashes over the screen (wave.js), the gate is taken
// away under the water, and the home page is there as it drains. The sound is one press away on the gate; with
// it on, the wave is heard. "Skip" and Esc fade the gate out at once.
function gate(snd) {
  const html = document.documentElement, root = document.querySelector('[data-intro]');
  if (!html.classList.contains('intro-on') || !root) { root?.remove(); return; }
  html.classList.add('gate-ready');
  const behind = [...document.querySelectorAll('body > :not([data-intro], script)')];
  behind.forEach(el => { el.inert = true; });
  const buttons = [...root.querySelectorAll('[data-gate]')];
  const loud = root.querySelector('[data-gate="sound"]');
  let closed = false, going = false;

  const done = () => {
    if (closed) return; closed = true;
    try { sessionStorage.setItem('mo-intro', '1'); } catch (e) { /* not kept */ }
    behind.forEach(el => { el.inert = false; });
    html.classList.remove('intro-on', 'gate-ready');
    root.remove();
  };
  const fade = () => {
    if (going) return; going = true;
    root.classList.add('is-leaving', 'is-fading');
    setTimeout(done, 650);
  };
  const wave = () => {
    if (going) return; going = true;
    root.classList.add('is-going');
    if (snd?.on) snd.crash?.();
    try { crash({ onCover: done }); } catch (e) { fade(); }
  };

  if (!snd) loud?.remove();
  loud?.addEventListener('click', () => {
    const on = loud.getAttribute('aria-pressed') !== 'true';
    snd.set(on);
    loud.setAttribute('aria-pressed', String(on));
    root.classList.toggle('is-loud', on);
  });
  root.querySelector('[data-gate="skip"]')?.addEventListener('click', fade);
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); fade(); }
    if (e.key === 'Tab') {                  // keep the keyboard inside the gate
      const live = buttons.filter(b => b.isConnected), i = live.indexOf(document.activeElement), n = live.length;
      if (!n) return;
      e.preventDefault(); live[(i + (e.shiftKey ? n - 1 : 1)) % n]?.focus();
    }
  });
  buttons.find(b => b.isConnected)?.focus({ preventScroll: true, focusVisible: false });

  // the loader is inline: claim it, and let the wave come a beat after the logo is full and glowing
  const L = window.__moGate;
  L?.claim();
  (L ? L.whenFull : cb => cb())(() => setTimeout(wave, 450));
}

// html.nav-solid once the page has moved off its top (the header gets its glass, studio.css), html.nav-away while
// it scrolls down past the first screen's head (the header steps up out of the way), off again on the way up
function navGlass() {
  const html = document.documentElement;
  let last = Math.max(0, scrollY), queued = false;
  const run = () => {
    queued = false;
    const y = Math.max(0, scrollY), d = y - last;
    html.classList.toggle('nav-solid', y > 8);
    if (y < 120 || d < -6) html.classList.remove('nav-away');
    else if (d > 6 && !document.body.classList.contains('nav-locked')) html.classList.add('nav-away');
    if (Math.abs(d) > 6 || y < 120) last = y;
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(run); } }, { passive: true });
  run();
}

try { navGlass(); } catch (e) { console.warn('studio: header', e); }
let snd = null;
try { snd = sound(); } catch (e) { console.warn('studio: sound', e); }
try { gate(snd); } catch (e) { console.warn('studio: gate', e); document.documentElement.classList.remove('intro-on', 'gate-ready'); }

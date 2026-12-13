// The studio's chrome, on every page: the sound switch in the header (sound.js), and the header's glass.
import { sound } from './sound.js';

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
try { sound(); } catch (e) { console.warn('studio: sound', e); }

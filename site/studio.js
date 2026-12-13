// The studio's chrome, on every page: the sound switch (sound.js), the small corner label that names the
// section on screen (decoration: aria-hidden), and on the home page the entrance gate.
import { sound } from './sound.js';

// The entrance gate: shown once a session when the head's script set html.intro-on (it leaves it off for
// reduced motion, data saving and automated browsers). The page behind is inert until the visitor goes in.
// "With sound" turns the sound on (a press is what lets a browser play it) and the beats of the 3D
// animation (vendor/mo-intro.js) are heard; "without sound" and Esc play it silent. Without WebGL, or if the
// module does not load, the flat logo stands in and the gate fades away.
function gate(snd) {
  const html = document.documentElement, root = document.querySelector('[data-intro]');
  if (!html.classList.contains('intro-on') || !root) { root?.remove(); return; }
  html.classList.add('gate-ready');
  const behind = [...document.querySelectorAll('body > :not([data-intro], script)')];
  behind.forEach(el => { el.inert = true; });
  const buttons = [...root.querySelectorAll('[data-gate]')];
  let handle = null, chosen = false, closed = false;

  const done = () => {
    if (closed) return; closed = true;
    try { sessionStorage.setItem('mo-intro', '1'); } catch (e) { /* not kept */ }
    behind.forEach(el => { el.inert = false; });
    html.classList.remove('intro-on', 'gate-ready');
    root.remove();
  };
  const fade = () => {                       // the way in without the 3D animation
    if (root.classList.contains('is-fading')) return;
    if (snd?.on) snd.set(true, { save: false });   // the bed, which the boom would have started
    root.classList.add('is-fading'); setTimeout(done, 700);
  };
  const flat = () => {                       // no 3D: the flat lockup stands in
    if (handle) return;
    root.classList.add('is-flat');
    root.querySelector('.intro__word')?.classList.add('is-in');
    if (chosen) fade();
  };
  const go = async kind => {
    if (chosen) return; chosen = true;
    root.classList.add('is-going');
    if (snd) {
      const on = snd.set(kind === 'sound', { withBed: false });
      // the first beat is a whoosh at once, so wait (briefly) for the audio to be running
      await Promise.race([on, new Promise(r => setTimeout(r, 400))]).catch(() => {});
    }
    if (handle) handle.play();
    else if (root.classList.contains('is-flat')) fade();
    // else the module is still on its way: it plays as soon as it comes
  };
  buttons.forEach(b => b.addEventListener('click', () => go(b.dataset.gate)));
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); go('quiet'); }
    if (e.key === 'Tab') {                  // keep the keyboard inside the gate
      const i = buttons.indexOf(document.activeElement), n = buttons.length;
      e.preventDefault(); buttons[(i + (e.shiftKey ? n - 1 : 1)) % n].focus();
    }
  });
  buttons[0]?.focus({ preventScroll: true });

  const late = setTimeout(flat, 6000);       // the module never came
  import('./vendor/mo-intro.js')
    .then(({ intro }) => {
      if (root.classList.contains('is-fading')) return;
      handle = intro(root, { onBeat: (k, i) => snd?.beat(k, i), onDone: done });
      clearTimeout(late);
      if (!handle) return flat();
      root.classList.remove('is-flat');
      if (chosen) handle.play();
    })
    .catch(e => { console.warn('studio: intro', e); clearTimeout(late); flat(); });
}


function sectionTag() {
  if (!matchMedia('(min-width: 1024px)').matches) return;
  const sections = [...document.querySelectorAll('main > section')].filter(s => s.querySelector('h1, h2'));
  if (sections.length < 2) return;
  const tag = document.createElement('p'); tag.className = 'corner-tag'; tag.setAttribute('aria-hidden', 'true');
  document.body.append(tag);
  const name = s => (s.querySelector('h1, h2').textContent || '').trim().replace(/\s+/g, ' ');
  const show = i => { const n = String(i).padStart(2, '0'); tag.textContent = i ? `(${n}) ${name(sections[i])}` : name(sections[0]); tag.classList.add('is-on'); };
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) show(sections.indexOf(e.target)); }, { rootMargin: '-45% 0px -45% 0px' });
  sections.forEach(s => io.observe(s));
}

let snd = null;
try { snd = sound(); } catch (e) { console.warn('studio: sound', e); }
try { gate(snd); } catch (e) { console.warn('studio: gate', e); document.documentElement.classList.remove('intro-on'); }
try { sectionTag(); } catch (e) { console.warn('studio: tag', e); }

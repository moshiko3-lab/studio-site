// A gallery piece's own page (#wall): a click on a tile opens <dialog data-dossier> with that piece's sheet
// (render.py: <template data-dossier-item="ID">, in the baked wall's order), fading in over everything.
// Escape, the close button or a click past the sheet closes it and gives the focus back; the arrow buttons
// and the arrow keys go to the neighbouring piece; "try a preview" closes it and takes the visitor to the
// hero's box. A browser without <dialog> keeps the gallery as it was.
export function dossier(section) {
  const dlg = section?.querySelector('dialog[data-dossier]');
  if (!dlg || typeof dlg.showModal !== 'function') return null;
  const body = dlg.querySelector('[data-dossier-body]');
  const items = [...dlg.querySelectorAll('template[data-dossier-item]')];
  const ids = items.map(t => t.dataset.dossierItem);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rtl = document.documentElement.dir === 'rtl';
  const FADE = 420;
  let at = -1, back = null, closing = 0, swapping = 0;

  function fill(i) {
    at = (i + ids.length) % ids.length;
    body.replaceChildren(items[at].content.cloneNode(true));
    dlg.scrollTop = 0;
  }

  function open(id, from) {
    const i = ids.indexOf(id);
    if (i < 0) return false;
    clearTimeout(closing);
    fill(i);
    if (!dlg.open) {
      back = from || document.activeElement;
      dlg.showModal();
      document.documentElement.classList.add('dossier-open');
      // two frames: the dialog is drawn at nothing before it fades up
      requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-in')));
    }
    return true;
  }

  function shut(then) {
    if (!dlg.open) return;
    dlg.classList.remove('is-in');
    clearTimeout(closing);
    closing = setTimeout(() => {
      dlg.close();
      document.documentElement.classList.remove('dossier-open');
      if (then) then(); else back?.focus?.({ preventScroll: true });
    }, reduce.matches ? 0 : FADE);
  }

  // the next piece: the sheet dips and comes back with the new one
  function step(d) {
    if (at < 0) return;
    clearTimeout(swapping);
    if (reduce.matches) { fill(at + d); return; }
    body.classList.add('is-swap');
    swapping = setTimeout(() => { fill(at + d); body.classList.remove('is-swap'); }, 180);
  }

  dlg.addEventListener('cancel', e => { e.preventDefault(); shut(); });   // Escape
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target === body) { shut(); return; }
    if (e.target.closest('[data-dossier-close]')) { shut(); return; }
    const s = e.target.closest('[data-dossier-step]');
    if (s) { step(Number(s.dataset.dossierStep)); return; }
    if (e.target.closest('[data-dossier-try]')) {
      e.preventDefault();
      document.dispatchEvent(new Event('gallery:leave'));
      shut(() => {
        const field = document.getElementById('hero-try');
        if (!field) return;
        const nav = document.querySelector('.nav, header')?.offsetHeight || 0;
        scrollTo({ top: Math.max(0, field.getBoundingClientRect().top + scrollY - nav - 120), behavior: reduce.matches ? 'auto' : 'smooth' });
        field.focus({ preventScroll: true });
      });
    }
  });
  dlg.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select')) return;
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight', bwd = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === fwd) { e.preventDefault(); step(1); }
    if (e.key === bwd) { e.preventDefault(); step(-1); }
  });

  return { open, ids, get isOpen() { return dlg.open; } };
}

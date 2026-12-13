// The live preview (plan task 5.4), on the first screen and in the preview section. One sentence about the
// business in the hero's box, or a request in the preview section's, becomes a page drawn from the product
// templates. Claude writes its words and picks its look (brief.js): on the public site through the server
// function (POST <functions>/preview), on claude.ai through the artifact's own `sample` capability, on the
// viewer's Claude account, after they allow it once. With neither, or when the AI fails, declines, is busy
// (429) or the function takes over 20 seconds, the basic preview answers in the browser from the templates.
//
// The hero's gallery stops (app.js listens for 'hero:hold'), the visitor's words write themselves into its
// bar, and their product builds in the front frame as four screens, one after another (reel.js). The preview
// section's phone and desktop show its first page, so it is there when they scroll down. Under reduced motion
// it appears without the build.
import { renderPreview, basicPreview, sanitize } from './preview.js';
import { previewPrompt, partialHeadline } from './brief.js';
import { playScreens } from './reel.js';

const WAIT = 20000;      // the AI's answer, at most
const BUILD = 1350;      // the least time the status lines show, so the build reads as one even beat
// the answers from `sample` that mean it will not work in this view: the basic preview from then on
const SAMPLE_OFF = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];

export function live(site) {
  const T = site.text?.preview || {};
  const L = site.limits || { preview_min_chars: 3, preview_max_chars: 300 };
  const fill = s => String(s || '').replace('{preview_min}', L.preview_min_chars).replace('{preview_max}', L.preview_max_chars)
    .replace('{previews_per_hour}', L.previews_per_hour);
  const opts = {
    iconHref: site.iconSprite, icons: site.icons, lang: site.lang, basic: site.basic, basicIcons: site.basicIcons,
    typeNames: site.text?.types, photos: site.photos, photoDir: site.photoDir, photoSizes: site.photoSizes,
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = () => (reduce.matches ? null : window.gsap);
  const stage = document.querySelector('[data-hero-stage]');
  const section = {
    status: document.querySelector('[data-preview-status]'),
    actions: document.querySelector('[data-preview-actions]'),
    phone: document.querySelector('.pv-phone'),
    desk: document.querySelector('.pv-desk'),
  };
  let busy = false;
  let screens = null;     // the hero's screens on show (reel.js), stopped for another wording
  // each kind of business's own words for the basic preview (name, headline, services, offer), fetched once,
  // when a visitor first reaches a box; without them the basic preview stays general
  let kinds;
  const loadKinds = () => (kinds ||= site.previewKinds
    ? fetch(site.previewKinds).then(r => (r.ok ? r.json() : null)).catch(() => null)
    : Promise.resolve(null));

  // claude.ai: the viewer's runtime gives the artifact a way to ask Claude (null anywhere else, at once where
  // there is no runtime, within seconds where the host is not a Claude viewer)
  let sampler = null, sampleOff = false;
  const sampleReady = typeof window.claude?.use === 'function'
    ? Promise.resolve(window.claude.use('sample')).then(s => (sampler = typeof s?.json === 'function' ? s : null), () => null)
    : Promise.resolve(null);
  const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);

  async function viaSample(text, basic) {
    const s = sampler || await within(sampleReady, 4000);
    if (!s || sampleOff) return null;
    try {
      const data = await s.json(previewPrompt({ text, lang: site.lang, photos: site.photos, icons: site.icons }), {
        modelTier: 'default',
        // the headline comes up on the desk's screen as Claude writes it
        onText: ({ text: reply }) => {
          const line = partialHeadline(reply);
          if (line) document.dispatchEvent(new CustomEvent('hero:writing', { detail: line }));
        },
      });
      return data && typeof data === 'object' && !Array.isArray(data) ? { data, basic: false } : basic({ failed: true });
    } catch (e) {
      if (SAMPLE_OFF.includes(e?.code)) sampleOff = true;
      // a viewer who said no to Claude gets the basic preview without a note about the AI being away
      return basic({ failed: e?.code !== 'not_granted' });
    }
  }

  async function answer(text) {
    const basic = async extra => ({ data: basicPreview(text, site.lang, { ...opts, kinds: await loadKinds() }), basic: true, ...extra });
    if (!site.functionsUrl) return (await viaSample(text, basic)) || basic();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), WAIT);
    try {
      const r = await fetch(`${String(site.functionsUrl).replace(/\/$/, '')}/preview`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, lang: site.lang }), signal: ctl.signal,
      });
      if (!r.ok) return basic({ limit: r.status === 429, failed: true });
      return { data: await r.json(), basic: false };
    } catch {
      return basic({ failed: true });
    } finally {
      clearTimeout(timer);
    }
  }

  // the status lines turn while the page is made; resolves once at least BUILD ms have passed
  function statuses(out) {
    const lines = T.statuses || [];
    let i = 0;
    const show = () => { if (out && lines.length) out.textContent = lines[Math.min(i++, lines.length - 1)]; };
    show();
    const timer = setInterval(show, BUILD / Math.max(lines.length, 1));
    return { min: new Promise(r => setTimeout(r, BUILD)), stop: () => clearInterval(timer) };
  }

  // the visitor's words write themselves into the hero's bar, the way the gallery's requests do
  function write(text) {
    const ask = stage?.querySelector('.hero-ask');
    const brief = stage?.querySelector('[data-hero-brief]');
    if (!brief) return;
    const g = gsap();
    if (!g) { brief.textContent = text; return; }
    const n = { v: 0 };
    ask?.classList.add('is-typing');
    g.to(n, { v: text.length, duration: Math.min(1.1, .3 + text.length * .015), ease: 'none',
      onUpdate: () => { brief.textContent = text.slice(0, Math.round(n.v)); },
      onComplete: () => { ask?.classList.remove('is-typing'); ask?.classList.add('is-thinking'); } });
  }

  // the page builds: the frame pops up to the front, then its parts one after another, top to foot
  function build(mount) {
    const root = mount?.firstElementChild;
    const g = gsap();
    if (!root || !g) return;
    const parts = root.querySelectorAll(':scope > *, :scope > * > *');
    g.fromTo(root, { autoAlpha: 0, y: 46, scale: .82 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1.05, ease: 'back.out(1.25)', clearProps: 'transform,opacity,visibility' });
    g.from(parts, { autoAlpha: 0, y: 18, duration: .8, ease: 'expo.out', stagger: .045, delay: .12, clearProps: 'transform,opacity,visibility' });
  }

  // under the visitor's page: what it is, the real one ordered on WhatsApp with their words in the message,
  // and another wording, which takes them back to the box
  function yours(text, note) {
    const row = stage?.querySelector('[data-hero-yours]');
    if (!row) return;
    const wa = site.text?.wa || {};
    const message = `${wa.generic || ''}${(wa.from_preview || '').replace('{prompt}', text)}`;
    const order = row.querySelector('[data-yours-order]');
    if (order && site.whatsapp) order.href = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
    row.querySelector('[data-yours-note]').textContent = note;
    const first = row.hidden;
    row.hidden = false;
    const g = gsap();
    if (first && g) g.from(row, { autoAlpha: 0, y: 14, duration: .9, ease: 'expo.out', delay: .5, clearProps: 'transform,opacity,visibility' });
  }

  async function run(form) {
    const field = form.querySelector('[name="text"]');
    const error = form.querySelector('.field__error');
    const text = field.value.trim();
    const wrong = text.length < L.preview_min_chars ? T.too_short : text.length > L.preview_max_chars ? T.too_long : '';
    if (wrong) {
      error.textContent = fill(wrong);
      error.hidden = false;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    error.hidden = true;
    field.removeAttribute('aria-invalid');
    if (busy) return;
    busy = true;
    const fromHero = form.matches('[data-try-form]');
    const out = fromHero ? form.querySelector('[data-try-status]') : section.status;
    // the hero's own line stays for screen readers: on screen, the bar's light and the row under the page say it
    if (fromHero && stage) out?.classList.add('sr-only');
    if (section.actions) section.actions.hidden = true;
    const centre = stage?.querySelector('[data-hero-product]');
    if (fromHero && stage) {
      // another wording: the last page goes, so the man at the desk is back at work on the new one
      if (screens || centre?.firstElementChild) {
        screens?.stop();
        screens = null;
        centre?.replaceChildren();
        const row = stage.querySelector('[data-hero-yours]');
        if (row) row.hidden = true;
      }
      document.dispatchEvent(new Event('hero:hold'));
      // the stage comes up under the bar if its foot is past the screen, so the page builds where they look
      const nav = document.querySelector('.nav, header')?.offsetHeight || 0;
      const r = stage.getBoundingClientRect();
      if (r.bottom > innerHeight) scrollTo({ top: r.top + scrollY - nav - 12, behavior: reduce.matches ? 'auto' : 'smooth' });
      write(text);
    }
    const shown = statuses(out);
    const [result] = await Promise.all([answer(text), shown.min]);
    shown.stop();
    // ready: the man leans back and the screen's light swells (desk.js), then the page comes up in front
    if (fromHero && centre) {
      document.dispatchEvent(new Event('hero:ready'));
      if (!reduce.matches) await new Promise(r => setTimeout(r, 650));
    }

    try {
      if (fromHero && centre) {
        const safe = sanitize(result.data, opts);
        stage.querySelector('.hero-ask')?.classList.remove('is-thinking', 'is-typing');
        screens = playScreens({ safe, opts, mount: centre, ui: stage.querySelector('[data-hero-reel]'), T: T.reel || {},
          names: T.screens?.[safe.type] || [], gsap: window.gsap, reduce: reduce.matches,
          rtl: (document.documentElement.dir || document.dir) === 'rtl' });
        // the frame has grown by now (.is-yours): it comes up under the bar with its tabs, so the build is in view
        const nav = document.querySelector('.nav, header')?.offsetHeight || 0;
        const top = centre.getBoundingClientRect().top;
        const foot = (stage.querySelector('[data-hero-reel]') || centre).getBoundingClientRect().bottom;
        if (top < nav || foot > innerHeight) scrollTo({ top: top + scrollY - nav - 16, behavior: reduce.matches ? 'auto' : 'smooth' });
      }
      for (const mount of [section.phone, section.desk]) if (mount) renderPreview(result.data, mount, opts);
      if (!fromHero) build(section.desk);
    } catch {
      // a type with no template: sanitize() falls back to the landing page, so this is a broken page only
      busy = false;
      return;
    }
    const note = result.limit ? T.limit : result.failed ? T.basic : '';
    if (out) out.textContent = [fromHero ? T.done : T.result_label, fill(note)].filter(Boolean).join(' ');
    if (fromHero) yours(text, [T.done, fill(note)].filter(Boolean).join(' '));
    // the order wizard takes the service and their words from here (order.js)
    if (fromHero) document.dispatchEvent(new CustomEvent('preview:done', { detail: { text, type: result.data?.type } }));
    if (!fromHero && section.actions) section.actions.hidden = false;
    busy = false;
  }

  for (const form of document.querySelectorAll('[data-try-form], [data-preview-form]')) {
    const field = form.querySelector('[name="text"]');
    const error = form.querySelector('.field__error');
    if (!field || !error) continue;
    form.addEventListener('submit', e => { e.preventDefault(); run(form); });
    form.addEventListener('focusin', loadKinds, { once: true });
    field.addEventListener('input', () => {
      if (error.hidden) return;
      error.hidden = true;
      field.removeAttribute('aria-invalid');
    });
    // a request in the textarea goes with Enter; Shift+Enter is a new line
    if (field.tagName === 'TEXTAREA') field.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
    });
  }
  stage?.querySelector('[data-yours-again]')?.addEventListener('click', () => {
    const field = document.getElementById('hero-try');
    if (!field) return;
    const nav = document.querySelector('.nav, header')?.offsetHeight || 0;
    const top = field.getBoundingClientRect().top + scrollY - nav - 120;
    scrollTo({ top: Math.max(0, top), behavior: reduce.matches ? 'auto' : 'smooth' });
    field.focus({ preventScroll: true });
    field.select();
  });
  section.actions?.querySelector('[data-preview-retry]')?.addEventListener('click', () => {
    const field = document.getElementById('pv-input');
    field?.focus();
    field?.select();
  });
}

// The loud layer (fx.css holds its looks): the scroll line at the top, and cards that lean with the speed
// of the scroll. The process (#process) is process.js. One scroll scene comes from a 21st.dev library
// component, rebuilt here without React: the zoom (Zoom Parallax). The desk (#wall) is gallery.js.
//
// It needs GSAP and its ScrollTrigger plugin (vendor/). Under reduced motion, or
// without them, nothing here runs.

const gsap = window.gsap;
const ST = window.ScrollTrigger;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const html = document.documentElement;
const rtl = html.dir === 'rtl';

/** The scroll's speed in px/s, used by the lean; eased back to zero between scrolls. */
const speed = { v: 0 };

function scrollSpeed() {
  ST.create({
    onUpdate(self) {
      const v = self.getVelocity();
      if (Math.abs(v) > Math.abs(speed.v)) gsap.to(speed, { v: 0, duration: 1.1, ease: 'power3.out', overwrite: true, startAt: { v } });
    },
  });
}

/* Two rows of names, each two copies long, slide forever in opposite directions; the scroll pushes them
   faster and leans them. A row wraps when it has moved one copy's width, so the seam never shows. */

/* The zoom (Zoom Parallax from 21st.dev, rebuilt): while the stage is held, the seven frames grow from the
   middle of the screen at seven speeds; the landing page in the middle ends filling the screen. */
function zoom() {
  const sec = document.querySelector('#zoom');
  if (!sec) return;
  sec.classList.add('is-live');
  const scales = [4, 5, 6, 5, 6, 8, 9];
  const tl = gsap.timeline({ defaults: { ease: 'none' },
    scrollTrigger: { trigger: sec.querySelector('.zoom__track'), start: 'top top', end: 'bottom bottom', scrub: .5 } });
  sec.querySelectorAll('.zoom__tile').forEach((tile, i) => tl.fromTo(tile, { scale: 1 }, { scale: scales[i], duration: 1 }, 0));
}

function progress() {
  const bar = document.createElement('div');
  bar.className = 'fx-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });
}

/* Pieces of work and FAQ rows lean with the speed of the scroll and straighten when it stops. */
function lean() {
  const items = gsap.utils.toArray('#work .work, #faq details');
  if (!items.length) return;
  const set = gsap.quickSetter(items, 'skewY', 'deg');
  gsap.ticker.add(() => set(gsap.utils.clamp(-5, 5, speed.v / -380)));
}

if (gsap && ST && !reduce) {
  gsap.registerPlugin(ST);
  scrollSpeed();
  zoom();
  progress();
  lean();
}

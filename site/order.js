// The order section: the WhatsApp wizard and the form beside it.
//
// The wizard: a service, the business's name, a line on what it needs and when. Its message writes itself on
// the phone beside it as they fill it in; "send" checks the three fields, then opens WhatsApp with the message
// (wa.template in the page's language). Nothing is sent from here: they press send in WhatsApp.
// After a preview in the hero, the wizard takes its service and their words, and the message quotes them.
//
// The form: name, phone or email, service, message and the field people never see (a trap for bots). With the
// functions address it is POSTed as JSON to the `lead` function (supabase/functions/lead), which saves it and
// tells the owner on WhatsApp; "sent" shows only after a 2xx. Anything else, or no answer in 8 seconds, says so
// and offers the same words on WhatsApp. Without a functions address the form goes to WhatsApp at once.

const WAIT = 8000;
// the hero's product types, as the services they are sold as
const SERVICE_OF = { landing: 'landing', website: 'website', flyer: 'flyer', social: 'flyer', deck: 'deck', app: 'app', automation: 'automation' };

const fill = (text, values) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
const isEmail = s => s.length <= 254 && /^[^\s@<>()[\]",;:\\]+@[^\s@<>()[\]",;:\\]+\.[^\s@<>()[\]",;:\\]{2,}$/.test(s);
const digits = s => (s.match(/\d/g) || []).length;
const isPhone = s => /^\+?[\d\s().-]{7,24}$/.test(s) && digits(s) >= 7 && digits(s) <= 15;
const line = v => String(v || '').replace(/\s+/g, ' ').trim();

/** The WhatsApp address that opens a chat with the studio, the message written in. */
export function waLink(number, message) {
  return `https://wa.me/${String(number || '').replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

// a new tab where the browser allows one (a phone hands the address to the app); else this one
function openWa(url) {
  const tab = window.open(url, '_blank', 'noopener');
  if (!tab) location.href = url;
}

// a field's own error line (render.py field_error): shown with aria-invalid, hidden again once it is fixed
function flag(el, err, bad) {
  if (!el) return;
  if (bad) el.setAttribute('aria-invalid', 'true');
  else el.removeAttribute('aria-invalid');
  if (err) err.hidden = !bad;
}

export function order(site = {}) {
  const T = site.text || {};
  const wa = T.wa || {};
  const W = T.order?.wizard || {};
  const F = T.order?.form || {};
  const names = Object.fromEntries((site.services || []).map(s => [s.id, s.name]));
  const serviceName = id => (id === 'other' ? W.other : names[id]) || id || '';
  let asked = '';   // what they wrote in the hero's box, quoted in the wizard's message

  // ------------------------------------------------------------------ wizard
  const wizard = document.querySelector('[data-wizard]');
  if (wizard) {
    const bubble = document.querySelector('[data-wizard-preview]');
    const business = wizard.querySelector('[name="business"]');
    const description = wizard.querySelector('[name="description"]');
    const services = [...wizard.querySelectorAll('[name="service"]')];
    const chosen = name => wizard.querySelector(`[name="${name}"]:checked`);
    const label = input => line(input?.closest('label')?.textContent);

    const message = () => {
      const text = fill(wa.template, {
        service: label(chosen('service')) || '-',
        business: line(business?.value) || '-',
        description: line(description?.value) || '-',
        when: label(chosen('when')) || '-',
      });
      return asked ? text + fill(wa.from_preview, { prompt: asked }) : text;
    };
    const filled = () => !!(chosen('service') || line(business?.value) || line(description?.value));
    const show = () => { if (bubble) bubble.textContent = filled() ? message() : W.phone_empty || ''; };

    const checks = [
      [() => !chosen('service'), services[0], document.getElementById('wz-service-err')],
      [() => !line(business?.value), business, document.getElementById('wz-business-err')],
      [() => !line(description?.value), description, document.getElementById('wz-description-err')],
    ];
    wizard.addEventListener('input', () => {
      show();
      for (const [bad, el, err] of checks) if (el?.getAttribute('aria-invalid') === 'true' && !bad()) flag(el, err, false);
      if (chosen('service')) services.forEach(s => s.removeAttribute('aria-invalid'));
    });
    wizard.addEventListener('submit', e => {
      e.preventDefault();
      let first = null;
      for (const [bad, el, err] of checks) {
        const wrong = bad();
        flag(el, err, wrong);
        if (wrong && el === services[0]) services.forEach(s => s.setAttribute('aria-invalid', 'true'));
        if (wrong && !first) first = el;
      }
      if (first) { first.focus(); return; }
      if (site.whatsapp) openWa(waLink(site.whatsapp, message()));
    });

    // after a preview in the hero: its service and their words, unless they have started on the wizard
    document.addEventListener('preview:done', e => {
      const { text = '', type = '' } = e.detail || {};
      asked = line(text);
      const id = SERVICE_OF[type];
      const radio = id && services.find(s => s.value === id);
      if (radio && !chosen('service')) radio.checked = true;
      if (description && !line(description.value)) description.value = asked.slice(0, Number(description.maxLength) > 0 ? description.maxLength : 500);
      show();
    });
    show();
  }

  // ------------------------------------------------------------------ form
  const form = document.querySelector('[data-lead]');
  if (!form) return;
  const endpoint = (form.dataset.endpoint || '').trim();
  const status = form.querySelector('[data-form-status]');
  const button = form.querySelector('[type="submit"]');
  const field = n => form.querySelector(`[name="${n}"]`);
  const errOf = el => el && document.getElementById(`${el.id}-err`);
  const limits = site.limits || {};
  const say = text => { if (status) status.textContent = text || ''; };

  // the same words, on WhatsApp: shown when the form could not be sent
  let fallback = null;
  const offer = url => {
    if (!fallback) {
      fallback = document.createElement('a');
      fallback.className = 'btn btn--primary lead-form__wa';
      fallback.target = '_blank';
      fallback.rel = 'noopener';
      const mark = document.querySelector('.wizard .i--wa')?.cloneNode(true);
      if (mark) fallback.append(mark);
      fallback.append(document.createTextNode(W.send || 'WhatsApp'));
      status?.after(fallback);
    }
    fallback.href = url;
    fallback.hidden = false;
  };

  const values = () => ({
    name: line(field('name')?.value),
    contact: line(field('contact')?.value),
    service: field('service')?.value || '',
    message: String(field('message')?.value || '').trim(),
    lang: site.lang || document.documentElement.lang || '',
    website: String(field('website')?.value || ''),
  });
  const waMessage = v => fill(wa.form_fallback, { name: v.name, contact: v.contact, service: serviceName(v.service), message: v.message || '-' });

  const checks = [
    ['name', v => v.name.length < (limits.lead_name_min || 2) || v.name.length > (limits.lead_name_max || 80)],
    ['contact', v => !isEmail(v.contact) && !isPhone(v.contact)],
    ['service', v => !v.service],
    ['message', v => v.message.length > (limits.lead_message_max || 1000)],
  ];
  form.addEventListener('input', () => {
    const v = values();
    for (const [name, bad] of checks) {
      const el = field(name);
      if (el?.getAttribute('aria-invalid') === 'true' && !bad(v)) flag(el, errOf(el), false);
    }
  });

  let busy = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const v = values();
    let first = null;
    for (const [name, bad] of checks) {
      const el = field(name);
      const wrong = bad(v);
      flag(el, errOf(el), wrong);
      if (wrong && !first) first = el;
    }
    if (first) { say(''); first.focus(); return; }
    if (fallback) fallback.hidden = true;
    const url = waLink(site.whatsapp, waMessage(v));

    // no server yet: the same words go on WhatsApp
    if (!/^https:\/\//.test(endpoint)) {
      if (site.whatsapp) openWa(url);
      say(W.hint);
      return;
    }

    busy = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), WAIT);
    const sending = setTimeout(() => say(F.sending), 300);
    button?.setAttribute('aria-busy', 'true');
    if (button) button.disabled = true;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(v),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      clearTimeout(sending);
      form.reset();
      say(F.sent);
    } catch {
      clearTimeout(sending);
      say(F.failed);
      if (site.whatsapp) offer(url);
    } finally {
      clearTimeout(timer);
      busy = false;
      button?.removeAttribute('aria-busy');
      if (button) button.disabled = false;
    }
  });
}

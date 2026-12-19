/* The booking form (#booking). It checks its own fields, writes each error under its field, and when all is
   well writes the booking as a WhatsApp message and opens WhatsApp in a new tab. Nothing is sent from the page:
   the guest presses send in WhatsApp. The page never navigates away and never puts what was typed into its own
   address. If the browser blocks the new tab, the status line offers the same WhatsApp link to press.
   Without script the submit button stays disabled and a note offers a plain WhatsApp link.
   A price row on the page (a[data-ride]) chooses its ride in the form on the way down. */
(function () {
  'use strict';
  var form = document.getElementById('booking');
  if (!form) return;
  var status = form.querySelector('[data-form-status]');
  var button = form.querySelector('button[type="submit"]');
  var fields = Array.prototype.filter.call(form.elements, function (el) { return el.matches('input, select'); });
  button.disabled = false;

  function errorOf(el) { return document.getElementById(el.id + '-err'); }

  function check(el) {
    var ok = el.value.trim() !== '';
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    var err = errorOf(el);
    if (err) err.hidden = ok;
    return ok;
  }

  fields.forEach(function (el) {
    var again = function () { if (el.getAttribute('aria-invalid') === 'true') check(el); };
    el.addEventListener('input', again);
    el.addEventListener('change', again);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = fields.filter(function (el) { return !check(el); });
    status.textContent = '';
    if (bad.length) {
      status.textContent = bad.length === 1 ? form.dataset.fixOne : form.dataset.fix.replace('{n}', bad.length);
      bad[0].focus();
      return;
    }
    var text = form.dataset.message.replace(/\{(\w+)\}/g, function (_, key) {
      var el = form.elements.namedItem(key);
      return el ? String(el.value).trim() : '';
    });
    var url = 'https://wa.me/' + form.dataset.wa + '?text=' + encodeURIComponent(text);
    var win = null;
    try { win = window.open(url, '_blank'); } catch (e) { win = null; }
    if (win) win.opener = null;
    var link = document.createElement('a');
    link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.textContent = form.dataset.open;
    status.textContent = (win === null ? form.dataset.blocked : form.dataset.opening) + ' ';
    status.appendChild(link);
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-ride]');
    if (!a) return;
    var sel = form.elements.namedItem('ride');
    if (sel && Array.prototype.some.call(sel.options, function (o) { return o.value === a.dataset.ride; })) {
      sel.value = a.dataset.ride;
      check(sel);
    }
  });
})();

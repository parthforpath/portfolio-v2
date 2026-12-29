/** Contact Us form — validation, submission and feedback. */
(function () {
  'use strict';
  var form = document.getElementById('contact-form');
  if (!form) return;
  var err = document.getElementById('ct-error');
  var ok = document.getElementById('ct-success');
  var btn = document.getElementById('ct-submit');
  var f = function (n) { return form.elements[n]; };

  function setError(name, msg) {
    var el = form.querySelector('[data-error-for="' + name + '"]');
    if (el) { el.textContent = msg || ''; el.id = 'ct-err-' + name; }
    var input = f(name);
    if (!input) return;
    if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'ct-err-' + name); }
    else input.removeAttribute('aria-invalid');
  }

  function validate() {
    ['name', 'email', 'phone', 'message'].forEach(function (n) { setError(n, ''); });
    var bad = [];
    if (f('name').value.trim().length < 2) { setError('name', 'Please enter your name.'); bad.push('name'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f('email').value.trim())) { setError('email', 'Please enter a valid email address.'); bad.push('email'); }
    var digits = f('phone').value.replace(/\D/g, '');
    if (f('phone').value.trim() && (digits.length < 10 || digits.length > 15)) { setError('phone', 'Please enter a valid phone number, or leave it blank.'); bad.push('phone'); }
    if (f('message').value.trim().length < 10) { setError('message', 'Please add a little more detail (at least 10 characters).'); bad.push('message'); }
    if (bad.length) f(bad[0]).focus();
    return !bad.length;
  }

  form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) setError(e.target.name, ''); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.textContent = '';
    ok.hidden = true;
    if (!validate()) { err.textContent = 'Please check the highlighted fields.'; return; }
    var label = btn.innerHTML;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Sending…';
    var payload = { name: f('name').value, email: f('email').value, phone: f('phone').value, topic: f('topic').value, message: f('message').value, website: f('website').value };
    fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (b) { return { status: r.status, body: b }; });
      })
      .then(function (res) {
        btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = label;
        if (res.status === 201) {
          form.reset();
          ok.hidden = false;
          ok.textContent = 'Thank you — your message has been sent. Vanco Beauty will reply as soon as possible.';
          ok.focus && ok.setAttribute('tabindex', '-1');
          ok.focus();
          return;
        }
        if (res.status === 422 && res.body.field) { setError(res.body.field, res.body.message); err.textContent = 'Please check the highlighted fields.'; return; }
        if (res.status === 429 && res.body.message) { err.textContent = res.body.message; return; }
        err.innerHTML = 'Sorry, your message could not be sent right now. Please try again later, or call <a href="tel:+16047350029">+1 604-735-0029</a> or message on <a href="https://wa.me/16047350029" target="_blank" rel="noopener">WhatsApp</a>.';
      })
      .catch(function () {
        btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = label;
        err.textContent = 'We couldn’t send your message — please check your connection and try again.';
      });
  });
})();

/**
 * Book Appointment page and the homepage quick booking form (same ids, fewer fields).
 * Live mode: services, durations and availability come from the API; the booking is
 * saved server-side (atomic, conflict-checked) before any confirmation is shown.
 * When online booking is not open, the page says so plainly and offers a WhatsApp
 * request instead — it never shows invented availability.
 */
(function () {
  'use strict';

  var TZ = 'America/Vancouver';
  var AREAS = ['Surrey', 'Delta', 'White Rock', 'Langley', 'Vancouver', 'Burnaby', 'Coquitlam', 'New Westminster'];
  var WA = 'https://wa.me/16047350029';
  var $ = function (id) { return document.getElementById(id); };

  // Fields the quick form leaves out
  var val = function (id) { var el = $(id); return el ? el.value : ''; };
  var setText = function (id, text) { var el = $(id); if (el) el.textContent = text; };

  var form = $('booking-form');
  if (!form) return;
  var statusBox = $('bk-status');
  var dateInput = $('bk-date');
  var slotsBox = $('bk-slots');
  var slotsMsg = $('bk-slots-msg');
  var submitBtn = $('bk-submit');
  var formError = $('bk-form-error');

  var state = { live: false, services: {}, selectedStart: null, maxDays: 60, slotReq: 0 };

  /* ---------- formatting ---------- */
  function money(cents) { return window.VB_formatPrice ? window.VB_formatPrice(cents) : '$' + cents / 100 + ' & Up'; }
  function todayLocal() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function addDays(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function timeLabel(iso) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
  }
  function whenLabel(iso) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)) + ' (Pacific Time)';
  }
  function durationLabel(m) {
    if (!m) return '—';
    var h = Math.floor(m / 60), r = m % 60;
    return (h ? h + ' hr' + (h > 1 ? 's' : '') : '') + (h && r ? ' ' : '') + (r ? r + ' min' : '');
  }

  /* ---------- selection & summary ---------- */
  function boxes() { return Array.prototype.slice.call(form.querySelectorAll('input[name="services"]')); }
  function selected() { return boxes().filter(function (b) { return b.checked; }); }

  function updateSummary() {
    var sel = selected();
    var list = $('bk-sum-list');
    list.innerHTML = '';
    var total = 0, dur = 0, unknownDur = false;
    if (!sel.length) {
      var li = document.createElement('li'); li.className = 'bk-muted'; li.textContent = 'No services selected yet.'; list.appendChild(li);
    }
    sel.forEach(function (b) {
      var s = state.services[b.value];
      var price = s ? s.price_cents : Number(b.getAttribute('data-price'));
      total += price || 0;
      if (s && s.duration_min) dur += s.duration_min; else unknownDur = true;
      var item = document.createElement('li');
      var n = document.createElement('span'); n.textContent = s ? s.name : b.getAttribute('data-name');
      var p = document.createElement('span'); p.textContent = money(price);
      item.appendChild(n); item.appendChild(p); list.appendChild(item);
    });
    $('bk-sum-total').textContent = sel.length ? money(total) : '—';
    setText('bk-sum-duration', sel.length && !unknownDur ? durationLabel(dur) : (sel.length ? 'Confirmed with you' : '—'));
    var addr = $('bk-address').value.trim(), city = $('bk-city').value;
    setText('bk-sum-address', addr || city ? [addr, city && city !== '__other' ? city : ''].filter(Boolean).join(', ') : '—');
    setText('bk-sum-when', state.selectedStart ? whenLabel(state.selectedStart) : '—');
  }

  /* ---------- errors ---------- */
  function setError(field, msg) {
    var el = form.querySelector('[data-error-for="' + field + '"]');
    if (el) el.textContent = msg || '';
    var input = form.querySelector('[name="' + field + '"]');
    if (input && input.setAttribute && field !== 'services') {
      if (msg) { input.setAttribute('aria-invalid', 'true'); if (el) { el.id = el.id || 'err-' + field; input.setAttribute('aria-describedby', el.id); } }
      else { input.removeAttribute('aria-invalid'); }
    }
  }
  function clearErrors() {
    form.querySelectorAll('[data-error-for]').forEach(function (el) { el.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    formError.textContent = '';
  }

  function validate() {
    clearErrors();
    var errs = [];
    var add = function (f, m) { errs.push(f); setError(f, m); };
    if (!selected().length) add('services', 'Please choose at least one service.');
    var name = $('bk-name').value.trim();
    if (name.length < 2) add('name', 'Please enter your full name.');
    var phoneDigits = $('bk-phone').value.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) add('phone', 'Please enter a valid phone number, including area code.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('bk-email').value.trim())) add('email', 'Please enter a valid email address.');
    if ($('bk-address').value.trim().length < 5) add('address', 'Please enter the street address for your appointment.');
    var city = $('bk-city').value;
    if (!city) add('city', 'Please select your service area.');
    else if (AREAS.indexOf(city) < 0) add('city', 'Sorry — online booking is only available in our eight service areas. Please contact us to ask about your location.');
    var postal = val('bk-postal').trim().toUpperCase().replace(/\s+/g, '');
    if (postal && !/^[ABCEGHJ-NPRSTVXY]\d[A-Z]\d[A-Z]\d$/.test(postal)) add('postal_code', 'Please enter a valid postal code, e.g. V3T 1A1.');
    else if (postal && postal[0] !== 'V') add('postal_code', 'This postal code is outside British Columbia and our service areas.');
    if (state.live) {
      if (!dateInput.value) add('date', 'Please choose a date.');
      if (!state.selectedStart) add('start', 'Please choose an available time.');
    }
    if (!$('bk-consent').checked) add('consent', 'Please confirm you have read the booking information.');
    if (errs.length) {
      var first = form.querySelector('[aria-invalid="true"]') || form.querySelector('[data-error-for="' + errs[0] + '"]');
      if (errs[0] === 'services') {
        var firstBox = boxes().filter(function (b) { return b.closest('li').offsetParent !== null; })[0];
        if (firstBox) firstBox.focus();
        document.getElementById('bk-step-services').scrollIntoView({ block: 'start' });
      } else if (first && first.focus) first.focus();
    }
    return !errs.length;
  }

  /* ---------- availability ---------- */
  function clearSlots(msg) {
    slotsBox.innerHTML = '';
    state.selectedStart = null;
    slotsMsg.textContent = msg;
    updateSummary();
  }

  var slotTimer = null;
  function scheduleSlots() { clearTimeout(slotTimer); slotTimer = setTimeout(loadSlots, 250); }

  function loadSlots() {
    if (!state.live) return;
    var sel = selected();
    if (!sel.length || !dateInput.value) { clearSlots('Select your services and a date to see available times.'); return; }
    var notBookable = sel.filter(function (b) { var s = state.services[b.value]; return !s || !s.bookable; });
    if (notBookable.length) {
      clearSlots('Some selected services can’t be booked online yet. Please remove them or contact Sapna to arrange them.');
      return;
    }
    var req = ++state.slotReq;
    var previous = state.selectedStart;
    slotsBox.innerHTML = '';
    slotsBox.setAttribute('aria-busy', 'true');
    slotsMsg.textContent = 'Loading available times…';
    var url = '/api/availability?date=' + encodeURIComponent(dateInput.value) + '&services=' + encodeURIComponent(sel.map(function (b) { return b.value; }).join(','));
    fetch(url, { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().then(function (b) { return { ok: r.ok, body: b }; }); })
      .then(function (res) {
        if (req !== state.slotReq) return;
        slotsBox.removeAttribute('aria-busy');
        if (!res.ok) { clearSlots(res.body.message || 'We couldn’t load times. Please try again.'); return; }
        var slots = res.body.slots || [];
        state.selectedStart = null;
        if (!slots.length) { clearSlots('No times are available on this date. Please try another date.'); return; }
        slotsMsg.textContent = slots.length + ' time' + (slots.length > 1 ? 's' : '') + ' available · appointment length ' + durationLabel(res.body.duration_min) + '.';
        slots.forEach(function (s) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'bk-slot';
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-checked', 'false');
          b.setAttribute('data-start', s.start);
          b.textContent = timeLabel(s.start);
          if (s.start === previous) { b.setAttribute('aria-checked', 'true'); state.selectedStart = s.start; }
          slotsBox.appendChild(b);
        });
        updateSummary();
      })
      .catch(function () {
        if (req !== state.slotReq) return;
        slotsBox.removeAttribute('aria-busy');
        clearSlots('We couldn’t load times — please check your connection and try again.');
      });
  }

  slotsBox.addEventListener('click', function (e) {
    var b = e.target.closest('.bk-slot');
    if (!b) return;
    slotsBox.querySelectorAll('.bk-slot').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
    state.selectedStart = b.getAttribute('data-start');
    setError('start', '');
    updateSummary();
  });
  slotsBox.addEventListener('keydown', function (e) {
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) < 0) return;
    var all = Array.prototype.slice.call(slotsBox.querySelectorAll('.bk-slot'));
    var i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var n = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
    n.focus(); n.click();
  });

  /* ---------- mode setup ---------- */
  function showStatus(html, tone) {
    statusBox.className = 'bk-status' + (tone ? ' is-' + tone : '');
    statusBox.innerHTML = html;
  }

  function offlineMode(reason) {
    state.live = false;
    dateInput.min = todayLocal();
    form.classList.add('is-offline');
    document.getElementById('bk-step-time').hidden = true;
    showStatus(
      '<p><strong>Online booking isn’t open yet.</strong> ' +
      (reason === 'error' ? 'We couldn’t reach the booking system right now. ' : 'Live availability will appear here once Vanco Beauty publishes its working schedule. ') +
      'You can still choose your services below and send them to Sapna on WhatsApp to request a time — this sends a message and does not reserve an appointment.</p>',
      'notice');
    submitBtn.innerHTML = 'Send request on WhatsApp <svg class="vb-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M8 5h11v11" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
    var dateErr = form.querySelector('[data-error-for="date"]');
    if (dateErr) dateErr.textContent = '';
  }

  function liveMode(data) {
    state.live = true;
    state.maxDays = data.booking.max_days_ahead || 60;
    form.classList.remove('is-offline');
    statusBox.className = 'bk-status is-live';
    statusBox.innerHTML = '<p><strong>Online booking is open.</strong> Times shown are live and update as appointments are booked.</p>';
    var t = todayLocal();
    dateInput.min = t;
    dateInput.max = addDays(t, state.maxDays);
  }

  function applyServices(list) {
    var seen = {};
    list.forEach(function (s) { state.services[s.id] = s; seen[s.id] = true; });
    boxes().forEach(function (b) {
      var row = b.closest('.bk-option');
      var s = state.services[b.value];
      if (!seen[b.value]) { row.parentNode.hidden = true; b.checked = false; return; }
      var price = row.querySelector('[data-price]');
      if (price) price.textContent = money(s.price_cents);
      var nameEl = row.querySelector('.bk-option-name');
      if (nameEl) nameEl.textContent = s.name;
      var d = row.querySelector('[data-duration]');
      if (d) d.textContent = s.duration_min ? durationLabel(s.duration_min) : (state.live ? 'Contact to book' : '');
      row.classList.toggle('is-unavailable', state.live && !s.bookable);
    });
  }

  /* ---------- preselection from links ---------- */
  function preselect() {
    var q = new URLSearchParams(location.search);
    var svc = q.get('service');
    if (svc) {
      var box = form.querySelector('input[name="services"][value="' + CSS.escape(svc) + '"]');
      if (box && !box.closest('li').hidden) { box.checked = true; }
    }
    var cat = q.get('category');
    if (cat) {
      var group = form.querySelector('.bk-group[data-category="' + CSS.escape(cat) + '"]');
      if (group) { group.classList.add('is-highlight'); setTimeout(function () { group.scrollIntoView({ block: 'center' }); }, 50); }
    }
    var city = q.get('city');
    if (city && AREAS.indexOf(city) >= 0) $('bk-city').value = city;
  }

  /* ---------- events ---------- */
  form.addEventListener('change', function (e) {
    if (e.target.name === 'services') { setError('services', ''); updateSummary(); scheduleSlots(); }
    if (e.target === dateInput) {
      setError('date', '');
      var t = todayLocal();
      if (dateInput.value && (dateInput.value < t || dateInput.value > addDays(t, state.maxDays))) {
        setError('date', 'Please choose a date between today and ' + state.maxDays + ' days ahead.');
        clearSlots('');
        return;
      }
      loadSlots();
    }
    if (e.target.id === 'bk-city') {
      var v = e.target.value;
      setError('city', v && AREAS.indexOf(v) < 0 ? 'Sorry — online booking is only available in our eight service areas. Please contact us to ask about your location.' : '');
      updateSummary();
    }
  });
  form.addEventListener('input', function (e) {
    if (e.target.name && e.target.getAttribute('aria-invalid')) setError(e.target.name, '');
    if (!form.querySelector('[aria-invalid="true"]')) formError.textContent = '';
    if (e.target.id === 'bk-address') updateSummary();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) { formError.textContent = 'Please check the highlighted fields.'; return; }
    var sel = selected();

    if (!state.live) {
      var lines = ['Hi Sapna, I’d like to request an appointment.', '', 'Services:'];
      sel.forEach(function (b) { lines.push('• ' + b.getAttribute('data-name')); });
      lines.push('', 'Name: ' + $('bk-name').value.trim(), 'Phone: ' + $('bk-phone').value.trim(), 'Email: ' + $('bk-email').value.trim(),
        'Address: ' + $('bk-address').value.trim(), 'Area: ' + $('bk-city').value, 'Preferred date: ' + (dateInput.value || 'flexible'));
      window.open(WA + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
      formError.textContent = '';
      showStatus('<p><strong>WhatsApp opened.</strong> Send the message to request your appointment — it isn’t booked until Sapna confirms it with you.</p>', 'notice');
      return;
    }

    var payload = {
      services: sel.map(function (b) { return b.value; }),
      name: $('bk-name').value, phone: $('bk-phone').value, email: $('bk-email').value,
      address: $('bk-address').value, city: $('bk-city').value, postal_code: val('bk-postal'),
      notes: val('bk-notes'), start: state.selectedStart, consent: $('bk-consent').checked,
      website: $('bk-website').value
    };
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    var label = submitBtn.innerHTML;
    submitBtn.textContent = 'Saving your booking…';
    fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().then(function (b) { return { status: r.status, body: b }; }); })
      .then(function (res) {
        if (res.status === 201) {
          try { sessionStorage.setItem('vb_last_booking', JSON.stringify(res.body)); } catch (err) { /* private mode */ }
          location.href = 'booking-confirmation.html?ref=' + encodeURIComponent(res.body.ref);
          return;
        }
        submitBtn.disabled = false; submitBtn.removeAttribute('aria-busy'); submitBtn.innerHTML = label;
        if (res.status === 409) {
          setError('start', res.body.message);
          formError.textContent = res.body.message;
          loadSlots();
          document.getElementById('bk-step-time').scrollIntoView({ block: 'start' });
          return;
        }
        if (res.status === 422 && res.body.field) {
          setError(res.body.field, res.body.message);
          formError.textContent = 'Please check the highlighted fields.';
          var f = form.querySelector('[name="' + res.body.field + '"]');
          if (f && f.focus) f.focus();
          return;
        }
        formError.textContent = (res.body && res.body.message) || 'Sorry, your booking could not be saved. Please try again.';
      })
      .catch(function () {
        submitBtn.disabled = false; submitBtn.removeAttribute('aria-busy'); submitBtn.innerHTML = label;
        formError.textContent = 'We couldn’t reach the booking system. Your booking has not been saved — please check your connection and try again.';
      });
  });

  /* ---------- quick form: one service category at a time ---------- */
  var tabs = Array.prototype.slice.call(form.querySelectorAll('[data-quick-tab]'));
  function showCategory(id) {
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.getAttribute('data-quick-tab') === id)); });
    form.querySelectorAll('.bk-group').forEach(function (g) { g.hidden = g.getAttribute('data-category') !== id; });
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { showCategory(t.getAttribute('data-quick-tab')); }); });
  if (tabs.length) showCategory(tabs[0].getAttribute('data-quick-tab'));

  /* ---------- init ---------- */
  preselect();
  updateSummary();
  fetch('/api/services', { headers: { Accept: 'application/json' } })
    .then(function (r) {
      if (r.status === 404) return { services: null }; // static hosting without the API
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    })
    .then(function (data) {
      if (!data.services) { offlineMode('not_configured'); return; }
      if (data.booking && data.booking.live) liveMode(data); else offlineMode('not_open');
      applyServices(data.services);
      preselect();
      updateSummary();
    })
    .catch(function () { offlineMode('error'); });
})();

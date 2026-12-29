/**
 * Vanco Beauty admin dashboard. Talks only to /api/admin (session cookie, HttpOnly).
 * All untrusted text is rendered with textContent — never innerHTML.
 */
(function () {
  'use strict';
  var TZ = 'America/Vancouver';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var CAT_NAMES = {
    'facial-skincare': 'Facial & Skincare', threading: 'Threading', waxing: 'Waxing',
    makeup: 'Makeup', hairstyling: 'Hairstyling', 'hair-colour-haircut': 'Hair Colour & Haircut'
  };
  var $ = function (id) { return document.getElementById(id); };
  var services = [];
  var categories = [];

  /* ---------- api ---------- */
  function api(action, opts) {
    opts = opts || {};
    var url = '/api/admin?action=' + encodeURIComponent(action) + (opts.query ? '&' + new URLSearchParams(opts.query) : '');
    var init = { credentials: 'same-origin', headers: { Accept: 'application/json' } };
    if (opts.body) {
      init.method = 'POST';
      init.headers['Content-Type'] = 'application/json';
      init.headers['X-VB-Admin'] = '1';
      init.body = JSON.stringify(opts.body);
    }
    return fetch(url, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (r.status === 401 && action !== 'login') { showLogin(); }
        if (!r.ok) { var e = new Error(b.message || 'Request failed'); e.status = r.status; e.body = b; throw e; }
        return b;
      });
    });
  }

  /* ---------- helpers ---------- */
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function fmt(iso, opts) { return new Intl.DateTimeFormat('en-CA', Object.assign({ timeZone: TZ }, opts)).format(new Date(iso)); }
  function when(iso) { return fmt(iso, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function localInput(iso) {
    var p = {};
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso)).forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
  }
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  function money(c) { return c == null ? 'On request' : '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100); }
  function flash(id, text) { var n = $(id); n.textContent = text; setTimeout(function () { n.textContent = ''; }, 3000); }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  /* ---------- auth & navigation ---------- */
  function showLogin() {
    $('ad-boot').hidden = true;
    $('ad-tabs').hidden = true; $('ad-logout').hidden = true;
    document.querySelectorAll('.ad-panel').forEach(function (p) { p.hidden = true; });
    $('ad-login').hidden = false;
    $('ad-user').focus();
  }

  function showApp() {
    $('ad-boot').hidden = true; $('ad-login').hidden = true;
    $('ad-tabs').hidden = false; $('ad-logout').hidden = false;
    openTab(location.hash.slice(1) || 'bookings');
  }

  var loaders = {};
  function openTab(name) {
    if (!$('tab-' + name)) name = 'bookings';
    document.querySelectorAll('.ad-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + name; });
    document.querySelectorAll('#ad-tabs button').forEach(function (b) {
      if (b.getAttribute('data-tab') === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    history.replaceState(null, '', '#' + name);
    if (loaders[name]) loaders[name]();
  }
  $('ad-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) openTab(b.getAttribute('data-tab')); });

  $('ad-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('ad-login-error').textContent = '';
    var btn = e.target.querySelector('button'); btn.disabled = true;
    api('login', { body: { username: $('ad-user').value, password: $('ad-pass').value } })
      .then(function () { $('ad-pass').value = ''; showApp(); })
      .catch(function (err) { $('ad-login-error').textContent = err.message; })
      .then(function () { btn.disabled = false; });
  });
  $('ad-logout').addEventListener('click', function () { api('logout', { body: {} }).then(showLogin, showLogin); });

  /* ---------- bookings ---------- */
  var STATUS_LABEL = { pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
  loaders.bookings = function () {
    var f = $('bk-filter');
    if (!f.from.value) f.from.value = today();
    var q = { from: f.from.value };
    if (f.to.value) q.to = f.to.value;
    if (f.status.value) q.status = f.status.value;
    var tbody = $('bk-table').querySelector('tbody');
    clear(tbody);
    tbody.appendChild(el('tr', {}, [el('td', { colspan: '6', text: 'Loading…' })]));
    api('bookings', { query: q }).then(function (d) {
      clear(tbody);
      $('bk-empty').hidden = d.bookings.length > 0;
      d.bookings.forEach(function (b) {
        tbody.appendChild(el('tr', { class: 'is-' + b.status }, [
          el('td', { text: when(b.starts_at) }),
          el('td', {}, [el('strong', { text: b.customer_name }), el('br'), el('span', { class: 'ad-muted', text: b.phone })]),
          el('td', { text: b.city }),
          el('td', { text: b.items.map(function (i) { return i.name; }).join(', ') }),
          el('td', {}, [el('span', { class: 'ad-badge is-' + b.status, text: STATUS_LABEL[b.status] })]),
          el('td', {}, [el('button', { type: 'button', class: 'ad-btn ad-btn-sm ad-btn-ghost', text: 'Open', 'aria-label': 'Open booking ' + b.ref, onclick: function () { openBooking(b.id); } })])
        ]));
      });
    }).catch(function (err) { clear(tbody); tbody.appendChild(el('tr', {}, [el('td', { colspan: '6', class: 'ad-error', text: err.message })])); });
  };
  $('bk-filter').addEventListener('submit', function (e) { e.preventDefault(); loaders.bookings(); });

  var currentBooking = null;
  function openBooking(id) {
    $('bk-d-error').textContent = '';
    api('booking', { query: { id: id } }).then(function (d) {
      var b = d.booking; currentBooking = b;
      $('bk-d-title').textContent = 'Booking ' + b.ref;
      var dl = $('bk-d-body'); clear(dl);
      var rows = [
        ['Status', STATUS_LABEL[b.status]], ['When', when(b.starts_at) + ' – ' + fmt(b.ends_at, { hour: 'numeric', minute: '2-digit' })],
        ['Customer', b.customer_name], ['Phone', b.phone], ['Email', b.email],
        ['Address', [b.address, b.city, b.postal_code].filter(Boolean).join(', ')],
        ['Services', b.items.map(function (i) { return i.name + ' (' + money(i.price_cents) + ' & Up, ' + i.duration_min + ' min)'; }).join('\n')],
        ['Starting from', money(b.total_from_cents) + ' & Up'], ['Notes', b.notes || '—'], ['Received', when(b.created_at)]
      ];
      rows.forEach(function (r) { dl.appendChild(el('div', {}, [el('dt', { text: r[0] }), el('dd', { text: r[1] })])); });
      var actions = $('bk-d-status'); clear(actions);
      var options = { pending: ['confirmed', 'cancelled'], confirmed: ['completed', 'cancelled', 'pending'], cancelled: ['pending'], completed: ['confirmed'] }[b.status];
      var labels = { confirmed: 'Confirm appointment', cancelled: 'Cancel booking', completed: 'Mark completed', pending: 'Set back to pending' };
      options.forEach(function (s) {
        actions.appendChild(el('button', { type: 'button', class: 'ad-btn ad-btn-sm' + (s === 'cancelled' ? ' ad-btn-danger' : ''), text: labels[s], onclick: function () { setStatus(b, s); } }));
      });
      $('bk-d-start').value = localInput(b.starts_at);
      var hist = $('bk-d-history'); clear(hist);
      d.events.forEach(function (ev) { hist.appendChild(el('li', { text: when(ev.created_at) + ' — ' + ev.action.replace('status:', 'status → ') })); });
      if (!$('bk-dialog').open) $('bk-dialog').showModal();
    }).catch(function (err) { alert(err.message); });
  }
  function setStatus(b, s) {
    if (s === 'cancelled' && !confirm('Cancel booking ' + b.ref + ' for ' + b.customer_name + '? The time will become available to other customers.')) return;
    api('update-booking', { body: { id: b.id, status: s } })
      .then(function () { openBooking(b.id); loaders.bookings(); })
      .catch(function (err) { $('bk-d-error').textContent = err.message; });
  }
  $('bk-d-resched').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!currentBooking) return;
    api('update-booking', { body: { id: currentBooking.id, start: $('bk-d-start').value } })
      .then(function () { openBooking(currentBooking.id); loaders.bookings(); })
      .catch(function (err) { $('bk-d-error').textContent = err.message; });
  });

  /* ---------- working hours & settings ---------- */
  function hourRow(day, opens, closes) {
    return el('div', { class: 'ad-hour-row' }, [
      el('input', { type: 'time', value: opens || '09:00', 'aria-label': DAYS[day] + ' opens', 'data-k': 'opens', required: '' }),
      el('span', { text: 'to' }),
      el('input', { type: 'time', value: closes || '17:00', 'aria-label': DAYS[day] + ' closes', 'data-k': 'closes', required: '' }),
      el('button', { type: 'button', class: 'ad-btn ad-btn-sm ad-btn-ghost', text: 'Remove', onclick: function (e) { e.target.closest('.ad-hour-row').remove(); } })
    ]);
  }
  loaders.schedule = function () {
    api('hours').then(function (d) {
      var grid = $('hours-grid'); clear(grid);
      DAYS.forEach(function (name, i) {
        var list = el('div', { class: 'ad-hour-list', 'data-day': String(i) });
        d.hours.filter(function (h) { return h.weekday === i; }).forEach(function (h) { list.appendChild(hourRow(i, h.opens, h.closes)); });
        grid.appendChild(el('fieldset', { class: 'ad-day' }, [
          el('legend', { text: name }), list,
          el('button', { type: 'button', class: 'ad-btn ad-btn-sm ad-btn-ghost', text: '+ Add period', onclick: function () { list.appendChild(hourRow(i)); } })
        ]));
      });
    });
    api('settings').then(function (d) {
      var f = $('settings-form'), s = d.settings;
      f.booking_enabled.checked = s.booking_enabled;
      ['slot_interval_min', 'buffer_min', 'min_notice_min', 'max_days_ahead'].forEach(function (k) { f[k].value = s[k]; });
    });
  };
  $('hours-form').addEventListener('submit', function (e) {
    e.preventDefault(); $('hours-error').textContent = '';
    var hours = [];
    document.querySelectorAll('.ad-hour-list').forEach(function (list) {
      list.querySelectorAll('.ad-hour-row').forEach(function (r) {
        hours.push({ weekday: Number(list.getAttribute('data-day')), opens: r.querySelector('[data-k=opens]').value, closes: r.querySelector('[data-k=closes]').value });
      });
    });
    api('save-hours', { body: { hours: hours } }).then(function () { flash('hours-saved', 'Saved.'); })
      .catch(function (err) { $('hours-error').textContent = err.message; });
  });
  $('settings-form').addEventListener('submit', function (e) {
    e.preventDefault(); $('settings-error').textContent = '';
    var f = e.target;
    var body = { booking_enabled: f.booking_enabled.checked };
    ['slot_interval_min', 'buffer_min', 'min_notice_min', 'max_days_ahead'].forEach(function (k) { body[k] = Number(f[k].value); });
    api('save-settings', { body: body }).then(function () { flash('settings-saved', 'Saved.'); })
      .catch(function (err) { $('settings-error').textContent = err.message; });
  });

  /* ---------- blocked times ---------- */
  loaders.blocks = function () {
    api('blocks').then(function (d) {
      var tbody = $('block-table').querySelector('tbody'); clear(tbody);
      $('block-empty').hidden = d.blocks.length > 0;
      d.blocks.forEach(function (b) {
        tbody.appendChild(el('tr', {}, [
          el('td', { text: when(b.starts_at) }), el('td', { text: when(b.ends_at) }), el('td', { text: b.reason || '—' }),
          el('td', {}, [el('button', { type: 'button', class: 'ad-btn ad-btn-sm ad-btn-ghost', text: 'Remove', onclick: function () {
            if (!confirm('Remove this blocked period? Those times may become bookable again.')) return;
            api('delete-block', { body: { id: b.id } }).then(loaders.blocks);
          } })])
        ]));
      });
    });
  };
  $('block-form').addEventListener('submit', function (e) {
    e.preventDefault(); $('block-error').textContent = ''; $('block-warn').hidden = true;
    var f = e.target;
    api('add-block', { body: { start: f.start.value, end: f.end.value, reason: f.reason.value } }).then(function (d) {
      f.reset();
      if (d.overlapping_bookings.length) {
        $('block-warn').hidden = false;
        $('block-warn').textContent = 'Note: ' + d.overlapping_bookings.length + ' existing booking(s) fall inside this block and were not changed: ' +
          d.overlapping_bookings.map(function (b) { return b.ref + ' (' + b.customer_name + ', ' + when(b.starts_at) + ')'; }).join('; ') + '. Reschedule or cancel them from Bookings if needed.';
      }
      loaders.blocks();
    }).catch(function (err) { $('block-error').textContent = err.message; });
  });

  /* ---------- services ---------- */
  loaders.services = function () {
    api('services').then(function (d) {
      services = d.services; categories = d.categories;
      var wrap = $('svc-list'); clear(wrap);
      categories.forEach(function (c) {
        var list = services.filter(function (s) { return s.category === c; });
        var tbody = el('tbody');
        list.forEach(function (s) {
          tbody.appendChild(el('tr', { class: s.active ? '' : 'is-inactive' }, [
            el('td', {}, [el('span', { text: s.name }), s.admin_note ? el('span', { class: 'ad-flag-dot', title: s.admin_note, text: ' ⚑' }) : null]),
            el('td', { text: money(s.price_cents) + (s.price_cents == null ? '' : ' & Up') }),
            el('td', { text: s.duration_min ? s.duration_min + ' min' : 'Not set' }),
            el('td', {}, [el('span', { class: 'ad-badge ' + (s.active ? 'is-confirmed' : 'is-cancelled'), text: s.active ? 'Active' : 'Inactive' })]),
            el('td', {}, [el('button', { type: 'button', class: 'ad-btn ad-btn-sm ad-btn-ghost', text: 'Edit', 'aria-label': 'Edit ' + s.name, onclick: function () { editService(s); } })])
          ]));
        });
        wrap.appendChild(el('section', { class: 'ad-svc-cat' }, [
          el('h2', { text: CAT_NAMES[c] + ' (' + list.length + ')' }),
          list.length ? el('div', { class: 'ad-table-wrap' }, [el('table', { class: 'ad-table' }, [
            el('thead', {}, [el('tr', {}, [el('th', { text: 'Service' }), el('th', { text: 'Starting price' }), el('th', { text: 'Duration' }), el('th', { text: 'Status' }), el('th', {}, [el('span', { class: 'ad-sr', text: 'Actions' })])])]),
            tbody])]) : el('p', { class: 'ad-empty', text: 'No services yet — add options and prices when confirmed.' })
        ]));
      });
    });
  };
  function editService(s) {
    var f = $('svc-form'); f.reset(); $('svc-error').textContent = '';
    var sel = f.category; clear(sel);
    categories.forEach(function (c) { sel.appendChild(el('option', { value: c, text: CAT_NAMES[c] })); });
    f.id.value = s ? s.id : '';
    f.category.value = s ? s.category : categories[0];
    f.name.value = s ? s.name : '';
    f.price.value = s && s.price_cents != null ? s.price_cents / 100 : '';
    f.duration_min.value = s && s.duration_min ? s.duration_min : '';
    f.sort_order.value = s ? s.sort_order : 1000;
    f.description.value = s && s.description ? s.description : '';
    f.active.checked = s ? s.active : true;
    $('svc-flag').hidden = !(s && s.admin_note);
    $('svc-flag').textContent = s && s.admin_note ? 'Open question: ' + s.admin_note : '';
    $('svc-d-title').textContent = s ? 'Edit service' : 'Add service';
    f.dataset.alsoIn = JSON.stringify(s ? s.also_in : []);
    $('svc-dialog').showModal();
  }
  $('svc-add').addEventListener('click', function () { editService(null); });
  $('svc-cancel').addEventListener('click', function () { $('svc-dialog').close(); });
  $('svc-form').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    api('save-service', { body: {
      id: f.id.value || undefined, category: f.category.value, name: f.name.value, price: f.price.value,
      duration_min: f.duration_min.value, sort_order: f.sort_order.value, description: f.description.value,
      active: f.active.checked, also_in: JSON.parse(f.dataset.alsoIn || '[]')
    } }).then(function () { $('svc-dialog').close(); loaders.services(); })
      .catch(function (err) { $('svc-error').textContent = err.message; });
  });

  /* ---------- messages ---------- */
  loaders.messages = function () {
    api('messages').then(function (d) {
      var wrap = $('msg-list'); clear(wrap);
      $('msg-empty').hidden = d.messages.length > 0;
      d.messages.forEach(function (m) {
        var cb = el('input', { type: 'checkbox' }); cb.checked = m.handled;
        cb.addEventListener('change', function () { api('mark-message', { body: { id: m.id, handled: cb.checked } }); });
        wrap.appendChild(el('article', { class: 'ad-msg' + (m.handled ? ' is-handled' : '') }, [
          el('header', {}, [el('strong', { text: m.name }), el('span', { class: 'ad-muted', text: ' · ' + m.topic + ' · ' + when(m.created_at) })]),
          el('p', { class: 'ad-muted', text: [m.email, m.phone].filter(Boolean).join(' · ') }),
          el('p', { class: 'ad-msg-body', text: m.message }),
          el('label', { class: 'ad-check' }, [cb, ' Handled'])
        ]));
      });
    });
  };

  /* ---------- boot ---------- */
  api('me').then(showApp).catch(function (err) {
    if (err.status === 401) return;
    $('ad-boot').textContent = (err.status === 503 || err.status === 404 || err.status === 405 || err.status === 501)
      ? 'The admin area has not been configured on this deployment yet (database and admin credentials are required).'
      : 'Could not reach the admin service. ' + err.message;
  });
})();

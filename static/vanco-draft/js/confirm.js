/**
 * Booking Confirmation — renders the booking the server just saved
 * (passed via sessionStorage, never reconstructed from the URL).
 */
(function () {
  'use strict';
  var box = document.getElementById('confirm-details');
  if (!box) return;
  var data = null;
  try { data = JSON.parse(sessionStorage.getItem('vb_last_booking') || 'null'); } catch (e) { data = null; }
  var ref = new URLSearchParams(location.search).get('ref');
  if (!data || (ref && data.ref !== ref)) return;

  var TZ = 'America/Vancouver';
  var when = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(data.starts_at));
  var time = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(data.starts_at));
  var money = function (c) { return window.VB_formatPrice ? window.VB_formatPrice(c) : '$' + c / 100 + ' & Up'; };

  box.innerHTML = '';
  var lead = document.createElement('p');
  lead.className = 'vb-lede';
  lead.textContent = 'Your booking request has been saved and your time is being held. Vanco Beauty will review it and confirm your appointment with you directly.';
  box.appendChild(lead);

  var dl = document.createElement('dl');
  dl.className = 'vb-confirm-list';
  function row(label, value) {
    var d = document.createElement('div');
    var dt = document.createElement('dt'); dt.textContent = label;
    var dd = document.createElement('dd');
    if (value instanceof Node) dd.appendChild(value); else dd.textContent = value;
    d.appendChild(dt); d.appendChild(dd); dl.appendChild(d);
  }
  row('Reference', data.ref);
  row('Status', 'Request received — awaiting confirmation');
  row('Date', when);
  row('Time', time + ' (Pacific Time)');
  var ul = document.createElement('ul');
  (data.services || []).forEach(function (s) {
    var li = document.createElement('li'); li.textContent = s.name + ' — ' + money(s.price_cents); ul.appendChild(li);
  });
  row('Services', ul);
  row('Starting from', money(data.total_from_cents));
  row('Address', [data.address, data.city, data.postal_code].filter(Boolean).join(', '));
  box.appendChild(dl);

  var note = document.createElement('p');
  note.className = 'vb-small';
  note.textContent = 'Please keep your reference number. Prices are starting prices; the final price is confirmed with you. Need to change something? Contact Vanco Beauty and quote your reference.';
  box.appendChild(note);
})();

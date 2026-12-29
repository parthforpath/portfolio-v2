/**
 * Vanco Beauty — shared site behaviour (every page).
 * Header state, accessible Services & Pricing dropdown, mobile menu,
 * service-area map, Signature Services parallax fallback, live price hydration.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Header scroll state ---------- */
  var header = $('site-header');
  // Inner pages sit on light paper, so they always use the light header treatment.
  var lightPage = !document.body.classList.contains('is-home');
  // .at-top: large centred logo. Once scrolled it shrinks into the glass pill (css/site.css).
  function syncHeader() {
    if (!header) return;
    var moved = window.scrollY > 36;
    header.classList.toggle('scrolled', lightPage || moved);
    header.classList.toggle('at-top', !moved);
  }
  window.addEventListener('scroll', syncHeader, { passive: true });
  syncHeader();

  /* ---------- Services & Pricing dropdown (mouse, keyboard, touch) ---------- */
  var dd = $('nav-dropdown');
  var caret = $('dropdown-toggle');
  var menu = $('services-menu');
  if (dd && caret && menu) {
    var items = Array.prototype.slice.call(menu.querySelectorAll('a'));
    var hoverTimer = null;
    var setOpen = function (open) {
      dd.classList.toggle('is-open', open);
      caret.setAttribute('aria-expanded', String(open));
    };
    var isOpen = function () { return dd.classList.contains('is-open'); };

    caret.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!isOpen());
      // keyboard activation (detail 0): move focus into the menu once it is visible
      if (isOpen() && e.detail === 0 && items[0]) setTimeout(function () { items[0].focus(); }, 60);
    });
    caret.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); if (items[0]) setTimeout(function () { items[0].focus(); }, 60); }
    });
    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { setOpen(false); caret.focus(); }
    });
    document.addEventListener('click', function (e) { if (!dd.contains(e.target)) setOpen(false); });
    dd.addEventListener('focusout', function (e) {
      if (!dd.contains(e.relatedTarget)) setOpen(false);
    });
    // Hover opens on devices with a real pointer; touch uses the caret button.
    if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      dd.addEventListener('mouseenter', function () { clearTimeout(hoverTimer); setOpen(true); });
      dd.addEventListener('mouseleave', function () { hoverTimer = setTimeout(function () { setOpen(false); }, 160); });
    }
  }

  /* ---------- Mobile menu ---------- */
  var toggle = $('menu-toggle');
  var panel = $('mobile-menu');
  if (toggle && panel) {
    var setMenu = function (open) {
      panel.classList.toggle('open', open);
      panel.setAttribute('aria-hidden', String(!open));
      if ('inert' in panel) panel.inert = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('menu-open', open);
      if (open) { var first = panel.querySelector('a'); if (first) first.focus(); }
    };
    if ('inert' in panel) panel.inert = true;
    toggle.addEventListener('click', function () { setMenu(!panel.classList.contains('open')); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panel.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1260 && panel.classList.contains('open')) setMenu(false);
    });
  }
  var catToggle = $('mobile-cat-toggle');
  var catList = $('mobile-cat-list');
  if (catToggle && catList) {
    catToggle.addEventListener('click', function () {
      var open = !catList.classList.contains('is-open');
      catList.classList.toggle('is-open', open);
      catToggle.setAttribute('aria-expanded', String(open));
    });
  }

  /* ---------- Service-area map (Leaflet; homepage + Service Areas page) ---------- */
  var AREAS = [
    { name: 'Surrey', lat: 49.17, lng: -122.849, pos: 'below' },
    { name: 'Delta', lat: 49.0847, lng: -123.0587, pos: 'below' },
    { name: 'White Rock', lat: 49.0253, lng: -122.8029, pos: 'below' },
    { name: 'Langley', lat: 49.1042, lng: -122.6604, pos: 'below' },
    { name: 'Vancouver', lat: 49.2827, lng: -123.1207, pos: 'above' },
    { name: 'Burnaby', lat: 49.2488, lng: -122.9805, pos: 'above' },
    { name: 'Coquitlam', lat: 49.2838, lng: -122.7932, pos: 'above' },
    { name: 'New Westminster', lat: 49.2057, lng: -122.911, pos: 'left' }
  ];

  function initMap() {
    var mapEl = $('service-map');
    var chips = $('loc-chips');
    var map = null;
    var markers = {};
    var active = null;
    // Overall Google rating of the business (homepage only), the same on every pin.
    var rating = mapEl && mapEl.getAttribute('data-rating');

    function pinIcon(area, isActive) {
      var cls = ['vb-pin'];
      if (isActive) cls.push('is-active');
      if (area.pos !== 'below') cls.push('pos-' + area.pos);
      return L.divIcon({
        className: 'vb-pin-wrapper',
        html: '<div class="' + cls.join(' ') + '"><span class="vb-pin-dot" aria-hidden="true"></span>' +
          '<div class="vb-pin-card"><span class="vb-pin-name">' + area.name + '</span>' +
          (rating ? '<span class="vb-pin-rating">' + rating + ' <span class="vb-pin-stars" aria-hidden="true">★★★★★</span><span class="vb-pin-star-sm" aria-hidden="true">★</span></span>' : '') +
          '</div></div>',
        iconSize: [0, 0], iconAnchor: [0, 0]
      });
    }

    function select(name) {
      active = name;
      if (chips) {
        chips.querySelectorAll('.loc-chip').forEach(function (b) {
          var on = b.getAttribute('data-city') === name;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
      }
      if (map) {
        AREAS.forEach(function (a) {
          var m = markers[a.name];
          if (!m) return;
          m.setIcon(pinIcon(a, a.name === name));
          m.setZIndexOffset(a.name === name ? 1000 : 100);
        });
      }
    }

    function fit() {
      if (!map) return;
      var wide = window.innerWidth > 860;
      var homeLayout = mapEl.classList.contains('loc-map-canvas');
      var right = homeLayout && wide ? Math.round(mapEl.clientWidth * (window.innerWidth <= 1120 ? 0.52 : 0.45)) : 40;
      map.fitBounds(L.latLngBounds(AREAS.map(function (a) { return [a.lat, a.lng]; })), {
        paddingTopLeft: [40, homeLayout ? (wide ? 120 : 104) : (wide ? 90 : 60)], paddingBottomRight: [right, homeLayout ? (wide ? 110 : 104) : (wide ? 70 : 50)], maxZoom: 11, animate: false
      });
    }

    if (mapEl && typeof L !== 'undefined') {
      map = L.map(mapEl, { center: [49.16, -122.9], zoom: 10, scrollWheelZoom: false, zoomSnap: 0.25, zoomControl: false });
      L.control.zoom({ position: 'bottomleft' }).addTo(map);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 16, attribution: 'Tiles &copy; Esri'
      }).addTo(map);
      AREAS.forEach(function (a) {
        var m = L.marker([a.lat, a.lng], { icon: pinIcon(a, false), keyboard: false, title: a.name }).addTo(map);
        m.on('click', function () { select(a.name); });
        markers[a.name] = m;
      });
      fit();
      var t = null;
      window.addEventListener('resize', function () {
        clearTimeout(t);
        t = setTimeout(function () { map.invalidateSize(); fit(); }, 160);
      });
    } else if (mapEl) {
      mapEl.classList.add('is-unavailable');
    }
    if (chips) {
      chips.addEventListener('click', function (e) {
        var chip = e.target.closest('.loc-chip[data-city]');
        if (chip) select(chip.getAttribute('data-city'));
      });
    }
    select(active || 'Surrey');
  }
  document.addEventListener('DOMContentLoaded', initMap);

  /* ---------- Signature Services parallax fallback ---------- */
  var tSection = $('treatments');
  var tImg = tSection && tSection.querySelector('.treatments-bg-img');
  if (tSection && tImg && !prefersReduced &&
      !(window.CSS && CSS.supports && CSS.supports('(animation-timeline: view()) and (animation-range: entry)'))) {
    var update = function () {
      var r = tSection.getBoundingClientRect();
      var vh = window.innerHeight || 900;
      if (r.bottom > 0 && r.top < vh) {
        var p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        tImg.style.transform = 'translateY(' + (-4 + p * 8).toFixed(2) + '%) scale(' + (1.02 + p * 0.14).toFixed(3) + ')';
      }
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- Scroll reveals ----------
     Only elements still below the fold are hidden, so above-the-fold content never
     flashes. Classes are removed afterwards so hover transitions work normally. */
  var REVEAL = '.vb-section-head, .vb-home-intro-head, .vb-home-intro-cols > div, .vb-prose, ' +
    '.vb-trust-item, .vb-card, .vb-steps > li, .vb-why-grid > li, .vb-pillar-grid > article, ' +
    '.ab-story-copy > p, .ab-tiles > li, .ab-steps > li, .ab-approach-media, .ab-list > li, .ab-value-grid > li, ' +
    '.vb-cert, .vb-quick-form, .vb-sapna-media, .vb-sapna-copy, .vb-related-list > li, .vb-cat-head, .vb-price-note, .vb-price-row, ' +
    '.vb-cta-copy, .vb-cta > .vb-actions, .vb-faq-group > h2, .vb-faq-item, .home-faq-head, .home-faq-link, ' +
    '.treatments-head > *, .service-row, .reviews-stage-copy, .reviews-score, .review-card, .loc-content > *, ' +
    '.vb-area-list > li, .vb-contact-info, .vb-legal-body > section, .vb-footer-brand, .vb-footer-cols > div';
  if (!prefersReduced && 'IntersectionObserver' in window) {
    var finish = function (el) {
      el.classList.remove('rv', 'rv-in');
      el.style.removeProperty('--rv-d');
    };
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        revealer.unobserve(e.target);
        e.target.classList.add('rv-in');
        setTimeout(finish, 2400, e.target);
      });
    }, { rootMargin: '0px 0px -7% 0px' });
    var fold = window.innerHeight;
    // read every position first, then write, to avoid layout thrash
    Array.prototype.filter.call(document.querySelectorAll(REVEAL), function (el) {
      return el.getBoundingClientRect().top > fold;
    }).forEach(function (el) {
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--rv-d', (i % 4) * 80 + 'ms');
      el.classList.add('rv');
      revealer.observe(el);
    });
    // never leave a keyboard user on hidden content
    document.addEventListener('focusin', function (e) {
      var el = e.target.closest && e.target.closest('.rv:not(.rv-in)');
      if (el) { revealer.unobserve(el); finish(el); }
    });
  }

  /* ---------- WhatsApp pill yields to footer ---------- */
  var footer = $('site-footer');
  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      document.body.classList.toggle('wa-compact', entries[0].isIntersecting);
    }).observe(footer);
  }

  /* ---------- Live prices (admin-managed) ---------- */
  var priceRows = document.querySelectorAll('[data-price-list] [data-service-id]');
  if (priceRows.length && window.fetch) {
    fetch('/api/services', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.services) return; // API not configured: keep published prices
        var byId = {};
        data.services.forEach(function (s) { byId[s.id] = s; });
        priceRows.forEach(function (row) {
          var s = byId[row.getAttribute('data-service-id')];
          if (!s) { row.hidden = true; return; } // deactivated by admin
          var el = row.querySelector('[data-price]');
          if (el) el.textContent = window.VB_formatPrice(s.price_cents);
          var name = row.querySelector('.vb-price-name');
          if (name && s.name) name.textContent = s.name;
        });
      })
      .catch(function () { /* offline or API unavailable: published prices remain */ });
  }

  window.VB_formatPrice = function (cents) {
    if (cents == null) return 'Price on request';
    var v = cents / 100;
    return '$' + (v % 1 === 0 ? v : v.toFixed(2)) + ' & Up';
  };
})();

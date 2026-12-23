/**
 * Vanco Beauty by Sapna — landing page interactions (v2)
 * - Floating iOS liquid glass header scroll state + active section highlight
 * - Mobile / hamburger menu
 * - Newsletter subscribe validation
 * - Interactive Metro Vancouver Leaflet map with 8 rated location pins
 * - Unified single-section booking & checkout:
 *   left = services + date & time (9 AM – 6 PM)
 *   right = complete checkout summary, payment note, details & confirmation
 */

(function () {
  'use strict';

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = function (id) { return document.getElementById(id); };

  /* ---------- Header scroll state & active nav highlight ---------- */
  const header = $('site-header');
  function syncHeader() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 36);
  }
  window.addEventListener('scroll', syncHeader, { passive: true });
  syncHeader();

  const navLinks = Array.prototype.slice.call(document.querySelectorAll('.glass-nav-link'));
  const navTargets = navLinks.map(function (link) {
    const id = link.getAttribute('href').replace(/^#/, '');
    return { link: link, el: $(id) };
  }).filter(function (item) { return Boolean(item.el); });

  if (navTargets.length && 'IntersectionObserver' in window) {
    const visibleSections = new Map();
    const navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        visibleSections.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0);
      });
      let best = null;
      let bestRatio = 0;
      navTargets.forEach(function (item) {
        const r = visibleSections.get(item.el) || 0;
        if (r > bestRatio) {
          bestRatio = r;
          best = item;
        }
      });
      navTargets.forEach(function (item) {
        item.link.classList.toggle('is-active', item === best);
      });
    }, { threshold: [0.1, 0.3, 0.6], rootMargin: '-20% 0px -35% 0px' });
    navTargets.forEach(function (item) { navObserver.observe(item.el); });
  }

  /* ---------- Mobile / hamburger menu ---------- */
  const toggle = $('menu-toggle');
  const panel = $('mobile-menu');

  function setMenu(open) {
    if (!toggle || !panel) return;
    panel.classList.toggle('open', open);
    panel.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
    document.body.classList.toggle('menu-open', open);
  }

  if (toggle && panel) {
    toggle.addEventListener('click', function () {
      setMenu(!panel.classList.contains('open'));
    });

    panel.querySelectorAll('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenu(false);
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panel.classList.contains('open')) {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  /* ---------- Newsletter subscribe ---------- */
  const subForm = $('subscribe-form');
  const subEmail = $('sub-email');
  const subCheck = $('sub-check');
  const subMsg = $('sub-msg');

  if (subForm && subEmail && subCheck && subMsg) {
    subForm.addEventListener('submit', function (e) {
      e.preventDefault();
      subMsg.classList.remove('error');

      const value = subEmail.value.trim();
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

      if (!validEmail) {
        subMsg.textContent = 'Please enter a valid email address.';
        subMsg.classList.add('error');
        subEmail.focus();
        return;
      }
      if (!subCheck.checked) {
        subMsg.textContent = 'Please tick the box to confirm your subscription.';
        subMsg.classList.add('error');
        subCheck.focus();
        return;
      }

      subMsg.textContent = "Thank you! You're subscribed — we'll be in touch soon.";
      subForm.reset();
    });
  }

  /* =========================================================
     INTERACTIVE SERVICE AREAS MAP (Leaflet + 8 rated pins)
     ========================================================= */
  const SERVICE_AREAS = [
    { name: 'Surrey', lat: 49.1700, lng: -122.8490, rating: '4.9', stars: '★★★★★', isBase: true, pos: 'below' },
    { name: 'Delta', lat: 49.0847, lng: -123.0587, rating: '4.8', stars: '★★★★★', pos: 'below' },
    { name: 'White Rock', lat: 49.0253, lng: -122.8029, rating: '4.7', stars: '★★★★☆', pos: 'below' },
    { name: 'Langley', lat: 49.1042, lng: -122.6604, rating: '4.6', stars: '★★★★☆', pos: 'below' },
    { name: 'Vancouver', lat: 49.2827, lng: -123.1207, rating: '4.9', stars: '★★★★★', pos: 'above' },
    { name: 'Burnaby', lat: 49.2488, lng: -122.9805, rating: '4.8', stars: '★★★★★', pos: 'above' },
    { name: 'Coquitlam', lat: 49.2838, lng: -122.7932, rating: '4.5', stars: '★★★★☆', pos: 'above' },
    { name: 'New Westminster', lat: 49.2057, lng: -122.9110, rating: '4.7', stars: '★★★★☆', pos: 'left' }
  ];

  const mapEl = $('service-map');
  const locChipsWrap = $('loc-chips');
  let activeCity = 'Surrey';
  let mapInstance = null;
  const markerByCity = {};

  function buildPinIcon(area, isActive) {
    const classes = ['vb-pin'];
    if (area.isBase) classes.push('is-base');
    if (isActive) classes.push('is-active');
    if (area.pos === 'above') classes.push('pos-above');
    if (area.pos === 'left') classes.push('pos-left');
    if (area.pos === 'right') classes.push('pos-right');

    const html =
      '<div class="' + classes.join(' ') + '" data-pin="' + area.name + '" role="button" tabindex="0" aria-label="' +
      area.name + ' — rated ' + area.rating + ' out of 5 stars">' +
        '<span class="vb-pin-dot" aria-hidden="true"></span>' +
        '<div class="vb-pin-card">' +
          '<span class="vb-pin-name">' + area.name + '</span>' +
          '<span class="vb-pin-rating">' + area.rating +
            ' <span class="vb-pin-stars" aria-hidden="true">' + area.stars + '</span>' +
            '<span class="vb-pin-star-sm" aria-hidden="true">★</span>' +
          '</span>' +
        '</div>' +
      '</div>';

    return L.divIcon({
      className: 'vb-pin-wrapper',
      html: html,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });
  }

  function fitServiceMap() {
    if (!mapInstance || typeof L === 'undefined') return;
    const isDesktop = window.innerWidth > 860;
    const isTablet = isDesktop && window.innerWidth <= 1120;
    const bounds = L.latLngBounds(SERVICE_AREAS.map(function (a) { return [a.lat, a.lng]; }));
    const rightPad = isDesktop
      ? (isTablet ? Math.round(mapEl.clientWidth * 0.52) : Math.round(mapEl.clientWidth * 0.45))
      : 42;
    const leftPad = isDesktop ? 56 : 42;
    mapInstance.fitBounds(bounds, {
      paddingTopLeft: [leftPad, isDesktop ? 112 : 76],
      paddingBottomRight: [rightPad, isDesktop ? 92 : 66],
      maxZoom: 11,
      animate: false
    });
  }

  function selectCity(cityName, shouldScrollToMap) {
    const area = SERVICE_AREAS.filter(function (a) { return a.name === cityName; })[0];
    if (!area) return;
    activeCity = cityName;

    if (locChipsWrap) {
      locChipsWrap.querySelectorAll('.loc-chip').forEach(function (btn) {
        const match = btn.dataset.city === cityName;
        btn.classList.toggle('is-active', match);
        btn.setAttribute('aria-pressed', String(match));
      });
    }

    if (mapInstance && typeof L !== 'undefined') {
      SERVICE_AREAS.forEach(function (a) {
        const m = markerByCity[a.name];
        if (!m) return;
        const active = a.name === cityName;
        m.setIcon(buildPinIcon(a, active));
        m.setZIndexOffset(active ? 1000 : (a.isBase ? 500 : 100));
      });

      const citySelectEl = $('bk-city');
      if (citySelectEl && !citySelectEl.value) {
        citySelectEl.value = cityName;
        updateSummary();
      }
    }

    if (shouldScrollToMap && mapEl) {
      const locSection = $('locations');
      if (locSection) locSection.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  }

  if (mapEl && typeof L !== 'undefined') {
    mapInstance = L.map(mapEl, {
      center: [49.16, -122.90],
      zoom: 10,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(mapInstance);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
    }).addTo(mapInstance);

    SERVICE_AREAS.forEach(function (area) {
      const isActive = area.name === activeCity;
      const marker = L.marker([area.lat, area.lng], {
        icon: buildPinIcon(area, isActive),
        zIndexOffset: isActive ? 1000 : (area.isBase ? 500 : 100)
      }).addTo(mapInstance);

      marker.on('click', function () {
        selectCity(area.name, false);
      });

      markerByCity[area.name] = marker;
    });

    fitServiceMap();

    let resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        mapInstance.invalidateSize();
        fitServiceMap();
      }, 160);
    });
  }

  if (locChipsWrap) {
    locChipsWrap.addEventListener('click', function (e) {
      const chip = e.target.closest('.loc-chip[data-city]');
      if (!chip) return;
      selectCity(chip.dataset.city, false);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.g-label[data-city]'), function (cell) {
    cell.addEventListener('click', function () {
      selectCity(cell.dataset.city, true);
    });
  });

  /* =========================================================
     UNIFIED BOOKING & CHECKOUT
     ========================================================= */

  const bookingSection = $('booking');
  const bookingShell = $('booking-shell');
  const bookingForm = $('booking-form');
  if (!bookingSection || !bookingForm) return;

  /* Service catalogue — transcribed from Sapna's price list.
     Prices are "from" starting prices in CAD. Durations are
     planning estimates pending Sapna's confirmation. */
  const CATEGORIES = [
    {
      id: 'facials',
      label: 'Facials & Skincare',
      services: [
        { id: 'f-detan-pack', name: 'Detan Pack with Kojic & Milk', price: 15, mins: 30 },
        { id: 'f-bleach', name: 'Facial Bleach', price: 15, mins: 30 },
        { id: 'f-blackhead', name: 'Blackhead Remove + Jelly Mask', price: 30, mins: 40 },
        { id: 'f-cleanup', name: 'Cleanup', price: 40, mins: 45 },
        { id: 'f-cleanup-jelly', name: 'Cleanup with Jelly Mask', price: 50, mins: 50 },
        { id: 'f-fruit', name: 'Fruit Facial', price: 50, mins: 60 },
        { id: 'f-sensitive', name: 'Sensitive Skin Facial', price: 60, mins: 60 },
        { id: 'f-acne', name: 'Acne Control Facial', price: 65, mins: 60 },
        { id: 'f-dtan', name: 'D-Tan Facial', price: 65, mins: 60 },
        { id: 'f-gold', name: 'Gold Facial', price: 70, mins: 75 },
        { id: 'f-diamond', name: 'Diamond Facial', price: 70, mins: 75 },
        { id: 'f-pigmentation', name: 'Pigmentation', price: 80, mins: 75 },
        { id: 'f-tightening', name: 'Face Tightening & Skin Firming', price: 85, mins: 75 },
        { id: 'f-whitening', name: '03+ Whitening Brightening Facial', price: 90, mins: 80 },
        { id: 'f-hydra', name: 'Hydra Glow Facial', price: 95, mins: 90 },
        { id: 'f-korean', name: 'Korean Glass Skin Facial', price: 110, mins: 90 }
      ]
    },
    {
      id: 'threading',
      label: 'Threading',
      services: [
        { id: 't-tint', name: 'Eyebrow Tint', price: 20, mins: 15 },
        { id: 't-brow', name: 'Eyebrow Thread', price: 10, mins: 10 },
        { id: 't-upperlip', name: 'Upper Lip', price: 5, mins: 5 },
        { id: 't-forehead', name: 'Forehead', price: 5, mins: 5 },
        { id: 't-sidelocks', name: 'Side Locks', price: 8, mins: 10 },
        { id: 't-full-face', name: 'Full Face (Eyebrows Not Included)', price: 25, mins: 20 },
        { id: 't-full-face-brows', name: 'Full Face (Eyebrows Included)', price: 30, mins: 25 }
      ]
    },
    {
      id: 'waxing',
      label: 'Waxing',
      services: [
        { id: 'w-eyebrow', name: 'Eyebrow', price: 15, mins: 10 },
        { id: 'w-upperlip', name: 'Upper Lip', price: 6, mins: 5 },
        { id: 'w-full-face-normal', name: 'Full Face (Normal Wax)', price: 20, mins: 20 },
        { id: 'w-full-face-bean', name: 'Full Face (Bean Wax)', price: 25, mins: 25 },
        { id: 'w-underarms-normal', name: 'Underarms (Normal Wax)', price: 12, mins: 15 },
        { id: 'w-underarms-bean', name: 'Underarms (Bean Wax)', price: 15, mins: 15 },
        { id: 'w-brazilian-normal', name: 'Brazilian (Normal Wax)', price: 40, mins: 30 },
        { id: 'w-brazilian-bean', name: 'Brazilian (Bean Wax)', price: 70, mins: 45 },
        { id: 'w-full-arms', name: 'Full Arms', price: 23, mins: 30 },
        { id: 'w-half-arms', name: 'Half Arms', price: 17, mins: 15 },
        { id: 'w-under-arms', name: 'Under Arms', price: 12, mins: 15 },
        { id: 'w-full-legs', name: 'Full Legs', price: 30, mins: 45 },
        { id: 'w-half-legs', name: 'Half Legs', price: 17, mins: 25 },
        { id: 'w-bikini', name: 'Bikini Line', price: 20, mins: 15 },
        { id: 'w-bump', name: 'Bump Wax', price: 15, mins: 10 },
        { id: 'w-full-back', name: 'Full Back', price: 20, mins: 25 },
        { id: 'w-full-front', name: 'Full Front', price: 20, mins: 25 },
        { id: 'w-full-body', name: 'Full Body with Brazilian', price: 130, mins: 150 }
      ]
    },
    {
      id: 'makeup',
      label: 'Makeup & Hairstyle',
      services: [
        { id: 'm-party', name: 'Party Makeup', price: 100, mins: 60 },
        { id: 'm-saree', name: 'Saree Draping', price: 40, mins: 30 },
        { id: 'm-updo', name: 'Up-Do Hair Style', price: 40, mins: 45 },
        { id: 'm-curls', name: 'Hair Curls', price: 35, mins: 30 },
        { id: 'm-ironing', name: 'Hair Ironing', price: 30, mins: 30 },
        { id: 'm-makeup-hair', name: 'Makeup with Hairstyle', price: 150, mins: 90 }
      ]
    }
  ];

  const SERVICE_INDEX = {};
  const SERVICE_ORDER = [];
  CATEGORIES.forEach(function (cat) {
    cat.services.forEach(function (svc) {
      SERVICE_INDEX[svc.id] = {
        id: svc.id,
        name: svc.name,
        price: svc.price,
        mins: svc.mins,
        categoryId: cat.id,
        categoryLabel: cat.label
      };
      SERVICE_ORDER.push(svc.id);
    });
  });

  const DAY_START = 9 * 60;   // 9:00 AM
  const DAY_END = 18 * 60;    // 6:00 PM
  const SLOT_STEP = 30;       // 30-minute start times
  const POOL_DAYS = 45;
  const DAY_WINDOW = 7;
  const STORAGE_KEY = 'vb-booked-slots-v1';
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WA_BASE = 'https://wa.me/16047350029?text=';

  const state = {
    confirmed: false,
    category: CATEGORIES[0].id,
    selected: new Map(),
    dateKey: null,
    time: null,
    windowStart: 0
  };

  /* ---------- DOM references ---------- */
  const catTabsEl = $('cat-tabs');
  const pickerEl = $('service-picker');
  const servicesStatusEl = $('services-status');
  const scheduleStatusEl = $('schedule-status');
  const dateStripEl = $('date-strip');
  const datePrevBtn = $('date-prev');
  const dateNextBtn = $('date-next');
  const timeGridEl = $('time-grid');
  const timeMessageEl = $('time-message');
  const summaryListEl = $('summary-list');
  const summaryDurationEl = $('summary-duration');
  const summarySubtotalEl = $('summary-subtotal');
  const summaryDiscountEl = $('summary-discount');
  const summaryTotalEl = $('summary-total');
  const summaryWhenEl = $('summary-when');
  const summaryAreaEl = $('summary-area');
  const bagBadgeEl = $('header-bag-count');
  const citySelect = $('bk-city');
  const detectLocationBtn = $('detect-location');
  const formErrorEl = $('booking-error');
  const confirmBtn = $('confirm-booking');
  const checkoutHintEl = $('checkout-hint');
  const confirmedPane = $('checkout-confirmed');
  const confirmNameEl = $('confirm-name');
  const confirmRefEl = $('confirm-ref');
  const confirmSummaryEl = $('confirm-summary');
  const confirmWaEl = $('confirm-wa');
  const bookAnotherBtn = $('book-another');

  /* ---------- Date, formatting, storage helpers ---------- */
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function dateKeyOf(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function parseKey(key) {
    const p = key.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function addDays(d, n) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    c.setDate(c.getDate() + n);
    return c;
  }
  function todayDate() {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function formatDateLong(key) {
    const d = parseKey(key);
    return WEEKDAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  function formatDateFull(key) {
    const d = parseKey(key);
    return WEEKDAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }
  function formatTime(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + pad2(m) + ' ' + suffix;
  }
  function formatDuration(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (!h) return m + ' min';
    return h + ' hr' + (m ? ' ' + m + ' min' : '');
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  const today = todayDate();
  const CLOSED_DATES = (function () {
    const y = today.getFullYear();
    return new Set([y + '-12-25', (y + 1) + '-01-01']);
  })();

  /* Default to the first open date so slots are immediately browsable */
  function findFirstOpenDate() {
    for (let i = 0; i < POOL_DAYS; i++) {
      const k = dateKeyOf(addDays(today, i));
      if (!CLOSED_DATES.has(k)) return k;
    }
    return null;
  }
  state.dateKey = findFirstOpenDate();

  function hashKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function loadLocalBookings() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      return {};
    }
  }
  function saveLocalBooking(key, mins) {
    try {
      const data = loadLocalBookings();
      const list = Array.isArray(data[key]) ? data[key] : [];
      if (list.indexOf(mins) === -1) list.push(mins);
      data[key] = list;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      /* storage unavailable — still works for this session */
    }
  }
  function getBookedSet(key) {
    const set = new Set();
    if (CLOSED_DATES.has(key)) return set;
    const h = hashKey(key);
    const candidates = [2, 5, 8, 11, 14, 16];
    candidates.forEach(function (idx, i) {
      if (((h >>> (i * 4)) & 7) < 3) set.add(DAY_START + idx * SLOT_STEP);
    });
    const local = loadLocalBookings()[key];
    if (Array.isArray(local)) local.forEach(function (m) { set.add(Number(m)); });
    return set;
  }
  function selectedIds() {
    return SERVICE_ORDER.filter(function (id) { return state.selected.has(id); });
  }
  function totals() {
    let price = 0;
    let mins = 0;
    selectedIds().forEach(function (id) {
      const s = SERVICE_INDEX[id];
      price += s.price;
      mins += s.mins;
    });
    return { price: price, mins: mins, count: state.selected.size };
  }
  function slotTimeList() {
    const out = [];
    for (let m = DAY_START; m <= DAY_END - SLOT_STEP; m += SLOT_STEP) out.push(m);
    return out;
  }
  function slotStatus(key, mins) {
    if (!key) return 'no-date';
    if (CLOSED_DATES.has(key)) return 'closed';
    if (getBookedSet(key).has(mins)) return 'booked';
    const total = totals();
    if (total.mins > 0 && mins + total.mins > DAY_END) return 'late';
    return 'available';
  }

  /* ---------- Rendering ---------- */
  function renderTabs() {
    catTabsEl.innerHTML = CATEGORIES.map(function (cat) {
      let count = 0;
      cat.services.forEach(function (s) { if (state.selected.has(s.id)) count++; });
      const active = cat.id === state.category;
      return '<button type="button" class="cat-tab' + (active ? ' is-active' : '') + '" role="tab" id="tab-' + cat.id +
        '" aria-selected="' + active + '" aria-controls="service-picker" data-cat="' + cat.id + '">' +
        escapeHtml(cat.label) + (count ? ' <span class="tab-count">· ' + count + '</span>' : '') + '</button>';
    }).join('');
  }

  function renderServices() {
    const cat = CATEGORIES.filter(function (c) { return c.id === state.category; })[0] || CATEGORIES[0];
    pickerEl.setAttribute('aria-labelledby', 'tab-' + cat.id);
    pickerEl.scrollTop = 0;
    pickerEl.innerHTML = cat.services.map(function (svc) {
      const selected = state.selected.has(svc.id);
      return '<button type="button" class="service-opt' + (selected ? ' is-selected' : '') + '" role="checkbox" aria-checked="' +
        selected + '" data-service-id="' + svc.id + '">' +
        '<span class="opt-check" aria-hidden="true"></span>' +
        '<span class="opt-body"><span class="opt-name">' + escapeHtml(svc.name) + '</span>' +
        '<span class="opt-meta">from $' + svc.price + ' · approx. ' + formatDuration(svc.mins) + '</span></span></button>';
    }).join('');
  }

  function renderDates() {
    const maxStart = Math.max(0, POOL_DAYS - DAY_WINDOW);
    if (state.windowStart > maxStart) state.windowStart = maxStart;
    if (state.windowStart < 0) state.windowStart = 0;
    datePrevBtn.disabled = state.windowStart === 0;
    dateNextBtn.disabled = state.windowStart >= maxStart;
    let html = '';
    for (let i = state.windowStart; i < state.windowStart + DAY_WINDOW && i < POOL_DAYS; i++) {
      const d = addDays(today, i);
      const key = dateKeyOf(d);
      const closed = CLOSED_DATES.has(key);
      const selected = state.dateKey === key;
      html += '<button type="button" class="date-chip' + (selected ? ' is-selected' : '') + '" data-date="' + key +
        '" aria-pressed="' + selected + '"' + (closed ? ' disabled' : '') +
        ' title="' + (closed ? 'Closed — please pick another day' : formatDateLong(key)) + '">' +
        '<span class="dc-day">' + WEEKDAYS[d.getDay()] + '</span>' +
        '<span class="dc-num">' + d.getDate() + '</span>' +
        '<span class="dc-month">' + (closed ? 'Closed' : MONTHS[d.getMonth()]) + '</span></button>';
    }
    dateStripEl.innerHTML = html;
  }

  function renderTimes() {
    const total = totals();
    let available = 0;
    let html = '';
    slotTimeList().forEach(function (mins) {
      const status = slotStatus(state.dateKey, mins);
      if (status === 'available') available++;
      const selected = status === 'available' && state.time === mins;
      let title = '';
      if (status === 'no-date') title = 'Select a date first';
      else if (status === 'booked') title = 'Already booked';
      else if (status === 'late') title = 'Not enough time before 6:00 PM';
      else if (status === 'closed') title = 'Closed';
      html += '<button type="button" class="time-slot' + (selected ? ' is-selected' : '') + '" data-time="' + mins +
        '" aria-pressed="' + selected + '"' + (status !== 'available' ? ' disabled' : '') +
        (title ? ' title="' + title + '"' : '') + '>' + formatTime(mins) + '</button>';
    });
    timeGridEl.innerHTML = html;

    let note = '';
    if (!state.dateKey) {
      note = 'Select a date above to see available start times (9:00 AM – 6:00 PM).';
    } else if (available === 0) {
      note = 'No start times left on ' + formatDateLong(state.dateKey) + (total.mins ? ' for a ' + formatDuration(total.mins) + ' booking' : '') + '. Please pick another date.';
    } else if (total.mins > 0) {
      note = available + ' start time' + (available === 1 ? '' : 's') + ' available on ' + formatDateLong(state.dateKey) +
        ' for your ' + formatDuration(total.mins) + ' booking. Slots that cannot finish by 6:00 PM are disabled.';
    } else {
      note = available + ' open start time' + (available === 1 ? '' : 's') + ' on ' + formatDateLong(state.dateKey) +
        '. Pick services above to filter slots by combined duration.';
    }
    timeMessageEl.textContent = note;

    if (scheduleStatusEl) {
      scheduleStatusEl.textContent = total.mins
        ? 'Fits ' + formatDuration(total.mins) + ' · by 6 PM'
        : '9:00 AM – 6:00 PM';
    }
  }

  function updateSummary() {
    const ids = selectedIds();
    const t = totals();

    if (servicesStatusEl) {
      servicesStatusEl.textContent = t.count + ' selected' + (t.mins ? ' · ' + formatDuration(t.mins) : '');
    }

    if (bagBadgeEl) {
      bagBadgeEl.textContent = String(t.count);
      bagBadgeEl.hidden = t.count === 0;
    }

    if (!ids.length) {
      summaryListEl.innerHTML = '<li class="summary-empty">No services selected yet — pick treatments on the left.</li>';
    } else {
      summaryListEl.innerHTML = ids.map(function (id) {
        const s = SERVICE_INDEX[id];
        return '<li class="summary-item"><span class="si-name">' + escapeHtml(s.name) +
          '<small>' + escapeHtml(s.categoryLabel) + ' · approx. ' + formatDuration(s.mins) + '</small></span>' +
          '<span class="si-right">$' + s.price + '+' +
          (!state.confirmed ? '<button type="button" class="si-remove" data-remove="' + id + '" aria-label="Remove ' + escapeHtml(s.name) + '">×</button>' : '') +
          '</span></li>';
      }).join('');
    }

    summaryDurationEl.textContent = t.mins ? formatDuration(t.mins) + ' (' + t.mins + ' min)' : '0 min';
    const discount = t.price ? Math.round(t.price * 0.15) : 0;
    const finalTotal = Math.max(0, t.price - discount);
    if (summarySubtotalEl) summarySubtotalEl.textContent = t.price ? '$' + t.price + '+' : '$0';
    if (summaryDiscountEl) summaryDiscountEl.textContent = discount ? '-$' + discount : '-$0';
    summaryTotalEl.textContent = finalTotal ? '$' + finalTotal + '+' : '$0';

    if (state.dateKey) {
      summaryWhenEl.textContent = formatDateLong(state.dateKey) + (state.time !== null ? ' · ' + formatTime(state.time) : ' · pick a time');
    } else {
      summaryWhenEl.textContent = 'Not selected';
    }
    summaryAreaEl.textContent = citySelect && citySelect.value ? citySelect.value : 'Not selected';

    const ready = t.count > 0 && state.dateKey && state.time !== null;
    if (confirmBtn) confirmBtn.classList.toggle('is-incomplete', !ready);
    if (checkoutHintEl) {
      if (!t.count && state.time === null) {
        checkoutHintEl.textContent = 'Select at least one service and a time slot on the left to confirm.';
      } else if (!t.count) {
        checkoutHintEl.textContent = 'Select at least one service on the left to continue.';
      } else if (!state.dateKey || state.time === null) {
        checkoutHintEl.textContent = 'Choose a date and time slot on the left to continue.';
      } else {
        checkoutHintEl.textContent = '15% first-booking discount applied · $0 due online today.';
      }
    }
  }

  function renderAll() {
    renderTabs();
    renderServices();
    renderDates();
    renderTimes();
    updateSummary();
  }

  function flashEl(el) {
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
  }

  function toggleService(id, forceRemove) {
    if (state.confirmed) return;
    const svc = SERVICE_INDEX[id];
    if (!svc) return;

    if (forceRemove || state.selected.has(id)) state.selected.delete(id);
    else state.selected.set(id, true);

    /* Drop chosen time if new combined duration no longer fits before 6 PM */
    if (state.time !== null && state.dateKey && slotStatus(state.dateKey, state.time) !== 'available') {
      state.time = null;
    }

    if (formErrorEl.textContent) formErrorEl.textContent = '';

    renderTabs();
    renderServices();
    renderTimes();
    updateSummary();
  }

  /* ---------- Details validation ---------- */
  const validators = {
    'bk-name': function (v) { return v.trim().length >= 2 ? '' : 'Please enter your full name.'; },
    'bk-phone': function (v) {
      const digits = v.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15 ? '' : 'Enter a valid phone number (10 digits).';
    },
    'bk-city': function (v) { return v ? '' : 'Please select your city.'; },
    'bk-address': function (v) { return v.trim().length >= 5 ? '' : 'Please enter your home address.'; }
  };

  function showFieldError(el, message) {
    const field = el.closest('.field');
    const errorEl = bookingForm.querySelector('[data-error-for="' + el.id + '"]');
    if (field) field.classList.toggle('has-error', Boolean(message));
    if (errorEl) errorEl.textContent = message || '';
    if (message) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  }

  function validateDetails() {
    if (state.selected.size === 0) {
      formErrorEl.textContent = 'Please select at least one service on the left first.';
      const svcBlock = $('booking-services');
      if (svcBlock) svcBlock.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
      flashEl(pickerEl);
      return false;
    }
    if (!state.dateKey || state.time === null) {
      formErrorEl.textContent = 'Please choose an available date and start time on the left.';
      const schedBlock = $('booking-schedule');
      if (schedBlock) schedBlock.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
      flashEl(timeGridEl);
      return false;
    }

    let firstInvalid = null;
    Object.keys(validators).forEach(function (id) {
      const el = $(id);
      if (!el) return;
      const message = validators[id](el.value);
      showFieldError(el, message);
      if (message && !firstInvalid) firstInvalid = el;
    });
    if (firstInvalid) {
      formErrorEl.textContent = 'Please fix the highlighted fields to confirm your appointment.';
      firstInvalid.focus();
      return false;
    }
    formErrorEl.textContent = '';
    return true;
  }

  function clearErrorOnEdit(el) {
    if (!validators[el.id]) return;
    const wrap = el.closest('.field');
    if (wrap && wrap.classList.contains('has-error')) {
      showFieldError(el, validators[el.id](el.value));
      if (formErrorEl.textContent) formErrorEl.textContent = '';
    }
  }

  /* ---------- Confirmation ---------- */
  function addConfirmRow(dl, label, value) {
    if (value === null || value === undefined || value === '') return;
    const row = document.createElement('div');
    row.className = 'confirm-row';
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    row.appendChild(dt);
    row.appendChild(dd);
    dl.appendChild(row);
  }

  function finalizeBooking() {
    const t = totals();
    const discount = t.price ? Math.round(t.price * 0.15) : 0;
    const finalTotal = Math.max(0, t.price - discount);
    const ids = selectedIds();
    const name = $('bk-name').value.trim();
    const phone = $('bk-phone').value.trim();
    const city = $('bk-city').value;
    const address = $('bk-address').value.trim();
    const notes = $('bk-notes').value.trim();
    const dateLabel = formatDateFull(state.dateKey);
    const timeLabel = formatTime(state.time);
    const endLabel = formatTime(state.time + t.mins);
    const ref = 'VB-' + String(Math.floor(100000 + Math.random() * 900000));
    const servicesText = ids.map(function (id) {
      const s = SERVICE_INDEX[id];
      return '• ' + s.name + ' (' + formatDuration(s.mins) + ', from $' + s.price + '+)';
    }).join('\n');

    saveLocalBooking(state.dateKey, state.time);

    confirmNameEl.textContent = name.split(/\s+/)[0] || name;
    confirmRefEl.textContent = ref;

    confirmSummaryEl.innerHTML = '';
    const dl = document.createElement('dl');
    dl.className = 'confirm-list';
    addConfirmRow(dl, 'Reference', ref);
    addConfirmRow(dl, 'Services', servicesText);
    addConfirmRow(dl, 'Duration', formatDuration(t.mins) + ' (' + t.mins + ' min)');
    addConfirmRow(dl, 'Total', '$' + finalTotal + '+ (15% off $' + t.price + '+) — pay at appointment');
    addConfirmRow(dl, 'Date', dateLabel);
    addConfirmRow(dl, 'Time', timeLabel + ' – ' + endLabel);
    addConfirmRow(dl, 'Details', name + ' · ' + phone);
    addConfirmRow(dl, 'Address', address + ', ' + city + ', BC');
    addConfirmRow(dl, 'Notes', notes);
    confirmSummaryEl.appendChild(dl);

    const waText = [
      "Hi Sapna, I've submitted a booking request on the Vanco Beauty website.",
      'Reference: ' + ref,
      'Services:',
      servicesText,
      'Duration: ' + formatDuration(t.mins) + ' (' + t.mins + ' min)',
      'Subtotal (from): $' + t.price + '+',
      'First Booking (15% OFF): -$' + discount,
      'Estimated Total: $' + finalTotal + '+ (pay at appointment)',
      'Date: ' + dateLabel,
      'Time: ' + timeLabel + ' – ' + endLabel,
      'Name: ' + name,
      'Phone: ' + phone,
      'Address: ' + address + ', ' + city + ', BC',
      notes ? 'Notes: ' + notes : ''
    ].filter(Boolean).join('\n');
    confirmWaEl.href = WA_BASE + encodeURIComponent(waText);

    state.confirmed = true;
    bookingShell.classList.add('is-confirmed');
    bookingForm.hidden = true;
    confirmedPane.hidden = false;
    updateSummary();

    const heading = $('wz-4');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
    const checkoutPanel = $('booking-checkout');
    if (checkoutPanel && window.innerWidth <= 1100) {
      checkoutPanel.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* OpenStreetMap Nominatim reverse-geocode helper for address field */
  if (detectLocationBtn && 'geolocation' in navigator) {
    detectLocationBtn.addEventListener('click', function () {
      detectLocationBtn.classList.add('is-loading');
      navigator.geolocation.getCurrentPosition(function (pos) {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon))
          .then(function (r) { return r.json(); })
          .then(function (data) {
            const a = (data && data.address) || {};
            const street = [a.house_number, a.road].filter(Boolean).join(' ') || (data.display_name ? data.display_name.split(',')[0] : '');
            const addrInput = $('bk-address');
            if (addrInput && street) {
              addrInput.value = street;
              clearErrorOnEdit(addrInput);
            }
            const cityGuess = a.city || a.town || a.suburb || a.municipality || '';
            SERVICE_AREAS.forEach(function (area) {
              if (cityGuess.toLowerCase().indexOf(area.name.toLowerCase()) !== -1) {
                citySelect.value = area.name;
                selectCity(area.name, false);
                updateSummary();
              }
            });
          })
          .catch(function () { /* ignore network errors */ })
          .finally(function () { detectLocationBtn.classList.remove('is-loading'); });
      }, function () {
        detectLocationBtn.classList.remove('is-loading');
      }, { timeout: 8000 });
    });
  }

  /* Fallback scroll parallax + zoom for Treatments section when CSS view-timeline is unsupported */
  const treatmentsSection = $('treatments');
  const treatmentsBgImg = treatmentsSection && treatmentsSection.querySelector('.treatments-bg-img');
  if (treatmentsSection && treatmentsBgImg && !prefersReduced &&
      !(window.CSS && CSS.supports && CSS.supports('(animation-timeline: view()) and (animation-range: entry)'))) {
    const updateTreatmentsParallax = function () {
      const rect = treatmentsSection.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      if (rect.bottom > 0 && rect.top < vh) {
        const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
        const translateY = (-4 + progress * 8).toFixed(2);
        const scale = (1.02 + progress * 0.14).toFixed(3);
        treatmentsBgImg.style.transform = 'translateY(' + translateY + '%) scale(' + scale + ')';
      }
    };
    window.addEventListener('scroll', updateTreatmentsParallax, { passive: true });
    updateTreatmentsParallax();
  }

  function resetBooking() {
    state.confirmed = false;
    state.selected.clear();
    state.time = null;
    state.windowStart = 0;
    state.dateKey = findFirstOpenDate();
    bookingForm.reset();
    Object.keys(validators).forEach(function (id) {
      const el = $(id);
      if (el) showFieldError(el, '');
    });
    formErrorEl.textContent = '';
    bookingShell.classList.remove('is-confirmed');
    confirmedPane.hidden = true;
    bookingForm.hidden = false;
    renderAll();
    bookingSection.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------- Event wiring ---------- */
  catTabsEl.addEventListener('click', function (e) {
    const tab = e.target.closest('[data-cat]');
    if (!tab) return;
    state.category = tab.dataset.cat;
    renderTabs();
    renderServices();
    const active = catTabsEl.querySelector('.cat-tab.is-active');
    if (active) active.focus({ preventScroll: true });
  });

  pickerEl.addEventListener('click', function (e) {
    const opt = e.target.closest('[data-service-id]');
    if (!opt) return;
    const id = opt.dataset.serviceId;
    toggleService(id);
    const again = pickerEl.querySelector('[data-service-id="' + id + '"]');
    if (again) again.focus({ preventScroll: true });
  });

  summaryListEl.addEventListener('click', function (e) {
    const remove = e.target.closest('[data-remove]');
    if (!remove) return;
    toggleService(remove.dataset.remove, true);
  });

  datePrevBtn.addEventListener('click', function () {
    state.windowStart = Math.max(0, state.windowStart - DAY_WINDOW);
    renderDates();
  });

  dateNextBtn.addEventListener('click', function () {
    state.windowStart = Math.min(POOL_DAYS - DAY_WINDOW, state.windowStart + DAY_WINDOW);
    renderDates();
  });

  dateStripEl.addEventListener('click', function (e) {
    const chip = e.target.closest('[data-date]');
    if (!chip || chip.disabled) return;
    const key = chip.dataset.date;
    state.dateKey = key;
    if (state.time !== null && slotStatus(key, state.time) !== 'available') state.time = null;
    if (formErrorEl.textContent) formErrorEl.textContent = '';
    renderDates();
    renderTimes();
    updateSummary();
  });

  timeGridEl.addEventListener('click', function (e) {
    const slot = e.target.closest('[data-time]');
    if (!slot || slot.disabled) return;
    state.time = Number(slot.dataset.time);
    if (formErrorEl.textContent) formErrorEl.textContent = '';
    renderTimes();
    updateSummary();
  });

  citySelect.addEventListener('change', function () {
    updateSummary();
    if (citySelect.value) selectCity(citySelect.value, false);
  });

  bookingForm.addEventListener('input', function (e) {
    if (e.target && e.target.id) clearErrorOnEdit(e.target);
  });
  bookingForm.addEventListener('change', function (e) {
    if (e.target && e.target.id) clearErrorOnEdit(e.target);
  });

  bookingForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (state.confirmed) return;
    if (!validateDetails()) return;
    finalizeBooking();
  });

  bookAnotherBtn.addEventListener('click', resetBooking);

  /* ---------- Treatments "View" buttons → preselect category in booking ---------- */
  function jumpToCategory(catId) {
    const exists = CATEGORIES.some(function (c) { return c.id === catId; });
    if (!exists) return;

    if (state.confirmed) {
      resetBooking();
    }
    state.category = catId;
    renderTabs();
    renderServices();
    bookingSection.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    flashEl(pickerEl);
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-book]'), function (btn) {
    btn.addEventListener('click', function () {
      jumpToCategory(btn.dataset.book);
    });
  });

  /* Hide the floating "Free consultation" pill while booking or footer is on screen */
  const waWatchTargets = [bookingSection, $('site-footer')].filter(Boolean);
  if (waWatchTargets.length && 'IntersectionObserver' in window) {
    const waVisibility = new Map();
    const waObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { waVisibility.set(entry.target, entry.isIntersecting); });
      let anyVisible = false;
      waVisibility.forEach(function (v) { if (v) anyVisible = true; });
      document.body.classList.toggle('wa-compact', anyVisible);
    }, { threshold: 0 });
    waWatchTargets.forEach(function (el) { waObserver.observe(el); });
  }

  /* ---------- Init ---------- */
  renderAll();
})();

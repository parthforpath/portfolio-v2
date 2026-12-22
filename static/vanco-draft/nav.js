/* Header dropdown + mobile category submenu (shared by all pages) */
(function () {
  'use strict';

  var dd = document.getElementById('nav-dropdown');
  var toggle = document.getElementById('dropdown-toggle');
  if (dd && toggle) {
    function setDropdown(open) {
      dd.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      setDropdown(!dd.classList.contains('is-open'));
    });
    document.addEventListener('click', function (e) {
      if (!dd.contains(e.target)) setDropdown(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setDropdown(false);
    });
    dd.addEventListener('mouseleave', function () {
      setDropdown(false);
    });
  }

  var catToggle = document.getElementById('mobile-cat-toggle');
  var catList = document.getElementById('mobile-cat-list');
  if (catToggle && catList) {
    catToggle.addEventListener('click', function () {
      var open = !catList.classList.contains('is-open');
      catList.classList.toggle('is-open', open);
      catToggle.setAttribute('aria-expanded', String(open));
    });
  }

  /* Lightweight pages do not load script.js, so handle the hamburger here. */
  if (document.body && document.body.getAttribute('data-simple') === 'true') {
    var menuToggle = document.getElementById('menu-toggle');
    var panel = document.getElementById('mobile-menu');
    if (menuToggle && panel) {
      function setMenu(open) {
        panel.classList.toggle('open', open);
        panel.setAttribute('aria-hidden', String(!open));
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
        document.body.classList.toggle('menu-open', open);
      }
      menuToggle.addEventListener('click', function () {
        setMenu(!panel.classList.contains('open'));
      });
      panel.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () { setMenu(false); });
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && panel.classList.contains('open')) setMenu(false);
      });
    }
  }
})();

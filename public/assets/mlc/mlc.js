// mylocalcircle.us only (loaded by the Worker on that address, never on localconnect.site).
// The site is a landing page: no sign-up or sign-in, "mylocalcircle.us" branding.
(function () {
  // Never carry a sign-in on this address.
  try {
    Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token/.test(k)) localStorage.removeItem(k); });
  } catch (e) { /* storage off */ }

  function toast(msg) {
    var t = document.querySelector('.mlc-toast');
    if (!t) { t = document.createElement('div'); t.className = 'mlc-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, 3500);
  }
  var NOTE = 'Accounts aren’t open on mylocalcircle.us yet.';

  // Buttons that open Join / Sign in do nothing here (caught before the page's own handlers).
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-show], [data-view="auth"]');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
    if (e.isTrusted) toast(NOTE);
  }, true);
  Object.defineProperty(window, 'LCJoin', { configurable: true, get: function () { return function () { toast(NOTE); }; }, set: function () { /* keep ours */ } });

  // Wording that the page builds after it loads.
  var SWAPS = [
    [/yourname\.localconnect\.site/g, 'yourname.mylocalcircle.us'],
    [/(^|[^.\w-])localconnect\.site/g, '$1mylocalcircle.us'],
    [/LocalConnect/g, 'My Local Circle'],
  ];
  function fixText(node) {
    var v = node.nodeValue;
    if (!v || (v.indexOf('ocalconnect') < 0 && v.indexOf('ocalConnect') < 0)) return;
    var n = v; SWAPS.forEach(function (s) { n = n.replace(s[0], s[1]); });
    if (n !== v) node.nodeValue = n;
  }
  function walk(root) {
    if (root.nodeType === 3) return fixText(root);
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(root.nodeName)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), t;
    while ((t = w.nextNode())) fixText(t);
  }

  function ready() {
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') fixText(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });

    // The intro film shows localconnect.site: stop it and show a still mock-up instead.
    var film = document.querySelector('.hl-film'), vid = document.getElementById('hl-video');
    if (vid) { try { vid.pause(); vid.removeAttribute('autoplay'); vid.preload = 'none'; vid.play = function () { return Promise.resolve(); }; } catch (e) { /* ignore */ } }
    if (film && !film.querySelector('.mlc-mock')) {
      film.classList.add('mlc-film');
      var m = document.createElement('div');
      m.className = 'mlc-mock'; m.setAttribute('role', 'img');
      m.setAttribute('aria-label', 'A sample neighbor page at yourname.mylocalcircle.us');
      m.innerHTML = '<div class="mlc-mock-copy"><small>Free for neighbors</small><strong>Your own <em>free</em> web page.</strong>' +
        '<span>For a local business, a real estate agent, a home-services pro, or just you.</span></div>' +
        '<div class="mlc-browser" aria-hidden="true"><div class="mlc-bar"><i></i><i></i><i></i><b>yourname.mylocalcircle.us</b></div>' +
        '<div class="mlc-hero"></div><div class="mlc-line w1"></div><div class="mlc-line w2"></div><div class="mlc-line w3"></div>' +
        '<div class="mlc-btns"><span>Call</span><span>Message</span></div></div>';
      film.insertBefore(m, film.firstChild);
    }

    // The bar shown while previewing a town: no Join / Sign in.
    var gb = document.querySelector('#guest-bar .gb-text');
    if (gb) {
      var s = gb.querySelector('strong'), sp = gb.querySelector('span');
      if (s) s.textContent = 'Local news, events and weather for your ZIP code.';
      if (sp) sp.remove();
      var what = gb.querySelector('.gb-what');   // keeps the page's own "back to the landing page" handler
      if (what) what.textContent = 'About mylocalcircle.us';
    }
  }
  // "Facts about <town>" in the bottom-right corner (home page only). It follows the town the page shows
  // (the town card's own button, which this site hides), or the visitor's own town before that.
  function factsButton() {
    if (!document.getElementById('home-lp') || document.querySelector('.mlc-facts')) return;
    var a = document.createElement('a');
    a.className = 'mlc-facts'; a.href = '/map';
    a.innerHTML = '<svg viewBox="0 0 64 56" aria-hidden="true"><g stroke="#0d2a3a" stroke-width="1.5"><path d="M16 4l10 6v12l-10 6-10-6V10z" fill="#3E7FD6"/><path d="M38 4l10 6v12l-10 6-10-6V10z" fill="#e9b44c"/><path d="M27 22l10 6v12l-10 6-10-6V28z" fill="#e07b39"/><path d="M49 22l10 6v12l-10 6-10-6V28z" fill="#7FB2F0"/><path d="M5 22l10 6v12l-10 6-10-6V28z" fill="#9CC5F4" transform="translate(5 0)"/></g><path d="M27 24l7 6h-2.5v6h-9v-6H20z" fill="#fff" stroke="#1D3F70" stroke-width="1.2"/></svg>' +
      '<span><b>Facts about your town</b><small>Homes, commute, risks &amp; more</small></span>';
    document.body.appendChild(a);
    var title = a.querySelector('b');
    function set(zip, city) {
      if (!zip) return;
      a.href = '/map?zip=' + encodeURIComponent(zip) + '&view=map&facts=1';
      title.textContent = 'Facts about ' + (city || zip);
      a.setAttribute('aria-label', title.textContent + ': homes, commute, risks and more');
    }
    // The town card's button carries the town being shown.
    var src = document.getElementById('map-btn'), srcH = document.getElementById('map-btn-h');
    function follow() {
      var m = src && /[?&]zip=(\d{5})/.exec(src.getAttribute('href') || '');
      if (m) { set(m[1], srcH && srcH.textContent.replace(/^Facts about\s*/, '')); return true; }
      return false;
    }
    if (src) new MutationObserver(follow).observe(src, { attributes: true, attributeFilter: ['href'] });
    if (!follow()) {
      fetch('/api/whereami').then(function (r) { return r.ok ? r.json() : {}; }).then(function (w) {
        if (!follow() && w && w.postal) set(w.postal, w.city);
      }).catch(function () { /* stays "your town", opens the map */ });
    }
  }

  function start() { ready(); factsButton(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

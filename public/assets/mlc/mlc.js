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
      film.insertBefore(factsCard(), film.firstChild);
      // The film frame grows big over the page on hover; the facts card that sits in it here doesn't.
      ['mouseenter', 'mouseleave'].forEach(function (t) {
        film.addEventListener(t, function (e) { e.stopImmediatePropagation(); }, true);
      });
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
  // "Facts about <town>" fills the hero spot: a few Census facts for the visitor's ZIP (or the town the
  // page shows) and a link to the map's fact sheet. Data: map_areas (public read), one row per ZIP.
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co', KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
  function money(n) { return n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 9.95e6 ? 0 : 1).replace(/\.0$/, '') + 'M' : '$' + Math.round(n / 1000) + 'K'; }
  function factsCard() {
    var a = document.createElement('a');
    a.className = 'mlc-mock mlc-factcard'; a.href = '/map';
    a.innerHTML = '<div class="mlc-mock-copy"><small>Your town, by the numbers</small>' +
      '<strong>Facts about <em class="fc-town">your town</em></strong>' +
      '<span class="fc-sub">Homes, commute, risks &amp; more, from the U.S. Census.</span>' +
      '<span class="fc-go">Open the map →</span></div>' +
      '<div class="mlc-browser fc-sheet" aria-hidden="true"><div class="fc-head"><svg viewBox="0 0 64 56"><g stroke="#0d2a3a" stroke-width="1.5"><path d="M16 4l10 6v12l-10 6-10-6V10z" fill="#3E7FD6"/><path d="M38 4l10 6v12l-10 6-10-6V10z" fill="#e9b44c"/><path d="M27 22l10 6v12l-10 6-10-6V28z" fill="#e07b39"/><path d="M49 22l10 6v12l-10 6-10-6V28z" fill="#7FB2F0"/><path d="M5 22l10 6v12l-10 6-10-6V28z" fill="#9CC5F4" transform="translate(5 0)"/></g><path d="M27 24l7 6h-2.5v6h-9v-6H20z" fill="#fff" stroke="#1D3F70" stroke-width="1.2"/></svg>' +
      '<b class="fc-name">Your ZIP</b></div>' +
      '<dl><div><dt>Median home value</dt><dd data-k="home">—</dd></div><div><dt>Owner-occupied</dt><dd data-k="own">—</dd></div>' +
      '<div><dt>Average commute</dt><dd data-k="commute">—</dd></div><div><dt>Broadband at home</dt><dd data-k="bb">—</dd></div>' +
      '<div><dt>Population</dt><dd data-k="pop">—</dd></div></dl></div>';
    a.setAttribute('aria-label', 'Facts about your town: homes, commute, risks and more');
    var shown = null;
    function fill(zip, city) {
      if (!zip || zip === shown) return; shown = zip;
      a.href = '/map?zip=' + encodeURIComponent(zip) + '&view=map&facts=1';
      fetch(SB + '/rest/v1/map_areas?select=name,state,population,median_home_value,owner_pct,mean_commute_min,broadband_pct&kind=eq.zcta&geoid=eq.Z' + zip,
        { headers: { apikey: KEY } }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
        if (zip !== shown) return;
        var d = rows && rows[0] || {}, town = city || d.name || zip;
        a.querySelector('.fc-town').textContent = town;
        a.querySelector('.fc-name').textContent = 'ZIP ' + zip + (d.state ? ' · ' + d.state : '');
        a.setAttribute('aria-label', 'Facts about ' + town + ': homes, commute, risks and more');
        var v = {
          home: d.median_home_value ? money(d.median_home_value) : '—',
          own: d.owner_pct != null ? Math.round(d.owner_pct) + '%' : '—',
          commute: d.mean_commute_min != null ? Math.round(d.mean_commute_min) + ' min' : '—',
          bb: d.broadband_pct != null ? Math.round(d.broadband_pct) + '%' : '—',
          pop: d.population != null ? Number(d.population).toLocaleString('en-US') : '—',
        };
        a.querySelectorAll('dd[data-k]').forEach(function (dd) { dd.textContent = v[dd.getAttribute('data-k')]; });
      }).catch(function () { a.querySelector('.fc-town').textContent = city || 'your town'; });
    }
    // Follow the town the page shows (the town card's own button, hidden here), else the visitor's town.
    function follow() {
      var src = document.getElementById('map-btn'), h = document.getElementById('map-btn-h');
      var m = src && /[?&]zip=(\d{5})/.exec(src.getAttribute('href') || '');
      if (m) { fill(m[1], h && h.textContent.replace(/^Facts about\s*/, '')); return true; }
      return false;
    }
    setTimeout(function () {
      var src = document.getElementById('map-btn');
      if (src) new MutationObserver(follow).observe(src, { attributes: true, attributeFilter: ['href'] });
      if (!follow()) fetch('/api/whereami').then(function (r) { return r.ok ? r.json() : {}; })
        .then(function (w) { if (!follow() && w && w.postal) fill(w.postal, w.city); }).catch(function () {});
    }, 0);
    return a;
  }

  function start() { ready(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

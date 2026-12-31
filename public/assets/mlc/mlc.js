// Inside the portal's pop-up, pages drop their own header
if (window.self !== window.top && /^\/neighborhood-matcher/.test(location.pathname)) document.documentElement.classList.add('mlc-embed');
// The home page itself (not /mypage, not a member's name.mylocalcircle.us page)
var MLC_HOME = !window.MLC_MEMBER && !/^[a-z0-9-]+\.mylocalcircle\.us$/.test(location.hostname) && /^\/(index\.html)?$/.test(location.pathname);
var MLC_V = (function () { var c = document.currentScript; var m = c && /[?&]v=([\w-]+)/.exec(c.src); return m ? m[1] : String(Date.now()); })();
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

  // Buttons that open Join / Sign in do nothing here (caught before the page's own handlers). /mypage allows them.
  if (!window.MLC_MEMBER) document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-show], [data-view="auth"]');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
    if (e.isTrusted) toast(NOTE);
  }, true);
  if (!window.MLC_MEMBER) Object.defineProperty(window, 'LCJoin', { configurable: true, get: function () { return function () { toast(NOTE); }; }, set: function () { /* keep ours */ } });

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
    splitLayout();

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
  // Home page layout on this site (computers): left third = headline, ZIP box and a compact
  // "Everything local"; right two-thirds = "Facts about <town>", a fact sheet in the style of
  // karpathy.ai/usaciv. Data: the public map tables (map_areas, map_metros, map_county_disasters,
  // map_state_hazards, map_poi), the same Census / FEMA / NOAA figures as the map's facts panel.
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co', KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
  // U.S. figures (population-weighted over all 33,397 ZIPs, as on the map).
  var US = { value: 337100, own: 65.6, commute: 26.6, bb: 91.0 };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(n) { return n == null ? '–' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/0$/, '').replace(/\.0$/, '') + 'M' : '$' + Math.round(n / 1000) + 'K'; }
  function pct(n) { return n == null ? '–' : Math.round(n) + '%'; }
  function mins(n) { return n == null ? '–' : Math.round(n) + ' min'; }
  function num(n) { return n == null ? '–' : Number(n).toLocaleString('en-US'); }
  // Dec 24: tidy wildfire alerts: drop fires with no news in 21 days, and turn codes like "CA GNP 12008 TENNESSEE" into "Tennessee fire"
  function fixAlerts(d) {
    if (!d || typeof d !== 'object') return d;
    var cut = Date.now() - 21 * 864e5;
    function fx(list) {
      return list.filter(function (f) { return !f || !f.sent || Date.parse(f.sent) >= cut; }).map(function (f) {
        if (f && f.title) {
          var t = String(f.title).replace(/^[A-Z]{2}\s+[A-Z0-9]{2,6}\s+\d{3,8}\s+/, '').replace(/\b([A-Z])([A-Z'-]+)\b/g, function (m, a, b) { return a + b.toLowerCase(); }).trim();
          f.title = /\b(fire|complex)\b/i.test(t) ? t : t + ' fire';
        }
        return f;
      });
    }
    [d, d.alerts, d.us, d.state, d.world].forEach(function (o) { if (o && typeof o === 'object') ['fire', 'fires'].forEach(function (k) { if (Array.isArray(o[k])) o[k] = fx(o[k]); }); });
    return d;
  }
  function get(path) {
    return fetch(SB + '/rest/v1/' + path, { headers: { apikey: KEY } }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function miles(a, b, c, d) { var R = 3958.8, x = (d - b) * Math.PI / 180 * Math.cos((a + c) / 2 * Math.PI / 180), y = (c - a) * Math.PI / 180; return R * Math.hypot(x, y); }
  function title(s) { return String(s || '').toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }); }

  var ICON = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    car: '<path d="M5 16l1.5-5A2 2 0 0 1 8.4 9.5h7.2a2 2 0 0 1 1.9 1.5L19 16"/><rect x="3" y="16" width="18" height="4" rx="1.5"/><circle cx="7.5" cy="20" r="1"/><circle cx="16.5" cy="20" r="1"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/>',
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + '</svg>'; }

  function panelShell() {
    var el = document.createElement('aside');
    el.className = 'mlc-right mlc-civ civ-nofacts';   // Dec 20: just the map until Facts is clicked
    el.setAttribute('aria-label', 'Your town: map and facts');
    // The map on top; the facts below it in their own scrolling box.
    el.innerHTML = '<div class="civ-tabs">' +
        '<span class="civ-dim" role="group" aria-label="Map view"><button type="button" data-dim="2d" aria-pressed="false">2D</button><button type="button" data-dim="3d" aria-pressed="true">3D</button></span>' +
        '<span class="civ-where" aria-live="polite"></span></div>' +
      '<div class="civ-pane civ-pane-map" id="civ-pane-map"><iframe title="Map of your area" allow="fullscreen" allowfullscreen></iframe>' +
        '<div class="civ-zoombar" role="group" aria-label="Zoom the map"><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="1" aria-label="Zoom in">+</button><button type="button" data-zoom="0" class="civ-home" aria-label="Back to the town centre" title="Back to the town centre">⟲</button></div></div>' +
      '<section class="civ-pane civ-pane-facts" id="civ-pane-facts" aria-label="Facts about your town" tabindex="0"><div class="civ-loading">Loading facts about your town…</div></section>';
    // The map's bottom lines up with the "Weather and alerts" / "Homes" row on the left (wide screens only).
    function fitMap() {
      var f = el.querySelector('.civ-pane-map iframe'); if (!f) return;
      if (window.innerWidth < 1000) { f.style.height = ''; return; }
      var tile = [].slice.call(document.querySelectorAll('.mlc-town a, .mlc-town button')).filter(function (t) { return /^\s*Homes\s*$/.test(t.innerText || t.textContent); })[0];   // ends level with the Weather and alerts / Homes row
      if (MLC_HOME) { f.style.height = '570px'; return; }          // Dec 21: the home map keeps its size (570 px); the panels below make room
      var edit = document.querySelector('.mlc-hb-edit');          // Dec 20: the panel's bottom lines up with "Customize the layout of your page"
      if (edit && edit.offsetHeight) {
        var panel = el.getBoundingClientRect(), fr = f.getBoundingClientRect(), pad = Math.max(0, panel.bottom - fr.bottom);
        f.style.height = Math.max(380, Math.round(edit.getBoundingClientRect().bottom - fr.top - pad)) + 'px'; return;
      }
      if (!tile) { f.style.height = '570px'; return; }
      var h = Math.round(tile.getBoundingClientRect().bottom - f.getBoundingClientRect().top);
      f.style.height = Math.max(380, Math.min(h, 570)) + 'px';   // Dec 20: capped at about 570 px (the size Mandeep picked)
    }
    el.fitMap = fitMap;
    function setFacts(on) {
      el.classList.toggle('civ-nofacts', !on);
      var f = el.querySelector('.civ-pane-map iframe');
      if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'mlc-facts-state', on: on }, location.origin);
      setTimeout(fitMap, 30);
      try { f.contentWindow.dispatchEvent(new Event('resize')); } catch (e) { /* the map resizes itself */ }
    }
    el.setFacts = setFacts;
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-facts') return;
      var f = el.querySelector('.civ-pane-map iframe'); if (!f || e.source !== f.contentWindow) return;
      setFacts(!!e.data.on);
    });
    window.addEventListener('resize', fitMap);
    try { new ResizeObserver(fitMap).observe(document.body); } catch (e) { /* older browser: resize still works */ }
    setTimeout(fitMap, 300); setTimeout(fitMap, 1500);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMap);
    el.showTab = function (which) {                 // kept for callers: 'facts' brings the facts box into view
      if (which !== 'facts' || el.classList.contains('civ-nofacts')) return;
      var box = el.querySelector('.civ-pane-facts'), r = box.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight - 120) box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    };
    el.querySelector('.civ-zoombar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-zoom]'), f = el.querySelector('.civ-pane-map iframe');
      if (b && f && f.contentWindow) f.contentWindow.postMessage({ type: 'mlc-zoom', dir: +b.dataset.zoom }, location.origin);
    });
    return el;
  }

  function render(panel, zip, place, d, c, metro, dis, haz, near, nearAll) {
    var el = panel.querySelector('.civ-pane-facts');
    var town = place || title(d.name) || 'ZIP ' + zip;
    var vsUS = function (v, us, higherGood) {
      if (v == null || us == null) return '';
      var up = v > us, good = higherGood ? up : !up;
      return '<em class="' + (v === us ? '' : good ? 'good' : 'bad') + '">' + (up ? '▲' : v === us ? '' : '▼') + '</em>';
    };
    var tile = function (cls, ic, val, label, us) {
      return '<div class="civ-yield ' + cls + '"><span class="civ-yico">' + svg(ic) + '</span><b>' + esc(val) + '</b><small>' + esc(label) + '</small><i>' + esc(us) + '</i></div>';
    };
    var row = function (ic, label, v, cv, uv, f, higherGood) {
      return '<tr><th>' + svg(ic) + esc(label) + '</th><td class="v">' + esc(f(v)) + ' ' + vsUS(v, uv, higherGood) + '</td><td>' + esc(f(cv)) + '</td><td>' + esc(f(uv)) + '</td></tr>';
    };
    var maxDis = Math.max.apply(null, [1].concat(dis.map(function (x) { return x.declarations; })));
    var maxHaz = Math.max.apply(null, [1].concat(haz.map(function (x) { return Number(x.cost_musd); })));
    var g = metro && metro.growth_pct != null ? Number(metro.growth_pct) : null;
    panel.querySelector('.civ-where').textContent = town + ' · ZIP ' + zip;
    var overview =
      '<header class="civ-head"><div><p class="civ-kick">ZIP ' + esc(zip) + ' · ' + esc(d.state || '') + '</p>' +
        '<h2 class="civ-name">Facts about ' + esc(town) + '</h2>' +
        '<p class="civ-char"></p>' +
        '<p class="civ-pop"><b>' + num(d.population) + '</b> people' + (c && c.name ? ' · ' + esc(c.name) + ', ' + esc(c.state || d.state || '') : '') + '</p>' +
        (metro ? '<p class="civ-trend ' + (g > 0 ? 'up' : g < 0 ? 'down' : '') + '">' + (g > 0 ? '▲ ' : g < 0 ? '▼ ' : '') + esc(Math.abs(g)) + '% since 2020 · ' + esc(metro.name) + ' metro</p>' : '') +
      '</div></header>' +
      '<section><h3>Yields · vs the U.S.</h3><div class="civ-yields">' +
        tile('y-gold', 'home', money(d.median_home_value), 'Home value', 'US ' + money(US.value)) +
        tile('y-green', 'key', pct(d.owner_pct), 'Owners', 'US ' + pct(US.own)) +
        tile('y-blue', 'car', mins(d.mean_commute_min), 'Commute', 'US ' + mins(US.commute)) +
        tile('y-purple', 'wifi', pct(d.broadband_pct), 'Broadband', 'US ' + pct(US.bb)) +
        tile('y-orange', 'people', num(d.population), 'People', c && c.population ? 'County ' + num(c.population) : '') +
      '</div></section>' +
      '<div class="civ-cols"><section><h3>Housing &amp; daily life</h3><table class="civ-table"><thead><tr><th></th><th>This ZIP</th><th>County</th><th>U.S.</th></tr></thead><tbody>' +
        row('home', 'Median home value', d.median_home_value, c && c.median_home_value, US.value, money, false) +
        row('key', 'Owner-occupied', d.owner_pct, c && c.owner_pct, US.own, pct, true) +
        row('car', 'Average commute', d.mean_commute_min, c && c.mean_commute_min, US.commute, mins, false) +
        row('wifi', 'Broadband at home', d.broadband_pct, c && c.broadband_pct, US.bb, pct, true) +
        '<tr><th>' + svg('people') + 'Population</th><td class="v">' + num(d.population) + '</td><td>' + num(c && c.population) + '</td><td>–</td></tr>' +
      '</tbody></table>' +
      (near.length ? '<h3>Nearby</h3><ul class="civ-list">' + near.map(function (p) {
        return '<li><span>' + esc(p.name) + '</span><span>' + esc(p.kind) + ' · ' + p.mi.toFixed(1) + ' mi</span></li>'; }).join('') + '</ul>' : '') +
      '</section><section>' +
      (metro ? '<h3>Metro growth 2020–2025</h3><ul class="civ-bars"><li><span>' + esc(metro.name) + '</span><span>' + (g > 0 ? '+' : '') + esc(g) + '% · ' + num(metro.pop_2025) + '</span>' +
        '<i style="--w:' + Math.min(100, Math.abs(g) * 10) + '%" class="' + (g < 0 ? 'neg' : '') + '"></i></li></ul>' : '') +
      '<h3>Disaster declarations · ' + esc(c && c.name || 'county') + ' since 2000</h3><ul class="civ-bars">' +
        (dis.length ? dis.slice(0, 5).map(function (x) {
          return '<li><span>' + esc(x.incident_type) + '</span><span>' + esc(x.declarations) + ' · last ' + esc(x.last_declared) + '</span><i style="--w:' + Math.round(x.declarations / maxDis * 100) + '%"></i></li>'; }).join('')
          : '<li><span>None on record</span><span></span></li>') + '</ul>' +
      (haz.length ? '<h3>Costliest disaster types in ' + esc(d.state) + ', 1980–2024</h3><ul class="civ-bars">' + haz.map(function (h) {
        return '<li><span>' + esc(h.hazard) + '</span><span>' + esc(h.events) + ' events · $' + (Number(h.cost_musd) / 1000).toFixed(1) + 'B</span><i class="hz" style="--w:' + Math.round(Number(h.cost_musd) / maxHaz * 100) + '%"></i></li>'; }).join('') + '</ul>' : '') +
      '</section></div>' +
      '<p class="civ-src">U.S. Census ACS 2020–24, Census population estimates, FEMA and NOAA. Disaster counts are declarations, not damage.</p>';
    var hazardsHtml = '<h3>Disaster declarations · ' + esc(c && c.name || 'county') + ' since 2000</h3><ul class="civ-bars">' +
        (dis.length ? dis.slice(0, 5).map(function (x) {
          return '<li><span>' + esc(x.incident_type) + '</span><span>' + esc(x.declarations) + ' · last ' + esc(x.last_declared) + '</span><i style="--w:' + Math.round(x.declarations / maxDis * 100) + '%"></i></li>'; }).join('')
          : '<li><span>None on record</span><span></span></li>') + '</ul>' +
      (haz.length ? '<h3>Costliest disaster types in ' + esc(d.state) + ', 1980–2024</h3><ul class="civ-bars">' + haz.map(function (h) {
        return '<li><span>' + esc(h.hazard) + '</span><span>' + esc(h.events) + ' events · $' + (Number(h.cost_musd) / 1000).toFixed(1) + 'B</span><i class="hz" style="--w:' + Math.round(Number(h.cost_musd) / maxHaz * 100) + '%"></i></li>'; }).join('') + '</ul>' : '');
    var ctx = { zip: zip, town: town, d: d, c: c, metro: metro, nearAll: nearAll || near, overview: overview, hazardsHtml: hazardsHtml,
      acs: Promise.all([get('map_acs_extra?select=' + ACSCOLS + '&geoid=eq.Z' + zip), get('map_zip_buildings?select=buildings,footprint_m2,n_large&zip=eq.' + zip).catch(function () { return []; })])
        .then(function (r) { return Object.assign({}, r[0][0] || {}, bfig(r[1][0], d.land_sqmi, d.population)); }) };
    ctx.acs.then(function (z) {                     // the neighborhood's character, in the overview header
      if (!z.character) return;
      var line = '<p class="civ-char">' + esc(z.character) + ' · ' + num(z.buildings) + ' buildings · ' + esc(EXF.coverage.f(z.coverage)) + ' of the land built on</p>';
      ctx.overview = ctx.overview.replace('<p class="civ-char"></p>', line);
      var ph = panel.querySelector('.civ-char:empty'); if (ph) ph.outerHTML = line;
    });
    councilMount(panel, el, ctx);
  }

  // ---- the state, in the style of usaciv's state card (figures and ranks from states.json) ----
  var STATES = null, STATE_NAMES = { AL: 'Alabama', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  var statesP = fetch('/assets/mlc/states.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { STATES = j; return j; }).catch(function () { return null; });
  function big(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : num(n); }
  function stateBlock(st) {
    var S = STATES && STATES.states[st]; if (!S) return '';
    var of = STATES.of, rk = S.rank || {};
    var tile = function (cls, ic, val, label, r, us) {
      return '<div class="civ-yield ' + cls + '"><span class="civ-yico">' + svg(ic) + '</span><b>' + esc(val) + '</b><small>' + esc(label) + '</small>' +
        '<i>' + (r ? '#' + r + ' of ' + of : '') + (us ? ' · US ' + esc(us) : '') + '</i></div>';
    };
    var row = function (ic, label, v, uv, f, r) {
      return '<tr><th>' + svg(ic) + esc(label) + '</th><td class="v">' + esc(f(v)) + '</td><td>' + (r ? '#' + r : '–') + '</td><td>' + esc(uv == null ? '–' : f(uv)) + '</td></tr>';
    };
    var maxD = Math.max.apply(null, [1].concat(S.dis.map(function (x) { return x[1]; })));
    var maxH = Math.max.apply(null, [1].concat(S.haz.map(function (x) { return x[2]; })));
    var maxC = S.cities.length ? S.cities[0][1] : 1;
    return '<div class="civ-state">' +
      '<header class="civ-head civ-head-state"><div><p class="civ-kick">State · ' + esc(st) + '</p>' +
        '<h2 class="civ-name">' + esc(STATE_NAMES[st] || st) + '</h2>' +
        '<p class="civ-pop"><b>' + num(S.pop) + '</b> people · ' + num(S.counties) + ' counties · ' + num(S.zips) + ' ZIPs</p>' +
        '<p class="civ-trend">#' + rk.pop + ' of ' + of + ' by people (lower 48, D.C. and Hawaii)</p></div></header>' +
      '<section><h3>Yields · rank among states</h3><div class="civ-yields">' +
        tile('y-gold', 'home', money(S.value), 'Home value', rk.value) +
        tile('y-green', 'key', pct(S.own), 'Owners', rk.own) +
        tile('y-blue', 'car', mins(S.commute), 'Commute', rk.commute) +
        tile('y-purple', 'wifi', pct(S.bb), 'Broadband', rk.bb) +
        tile('y-orange', 'people', big(S.pop), 'People', rk.pop) +
      '</div></section>' +
      '<div class="civ-cols"><section><h3>Amenities &amp; housing</h3><table class="civ-table"><thead><tr><th></th><th>State</th><th>Rank</th><th>U.S.</th></tr></thead><tbody>' +
        row('home', 'Median home value', S.value, US.value, money, rk.value) +
        row('key', 'Owner-occupied', S.own, US.own, pct, rk.own) +
        row('car', 'Average commute', S.commute, US.commute, mins, rk.commute) +
        row('wifi', 'Broadband at home', S.bb, US.bb, pct, rk.bb) +
        '<tr><th>' + svg('people') + 'Population</th><td class="v">' + big(S.pop) + '</td><td>#' + rk.pop + '</td><td>–</td></tr>' +
      '</tbody></table>' +
      (S.cities.length ? '<h3>Biggest cities</h3><ul class="civ-bars">' + S.cities.map(function (c) {
        return '<li><span>' + esc(c[0]) + '</span><span>' + num(c[1]) + '</span><i class="ct" style="--w:' + Math.round(c[1] / maxC * 100) + '%"></i></li>'; }).join('') + '</ul>' : '') +
      '</section><section>' +
      '<h3>Disaster declarations since 2000 · ' + num(S.dis_total) + '</h3><ul class="civ-bars">' + (S.dis.length ? S.dis.map(function (x) {
        return '<li><span>' + esc(x[0]) + '</span><span>' + num(x[1]) + ' · last ' + esc(x[2]) + '</span><i style="--w:' + Math.round(x[1] / maxD * 100) + '%"></i></li>'; }).join('') : '<li><span>None on record</span><span></span></li>') + '</ul>' +
      (S.haz.length ? '<h3>Billion-dollar disasters 1980–2024 · $' + (S.haz_total[1] / 1000).toFixed(1) + 'B</h3><ul class="civ-bars">' + S.haz.map(function (h) {
        return '<li><span>' + esc(h[0]) + '</span><span>' + num(h[1]) + ' events · $' + (h[2] / 1000).toFixed(1) + 'B</span><i class="hz" style="--w:' + Math.round(h[2] / maxH * 100) + '%"></i></li>'; }).join('') + '</ul>' : '') +
      '</section></div>' +
      '<p class="civ-src">State figures are people-weighted over its ZIPs (ACS 2020–24). Ranks: 1 = most people, highest home value, most owners, shortest commute, most broadband. NOAA costs are CPI-adjusted; a disaster can touch several states.</p>' +
      '</div>';
  }

  // ---- Explorer: one figure for the ZIP, county, state and U.S., and the state's counties ranked ----
  // Like the metric list on karpathy.ai/usaciv. Census extras (age, income, ...) come from map_acs_extra.
  var EX = [
    ['Name', [['n_county', 'County'], ['n_state', 'State'], ['n_metro', 'Metro']]],
    ['People', [['pop', 'Population'], ['density', 'Density'], ['median_age', 'Median age'], ['foreign_born_pct', 'Born abroad']]],
    ['Land', [['land', 'Land area']]],
    ['Prosperity', [['median_income', 'Income'], ['value', 'Home value'], ['poverty_pct', 'Poverty'], ['own', 'Homeowners'], ['uninsured_pct', 'Uninsured']]],
    ['Knowledge', [['bachelors_pct', 'Degrees'], ['bb', 'Broadband']]],
    ['Daily life', [['commute', 'Commute']]],
    ['Hazards', [['disasters', 'Disasters']]],
    ['Military', [['veterans', 'Veterans'], ['veterans_pct', 'Veterans share'], ['armed_forces', 'Armed forces'], ['armed_forces_pct', 'Armed forces share']]],
  ];
  var EXF = {
    pop: { f: num, d: 'people' }, density: { f: function (v) { return v == null ? '–' : num(Math.round(v)) + ' / sq mi'; }, d: 'people per square mile of land' },
    median_age: { f: function (v) { return v == null ? '–' : Number(v).toFixed(1) + ' yrs'; }, d: 'median age of residents' },
    foreign_born_pct: { f: pct1, d: 'residents born outside the U.S.' },
    land: { f: function (v) { return v == null ? '–' : num(Math.round(v)) + ' sq mi'; }, d: 'land area' },
    median_income: { f: function (v) { return v == null ? '–' : '$' + num(Math.round(v)); }, d: 'median household income' },
    value: { f: money, d: 'median value of owner-occupied homes' },
    poverty_pct: { f: pct1, d: 'people below the poverty line' },
    own: { f: pct, d: 'occupied homes lived in by their owner' },
    uninsured_pct: { f: pct1, d: 'people without health insurance' },
    bachelors_pct: { f: pct1, d: 'adults 25+ with a bachelor’s degree or higher' },
    bb: { f: pct, d: 'homes with a broadband connection' },
    commute: { f: mins, d: 'average one-way commute' },
    disasters: { f: function (v) { return v == null ? '–' : num(v) + ' declarations'; }, d: 'FEMA disaster declarations since 2000' },
    veterans: { f: num, d: 'veterans (civilians 18+)' }, veterans_pct: { f: pct1, d: 'of civilians 18+ who are veterans' },
    armed_forces: { f: num, d: 'people serving in the armed forces' }, armed_forces_pct: { f: pct2, d: 'of people 16+ in the armed forces' },
    employment: { f: num, d: 'jobs, average over 2025 (where people work)' },
    avg_weekly_wage: { f: function (v) { return v == null ? '–' : '$' + num(v) + '/wk'; }, d: 'average weekly wage, 2025' },
    job_growth: { f: signPct, d: 'change in jobs, 2024 to 2025' },
    establishments: { f: num, d: 'business establishments, 2025' },
    gdp: { f: bigMoney, d: 'GDP, 2025 (current dollars)' },
    gdp_growth: { f: signPct, d: 'GDP change, 2024 to 2025 (current dollars)' },
    gdp_pc: { f: function (v) { return v == null ? '–' : '$' + num(Math.round(v)); }, d: 'GDP per resident, 2025' },
    buildings: { f: num, d: 'buildings seen in 2019 satellite imagery' },
    bld_density: { f: function (v) { return v == null ? '–' : num(Math.round(v)) + ' / sq mi'; }, d: 'buildings per square mile of land' },
    coverage: { f: function (v) { return v == null ? '–' : (v < 1 ? Number(v).toFixed(2) : Number(v).toFixed(1)) + '%'; }, d: 'share of the land covered by buildings' },
    avg_size: { f: function (v) { return v == null ? '–' : num(Math.round(v / 10) * 10) + ' sq ft'; }, d: 'average building footprint' },
    n_large: { f: num, d: 'very large buildings (footprint over 54,000 sq ft): warehouses, malls, campuses' },
  };
  // Building figures (GlobalBuildingAtlas outlines; heights are not used)
  function bfig(b, land, pop) {
    if (!b || !b.buildings) return {};
    land = land == null ? null : Number(land);
    var o = { buildings: Number(b.buildings), n_large: Number(b.n_large || 0),
      bld_density: land ? b.buildings / land : null,
      coverage: land ? Number(b.footprint_m2) / (land * 2589988) * 100 : null,
      avg_size: Number(b.footprint_m2) * 10.7639 / b.buildings,
      large_share: b.n_large / b.buildings * 100 };
    o.character = bldLabel(o);
    return o;
  }
  function bldLabel(f) {
    if (!f || !f.buildings) return null;
    var cov = f.coverage || 0, den = f.bld_density || 0, avg = f.avg_size || 0, lg = f.large_share || 0;
    if (cov >= 24 && avg >= 6000) return 'Downtown core';
    if (cov >= 24) return 'Dense city blocks';
    if (lg >= 5 || (lg >= 2 && cov >= 8)) return 'Industrial & commercial';
    if (cov >= 12 || den >= 2000) return 'Built-up neighborhood';
    if (cov >= 3 || den >= 300) return 'Suburban';
    if (den >= 30) return 'Semi-rural';
    return 'Rural & open land';
  }
  function signPct(v) { return v == null ? '–' : (v > 0 ? '+' : '') + Number(v).toFixed(1) + '%'; }
  function bigMoney(v) { if (v == null) return '–'; v = Number(v); return v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : '$' + Math.round(v / 1e6) + 'M'; }
  function econRow(j, g, pop) {                // jobs + GDP rows -> figure values
    var o = {};
    if (j) { o.employment = j.employment; o.avg_weekly_wage = j.avg_weekly_wage; o.job_growth = j.emp_change_pct == null ? null : Number(j.emp_change_pct); o.establishments = j.establishments; }
    if (g) { o.gdp = g.gdp_k == null ? null : g.gdp_k * 1000; o.gdp_growth = g.gdp_k && g.gdp_prev_k ? (g.gdp_k / g.gdp_prev_k - 1) * 100 : null;
      o.gdp_pc = g.gdp_k && pop ? g.gdp_k * 1000 / pop : null; o.gdp_top = g.top || []; o.gdp_year = g.year; }
    return o;
  }
  function pct1(v) { return v == null ? '–' : Number(v).toFixed(1) + '%'; }
  function pct2(v) { return v == null ? '–' : Number(v).toFixed(2) + '%'; }
  var ACSCOLS = 'geoid,median_age,foreign_born_pct,median_income,poverty_pct,uninsured_pct,bachelors_pct,veterans,veterans_pct,armed_forces,armed_forces_pct';
  var exCache = {};          // state -> Promise of { counties: [...], state: acs row, us: acs row }
  function stateData(st) {
    if (exCache[st]) return exCache[st];
    var fips = null;
    return exCache[st] = Promise.all([
      get('map_areas?select=geoid,name,population,land_sqmi,median_home_value,owner_pct,mean_commute_min,broadband_pct&kind=eq.county&state=eq.' + st),
      get('map_acs_extra?select=' + ACSCOLS + '&kind=eq.county&state=eq.' + st),
      get('map_acs_extra?select=' + ACSCOLS + '&geoid=in.(' + st + ',US)'),
    ]).then(function (r) {
      var acs = new Map(r[1].map(function (a) { return [a.geoid, a]; }));
      fips = r[0][0] ? r[0][0].geoid.slice(0, 2) : null;
      var dis0 = fips ? get('map_county_disasters?select=geoid,declarations&geoid=like.' + fips + '*') : Promise.resolve([]);
      var job0 = fips ? get('map_jobs?select=geoid,employment,avg_weekly_wage,emp_change_pct,establishments&or=(geoid.like.' + fips + '*,geoid.eq.US)') : Promise.resolve([]);
      var gdp0 = fips ? get('map_gdp?select=geoid,year,gdp_k,gdp_prev_k,top&or=(geoid.like.' + fips + '*,geoid.eq.US)') : Promise.resolve([]);
      var bld0 = fips ? get('map_county_buildings?select=geoid,buildings,footprint_m2,n_large,land_sqmi,population&or=(geoid.like.' + fips + '*,geoid.eq.US)') : Promise.resolve([]);
      return Promise.all([dis0, job0, gdp0, bld0]).then(function (rr) {
        var dis = rr[0], J = {}, G = {}, B = {};
        rr[1].forEach(function (x) { J[x.geoid] = x; }); rr[2].forEach(function (x) { G[x.geoid] = x; }); rr[3].forEach(function (x) { B[x.geoid] = x; });
        var dsum = {}; dis.forEach(function (x) { dsum[x.geoid] = (dsum[x.geoid] || 0) + x.declarations; });
        var counties = r[0].map(function (c) {
          var a = acs.get(c.geoid) || {};
          return Object.assign({}, a, { geoid: c.geoid, name: c.name, pop: c.population, land: c.land_sqmi == null ? null : Number(c.land_sqmi),
            density: c.population && c.land_sqmi ? c.population / Number(c.land_sqmi) : null, value: c.median_home_value, own: c.owner_pct == null ? null : Number(c.owner_pct),
            commute: c.mean_commute_min == null ? null : Number(c.mean_commute_min), bb: c.broadband_pct == null ? null : Number(c.broadband_pct), disasters: dsum[c.geoid] || 0 },
            econRow(J[c.geoid], G[c.geoid], c.population), bfig(B[c.geoid], c.land_sqmi, c.population));
        });
        var top = {}; r[2].forEach(function (a) { top[a.geoid] = a; });
        var S = STATES && STATES.states[st], usPop = 334186793;   // 50 states + D.C., ACS 2020–24 (same basis as the county and state figures)
        var bS = B[fips], bU = B.US;
        return { counties: counties, state: Object.assign({}, top[st] || {}, econRow(J[fips], G[fips], S && S.pop), bfig(bS, bS && bS.land_sqmi, bS && bS.population)),
          us: Object.assign({}, top.US || {}, econRow(J.US, G.US, null), bfig(bU, bU && bU.land_sqmi, bU && bU.population)), usPop: usPop };
      });
    });
  }
  function explorerShell() {
    var opts = EX.map(function (g) {
      return '<optgroup label="' + esc(g[0]) + '">' + g[1].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === 'pop' ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
    return '<section class="civ-explore"><div class="civ-ex-head"><h3>Explore the data</h3>' +
      '<label class="civ-ex-pick"><span>Figure</span><select class="civ-ex-select" aria-label="Figure to explore">' + opts + '</select></label></div>' +
      '<div class="civ-ex-body" aria-live="polite"><div class="civ-loading">Loading…</div></div></section>';
  }
  function explorerRender(panel, ctx, key) {
    var body = panel.querySelector('.civ-ex-body'); if (!body) return;
    var st = ctx.d.state, S = STATES && STATES.states[st];
    if (key.indexOf('n_') === 0) {
      var rows = key === 'n_county' ? [['County', ctx.c ? ctx.c.name + ', ' + st : '–'], ['ZIP', ctx.zip + ' · ' + (ctx.town || '')], ['People in county', ctx.c ? num(ctx.c.population) : '–']]
        : key === 'n_state' ? [['State', (STATE_NAMES[st] || st) + ' (' + st + ')'], ['People', S ? num(S.pop) : '–'], ['Counties · ZIPs', S ? num(S.counties) + ' · ' + num(S.zips) : '–']]
        : [['Metro', ctx.metro ? ctx.metro.name : 'Not in a metro area'], ['People (2025)', ctx.metro ? num(ctx.metro.pop_2025) : '–'], ['Change since 2020', ctx.metro ? (ctx.metro.growth_pct > 0 ? '+' : '') + ctx.metro.growth_pct + '%' : '–']];
      body.innerHTML = '<ul class="civ-list">' + rows.map(function (r) { return '<li><span>' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span></li>'; }).join('') + '</ul>';
      return;
    }
    body.innerHTML = '<div class="civ-loading">Loading…</div>';
    Promise.all([stateData(st), ctx.acs]).then(function (r) {
      var sd = r[0], za = r[1] || {}, F = EXF[key];
      var zipV = { pop: ctx.d.population, land: ctx.d.land_sqmi == null ? null : Number(ctx.d.land_sqmi), density: ctx.d.population && ctx.d.land_sqmi ? ctx.d.population / Number(ctx.d.land_sqmi) : null,
        value: ctx.d.median_home_value, own: ctx.d.owner_pct, commute: ctx.d.mean_commute_min, bb: ctx.d.broadband_pct, disasters: null }[key];
      if (zipV === undefined) zipV = za[key];
      var me = sd.counties.find(function (c) { return ctx.c && c.geoid === ctx.d.county_geoid; });
      var landSum = sd.counties.reduce(function (s, c) { return s + (c.land || 0); }, 0);
      var stV = { pop: S && S.pop, land: landSum || null, density: S && landSum ? S.pop / landSum : null, value: S && S.value, own: S && S.own, commute: S && S.commute, bb: S && S.bb, disasters: S && S.dis_total }[key];
      if (stV === undefined) stV = sd.state[key];
      var usV = { pop: STATES ? Object.keys(STATES.states).reduce(function (s, k) { return s + STATES.states[k].pop; }, 0) : null, land: null, density: null, value: US.value, own: US.own, commute: US.commute, bb: US.bb, disasters: null }[key];
      if (usV === undefined) usV = sd.us[key];
      var list = sd.counties.filter(function (c) { return c[key] != null; }).sort(function (a, b) { return b[key] - a[key]; });
      var myRank = me ? list.indexOf(me) + 1 : 0, maxV = list.length ? Math.max.apply(null, list.map(function (c) { return Math.abs(c[key]); })) || 1 : 1;
      var shown = list.slice(0, 10); if (me && myRank > 10) shown.push(me);
      body.innerHTML = '<p class="civ-ex-d">' + esc(F.d) + '</p>' +
        '<div class="civ-ex-vals">' +
          '<div><small>ZIP ' + esc(ctx.zip) + '</small><b>' + esc(F.f(zipV)) + '</b></div>' +
          '<div><small>' + esc(ctx.c ? ctx.c.name : 'County') + '</small><b>' + esc(F.f(me ? me[key] : null)) + '</b>' + (myRank ? '<i>#' + myRank + ' of ' + list.length + '</i>' : '') + '</div>' +
          '<div><small>' + esc(STATE_NAMES[st] || st) + '</small><b>' + esc(F.f(stV)) + '</b></div>' +
          '<div><small>U.S.</small><b>' + esc(F.f(usV)) + '</b></div>' +
        '</div>' +
        '<h3>' + esc(STATE_NAMES[st] || st) + ' counties, highest first</h3><ol class="civ-rank">' + shown.map(function (c) {
          var i = list.indexOf(c) + 1;
          return '<li class="' + (c === me ? 'me' : '') + '"><em>' + i + '</em><span>' + esc(c.name.replace(/ County$| Parish$/, '')) + '</span><b>' + esc(F.f(c[key])) + '</b><i style="--w:' + Math.round(Math.abs(c[key]) / maxV * 100) + '%"></i></li>';
        }).join('') + '</ol>' +
        (list.length > shown.length ? '<p class="civ-src">' + (list.length - shown.length) + ' more counties not shown.</p>' : '');
    });
  }

  // ---- "Your council": the Facts tab in the style of karpathy.ai/usaciv's advisors panel ----
  var MED = {   // medallion icons (24x24, white strokes)
    council: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="M3.5 11.5a3 3 0 0 1 3-3M20.5 11.5a3 3 0 0 0-3-3"/>',
    crown: '<path d="M4 18h16l1-10-5 4-4-6-4 6-5-4z"/><path d="M4 21h16"/>',
    bank: '<path d="M3 9l9-5 9 5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    house: '<path d="M3 11l9-7 9 7"/><path d="M6 10v10h12V10"/><circle cx="12" cy="14.5" r="2.2"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3A4.6 4.6 0 0 1 21 19"/>',
    book: '<path d="M12 6c-2-1.4-5-2-8-1.6V19c3-.4 6 .2 8 1.6 2-1.4 5-2 8-1.6V4.4c-3-.4-6 .2-8 1.6z"/><path d="M12 6v14.6"/>',
    wonder: '<path d="M12 3c1.5 3 4 4.6 4 8a4 4 0 0 1-8 0c0-1.7.8-3 1.8-4 .2 1.5 1 2.4 2 2.6C11.4 8 11 5.6 12 3z"/><path d="M8.5 20.5h7"/>',
    land: '<path d="M2.5 19l6.5-9 4 5.5 2.5-3 6 6.5z"/><circle cx="17" cy="6.5" r="2"/>',
    military: '<path d="M12 3l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 15.2 7 18l1.2-5.6L4 8.6l5.6-.6z"/>',
    factory: '<path d="M3 20V10l5 3v-3l5 3V5h4v15"/><path d="M2.5 20h19"/><path d="M7 16.5h2M12 16.5h2"/>',
    blocks: '<path d="M3 21V11h6v10M9 21V5h7v16M16 21v-8h5v8"/><path d="M2 21h20M12 8h1M12 11h1M12 14h1"/>',
    plane: '<path d="M10.5 21l1.4-5.6L5 13.2v-2l7.2 1.2L15 4.5h2l-.9 8.2 4.9 1v1.9l-5.2-.3-1.3 5.7z"/>',
  };
  function medal(icon, tint, size) {
    return '<span class="cv-medal" style="--tint:' + tint + ';--sz:' + (size || 52) + 'px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + MED[icon] + '</svg></span>';
  }
  var ADVISORS = [
    { id: 'overview', sec: 'Your town', role: 'Chancellor', name: 'Overview', icon: 'crown', tint: '#3A4D7A', bg: '#1A2236',
      d: 'Your ZIP and your state at a glance: homes, people, commute and risks.' },
    { id: 'economy', sec: 'Wealth and work', role: 'Treasurer', name: 'Economy', icon: 'bank', tint: '#9A6A2A', bg: '#2A2116',
      d: 'Household incomes, who is being left behind, and how the metro is growing.', figs: ['median_income', 'poverty_pct', 'uninsured_pct', 'metro'] },
    { id: 'work', role: 'Guildmaster', name: 'Jobs & Industry', icon: 'factory', tint: '#A0522D', bg: '#2A1C16',
      d: 'Jobs and wages where you live, how big the local economy is and what drives it.', figs: ['employment', 'avg_weekly_wage', 'job_growth', 'gdp', 'gdp_growth', 'gdp_pc'], extra: 'industry' },
    { id: 'housing', role: 'Steward of the Hearth', name: 'Prosperity & Housing', icon: 'house', tint: '#2F7D6B', bg: '#15282A',
      d: 'Home prices, who owns their home, and the daily commute.', figs: ['value', 'own', 'median_income', 'commute'] },
    { id: 'people', sec: 'People and land', role: 'Keeper of the Census', name: 'People', icon: 'people', tint: '#8E3B3B', bg: '#2A1A1C',
      d: 'Where people live, how old they are and how many were born abroad.', figs: ['pop', 'density', 'median_age', 'foreign_born_pct'] },
    { id: 'buildings', role: 'Master Builder', name: 'Buildings', icon: 'blocks', tint: '#6B5B95', bg: '#1F1B2E',
      d: 'How built-up the area is: how many buildings, how much land they cover and how big they are.', figs: ['buildings', 'bld_density', 'coverage', 'avg_size', 'n_large'], extra: 'character' },
    { id: 'knowledge', role: 'Royal Scholar', name: 'Knowledge', icon: 'book', tint: '#2F5C9A', bg: '#16213A',
      d: 'Degrees, broadband and the colleges nearby.', figs: ['bachelors_pct', 'bb'], extra: 'colleges' },
    { id: 'culture', role: 'Keeper of Wonders', name: 'Culture', icon: 'wonder', tint: '#7A3F8F', bg: '#241933',
      d: 'Parks and landmarks nearby, and the disasters places endure.', figs: ['disasters'], extra: 'wonders' },
    { id: 'land', role: 'Surveyor General', name: 'Land', icon: 'land', tint: '#4F7A2F', bg: '#1C2A18',
      d: 'How much land there is, how crowded it is and how it is divided.', figs: ['land', 'density'], extra: 'division' },
    { id: 'travel', sec: 'Getting around', role: 'Harbormaster', name: 'Airports & Travel', icon: 'plane', tint: '#2F7A9A', bg: '#152430',
      d: 'The commute, and the airports within reach with how many people fly from them.', figs: ['commute'], extra: 'airports' },
    { id: 'military', sec: 'Defense', role: 'General', name: 'Military', icon: 'military', tint: '#7A6A2A', bg: '#26231A',
      d: 'Veterans, and the people serving in the armed forces.', figs: ['veterans', 'veterans_pct', 'armed_forces', 'armed_forces_pct'] },
  ];
  var FIGNAME = { median_income: 'Household income', poverty_pct: 'Poverty', uninsured_pct: 'Uninsured', metro: 'Metro growth 2020–25',
    value: 'Home value', own: 'Homeowners', commute: 'Commute', pop: 'Population', density: 'Density', median_age: 'Median age',
    foreign_born_pct: 'Born abroad', bachelors_pct: 'Degrees', bb: 'Broadband', disasters: 'Disaster declarations', land: 'Land area',
    veterans: 'Veterans', veterans_pct: 'Veterans share', armed_forces: 'Armed forces', armed_forces_pct: 'Armed forces share',
    buildings: 'Buildings', bld_density: 'Building density', coverage: 'Land built on', avg_size: 'Typical building size', n_large: 'Very large buildings',
    employment: 'Jobs', avg_weekly_wage: 'Average wage', job_growth: 'Job growth', establishments: 'Businesses', gdp: 'GDP', gdp_growth: 'GDP growth', gdp_pc: 'GDP per resident' };

  // the four values (ZIP, county + rank, state, U.S.) and the state's counties for one figure
  function figVals(ctx, sd, za, key) {
    var st = ctx.d.state, S = STATES && STATES.states[st];
    var zipV = { pop: ctx.d.population, land: ctx.d.land_sqmi == null ? null : Number(ctx.d.land_sqmi), density: ctx.d.population && ctx.d.land_sqmi ? ctx.d.population / Number(ctx.d.land_sqmi) : null,
      value: ctx.d.median_home_value, own: ctx.d.owner_pct, commute: ctx.d.mean_commute_min, bb: ctx.d.broadband_pct, disasters: null }[key];
    if (zipV === undefined) zipV = za[key];
    var countyOnly = ['employment', 'avg_weekly_wage', 'job_growth', 'establishments', 'gdp', 'gdp_growth', 'gdp_pc'].indexOf(key) >= 0;
    var me = sd.counties.find(function (c) { return c.geoid === ctx.d.county_geoid; }) || null;
    var landSum = sd.counties.reduce(function (s, c) { return s + (c.land || 0); }, 0);
    var stV = { pop: S && S.pop, land: landSum || null, density: S && landSum ? S.pop / landSum : null, value: S && S.value, own: S && S.own, commute: S && S.commute, bb: S && S.bb, disasters: S && S.dis_total }[key];
    if (stV === undefined) stV = sd.state[key];
    var usV = { pop: STATES ? Object.keys(STATES.states).reduce(function (s, k) { return s + STATES.states[k].pop; }, 0) : null, land: null, density: null, value: US.value, own: US.own, commute: US.commute, bb: US.bb, disasters: null }[key];
    if (usV === undefined) usV = sd.us[key];
    var list = sd.counties.filter(function (c) { return c[key] != null; }).sort(function (a, b) { return b[key] - a[key]; });
    if (countyOnly) zipV = null;
    return { zip: zipV, countyOnly: countyOnly, me: me, county: me ? me[key] : null, rank: me ? list.indexOf(me) + 1 : 0, list: list, state: stV, us: usV };
  }

  function councilList() {
    var html = '<div class="cv-intro"><p class="cv-kick">Your council</p><h2 class="cv-title">Advisors</h2>' +
      '<p class="cv-lead">Each advisor opens a dashboard on one part of life here. Click a figure to rank this state’s counties by it.</p></div>';
    var sec = null;
    ADVISORS.forEach(function (a) {
      if (a.sec && a.sec !== sec) { sec = a.sec; html += '<h3 class="cv-sec">' + esc(sec) + '</h3>'; }
      html += '<button type="button" class="cv-card" data-adv="' + a.id + '" style="--bg:' + a.bg + ';--tint:' + a.tint + '">' + medal(a.icon, a.tint) +
        '<span class="cv-card-txt"><small>' + esc(a.role) + '</small><b>' + esc(a.name) + '</b><span>' + esc(a.d) + '</span></span></button>';
    });
    return html;
  }

  var HUB = { L: 'large hub', M: 'medium hub', S: 'small hub', N: 'non-hub' };
  function airportsInto(box, lat, lon) {
    if (!box || lat == null) return;
    var pad = 1.5;
    get('map_airports?select=code,name,city,state,lat,lon,hub,year,enplanements,enplanements_prev&lat=gte.' + (lat - pad) + '&lat=lte.' + (lat + pad) +
        '&lon=gte.' + (lon - pad * 1.3) + '&lon=lte.' + (lon + pad * 1.3) + '&enplanements=gte.2500').then(function (rows) {
      var list = rows.map(function (a) { a.mi = miles(lat, lon, a.lat, a.lon); return a; }).filter(function (a) { return a.mi <= 100; })
        .sort(function (a, b) { return a.mi - b.mi; }).slice(0, 8);
      if (!list.length) { box.innerHTML = '<p class="civ-src">No airports with scheduled passenger service within 100 miles.</p>'; return; }
      var maxE = Math.max.apply(null, list.map(function (a) { return a.enplanements || 0; })) || 1;
      box.innerHTML = '<ul class="civ-bars">' + list.map(function (a) {
        var ch = a.enplanements && a.enplanements_prev ? (a.enplanements / a.enplanements_prev - 1) * 100 : null;
        return '<li><span>' + esc(a.code) + ' · ' + esc(a.name) + '</span><span>' + num(a.enplanements) + ' boardings' + (ch == null ? '' : ' · ' + signPct(ch)) +
          ' · ' + a.mi.toFixed(0) + ' mi' + (HUB[a.hub] ? ' · ' + HUB[a.hub] : '') + '</span><i style="--w:' + Math.max(2, Math.round((a.enplanements || 0) / maxE * 100)) + '%"></i></li>';
      }).join('') + '</ul>';
    }).catch(function () { box.innerHTML = '<p class="civ-src">Airports could not be loaded.</p>'; });
  }

  function advisorView(panel, ctx, a, box) {
    var head = '<div class="cv-advhead" style="--bg:' + a.bg + '">' + medal(a.icon, a.tint, 58) +
      '<div><small>' + esc(a.role) + '</small><h2>' + esc(a.name) + '</h2><p>' + esc(a.d) + '</p></div>' +
      '<button type="button" class="cv-back" data-adv="council">← Council</button></div>';
    if (a.id === 'overview') { box.innerHTML = head + ctx.overview; return; }
    box.innerHTML = head + '<div class="civ-loading">Asking the ' + esc(a.role.toLowerCase()) + '…</div>';
    Promise.all([stateData(ctx.d.state), ctx.acs]).then(function (r) {
      var sd = r[0], za = r[1] || {}, st = ctx.d.state, stName = STATE_NAMES[st] || st;
      var rows = a.figs.map(function (key) {
        if (key === 'metro') {
          var m = ctx.metro, g = m && m.growth_pct != null ? Number(m.growth_pct) : null;
          return '<div class="cv-fig cv-fig-static"><div class="cv-fig-h"><b>' + esc(FIGNAME.metro) + '</b><span>' + esc(m ? m.name + ' · ' + num(m.pop_2025) + ' people' : 'Not in a metro area') + '</span></div>' +
            '<div class="cv-vals"><div><small>Metro</small><b class="' + (g < 0 ? 'neg' : 'pos') + '">' + (g == null ? '–' : (g > 0 ? '+' : '') + g + '%') + '</b></div></div></div>';
        }
        var F = EXF[key], v = figVals(ctx, sd, za, key);
        return '<button type="button" class="cv-fig" data-fig="' + key + '"><div class="cv-fig-h"><b>' + esc(FIGNAME[key]) + '</b><span>' + esc(F.d) + '</span></div>' +
          '<div class="cv-vals">' + (v.countyOnly ? '' : '<div><small>ZIP ' + esc(ctx.zip) + '</small><b>' + esc(F.f(v.zip)) + '</b></div>') +
          '<div><small>' + esc(ctx.c ? ctx.c.name.replace(/ County$/, ' Co.') : 'County') + '</small><b>' + esc(F.f(v.county)) + '</b>' + (v.rank ? '<i>#' + v.rank + ' of ' + v.list.length + '</i>' : '') + '</div>' +
          '<div><small>' + esc(stName) + '</small><b>' + esc(F.f(v.state)) + '</b></div>' +
          '<div><small>U.S.</small><b>' + esc(F.f(v.us)) + '</b></div></div></button>';
      }).join('');
      var extra = '';
      if (a.extra === 'colleges' || a.extra === 'wonders') {
        var kinds = a.extra === 'colleges' ? ['college'] : ['park', 'landmark'];
        var items = (ctx.nearAll || []).filter(function (p) { return kinds.indexOf(p.kind) >= 0; }).slice(0, 8);
        extra += '<h3>' + (a.extra === 'colleges' ? 'Colleges within 15 miles' : 'Parks and landmarks within 15 miles') + '</h3>' +
          (items.length ? '<ul class="civ-list">' + items.map(function (p) { return '<li><span>' + esc(p.name) + '</span><span>' + esc(p.kind) + ' · ' + p.mi.toFixed(1) + ' mi</span></li>'; }).join('') + '</ul>'
            : '<p class="civ-src">None on record within 15 miles.</p>');
      }
      if (a.extra === 'wonders') extra += ctx.hazardsHtml;
      if (a.extra === 'industry') {
        var me = sd.counties.find(function (c) { return c.geoid === ctx.d.county_geoid; }) || {}, topS = me.gdp_top || [];
        extra += '<h3>What drives ' + esc(ctx.c ? ctx.c.name : 'the county') + '’s economy' + (me.gdp_year ? ' · ' + me.gdp_year : '') + '</h3>' +
          (topS.length ? '<ul class="civ-bars">' + topS.map(function (t) {
            return '<li><span>' + esc(t.name) + '</span><span>' + esc(bigMoney(t.k * 1000)) + (t.pct != null ? ' · ' + t.pct + '%' : '') + '</span><i style="--w:' + Math.min(100, Math.round((t.pct || 0) * 2.5)) + '%"></i></li>'; }).join('') + '</ul>'
            : '<p class="civ-src">Sector detail is withheld for this county.</p>');
      }
      if (a.extra === 'character') {
        var meB = sd.counties.find(function (c) { return c.geoid === ctx.d.county_geoid; }) || {};
        extra += '<h3>Character</h3><ul class="civ-list">' +
          '<li><span>ZIP ' + esc(ctx.zip) + '</span><span>' + esc(za.character || '–') + '</span></li>' +
          '<li><span>' + esc(ctx.c ? ctx.c.name : 'County') + '</span><span>' + esc(meB.character || '–') + '</span></li></ul>' +
          '<p class="civ-src">Based on how much land is built on, how many buildings there are per square mile and how big they are.</p>';
      }
      if (a.extra === 'airports') {
        extra += '<h3>Airports within 100 miles</h3><div class="cv-air"><div class="civ-loading">Finding airports…</div></div>';
      }
      if (a.extra === 'division') {
        var S = STATES && STATES.states[st];
        extra += '<h3>How ' + esc(stName) + ' is divided</h3><ul class="civ-list">' +
          '<li><span>Counties</span><span>' + (S ? num(S.counties) : '–') + '</span></li>' +
          '<li><span>ZIP codes</span><span>' + (S ? num(S.zips) : '–') + '</span></li>' +
          '<li><span>Biggest county by land</span><span>' + esc((sd.counties.slice().sort(function (x, y) { return (y.land || 0) - (x.land || 0); })[0] || {}).name || '–') + '</span></li></ul>';
      }
      box.innerHTML = head + '<div class="cv-figs">' + rows + '</div><div class="cv-rankbox"></div>' + extra +
        '<p class="civ-src">' + (a.id === 'work' ? 'Jobs and wages: BLS Quarterly Census of Employment and Wages, 2025 annual averages (by where people work). GDP: BEA, county GDP by industry, 2025. Figures are for the county.'
          : a.id === 'buildings' ? 'Buildings: GlobalBuildingAtlas (Technical University of Munich), from 2019 satellite imagery, CC BY-NC 4.0. Land area: Census Gazetteer 2025. County figures add up the county’s ZIP codes.'
          : a.id === 'travel' ? 'Commute: Census ACS 2020–24. Airports: FAA passenger boardings (enplanements), calendar 2025; locations from OurAirports.'
          : 'U.S. Census ACS 2020–24 and population estimates, FEMA, NOAA, NPS, NCES.') + ' Ranks are among this state’s counties, highest first.</p>';
      if (a.extra === 'airports') airportsInto(box.querySelector('.cv-air'), ctx.d.lat, ctx.d.lon);
      var rb = box.querySelector('.cv-rankbox');
      function rank(key) {
        box.querySelectorAll('.cv-fig[data-fig]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.fig === key ? 'true' : 'false'); });
        var F = EXF[key], v = figVals(ctx, sd, za, key), maxV = v.list.length ? Math.max.apply(null, v.list.map(function (c) { return Math.abs(c[key]); })) || 1 : 1;
        var shown = v.list.slice(0, 10); if (v.me && v.rank > 10) shown.push(v.me);
        rb.innerHTML = '<h3>' + esc(stName) + ' counties by ' + esc(FIGNAME[key].toLowerCase()) + '</h3><ol class="civ-rank">' + shown.map(function (c) {
          return '<li class="' + (c === v.me ? 'me' : '') + '"><em>' + (v.list.indexOf(c) + 1) + '</em><span>' + esc(c.name.replace(/ County$| Parish$/, '')) + '</span><b>' + esc(F.f(c[key])) + '</b><i style="--w:' + Math.round(Math.abs(c[key]) / maxV * 100) + '%"></i></li>';
        }).join('') + '</ol>' + (v.list.length > shown.length ? '<p class="civ-src">' + (v.list.length - shown.length) + ' more counties not shown.</p>' : '');
      }
      box.querySelectorAll('.cv-fig[data-fig]').forEach(function (b) { b.addEventListener('click', function () { rank(b.dataset.fig); }); });
      var first = box.querySelector('.cv-fig[data-fig]'); if (first) rank(first.dataset.fig);
    });
  }

  // Right half of the Facts tab: the state card, in the style of usaciv's state panel.
  var FIPS_OF = { AL: '01', AZ: '04', AR: '05', CA: '06', CO: '08', CT: '09', DE: '10', DC: '11', FL: '12', GA: '13', HI: '15', ID: '16', IL: '17', IN: '18', IA: '19', KS: '20', KY: '21', LA: '22', ME: '23', MD: '24', MA: '25', MI: '26', MN: '27', MS: '28', MO: '29', MT: '30', NE: '31', NV: '32', NH: '33', NJ: '34', NM: '35', NY: '36', NC: '37', ND: '38', OH: '39', OK: '40', OR: '41', PA: '42', RI: '44', SC: '45', SD: '46', TN: '47', TX: '48', UT: '49', VT: '50', VA: '51', WA: '53', WV: '54', WI: '55', WY: '56' };
  function stateCard(box, st) {
    var S = STATES && STATES.states[st];
    if (!S) { box.innerHTML = '<div class="civ-loading">No state figures here.</div>'; return; }
    box.innerHTML = '<div class="civ-loading">Loading ' + esc(STATE_NAMES[st] || st) + '…</div>';
    stateData(st).then(function (sd) {
      var A = sd.state || {}, U = sd.us || {}, of = STATES.of, rk = S.rank || {};
      var cmp = function (v, us, f, higherGood) {   // "▲ US $80,734": green when better than the U.S., red when worse
        if (v == null || us == null) return '<span class="sc-us"></span>';
        var up = v > us, good = higherGood == null ? null : (higherGood ? up : !up);
        return '<span class="sc-us ' + (good == null ? '' : good ? 'good' : 'bad') + '">' + (v === us ? '' : up ? '▲ ' : '▼ ') + 'US ' + esc(f(us)) + '</span>';
      };
      var line = function (ic, label, v, us, f, higherGood) {
        return '<li>' + svg(ic) + '<span class="sc-l">' + esc(label) + '</span><b>' + esc(f(v)) + '</b>' + cmp(v, us, f, higherGood) + '</li>';
      };
      var tile = function (cls, ic, val, label, r) {
        return '<div class="civ-yield ' + cls + '"><span class="civ-yico">' + svg(ic) + '</span><b>' + esc(val) + '</b><small>' + esc(label) + '</small><i>#' + r + ' of ' + of + '</i></div>';
      };
      var maxD = Math.max.apply(null, [1].concat(S.dis.map(function (x) { return x[1]; })));
      var maxH = Math.max.apply(null, [1].concat(S.haz.map(function (x) { return x[2]; })));
      var short = function (p) { return p >= 1e6 ? (p / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.round(p / 1000) + 'K'; };
      box.innerHTML =
        '<header class="sc-head"><p class="civ-kick">State</p><h2>' + esc(STATE_NAMES[st] || st) + '</h2><p class="sc-sub">' + esc(st) + ' · FIPS ' + esc(FIPS_OF[st] || '') + '</p>' +
          '<p class="sc-pop">' + svg('people') + '<b>' + num(S.pop) + '</b> people · ' + num(S.counties) + ' counties · ' + num(S.zips) + ' ZIPs</p>' +
          '<p class="sc-rank">#' + rk.pop + ' of ' + of + ' by people</p></header>' +
        '<h3 class="sc-h">Yields · rank among states</h3><div class="civ-yields sc-yields">' +
          tile('y-gold', 'home', money(S.value), 'Home value', rk.value) +
          tile('y-green', 'key', pct(S.own), 'Owners', rk.own) +
          tile('y-blue', 'car', mins(S.commute), 'Commute', rk.commute) +
          tile('y-purple', 'wifi', pct(S.bb), 'Broadband', rk.bb) +
          tile('y-orange', 'people', short(S.pop), 'People', rk.pop) +
        '</div>' +
        '<h3 class="sc-h">Amenities &amp; housing</h3><ul class="sc-list">' +
          line('people', 'Median household income', A.median_income, U.median_income, function (v) { return v == null ? '–' : '$' + num(v); }, true) +
          line('home', 'Median home value', S.value, US.value, function (v) { return v == null ? '–' : '$' + num(v); }, null) +
          line('key', 'Homeowners', S.own, US.own, pct1, true) +
          line('people', 'Poverty', A.poverty_pct, U.poverty_pct, pct1, false) +
          line('people', 'Uninsured', A.uninsured_pct, U.uninsured_pct, pct1, false) +
          line('wifi', 'Broadband at home', S.bb, US.bb, pct1, true) +
          line('car', 'Average commute', S.commute, US.commute, mins, false) +
          line('people', 'Median age', A.median_age, U.median_age, function (v) { return v == null ? '–' : Number(v).toFixed(1); }, null) +
          line('people', 'Born abroad', A.foreign_born_pct, U.foreign_born_pct, pct1, null) +
          line('people', 'Bachelor’s or higher', A.bachelors_pct, U.bachelors_pct, pct1, true) +
          line('people', 'Veterans', A.veterans_pct, U.veterans_pct, pct1, null) +
        '</ul>' +
        '<h3 class="sc-h">Buildings</h3><ul class="sc-list">' +
          line('home', 'Buildings', A.buildings, U.buildings, num, null) +
          line('home', 'Per square mile', A.bld_density, U.bld_density, function (v) { return v == null ? '–' : num(Math.round(v)); }, null) +
          line('home', 'Land built on', A.coverage, U.coverage, EXF.coverage.f, null) +
          line('home', 'Very large buildings', A.n_large, U.n_large, num, null) +
        '</ul>' +
        '<h3 class="sc-h">Work &amp; economy · 2025</h3><ul class="sc-list">' +
          line('people', 'Jobs', A.employment, U.employment, num, null) +
          line('people', 'Average weekly wage', A.avg_weekly_wage, U.avg_weekly_wage, function (v) { return v == null ? '–' : '$' + num(v); }, true) +
          line('people', 'Job growth vs 2024', A.job_growth, U.job_growth, signPct, true) +
          line('home', 'GDP', A.gdp, U.gdp, bigMoney, null) +
          line('home', 'GDP per resident', A.gdp_pc, sd.usPop && U.gdp ? U.gdp / sd.usPop : null, function (v) { return v == null ? '–' : '$' + num(Math.round(v)); }, true) +
        '</ul>' +
        ((A.gdp_top || []).length ? '<ul class="civ-bars">' + A.gdp_top.map(function (t) {
          return '<li><span>' + esc(t.name) + '</span><span>' + esc(bigMoney(t.k * 1000)) + (t.pct != null ? ' · ' + t.pct + '% of GDP' : '') + '</span><i style="--w:' + Math.min(100, Math.round((t.pct || 0) * 3)) + '%"></i></li>'; }).join('') + '</ul>' : '') +
        '<h3 class="sc-h">Disaster declarations since 2000 · ' + num(S.dis_total) + '</h3><ul class="civ-bars">' + S.dis.map(function (x) {
          return '<li><span>' + esc(x[0]) + '</span><span>' + num(x[1]) + ' · last ' + esc(x[2]) + '</span><i style="--w:' + Math.round(x[1] / maxD * 100) + '%"></i></li>'; }).join('') + '</ul>' +
        (S.haz.length ? '<h3 class="sc-h">Billion-dollar disasters 1980–2024 · $' + (S.haz_total[1] / 1000).toFixed(1) + 'B</h3><ul class="civ-bars">' + S.haz.map(function (h) {
          return '<li><span>' + esc(h[0]) + '</span><span>' + num(h[1]) + ' events · $' + (h[2] / 1000).toFixed(1) + 'B</span><i class="hz" style="--w:' + Math.round(h[2] / maxH * 100) + '%"></i></li>'; }).join('') + '</ul>' : '') +
        (S.cities.length ? '<h3 class="sc-h">Biggest cities</h3><ul class="sc-cities">' + S.cities.map(function (c) {
          return '<li><span>' + esc(c[0]) + '</span><b>' + short(c[1]) + '</b><i aria-hidden="true">›</i></li>'; }).join('') + '</ul>' : '') +
        '<p class="civ-src">Sources: ACS 2020–24 5-year (Census), BLS QCEW 2025, BEA GDP by county 2025, GlobalBuildingAtlas (TUM, U.S. = lower 48), FEMA, NOAA. Ranks among the lower 48, D.C. and Hawaii; commute #1 = shortest.</p>';
    });
  }

  function councilMount(panel, el, ctx) {
    el.innerHTML = '<div class="cv-split"><div class="cv-left"><nav class="cv-bar" aria-label="Advisors"><p class="cv-brand">My Local Circle</p>' +
        '<p class="cv-county">' + esc(ctx.c && ctx.c.name ? ctx.c.name : 'Your county') + (ctx.d.state ? ' · ' + esc(STATE_NAMES[ctx.d.state] || ctx.d.state) : '') + '</p>' +
        '<button type="button" data-adv="council" title="Your council" aria-label="Your council">' + medal('council', '#4A5F8A', 30) + '</button>' +
        ADVISORS.map(function (a) { return '<button type="button" data-adv="' + a.id + '" title="' + esc(a.name) + '" aria-label="' + esc(a.role + ': ' + a.name) + '">' + medal(a.icon, a.tint, 30) + '</button>'; }).join('') +
      '</nav><div class="cv-view"></div></div><aside class="cv-state" aria-label="State facts"></aside></div>';
    var view = el.querySelector('.cv-view'), left = el.querySelector('.cv-left');
    stateCard(el.querySelector('.cv-state'), ctx.d.state);
    function go(id) {
      panel.cvView = id;
      el.querySelectorAll('.cv-bar button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.adv === id ? 'true' : 'false'); });
      left.scrollTop = 0;
      if (id === 'council') { view.innerHTML = councilList(); }
      else { var a = ADVISORS.find(function (x) { return x.id === id; }); if (a) advisorView(panel, ctx, a, view); }
    }
    el.onclick = function (e) { var b = e.target.closest('[data-adv]'); if (b) { e.preventDefault(); go(b.dataset.adv); } };   // replaced on each new ZIP
    go(panel.cvView || 'council');
  }

  function factsPanel() {
    var el = panelShell(), shown = null;
    var mapQuery = '', mapMode = '2d';   // Dec 20: 3D hidden for now (flat map only); set back to '3d' and show .civ-dim to bring it back
    function setMap(query, force) {
      if (query != null) mapQuery = query;
      var url = '/assets/mlc/map3d.html?' + (mapMode === '3d' ? '' : 'mode=2d&') + mapQuery + '&v=' + MLC_V;   // new address each release, so browsers never keep an old map
      var old = el.querySelector('.civ-pane-map iframe');
      if (!force && old.getAttribute('data-url') === url) return;
      var f = document.createElement('iframe');     // a new frame, so the map starts at this place
      f.title = mapMode === '3d' ? '3D map of your area' : 'Street and topographic map of your area'; f.src = url; f.setAttribute('data-url', url);
      old.replaceWith(f);
      if (el.fitMap) el.fitMap();
    }
    el.querySelector('.civ-dim').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dim]'); if (!b || b.dataset.dim === mapMode) return;
      mapMode = b.dataset.dim;
      el.querySelectorAll('.civ-dim button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.dim === mapMode ? 'true' : 'false'); });
      setMap(null, true);
    });
    function fill(zip, place, fromMap) {
      if (!zip || zip === shown) return; shown = zip;
      window.__mlcZip = zip; document.dispatchEvent(new CustomEvent('mlc-zip-change', { detail: zip }));
      if (!fromMap) setMap('zip=' + encodeURIComponent(zip) + '&lens=own&zoom=outside');
      el.querySelector('.civ-where').textContent = (place ? place + ' · ' : '') + 'ZIP ' + zip;
      get('map_areas?select=name,state,lat,lon,land_sqmi,county_geoid,population,median_home_value,owner_pct,mean_commute_min,broadband_pct&kind=eq.zcta&geoid=eq.Z' + zip).then(function (rows) {
        if (zip !== shown) return;
        var d = rows[0];
        if (!d) { el.querySelector('.civ-pane-facts').innerHTML = '<div class="civ-loading">No Census figures for ZIP ' + esc(zip) + '.</div>'; return; }
        var c0 = d.county_geoid ? get('map_areas?select=name,state,cbsa_code,population,median_home_value,owner_pct,mean_commute_min,broadband_pct&kind=eq.county&geoid=eq.' + d.county_geoid) : Promise.resolve([]);
        var dis0 = d.county_geoid ? get('map_county_disasters?select=incident_type,declarations,last_declared&geoid=eq.' + d.county_geoid + '&order=declarations.desc,last_declared.desc') : Promise.resolve([]);
        var haz0 = get('map_state_hazards?select=hazard,cost_musd,events&state=eq.' + encodeURIComponent(d.state || '') + '&order=cost_musd.desc&limit=4');
        var pad = 0.45;
        var poi0 = d.lat != null ? get('map_poi?select=kind,name,lat,lon&lat=gte.' + (d.lat - pad) + '&lat=lte.' + (d.lat + pad) + '&lon=gte.' + (d.lon - pad * 1.3) + '&lon=lte.' + (d.lon + pad * 1.3)) : Promise.resolve([]);
        Promise.all([c0, dis0, haz0, poi0]).then(function (r) {
          if (zip !== shown) return;
          var c = r[0][0] || null;
          var nearAll = r[3].map(function (p) { return { kind: p.kind, name: p.name, mi: miles(d.lat, d.lon, p.lat, p.lon) }; })
            .filter(function (p) { return p.mi < 15.5; }).sort(function (a, b) { return a.mi - b.mi; });
          var near = nearAll.slice(0, 5);
          var m0 = c && c.cbsa_code ? get('map_metros?select=name,pop_2025,growth_pct&cbsa_code=eq.' + c.cbsa_code) : Promise.resolve([]);
          Promise.all([m0, statesP]).then(function (mm) { if (zip === shown) render(el, zip, place, d, c, mm[0][0] || null, r[1], r[2], near, nearAll); });
        });
      });
    }
    function savedZip() { try { var z = localStorage.getItem('mlc-home-zip'); return /^\d{5}$/.test(z || '') && MLC_HOME ? z : null; } catch (e) { return null; } }
    function follow() {
      var sz = savedZip(); if (sz) { fill(sz); return true; }      // Dec 21: a ZIP the visitor typed wins over our guess
      var src = document.getElementById('map-btn'), h = document.getElementById('map-btn-h');
      var m = src && /[?&]zip=(\d{5})/.exec(src.getAttribute('href') || '');
      if (m) { fill(m[1], h && h.textContent.replace(/^Facts about\s*/, '')); return true; }
      return false;
    }
    // Dec 20: a ZIP typed on the home page refreshes the map, facts and portal here (no new page)
    window.__mlcShowZip = function (zip) { shown = null; fill(zip); };
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-zip' || !/^\d{5}$/.test(e.data.zip)) return;
      shown = null; fill(e.data.zip, e.data.place, true); el.showTab('facts');
    });
    setTimeout(function () {
      var src = document.getElementById('map-btn');
      if (src) new MutationObserver(follow).observe(src, { attributes: true, attributeFilter: ['href'] });
      if (!follow()) fetch('/api/whereami').then(function (r) { return r.ok ? r.json() : {}; })
        .then(function (w) {
          if (follow()) return;
          if (w && w.postal) fill(w.postal, w.city);
          else { setMap('lens=own&zoom=outside' + (w && w.region ? '&state=' + encodeURIComponent(w.region) : '')); el.querySelector('.civ-pane-facts').innerHTML = '<div class="civ-loading">Enter a ZIP code to see facts about your town.</div>'; }
        }).catch(function () { setMap('lens=own&zoom=outside'); });
    }, 0);
    return el;
  }

  function splitLayout() {
    var lp = document.getElementById('home-lp');
    if (!lp || lp.querySelector('.mlc-split')) return;
    var hero = lp.querySelector('.hl-hero'), copy = hero && hero.querySelector('.hl-hero-copy'), town = lp.querySelector('.hl-town');
    if (!hero || !copy) return;
    var split = document.createElement('div'); split.className = 'mlc-split hl-wrap';
    var left = document.createElement('div'); left.className = 'mlc-left';
    left.appendChild(copy);
    if (town) { town.classList.add('mlc-town'); left.appendChild(town); }
    split.appendChild(left); split.appendChild(factsPanel());
    lp.insertBefore(split, lp.firstChild);
    hero.hidden = true; hero.classList.add('mlc-gone');
  }

  // /map?embed=1 (the map inside the home page panel): no "←" back link or agent link, and an
  // optional starting lens (?lens=own etc.), chosen once the map has drawn its lens buttons.
  function embedMap() {
    var qs = new URLSearchParams(location.search);
    if (!/^\/map(\.html)?$/.test(location.pathname) || qs.get('embed') !== '1') return;
    document.documentElement.classList.add('mlc-embed');
    var want = qs.get('lens'); if (!want) return;
    var tries = 0, t = setInterval(function () {
      var b = document.querySelector('#lenses button[data-k="' + want + '"]');
      if (b || ++tries > 60) { clearInterval(t); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }
    }, 250);
  }

  function start() { ready(); embedMap(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// ---- Home page: live "What's happening round the corner" ticker under the kicker ----
(function () {
  'use strict';
  var SBK = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN', items = [], i = 0, zipNow = null, hold = false, timer = null;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cut(s, n) { s = String(s || '').replace(/\s+-\s+[^-]+$/, ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }
  function get(u, h) { return fetch(u, { headers: h || {} }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { return /\/api\/mlc-alerts/.test(u) ? fixAlerts(j) : j; }).catch(function () { return null; }); }
  function townOf(addr) {   // "123 Main St, San Jose, CA, 95112" -> "San Jose"
    var p = String(addr || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x && !/^\d{5}(-\d{4})?$/.test(x) && !/^(USA|United States)$/i.test(x); });
    while (p.length > 1 && /^([A-Z]{2}|California|Puerto Rico|[A-Z][a-z]+( [A-Z][a-z]+)?)( \d{5}(-\d{4})?)?$/.test(p[p.length - 1]) && /^([A-Z]{2}\b|California|Puerto Rico|.* \d{5})/.test(p[p.length - 1])) p.pop();
    return p.length > 1 ? cut(p[p.length - 1], 22) : '';
  }
  function nearSpots(rows) {   // notable places to visit within about 6 miles, from Wikipedia (free, no key)
    var f = rows && rows[0]; if (!f || !isFinite(f.lat)) return [];
    return get('https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=' + f.lat + '%7C' + f.lon + '&ggsradius=10000&ggslimit=50&prop=description%7Ccoordinates&format=json&origin=*').then(function (j) {
      var good = /\b(park|museum|garden|gardens|historic|landmark|theat(er|re)|zoo|beach|trail|plaza|mission|winery|gallery|arena|stadium|lake|preserve|reserve|library|monument|memorial|observatory|aquarium|amusement|market|pier|lighthouse|bridge|mansion|house museum|art|concert|venue|center for the arts|shopping|recreation|open space|golf|marina|ballpark)\b/i;
      var bad = /\b(shooting|attack|murder|crash|fire|riot|school|college|university|company|corporation|facility|station|street|road|highway|neighborhood|district|census|church|cemetery|hospital|apartment|office|building|airport|politician|person|born|died)\b/i;
      var pages = (j && j.query && j.query.pages) || {}, out = [];
      Object.keys(pages).forEach(function (k) {
        var g = pages[k], d = g.description || '', c = g.coordinates && g.coordinates[0];
        if (!g.title || !d || !good.test(d + ' ' + g.title) || bad.test(d) || bad.test(g.title)) return;
        var mi = c ? Math.hypot((c.lat - f.lat) * 69, (c.lon - f.lon) * 69 * Math.cos(f.lat * Math.PI / 180)) : 0;
        out.push({ title: g.title, pageid: g.pageid, mi: mi, d: d });
      });
      return out.sort(function (a, b) { return a.mi - b.mi; });
    });
  }
  function nearMarkets(rows) {   // farmers markets within 10 miles of the ZIP (USDA directory files on this site)
    var f = rows && rows[0]; if (!f || !isFinite(f.lat)) return [];
    var R = 10, pad = R / 69, keys = {};
    [-pad, pad].forEach(function (dy) { [-pad, pad].forEach(function (dx) { keys[Math.floor(f.lat + dy) + '_' + Math.floor(f.lon + dx / Math.cos(f.lat * Math.PI / 180))] = 1; }); });
    return Promise.all(Object.keys(keys).map(function (k) { return get('/data/farmers-markets/' + k + '.json').then(function (j) { return (j && j.markets) || []; }); })).then(function (tiles) {
      var seen = {}, out = [];
      [].concat.apply([], tiles).forEach(function (m) {
        if (seen[m.id]) return; seen[m.id] = 1;
        var t = Math.PI / 180, dLat = (m.lat - f.lat) * t, dLon = (m.lon - f.lon) * t, a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(f.lat * t) * Math.cos(m.lat * t) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        m.mi = 3959 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); if (m.mi <= R) out.push(m);
      });
      return out.sort(function (a, b) { return a.mi - b.mi; });
    });
  }
  function show(anim) {
    var box = document.getElementById('mlc-tick'); if (!box || !items.length) return;
    var it = items[i % items.length], line = document.createElement('span');
    line.className = 'mlc-tick-line' + (anim ? ' in' : '');
    line.innerHTML = '<b class="k-' + it.k + '">' + esc(it.tag) + '</b>' + (it.href ? '<a href="' + esc(it.href) + '" target="_blank" rel="noopener nofollow">' + esc(it.text) + '</a>' : '<span>' + esc(it.text) + '</span>');
    var old = box.querySelector('.mlc-tick-line:not(.out)');
    if (old && anim) { old.classList.add('out'); setTimeout(function () { if (old.parentNode) old.remove(); }, 420); } else box.innerHTML = '';
    box.appendChild(line); box.hidden = false;
  }
  function start(zip) {
    if (!zip || zip === zipNow) return; zipNow = zip;
    var box = document.getElementById('mlc-tick'); if (!box) return;
    box.onmouseenter = function () { hold = true; }; box.onmouseleave = function () { hold = false; };
    box.addEventListener('focusin', function () { hold = true; }); box.addEventListener('focusout', function () { hold = false; });
    var placeP = get('https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/map_areas?select=name,state,lat,lon&kind=eq.zcta&geoid=eq.Z' + zip, { apikey: SBK, Authorization: 'Bearer ' + SBK });
    Promise.all([placeP.then(nearMarkets), Promise.all([get('https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/events-near?zip=' + zip), get('/__fn/local-events?zip=' + zip, { apikey: SBK, Authorization: 'Bearer ' + SBK })]).then(function (q) { return { events: [].concat((q[0] && q[0].events) || [], (q[1] && q[1].events) || []) }; }), placeP.then(nearSpots), placeP]).then(function (r) {
      if (zip !== zipNow) return;
      var mk = r[0] || [], ev = r[1], sp = r[2] || [], pl = (r[3] && r[3][0]) || {}, nw = null, wx = null, out = [], place = (wx && wx.place) || (nw && nw.location && nw.location.city) || 'your town';
      // Dec 24: local events from the town and nearby cities instead of alerts (alerts stay in the header boxes)
      window.__mlcEvN = ((ev && ev.events) || []).length; if (window.__mlcEvCount) window.__mlcEvCount(window.__mlcEvN);
      ((ev && ev.events) || []).slice(0, 6).forEach(function (e) {
        var when = e.start ? new Date(e.start + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : (e.when || ''), where = e.place || e.venue || '';
        out.push({ k: 'ev', tag: 'Event', text: cut(e.title, 60) + (when ? ' · ' + cut(when, 24) : '') + (where ? ' · ' + cut(where, 22) : ''), href: /^https:\/\//.test(e.link || '') ? e.link : '' });
      });
      // Dec 24: events only here, then local news when there aren't enough events (weather lives in its own card)
      // Dec 24: no news here; farmers markets nearby fill in after the events
      mk.slice(0, 5).forEach(function (m) {
        out.push({ k: 'mk', tag: 'Market', text: cut(m.name, 56) + ' · ' + (m.mi < 1 ? 'under a mile' : m.mi.toFixed(1) + ' mi') + (townOf(m.addr) ? ' · ' + townOf(m.addr) : ''),
          href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.name + ' ' + (m.addr || '')) });
      });
      // Dec 24: the other Around town buttons add to the line too: things to do, garage sales and estate sales
      var town = pl.name || '', where = town && pl.state ? town + ', ' + pl.state : town;
      var extra = sp.slice(0, 4).map(function (g) { return { k: 'sp', tag: 'To do', text: cut(g.title, 56) + ' · ' + (g.mi < 1 ? 'under a mile' : g.mi.toFixed(1) + ' mi'), href: 'https://en.wikipedia.org/?curid=' + g.pageid }; });
      if (where) {
        extra.push({ k: 'gs', tag: 'Garage sales', text: 'Garage and yard sales around ' + town + ' this weekend', href: 'https://www.google.com/search?q=' + encodeURIComponent('garage sales near ' + where + ' this weekend') });
        extra.push({ k: 'gs', tag: 'Estate sales', text: 'Estate sales near ' + town + ', with photos and dates', href: 'https://www.estatesales.net/' + pl.state + '/' + encodeURIComponent(town.replace(/ /g, '-')) + '/' + zip });
      }
      // mix: events first, then alternate markets and the rest so the line stays varied
      var mix = out.filter(function (o) { return o.k === 'ev'; }), rest = out.filter(function (o) { return o.k !== 'ev'; });
      for (var ii = 0; ii < Math.max(rest.length, extra.length); ii++) { if (rest[ii]) mix.push(rest[ii]); if (extra[ii]) mix.push(extra[ii]); }
      out = mix;
      if (!out.length) out.push({ k: 'ev', tag: 'Events', text: 'No events listed near you right now. Check back soon.' });
      items = out; i = 0; show(false);
      clearInterval(timer);
      if (!reduce && items.length > 1) timer = setInterval(function () { if (hold || document.hidden) return; i = (i + 1) % items.length; show(true); }, 4200);
    });
  }
  document.addEventListener('mlc-zip-change', function (e) { start(e.detail); });
  function boot() { if (window.__mlcZip) start(window.__mlcZip); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

// ---- Home page: link to the visitor's portal and to claiming a page ----
(function () {
  'use strict';
  function put(zip) {
    var hint = document.getElementById('hl-zip-hint'); if (!hint || !/^\d{5}$/.test(zip || '')) return;
    var el = document.getElementById('mlc-portal-cta');
    if (!el) { el = document.createElement('p'); el.id = 'mlc-portal-cta'; el.className = 'mlc-portal-cta'; hint.parentNode.insertBefore(el, hint.nextSibling); }
    el.innerHTML = '<a class="mlc-pc-main" href="/' + zip + '">Open your portal <span aria-hidden="true">→</span> <small>mylocalcircle.us/' + zip + '</small></a>' +
      '<a class="mlc-pc-claim" href="/' + zip + '#claim">Claim your own page <span aria-hidden="true">→</span> <small>yourname.mylocalcircle.us</small></a>';
  }
  document.addEventListener('mlc-zip-change', function (e) { put(e.detail); });
  // a ZIP typed in the box updates the link too
  document.addEventListener('input', function (e) { if (e.target && e.target.closest && e.target.closest('#hl-zip') && /^\d{5}$/.test(e.target.value)) put(e.target.value); });
  function boot() { if (window.__mlcZip) put(window.__mlcZip); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();


// ---- One town design: "See my town" and Change ZIP open the visitor's portal (mylocalcircle.us/<ZIP>) ----
// The older town view (the dashboard inherited from localconnect.site) is never shown on this site.
(function () {
  if (window.top !== window || !MLC_HOME) return;
  var leaving = false;
  function knownZip() {
    var z = window.__mlcZip;
    if (!z) { try { z = JSON.parse(localStorage.getItem('mlc-portal-zip') || 'null'); } catch (e) { z = null; } }
    return /^\d{5}$/.test(z || '') ? z : null;
  }
  function go(zip, replace) { if (leaving) return; leaving = true; if (replace) location.replace('/' + zip); else location.href = '/' + zip; }
  function goKnown(replace) {
    var z = knownZip(); if (z) return go(z, replace);
    fetch('/api/whereami').then(function (r) { return r.json(); }).then(function (j) {
      if (j && /^\d{5}$/.test(j.postal || '')) go(j.postal, replace);
      else { var i = document.querySelector('#hl-zip input'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } }
    }).catch(function () {});
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || (f.id !== 'hl-zip' && f.id !== 'zip-form')) return;
    var inp = f.querySelector('input[name="zip"]'), v = inp ? inp.value.trim() : '';
    if (/^\d{5}$/.test(v)) {
      e.preventDefault(); e.stopImmediatePropagation();
      var lp = document.getElementById('home-lp');
      if (window.__mlcShowZip && lp && !lp.hidden) {          // Dec 20: stay on the home page; just change its details
        try { localStorage.setItem('mlc-home-zip', v); } catch (x) { /* fine without */ }   // Dec 21: the home page sticks to it
        window.__mlcShowZip(v);
        document.dispatchEvent(new CustomEvent('mlc-zip-typed', { detail: v }));
        if (inp) inp.blur();
        var top = document.querySelector('#home-lp .mlc-split');
        if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });
      } else go(v);
    }
    else if (!v && f.id === 'hl-zip') {
      e.preventDefault(); e.stopImmediatePropagation();
      var lp2 = document.getElementById('home-lp');
      if (window.__mlcShowZip && lp2 && !lp2.hidden) {        // Dec 20: empty box = refresh this page with the visitor's own ZIP
        fetch('/api/whereami').then(function (r) { return r.json(); }).then(function (j) {
          if (j && /^\d{5}$/.test(j.postal || '')) {
            try { localStorage.removeItem('mlc-home-zip'); } catch (x) { /* fine */ }
            window.__mlcShowZip(j.postal);
            document.dispatchEvent(new CustomEvent('mlc-zip-own', { detail: { zip: j.postal, place: [j.city, j.region].filter(Boolean).join(', ') } }));
          } else if (inp) inp.focus();
        }).catch(function () { if (inp) inp.focus(); });
      } else goKnown();
    }
  }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-view="preview"], #hl-snap-go, #lp-back');
    if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); goKnown();
  }, true);
  // If the old town view opens by itself (phones start there), go to the portal instead.
  function watch() {
    var d = document.getElementById('dashboard'); if (!d) return;
    var check = function () { if (!d.hidden && !leaving) { d.style.visibility = 'hidden'; goKnown(true); } };
    new MutationObserver(check).observe(d, { attributes: true, attributeFilter: ['hidden'] }); check();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();


// ---- Home page: the visitor's portal across the bottom, under the map (Dec 20). "Everything local" tiles removed. ----
(function () {
  if (window.top !== window || !MLC_HOME) return;
  var sec, frame, zipNow = null, tries = 0;
  function zipGuess() {
    var z = window.__mlcZip;
    if (!z) { try { z = localStorage.getItem('mlc-home-zip'); } catch (e) { z = null; } }
    if (!/^\d{5}$/.test(z || '')) { try { z = JSON.parse(localStorage.getItem('mlc-portal-zip') || 'null'); } catch (e) { z = null; } }
    return /^\d{5}$/.test(z || '') ? z : null;
  }
  // Dec 20: three small buttons in one row: Traffic closures, Flooding, DUI checkpoints. Each opens its pop-up in the portal below.
  // Dec 29: a pop-up opened from the map's buttons gives the page back where it was (the map) when it closes
  var backTo = null;
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-dlg-closed' || !backTo || !frame || e.source !== frame.contentWindow) return;
    var b = backTo, h = document.documentElement, sb = h.style.scrollBehavior; backTo = null;
    if (Math.abs(window.scrollY - b.at) > window.innerHeight) return;            // they have moved on to another part of the page
    setTimeout(function () {      // after the panels have unlocked the page and put back their own scroll position
      h.style.scrollBehavior = 'auto'; window.scrollTo(0, b.y); h.style.scrollBehavior = sb; vis();
      if (b.el && b.el.isConnected && b.el.focus) b.el.focus({ preventScroll: true });
    }, 40);
  });
  function openIn(what) {
    if (!frame || !frame.contentWindow) return;
    var from = /^(homes|homemap|matcher|addr|schools|events|traffic|flood|dui|waze)$/.test(what) ? { y: window.scrollY, el: document.activeElement === document.body ? null : document.activeElement } : null;
    var html = document.documentElement, sb = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';                       // jump, so the pop-up opens where the frame now is
    window.scrollTo(0, Math.max(0, frame.getBoundingClientRect().top + window.scrollY - 12));
    html.style.scrollBehavior = sb; vis();
    backTo = from; if (from) from.at = window.scrollY;
    requestAnimationFrame(function () { vis(); frame.contentWindow.postMessage({ type: 'mlc-open', what: what }, location.origin); });
  }
  window.__mlcOpenIn = openIn;
  function trafficBtn(zip) {
    function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    var lead = document.querySelector('.mlc-left .hl-lead'); if (!lead) return;
    var row = document.querySelector('.mlc-road'), SAFE = trafficBtn.safe;
    function btn(w, cls, ico, name) {
      return '<button type="button" class="mlc-trf ' + cls + '" data-w="' + w + '" aria-describedby="mlc-tip-' + w + '"><span class="i" aria-hidden="true">' + ico + '</span><span class="t"><b>' + name + '</b><small>Checking…</small></span><span class="n" hidden></span>' +
        '<span class="mlc-tip" id="mlc-tip-' + w + '" role="tooltip"></span></button>';
    }
    if (!row) {
      row = document.createElement('div'); row.className = 'mlc-road'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Around you');
      // Dec 21: same shape for all three; hover (or focus) shows the details; DUI checkpoints is now "Police"
      // Dec 23: Police is now "Safety alerts" in the portal, under Markets, events & things to do; its status is worked out here
      // Dec 26: Roads and Flooding are one button, "Closures & flooding"; both checks still run (on hidden buttons) and feed it
      // Dec 29: Closures & flooding left the map's buttons: it is a ticker under the map now
      var tk = document.createElement('div'); tk.className = 'mlc-cft'; tk.setAttribute('role', 'region'); tk.setAttribute('aria-label', 'Closures and flooding near you');
      tk.innerHTML = btn('cf', 'cf', '🚧', 'Closures &amp; flooding').replace('mlc-trf cf', 'cft-b') + '<div class="cft-v"><div class="cft-r"></div></div><button type="button" class="cft-p" aria-label="Pause the ticker" title="Pause">❚❚</button>';
      trafficBtn.bar = tk; trafficBtn.cf = tk.querySelector('[data-w="cf"]');
      row.innerHTML = btn('hike', 'hk', '🥾', 'Hike') + btn('events', 'ev', '🎟️', 'Local events') + btn('plan', 'pl', '🏡', 'House hunt');
      SAFE = document.createElement('div'); SAFE.innerHTML = btn('dui', 'du', '🚔', 'Safety alerts'); SAFE = trafficBtn.safe = SAFE.firstChild;
      var hd = document.createElement('div'); hd.innerHTML = btn('traffic', '', '🚧', 'Roads') + btn('flood', 'fl', '🌊', 'Flooding');
      trafficBtn.hid = { traffic: hd.children[0], flood: hd.children[1] };
      // a click anywhere on the page closes the map's More pins list (and brings these buttons back)
      document.addEventListener('click', function () {
        if (!row.classList.contains('dd-hide')) return;
        var mf = document.querySelector('.mlc-civ .civ-pane-map iframe'); if (mf && mf.contentWindow) mf.contentWindow.postMessage({ type: 'mlc-dd-close' }, location.origin);
      });
      // Dec 23: the three sit on the map itself, just above its place buttons (beside the text if there's no map)
      var pane = document.querySelector('.mlc-civ #civ-pane-map');
      if (pane) { pane.appendChild(row); row.classList.add('on-mapbar'); } else lead.parentNode.insertBefore(row, lead.nextSibling);
      var sp0 = document.querySelector('#home-lp .mlc-split'); if (sp0) sp0.appendChild(tk); else row.after(tk);
      // Dec 30: Local radio: a button to the left of the ticker (its own files)
      if (!document.getElementById('mlc-radio-js')) {
        var rc = document.createElement('link'); rc.rel = 'stylesheet'; rc.href = '/assets/mlc/radio.css?v=20261230r7'; document.head.appendChild(rc);
        var rj = document.createElement('script'); rj.id = 'mlc-radio-js'; rj.src = '/assets/mlc/radio.js?v=20261230r7'; rj.async = true; document.head.appendChild(rj);
        var pj = document.createElement('script'); pj.src = '/assets/mlc/pods.js?v=20261230r7'; pj.async = true; document.head.appendChild(pj);      // Podcasts share the spot
      }
      tk.addEventListener('click', function (e) {
        var it = e.target.closest('[data-cfi]'), cb = trafficBtn.cf;
        if (e.target.closest('.cft-p')) { var on = tk.classList.toggle('paused'), pb = tk.querySelector('.cft-p'); pb.textContent = on ? '▶' : '❚❚'; pb.title = on ? 'Play' : 'Pause'; pb.setAttribute('aria-label', on ? 'Play the ticker' : 'Pause the ticker'); return; }
        if (it) {
          var q = (trafficBtn.items || [])[+it.dataset.cfi]; if (!q) return;
          if (q.lat == null) { openIn('flood'); return; }                                  // a flood alert covers an area: open its details
          if (!cb.classList.contains('on-map') && !onMapCF(cb)) { openIn('traffic'); return; }
          var mw = mapWin(); if (mw) mw.postMessage({ type: 'mlc-ov-go', lng: q.lng, lat: q.lat }, location.origin);
          var mp = document.querySelector('.mlc-civ'); if (mp && mp.getBoundingClientRect().top < 0) mp.scrollIntoView({ block: 'start', behavior: 'smooth' });
          return;
        }
        if (e.target.closest('[data-w="cf"]') && !onMapCF(cb)) openIn('traffic');
      });
      row.addEventListener('click', function (e) {
        var b = e.target.closest('[data-w]'); if (!b) return;
        // Dec 23: Open-house map and Plan a trip moved here from the portal and the buttons beside the map
        if (b.dataset.w === 'events') { openIn('events'); return; }   // Dec 25: Local events replaced Homes here
        if (b.dataset.w === 'plan') { openIn('homes'); return; }   // Dec 29: straight to the homes for sale; the other house tools are buttons in that window
        if (b.dataset.w === 'hike') { if (window.__mlcHike) window.__mlcHike(); return; }
        // Dec 21: Road closures and Flooding open on the map above (with a List button for the details); Police opens its list
        if (b.dataset.w === 'dui' || !onMap(b.dataset.w, b)) openIn(b.dataset.w);
      });
      window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !e.data) return;
        if (e.data.type === 'mlc-overlay-list' && e.data.kind) openIn(e.data.kind);
        if (e.data.type === 'mlc-show-cf') { var cfb = trafficBtn.cf; if (cfb && !cfb.classList.contains('on-map')) { if (!onMapCF(cfb)) openIn('traffic'); } else { var mp2 = document.querySelector('.mlc-civ'); if (mp2) mp2.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }   // Dec 26: from Live traffic
        if (e.data.type === 'mlc-dd') row.classList.toggle('dd-hide', !!e.data.open);
        if (e.data.type === 'mlc-overlay-closed') trafficBtn.cf.classList.remove('on-map'), [].slice.call(row.querySelectorAll('[data-w]')).forEach(function (x) { x.classList.remove('on-map'); });
      });
    }
    function set(w, txt, badge, hot, tip) {
      if (w === 'dui') {
        window.__mlcSafety = { txt: txt, badge: badge || '', hot: !!hot, tip: tip || esc(txt) };
        if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: 'mlc-safety', s: window.__mlcSafety }, location.origin);
      }
      var HID = trafficBtn.hid || {};
      var b = w === 'dui' ? SAFE : HID[w] || row.querySelector('[data-w="' + w + '"]'), n = b.querySelector('.n');
      b.querySelector('small').textContent = txt; n.hidden = !badge; n.textContent = badge || ''; n.classList.toggle('hot', !!hot);
      b.querySelector('.mlc-tip').innerHTML = '<span class="tt-name">' + esc(b.querySelector('b').textContent) + '</span><span class="tt-stat">' + esc(txt) + '</span>' + (tip || esc(txt));
      b.setAttribute('aria-label', b.querySelector('b').textContent + ': ' + txt);
      if (w === 'traffic') { delete b.querySelector('small').dataset.base; delete n.dataset.base; if (trafficBtn.liveMerge) trafficBtn.liveMerge(); }
      if (w === 'traffic' || w === 'flood') cfSync();
    }
    // Dec 29: the hover card in a few short rows, worst first; everything else is one click away on the map
    function cfEnd(a) {        // when the danger ends (from the headline), not when the message is next refreshed
      var m = /until ([A-Z][a-z]+) (\d{1,2}) at (\d{1,2}):?(\d\d)? ?([AP]M)/.exec(a.headline || ''), s = new Date(a.sent), off = /([+-]\d\d):?(\d\d)$/.exec(a.sent || '');
      if (!m || isNaN(s)) return '';
      var y = s.getFullYear(); if (/^Jan/.test(m[1]) && s.getMonth() === 11) y++;
      var d = new Date(m[1] + ' ' + m[2] + ', ' + y + ' ' + m[3] + ':' + (m[4] || '00') + ' ' + m[5] + (off ? ' GMT' + off[1] + off[2] : '')); if (isNaN(d)) return '';
      var days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5), t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
      return 'until ' + (days <= 0 ? t : days === 1 ? t + ' tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
    }
    // a closed ramp is not a closed road: "US-101 South off-ramp to South Novato Blvd"
    function cfRamp(c) { return /ramp|connector/i.test(c.facility || ''); }
    function cfName(c) {
      var n = [c.route, c.src ? '' : /\//.test(c.dir || '') ? '' : c.dir].filter(Boolean).join(' '), f = c.facility || '', same = function (v) { return !v || /^route \d+$/i.test(v); };
      if (/off/i.test(f)) return n + ' off-ramp' + (same(c.to) ? '' : ' to ' + c.to);
      if (/on ramp/i.test(f)) return n + ' on-ramp' + (same(c.from) ? '' : ' from ' + c.from);
      if (/connector/i.test(f)) return n + ' connector' + (same(c.to) ? '' : ' to ' + c.to);
      return n;
    }
    function cfTip(H, tr, fl) {
      var D = trafficBtn.cfd || {}, r = D.r, f = D.f, V = trafficBtn.live || {};
      var row = function (c, a, v) { return '<span class="cf-r ' + c + '"><em>' + esc(a) + '</em>' + (v ? '<u>' + esc(v) + '</u>' : '') + '</span>'; };
      var sub = function (t) { return t ? '<span class="cf-s">' + esc(t) + '</span>' : ''; };
      var h = '<span class="tt-name">Closures &amp; flooding</span><span class="cf-h">Roads</span>';
      if (r) {
        var cs = (r.closures || []).filter(function (c) { return !c.ended; }), now = cs.filter(function (c) { return c.now; }), soon = r.total - r.active;
        var near = (now.length ? now : cs).slice().sort(function (a, b) { return a.mi - b.mi; })[0];
        h += r.active ? row(r.full ? 'red' : 'amb', r.active + (r.active > 1 ? ' closures' : ' closure') + ' now', r.full ? r.full + ' fully closed' : '')
          : row(soon ? 'amb' : 'ok', soon ? soon + ' planned in the next 2 days' : 'No closures within ' + r.radius + ' miles');
        if (near) h += sub('Nearest: ' + cfName(near) + ', ' + near.mi + ' mi');
      } else { var base = H.traffic.querySelector('small').dataset.base || tr; h += row('', base === 'Not here yet' ? 'No official closure feed here yet' : base); }
      if (V.on) h += row(V.major ? 'red' : V.total ? 'amb' : 'ok', V.total ? V.total + ' live incident' + (V.total > 1 ? 's' : '') : 'No live incidents', '') + (V.total ? sub(V.summary) : '');
      h += '<span class="cf-h">Flooding</span>';
      if (f) {
        var al = (f.alerts || []).map(function (a) { return { t: a.title || '', e: cfEnd(a), l: /warning|emergency/i.test(a.title) ? 0 : /watch/i.test(a.title) ? 1 : 2 }; }).sort(function (a, b) { return a.l - b.l; });
        h += al.map(function (a) { return row(a.l ? 'amb' : 'red', a.t, a.e); }).join('') || row('ok', 'No flood alerts');
        var gs = f.gauges || [], g = f.flooding || 0, act = gs.filter(function (q) { return q.now === 'action'; }).length, up = f.rising || 0;
        var gt = [g ? g + ' flooding' : '', act ? act + ' near flood level' : '', up ? up + ' forecast to flood' : ''].filter(Boolean).join(', ');
        if (gt) h += row(g ? 'red' : 'amb', 'Rivers & creeks: ' + gt);
      } else h += row('', fl);
      return h + '<i>Click to see it on the map' + (V.on ? ' · Live data: TomTom' : '') + '</i>';
    }
    // the combined button: a short status from both, their counts added up, both tooltips
    function cfSync() {
      var H = trafficBtn.hid, b = trafficBtn.cf; if (!H || !b) return;
      var tr = H.traffic.querySelector('small').textContent, fl = H.flood.querySelector('small').textContent;
      var tq = tr.replace(/^(No closures|None now) · /, '').replace(/^(None nearby|None now|Not here yet|Couldn’t check|No closures)$/, '');
      var fq = fl.replace(/^(None now|Couldn’t check)$/, '');
      var txt = [tq === 'Checking…' ? '' : tq, fq === 'Checking…' ? '' : fq].filter(Boolean).join(' · ') || (tr === 'Checking…' || fl === 'Checking…' ? 'Checking…' : 'All clear');
      var cnt = (+H.traffic.querySelector('.n').textContent || 0) + (+H.flood.querySelector('.n').textContent || 0);
      var hot = H.traffic.querySelector('.n').classList.contains('hot') || H.flood.querySelector('.n').classList.contains('hot');
      var n = b.querySelector('.n'); b.querySelector('small').textContent = txt; n.hidden = !cnt; n.textContent = cnt || ''; n.classList.toggle('hot', hot);
      b.querySelector('.mlc-tip').innerHTML = cfTip(H, tr, fl);
      b.setAttribute('aria-label', 'Closures & flooding: ' + txt);
      cfTick(txt);
    }
    // Dec 29: the ticker: what matters most first; each item shows itself on the map when it's clicked
    function cfTick(txt) {
      var D = trafficBtn.cfd || {}, r = D.r, f = D.f, V = trafficBtn.live || {}, A = [], mi = function (m) { return m != null ? Math.round(m * 10) / 10 + ' mi' : ''; };
      var add = function (rank, c, ic, t, more, q, d) { A.push({ rank: rank, d: d == null ? 0 : d, c: c, ic: ic, t: t, m: more.filter(Boolean).join(' · '), lng: q && q[0], lat: q ? q[1] : null }); };
      ((f && f.alerts) || []).forEach(function (a) { var w = /warning|emergency/i.test(a.title); add(w ? 0 : 3, w ? 'red' : 'amb', '🌊', a.title || 'Flood alert', [cfEnd(a)]); });
      var offi = {};
      ((r && r.closures) || []).filter(function (c) { return !c.ended && isFinite(c.lat); }).forEach(function (c) {
        var full = /full/i.test(c.type), ramp = cfRamp(c), e = c.end && new Date(c.end), till = !e ? '' : 'until ' + (e.toDateString() === new Date().toDateString() ? e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '') : e.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
        var why = /flood|slide|fire|crash|snow|storm|debris|tree/i.exec(c.work || c.why || ''), nm = cfName(c) + (!ramp && !c.src && c.from && !/^route \d+$/i.test(c.from) ? ' near ' + c.from : '');
        if (c.now && full && !ramp && /\d+/.test(c.route || '')) offi[/\d+/.exec(c.route)[0]] = 1;
        add(c.now ? (full ? (ramp ? 3 : 1) : 4) : 6, c.now && full && !ramp ? 'red' : 'amb', '🚧', nm + (c.now ? (full ? ' closed' : c.type === 'Work' ? ': road work' : ': some lanes closed') : full ? ' closing soon' : ': work planned'), [why ? why[0].toLowerCase().replace(/^flood$/, 'flooding') : '', mi(c.mi), c.now ? till : 'starts ' + new Date(c.start).toLocaleString('en-US', { weekday: 'short', hour: 'numeric' })], [c.lon, c.lat], c.mi);
      });
      // live incidents: one entry per road and kind; a closed road already listed above isn't repeated
      var G = {};
      (V.items || []).forEach(function (i) {
        var rs = String(i.roads || '').split(/,\s*/).filter(Boolean), rd = rs.filter(function (x) { return /^[A-Z]{1,3}-\d+/.test(x); })[0] || rs[0] || '';
        if (/^(rain|wind|cloud)/i.test(i.cat || '') && !(i.delay >= 300)) return;      // plain rain is not news
        if (i.code === 8 && rs.some(function (x) { var m = /-(\d+)/.exec(x); return m && offi[m[1]]; })) return;
        var k = i.cat + '|' + (rd || i.from || Math.random()), g = G[k] || (G[k] = { n: 0, i: i, rd: rd, d: 0, mag: 0 });
        g.n++; g.d = Math.max(g.d, i.delay || 0); g.mag = Math.max(g.mag, i.mag || 0); if (i.mi < g.i.mi) g.i = i;
      });
      Object.keys(G).forEach(function (k) { var g = G[k], i = g.i; add(g.mag >= 3 ? 2 : 5, g.mag >= 3 ? 'red' : 'amb', i.code === 1 ? '💥' : '🚗', i.cat + (g.rd ? ' on ' + g.rd : i.from ? ' at ' + i.from : ''), [g.n > 1 ? g.n + ' spots' : '', g.d ? (g.n > 1 ? 'up to ' : '') + Math.max(1, Math.round(g.d / 60)) + ' min delay' : '', (g.n > 1 && mi(i.mi) ? 'nearest ' : '') + mi(i.mi)], [i.lon, i.lat], i.mi); });
      ((f && f.gauges) || []).filter(function (g) { return (g.now || g.next) && isFinite(g.lat); }).forEach(function (g) { var fl = /major|moderate|minor/.test(g.now); add(fl ? 1 : 4, fl ? 'red' : 'amb', '💧', g.name + (fl ? ' flooding' : g.now ? ' near flood level' : g.next === 'action' ? ' forecast to rise' : ' forecast to flood'), [mi(g.mi)], [g.lon, g.lat], g.mi); });
      A = A.map(function (a, i) { a.i = i; return a; }).sort(function (a, b) { return a.rank - b.rank || a.d - b.d || a.i - b.i; }).slice(0, 30);
      var key = JSON.stringify(A.map(function (a) { return a.t + a.m; })) + txt, bar = trafficBtn.bar; if (!bar || bar.__k === key) return;
      bar.__k = key; trafficBtn.items = A;
      var view = bar.querySelector('.cft-v'), run = bar.querySelector('.cft-r');
      if (!A.length) { bar.classList.remove('go'); run.innerHTML = '<span class="cft-0">' + esc(/Checking/.test(txt) ? 'Checking roads and flood alerts…' : txt === 'All clear' ? 'All clear: no closures or flood alerts nearby right now' : txt) + '</span>'; return; }
      var html = function (dup) { return '<span class="cft-s"' + (dup ? ' aria-hidden="true"' : '') + '>' + A.map(function (a, i) { return '<button type="button" class="' + a.c + '" data-cfi="' + i + '"' + (dup ? ' tabindex="-1"' : '') + '><span aria-hidden="true">' + a.ic + '</span><b>' + esc(a.t) + '</b>' + (a.m ? '<small>' + esc(a.m) + '</small>' : '') + '</button>'; }).join('') + '</span>'; };
      run.innerHTML = html(false); bar.classList.remove('go');
      var wd = run.firstChild.offsetWidth || A.length * 260;      // not measurable while the page is still hidden
      if (wd > view.clientWidth) { run.insertAdjacentHTML('beforeend', html(true)); run.style.setProperty('--cft-d', Math.round(wd / 55) + 's'); bar.classList.add('go'); }
    }
    function mapWin() { var f = document.querySelector('.mlc-civ .civ-pane-map iframe'); return f && f.contentWindow; }
    function onMap(w, b) {   // Dec 28: always the current ZIP's data (this handler is set up once and outlives a ZIP change)
      var MAPDATA = trafficBtn.md || {}, LIVE = trafficBtn.live || {};
      var mw = mapWin(), d = MAPDATA[w]; if (!mw || !d) return false;
      var on = !b.classList.contains('on-map');
      trafficBtn.cf.classList.remove('on-map'); [].slice.call(row.querySelectorAll('[data-w]')).forEach(function (x) { x.classList.remove('on-map'); });
      if (!on) { mw.postMessage({ type: 'mlc-overlay', clear: true }, location.origin); return true; }
      var pts = d.points.concat(w === 'traffic' && LIVE.pts ? LIVE.pts : []);
      if (!pts.length && !(w === 'traffic' && LIVE.on)) return false;      // nothing to place: show the list instead
      b.classList.add('on-map');
      mw.postMessage({ type: 'mlc-overlay', kind: w, title: d.title + (w === 'traffic' && LIVE.on ? ' · ' + LIVE.total + ' live' : ''), points: pts, lines: d.lines || [], flow: w === 'traffic' && LIVE.on }, location.origin);
      var mp = document.querySelector('.mlc-civ'); if (mp && mp.getBoundingClientRect().top < 0) mp.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return true;
    }
    function onMapCF(b) {
      var MAPDATA = trafficBtn.md || {}, LIVE = trafficBtn.live || {};
      var mw = mapWin(); if (!mw) return false;
      var on = !b.classList.contains('on-map');
      trafficBtn.cf.classList.remove('on-map'); [].slice.call(row.querySelectorAll('[data-w]')).forEach(function (x) { x.classList.remove('on-map'); });
      if (!on) { mw.postMessage({ type: 'mlc-overlay', clear: true }, location.origin); return true; }
      var t = MAPDATA.traffic, f = MAPDATA.flood;
      var tag = function (arr, k) { return (arr || []).map(function (q) { return Object.assign({ k: k }, q); }); };
      var pts = tag(t && t.points, 'closure').concat(tag(LIVE.pts, 'live'), tag(f && f.points, 'gauge'));
      if (!pts.length && !LIVE.on) return false;                      // nothing to place: show the list instead
      var title = [t ? t.title + (LIVE.on ? ' · ' + LIVE.total + ' live' : '') : LIVE.on ? '🚧 ' + LIVE.total + ' live incidents' : '', f ? f.title : ''].filter(Boolean).join('  ·  ');
      b.classList.add('on-map');
      mw.postMessage({ type: 'mlc-overlay', kind: 'traffic', title: title, points: pts, lines: (t && t.lines) || [], flow: LIVE.on }, location.origin);
      var mp = document.querySelector('.mlc-civ'); if (mp && mp.getBoundingClientRect().top < 0) mp.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return true;
    }
    var MAPDATA = trafficBtn.md = {}; trafficBtn.cfd = {};
    var L = function (a) { return a.filter(Boolean).map(function (x) { return '<span>' + x + '</span>'; }).join(''); };
    ['traffic', 'flood', 'dui'].forEach(function (w) { set(w, 'Checking…'); });
    window.__mlcEvCount = function (n) {
      set('events', n ? n + ' coming up' : 'What’s on nearby', '', false, '<b>Local events</b><span>Concerts, shows and community events in and around ' + esc(zip) + ', plus farmers markets, garage sales and estate sales</span><i>Click to see them</i>');
    };
    window.__mlcEvCount(window.__mlcEvN || 0);
    set('plan', 'Homes for sale', '', false, '<b>House hunting</b><span>Homes for sale near you, with the open-house map, neighborhoods, schools and the address report</span><i>Click to see homes</i>');
    set('hike', 'Trails · 50 mi', '', false, '<b>Plan a hike</b><span>Every trail within 50 miles: pick one from the list, or draw your route along the trails for distance, climb and time</span><i>Click to open the trail map</i>');
    if (false && !trafficBtn.rot && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      var TR = ['House hunt', 'Out & about'], tri = 0;
      trafficBtn.rot = setInterval(function () {
        var s = document.querySelector('.mlc-road [data-w="plan"] small'); if (!s || document.hidden) return;
        tri = (tri + 1) % TR.length; s.textContent = TR[tri];
      }, 2600);
    }
    // Dec 23: live incidents from TomTom (when its key is set up): added to the Roads count, list and map
    var LIVE = trafficBtn.live = { on: false, total: 0, pts: null };
    trafficBtn.liveMerge = null;
    var liveMerge = function () {
      var b = (trafficBtn.hid && trafficBtn.hid.traffic) || row.querySelector('[data-w="traffic"]'); if (!b || !LIVE.on) return;
      var sm0 = b.querySelector('small'); if (sm0.dataset.base != null) return;                 // already merged for this status
      var sm = b.querySelector('small'), base = sm.dataset.base || sm.textContent; sm.dataset.base = base;
      sm.textContent = base.replace(/^Not here yet$/, '').replace(/^None nearby$/, 'No closures') + (LIVE.total ? (base ? ' · ' : '') + LIVE.total + ' live' : '');
      var n = b.querySelector('.n'), c0 = +(n.dataset.base != null ? n.dataset.base : (n.textContent || 0)); n.dataset.base = c0;
      var tot = c0 + LIVE.total; n.hidden = !tot; n.textContent = tot || ''; if (LIVE.major) n.classList.add('hot');
      var tip = b.querySelector('.mlc-tip'); if (tip && !tip.querySelector('.tt-live')) tip.insertAdjacentHTML('beforeend', '<span class="tt-live">Live from TomTom: ' + esc(LIVE.summary) + '</span>');
      cfSync();
    };
    fetch('/api/mlc-tt?zip=' + zip).then(function (r) { return r.json(); }).then(function (t) {
      if (zip !== zipNow || !t || !t.configured || t.error) return;
      var COL = { 1: '#B91C1C', 6: '#EA580C', 8: '#111827', 9: '#CA8A04', 7: '#F59E0B' };
      LIVE.on = true; LIVE.items = t.incidents || []; LIVE.total = t.total || 0; LIVE.major = (t.incidents || []).some(function (i) { return i.mag >= 3; });
      LIVE.summary = [t.crashes ? t.crashes + ' crash' + (t.crashes > 1 ? 'es' : '') : '', t.jams ? t.jams + ' jam' + (t.jams > 1 ? 's' : '') : '', t.closed ? t.closed + ' closed' : '', (t.total - t.crashes - t.jams - t.closed) > 0 ? (t.total - t.crashes - t.jams - t.closed) + ' other' : ''].filter(Boolean).join(' · ') || 'nothing right now';
      LIVE.pts = (t.incidents || []).map(function (i) { return { lng: i.lon, lat: i.lat, c: COL[i.code] || '#7C3AED', t: i.cat + (i.roads ? ' · ' + i.roads : ''), s: [i.from && i.to ? i.from + ' → ' + i.to : i.from, i.delay ? Math.round(i.delay / 60) + ' min delay' : '', i.sev].filter(Boolean).join(' · ') + ' · live' }; });
      trafficBtn.liveMerge = liveMerge; liveMerge();
    }).catch(function () { /* no live layer */ });
    fetch('/api/mlc-traffic?zip=' + zip + '&v=2').then(function (r) { return r.json(); }).then(function (x) { return import('/assets/mlc/county.js').then(function (m) { return m.add(x, zip); }).catch(function () { return x; }); }).then(function (x) {   // Dec 28: plus county roads
      if (zip !== zipNow) return;
      if (!x || !x.supported) { set('traffic', 'Not here yet', '', false, '<b>Road closures</b>' + L(['No official road-work feed for this state yet. Live closures still show on the map.'])); return; }
      trafficBtn.cfd.r = x;
      var soon = x.total - x.active, first = (x.closures || [])[0];
      MAPDATA.traffic = { title: '🚧 ' + x.total + (x.states && x.states.length ? ' closures and road work' : ' road closure' + (x.total === 1 ? '' : 's')) + ' · ' + x.active + ' now', lines: (x.closures || []).filter(function (c) { return c.path; }).map(function (c) { return { path: c.path, c: !c.now ? '#F59E0B' : c.type === 'Full' ? '#B91C1C' : '#EA580C' }; }), points: (x.closures || []).filter(function (c) { return !c.ended && c.lat; }).map(function (c) {
        return { lng: c.lon, lat: c.lat, c: c.now ? (/full/i.test(c.type) ? '#B91C1C' : '#EA580C') : '#F59E0B', t: cfRamp(c) ? cfName(c) : [c.route, c.dir].filter(Boolean).join(' ') + (c.from ? ' at ' + c.from : ''),
          s: (c.now ? 'Now' : 'Starts ' + new Date(c.start).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })) + ' · ' + (c.src ? (c.type === 'Full' ? 'Road closed' : c.type === 'Work' ? 'Road work' : 'Some lanes closed') + (c.end ? ' · until ' + new Date(c.end).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '') + (c.why ? ' · ' + c.why : '') : (c.type || 'Closure') + (c.lanes ? ' · ' + c.lanes : '')), src: c.src || '', note: c.src ? [c.note, c.alt ? 'Other route: ' + c.alt : ''].filter(Boolean).join(' ') : '' };
      }) };
      set('traffic', x.total ? (x.active ? x.active + ' now' : 'None now') + (soon ? ' · ' + soon + ' soon' : '') : 'None nearby', x.total ? String(x.total) : '', x.full > 0 && x.active > 0,
        '<b>Road closures within ' + x.radius + ' miles</b>' + L([
          esc(x.active + ' happening now' + (x.full ? ' (' + x.full + ' full closure' + (x.full > 1 ? 's' : '') + ')' : '')),
          esc(soon + ' starting in the next 48 hours'),
          x.ended ? esc(x.ended + ' reopened in the past 24 hours') : '',
          first ? esc('Nearest: ' + [first.route, first.dir].filter(Boolean).join(' ') + (first.from ? ' at ' + first.from : '') + ' · ' + first.mi + ' mi') : '',
          '<i>' + (x.state === 'CA' ? ['Caltrans'] : []).concat((x.counties || []).concat(x.states || []).map(function (c) { return esc(c.name); })).join(', ') + ' · click to see them on the map, then 🚦 Live traffic for crashes and jams</i>']));
    }).catch(function () { set('traffic', 'Couldn’t check'); });
    fetch('/api/mlc-flood?zip=' + zip + '&v=2').then(function (r) { return r.json(); }).then(function (x) {
      if (zip !== zipNow) return;
      trafficBtn.cfd.f = x;
      var al = x.alerts || [], warn = x.warn || 0, g = x.flooding || 0, up = x.rising || 0, gs = x.gauges || [];
      var CAT = { major: 'Major flooding', moderate: 'Moderate flooding', minor: 'Minor flooding', action: 'Near flood stage' };
      MAPDATA.flood = { title: '🌊 ' + (al.length ? al.map(function (a) { return a.title; }).join(' · ') + ' · ' : '') + gs.length + ' river gauges', points: gs.filter(function (q) { return isFinite(q.lat); }).map(function (q) {
        return { lng: q.lon, lat: q.lat, c: /major|moderate|minor/.test(q.now) ? '#B91C1C' : q.now || q.next ? '#F59E0B' : '#2563EB', t: q.name,
          s: (q.now ? CAT[q.now] : q.next ? 'Forecast: ' + CAT[q.next].toLowerCase() : 'Normal') + (q.stage != null ? ' · ' + Number(q.stage).toFixed(1) + ' ' + (q.unit || 'ft') : '') + ' · ' + q.mi + ' mi away' };
      }) };
      set('flood', warn ? warn + ' warning' + (warn > 1 ? 's' : '') : g ? g + ' river' + (g > 1 ? 's' : '') + ' flooding' : al.length ? al.length + ' advisor' + (al.length > 1 ? 'ies' : 'y') : up ? up + ' may flood' : 'None now',
        al.length + g ? String(al.length + g) : '', warn > 0 || g > 0,
        '<b>Flooding near ' + esc(x.place || 'you') + '</b>' + L(al.map(function (a) { return esc(a.title) + (a.expires ? ' · until ' + esc(new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })) : ''); })
          .concat([al.length ? '' : 'No flood alerts right now', esc(gs.length + ' river and creek gauges within 25 mi: ' + (g ? g + ' in flood' : 'none in flood') + (up ? ', ' + up + ' forecast to flood' : '')), '<i>NWS · NOAA · click to see gauges on the map</i>'])));
    }).catch(function () { set('flood', 'Couldn’t check'); });
    // Dec 21: Police = police & safety alerts + police news + DUI checkpoints
    var J = function (url) { return fetch(url).then(function (r) { return r.json(); }).then(function (j) { return /\/api\/mlc-alerts/.test(url) ? fixAlerts(j) : j; }).catch(function () { return {}; }); };
    Promise.all([J('/api/mlc-dui?zip=' + zip + '&v=4'), J('/api/mlc-alerts?zip=' + zip + '&f=2'), J('/api/mlc-alerts?scope=county&zip=' + zip + '&f=2')]).then(function (r) {
      if (zip !== zipNow) return;
      var x = r[0] || {}, A = (r[1] && r[1].alerts) || {}, C = r[2] || {};
      var crime = (A.crime || []).concat(C.emergency || []);
      var civil = (A.county || []).concat(A.city || []).filter(function (a) { return /evacuat|shelter|civil|emergency|911|hazard|danger/i.test((a.title || '') + ' ' + (a.headline || '')); });
      var al = crime.concat(civil), up = x.upcoming || [], rec = x.items || [], nx = up[0];
      var fmt = function (d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); };
      set('dui', al.length ? al.length + ' alert' + (al.length > 1 ? 's' : '') + ' now' : nx ? 'Checkpoint ' + (nx.when ? fmt(nx.when) : 'soon') : 'No alerts now',
        al.length + up.length ? String(al.length + up.length) : '', al.length > 0 || up.length > 0,
        '<b>Police · ' + esc(x.county || x.place || 'your area') + '</b>' + L(al.slice(0, 3).map(function (a) { return esc('Alert: ' + (a.title || '')); })
          .concat(al.length ? [] : ['No police or safety alerts right now'])
          .concat(up.slice(0, 2).map(function (i) { return esc('Checkpoint ' + (i.when ? fmt(i.when) : 'soon') + ': ' + i.title); }))
          .concat(up.length ? [] : ['No DUI checkpoints announced'])
          .concat(rec.slice(0, 1).map(function (i) { return esc('Recent: ' + i.title); }))
          .concat(['<i>Click for alerts, police activity and checkpoints</i>'])));
    }).catch(function () { set('dui', 'Couldn’t check'); });
  }
  function show(zip) {
    if (!frame || !/^\d{5}$/.test(zip || '') || zip === zipNow) return; zipNow = zip;
    trafficBtn(zip);
    frame.src = '/' + zip + '?embed=1';
    var h = sec.querySelector('.mlc-pt-h b'); if (h) h.textContent = 'Your portal · ZIP ' + zip;
    var a = sec.querySelector('.mlc-pt-open'); if (a) a.href = '/' + zip;
  }
  function vis() {
    if (!frame || !frame.contentWindow) return;
    var r = frame.getBoundingClientRect();
    frame.contentWindow.postMessage({ type: 'mlc-vis', top: -r.top, h: window.innerHeight }, location.origin);
  }
  function mount() {
    var split = document.querySelector('#home-lp .mlc-split');
    if (!split) { if (++tries < 80) setTimeout(mount, 250); return; }
    document.querySelectorAll('.mlc-town').forEach(function (t) { t.remove(); });
    if (document.querySelector('.mlc-pt')) return;
    sec = document.createElement('section'); sec.className = 'mlc-pt'; sec.setAttribute('aria-label', 'Your portal');
    sec.innerHTML = '<div class="hl-wrap"><div class="mlc-pt-h"><b>Your portal</b><a class="mlc-pt-open" href="#">Open full page →</a></div>' +
      '<iframe class="mlc-pt-frame" title="Your portal: weather, news, alerts, markets, homes and more" scrolling="no"></iframe></div>';
    split.parentNode.insertBefore(sec, split.nextSibling);
    frame = sec.querySelector('iframe');
    frame.addEventListener('load', vis);
    var z = zipGuess();
    if (z) show(z);
    else fetch('/api/whereami').then(function (r) { return r.json(); }).then(function (j) { if (!zipNow && j && /^\d{5}$/.test(j.postal || '')) show(j.postal); }).catch(function () {});
  }
  document.addEventListener('mlc-zip-change', function (e) { show(e.detail); });
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !frame || e.source !== frame.contentWindow || !e.data || e.data.type !== 'mlc-pt-h') return;
    frame.style.height = Math.max(400, Math.min(+e.data.h || 0, 20000)) + 'px';
  });
  var ticking = false;
  function onScroll() { if (ticking) return; ticking = true; requestAnimationFrame(function () { ticking = false; vis(); }); }
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();

// ---- Home: the ZIP label says which ZIP we guessed from the connection, and invites a more exact one ----
(function () {
  if (window.top !== window || !MLC_HOME) return;
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Dec 20: one line, above the ZIP box and the three buttons beside it
  function zipLab() {
    var form = document.getElementById('hl-zip'), lab = form && form.querySelector('label'); if (!lab) return null;
    var t = document.querySelector('.mlc-ziplab');
    if (!t) {
      [].slice.call(lab.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) n.remove(); });
      t = document.createElement('p'); t.className = 'mlc-ziplab';
    }
    var row = document.querySelector('.mlc-ziprow'), at = row || form;
    if (t.nextElementSibling !== at) at.parentNode.insertBefore(t, at);
    return t;
  }
  window.__mlcZipLab = zipLab;
  function put(zip, place) {
    var t = zipLab(); if (!t) return;
    t.innerHTML = zip ? 'Based on our data: <b>' + esc(zip) + '</b>' + (place ? ' <span>(' + esc(place) + ')</span>' : '') +
      '<small> · add yours for a closer circle</small>'
      : 'Your ZIP code<small> · add it for a more specific circle</small>';
    t.title = 'Your ZIP code based on our data. Add your ZIP code below for a more specific local circle.';
  }
  var typed = null;
  document.addEventListener('mlc-zip-typed', function (e) {
    typed = e.detail;
    var t = zipLab(); if (!t) return;
    t.innerHTML = 'Showing ZIP code: <b>' + esc(typed) + '</b> <span class="mlc-zipplace"></span><small> · </small><button type="button" class="mlc-zipreset" title="Go back to the ZIP code based on our data">↺ Back to my location</button>';
    var where = document.querySelector('.mlc-civ .civ-where');      // the facts panel names the town once it loads
    var n = 0, iv = setInterval(function () {
      var m = where && /^(.+?) · ZIP (\d{5})$/.exec(where.textContent || '');
      var sp = t.querySelector('.mlc-zipplace');
      if (m && m[2] === typed && sp) { sp.textContent = '(' + m[1] + ')'; clearInterval(iv); }
      if (++n > 40 || typed !== e.detail) clearInterval(iv);
    }, 250);
  });
  document.addEventListener('mlc-zip-own', function (e) { typed = null; put(e.detail.zip, e.detail.place); });
  // Dec 22: the trip planner: Hike / House hunting / Out and about, each with a few one-click steps on this page
  window.__mlcTrip = function (k) { tripPlanner(k); };
  // Dec 23: Around town (in the portal) opens the Out and about planner
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'mlc-plan') { if (e.data.town) window.__mlcTown = e.data.town; tripPlanner(e.data.kind || 'out'); } });
  // Dec 23: Hike has its own button on the map: straight to the trail map in a pop-up
  window.__mlcHike = function () {
    var mf = document.querySelector('.mlc-civ .civ-pane-map iframe'), msrc = mf ? mf.getAttribute('src') || mf.src : '';
    if (!msrc) return;
    tripView(msrc.replace(/([?&])hike=1&?/, '$1') + '&hike=1', '🥾 Plan a hike', true);
  };
  function factsPopup() {
    var pane = document.getElementById('civ-pane-facts'); if (!pane) return;
    var home = pane.parentNode, d = document.getElementById('mlc-facts-dlg');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'mlc-facts-dlg'; d.setAttribute('aria-labelledby', 'mlc-facts-h');
      d.innerHTML = '<div class="fd-h"><span class="fd-ic" aria-hidden="true">📊</span><div><h2 id="mlc-facts-h">Facts about your area</h2><p class="fd-sub"></p></div><button type="button" class="fd-x" aria-label="Close">✕</button></div><div class="fd-b mlc-civ civ-dlg"></div>';
      document.body.appendChild(d);
      d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('.fd-x')) d.close(); });
      d.addEventListener('close', function () {
        var p = document.getElementById('civ-pane-facts'), back = d.__home;
        if (p && back && p.parentNode !== back) back.appendChild(p);
        document.documentElement.style.overflow = '';
      });
    }
    d.__home = home;
    var where = document.querySelector('.mlc-ziplab b'), lab = document.querySelector('.mlc-ziplab');
    d.querySelector('.fd-sub').textContent = lab ? lab.textContent.replace(/·.*$/, '').replace(/^\s*(Based on our data|Showing ZIP code):\s*/, 'ZIP ').trim() : '';
    d.querySelector('.fd-b').appendChild(pane);
    document.documentElement.style.overflow = 'hidden';
    d.showModal();
    try { pane.focus({ preventScroll: true }); } catch (er) { /* fine */ }
  }
  var TRIP_KIND = 'house';
  function tripPlanner(kind) {
    // Dec 23: one planner per button: House hunting (map button) or Out and about (Around town)
    if (kind) TRIP_KIND = kind;
    var d = document.getElementById('mlc-trip');
    if (d && d.dataset.kind !== TRIP_KIND) { d.remove(); d = null; }
    if (!d) {
      d = document.createElement('dialog'); d.id = 'mlc-trip'; d.setAttribute('aria-labelledby', 'mlc-trip-h'); d.dataset.kind = TRIP_KIND;
      var T = [
        { k: 'house', ic: '🏡', t: 'House hunting', s: 'Homes for sale, open houses, neighborhoods', c: 'hh', a: [['frame', 'Homes for sale near you', '[data-open="homes"]'], ['frame', 'Open-house map', '[data-open="homemap"]'], ['frame', 'Schools & essentials by ZIP', '[data-open="schools"]']] },
        { k: 'out', ic: '🎉', t: 'Out and about', s: 'Food, events and getting around', c: 'oa', a: [['frame', 'Places to eat', '[data-open="eat"]'], ['frame', 'Local events', '[data-open="events"]'], ['map', 'Show food, ATMs & parking on the map', ['food', 'atm', 'park'], 15.2], ['road', 'Road closures nearby', 'traffic']] }
      ];
      T = T.filter(function (t) { return t.k === TRIP_KIND; });
      var HEAD = TRIP_KIND === 'out' ? ['🎉 Around town', 'Plan your day out' + (window.__mlcTown ? ' in ' + window.__mlcTown : '')] : ['🏡 House hunting', 'Plan your house hunt'];
      d.innerHTML = '<div class="tp-in"><button type="button" class="tp-x" aria-label="Close">✕</button><p class="tp-k">' + HEAD[0] + '</p><h2 id="mlc-trip-h">' + HEAD[1] + '</h2>' +
        '<div class="tp-grid tp-one">' + T.map(function (t) {
          return '<section class="tp-c ' + t.c + '"><div class="tp-top"><span class="tp-ic" aria-hidden="true">' + t.ic + '</span><span><b>' + t.t + '</b><small>' + t.s + '</small></span></div><ul>' +
            t.a.map(function (x, i) { return '<li><button type="button" data-tp="' + t.k + ':' + i + '">' + x[1] + '<i aria-hidden="true">→</i></button></li>'; }).join('') + '</ul></section>';
        }).join('') + '</div></div>';
      document.body.appendChild(d);
      d.addEventListener('click', function (e) {
        if (e.target === d || e.target.closest('.tp-x')) { d.close(); return; }
        var b = e.target.closest('[data-tp]'); if (!b) return;
        var kk = b.dataset.tp.split(':'), t = T.filter(function (q) { return q.k === kk[0]; })[0], x = t && t.a[+kk[1]]; if (!x) return;
        d.close();
        // Dec 22: everything opens in a large pop-up right here, not further down the page
        var mf = document.querySelector('.mlc-civ .civ-pane-map iframe'), msrc = mf ? mf.getAttribute('src') || mf.src : '';
        var zip = (/[?&]zip=(\d{5})/.exec(msrc) || [])[1] || window.__mlcZip || '';
        var OPEN = { '[data-open="eat"]': 'eat', '[data-open="events"]': 'events', '[data-open="homes"]': 'homes', '[data-open="homemap"]': 'homemap', '[data-open="matcher"]': 'matcher', '[data-open="addr"]': 'addr', '[data-open="schools"]': 'schools', '[data-guide="see"]': 'see', '.pt-w.weather': 'weather' };
        if (x[0] === 'road') { var rb = document.querySelector(/^(traffic|flood)$/.test(x[2]) ? '.mlc-cft [data-w="cf"]' : '.mlc-road [data-w="' + x[2] + '"]'); if (rb) { window.scrollTo({ top: 0, behavior: 'smooth' }); rb.click(); } return; }
        // Dec 29: tools that live on this page open in one window here, not in a second copy of the page
        if (x[0] === 'frame' && /^(events|homes|homemap|matcher|addr|schools)$/.test(OPEN[x[2]] || '') && window.__mlcOpenIn) { window.__mlcOpenIn(OPEN[x[2]]); return; }
        var src = x[0] === 'hike' ? msrc.replace(/([?&])hike=1&?/, '$1') + '&hike=1'
          : x[0] === 'map' ? msrc + '&cats=' + x[2].join(',') + '&z=' + x[3]
          : '/' + zip + '?embed=1&open=' + (OPEN[x[2]] || '');
        tripView(src, t.ic + ' ' + x[1].replace(/:.*$/, ''), x[0] === 'hike' || x[0] === 'map');
      });
    }
    d.showModal();
  }
  function tripView(src, title, isMap) {
    var v = document.getElementById('mlc-tripview');
    if (!v) {
      v = document.createElement('dialog'); v.id = 'mlc-tripview'; v.setAttribute('aria-labelledby', 'mlc-tv-h');
      v.innerHTML = '<div class="tv-h"><button type="button" class="tv-back">‹ Back</button><h2 id="mlc-tv-h"></h2><button type="button" class="tv-x" aria-label="Close">✕</button></div><iframe title="Trip planner" allow="fullscreen; geolocation" allowfullscreen></iframe>';
      document.body.appendChild(v);
      v.addEventListener('click', function (e) {
        if (e.target === v || e.target.closest('.tv-x')) v.close();
        if (e.target.closest('.tv-back')) { v.close(); if (v.dataset.back === 'homes') window.__mlcOpenIn('homes'); else tripPlanner(); }
      });
      v.addEventListener('close', function () { if (v.open) return; var f = v.querySelector('iframe'); f.src = 'about:blank'; });   // not when it has just been reopened
      window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'mlc-hike-closed' && v.open) v.close(); });
    }
    v.querySelector('#mlc-tv-h').textContent = title;
    v.classList.toggle('is-map', !!isMap); v.dataset.back = '';
    v.querySelector('iframe').src = src;
    v.showModal();
  }
  function row() {
    var form = document.getElementById('hl-zip'), hb = document.querySelector('.mlc-hb');
    if (!form || !hb) return false;
    if (document.querySelector('.mlc-ziprow')) return true;
    var r = document.createElement('div'); r.className = 'mlc-ziprow';
    form.parentNode.insertBefore(r, form); r.appendChild(form); r.appendChild(hb);
    // Dec 21: the FREE line is plain words now, heading a short "why sign up" note in the open space under the buttons
    if (!document.querySelector('.mlc-why')) {
      var why = document.createElement('section'); why.className = 'mlc-why'; why.setAttribute('aria-labelledby', 'mlc-why-h');
      why.innerHTML = '<h2 id="mlc-why-h" title="Free: your own private portal for your corner of town"><span class="free">FREE</span> Your own private local portal</h2>' +
        '<p class="mlc-why-note">Anyone can browse by ZIP. An account adds your own page, saved everywhere, plus chat, friends and photos.</p>' +
        '<ul>' +
          '<li><b>🏠 A page of your own</b><span>yourname.mylocalcircle.us, to say hello to neighbors.</span></li>' +
          '<li><b>📍 Your page, on any device</b><span>Your layout and links are saved to your account, not just this browser.</span></li>' +
          '<li class="more"><b>💬 Private chat with friends</b><span>Message friends one to one. Only the two of you can read it.</span></li>' +
          '<li class="more"><b>👥 Friends by page name</b><span>Add neighbors by their page name. You\u2019re connected only once they accept.</span></li>' +
          '<li class="more"><b>📷 Your photos &amp; videos</b><span>Keep up to 1,000 in your own private space, and share just the ones you pick with friends.</span></li>' +
          '<li class="more"><b>🔗 Links &amp; 📅 your own calendar</b><span>Save your favorite links and keep a calendar only you can see.</span></li>' +
          '<li class="more"><b>👋 Neighbors can say hello</b><span>A Messages button on your page, so neighbors can reach you without seeing your email.</span></li>' +
          '<li class="more"><b>🗣️ Post in your community</b><span>Share questions, tips and news for your town, and reply to neighbors.</span></li>' +
          '<li class="more"><b>🔎 Members-only searches</b><span>Top spots nearby, garage sales, fresh homes for sale and address reports.</span></li>' +
          '<li class="more"><b>🚫 No ads \u00b7 No tracking</b><span>No ads, no tracking and no cookies for visitors. Free.</span></li>' +
          '<li><b>✋ Four things to join</b><span>Name, ZIP, email, password. No phone, no card. <a class="mlc-why-priv" href="/privacy">How we handle your data →</a></span></li>' +
        '</ul>' +
        '<p class="mlc-why-go"><span class="slot"></span> <span class="mem">Member?<a href="/mypage?signin=1">Sign in</a></span></p>';
      r.parentNode.insertBefore(why, r.nextSibling);
      var cl = hb.querySelector('.mlc-hb-claim');           // your own page button sits in the note's bottom line
      if (cl) { why.querySelector('.slot').replaceWith(cl); if (!cl.querySelector('.su')) cl.querySelector('.t').insertAdjacentHTML('beforebegin', '<span class="su">Sign up</span>'); cl.addEventListener('click', function () { location.href = '/mypage?join=1'; }); }
      // Dec 30: already signed in: the bottom line is Member home and Sign out instead of Sign up and Sign in
      var ses = null; try { ses = JSON.parse(localStorage.getItem('mlc-auth') || 'null'); } catch (e) { /* storage off */ }
      if (ses && ses.user) {
        var go = why.querySelector('.mlc-why-go'), out = document.createElement('div'); go.style.display = 'none'; out.className = 'mlc-why-in';
        out.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:7px;padding-top:7px;border-top:1px solid #E2EAF6';
        out.innerHTML = '<a href="/assets/mlc/circle.html" style="flex:1;padding:9px 12px;border-radius:10px;background:#1E4FB8;color:#fff;font:700 13.5px/1.2 system-ui,sans-serif;text-align:center;text-decoration:none">Member home</a><button type="button" style="padding:8px 13px;border:1px solid #C5D2E6;border-radius:10px;background:#fff;color:#1E293B;font:600 13.5px/1.2 system-ui,sans-serif;cursor:pointer">Sign out</button>';
        go.after(out);
        out.querySelector('button').addEventListener('click', function () {
          var b = this, end = function () { try { localStorage.removeItem('mlc-auth'); } catch (e) { /* storage off */ } location.reload(); }; b.disabled = true; b.textContent = 'Signing out…';
          var K = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN', cut = setTimeout(end, 4000);
          fetch('https://pipzvzxcfvsxyiwmqpyv.supabase.co/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + ses.access_token } }).catch(function () { /* the saved sign-in is removed either way */ }).then(function () { clearTimeout(cut); end(); });
        });
      }
    }
    // Dec 21: a placeholder beside Discover, for a tool still to be decided
    if (!hb.querySelector('.mlc-hb-tbd')) {
      var tb = document.createElement('button'); tb.type = 'button'; tb.className = 'mlc-hb-b mlc-hb-tbd'; tb.setAttribute('data-hb', 'soon');
      // Dec 22: TBD becomes "Plan a trip", toggling through the kinds of trip
      tb.innerHTML = '<span class="i" aria-hidden="true">🧭</span><span class="t"><b>Plan a trip: <span class="rot3">House hunting</span></b></span>';
      tb.setAttribute('aria-label', 'Plan a trip: a hike, house hunting or out and about');
      tb.removeAttribute('data-hb');                      // opens the trip planner, not "coming soon"
      tb.querySelector('b').innerHTML = '<span class="pfx-l">Plan a trip: </span><span class="pfx-s">Plan: </span><span class="rot3">House hunting</span>';
      tb.addEventListener('click', function (e) { e.stopPropagation(); tripPlanner(); });
      // Dec 23: Plan a trip now sits on the map; this one is kept off the page
      var TRIPS = ['House hunting', 'Hike', 'Out and about'], ti = 0;
      if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) setInterval(function () {
        if (document.hidden) return; var s = tb.querySelector('.rot3'); if (!s) return;
        ti = (ti + 1) % TRIPS.length; s.classList.add('out');
        setTimeout(function () { s.textContent = TRIPS[ti]; s.classList.remove('out'); }, 200);
      }, 2600);
    }
    // shorter words so each slim button reads in full (the full wording stays as the tooltip)
    [['.mlc-hb-disc .t b', 'Discover places in USA'], ['.mlc-hb-edit .t b', 'Customize your layout']].forEach(function (x) {
      var b = hb.querySelector(x[0]); if (!b) return;
      var full = b.textContent.trim(); b.textContent = x[1]; b.closest('button').title = full;
    });
    // Dec 23: Customize your layout and Discover places in USA stay in the code but are off the page;
    // the map's Facts toggle takes Customize's spot
    var ed = hb.querySelector('.mlc-hb-edit'), di = hb.querySelector('.mlc-hb-disc');
    if (ed && !hb.querySelector('.mlc-hb-facts')) {
      var fb = document.createElement('button'); fb.type = 'button'; fb.className = 'mlc-hb-b mlc-hb-facts'; fb.setAttribute('aria-pressed', 'false');
      fb.innerHTML = '<span class="i" aria-hidden="true">📊</span><span class="t"><b>Factoids for data geeks</b></span>';
      fb.title = 'Facts about this area beside the map: people, homes, jobs, schools and more';
      ed.parentNode.insertBefore(fb, ed);
      // Dec 23: Facts opens in a pop-up of its own (like Homes for sale), not beside the map
      fb.addEventListener('click', function (e) { e.stopPropagation(); factsPopup(); });
    }
    [ed, di].forEach(function (b) { if (b) { b.hidden = true; b.classList.add('mlc-off'); } });
    zipLab();
    if (window.dispatchEvent) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 50);   // the map re-measures its bottom
    return true;
  }
  (function wait(n) { if (!row() && n < 120) setTimeout(function () { wait(n + 1); }, 250); })(0);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.mlc-zipreset'); if (!b) return;
    var f = document.getElementById('hl-zip'), i = f && f.querySelector('input[name="zip"]');
    if (i) i.value = '';
    if (f) f.requestSubmit();                       // an empty box = back to the visitor's own ZIP (and forgets the typed one)
  });
  function boot() {
    var sz = null; try { sz = localStorage.getItem('mlc-home-zip'); } catch (e) { sz = null; }
    if (/^\d{5}$/.test(sz || '')) { document.dispatchEvent(new CustomEvent('mlc-zip-typed', { detail: sz })); return; }
    put(null);
    fetch('/api/whereami').then(function (r) { return r.json(); }).then(function (j) {
      if (!typed && j && /^\d{5}$/.test(j.postal || '')) put(j.postal, [j.city, j.region].filter(Boolean).join(', '));
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();


// ---- Home: the portal's six buttons, under "Claim your own page" (Dec 20). Each opens its tool in the portal below. ----
(function () {
  if (window.top !== window || !MLC_HOME) return;
  var BOYS = ['liam', 'noah', 'oliver', 'theodore', 'henry', 'james', 'elijah', 'mateo', 'william', 'lucas'];
  var GIRLS = ['olivia', 'charlotte', 'emma', 'amelia', 'sophia', 'mia', 'isabella', 'evelyn', 'sofia', 'eliana'];
  var CLAIM = ['yourname']; for (var k = 0; k < 10; k++) { CLAIM.push(BOYS[k], GIRLS[k]); if (k % 2 === 1) CLAIM.push('yourname'); }   // Dec 21: 'yourname' instead of 'Your own page'
  var NEWT = ['Coming soon', 'Something new for your neighborhood', 'Stay tuned'];
  var FLAG = '<span class="fl">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return '<i style="--k:' + k + '"></i>'; }).join('') + '</span>';
  function frame() { return document.querySelector('.mlc-pt-frame'); }
  function toast(t) {
    var el = document.getElementById('mlc-hb-toast'); if (!el) { el = document.createElement('div'); el.id = 'mlc-hb-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }
  function act(what, extra) {
    var f = frame(); if (!f || !f.contentWindow) return;
    var msg = { type: 'mlc-open', what: what }; for (var x in extra || {}) msg[x] = extra[x];
    if (what !== 'bm-drop') {
      var html = document.documentElement, sb = html.style.scrollBehavior; html.style.scrollBehavior = 'auto';
      window.scrollTo(0, Math.max(0, f.getBoundingClientRect().top + window.scrollY - 12)); html.style.scrollBehavior = sb;
      window.dispatchEvent(new Event('scroll'));
    }
    requestAnimationFrame(function () { f.contentWindow.postMessage(msg, location.origin); });
  }
  function nLinks() { try { var v = JSON.parse(localStorage.getItem('mlc-portal-v1') || 'null'); return v && Array.isArray(v.links) ? v.links.length : 0; } catch (e) { return 0; } }
  function bmLabel() {
    var n = nLinks(), b = document.querySelector('.mlc-hb-bm'); if (!b) return;
    b.querySelector('.t b').textContent = n ? 'Add or edit your personal bookmarks' : 'Add your personal bookmarks';
    var c = b.querySelector('.cnt'); c.hidden = !n; c.textContent = n;
  }
  function linkFromDrop(dt) {
    var url = (dt.getData('text/uri-list') || '').split('\n').filter(function (x) { return x && x[0] !== '#'; })[0] || dt.getData('text/plain') || '';
    var name = '', moz = dt.getData('text/x-moz-url'); if (moz) name = moz.split('\n')[1] || '';
    return { url: url.trim(), name: name.trim() };
  }
  function mount() {
    var cta = document.getElementById('mlc-portal-cta');
    if (!cta) { if ((mount.n = (mount.n || 0) + 1) < 80) setTimeout(mount, 250); return; }
    if (document.querySelector('.mlc-hb')) return;
    var box = document.createElement('div'); box.className = 'mlc-hb';
    box.innerHTML =
      '<button type="button" class="mlc-hb-b mlc-hb-bm" data-hb="bm" title="Click to see your bookmarks, or drop a link here to add it"><span class="i i-bm" aria-hidden="true">🔗</span><span class="t"><b>Add your personal bookmarks</b><small>⇣ even drag &amp; drop</small></span><span class="cnt" hidden></span><span class="go g-bm" aria-hidden="true">▾</span></button>' +
      '<button type="button" class="mlc-hb-b mlc-hb-claim" data-hb="claim"><span class="i i-claim" aria-hidden="true">🏠</span><span class="t"><b class="rot">Your own page</b></span><span class="go g-claim" aria-hidden="true">+</span></button>' +
      '<button type="button" class="mlc-hb-b mlc-hb-disc" data-hb="discover"><span class="i i-flag" aria-hidden="true"><span class="pole"></span>' + FLAG + '</span><span class="t"><b>Discover other places in USA</b><small class="chips"><em>ZIP</em><em>Town</em><em>State</em></small></span><span class="go g-disc" aria-hidden="true">→</span></button>' +
      '<button type="button" class="mlc-hb-b mlc-hb-new" data-hb="soon"><span class="i i-new" aria-hidden="true">✨</span><span class="t"><b class="rot2">' + NEWT[0] + '</b></span><span class="go g-new" aria-hidden="true">→</span></button>' +
      '<button type="button" class="mlc-hb-b mlc-hb-edit" data-hb="edit"><span class="i i-edit" aria-hidden="true">▦</span><span class="t"><b>Customize the layout of your page</b><small>Move, add or remove panels</small></span></button>' +
      '<button type="button" class="mlc-hb-b mlc-hb-soon" data-hb="soon"><span class="i i-soon" aria-hidden="true">✨</span><span class="t"><b>Coming soon</b><small>Something new for your neighborhood</small></span></button>';
    cta.parentNode.insertBefore(box, cta.nextSibling);
    setTimeout(function () { var c = document.querySelector('.mlc-civ'); if (c && c.fitMap) c.fitMap(); }, 50);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hb]'); if (!b) return;
      var w = b.getAttribute('data-hb');
      if (w === 'soon') return toast('Coming soon to mylocalcircle.us');
      if (w === 'claim') { location.href = '/mypage?join=1'; return; }
      act(w);
    });
    var bm = box.querySelector('.mlc-hb-bm');
    bm.addEventListener('dragover', function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; bm.classList.add('drop'); });
    bm.addEventListener('dragleave', function () { bm.classList.remove('drop'); });
    bm.addEventListener('drop', function (e) {
      e.preventDefault(); bm.classList.remove('drop');
      var x = linkFromDrop(e.dataTransfer); if (!/^https?:\/\//i.test(x.url)) return toast('Drop a web link to add it');
      act('bm-drop', { url: x.url, name: x.name }); toast('Adding bookmark…'); setTimeout(bmLabel, 900);
    });
    bmLabel();
    addEventListener('storage', function (e) { if (e.key === 'mlc-portal-v1') bmLabel(); });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, ci = 0, ni = 0;
    if (!reduce) setInterval(function () {
      if (document.hidden) return;
      ci = (ci + 1) % CLAIM.length; var c = document.querySelector('.mlc-hb-claim .rot'), nm = CLAIM[ci]; if (!c) return;
      c.innerHTML = nm ? '<span class="nm">' + nm + '</span>.mylocalcircle.us' : 'Your own page';
      var r2 = box.querySelector('.rot2'); if (r2) { ni = (ni + 1) % NEWT.length; r2.textContent = NEWT[ni]; }
    }, 2600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();


// Dec 27: on computers the left column ends level with the map: if it still runs longer, the intro text steps down a little
(function () {
  if (window.MLC_MEMBER) return;
  function fit() {
    var L = document.querySelector('.mlc-left'), M = document.querySelector('.mlc-civ'), root = document.documentElement, why = document.querySelector('.mlc-left .mlc-why');
    if (why) why.style.minHeight = '';
    var MP = M && M.querySelector('.civ-pane-map'), MF = MP && MP.querySelector('iframe');
    if (M) M.classList.remove('mlc-fit-tall');
    [M, MP].forEach(function (e) { if (e && e.dataset.fitOrig != null) { e.style.removeProperty('height'); if (e.dataset.fitOrig) e.style.height = e.dataset.fitOrig; delete e.dataset.fitOrig; } });   // put back only what this step changed
    if (!L || !M || innerWidth < 900) { root.style.removeProperty('--mlc-fit'); return; }
    root.style.setProperty('--mlc-fit', '1');
    for (var i = 0; i < 18; i++) {
      var over = L.getBoundingClientRect().bottom - M.getBoundingClientRect().bottom;
      if (over <= .5) break;
      var f = +(root.style.getPropertyValue('--mlc-fit') || 1) - .01; if (f < .84) break;
      root.style.setProperty('--mlc-fit', f.toFixed(2));
    }
    // narrow screens: if the column is still longer, the map grows to meet it
    var still = (why || L).getBoundingClientRect().bottom - M.getBoundingClientRect().bottom;
    if (still > .5) {
      var hs = [M, MP].map(function (e) { return e ? e.getBoundingClientRect().height + still : 0; });   // measure first, then change
      [M, MP].forEach(function (e, i) {
        if (!e) return;
        e.dataset.fitOrig = e.style.height || ''; e.style.setProperty('height', hs[i] + 'px', 'important');
      });
      M.classList.add('mlc-fit-tall');
      return;
    }
    // then the FREE box stretches so its bottom edge sits exactly on the map's bottom edge
    if (why) {
      var gap = M.getBoundingClientRect().bottom - why.getBoundingClientRect().bottom;
      if (Math.abs(gap) > .5) why.style.minHeight = Math.max(0, why.getBoundingClientRect().height + gap) + 'px';
    }
  }
  var t = 0, again = function () { clearTimeout(t); t = setTimeout(fit, 150); };
  if (window.ResizeObserver) setTimeout(function () { var M = document.querySelector('.mlc-civ'); if (M) new ResizeObserver(again).observe(M); }, 500);
  addEventListener('load', function () { fit(); setTimeout(fit, 1200); setTimeout(fit, 2600); setTimeout(fit, 5000); }); addEventListener('resize', again);
  if (document.readyState !== 'loading') setTimeout(fit, 300); else document.addEventListener('DOMContentLoaded', function () { setTimeout(fit, 300); });
})();

// Dec 27: the four "FREE" features take turns filling the whole area, one at a time (dots to pick one; pauses on hover)
(function () {
  if (window.MLC_MEMBER) return;
  var at = -1, hold = false, timer = 0;
  function setup() {
    var box = document.querySelector('.mlc-why'), ul = box && box.querySelector('ul'); if (!ul || box.dataset.spot) return !!ul;
    box.dataset.spot = '1';
    var h = ul.getBoundingClientRect().height;   // keep the area's height so nothing around it moves
    ul.style.height = Math.max(96, Math.round(h)) + 'px'; box.classList.add('spot-stack');
    var dots = document.createElement('div'); dots.className = 'spot-dots'; dots.setAttribute('role', 'tablist');
    dots.innerHTML = [].map.call(ul.children, function (li, i) { return '<button type="button" data-spot="' + i + '" aria-label="' + (li.querySelector('b') ? li.querySelector('b').textContent.replace(/"/g, '') : 'Feature ' + (i + 1)) + '"></button>'; }).join('');
    ul.after(dots);
    var tag = document.createElement('p'); tag.className = 'spot-tag'; tag.innerHTML = '<span>\u2728 Sign in gets you\u2026</span>'; ul.before(tag);   // Dec 28: badge on the card's top edge
    dots.addEventListener('click', function (e) { var d = e.target.closest('[data-spot]'); if (d) { show(+d.dataset.spot); restart(); } });
    box.addEventListener('mouseenter', function () { hold = true; }); box.addEventListener('mouseleave', function () { hold = false; });
    return true;
  }
  function show(i) {
    var L = document.querySelectorAll('.mlc-why ul li'); if (!L.length) return;
    var prev = at; at = (i + L.length) % L.length;
    [].forEach.call(L, function (li, k) { li.classList.toggle('spot', k === at); li.classList.toggle('out', k === prev && k !== at); });
    [].forEach.call(document.querySelectorAll('.spot-dots [data-spot]'), function (d, k) { d.setAttribute('aria-selected', String(k === at)); });
  }
  function step() { if (!setup()) return; if (hold || document.hidden) return; show(at + 1); }
  function restart() { clearInterval(timer); timer = setInterval(step, 4000); }
  function go() { step(); restart(); }
  if (document.readyState === 'complete') setTimeout(go, 1200); else addEventListener('load', function () { setTimeout(go, 1200); });
})();

// ---- /mypage: sign up, sign in, then the My Page editor (Dec 20) ----
(function () {
  if (window.MLC_MEMBER !== 'edit') return;
  function session() { try { var v = JSON.parse(localStorage.getItem('mlc-auth') || 'null'); return v && v.user ? v : null; } catch (e) { return null; } }
  // Signed out: open straight on Sign in (or Join, from "Your own page").
  if (!session() && !/[?&](signin|join)=1/.test(location.search) && !/access_token|[?&]code=/.test(location.href)) {
    try { history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'signin=1' + location.hash); } catch (e) { /* ignore */ }
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function slugNow() { var m = document.cookie.match(/(?:^|;\s*)lc_page=([a-z0-9-]+)/); return m ? m[1] : ''; }
  function hub() {
    var h = document.getElementById('mlc-hub'), s = session(); if (!s) { if (h) h.remove(); return; }
    if (!h) { h = document.createElement('section'); h.id = 'mlc-hub'; h.setAttribute('aria-label', 'Your account'); (document.querySelector('main') || document.body).prepend(h); }
    var slug = slugNow();
    h.innerHTML = '<div class="mlc-hub-in"><p class="k">Signed in as <b>' + esc(s.user.email) + '</b></p><h1>Your page on My Local Circle</h1>' +
      (slug ? '<p class="addr">Your address: <a href="https://' + slug + '.mylocalcircle.us/" target="_blank" rel="noopener">' + slug + '.mylocalcircle.us</a></p>' : '<p class="addr">Pick your address and publish your page in the editor.</p>') +
      '<div class="btns"><button type="button" class="b1" data-hub="edit">✏️ ' + (slug ? 'Edit my page' : 'Make my page') + '</button>' +
      (slug ? '<a class="b2" href="https://' + slug + '.mylocalcircle.us/" target="_blank" rel="noopener">👁 View my page</a>' : '') +
      (slug ? '<a class="b1" href="/assets/mlc/circle.html">Member home</a>' : '') +
      '<a class="b2" href="/">🏠 mylocalcircle.us</a><button type="button" class="b3" data-hub="out">Sign out</button></div>' +
      (lookSite.lc ? '<p class="biz">🏢 Your business page: <a href="https://' + esc(lookSite.lc) + '.localconnect.site/" target="_blank" rel="noopener">' + esc(lookSite.lc) + '.localconnect.site</a></p>'
        : '<p class="biz">🏢 Real estate agent, home services or a local business? <a href="https://localconnect.site/mypage" target="_blank" rel="noopener">Add a business page on localconnect.site</a> with this same email and password. Only your login is shared; your personal page, friends and photos stay here.</p>') +
      '</div>';
  }
  // "Back to the main page" leaves /mypage for the home page
  document.addEventListener('click', function (e) {
    var bk = e.target.closest && e.target.closest('#lp-back, [data-view="landing"]');
    if (bk) { e.preventDefault(); e.stopImmediatePropagation(); location.href = '/'; }
  }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-hub]'); if (!b) return;
    if (b.dataset.hub === 'edit' && siteOf !== 'lc') document.dispatchEvent(new Event('pb:open'));
    if (b.dataset.hub === 'out') { try { localStorage.setItem('mlc-after-out', siteOf === 'lc' ? 'join' : ''); } catch (x) { /* ignore */ } var so = document.getElementById('signout'); if (so) so.click(); else { try { localStorage.removeItem('mlc-auth'); } catch (x) { /* ignore */ } location.replace('/'); } }
  });
  if (/type=recovery/.test(location.hash + location.search)) window.__mlcRecover = true;
  var siteOf = null;          // 'lc' = the account's page is on localconnect.site; 'mlc' = here; '' = no page yet
  function lookSite(s) {
    if (siteOf !== null || lookSite.busy) return; lookSite.busy = true;
    fetch('https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/member_sites?select=slug,site&user_id=eq.' + s.user.id, {
      headers: { apikey: 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN', Authorization: 'Bearer ' + s.access_token } })
      .then(function (r) { return r.json(); }).then(function (rows) {   // Dec 28: one login, a page on each site: find this account's page here and its business page on localconnect.site
        rows = Array.isArray(rows) ? rows : [];
        var mine = rows.filter(function (r) { return r.site === 'mlc'; })[0], biz = rows.filter(function (r) { return r.site === 'lc'; })[0];
        siteOf = mine ? 'mlc' : ''; lookSite.slug = mine ? mine.slug : ''; lookSite.lc = biz ? biz.slug : ''; lookSite.busy = false; check(); })
      .catch(function () { lookSite.busy = false; siteOf = ''; check(); });
  }
  function lcNotice(s) {
    var h = document.getElementById('mlc-hub');
    if (!h) { h = document.createElement('section'); h.id = 'mlc-hub'; h.setAttribute('aria-label', 'Your account'); (document.querySelector('main') || document.body).prepend(h); }
    h.innerHTML = '<div class="mlc-hub-in"><p class="k">Signed in as <b>' + esc(s.user.email) + '</b></p><h1>This is a localconnect.site account</h1>' +
      '<p class="addr">This email belongs to localconnect.site' + (lookSite.slug ? ', where its page is <a href="https://' + esc(lookSite.slug) + '.localconnect.site/" target="_blank" rel="noopener">' + esc(lookSite.slug) + '.localconnect.site</a>' : '') + '. ' +
      'My Local Circle keeps its own members, so please sign out and join here with a different email address.</p>' +
      '<div class="btns"><button type="button" class="b1" data-hub="out">Sign out and join with another email</button><a class="b2" href="/">🏠 mylocalcircle.us</a></div></div>';
  }
  var opened = false;
  function check() {
    var inNow = document.body.classList.contains('signed-in') && !document.body.classList.contains('guest') && !!session();
    document.documentElement.classList.toggle('mlc-in', inNow);
    if (inNow) {
      var ses = session();
      if (siteOf === null) { lookSite(ses); return; }
      hub();
      // Dec 30: signing in opens the member area (home, messages, photos, calendar...). The page editor opens only when it's asked for (?edit=1),
      // and closing it goes back there. A password reset link stays here so the new password can be set.
      var wantEdit = /[?&](edit|join)=1/.test(location.search), pwOpen = window.__mlcRecover || [].some.call(document.querySelectorAll('dialog[open]'), function (d) { return d.id !== 'pb'; });
      if (!wantEdit && !opened && !pwOpen) { opened = true; setTimeout(function () { if (![].some.call(document.querySelectorAll('dialog[open]'), function (d) { return d.id !== 'pb'; })) location.replace('/assets/mlc/circle.html'); }, 500); return; }
      if (wantEdit && !check.back) { var pbx = document.getElementById('pb'); if (pbx) { check.back = 1; pbx.addEventListener('close', function () { location.href = '/assets/mlc/circle.html#page'; }); } }
      if (!opened) { opened = true; setTimeout(function () { var d = document.getElementById('pb'); if (d && !d.open) document.dispatchEvent(new Event('pb:open')); }, 250); }   // Dec 21: straight into the full editor, like localconnect
    }
  }
  // The welcome side of the sign-in page: why join, and what we do with your information.
  function welcome() {
    var copy = document.querySelector('#welcome .welcome-copy'); if (!copy || copy.querySelector('.mlc-wel')) return;
    [].forEach.call(copy.children, function (c) { if (c.id !== 'lp-back') c.style.display = 'none'; });
    var w = document.createElement('div'); w.className = 'mlc-wel';
    w.innerHTML =
      '<p class="mlc-wel-k">My Local Circle · free for neighbors</p>' +
      '<h1>Why create an account?</h1>' +
      '<p class="mlc-wel-lead">Logging in ensures your personal tools and information stay strictly segregated, encrypted, and customized to your needs.</p>' +
      '<ul class="mlc-wel-why">' +
        '<li><b>🔒 Your account is yours alone</b><span>Your page and settings are tied to your login. Only you can change them, and everything travels over a secure, encrypted connection.</span></li>' +
        '<li><b>👁 You choose what neighbors see</b><span>Your page stays private until you press Publish, and you can hide it again any time. Your calendar is only ever visible to you.</span></li>' +
        '<li><b>✋ Just four things to join</b><span>Your first name, ZIP code, email and a password. No phone number and no card, because My Local Circle is free.</span></li>' +
        '<li><b>🗑 Leave whenever you like</b><span>You can delete your account and your page yourself, at any time.</span></li>' +
      '</ul>' +
      '<h2>What you get</h2>' +
      '<ul class="mlc-wel-get">' +
        '<li>🏠 <b>Your own web page</b> at <i>yourname.mylocalcircle.us</i>: photos, a few words about you, links and a way for neighbors to say hello</li>' +
        '<li>🚨 <b>Local alerts</b>, weather, police activity and traffic closures for your ZIP</li>' +
        '<li>📰 <b>News, events and markets</b> from around the corner, all on one calm page</li>' +
        '<li>🏡 <b>Open houses</b> and home prices in your town</li>' +
        '<li>❤️ <b>Today’s wellness</b>: the day’s health news in brief</li>' +
      '</ul>' +
      '<p class="mlc-wel-note">Made for neighbors, not advertisers. Join in about a minute.</p>';
    copy.appendChild(w);
    var card = document.getElementById('auth-card');
    if (card && !card.querySelector('.mlc-card-note')) {
      var n = document.createElement('p'); n.className = 'mlc-card-note';
      n.innerHTML = '🔒 Free and private. Your page stays hidden until you choose to publish it.';
      var tabs = card.querySelector('.auth-tabs'); if (tabs) tabs.insertAdjacentElement('afterend', n);
    }
  }
  function boot() {
    welcome();
    new MutationObserver(check).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    check();
    var pb = document.getElementById('pb');
    if (pb) {
      pb.addEventListener('close', function () { if (siteOf !== 'lc') setTimeout(hub, 200); });
      new MutationObserver(function () { if (pb.open && siteOf === 'lc') pb.close(); }).observe(pb, { attributes: true, attributeFilter: ['open'] });
    }
    document.addEventListener('rv:my-site', function () { setTimeout(hub, 100); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

// After "Sign out and join with another email": straight to the join form.
(function () {
  if (window.MLC_MEMBER || window.top !== window) return;
  try { if (localStorage.getItem('mlc-after-out') === 'join') { localStorage.removeItem('mlc-after-out'); location.replace('/mypage?join=1'); } } catch (e) { /* storage off */ }
})();

/* Dec 22: on opening or refreshing the page nothing has focus (not the map or a box), so the first click or key is never caught
   by the map; the browser's restored scroll can still put the pointer over the map, which then zooms only after a click */
(function () {
  function rest() {
    var a = document.activeElement;
    if (a && a.tagName === 'IFRAME' && a.closest('.mlc-civ')) a.blur();
  }
  window.addEventListener('load', function () { rest(); setTimeout(rest, 600); setTimeout(rest, 1800); });
  window.addEventListener('pageshow', rest);
})();

// Dec 25: the intro under the headline, in Mandeep's own words, styled: an opening line, three things it does, and the hand-off
(function () {
  var HTML = '<span class="ms-open">I built this page for myself, to consolidate the things I\u2019m curious about: ' +
      '<i class="ms-e" aria-hidden="true">\ud83e\udd13</i>information for my geek self at my fingertips without the annoying advertisements and redirects. ' +
      '<i class="ms-e" aria-hidden="true">\ud83d\uddd3\ufe0f</i>Planning my day and knowing local happenings.</span>' +
    '<span class="ms-share play" title="Replay"><img class="ms-who ms-run" src="/assets/mlc/presenter4.png" alt="" width="75" height="80"><i class="ms-swoosh" aria-hidden="true"></i><i class="ms-spk s1" aria-hidden="true">\u2726</i><i class="ms-spk s2" aria-hidden="true">\u2726</i><i class="ms-spk s3" aria-hidden="true">\u2727</i><span class="ms-sh-t"><span class="ms-roman"><b class="ms-now">NOW</b> I share this with <em>you</em>\u2026</span></span></span>';   // Dec 26: an original drawing points to the line
  function set() {
    var p = document.querySelector('.mlc-left .hl-lead') || document.querySelector('.hl-lead');
    if (!p) return false;
    if (!p.classList.contains('ms-story')) {
      p.classList.add('ms-story'); p.innerHTML = HTML;
      var sh = p.querySelector('.ms-share');   // Dec 27: the line rotates through what the site offers; each one gets the dash; tap for the next
      if (sh) {
        var MSGS = [
          '<span class="ms-roman"><b class="ms-now">NOW</b> I share this with <em>you</em>\u2026</span>',
          '<span class="ms-two"><b>\ud83c\udfe0 A page of your own</b><small>yourname.mylocalcircle.us, to say hello to neighbors.</small></span>',
          '<span class="ms-two"><b>\u2709\ufe0f Just your email address</b><small>to join. No phone number, no card.</small></span>',
          '<span class="ms-two"><b>\ud83d\udccd Your ZIP, your layout</b><small>Alerts, news and weather for your ZIP, your way.</small></span>',
          '<span class="ms-two"><b>\ud83d\udeab No ads \u00b7 No tracking</b><small>No cookies for visitors.</small></span>'
        ], at = 0, txt = sh.querySelector('.ms-sh-t'), tm = 0;
        var run = sh.querySelector('.ms-run'), HEROES = ['/assets/mlc/presenter4.png', '/assets/mlc/heroine2.png'], hero = 0;
        new Image().src = HEROES[1];   // Dec 27: after a full round the masked hero hands over to an original heroine, then back
        // Dec 28: the words drift in a slow wave, letter by letter (each word kept whole so lines wrap between words).
        var wave = function (root) {
          var n = 0, walk = function (node) {
            Array.prototype.slice.call(node.childNodes).forEach(function (c) {
              if (c.nodeType === 1) { if (!c.classList.contains('ms-now')) walk(c); return; }
              if (c.nodeType !== 3 || !c.nodeValue.trim()) return;
              var frag = document.createDocumentFragment();
              c.nodeValue.split(/(\s+)/).forEach(function (part) {
                if (!part) return;
                if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
                var w = document.createElement('span'); w.className = 'mw-w';
                Array.from(part).forEach(function (ch) { var l = document.createElement('span'); l.className = 'mw'; l.style.setProperty('--i', n++); l.textContent = ch; w.appendChild(l); });
                frag.appendChild(w);
              });
              node.replaceChild(frag, c);
            });
          };
          walk(root);
        };
        wave(txt);
        var show = function (i) {
          var wrap = (i + MSGS.length) % MSGS.length === 0 && at !== 0;
          at = (i + MSGS.length) % MSGS.length; txt.innerHTML = MSGS[at]; wave(txt);
          if (wrap) { hero = 1 - hero; run.src = HEROES[hero]; }
          sh.classList.remove('play'); void sh.offsetWidth; sh.classList.add('play');
        };
        var tick = function () { clearTimeout(tm); tm = setTimeout(function () { if (!document.hidden) show(at + 1); tick(); }, at === 0 ? 6000 : 5000); };
        sh.addEventListener('click', function () { show(at + 1); tick(); });
        tick();
      }
    }
    return true;
  }
  if (!set()) document.addEventListener('DOMContentLoaded', set);
})();

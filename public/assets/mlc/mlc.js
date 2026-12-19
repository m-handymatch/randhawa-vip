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
    el.className = 'mlc-right mlc-civ';
    el.setAttribute('aria-label', 'Your town: map and facts');
    // The map on top; the facts below it in their own scrolling box.
    el.innerHTML = '<div class="civ-tabs">' +
        '<span class="civ-dim" role="group" aria-label="Map view"><button type="button" data-dim="2d" aria-pressed="false">2D</button><button type="button" data-dim="3d" aria-pressed="true">3D</button></span>' +
        '<span class="civ-where" aria-live="polite"></span></div>' +
      '<div class="civ-pane civ-pane-map" id="civ-pane-map"><iframe title="Map of your area"></iframe>' +
        '<div class="civ-zoombar" role="group" aria-label="Zoom the map"><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="1" aria-label="Zoom in">+</button></div></div>' +
      '<section class="civ-pane civ-pane-facts" id="civ-pane-facts" aria-label="Facts about your town" tabindex="0"><div class="civ-loading">Loading facts about your town…</div></section>';
    // The map's bottom lines up with the "Weather and alerts" / "Homes" row on the left (wide screens only).
    function fitMap() {
      var f = el.querySelector('.civ-pane-map iframe'); if (!f) return;
      if (window.innerWidth < 1000) { f.style.height = ''; return; }
      var tile = [].slice.call(document.querySelectorAll('.mlc-town a, .mlc-town button')).filter(function (t) { return /^\s*Homes\s*$/.test(t.innerText || t.textContent); })[0];   // ends level with the Weather and alerts / Homes row
      if (!tile) return;
      var h = Math.round(tile.getBoundingClientRect().bottom - f.getBoundingClientRect().top);
      f.style.height = Math.max(380, h) + 'px';
    }
    el.fitMap = fitMap;
    window.addEventListener('resize', fitMap);
    try { new ResizeObserver(fitMap).observe(document.body); } catch (e) { /* older browser: resize still works */ }
    setTimeout(fitMap, 300); setTimeout(fitMap, 1500);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMap);
    el.showTab = function (which) {                 // kept for callers: 'facts' brings the facts box into view
      if (which !== 'facts') return;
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
    var mapQuery = '', mapMode = '3d';   // 3D first; the switch goes back to the flat map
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
    function follow() {
      var src = document.getElementById('map-btn'), h = document.getElementById('map-btn-h');
      var m = src && /[?&]zip=(\d{5})/.exec(src.getAttribute('href') || '');
      if (m) { fill(m[1], h && h.textContent.replace(/^Facts about\s*/, '')); return true; }
      return false;
    }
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

// ---- Header alert buttons: Local alerts · County · State · USA · Global events (mylocalcircle.us only) ----
(function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function when(t) {
    if (!t) return ''; var d = new Date(t); if (isNaN(d)) return '';
    var h = (Date.now() - d) / 36e5;
    if (h < 0) return 'until ' + d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min ago' : h < 48 ? Math.round(h) + ' h ago' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function ends(t) { var d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function safeLink(u) { return /^https:\/\/[\w.-]+\//.test(u || '') ? u : ''; }
  function len(a) { return a && a.length ? a.length : 0; }
  function sec(title, list, fn) { return '<h3>' + esc(title) + ' <span>' + (len(list) || 'None right now') + '</span></h3>' + (len(list) ? '<ul>' + list.map(fn).join('') + '</ul>' : ''); }
  function trim(list, n, sep) { return list.length > n ? list.slice(0, n).join(sep) + ' +' + (list.length - n) + ' more' : list.join(sep); }

  // ---------- item renderers ----------
  function alertItem(x) {
    var link = safeLink(x.link);
    return '<li class="ab-item"><div class="ab-it"><b>' + esc(x.title) + '</b>' + (x.statewide ? '<span class="ab-tag">statewide</span>' : '') +
      (x.severity && /Severe|Extreme/.test(x.severity) ? '<span class="ab-tag sev">' + esc(x.severity) + '</span>' : '') + '<time>' + esc(when(x.sent)) + '</time></div>' +
      (x.headline && x.headline !== x.title ? '<p>' + esc(x.headline) + '</p>' : '') + (x.area ? '<p class="ab-meta">' + esc(x.area) + '</p>' : '') +
      (x.text ? '<details><summary>Details</summary><p>' + esc(x.text) + '</p>' + (x.instruction ? '<p><b>What to do:</b> ' + esc(x.instruction) + '</p>' : '') + '</details>' : '') +
      '<p class="ab-meta">' + esc(x.by || '') + (x.expires ? ' · ends ' + esc(ends(x.expires)) : '') + (link ? ' · <a href="' + esc(link) + '" target="_blank" rel="noopener">More</a>' : '') + '</p></li>';
  }
  function groupItem(x) {
    var where = x.areas ? trim(x.areas, 6, '; ') : x.states ? trim(x.states, 10, ', ') : '';
    return '<li class="ab-item"><div class="ab-it"><b>' + esc(x.title) + '</b>' + (x.severity === 'Extreme' ? '<span class="ab-tag sev">Extreme</span>' : '') + '<time>' + esc(when(x.sent)) + '</time></div>' +
      '<p class="ab-meta">' + x.n + (x.n === 1 ? ' alert' : ' alerts') + (where ? ' · ' + esc(where) : '') + '</p>' + (x.example ? '<p>' + esc(x.example) + '</p>' : '') + '</li>';
  }
  function fireItem(f) {
    return '<li class="ab-item"><div class="ab-it"><b>' + esc(f.name) + '</b><time>' + esc(when(f.from)) + '</time></div><p>' +
      esc([f.acres != null ? Math.round(f.acres).toLocaleString('en-US') + ' acres' : '', f.contained != null ? f.contained + '% contained' : '', f.area].filter(Boolean).join(' · ')) + '</p></li>';
  }
  function quakeItem(q) {
    var link = safeLink(q.link);
    return '<li class="ab-item"><div class="ab-it"><b>M' + esc(Number(q.mag).toFixed(1)) + ' · ' + esc(q.place) + '</b>' + (q.tsunami && q.mag >= 7 ? '<a class="ab-tag sev" href="https://www.tsunami.gov/" target="_blank" rel="noopener">tsunami notice</a>' : '') + '<time>' + esc(when(q.time)) + '</time></div>' +
      '<p class="ab-meta">' + (q.mi != null ? esc(q.mi) + ' miles away' + (link ? ' · ' : '') : '') + (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">USGS details</a>' : '') + '</p></li>';
  }
  function disasterItem(e) {
    var link = safeLink(e.link), c = e.country || '', nc = c.split(',').length;
    return '<li class="ab-item"><div class="ab-it"><span class="ab-lvl ' + esc((e.level || '').toLowerCase()) + '">' + esc(e.level || '') + '</span><b>' + esc(e.type) + (c ? ' · ' + esc(nc > 3 ? nc + ' countries' : c) : '') + '</b><time>' + esc(when(e.updated || e.from)) + '</time></div>' +
      (e.name ? '<p>' + esc(e.name) + '</p>' : '') + (e.detail ? '<p class="ab-meta">' + esc(e.detail) + '</p>' : '') + (link ? '<p class="ab-meta"><a href="' + esc(link) + '" target="_blank" rel="noopener">Report</a></p>' : '') + '</li>';
  }

  // ---------- the five buttons ----------
  var LOCAL_SECTIONS = [['advisories', 'Local advisories'], ['county', 'County alerts'], ['city', 'City alerts'], ['weather', 'Weather alerts'], ['crime', 'Crime & safety alerts'], ['fire', 'Fire alerts']];
  var B = {
    local: { short: 'Local alerts', label: 'Local alerts', ico: 'alert', title: 'Local alerts',
      sub: function (d) { return esc(d.place || '') + ', ' + esc(d.state || '') + ' · ZIP ' + esc(d.zip); },
      lists: function (d) { var A = d.alerts || {}; return LOCAL_SECTIONS.map(function (s) { return A[s[0]] || []; }); },
      urgent: function (d) { var A = d.alerts || {}; return (A.weather || []).some(function (x) { return /Severe|Extreme/.test(x.severity || ''); }) || (A.crime || []).some(function (x) { return !x.statewide; }) || (A.fire || []).some(function (x) { return x.mi != null ? x.mi <= 25 : true; }); },
      body: function (d) { var A = d.alerts || {}; return LOCAL_SECTIONS.map(function (s) { return sec(s[1], A[s[0]], alertItem); }).join(''); },
      src: 'Weather and advisories: National Weather Service, for your exact spot. Fires: National Interagency Fire Center, wildfires within 100 miles. County, city and crime &amp; safety: official emergency alerts sent through FEMA IPAWS in the last 3 days (police alerts and AMBER alerts; routine crime reports aren’t published nationally).' },
    county: { label: 'County', ico: 'hall', title: 'County',
      sub: function (d) { return esc(d.county || 'Your county') + ', ' + esc(d.st || '') + ' · last 3 days'; },
      lists: function (d) { return [d.warnings, d.advisories, d.emergency, d.fires, d.quakes]; },
      urgent: function (d) { return (d.warnings || []).some(function (x) { return /Severe|Extreme/.test(x.severity || ''); }) || len(d.emergency) > 0 || len(d.fires) > 0; },
      body: function (d) { return sec('Warnings', d.warnings, alertItem) + sec('Advisories & statements', d.advisories, alertItem) + sec('Emergency messages from local officials', d.emergency, alertItem) + sec('New wildfires in the county', d.fires, fireItem) + sec('Earthquakes M2.5+ within 50 miles', d.quakes, quakeItem); },
      src: 'National Weather Service alerts for the whole county; official emergency messages sent through FEMA IPAWS by county and city officials; National Interagency Fire Center; U.S. Geological Survey.' },
    state: { label: 'State', ico: 'map', title: 'State',
      sub: function (d) { return esc(d.name || '') + ' · breaking, last 3 days'; },
      lists: function (d) { return [d.weather, d.fires, d.quakes]; },
      urgent: function (d) { return (d.weather || []).some(function (x) { return x.severity === 'Extreme'; }); },
      body: function (d) { return sec('Weather & emergency warnings', d.weather, groupItem) + sec('New wildfires (50+ acres)', d.fires, fireItem) + sec('Earthquakes M3.5+', d.quakes, quakeItem); },
      src: 'National Weather Service warnings statewide, National Interagency Fire Center, U.S. Geological Survey.' },
    usa: { label: 'USA', ico: 'star', title: 'United States',
      sub: function () { return 'Breaking events only, last 3 days'; },
      lists: function (d) { var U = d.us || {}; return [U.weather, U.fires, U.quakes, U.disasters]; },
      urgent: function (d) { var U = d.us || {}; return (U.weather || []).some(function (x) { return x.severity === 'Extreme'; }) || (U.disasters || []).some(function (e) { return e.level === 'Red'; }); },
      body: function (d) { var U = d.us || {}; return sec('Weather & emergency warnings', U.weather, groupItem) + sec('New large wildfires (300+ acres)', U.fires, fireItem) + sec('Earthquakes M4.5+', U.quakes, quakeItem) + (len(U.disasters) ? sec('Major disasters', U.disasters, disasterItem) : ''); },
      src: 'National Weather Service warnings, National Interagency Fire Center, U.S. Geological Survey, GDACS.' },
    world: { short: 'Global', label: 'Global events', ico: 'globe', title: 'Global events',
      sub: function () { return 'Breaking events outside the U.S., last 3 days'; },
      lists: function (d) { var W = d.world || {}; return [W.disasters, W.quakes]; },
      urgent: function (d) { return ((d.world || {}).disasters || []).some(function (e) { return e.level === 'Red'; }); },
      body: function (d) { var W = d.world || {}; return sec('Major disasters', W.disasters, disasterItem) + sec('Strong earthquakes', W.quakes, quakeItem); },
      src: 'Global Disaster Alert and Coordination System (UN and European Commission) orange and red alerts, and U.S. Geological Survey (M6+ or with a tsunami or damage alert). Long-running events such as droughts are left out.' }
  };
  var ICONS = {
    alert: '<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
    hall: '<path d="M3 9.5 12 4l9 5.5"/><path d="M4.5 10v8M9 10v8M15 10v8M19.5 10v8"/><path d="M3 20.5h18"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
    star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L12 3.5Z"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5Z"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + '</svg>'; }
  function short(t) { var d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }); }
  function sevA(x) {
    if (x.level === 'Red' || /Extreme|Severe/.test(x.severity || '') || /warning|emergency|evacuat|amber|abduct|shelter|tsunami/i.test(x.title || '')) return 'red';
    if (x.level === 'Orange' || /watch|advisory|fire|flag/i.test(x.title || '')) return 'amber';
    return 'blue';
  }
  function tsu(q) { return q.tsunami && q.mag >= 7; }   // USGS flag only means 'offshore'; flag it for big quakes only
  function sevQ(q) { return q.mag >= 6 || tsu(q) ? 'red' : q.mag >= 4.5 ? 'amber' : 'blue'; }
  function tA(x, pre) { return { t: x.title, s: (pre ? pre + ' · ' : '') + (x.expires ? 'ends ' + short(x.expires) : x.by || ''), sev: sevA(x) }; }
  function tG(x) { var w = x.areas || x.states || []; return { t: x.title, s: x.n + (x.n === 1 ? ' alert' : ' alerts') + (w.length ? ' · ' + w.slice(0, 3).join(', ') + (w.length > 3 ? '…' : '') : ''), sev: sevA(x) }; }
  function tF(f) { return { t: f.name, s: [f.acres != null ? Math.round(f.acres).toLocaleString('en-US') + ' acres' : '', f.contained != null ? f.contained + '% contained' : '', f.area || ''].filter(Boolean).join(' · '), sev: 'amber' }; }
  function tQ(q) { return { t: 'M' + Number(q.mag).toFixed(1) + ' earthquake', s: (tsu(q) ? 'Tsunami notice · ' : '') + (q.mi != null ? q.mi + ' mi away · ' : '') + (q.place || ''), sev: sevQ(q) }; }
  function tD(e) { var c = e.country || '', n = c.split(',').length; return { t: e.type + (c ? ' · ' + (n > 3 ? n + ' countries' : c) : ''), s: e.name || e.detail || '', sev: e.level === 'Red' ? 'red' : 'amber' }; }
  function ticker(k, d) {
    var out = [];
    function add(list, fn, pre) { (list || []).forEach(function (x) { out.push(fn(x, pre)); }); }
    if (k === 'local') { var A = d.alerts || {}; LOCAL_SECTIONS.forEach(function (s) { add(A[s[0]], tA, s[1].replace(/ alerts$/, '')); }); }
    else if (k === 'county') { add(d.warnings, tA); add(d.emergency, tA, 'Local officials'); add(d.advisories, tA); add(d.fires, tF); add(d.quakes, tQ); }
    else if (k === 'state') { add(d.weather, tG); add(d.fires, tF); add(d.quakes, tQ); }
    else if (k === 'usa') { var U = d.us || {}; add(U.weather, tG); add(U.disasters, tD); add(U.fires, tF); add(U.quakes, tQ); }
    else { var W = d.world || {}; add(W.disasters, tD); add(W.quakes, tQ); }
    var rank = { red: 0, amber: 1, blue: 2 };
    return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
  }
  var ORDER = ['local', 'county', 'state', 'usa', 'world'];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tick = {};
  var data = {}, btn = {}, bar, panel, open = null, zipNow = null, stNow = null;

  function mount() {
    var wrap = document.querySelector('header.top .wrap'); if (!wrap || document.getElementById('mlc-alertbar')) return;
    bar = document.createElement('div'); bar.id = 'mlc-alertbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Alerts and events');
    bar.innerHTML = ORDER.map(function (k) {
      return '<button type="button" class="ab-btn" data-p="' + k + '" data-sev="blue" aria-expanded="false" aria-controls="mlc-alertpanel">' +
        '<span class="ab-top"><span class="ab-ico">' + icon(B[k].ico) + '</span><span class="ab-lbl">' + esc(B[k].short || B[k].label) + '</span><b class="ab-n" hidden></b></span>' +
        '<span class="ab-tick" aria-hidden="true"><span class="ab-line"><b>Checking…</b><small>&nbsp;</small></span></span><span class="ab-pos" aria-hidden="true"></span></button>';
    }).join('');
    wrap.appendChild(bar);
    ORDER.forEach(function (k, i) {
      btn[k] = bar.querySelector('[data-p="' + k + '"]'); tick[k] = { items: [], i: 0, hold: false };
      btn[k].addEventListener('mouseenter', function () { tick[k].hold = true; }); btn[k].addEventListener('mouseleave', function () { tick[k].hold = false; });
      btn[k].addEventListener('focus', function () { tick[k].hold = true; }); btn[k].addEventListener('blur', function () { tick[k].hold = false; });
      if (!reduce) setTimeout(function () { setInterval(function () { var T = tick[k]; if (T.hold || T.items.length < 2 || document.hidden) return; T.i = (T.i + 1) % T.items.length; show(k, true); }, 4800); }, i * 900);
    });
    panel = document.createElement('section'); panel.id = 'mlc-alertpanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Alerts');
    document.body.appendChild(panel);
    bar.addEventListener('click', function (e) { var b = e.target.closest('.ab-btn'); if (b) toggle(b.dataset.p); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { var b = btn[open]; close(); b.focus(); } });
    document.addEventListener('click', function (e) { if (open && !panel.contains(e.target) && !bar.contains(e.target)) close(); });
    window.addEventListener('resize', place);
    load('world', '/api/mlc-alerts?scope=global&f=2', function (d) { data.usa = d; done('usa'); });
    if (window.__mlcZip) setZip(window.__mlcZip);
  }
  function place() {
    if (!open) return; var r = btn[open].getBoundingClientRect(), vw = document.documentElement.clientWidth, w = Math.min(560, vw - 24);
    panel.style.top = (r.bottom + window.scrollY + 8) + 'px';
    if (r.left + w > vw - 12) { panel.style.left = 'auto'; panel.style.right = '12px'; } else { panel.style.right = 'auto'; panel.style.left = Math.max(12, r.left + window.scrollX) + 'px'; }
  }
  function close() { open = null; panel.hidden = true; ORDER.forEach(function (k) { btn[k].setAttribute('aria-expanded', 'false'); }); }
  function toggle(k) {
    if (open === k) return close();
    open = k; panel.hidden = false; ORDER.forEach(function (j) { btn[j].setAttribute('aria-expanded', j === k ? 'true' : 'false'); });
    place(); render();
  }
  function done(k) {
    var d = data[k], b = btn[k].querySelector('.ab-n');
    var T = tick[k];
    if (d && !d.loading && !d.error) {
      var n = B[k].lists(d).reduce(function (s, l) { return s + len(l); }, 0);
      b.hidden = !n; b.textContent = n > 99 ? '99+' : n; btn[k].classList.toggle('urgent', !!B[k].urgent(d));
      T.items = ticker(k, d); if (!T.items.length) T.items = [{ t: 'All clear', s: 'Nothing new right now', sev: 'green' }];
      btn[k].setAttribute('aria-label', B[k].label + ': ' + (n ? n + (n === 1 ? ' item' : ' items') + ', top: ' + T.items[0].t : 'all clear'));
    } else {
      b.hidden = true; btn[k].classList.remove('urgent');
      T.items = [d && d.error ? { t: 'Unavailable', s: 'Try again later', sev: 'blue' } : { t: 'Checking…', s: '', sev: 'blue' }];
      btn[k].removeAttribute('aria-label');
    }
    T.i = 0; show(k, false);
    if (open === k) render();
  }
  function show(k, anim) {
    var T = tick[k], it = T.items[T.i] || T.items[0]; if (!it) return;
    var box = btn[k].querySelector('.ab-tick'), pos = btn[k].querySelector('.ab-pos');
    var line = document.createElement('span'); line.className = 'ab-line' + (anim ? ' in' : '');
    line.innerHTML = '<b>' + esc(it.t) + '</b><small>' + (esc(it.s) || '&nbsp;') + '</small>';
    var old = box.querySelector('.ab-line:not(.out)');
    if (old && anim) { old.classList.add('out'); setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 450); } else box.innerHTML = '';
    box.appendChild(line);
    btn[k].dataset.sev = it.sev; btn[k].title = B[k].label + ': ' + it.t + (it.s ? ' (' + it.s + ')' : '');
    var n = T.items.length;
    pos.innerHTML = n < 2 ? '' : n <= 7 ? T.items.map(function (_, j) { return '<i' + (j === T.i ? ' class="on"' : '') + '></i>'; }).join('') : '<em>' + (T.i + 1) + ' / ' + n + '</em>';
  }
  function load(k, url, also) {
    data[k] = { loading: true }; done(k);
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (data[k] && data[k].url && data[k].url !== url) return;
      data[k] = d.error ? { error: true } : d; done(k); if (also && !d.error) also(d);
    }).catch(function () { data[k] = { error: true }; done(k); if (also) { data.usa = { error: true }; done('usa'); } });
  }
  function setZip(zip) {
    if (!zip || zip === zipNow) return; zipNow = zip;
    load('local', '/api/mlc-alerts?zip=' + encodeURIComponent(zip) + '&f=2', function (d) {
      if (d.state && d.state !== stNow) { stNow = d.state; load('state', '/api/mlc-alerts?scope=state&st=' + encodeURIComponent(d.state) + '&f=2'); }
    });
    load('county', '/api/mlc-alerts?scope=county&zip=' + encodeURIComponent(zip) + '&f=2');
  }
  function render() {
    if (!open) return;
    var k = open, d = data[k], h;
    if (!d || d.loading) h = '<h2 class="ab-h2">' + esc(B[k].title) + '</h2><p class="ab-load">Checking…</p>';
    else if (d.error) h = '<h2 class="ab-h2">' + esc(B[k].title) + '</h2><p class="ab-load">This couldn’t be loaded right now. Try again in a few minutes.</p>';
    else h = '<header class="ab-head"><h2>' + esc(B[k].title) + '</h2><p>' + B[k].sub(d) + '</p></header>' + B[k].body(d) +
      '<p class="ab-src">' + B[k].src + (d.at ? ' Checked ' + esc(when(d.at)) + '.' : '') + '</p>';
    panel.innerHTML = '<button type="button" class="ab-x" aria-label="Close">×</button>' + h;
    panel.querySelector('.ab-x').onclick = close;
  }
  document.addEventListener('mlc-zip-change', function (e) { if (bar) setZip(e.detail); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();

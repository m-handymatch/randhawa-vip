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
    el.innerHTML = '<div class="civ-tabs" role="tablist" aria-label="Show">' +
        '<button type="button" role="tab" id="civ-tab-map" aria-controls="civ-pane-map" aria-selected="true">Map</button>' +
        '<button type="button" role="tab" id="civ-tab-facts" aria-controls="civ-pane-facts" aria-selected="false">Facts</button>' +
        '<span class="civ-where" aria-live="polite"></span></div>' +
      '<div class="civ-pane civ-pane-map" id="civ-pane-map" role="tabpanel" aria-labelledby="civ-tab-map"><iframe title="Map of your area"></iframe></div>' +
      '<div class="civ-pane civ-pane-facts" id="civ-pane-facts" role="tabpanel" aria-labelledby="civ-tab-facts" hidden><div class="civ-loading">Loading facts about your town…</div></div>';
    var tabs = el.querySelectorAll('[role=tab]');
    function show(which) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', t.id === 'civ-tab-' + which ? 'true' : 'false'); });
      el.querySelector('.civ-pane-map').hidden = which !== 'map';
      el.querySelector('.civ-pane-facts').hidden = which !== 'facts';
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { show(t.id.replace('civ-tab-', '')); }); });
    el.showTab = show;
    el.querySelector('.civ-tabs').addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var next = el.querySelector('#civ-tab-map').getAttribute('aria-selected') === 'true' ? 'facts' : 'map';
      show(next); el.querySelector('#civ-tab-' + next).focus();
    });
    return el;
  }

  function render(panel, zip, place, d, c, metro, dis, haz, near) {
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
    el.innerHTML = explorerShell() +
      '<header class="civ-head"><div><p class="civ-kick">ZIP ' + esc(zip) + ' · ' + esc(d.state || '') + '</p>' +
        '<h2 class="civ-name">Facts about ' + esc(town) + '</h2>' +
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
      stateBlock(d.state) +
      '<p class="civ-src">U.S. Census ACS 2020–24, Census population estimates, FEMA and NOAA. Disaster counts are declarations, not damage.</p>';
    var ctx = { zip: zip, town: town, d: d, c: c, metro: metro,
      acs: get('map_acs_extra?select=' + ACSCOLS + '&geoid=eq.Z' + zip).then(function (r) { return r[0] || {}; }) };
    var sel = el.querySelector('.civ-ex-select');
    if (sel) {
      if (panel.exKey) sel.value = panel.exKey;
      sel.addEventListener('change', function () { panel.exKey = sel.value; explorerRender(panel, ctx, sel.value); });
      explorerRender(panel, ctx, sel.value);
    }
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
  };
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
      return dis0.then(function (dis) {
        var dsum = {}; dis.forEach(function (x) { dsum[x.geoid] = (dsum[x.geoid] || 0) + x.declarations; });
        var counties = r[0].map(function (c) {
          var a = acs.get(c.geoid) || {};
          return Object.assign({}, a, { geoid: c.geoid, name: c.name, pop: c.population, land: c.land_sqmi == null ? null : Number(c.land_sqmi),
            density: c.population && c.land_sqmi ? c.population / Number(c.land_sqmi) : null, value: c.median_home_value, own: c.owner_pct == null ? null : Number(c.owner_pct),
            commute: c.mean_commute_min == null ? null : Number(c.mean_commute_min), bb: c.broadband_pct == null ? null : Number(c.broadband_pct), disasters: dsum[c.geoid] || 0 });
        });
        var top = {}; r[2].forEach(function (a) { top[a.geoid] = a; });
        return { counties: counties, state: top[st] || {}, us: top.US || {} };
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

  function factsPanel() {
    var el = panelShell(), shown = null;
    function setMap(url) {
      var old = el.querySelector('.civ-pane-map iframe');
      if (old.getAttribute('data-url') === url) return;
      var f = document.createElement('iframe');     // a new frame, so the map starts at this place
      f.title = 'Map of your area'; f.src = url; f.setAttribute('data-url', url);
      old.replaceWith(f);
    }
    function fill(zip, place, fromMap) {
      if (!zip || zip === shown) return; shown = zip;
      if (!fromMap) setMap('/assets/mlc/civmap.html?zip=' + encodeURIComponent(zip) + '&lens=own');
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
          var near = r[3].map(function (p) { return { kind: p.kind, name: p.name, mi: miles(d.lat, d.lon, p.lat, p.lon) }; })
            .filter(function (p) { return p.mi < 15.5; }).sort(function (a, b) { return a.mi - b.mi; }).slice(0, 5);
          var m0 = c && c.cbsa_code ? get('map_metros?select=name,pop_2025,growth_pct&cbsa_code=eq.' + c.cbsa_code) : Promise.resolve([]);
          Promise.all([m0, statesP]).then(function (mm) { if (zip === shown) render(el, zip, place, d, c, mm[0][0] || null, r[1], r[2], near); });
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
          else { setMap('/assets/mlc/civmap.html?lens=own' + (w && w.region ? '&state=' + encodeURIComponent(w.region) : '')); el.querySelector('.civ-pane-facts').innerHTML = '<div class="civ-loading">Enter a ZIP code to see facts about your town.</div>'; }
        }).catch(function () { setMap('/assets/mlc/civmap.html?lens=own'); });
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

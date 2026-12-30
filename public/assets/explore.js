// localconnect.site/explore: Market Explorer (Dec 30). Reads four read-only lookups on our own database (no paid searches, no AI).
// Find customers: people per competitor within 6 miles. Find places: census filters. Compare: up to four ZIPs.
// No filters on race, birthplace, age or families: agents use this page (fair housing).
(function () {
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
  var $ = function (s) { return document.querySelector(s); }, REG = { bay: 'San Francisco Bay Area', la: 'Los Angeles, Orange and Ventura', ie: 'Inland Empire', sd: 'San Diego and Imperial', sac: 'Sacramento area', cv: 'Central Valley', cc: 'Central Coast', nca: 'Northern California', nyc: 'New York City', msp: 'Twin Cities' };
  // areas with business counts so far, in words
  function where() { var L = (S.meta ? S.meta.regions : []).map(function (r) { return REG[r[0]] || r[0]; }); return L.length > 1 ? L.slice(0, -1).join('; ') + '; and ' + L[L.length - 1] : L.join(''); }
  var ST = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
  var S = { tab: 'market', meta: null, rows: [], pick: [], q: { market: { trade: 'plumb', region: 'bay', min_pop: 5000 }, places: { state: 'CA', min_pop: 5000, sort: 'pop' } } }, run = 0, map = null, pop = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return n == null ? '–' : Math.round(n).toLocaleString('en-US'); }
  function usd(n) { return n == null ? 'Not reported' : n >= 2000001 ? '$2M+' : '$' + (n >= 999500 ? (n / 1e6).toFixed(2).replace(/0$/, '') + 'M' : Math.round(n / 1000) + 'k'); }
  function inc(n) { return n == null ? 'Not reported' : n >= 250001 ? '$250k+' : '$' + Math.round(n / 1000) + 'k'; }
  function pct(n) { return n == null ? 'Not reported' : Math.round(n) + '%'; }
  function mins(n) { return n == null ? 'Not reported' : Math.round(n) + ' min'; }
  function rpc(fn, body) {
    return fetch(SB + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function trade(k) { return (S.meta.trades.filter(function (t) { return t[0] === k; })[0] || [k, k]); }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  // ---------- the address bar keeps the search, so it can be bookmarked or shared ----------
  function save() {
    var p = new URLSearchParams(); p.set('v', S.tab); if (S.tab !== 'compare') Object.keys(S.q[S.tab]).forEach(function (k) { var v = S.q[S.tab][k]; if (v !== '' && v != null) p.set(k, v); });
    if (S.pick.length) p.set('zips', S.pick.map(function (x) { return x.zip; }).join(',')); history.replaceState(null, '', location.pathname + '?' + p);
  }
  function read() {
    var p = new URLSearchParams(location.search), v = p.get('v'), z = (p.get('zips') || '').split(',').filter(function (x) { return /^\d{5}$/.test(x); }).slice(0, 4);
    if (v === 'market' || v === 'places' || v === 'compare') S.tab = v;
    if (v && v !== 'compare') { var q = {}; p.forEach(function (x, k) { if (/^(trade|region|state|near|miles|min_pop|max_home|min_home|min_income|min_owner|max_commute|min_broadband|sort)$/.test(k)) q[k] = x; }); if (v === 'market' && !q.trade) q.trade = 'plumb'; S.q[S.tab] = q; }
    S.pick = z.map(function (x) { return { zip: x, name: x }; });
  }

  // ---------- the form ----------
  function opts(L, v) { return L.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(v == null ? '' : v) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function sel(n, label, L) { return '<label>' + label + '<select name="' + n + '">' + opts(L, S.q[S.tab][n]) + '</select></label>'; }
  function money(a, w) { return [['', 'Any']].concat(a.map(function (n) { return [n, w + ' ' + (n >= 1e6 ? '$' + n / 1e6 + 'M' : '$' + n / 1000 + 'k')]; })); }
  function form() {
    var m = S.tab === 'market', q = S.q[S.tab], H = '';
    if (m) H += sel('trade', 'Your trade', S.meta.trades) + sel('region', 'Area', [['', 'All covered areas']].concat(S.meta.regions.map(function (r) { return [r[0], REG[r[0]] || r[0]]; })));
    else H += sel('state', 'State', [['', 'Whole country']].concat(ST.map(function (s) { return [s, s]; }))) + sel('sort', 'Show first', [['pop', 'Most people'], ['home_value', 'Highest home value'], ['home_value.asc', 'Lowest home value'], ['income', 'Highest income'], ['owner_pct', 'Most homeowners'], ['commute.asc', 'Shortest commute'], ['broadband', 'Best home internet']]);
    H += '<details' + (matchMedia('(max-width: 860px)').matches && !Object.keys(q).some(function (k) { return !/^(trade|region|state|sort|min_pop|miles)$/.test(k); }) ? '' : ' open') + '><summary>More filters</summary><fieldset><legend>Close to a ZIP <i>optional</i></legend><div class="two"><input name="near" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" placeholder="ZIP" aria-label="ZIP code" value="' + esc(q.near || '') + '"><select name="miles" aria-label="Distance">' + opts([[10, '10 miles'], [25, '25 miles'], [50, '50 miles'], [100, '100 miles']], q.miles || 25) + '</select></div></fieldset>';
    H += '<fieldset><legend>' + (m ? 'The customers you want <i>optional</i>' : 'What the place is like') + '</legend>' +
      sel('min_pop', 'People in the ZIP', [['', '1,000 or more'], [5000, '5,000 or more'], [15000, '15,000 or more'], [30000, '30,000 or more']]) +
      sel('min_income', 'Typical household income', money([60000, 80000, 100000, 125000, 150000], 'At least')) +
      sel('min_owner', 'Own their home', [['', 'Any'], [40, 'At least 40%'], [55, 'At least 55%'], [70, 'At least 70%'], [80, 'At least 80%']]) +
      '<div class="two">' + sel('min_home', 'Home value from', money([300000, 500000, 750000, 1000000, 1500000], '')) + sel('max_home', 'up to', money([300000, 500000, 700000, 1000000, 1500000], '')) + '</div>' +
      (m ? '' : sel('max_commute', 'Average commute', [['', 'Any'], [20, '20 minutes or less'], [25, '25 minutes or less'], [30, '30 minutes or less'], [35, '35 minutes or less']]) + sel('min_broadband', 'Homes with internet', [['', 'Any'], [85, 'At least 85%'], [90, 'At least 90%'], [95, 'At least 95%']])) + '</fieldset>';
    $('#xp-f').innerHTML = H + '<button type="button" class="xb quiet" data-clear>Clear filters</button></details>';
  }
  function take() {
    var q = {}; new FormData($('#xp-f')).forEach(function (v, k) { v = String(v).trim(); if (v !== '') q[k] = v; });
    if (q.near && !/^\d{5}$/.test(q.near)) return false; if (!q.near) delete q.miles; S.q[S.tab] = q; return true;
  }

  // ---------- results ----------
  function verdict(r) {
    var t = Math.max(r.typical, 1), d = r.n_near / t;
    return d < .6 ? ['hi', 'Few competitors'] : d < .85 ? ['mid', 'Fewer than usual'] : d <= 1.15 ? ['', 'About average'] : ['lo', 'Crowded'];
  }
  function card(r, i) {
    var on = S.pick.some(function (p) { return p.zip === r.zip; }), v = r.typical != null ? verdict(r) : null, mx = v ? Math.max(r.n_near, r.typical, 1) : 1;
    return '<li data-i="' + i + '"><div class="rk">' + (i + 1) + '</div><div class="bd"><h2>' + esc(r.name) + ', ' + esc(r.state) + ' <span>' + r.zip + '</span>' + (v ? '<em class="' + v[0] + '">' + v[1] + '</em>' : '') + '</h2>' +
      '<p class="sb">' + esc(r.county || '') + (r.dist != null ? ' · ' + r.dist + ' mi away' : '') + (r.zips > 1 ? ' · best match of ' + r.zips + ' ZIPs here' : '') + '</p>' +
      (v ? '<div class="br" aria-hidden="true"><div><i style="width:' + Math.max(2, 100 * r.n_near / mx) + '%"></i></div><div class="ty"><i style="width:' + Math.max(2, 100 * r.typical / mx) + '%"></i></div></div><p class="big"><b>' + num(r.n_near) + '</b> ' + (r.n_near === 1 ? 'business' : 'businesses') + ' listed within 6 miles. <b>' + num(r.typical) + '</b> would be typical for ' + num(r.pop_near) + ' people.</p>' : '') +
      '<dl><div><dt>People</dt><dd>' + num(r.pop) + '</dd></div><div><dt>Home value</dt><dd>' + usd(r.home_value) + '</dd></div><div><dt>Income</dt><dd>' + inc(r.income) + '</dd></div><div><dt>Own home</dt><dd>' + pct(r.owner_pct) + '</dd></div>' + (v ? '' : '<div><dt>Commute</dt><dd>' + mins(r.commute) + '</dd></div><div><dt>Internet</dt><dd>' + pct(r.broadband) + '</dd></div>') + '</dl></div>' +
      '<button type="button" class="xb ' + (on ? 'on' : 'quiet') + '" data-add="' + i + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove ' : 'Add ') + esc(r.name) + ' ' + r.zip + (on ? ' from' : ' to') + ' compare">' + (on ? '✓ Added' : '+ Compare') + '</button></li>';
  }
  function list() { $('#xp-list').innerHTML = S.rows.map(card).join(''); }
  function search() {
    var my = ++run, q = Object.assign({}, S.q[S.tab]), say = $('#xp-say'); save();
    if (/\.asc$/.test(q.sort || '')) { q.sort = q.sort.slice(0, -4); q.dir = 'asc'; }
    say.className = ''; say.textContent = 'Searching…'; $('#xp-list').classList.add('wait');
    rpc('market_explore', { p: q }).then(function (x) {
      if (my !== run) return; $('#xp-list').classList.remove('wait');
      if (x.error === 'zip') { S.rows = []; list(); dots(); say.textContent = 'We don’t know that ZIP code. Check it and try again.'; return; }
      S.rows = x.rows; list(); dots();
      if (!x.total) say.innerHTML = S.tab === 'market' ? 'Nothing matches. ' + (q.near ? 'We may not have business counts near that ZIP yet: they cover ' + where() + '. ' : '') + 'Try fewer filters.' : 'No places match all of that. Try fewer filters.';
      else say.innerHTML = '<b>' + num(x.total) + (S.tab === 'market' ? ' ZIP' + (x.total > 1 ? 's' : '') + '</b> for ' + esc(lower(trade(q.trade)[1])) + ', fewest competitors per person first' : ' town' + (x.total > 1 ? 's' : '') + '</b>') + (x.total > x.rows.length ? '. Showing the first ' + x.rows.length + '.' : '.');
    }).catch(function () { if (my !== run) return; $('#xp-list').classList.remove('wait'); S.rows = []; list(); dots(); say.className = 'bad'; say.textContent = 'That search didn’t go through. Check your connection and try again.'; });
  }

  // ---------- the map ----------
  function geo() { return { type: 'FeatureCollection', features: S.rows.map(function (r, i) { return { type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: { i: i, c: r.typical != null ? ({ hi: '#1E7B4F', mid: '#6FAE4E', lo: '#C2542D' }[verdict(r)[0]] || '#8793A5') : '#1E6B47' } }; }).reverse() }; }
  function dots() {
    var box = $('#xp-map'); if (!window.maplibregl) { box.hidden = true; return; }
    if (!map) {
      try { map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/positron', center: [-98, 39], zoom: 3, cooperativeGestures: true }); } catch (e) { box.hidden = true; map = null; return; }
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.on('load', function () {
        map.addSource('r', { type: 'geojson', data: geo() });
        map.addLayer({ id: 'r', type: 'circle', source: 'r', paint: { 'circle-radius': 8, 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
        map.on('click', 'r', function (e) { show(+e.features[0].properties.i, true); });
        map.on('mouseenter', 'r', function () { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'r', function () { map.getCanvas().style.cursor = ''; }); fit(0);
      });
      return;
    }
    if (pop) { pop.remove(); pop = null; } if (map.getSource('r')) { map.getSource('r').setData(geo()); fit(500); }
  }
  function fit(ms) { if (!S.rows.length) return; var b = new maplibregl.LngLatBounds(); S.rows.forEach(function (r) { b.extend([r.lon, r.lat]); }); map.fitBounds(b, { padding: 44, maxZoom: 11, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms }); }
  function show(i, scroll) {
    var r = S.rows[i], li = $('#xp-list [data-i="' + i + '"]'); if (!r) return;
    document.querySelectorAll('#xp-list .at').forEach(function (x) { x.classList.remove('at'); }); if (li) li.classList.add('at');
    if (pop) pop.remove(); if (map) pop = new maplibregl.Popup({ offset: 12, closeButton: false }).setLngLat([r.lon, r.lat]).setHTML('<b>' + esc(r.name) + ' ' + r.zip + '</b><br>' + (r.typical != null ? num(r.n_near) + ' nearby, ' + num(r.typical) + ' typical' : num(r.pop) + ' people · homes ' + usd(r.home_value))).addTo(map);
    if (scroll && li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ---------- compare ----------
  function tray() {
    var n = S.pick.length; $('#xp-n').hidden = !n; $('#xp-n').textContent = n; $('#xp-tray').hidden = !n || S.tab === 'compare';
    $('#xp-tray-t').textContent = n === 1 ? S.pick[0].name + ' added. Add another to compare.' : n + ' places to compare';
  }
  function toggle(r) {
    var at = -1; S.pick.forEach(function (p, i) { if (p.zip === r.zip) at = i; });
    if (at >= 0) S.pick.splice(at, 1); else { if (S.pick.length >= 4) { $('#xp-tray').hidden = false; $('#xp-tray-t').textContent = 'Four is the most you can compare. Remove one first.'; return false; } S.pick.push({ zip: r.zip, name: r.name }); }
    tray(); save(); return true;
  }
  var M = [['pop', 'People', num], ['density', 'People per square mile', num], ['home_value', 'Typical home value', usd, 1], ['income', 'Typical household income', inc, 1], ['owner_pct', 'Own their home', pct, 1], ['commute', 'Average commute', mins, 1], ['broadband', 'Homes with internet', pct, 1]];
  function compare() {
    var box = $('#xp-cmp'), my = ++run, add = '<form class="xp-add" id="xp-add"><label for="xp-qq">Add a town or ZIP</label><div><input id="xp-qq" placeholder="Novato or 94947" autocomplete="off"' + (S.pick.length >= 4 ? ' disabled' : '') + '><ul id="xp-hit" hidden></ul></div></form>'; save();
    if (!S.pick.length) { box.innerHTML = add + '<p class="xp-empty">Add two or more places to see them side by side.</p>'; return; }
    box.innerHTML = add + '<p class="xp-empty">Loading…</p>';
    rpc('market_compare', { p_zips: S.pick.map(function (p) { return p.zip; }) }).then(function (x) {
      if (my !== run) return; var R = x.rows; S.pick = R.map(function (r) { return { zip: r.zip, name: r.name }; }); tray(); save();
      if (!R.length) { box.innerHTML = add + '<p class="xp-empty">We don’t know that ZIP code. Try another.</p>'; return; }
      var H = '<div class="xp-tw"><table><thead><tr><td></td>' + R.map(function (r) { return '<th scope="col">' + esc(r.name) + ', ' + esc(r.state) + '<small>' + r.zip + (r.county ? ' · ' + esc(r.county) : '') + '</small><button type="button" data-rm="' + r.zip + '" aria-label="Remove ' + esc(r.name) + ' ' + r.zip + '">Remove</button></th>'; }).join('') + '</tr></thead><tbody>' +
        M.map(function (m) { return '<tr><th scope="row">' + m[1] + '</th>' + R.map(function (r) { var p = m[3] && r.pr && r.pr[m[0]] != null ? Math.min(99, r.pr[m[0]]) : null; return '<td><b>' + m[2](r[m[0]]) + '</b>' + (p != null ? '<span class="pr"><i style="width:' + p + '%"></i></span><small>' + (m[0] === 'commute' ? 'longer' : 'higher') + ' than ' + p + '% of U.S. ZIPs</small>' : '') + '</td>'; }).join('') + '</tr>'; }).join('');
      if (R.some(function (r) { return r.per; })) {
        H += '<tr class="sec"><th colspan="' + (R.length + 1) + '" scope="colgroup">Businesses within 6 miles <small>and how that compares with typical for the area</small></th></tr>' + S.meta.trades.map(function (t) {
          return '<tr><th scope="row">' + esc(t[1]) + '</th>' + R.map(function (r) {
            if (!r.per) return '<td class="na">No counts yet</td>'; if (r.edge) return '<td class="na">Partly covered</td>';
            var n = (r.near || {})[t[0]] || 0, ty = Math.round(r.pop_near / r.per[t[0]]), v = verdict({ n_near: n, typical: ty }); return '<td><b>' + num(n) + '</b> <em class="' + v[0] + '">' + v[1] + '</em><small>typical: ' + num(ty) + '</small></td>'; }).join('') + '</tr>'; }).join('');
      } else H += '<tr class="sec"><td colspan="' + (R.length + 1) + '">Business counts aren’t available here yet. They cover ' + where() + '.</td></tr>';
      box.innerHTML = add + H + '</tbody></table></div>';
    }).catch(function () { if (my === run) box.innerHTML = add + '<p class="xp-empty bad">That didn’t load. Check your connection and try again.</p>'; });
  }
  var ft = 0;
  function find(v) {
    clearTimeout(ft); var ul = $('#xp-hit'); if (v.trim().length < 2) { ul.hidden = true; return; }
    ft = setTimeout(function () { rpc('market_find', { q: v.trim() }).then(function (L) { var i = $('#xp-qq'); if (!i || i.value !== v) return; ul = $('#xp-hit'); ul.hidden = false; ul.innerHTML = L.length ? L.map(function (r) { return '<li><button type="button" data-hit="' + r.zip + '" data-nm="' + esc(r.name) + '"><b>' + esc(r.name) + ', ' + esc(r.state) + '</b> ' + r.zip + '<small>' + num(r.pop) + ' people</small></button></li>'; }).join('') : '<li class="no">No match. Try the ZIP code.</li>'; }).catch(function () { /* the next key tries again */ }); }, 220);
  }

  // ---------- tabs ----------
  var SUB = { market: 'Pick your trade to see where there are plenty of people and few competitors.', places: 'Search every ZIP in the country by what matters to you or your client.', compare: 'Up to four places, side by side.' };
  function go(t) {
    S.tab = t; document.querySelectorAll('.xp-tabs [data-tab]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tab === t)); });
    $('#xp-sub').textContent = SUB[t]; $('#xp-search').hidden = t === 'compare'; $('#xp-cmp').hidden = t !== 'compare'; tray(); foot();
    if (t === 'compare') compare(); else { form(); search(); if (map) setTimeout(function () { map.resize(); }, 0); }
  }
  function foot() {
    var by = S.meta && S.tab === 'market' && trade(S.q.market.trade)[2], d = S.meta && S.meta.counted ? new Date(S.meta.counted + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '';
    $('#xp-foot').innerHTML = (S.tab === 'places' ? '' : '<p><b>Use the counts as a starting point.</b> They are open businesses in a public directory, as of ' + d + '. People who work from home or have no listing are missing' + (by ? ', and this trade is recognized by business name, so a name like “Smith & Sons” isn’t counted' : '') + '. “Typical” is the average for the same area. Few competitors can also mean little demand.</p>') +
      '<p>People, homes, income, commute and internet: U.S. Census Bureau, 2020–24 estimates. Businesses: <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>; counts so far cover parts or all of: ' + where() + '. Not financial or legal advice.</p>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button, #xp-list li'); if (!b) return; var d = b.dataset;
    if (d.tab) return go(d.tab);
    if (d.add != null) { if (toggle(S.rows[+d.add])) { var k = +d.add; list(); $('#xp-list [data-add="' + k + '"]').focus(); } return; }
    if (d.rm) { S.pick = S.pick.filter(function (p) { return p.zip !== d.rm; }); tray(); return compare(); }
    if (d.hit) { if (!S.pick.some(function (p) { return p.zip === d.hit; })) toggle({ zip: d.hit, name: d.nm }); return compare(); }
    if ('clear' in d) { S.q[S.tab] = S.tab === 'market' ? { trade: S.q.market.trade, region: S.q.market.region || '' } : { state: S.q.places.state || '', sort: 'pop' }; form(); return search(); }
    if (b.tagName === 'LI' && d.i != null) show(+d.i);
  });
  $('#xp-f').addEventListener('change', function () { if (take()) { search(); foot(); } });
  document.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.id === 'xp-f') { if (take()) search(); } else { var f = $('#xp-hit [data-hit]'); if (f) f.click(); } });
  document.addEventListener('input', function (e) { if (e.target.id === 'xp-qq') find(e.target.value); });
  read();
  rpc('market_meta').then(function (m) { S.meta = m; m.regions.sort(function (a, b) { return b[2] - a[2]; }); if (!m.trades.some(function (t) { return t[0] === S.q.market.trade; })) S.q.market.trade = 'plumb'; go(S.tab); }).catch(function () { $('#xp-say').className = 'bad'; $('#xp-say').textContent = 'Market Explorer couldn’t load. Refresh the page to try again.'; });
})();

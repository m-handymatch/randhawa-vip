// Dec 30: our own housing records in the Address check, for signed-in members: typical home values back to 1990, building permits
// (San Francisco and Marin) and San Francisco assessor facts. One lookup: address_housing. Nothing about who looked is kept; no owner names exist in it.
(function () {
  'use strict';
  var INK = ['#1E7A45', '#D9822B', '#3E63C4'], NS = 'http://www.w3.org/2000/svg', css = false;
  var KIND = { roof: ['🏠', 'Roof'], bath: ['🛁', 'Bathroom'], kitchen: ['🍳', 'Kitchen'], windows: ['🪟', 'Windows and doors'], remodel: ['🔨', 'Remodel'], addition: ['➕', 'Addition'], deck: ['🪵', 'Deck'], foundation: ['🧱', 'Foundation'], heating: ['🔥', 'Heating'], solar: ['☀️', 'Solar'], 'extra unit': ['🏘️', 'Extra unit'] };
  function style() {
    if (css) return; css = true; var s = document.createElement('style');
    s.textContent = '.hv-lead{margin:0 0 10px;font:600 16px/1.45 var(--body);color:#14284B}.hv-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0 0 12px}.hv-f div{padding:9px 12px;border:1px solid #E2E8F0;border-radius:10px;background:#F8FAFC}.hv-f span{display:block;font-size:12px;color:#64748B}.hv-f b{font-size:17px;color:#0F172A}.hv-f small{display:block;font-size:12px;color:#64748B}' +
      '.hv-k{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px}.hv-k button,.hv-k>span{display:inline-flex;align-items:center;gap:6px;border:1px solid #D5DEEB;border-radius:99px;background:#fff;color:#1E293B;padding:4px 11px;font:600 12.5px/1.3 var(--body)}.hv-k button{cursor:pointer}.hv-k i{width:14px;height:4px;border-radius:3px}.hv-k button[aria-pressed=false]{color:#64748B;background:#F1F5F9}.hv-k button[aria-pressed=false] i{background:#C3CCDA!important}.hv-k .r{margin-left:auto}' +
      '.hv-c{position:relative}.hv-c svg{display:block;width:100%;height:auto;outline-offset:3px;touch-action:pan-y}.hv-c text{font:500 12px var(--body);fill:#64748B}.hv-c text.e{font-weight:700;fill:#1E293B}.hv-t{position:absolute;top:6px;pointer-events:none;padding:8px 11px;border-radius:9px;background:#0F1E3C;color:#fff;font:500 12.5px/1.5 var(--body);white-space:nowrap}.hv-t b{display:block}.hv-t i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;box-shadow:0 0 0 1px rgba(255,255,255,.6)}' +
      '.hv-n{margin:8px 0 0;font-size:12.5px;color:#64748B;line-height:1.5}.hv-e{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 0;padding:12px 14px;border-radius:10px;background:#F1F6FF;font:600 14px/1.4 var(--body);color:#14284B}.hv-e input,.hv-e select{width:auto;border:1px solid #C9D6EA;border-radius:8px;padding:7px 10px;font:inherit;background:#fff;color:inherit}.hv-e input{width:128px}.hv-e output{flex-basis:100%;font-weight:500}.hv-e output b{font-size:17px}' +
      '.hv-p{list-style:none;margin:0;padding:0;max-height:330px;overflow:auto}.hv-p li{display:grid;grid-template-columns:78px 1fr auto;gap:2px 12px;padding:9px 0;border-top:1px solid #EEF2F7;font-size:13px;line-height:1.45}.hv-p li:first-child{border:0}.hv-p time{color:#64748B}.hv-p b{color:#0F172A}.hv-p span{grid-column:2/-1;color:#475569}.hv-p em{font-style:normal;font-weight:700;color:#0F172A}.hv-h{margin:14px 0 6px;font:700 13px/1.3 var(--body);color:#0F172A}.hv-tb{width:100%;border-collapse:collapse;font-size:13px}.hv-tb th,.hv-tb td{padding:6px 8px;border-top:1px solid #EEF2F7;text-align:right}.hv-tb th:first-child,.hv-tb td:first-child{text-align:left}.hv-d{margin-top:10px;font-size:13px}.hv-d summary{cursor:pointer;color:#1E4FA3;font-weight:600}.hv-d div{max-height:280px;overflow:auto}';
    document.head.appendChild(s);
  }
  function g(t, a, x) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; }
  function usd(n) { return n >= 999500 ? '$' + (n / 1e6).toFixed(n >= 9995000 ? 1 : 2) + 'M' : '$' + Math.round(n / 1000) + 'k'; }
  function full(n) { return '$' + (Math.round(n / 1000) * 1000).toLocaleString('en-US'); }
  function nm(p) { return p.kind === 'zip' ? 'ZIP ' + p.name : p.name; }

  window.MLCHome = { run: function (x, A, set, live) {   // x: { SB, SBK, esc, token, sale() }   set(card, html) fills a card
    style(); var esc = x.esc, tok = x.token();
    if (!tok) { set('hv', '<p class="ar-none">Members see home values here back to 1990, plus building permits where we have them. <a href="/mypage?signin=1" target="_top">Sign in</a> or <a href="/mypage?join=1" target="_top">join free</a>.</p>'); return; }
    fetch(x.SB + '/rest/v1/rpc/address_housing', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: x.SBK, Authorization: 'Bearer ' + tok }, body: JSON.stringify({ p_address: A.address, p_zip: A.zip || '', p_lat: A.lat, p_lon: A.lon, p_county: A.county ? A.county.geoid : null }) })
      .then(function (r) { if (r.status === 401 || r.status === 403) throw { signin: 1 }; if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { if (!live()) return; if (!d || !d.place) set('hv', '<p class="ar-none">We don’t have a value history for this area.</p>'); else values(d); if (d && d.area) permits(d); if (d && d.roll) roll(d.roll); })
      .catch(function (e) { if (live()) set('hv', e && e.signin ? '<p class="ar-none">Your sign-in has run out. <a href="/mypage?signin=1" target="_top">Sign in again</a> to see home values and permits.</p>' : '<p class="ar-none">The value history isn’t answering right now. Try again in a minute.</p>'); });

    // ---------- typical values since 1990 ----------
    function values(d) {
      var L = [d.place].concat(d.up), on = [true, true, false], real = false, p = d.place, c = d.cpi, z = 1989 + p.v.length, cur = z;
      var y0 = 1990; while (y0 <= z && !p.v[y0 - 1990]) y0++; var a = p.v[y0 - 1990], now = p.latest, hi = 0, hy = 0, best = null, back = null, y;
      for (y = y0; y <= z; y++) { var v = p.v[y - 1990]; if (!v) continue; if (v >= hi) { hi = v; hy = y; } else if (!best || v / hi < best.r) best = { r: v / hi, a: hy, b: y, top: hi }; }
      if (best) for (y = best.b; y <= z && !back; y++) if (p.v[y - 1990] >= best.top) back = y;
      var infl = now / a * c[y0 - 1990] / c[c.length - 1], yr = z - y0;
      var F = [['Typical home now', usd(now), new Date(p.latest_month + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })], ['Since ' + y0, (now / a).toFixed(1) + ' times', (100 * (Math.pow(now / a, 1 / yr) - 1)).toFixed(1) + '% a year'], ['After inflation', (infl >= 1 ? '+' : '−') + Math.abs(Math.round((infl - 1) * 100)) + '%', 'since ' + y0],
        best && best.r < .97 ? ['Biggest drop', '−' + Math.round((1 - best.r) * 100) + '%', best.a + ' to ' + best.b + (back ? ', back by ' + back : ', not back yet')] : ['Biggest drop', 'Under 3%', 'by yearly averages']];
      var note = []; if (y0 < p.est_before) note.push('Dashed years (before ' + p.est_before + ') are estimates' + (p.basis === 'wider area' ? ' that follow the county' : '') + '.'); note.push('The line shows each year’s average, so its end can differ from the latest month. These are typical values for the area, not this home. Sources: Zillow Research home values, FHFA house price index, U.S. Census.');
      var O = ''; for (y = z; y >= y0; y--) O += '<option' + (y === 2010 ? ' selected' : '') + '>' + y + '</option>';
      set('hv', '<p class="hv-lead">A typical home in ' + esc(nm(p)) + ' is worth about ' + full(now) + '. In ' + y0 + ' it was about ' + full(a) + '.</p><div class="hv-f">' + F.map(function (f) { return '<div><span>' + f[0] + '</span><b>' + f[1] + '</b><small>' + f[2] + '</small></div>'; }).join('') + '</div><div class="hv-k"></div><div class="hv-c"></div><p class="hv-n">' + esc(note.join(' ')) + '</p>' +
        '<form class="hv-e">If a home here sold for <input name="price" inputmode="numeric" placeholder="$650,000" aria-label="Sale price"> in <select name="year" aria-label="Year of sale">' + O + '</select><output></output></form>' +
        '<details class="hv-d"><summary>See every year</summary><div><table class="hv-tb"><thead><tr><th>Year</th><th>Typical value</th><th>Change</th></tr></thead><tbody>' + (function () { var h = ''; for (var y = z; y >= y0; y--) { var v = p.v[y - 1990], u = p.v[y - 1991]; if (v) h += '<tr><td>' + y + (y < p.est_before ? ' (estimate)' : '') + '</td><td>' + full(v) + '</td><td>' + (u ? (v >= u ? '+' : '−') + Math.abs((v / u - 1) * 100).toFixed(1) + '%' : '') + '</td></tr>'; } return h; })() + '</tbody></table></div></details>');
      var card = document.getElementById('ar-hv'), key = card.querySelector('.hv-k'), box = card.querySelector('.hv-c'), form = card.querySelector('.hv-e');
      function val(q, y) { var v = q.v[y - 1990]; return v == null ? null : real ? v * c[c.length - 1] / c[Math.min(y - 1990, c.length - 1)] : v; }
      function keys() {
        key.innerHTML = L.map(function (q, i) { return (i ? '<button type="button" data-l="' + i + '" aria-pressed="' + on[i] + '">' : '<span>') + '<i style="background:' + INK[i] + '"></i>' + esc(nm(q)) + (i ? '</button>' : '</span>'); }).join('') + '<button type="button" class="r" data-r aria-pressed="' + real + '">In today’s dollars</button>';
      }
      key.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-r')) real = !real; else on[+b.dataset.l] = !on[+b.dataset.l]; keys(); draw(); });
      function draw() {
        var W = Math.max(box.clientWidth, 280), small = W < 560, H = small ? 240 : 290, l = 52, R = small ? 14 : 150, T = 12, B = 28, P = L.map(function (q, i) { return { p: q, i: i }; }).filter(function (o) { return on[o.i]; }), mx = 0, y;
        P.forEach(function (o) { for (y = 1990; y <= z; y++) mx = Math.max(mx, val(o.p, y) || 0); });
        var st = [25e3, 5e4, 1e5, 2e5, 25e4, 5e5, 1e6, 2e6, 5e6].filter(function (s) { return mx / s <= 5; })[0] || 1e7, top = Math.ceil(mx * 1.03 / st) * st, X = function (y) { return l + (y - 1990) / (z - 1990) * (W - l - R); }, Y = function (v) { return T + (1 - v / top) * (H - T - B); };
        var s = g('svg', { viewBox: '0 0 ' + W + ' ' + H, tabindex: 0, role: 'img', 'aria-label': 'Line chart of typical home values in ' + nm(p) + ' from ' + y0 + ' to ' + z + '. Left and right arrow keys read each year.' });
        for (var v = 0; v <= top; v += st) s.append(g('line', { x1: l, x2: W - R, y1: Y(v), y2: Y(v), stroke: v ? '#E8EDF4' : '#B9C6DC' }), g('text', { x: l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, v ? '$' + (v >= 1e6 ? v / 1e6 + 'M' : v / 1e3 + 'k') : '$0'));
        (small ? [1990, 2000, 2010, 2020] : [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]).forEach(function (y) { if (y <= z) s.append(g('text', { x: X(y), y: H - 7, 'text-anchor': 'middle' }, y)); });
        var ends = []; P.slice().reverse().forEach(function (o) {
          var d = ['', '']; for (y = 1990; y <= z; y++) { var v = val(o.p, y); if (v == null) continue; var q = X(y).toFixed(1) + ' ' + Y(v).toFixed(1); if (y <= o.p.est_before) d[0] += (d[0] ? 'L' : 'M') + q; if (y >= o.p.est_before) d[1] += (d[1] ? 'L' : 'M') + q; }
          d.forEach(function (q, k) { if (q) s.append(g('path', { d: q, fill: 'none', stroke: INK[o.i], 'stroke-width': o.i ? 2 : 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': k ? 'none' : '2 6' })); });
          var w = val(o.p, z); if (w != null) { s.append(g('circle', { cx: X(z), cy: Y(w), r: 4, fill: INK[o.i], stroke: '#fff', 'stroke-width': 2 })); ends.push({ y: Y(w), t: usd(w), n: nm(o.p) }); }
        });
        if (!small) { ends.sort(function (m, n) { return m.y - n.y; }); ends.forEach(function (e, i) { e.y = Math.max(e.y, T + 6, i ? ends[i - 1].y + 32 : 0); }); ends.forEach(function (e) { s.append(g('text', { x: W - R + 12, y: e.y + 1, 'class': 'e' }, e.t), g('text', { x: W - R + 12, y: e.y + 15 }, e.n)); }); }
        var hair = g('line', { y1: T, y2: H - B, stroke: '#8A97AD', visibility: 'hidden' }), tip = document.createElement('div'); tip.className = 'hv-t'; tip.hidden = true; s.append(hair);
        function show(y) {
          cur = Math.max(1990, Math.min(z, y)); hair.setAttribute('x1', X(cur)); hair.setAttribute('x2', X(cur)); hair.setAttribute('visibility', 'visible');
          tip.innerHTML = '<b>' + cur + (cur === z ? ' so far' : '') + '</b>' + P.map(function (o) { var v = val(o.p, cur); return '<div><i style="background:' + INK[o.i] + '"></i>' + esc(nm(o.p)) + ' ' + (v == null ? 'no figure' : full(v)) + '</div>'; }).join(''); tip.hidden = false;
          var x = X(cur) + 14, w = tip.offsetWidth; tip.style.left = Math.max(0, x + w > W ? X(cur) - w - 14 : x) + 'px';
        }
        function hide() { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); }
        function at(e) { var b = s.getBoundingClientRect(); show(Math.round(1990 + ((e.clientX - b.left) * W / b.width - l) / (W - l - R) * (z - 1990))); }
        s.addEventListener('pointermove', at); s.addEventListener('pointerdown', at); s.addEventListener('pointerleave', hide); s.addEventListener('blur', hide); s.addEventListener('focus', function () { if (s.matches(':focus-visible')) show(cur); });
        s.addEventListener('keydown', function (e) { var k = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 1990, End: z }[e.key]; if (k != null) { e.preventDefault(); show(k); } });
        box.textContent = ''; box.append(s, tip);
      }
      function est() {
        var m = +String(form.price.value).replace(/[^\d.]/g, '') || 0, y = +form.year.value, b = p.v[y - 1990], out = form.querySelector('output'); if (m < 1000 || !b) { out.innerHTML = ''; return; }
        var r = m * p.latest / (y === z ? p.latest : b); out.innerHTML = 'it would be worth about <b>' + full(r) + '</b> now, if it kept pace with ' + esc(nm(p)) + '. Likely between ' + full(r * .8) + ' and ' + full(r * 1.2) + '. Condition and upgrades move it either way.';
      }
      form.addEventListener('input', est); form.addEventListener('submit', function (e) { e.preventDefault(); est(); });
      // this home's own last recorded sale, when its record is on file
      x.sale(function (sale) { if (!live() || form.price.value || !sale || !sale.price) return; var y = +String(sale.date).slice(0, 4); if (y < y0 || y > z) return; form.price.value = '$' + Math.round(sale.price).toLocaleString('en-US'); form.year.value = y; form.firstChild.textContent = 'This home last sold for '; est(); });
      keys(); draw(); var w0 = box.clientWidth; new ResizeObserver(function () { var w = box.clientWidth; if (w && w !== w0 && box.isConnected) { w0 = w; draw(); } }).observe(box);
    }

    // ---------- building permits ----------
    function permits(d) {
      var P = d.permits, N = d.near, where = d.area === 'sf' ? 'San Francisco' : 'Marin County', mo = function (s) { return s ? new Date(s + 'T12:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''; };
      var say = function (w) { var t = document.createElement('textarea'); t.innerHTML = w || ''; w = t.value.trim(); return w.charAt(0).toUpperCase() + w.slice(1); }, ST = { complete: 'Finished', issued: 'Issued', expired: 'Expired', cancelled: 'Cancelled', withdrawn: 'Withdrawn', filed: 'Filed', approved: 'Approved', disapproved: 'Turned down' };
      set('pm', (P.length ? '<ul class="hv-p">' + P.map(function (q) { var k = (q.k || []).map(function (z) { return KIND[z] ? KIND[z][0] + ' ' + KIND[z][1] : ''; }).filter(Boolean).join(', '); return '<li><time>' + mo(q.f) + '</time><b>' + (k || 'Permit') + '</b><em>' + (q.c > 500 ? '$' + q.c.toLocaleString('en-US') : '') + '</em><span>' + esc(say(q.w)) + (q.s ? ' · ' + (ST[q.s] || esc(q.s)) + (q.d ? ' ' + mo(q.d) : '') : '') + '</span></li>'; }).join('') + '</ul>'
        : '<p class="ar-none">No permits on file for this exact address in ' + where + '’s records.</p>') +
        (N.length ? '<h4 class="hv-h">Within ¼ mile, last 5 years</h4><table class="hv-tb"><thead><tr><th>Work</th><th>Permits</th><th>Usual stated cost</th></tr></thead><tbody>' + N.slice(0, 8).map(function (q) { return '<tr><td>' + (KIND[q.k] ? KIND[q.k][0] + ' ' + KIND[q.k][1] : esc(q.k)) + '</td><td>' + q.n + '</td><td>' + (q.c ? '$' + q.c.toLocaleString('en-US') : '–') + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
        '<p class="hv-n">' + where + ' permit records' + (d.area === 'marin' ? ' (the county’s own; some towns, such as Novato and San Rafael, keep theirs separately)' : '') + '. Costs are what was written on the permit, often lower than the real cost. Work done without a permit isn’t here.</p>');
    }
    // ---------- San Francisco assessor ----------
    function roll(R) {
      var r = R[0], F = [r.nbhd ? ['Neighborhood', esc(r.nbhd)] : 0, r.built ? ['Built', r.built] : 0, r.area ? ['Building size', r.area.toLocaleString('en-US') + ' sq ft'] : 0, r.beds || r.baths ? ['Rooms', [r.beds ? r.beds + ' bedrooms' : '', r.baths ? r.baths + ' baths' : ''].filter(Boolean).join(', ')] : 0, r.sold ? ['Last sale on file', new Date(r.sold + 'T12:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })] : 0].filter(Boolean);
      set('sf', '<dl class="ar-dl">' + F.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl><h4 class="hv-h">Assessed value</h4><table class="hv-tb"><tbody>' + R.slice(0, 8).map(function (q) { return '<tr><td>' + q.y + '</td><td>' + (q.v ? '$' + q.v.toLocaleString('en-US') : '–') + '</td></tr>'; }).join('') + '</tbody></table><p class="hv-n">San Francisco Assessor’s records we hold, up to ' + r.y + '. Assessed value is for property tax and is often well below market value.</p>');
    }
  } };
})();

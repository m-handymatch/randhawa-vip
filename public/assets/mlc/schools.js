// Dec 30: "Schools & essentials by ZIP": the school district(s) for any US ZIP code or address, its schools, and the nearest
// groceries, places to eat, coffee, libraries and medical care. Opened from the portal (homes window, House hunting menu).
// Districts and schools: NCES 2024-25. California test results: CAASPP 2025-26. Libraries: IMLS. Other places: Overture Maps (map-places).
(function () {
  'use strict';
  var COL = ['#2563EB', '#D97706', '#7C3AED', '#0F766E', '#BE185D', '#4D7C0F', '#B45309', '#475569'];
  var KINDS = [['school', '🏫', 'Schools', '#1E3F78'], ['groc', '🛒', 'Groceries', '#2E7D32'], ['food', '🍽️', 'Places to eat', '#C2410C'], ['coffee', '☕', 'Coffee shops', '#7A4B24'], ['lib', '📚', 'Libraries', '#6D28D9'], ['med', '🏥', 'Medical', '#C02626']];
  var SUBS = {
    school: [['', 'All'], ['Elementary', 'Elementary'], ['Middle', 'Middle'], ['High', 'High']],
    med: [['', 'All'], ['hosp', 'Hospitals & urgent care'], ['doc', 'Doctors & clinics'], ['Dentist', 'Dentists'], ['Pharmacy', 'Pharmacies'], ['Eye care', 'Eye care']]
  };
  var run = 0, map = null, css = false;

  function style() {
    if (css) return; css = true;
    var s = document.createElement('style');
    s.textContent = '.sz-f{display:flex;gap:8px;margin:0 0 12px;flex-wrap:wrap}.sz-f input{flex:1 1 240px;min-width:0;border:1px solid #C9D9F2;border-radius:10px;padding:10px 13px;font:500 15px/1.2 var(--body);color:#14284B;background:#fff}.sz-f button{border:0;border-radius:10px;background:#1E3F78;color:#fff;font:700 14px/1 var(--body);padding:0 20px;min-height:42px;cursor:pointer}' +
      '.sz-d{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin:0 0 12px;padding:0;list-style:none}.sz-d li{border:1px solid #DCE5F2;border-radius:12px;padding:12px 14px;background:#fff;color:#14284B;font:500 13px/1.45 var(--body)}.sz-d b{display:flex;gap:8px;align-items:baseline;font-size:15.5px;line-height:1.3}.sz-d b i{flex:none;width:11px;height:11px;border-radius:3px}.sz-d p{margin:4px 0 0;color:#46556F}.sz-d .you{display:inline-block;margin-top:7px;background:#E3F4E8;color:#1B6B36;border-radius:99px;padding:3px 10px;font-weight:700;font-size:12px}' +
      '.sz-k{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}.sz-k button,.sz-s button{display:inline-flex;gap:6px;align-items:center;border:1px solid #C9D9F2;border-radius:99px;background:#fff;color:#33415C;font:700 13px/1.2 var(--body);padding:8px 13px;cursor:pointer}.sz-k small{font-weight:600;color:#6B7A93}.sz-k button[aria-pressed=true]{background:#1E3F78;border-color:#1E3F78;color:#fff}.sz-k button[aria-pressed=true] small{color:#CFDDF5}' +
      '.sz-g{display:grid;grid-template-columns:minmax(0,1fr) 284px;gap:12px}.sz-mw{position:relative;min-width:0}.hszb .sz-mw{position:static}.sz-mx{position:absolute;left:10px;top:10px;z-index:3;padding:8px 13px;border:0;border-radius:9px;background:#fff;color:#14284B;font:700 13px/1.2 var(--body);box-shadow:0 1px 6px rgba(15,30,60,.32);cursor:pointer}.sz-mx:hover{background:#EAF2FF}.sz-mx:focus-visible{outline:3px solid #1F5FE8;outline-offset:2px}.sz-g.sz-full{position:fixed;inset:0;z-index:50;box-sizing:border-box;width:100%;height:100%;padding:12px;grid-template-columns:minmax(0,1fr) 300px;grid-template-rows:minmax(0,1fr) auto;background:#fff}.sz-full .sz-m,.sz-full .sz-l{height:100%}.sz-full .sz-l{min-height:0}.sz-m{height:min(64vh,610px);border-radius:12px;overflow:hidden;border:1px solid #DCE5F2;background:#EEF2F8}.sz-l{display:flex;flex-direction:column;height:min(64vh,610px)}.sz-s{display:flex;gap:5px;flex-wrap:wrap;margin:0 0 8px}.sz-s button{font-size:12px;padding:5px 10px}.sz-s button[aria-pressed=true]{background:#E4EEFC;border-color:#8FB3EA;color:#1E3F78}' +
      '.sz-l ol{list-style:none;margin:0;padding:0;overflow:auto;flex:1;border:1px solid #DCE5F2;border-radius:12px;background:#fff}.sz-l li{border-bottom:1px solid #E8EEF7}.sz-l li:last-child{border:0}.sz-l li>button{display:grid;grid-template-columns:1fr auto;gap:2px 10px;width:100%;text-align:left;border:0;background:none;padding:10px 13px;cursor:pointer;color:#14284B;font:500 13px/1.4 var(--body)}.sz-l li>button:hover,.sz-l li>button:focus-visible{background:#F2F7FF}.sz-l li b{font-size:14.5px}.sz-l li em{font-style:normal;font-weight:700;color:#33415C;white-space:nowrap}.sz-l li span{grid-column:1/-1;color:#5A6880}' +
      '.sz-l .sz-sc{display:flex;gap:6px;flex-wrap:wrap;margin-top:3px}.sz-l .sz-sc u{text-decoration:none;border-radius:6px;padding:2px 8px;font-weight:700;font-size:12px;background:#EEF2F8;color:#33415C}.sz-l .sz-sc u.up{background:#E3F4E8;color:#1B6B36}.sz-l .sz-sc u.dn{background:#FDF0DC;color:#8A4B08}.sz-e{padding:22px 14px;text-align:center;color:#5A6880}' +
      '.sz-key{grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap}.sz-key button{display:inline-flex;gap:6px;align-items:center;border:1px solid #DCE5F2;border-radius:99px;background:#fff;color:#33415C;font:600 12.5px/1.2 var(--body);padding:4px 11px 4px 5px;cursor:pointer}.sz-key button:disabled{cursor:default}.sz-key i{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;font-style:normal;font-size:11px}.sz-key button[aria-pressed=false]{color:#6B7A93;background:#F5F7FB}.sz-key button[aria-pressed=false] i{background:#C3CCDA!important}.sz-n{margin:10px 0 0;font:500 12.5px/1.5 var(--body);color:#5A6880}.sz-n a{color:#1E4FA3}.sz-pop b{display:block;font:700 14.5px/1.3 var(--body);color:#14284B}.sz-pop{font:500 13px/1.45 var(--body);color:#46556F}.sz-pop a{color:#1E4FA3;font-weight:700;margin-right:10px}' +
      '@media(max-width:820px){.sz-g{grid-template-columns:minmax(0,1fr)}.sz-g.sz-full{grid-template-columns:minmax(0,1fr)}.sz-full .sz-l{display:none}.sz-m{height:360px}.sz-l{height:auto}.sz-l ol{max-height:420px}.sz-key{grid-row:2}}';
    document.head.appendChild(s);
  }
  function grade(g) { return { PK: 'Pre-K', KG: 'K', UG: 'Ungraded' }[g] || String(+g || g || ''); }
  function grades(a, b) { return !a || /^(N|M)$/.test(a) ? '' : a === b ? 'Grade ' + grade(a) : 'Grades ' + grade(a) + ' to ' + grade(b); }

  window.MLCSchools = { open: function (x, zip) {
    style();
    var esc = x.esc, num = x.num, mi = function (v) { return v < 0.1 ? 'under 0.1 mi' : (v < 10 ? v.toFixed(1) : Math.round(v)) + ' mi'; }, miles = x.miles;
    var b = x.openDlg('🏫', 'Schools & essentials by ZIP', 'Any ZIP code or address in the U.S.', '<form class="sz-f" role="search"><input type="search" name="q" autocomplete="off" aria-label="ZIP code or street address" placeholder="ZIP code, or a full address for the exact district"><button>Show</button></form><div class="sz-o" aria-live="polite"></div>');
    var DL = document.getElementById('pt-dlg'), sayTop = function (t) { var e = document.getElementById('pt-dlg-sub'); if (e) e.textContent = t; };   // x.mini: the small version in the member's Homes panel, with no window around it
    if (DL) DL.classList.add('pt-wide');
    var out = b.querySelector('.sz-o'), inp = b.querySelector('input');
    b.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); go(inp.value); });
    if (/^\d{5}$/.test(zip || '')) { inp.value = zip; go(zip); } else if (!x.mini) inp.focus();

    function fail(t) { sayTop('Any ZIP code or address in the U.S.'); out.innerHTML = '<p class="pt-empty">' + esc(t) + '</p>'; }
    function go(q) {
      q = String(q || '').trim(); var me = ++run, live = function () { return me === run && out.isConnected; };
      if (map) { try { map.remove(); } catch (e) { /* gone */ } map = null; }
      var z = (/^(\d{5})(-\d{4})?$/.exec(q) || [])[1];
      if (!z && q.length < 6) { fail('Type a 5-digit ZIP code or a full street address.'); return; }
      out.innerHTML = '<p class="pt-empty">Looking up ' + (z ? 'ZIP ' + z : 'the address') + '…</p>';
      (z ? Promise.resolve(null) : x.getJSON('/api/mlc-addr?q=' + encodeURIComponent(q))).then(function (A) {
        if (A && (A.error || !A.zip)) throw { say: A.error || 'We couldn’t place that address. Try the ZIP code.' };
        return fetch(x.SB + '/rest/v1/rpc/school_zip', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, x.SBH), body: JSON.stringify({ p_zip: z || A.zip, p_lat: A ? A.lat : null, p_lon: A ? A.lon : null }) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { if (d.error) throw { say: d.error }; d.addr = A && A.address; return d; });
      }).then(function (d) { if (live()) show(d, live); }).catch(function (e) { if (live()) fail(e && e.say || 'The lookup isn’t answering right now. Try again in a minute.'); });
    }

    function show(d, live) {
      var dup = {}, reg = function (p) { return /^Regular/.test(p.ty || 'Regular') ? 0 : 1; };   // regular schools first, special programs after them; a campus listed twice counts once
      d.schools = d.schools.filter(function (p) { var k = (p.n + '|' + p.a).toLowerCase(); return dup[k] ? false : (dup[k] = 1); }).sort(function (p, q) { return reg(p) - reg(q) || p.mi - q.mi; });
      var D = d.districts, P = { school: d.schools, lib: d.libraries, groc: null, food: null, coffee: null, med: null }, kind = 'school', sub = '', ready = false, pop = null;
      var ca = d.state_ela != null, name = {}; D.forEach(function (s, i) { s.c = COL[i % COL.length]; name[s.id] = s.name; });
      var hit = d.addr ? D.filter(function (s) { return s.here; }) : [], where = d.addr ? 'this address' : 'the middle of the built-up part of ZIP ' + d.zip;
      sayTop(d.addr || ('ZIP ' + d.zip + (d.town && d.town.indexOf(d.zip) < 0 ? ' · ' + d.town : '') + (d.pop ? ' · ' + num(d.pop) + ' people' : '')));
      // districts with schools in the ZIP lead; ones that only reach its rural edges get one line
      var main = hit.length ? hit : D.filter(function (s) { return s.insch; }), edge = hit.length ? [] : main.length ? D.filter(function (s) { return !s.insch; }) : []; if (!main.length) main = D;
      var many = !d.addr && (edge.length || main.length > 1);
      out.innerHTML = (D.length ? '<ul class="sz-d">' + main.map(function (s) {
        var pct = Math.round(s.share * 100);
        return '<li><b><i style="background:' + s.c + '"></i>' + esc(s.name) + '</b><p>' + esc([grades(s.lo, s.hi), s.n ? num(s.n) + (s.n === 1 ? ' school' : ' schools') : '', s.students ? num(s.students) + ' students' : ''].filter(Boolean).join(' · ')) + '</p>' +
          (s.ela != null || s.math != null ? '<p>Meet the state standard: <strong>reading ' + (s.ela == null ? '–' : s.ela + '%') + ', math ' + (s.math == null ? '–' : s.math + '%') + '</strong></p>' : '') +
          (s.here && d.addr ? '<span class="you">✓ This address is in this district</span>' : '<p>Covers ' + (pct >= 99 ? 'all' : (pct < 1 ? 'under 1' : pct) + '%') + ' of this ZIP code’s area</p>') + '</li>';
      }).join('') + '</ul>' : '<p class="pt-empty">No school district is on record for this ZIP code.</p>') +
        (many ? '<p class="sz-n" style="margin:0 0 12px">' + (edge.length ? 'Outlying parts of this ZIP code are in ' + esc(edge.map(function (s) { return s.name; }).join(' and ')) + '. ' : 'This ZIP code is in more than one district. ') + 'Type a full street address above to see which one it is in.</p>' : '') +
        '<div class="sz-k" role="group" aria-label="What to show"></div><div class="sz-g"><div class="sz-mw"><div class="sz-m" role="region" aria-label="Map of school districts and places nearby"></div>' + (x.mini ? '' : '<button type="button" class="sz-mx" aria-pressed="false">⤢ Maximize</button>') + '</div><div class="sz-l"><div class="sz-s" role="group" aria-label="Narrow the list"></div><ol></ol></div><div class="sz-key" role="group" aria-label="Show or hide on the map"></div></div>' +
        '<p class="sz-n">Distances are straight lines from ' + esc(where) + '. ' + (ca ? 'Test results are the share of students who met or exceeded the California standard in spring 2026; the state average is ' + d.state_ela + '% in reading and ' + d.state_math + '% in math. ' : 'Test results are shown for California only for now. ') +
        'A district’s schools can have their own attendance areas, so ask the district which school serves a home. Sources: NCES 2024–25' + (ca ? ', California Department of Education (CAASPP 2025–26)' : '') + ', IMLS Public Libraries Survey 2024, Overture Maps.</p>';
      var kb = out.querySelector('.sz-k'), sb = out.querySelector('.sz-s'), ol = out.querySelector('ol'), box = out.querySelector('.sz-m'), mx = out.querySelector('.sz-mx'), key = out.querySelector('.sz-key'), pts = [], on = { school: 1, groc: 1, food: 1, coffee: 1 };
      // Maximize: the map and its list fill the screen; the button or Esc brings the window back (phones without full screen get it filled another way)
      if (mx) {
        var gg = out.querySelector('.sz-g'), asked = 0;
        // where the visible part of the window is: on the main page this runs inside a tall frame
        var fit = function () { var t = 0, h = innerHeight; try { if (window.parent !== window && window.frameElement) { var r = window.frameElement.getBoundingClientRect(); t = Math.max(0, -r.top); h = Math.min(innerHeight - t, parent.innerHeight - Math.max(0, r.top)); } } catch (e) { /* another site's frame */ } gg.style.top = t + 'px'; gg.style.height = h + 'px'; gg.style.bottom = 'auto'; };
        var full = function (on, real) { gg.classList.toggle('sz-full', on); if (on && !real) fit(); else gg.style.top = gg.style.height = gg.style.bottom = ''; mx.textContent = on ? '⤡ Smaller' : '⤢ Maximize'; mx.setAttribute('aria-pressed', String(on)); [60, 400].forEach(function (t) { setTimeout(function () { if (map) map.resize(); }, t); }); };
        mx.addEventListener('click', function () {
          if (document.fullscreenElement) { document.exitFullscreen(); return; } if (gg.classList.contains('sz-full')) return full(false);
          asked = Date.now(); if (gg.requestFullscreen) gg.requestFullscreen().catch(function () { full(true); }); else full(true);
        });
        gg.addEventListener('fullscreenchange', function () { var on = document.fullscreenElement === gg; if (!on && Date.now() - asked < 900) return full(true); full(on, true); });
        gg.addEventListener('keydown', function (e) { if (e.key === 'Escape' && gg.classList.contains('sz-full') && !document.fullscreenElement) { e.preventDefault(); e.stopPropagation(); full(false); } });
      }

      function list() {
        var L = P[kind]; if (!L || !sub) return L;
        return L.filter(function (p) {
          if (kind === 'school') return p.lv === sub || (p.lv !== 'Elementary' && p.lv !== 'Middle' && p.lv !== 'High' && spans(p, sub));
          return sub === 'hosp' ? /hospital|urgent|emergency/i.test(p.t) : sub === 'doc' ? !/hospital|urgent|emergency|dentist|pharmacy|eye care/i.test(p.t) : p.t === sub;
        });
      }
      function spans(p, s) { var g = function (v) { return v === 'PK' ? -1 : v === 'KG' ? 0 : +v; }, a = g(p.lo), z = g(p.hi); return s === 'Elementary' ? a <= 4 : s === 'Middle' ? a <= 8 && z >= 7 : z >= 10; }
      function pill(t, v, avg) { return v == null ? '' : '<u class="' + (v >= avg + 3 ? 'up' : v <= avg - 3 ? 'dn' : '') + '">' + t + ' ' + v + '%</u>'; }
      function info(p) {
        if (kind !== 'school') return '<span>' + esc([p.t, p.a].filter(Boolean).join(' · ')) + '</span>';
        return '<span>' + esc([grades(p.lo, p.hi), p.st ? num(p.st) + ' students' : '', p.ra ? Math.round(p.ra) + ' per teacher' : '', p.ch ? 'Charter' : '', p.ty && !/^Regular/.test(p.ty) ? p.ty.replace(/ School$/, '') : ''].filter(Boolean).join(' · ')) + '</span>' +
          (ca && (p.ela != null || p.math != null) ? '<span class="sz-sc">' + pill('Reading', p.ela, d.state_ela) + pill('Math', p.math, d.state_math) + '</span>' : '');
      }
      function paint() {
        kb.innerHTML = KINDS.map(function (k) { var L = P[k[0]]; return '<button type="button" data-k="' + k[0] + '" aria-pressed="' + (k[0] === kind) + '"><span aria-hidden="true">' + k[1] + '</span>' + k[2] + '<small>' + (L ? (L.length > 99 ? '99+' : L.length >= 90 && k[0] === 'school' ? '90+' : L.length) : '…') + '</small></button>'; }).join('');
        sb.innerHTML = (SUBS[kind] || []).map(function (s) { return '<button type="button" data-s="' + s[0] + '" aria-pressed="' + (s[0] === sub) + '">' + s[1] + '</button>'; }).join('');
        var L = list();
        ol.innerHTML = !L ? '<li class="sz-e">Finding places nearby…</li>' : !L.length ? '<li class="sz-e">None found nearby.</li>' : L.slice(0, 80).map(function (p, i) {
          return '<li><button type="button" data-i="' + i + '"><b>' + esc(p.n) + '</b><em>' + mi(p.mi) + '</em>' + info(p) + '</button></li>'; }).join('');
        ol.scrollTop = 0; pins();
      }
      // the map shows schools, groceries, places to eat and coffee together; the list picked above is larger and on top
      function pins() {
        if (!ready || !map) return;
        pts = []; KINDS.forEach(function (k) {
          if (k[0] !== kind && !on[k[0]]) return;
          ((k[0] === kind ? list() : P[k[0]]) || []).slice(0, k[0] === kind ? 80 : 120).forEach(function (p) { pts.push([p, k[0], k[3]]); });
        });
        map.getSource('sz-p').setData({ type: 'FeatureCollection', features: pts.map(function (q, i) { return { type: 'Feature', geometry: { type: 'Point', coordinates: [q[0].lon, q[0].lat] }, properties: { i: i, n: q[0].n, k: q[1], c: q[2], s: q[1] === kind ? 1 : 0, r: q[1] === kind ? 0 : q[1] === 'school' ? 1 : 2 + q[0].mi } }; }) });
        key.innerHTML = KINDS.map(function (k) { return '<button type="button" data-m="' + k[0] + '" aria-pressed="' + (k[0] === kind || !!on[k[0]]) + '"' + (k[0] === kind ? ' disabled' : '') + '><i style="background:' + k[3] + '" aria-hidden="true">' + k[1] + '</i>' + k[2] + '</button>'; }).join('');
        if (pop) { pop.remove(); pop = null; }
      }
      function icon(k) {   // a round colored pin with the kind's picture
        var c = document.createElement('canvas'); c.width = c.height = 52; var g = c.getContext('2d');
        g.beginPath(); g.arc(26, 26, 23, 0, 7); g.fillStyle = k[3]; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
        g.beginPath(); g.arc(26, 26, 17, 0, 7); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
        g.font = '22px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#14284B'; g.fillText(k[1], 26, 28);
        return g.getImageData(0, 0, 52, 52);
      }
      function card(p, kind, fly) {
        if (!p || !map || !ready) return;
        var q = encodeURIComponent([p.n, p.a, d.state].filter(Boolean).join(', '));
        if (pop) pop.remove();
        pop = new maplibregl.Popup({ offset: 12, maxWidth: '290px' }).setLngLat([p.lon, p.lat]).setHTML('<div class="sz-pop"><b>' + esc(p.n) + '</b>' + esc([kind === 'school' ? grades(p.lo, p.hi) : p.t, mi(p.mi) + ' away'].filter(Boolean).join(' · ')) + (kind === 'school' && p.d ? '<br>' + esc(name[p.d] || (p.ch ? 'Charter school' : '')) : '') + (p.a ? '<br>' + esc(p.a) : '') + (p.p ? '<br>' + esc(p.p) : '') +
          '<br><a href="https://www.google.com/maps/search/?api=1&query=' + q + '" target="_blank" rel="noopener">Directions ↗</a>' + (kind === 'school' ? '<a href="https://www.greatschools.org/search/search.page?q=' + encodeURIComponent(p.n + ' ' + (d.state || '')) + '" target="_blank" rel="noopener nofollow">GreatSchools ↗</a>' : p.w ? '<a href="' + esc(p.w) + '" target="_blank" rel="noopener nofollow">Website ↗</a>' : '') + '</div>').addTo(map);
        if (fly) map.easeTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 13) });
      }
      kb.addEventListener('click', function (e) { var t = e.target.closest('[data-k]'); if (t) { kind = t.dataset.k; sub = ''; paint(); near(); kb.querySelector('[aria-pressed=true]').focus(); } });
      sb.addEventListener('click', function (e) { var t = e.target.closest('[data-s]'); if (t) { sub = t.dataset.s; paint(); sb.querySelector('[aria-pressed=true]').focus(); } });
      ol.addEventListener('click', function (e) { var t = e.target.closest('[data-i]'); if (t) card((list() || [])[+t.dataset.i], kind, true); });
      key.addEventListener('click', function (e) { var t = e.target.closest('[data-m]'); if (!t) return; var k = t.dataset.m; on[k] = !on[k]; pins(); key.querySelector('[data-m="' + k + '"]').focus(); });
      paint();

      // the ZIP's outline and the area where its places are
      function bounds(g) { var B = [180, 90, -180, -90]; (function w(a) { if (typeof a[0] === 'number') { B[0] = Math.min(B[0], a[0]); B[1] = Math.min(B[1], a[1]); B[2] = Math.max(B[2], a[0]); B[3] = Math.max(B[3], a[1]); } else a.forEach(w); })(g.coordinates); return B; }
      function view(bb, max) { var c = map.cameraForBounds(bb, { padding: x.mini ? 12 : 28, maxZoom: max }); if (c) map.easeTo({ center: c.center, zoom: c.zoom - (x.mini ? 0 : 0.5), duration: 500 }); }   // half a step further out than a tight fit
      function near() {   // schools show the whole ZIP; everything else shows what is closest
        if (!ready || !map) return;
        var L = (list() || []).slice(0, 25);
        if (kind === 'school' || !L.length) { var B = bounds(d.shape); view([[B[0], B[1]], [B[2], B[3]]], 13.5); return; }
        var bb = new maplibregl.LngLatBounds([d.lon, d.lat], [d.lon, d.lat]); L.forEach(function (p) { bb.extend([p.lon, p.lat]); }); view(bb, 14.5);
      }
      x.loadMapLibre().then(function () {
        if (!live()) return;
        var B = bounds(d.shape);
        map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/liberty', bounds: [[B[0], B[1]], [B[2], B[3]]], fitBoundsOptions: { padding: 60, maxZoom: 13 }, cooperativeGestures: !!x.mini, attributionControl: { compact: true } });
        var m = map; m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        m.on('load', function () {
          if (!live() || m !== map) return;
          var F = function (g, p) { return { type: 'Feature', geometry: g, properties: p || {} }; };
          m.addSource('sz-d', { type: 'geojson', data: { type: 'FeatureCollection', features: D.map(function (s) { return F(s.shape, { n: s.name, c: s.c, g: grades(s.lo, s.hi) }); }) } });
          m.addLayer({ id: 'sz-fill', type: 'fill', source: 'sz-d', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': D.length > 3 ? 0.13 : 0.09 } });
          m.addLayer({ id: 'sz-line', type: 'line', source: 'sz-d', paint: { 'line-color': ['get', 'c'], 'line-width': 2.5 } });
          m.addSource('sz-z', { type: 'geojson', data: F(d.shape) });
          m.addLayer({ id: 'sz-zip', type: 'line', source: 'sz-z', paint: { 'line-color': '#14284B', 'line-width': 2, 'line-dasharray': [2, 1.6] } });
          m.addSource('sz-p', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          KINDS.forEach(function (k) { m.addImage('sz-' + k[0], icon(k), { pixelRatio: 2 }); });
          m.addLayer({ id: 'sz-pin', type: 'circle', source: 'sz-p', layout: { 'circle-sort-key': ['get', 's'] }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 14, 6], 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2 } });
          m.addLayer({ id: 'sz-ico', type: 'symbol', source: 'sz-p', layout: { 'icon-image': ['concat', 'sz-', ['get', 'k']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['==', ['get', 's'], 1], 0.85, 0.65], 14, ['case', ['==', ['get', 's'], 1], 1.15, 0.95]], 'symbol-sort-key': ['get', 'r'], 'icon-padding': 0,
            'text-field': ['step', ['zoom'], '', 12.8, ['case', ['==', ['get', 's'], 1], ['get', 'n'], ''], 14.5, ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true }, paint: { 'text-color': '#14284B', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } });
          if (d.addr) new maplibregl.Marker({ color: '#C02626' }).setLngLat([d.lon, d.lat]).addTo(m);
          if (x.mini) { m.getCanvas().style.cursor = 'pointer'; m.getCanvas().title = 'Click for a larger view'; if (x.onMap) x.onMap(m); }
          m.on('click', function (e) {
            if (x.mini) { x.grow(); return; }      // the small map opens the large one
            var f = m.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['sz-ico', 'sz-pin'] })[0]; if (f) { var q0 = pts[+f.properties.i]; if (q0) card(q0[0], q0[1]); return; }
            var g = {}, L = m.queryRenderedFeatures(e.point, { layers: ['sz-fill'] }).filter(function (q) { return g[q.properties.n] ? false : (g[q.properties.n] = 1); }); if (!L.length) return;
            if (pop) pop.remove(); pop = new maplibregl.Popup({ maxWidth: '280px' }).setLngLat(e.lngLat).setHTML('<div class="sz-pop">' + L.map(function (q) { return '<b>' + esc(q.properties.n) + '</b>' + esc(q.properties.g); }).join('<br>') + '</div>').addTo(m);
          });
          if (!x.mini) ['sz-pin', 'sz-ico'].forEach(function (id) { m.on('mouseenter', id, function () { m.getCanvas().style.cursor = 'pointer'; }); m.on('mouseleave', id, function () { m.getCanvas().style.cursor = ''; }); });
          if (x.mini) { var at = box.querySelector('.maplibregl-ctrl-attrib'); if (at) { at.classList.remove('maplibregl-compact-show'); at.removeAttribute('open'); } }   // small map: the credit folds behind its i button
          ready = true; pins(); near();
        });
      }).catch(function () { if (live()) box.innerHTML = '<p class="sz-e">The map couldn’t load.</p>'; });

      // groceries, food, coffee and medical: our nationwide place lookup, one map tile at a time, closest tiles first
      var n = 16384, rad = d.lat * Math.PI / 180, tx = (d.lon + 180) / 360 * n, ty = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n, side = 24902 * Math.cos(rad) / n, seen = {}, all = [];
      function sweep(reach) {
        var R = Math.ceil(reach / side), need = [];
        for (var i = -R; i <= R; i++) for (var j = -R; j <= R; j++) { var X = Math.floor(tx) + i, Y = Math.floor(ty) + j, w = Math.hypot(X + 0.5 - tx, Y + 0.5 - ty); if (w * side <= reach + side && !seen[X + '/' + Y]) { seen[X + '/' + Y] = 1; need.push([X, Y, w]); } }
        need.sort(function (a, c) { return a[2] - c[2]; }); need = need.slice(0, 90);
        var bad = 0, next = function () {
          var t = need.shift(); if (!t || !live()) return Promise.resolve();
          return fetch(x.SB + '/functions/v1/map-places?x=' + t[0] + '&y=' + t[1]).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (r) { (r.items || []).forEach(function (v) { if (/drug delivery|pharmaceuticals?\b/i.test(v.n)) return; if (v.k === 'groc' || v.k === 'food' || v.k === 'health') all.push({ k: v.k, t: v.t, n: v.n, a: v.a, p: v.p, w: v.w, lat: v.lat, lon: v.lon, mi: miles(d.lat, d.lon, v.lat, v.lon) }); }); }).catch(function () { bad++; }).then(next);
        };
        return Promise.all([1, 2, 3, 4, 5, 6].map(next)).then(function () { return bad; });
      }
      function sortOut(done) {
        var by = function (f) { return all.filter(f).sort(function (a, c) { return a.mi - c.mi; }); }, cof = function (v) { return v.k === 'food' && /coffee|caf[eé]|tea (room|house)/i.test(v.t); };
        P.groc = by(function (v) { return v.k === 'groc'; }); P.coffee = by(cof); P.food = by(function (v) { return v.k === 'food' && !cof(v); }); P.med = by(function (v) { return v.k === 'health'; });
        if (!done) ['groc', 'coffee', 'food', 'med'].forEach(function (k) { if (!P[k].length) P[k] = null; });
        paint(); if (kind !== 'school') near();
      }
      sweep(2.5).then(function () {
        if (!live()) return; var thin = ['groc', 'food', 'health'].some(function (k) { return all.filter(function (v) { return v.k === k; }).length < 5; });
        sortOut(!thin); if (thin) return sweep(7).then(function () { if (live()) sortOut(true); });
      });
    }
  } };
})();

// localconnect.site/home-history: typical home values back to 1990 (Dec 30). Two read-only lookups on our own database:
// home_history_find (places by name or ZIP) and home_history (one place, its county and state). No paid searches, no AI.
// An address is used only here in the page, to read its ZIP: it is never sent or saved.
(function () {
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
  var $ = function (s) { return document.querySelector(s); }, INK = ['#1E7A45', '#D9822B', '#3E63C4'], NS = 'http://www.w3.org/2000/svg';
  var S = { d: null, real: false, on: [true, true, false], hits: [], at: -1 }, run = 0, look = 0, timer = 0;
  function rpc(fn, b) { return fetch(SB + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function usd(n) { return n >= 999500 ? '$' + (n / 1e6).toFixed(n >= 9995000 ? 1 : 2) + 'M' : '$' + Math.round(n / 1000) + 'k'; }
  function full(n) { return '$' + (Math.round(n / 1000) * 1000).toLocaleString('en-US'); }
  function name(p, short) { return p.kind === 'zip' ? (short ? 'ZIP ' + p.name : p.name + (p.label ? ', ' + p.label + ', ' + p.state : '')) : p.kind === 'state' || short ? p.name : p.name + ', ' + p.state; }
  function say(t, bad) { $('#hh-say').textContent = t || ''; $('#hh-say').className = bad ? 'bad' : ''; }
  function month(d) { return new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }

  // ---------- finding a place ----------
  // "123 Main St, Novato, CA 94947" -> 94947
  function term(q) { q = q.trim(); var m = q.match(/(?:^|[\s,])(\d{5})(?:-\d{4})?$/); return m && /[a-z]/i.test(q) ? m[1] : q; }
  // a street address without its ZIP stays in the page
  function street(q) { return /^\s*\d+\w?\s+\S/.test(q) && !/^\d{5}$/.test(term(q)); }
  function find(q) { if (street(q)) return Promise.resolve([]); return rpc('home_history_find', { q: term(q).slice(0, 60) }); }
  function shut() { $('#hh-hit').hidden = true; $('#hh-q').setAttribute('aria-expanded', 'false'); $('#hh-q').removeAttribute('aria-activedescendant'); S.at = -1; }
  function hits(L) {
    var u = $('#hh-hit'); u.textContent = ''; S.hits = L; S.at = -1;
    L.forEach(function (h, i) { var li = el('li', '', name(h)); li.id = 'hh-o' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false'); li.append(el('small', '', h.kind === 'zip' ? 'ZIP' : h.kind === 'city' ? h.county : h.kind === 'county' ? 'County' : 'State')); u.append(li); });
    if (!L.length) u.append(el('li', 'no', street($('#hh-q').value) ? 'Add the ZIP to the end of the address.' : 'No place by that name. Try a ZIP.'));
    u.hidden = false; $('#hh-q').setAttribute('aria-expanded', 'true');
  }
  function mark(i) { var L = $('#hh-hit').querySelectorAll('[role=option]'); if (!L.length) return; S.at = (i + L.length) % L.length; L.forEach(function (x, k) { x.setAttribute('aria-selected', String(k === S.at)); }); $('#hh-q').setAttribute('aria-activedescendant', 'hh-o' + S.at); }
  function pick(h) { clearTimeout(timer); look++; shut(); $('#hh-q').value = name(h); open(h.kind, h.id, true); }
  $('#hh-q').addEventListener('input', function () { clearTimeout(timer); var v = this.value, my = ++look; if (term(v).length < 2) return shut(); timer = setTimeout(function () { find(v).then(function (L) { if (my === look) hits(L); }).catch(function () {}); }, 220); });
  $('#hh-q').addEventListener('keydown', function (e) { if ($('#hh-hit').hidden) return; if (e.key === 'ArrowDown') { e.preventDefault(); mark(S.at + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); mark(S.at < 0 ? -1 : S.at - 1); } else if (e.key === 'Escape') shut(); });
  $('#hh-q').addEventListener('focus', function () { this.select(); });
  $('#hh-hit').addEventListener('mousedown', function (e) { e.preventDefault(); var li = e.target.closest('[role=option]'); if (li) pick(S.hits[+li.id.slice(4)]); });
  document.addEventListener('click', function (e) { if (!e.target.closest('#hh-f')) shut(); });
  $('#hh-f').addEventListener('submit', function (e) {
    e.preventDefault(); clearTimeout(timer); var v = $('#hh-q').value; if (S.at >= 0 && !$('#hh-hit').hidden) return pick(S.hits[S.at]); if (term(v).length < 2) return; var my = ++look;
    find(v).then(function (L) { if (my !== look) return; if (L.length) pick(L[0]); else hits(L); }).catch(function () { say('The search didn’t work. Try again in a minute.', true); });
  });

  // ---------- one place ----------
  function open(kind, id, push) {
    var my = ++run; $('#hh-out').classList.add('wait');
    rpc('home_history', { p_kind: kind, p_id: id }).then(function (d) {
      if (my !== run) return; $('#hh-out').classList.remove('wait'); if (!d) { say('We don’t have a history for that place. Try its county.', true); $('#hh-out').hidden = !S.d; return; }
      S.d = d; S.L = [d.place].concat(d.up); say(''); $('#hh-out').hidden = false; if (push) history.pushState(null, '', '?place=' + kind + ':' + encodeURIComponent(id)); document.title = name(d.place) + ' home values since 1990 · LocalConnect'; draw(); years();
    }).catch(function () { if (my === run) { $('#hh-out').classList.remove('wait'); say('The history didn’t load. Refresh the page to try again.', true); } });
  }
  function last() { return 1989 + S.d.place.v.length; }
  // value of a line in a year, in the dollars being shown
  function val(p, y) { var v = p.v[y - 1990], c = S.d.cpi; return v == null ? null : S.real ? v * c[c.length - 1] / c[Math.min(y - 1990, c.length - 1)] : v; }
  function start(p) { for (var i = 0; i < p.v.length; i++) if (p.v[i]) return 1990 + i; }

  function draw() {
    var p = S.d.place, y0 = start(p), a = p.v[y0 - 1990], now = p.latest, c = S.d.cpi, n = last() - y0, real = now / a * c[y0 - 1990] / c[c.length - 1];
    $('#hh-name').textContent = name(p); $('#hh-in').textContent = p.kind === 'zip' ? 'ZIP ' + p.name : name(p, true);
    $('#hh-lead').textContent = 'A typical home here is worth about ' + full(now) + '. In ' + y0 + ' it was about ' + full(a) + '.';
    // the deepest fall from a high, by yearly averages
    var hi = 0, hy = 0, best = null; for (var y = y0; y <= last(); y++) { var v = p.v[y - 1990]; if (!v) continue; if (v >= hi) { hi = v; hy = y; } else if (!best || v / hi < best.r) best = { r: v / hi, a: hy, b: y, top: hi }; }
    var back = null; if (best) for (y = best.b; y <= last() && !back; y++) if (p.v[y - 1990] >= best.top) back = y;
    var F = [['Now', usd(now), month(p.latest_month)], ['Since ' + y0, (now / a).toFixed(1) + ' times', (100 * (Math.pow(now / a, 1 / n) - 1)).toFixed(1) + '% a year'], ['After inflation', real >= 1 ? '+' + Math.round((real - 1) * 100) + '%' : '−' + Math.round((1 - real) * 100) + '%', 'since ' + y0],
      best && best.r < .97 ? ['Biggest drop', '−' + Math.round((1 - best.r) * 100) + '%', best.a + ' to ' + best.b + (back ? ', recovered by ' + back : ', not yet recovered')] : ['Biggest drop', 'Under 3%', 'by yearly averages']];
    $('#hh-facts').textContent = ''; F.forEach(function (f) { var d = el('div'), dd = el('dd', '', f[1]); dd.append(el('small', '', f[2])); d.append(el('dt', '', f[0]), dd); $('#hh-facts').append(d); });
    key(); chart(); table();
    var e = p.est_before, t = [];
    if (y0 < e) t.push((y0 === e - 1 ? 'The ' + y0 + ' value is' : 'Values for ' + y0 + ' to ' + (e - 1) + ' are') + ' estimated (dashed line).'); if (p.basis === 'wider area') t.push('This ZIP has no 1990s figures of its own, so those years follow its county.'); if (y0 > 1990) t.push('There isn’t enough data here before ' + y0 + '.'); t.push(last() + ' is the average so far.');
    $('#hh-note').textContent = t.join(' ');
  }
  function key() {
    var k = $('#hh-key'); k.textContent = ''; S.L.forEach(function (p, i) { var b = el(i ? 'button' : 'span'), s = el('i'); s.style.background = INK[i]; b.append(s, name(p, true)); if (i) { b.type = 'button'; b.setAttribute('aria-pressed', String(S.on[i])); b.onclick = function () { S.on[i] = !S.on[i]; key(); chart(); k.children[i].focus(); }; } k.append(b); });
    document.querySelectorAll('[data-real]').forEach(function (b) { b.setAttribute('aria-pressed', String((b.dataset.real === '1') === S.real)); });
  }
  function g(t, a, x) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; }
  function chart() {
    var box = $('#hh-chart'), W = Math.max(box.clientWidth, 280), small = W < 620, H = small ? 280 : 360, L = 52, R = small ? 14 : 116, T = 14, B = 30, a = 1990, z = last(), P = S.L.map(function (p, i) { return { p: p, i: i }; }).filter(function (o) { return S.on[o.i] || !o.i; });
    var mx = 0; P.forEach(function (o) { for (var y = a; y <= z; y++) mx = Math.max(mx, val(o.p, y) || 0); });
    var st = [25e3, 5e4, 1e5, 2e5, 25e4, 5e5, 1e6, 2e6, 5e6].filter(function (s) { return mx / s <= 5; })[0] || 1e7, top = Math.ceil(mx * 1.03 / st) * st, X = function (y) { return L + (y - a) / (z - a) * (W - L - R); }, Y = function (v) { return T + (1 - v / top) * (H - T - B); };
    var s = g('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, tabindex: 0, role: 'img', 'aria-label': 'Line chart of typical home values in ' + name(S.d.place) + ' from ' + start(S.d.place) + ' to ' + z + '. Use the left and right arrow keys to read each year, or open the table below.' });
    for (var v = 0; v <= top; v += st) { s.append(g('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: v ? '#E6EDE8' : '#B9C8BE' }), g('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, v ? '$' + (v >= 1e6 ? v / 1e6 + 'M' : v / 1e3 + 'k') : '$0')); }
    (small ? [1990, 2000, 2010, 2020] : [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]).forEach(function (y) { if (y <= z) s.append(g('text', { x: X(y), y: H - 8, 'text-anchor': 'middle' }, y)); });
    var ends = []; P.slice().reverse().forEach(function (o) {
      var e = o.p.est_before, d = ['', '']; for (var y = a; y <= z; y++) { var v = val(o.p, y); if (v == null) continue; var c = X(y).toFixed(1) + ' ' + Y(v).toFixed(1); if (y <= e) d[0] += (d[0] ? 'L' : 'M') + c; if (y >= e) d[1] += (d[1] ? 'L' : 'M') + c; }
      d.forEach(function (q, k) { if (q) s.append(g('path', { d: q, fill: 'none', stroke: INK[o.i], 'stroke-width': o.i ? 2 : 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': k ? 'none' : '2 6' })); });
      var w = val(o.p, z); if (w != null) { s.append(g('circle', { cx: X(z), cy: Y(w), r: 4, fill: INK[o.i], stroke: '#fff', 'stroke-width': 2 })); ends.push({ y: Y(w), t: usd(w), n: name(o.p, true) }); }
    });
    if (!small) { ends.sort(function (m, n) { return m.y - n.y; }); ends.forEach(function (e, i) { e.y = Math.max(e.y, T + 6, i ? ends[i - 1].y + 34 : 0); }); var over = ends.length ? ends[ends.length - 1].y - (H - B - 12) : 0; ends.forEach(function (e) { if (over > 0) e.y -= over; s.append(g('text', { x: X(z) + 10, y: e.y + 1, 'class': 'lb' }, e.t), g('text', { x: X(z) + 10, y: e.y + 16 }, e.n.length > 15 ? e.n.replace(/ County$/, '').slice(0, 15) : e.n)); }); }
    var hair = g('line', { y1: T, y2: H - B, stroke: '#8A9A90', visibility: 'hidden' }), dots = P.map(function (o) { return g('circle', { r: 5, fill: INK[o.i], stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }); }), tip = el('div', 'hh-tip'), cur = z; tip.hidden = true; s.append(hair); dots.forEach(function (d) { s.append(d); });
    function show(y) {
      cur = Math.max(a, Math.min(z, y)); hair.setAttribute('x1', X(cur)); hair.setAttribute('x2', X(cur)); hair.setAttribute('visibility', 'visible'); tip.textContent = ''; tip.append(el('b', '', cur + (cur === z ? ' so far' : '') + (cur < S.d.place.est_before ? ' (estimated)' : '')));
      P.forEach(function (o, i) { var v = val(o.p, cur), r = el('p'), k = el('i'); dots[i].setAttribute('visibility', v == null ? 'hidden' : 'visible'); if (v != null) { dots[i].setAttribute('cx', X(cur)); dots[i].setAttribute('cy', Y(v)); } k.style.background = INK[o.i]; r.append(k, el('strong', '', v == null ? 'No data' : usd(v)), el('span', '', name(o.p, true))); tip.append(r); });
      tip.hidden = false; var w = tip.offsetWidth, x = X(cur) + 14; tip.style.left = Math.max(0, x + w > W ? X(cur) - w - 14 : x) + 'px';
    }
    function hide() { tip.hidden = true; [hair].concat(dots).forEach(function (e) { e.setAttribute('visibility', 'hidden'); }); }
    function at(e) { var b = s.getBoundingClientRect(); show(Math.round(a + ((e.clientX - b.left) * W / b.width - L) / (W - L - R) * (z - a))); }
    s.addEventListener('pointermove', at); s.addEventListener('pointerdown', at); s.addEventListener('pointerleave', hide); s.addEventListener('focus', function () { if (s.matches(':focus-visible')) show(cur); }); s.addEventListener('blur', hide);
    s.addEventListener('keydown', function (e) { var k = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: a, End: z }[e.key]; if (k != null) { e.preventDefault(); show(k); } else if (e.key === 'Escape') hide(); });
    box.textContent = ''; box.append(s, tip);
  }
  function table() {
    var p = S.d.place, t = el('table'), h = el('thead'), b = el('tbody'), r = el('tr'), c = S.d.cpi; ['Year', 'Typical value', 'Change', 'In today’s dollars'].forEach(function (x) { var q = el('th', '', x); q.scope = 'col'; r.append(q); }); h.append(r);
    for (var y = last(); y >= 1990; y--) { var v = p.v[y - 1990], u = p.v[y - 1991]; if (!v) continue; r = el('tr'); var q = el('th', '', y + (y < p.est_before ? ' est.' : '')), d = u ? (v / u - 1) * 100 : null; q.scope = 'row'; r.append(q, el('td', '', full(v)), el('td', '', d == null ? '–' : (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + '%'), el('td', '', full(v * c[c.length - 1] / c[Math.min(y - 1990, c.length - 1)]))); b.append(r); }
    t.append(h, b); $('#hh-table').textContent = ''; $('#hh-table').append(t);
  }
  document.querySelectorAll('[data-real]').forEach(function (b) { b.addEventListener('click', function () { S.real = b.dataset.real === '1'; key(); chart(); }); });
  var wide = 0; new ResizeObserver(function () { var w = $('#hh-chart').clientWidth; if (S.d && w && w !== wide) { wide = w; chart(); } }).observe($('#hh-chart'));

  // ---------- one home ----------
  var F = $('#hh-h');
  function years() {
    var f = F.from.value, t = F.to.value, y0 = start(S.d.place), O = []; for (var y = last(); y >= y0; y--) O.push(y);
    [['from', f || '2010'], ['to', t || String(last())]].forEach(function (x) { var s = F[x[0]]; s.textContent = ''; O.forEach(function (y, i) { var o = el('option', '', i ? y : y + ' (now)'); o.value = y; s.append(o); }); s.value = O.indexOf(+x[1]) >= 0 ? x[1] : O[O.length - 1]; }); est();
  }
  function cash(i) { return +String(i.value).replace(/[^\d.]/g, '') || 0; }
  function est() {
    if (!S.d) return; var out = $('#hh-est'), p = S.d.place, m = cash(F.price), w = cash(F.work), a = +F.from.value, b = +F.to.value, at = function (y) { return y === last() ? p.latest : p.v[y - 1990]; }; out.textContent = ''; if (m < 1000) return;
    if (a === b) return out.append(el('p', '', 'Pick two different years.')); if (!at(a) || !at(b)) return out.append(el('p', '', 'There isn’t enough data here for those years.'));
    // remodeling: in San Francisco repeat sales, homes gained about 0.6% for each 1% of the price spent. Range: about two in three homes fell within 20%
    var base = b > a ? m : m * at(b) / at(a), r = m * at(b) / at(a) * Math.pow(1 + Math.min(w / base, 2), b > a ? .6 : -.6), q = el('p'); q.append(el('b', '', 'About ' + full(r))); out.append(q);
    out.append(el('p', '', 'Likely between ' + full(r * .8) + ' and ' + full(r * 1.2) + (b === last() ? ' now.' : ' in ' + b + '.') + ' In our test on San Francisco homes that sold twice, about two in three landed in a range this wide. Condition, layout and upgrades can push one home well outside it.'));
  }
  F.addEventListener('input', est); F.addEventListener('submit', function (e) { e.preventDefault(); est(); });
  ['price', 'work'].forEach(function (n) { F[n].addEventListener('blur', function () { var v = cash(this); this.value = v ? '$' + Math.round(v).toLocaleString('en-US') : ''; }); });

  function go() { var m = (new URLSearchParams(location.search).get('place') || 'state:California').match(/^(zip|city|county|state):([\w .'-]{1,40})$/); if (m) open(m[1], m[2]); else open('state', 'California'); }
  addEventListener('popstate', go); go();
})();

// Business lists: San Francisco food businesses that need a service, and their report cards, from public health inspections;
// and every licensed California contractor, from the state license board's free list.
// Private: the database answers signed-in admins only (admin_business_lists).
(function () {
  var $ = function (id) { return document.getElementById(id); }, db = window.__adminDb, app = $('app'); if (!db || !$('bl-body')) return;
  var S = { what: 'leads', trade: 'Pest control', repeat: false, sort: 'low', q: '', ctrade: '', county: '', show: 'good' }, lists = false, run = 0, loaded = false, timer = 0;
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function day(t) { return t ? new Date(String(t).slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; }
  function phone(p) { var d = String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : p || ''; }
  function say(t, bad) { $('bl-hint').textContent = t || ''; $('bl-hint').className = 'hint' + (bad ? ' error' : ''); }
  function ask(n) { return db.rpc('admin_business_lists', { p: S.what === 'contractors' ? { what: S.what, trade: S.ctrade, county: S.county, show: S.show, q: S.q, limit: n, lists: !lists } : { what: S.what, trade: S.trade, repeat: S.repeat, sort: S.sort, q: S.q, limit: n } }).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function who(r) { return '<b>' + esc(r.name) + '</b><span class="bl-s">' + esc(r.address) + '</span>' + (r.phone ? '<a class="bl-s" href="tel:' + esc(String(r.phone).replace(/[^\d+]/g, '')) + '">' + esc(phone(r.phone)) + '</a>' : '') + (/^https?:\/\//i.test(r.website || '') ? ' <a class="bl-s" href="' + esc(r.website) + '" target="_blank" rel="noopener noreferrer">Website ↗</a>' : ''); }
  function score(n) { return '<span class="bl-n ' + (n >= 85 ? 'g' : n >= 66 ? 'm' : 'r') + '">' + n + '</span>'; }
  var ABOUT = $('bl-about').textContent, MINE = 'Every licensed California contractor, from the state license board. Private to you. The score reflects years licensed, bond, workers’ comp and state discipline, not customer reviews.';
  function title(t) { t = String(t || ''); return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s\-\/&.(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }) : t; }
  function opts(id, all, L, v) { $(id).innerHTML = '<option value="">' + all + '</option>' + L.map(function (t) { return '<option value="' + esc(t[0]) + '"' + (t[0] === v ? ' selected' : '') + '>' + esc(t[0]) + ' (' + t[1].toLocaleString() + ')</option>'; }).join(''); }
  function drawCon(d) {
    if (d.trades && d.counties) { opts('bl-ctrade', 'All trades', d.trades, S.ctrade); opts('bl-county', 'All California', d.counties, S.county); lists = true; }
    var L = d.rows;
    $('bl-body').innerHTML = !L.length ? '<p class="muted">Nothing matches. Try another trade, county or a shorter name.</p>' : '<div class="table-wrap"><table><thead><tr><th>Contractor</th><th>Trade</th><th>Score</th><th>Why</th><th>Workers’ comp until</th></tr></thead><tbody>' + L.map(function (r) {
      return '<tr><td>' + who({ name: title(r.other_name || r.name), address: [title(r.city), r.zip].filter(Boolean).join(' '), phone: r.phone, website: r.website }) + '<span class="bl-s">License ' + esc(r.license) + '</span></td><td>' + esc((r.trades || []).join(', ')) + '</td><td>' + score(r.score) + '</td><td>' + esc((r.why || []).join(', ')) + '</td><td class="bl-w">' + (day(r.comp_until) || '–') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    say(d.total.toLocaleString() + (d.total === 1 ? ' contractor' : ' contractors') + (d.total > L.length ? ', showing the first ' + L.length + '. ' + (d.total > 10000 ? 'The spreadsheet holds the first 10,000, so pick a trade or county for a complete one.' : 'Download the spreadsheet for all of them.') : '.') + (d.updated ? ' State list of ' + day(d.updated) + '.' : ''));
    $('bl-csv').disabled = !L.length;
  }
  function draw(d) {
    if (S.what === 'contractors') return drawCon(d);
    if (d.trades) $('bl-trade').innerHTML = '<option value="">All services</option>' + d.trades.map(function (t) { return '<option value="' + esc(t[0]) + '"' + (t[0] === S.trade ? ' selected' : '') + '>' + esc(t[0]) + ' (' + t[1] + ')</option>'; }).join('');
    var L = d.rows, lead = S.what === 'leads';
    $('bl-body').innerHTML = !L.length ? '<p class="muted">Nothing matches. Try another service or a shorter name.</p>' : '<div class="table-wrap"><table><thead><tr><th>Business</th>' + (lead ? (S.trade ? '' : '<th>Service</th>') + '<th>What was found</th><th>Inspected</th><th>Score</th>' : '<th>Score</th><th>Direction</th><th>Latest inspection</th><th>Keeps coming back</th>') + '</tr></thead><tbody>' + L.map(function (r) {
      return '<tr><td>' + who(r) + '</td>' + (lead ? (S.trade ? '' : '<td>' + esc(r.trade) + '</td>') + '<td>' + esc(r.need) + (r.repeat_problem ? '<span class="bl-t">Found before</span>' : '') + '</td><td class="bl-w">' + day(r.seen_on) + '</td><td>' + score(r.score) + '</td>'
        : '<td>' + score(r.score) + '<span class="bl-s">better than ' + r.better_than + '%</span><span class="bl-s">' + esc(r.confidence) + ' confidence</span></td><td>' + esc(r.direction) + '</td><td>' + (r.last_status === 'Pass' ? 'Passed' : r.last_status === 'Closure' ? '<b class="error">Closed</b>' : '<b>Conditional pass</b>') + ', ' + day(r.last_seen) + '<span class="bl-s">' + esc((r.last_problems || []).join(', ') || 'no listed problems') + '</span></td><td>' + esc((r.repeat_problems || []).join(', ') || '–') + '</td>') + '</tr>';
    }).join('') + '</tbody></table></div>';
    say(d.total.toLocaleString() + (d.total === 1 ? ' business' : lead && !S.trade ? ' entries' : ' businesses') + (d.total > L.length ? ', showing the first ' + L.length + '. Download the spreadsheet for all of them.' : '.') + (d.updated ? ' Updated ' + day(d.updated) + '.' : ''));
    $('bl-csv').disabled = !L.length;
  }
  function load() {
    var my = ++run; loaded = true; say('Loading…');
    document.querySelectorAll('[data-bl]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.bl === S.what)); });
    $('bl-lead').hidden = S.what !== 'leads'; $('bl-card').hidden = S.what !== 'cards'; $('bl-con').hidden = S.what !== 'contractors'; $('bl-about').textContent = S.what === 'contractors' ? MINE : ABOUT; $('bl-q').placeholder = S.what === 'contractors' ? 'Name, city or license number' : 'Name or street';
    ask(100).then(function (d) { if (my === run) draw(d); }).catch(function () { if (my === run) { $('bl-body').innerHTML = ''; say('The list didn’t load. Try again in a minute.', true); } });
  }
  function cell(v, raw) { v = Array.isArray(v) ? v.join(', ') : v === true ? 'yes' : v === false ? '' : v == null ? '' : String(v); if (!raw && /^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  function csv() {
    var b = $('bl-csv'); b.disabled = true; b.textContent = 'Preparing…';
    ask(10000).then(function (d) {
      var C = S.what === 'contractors' ? [['license', 'License'], ['name', 'Contractor'], ['other_name', 'Also known as'], ['trades', 'Trades'], ['city', 'City'], ['zip', 'ZIP'], ['county', 'County'], ['phone', 'Phone'], ['website', 'Website'], ['score', 'Score'], ['why', 'Why'], ['issued', 'Licensed since'], ['comp_until', 'Workers comp until']] : S.what === 'leads' ? [['trade', 'Service'], ['name', 'Business'], ['address', 'Address'], ['phone', 'Phone'], ['website', 'Website'], ['need', 'What was found'], ['repeat_problem', 'Found before'], ['seen_on', 'Inspected'], ['score', 'Score']]
        : [['name', 'Business'], ['address', 'Address'], ['phone', 'Phone'], ['website', 'Website'], ['score', 'Score'], ['better_than', 'Better than %'], ['confidence', 'Confidence'], ['direction', 'Direction'], ['inspections', 'Inspections'], ['last_seen', 'Latest inspection'], ['last_status', 'Result'], ['last_problems', 'Problems'], ['repeat_problems', 'Keeps coming back'], ['last_closed', 'Last closed'], ['new_owner', 'New owner since']];
      var t = '\ufeff' + [C.map(function (c) { return cell(c[1]); }).join(',')].concat(d.rows.map(function (r) { return C.map(function (c) { return c[0] === 'phone' ? cell(phone(r.phone), true) : cell(r[c[0]]); }).join(','); })).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = (S.what === 'contractors' ? ['contractors', S.show, S.ctrade, S.county].filter(Boolean).join('-') : S.what === 'leads' ? 'needs-' + (S.trade || 'any service') : 'report-cards').toLowerCase().replace(/[^a-z]+/g, '-') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }).catch(function () { say('The download didn’t work. Try again in a minute.', true); }).then(function () { b.disabled = false; b.textContent = 'Download spreadsheet'; });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-bl]'); if (b) { S.what = b.dataset.bl; load(); } });
  $('bl-csv').addEventListener('click', csv);
  $('bl-trade').addEventListener('change', function () { S.trade = this.value; load(); });
  $('bl-repeat').addEventListener('change', function () { S.repeat = this.checked; load(); });
  $('bl-sort').addEventListener('change', function () { S.sort = this.value; load(); });
  [['bl-ctrade', 'ctrade'], ['bl-county', 'county'], ['bl-show', 'show']].forEach(function (x) { $(x[0]).addEventListener('change', function () { S[x[1]] = this.value; load(); }); });
  $('bl-q').addEventListener('input', function () { clearTimeout(timer); S.q = this.value.trim(); timer = setTimeout(load, 300); });
  function ready() { if (!app.hidden && !loaded) load(); if (app.hidden && loaded) { loaded = false; run++; $('bl-body').innerHTML = ''; say(''); } }
  new MutationObserver(ready).observe(app, { attributes: true, attributeFilter: ['hidden'] }); ready();
})();

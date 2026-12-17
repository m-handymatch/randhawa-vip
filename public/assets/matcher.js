/* Neighborhood Matcher (prototype, Dec 17): ranks California ZIP areas (ZCTAs) whose median home value fits a
   buyer's budget, by calling public.match_neighborhoods() in the DEVELOPMENT Supabase project (localconnect-dev).
   Page: /neighborhood-matcher.html (not linked from the site, noindex).
   The key below is that project's publishable key, which is meant to be visible in browsers; it can only do
   what the database allows the public role to do. Never put a service-role key in this file. */
(function () {
  'use strict';

  var CONFIG = Object.assign({
    url: 'https://avdzjoolnxqqvpanwmck.supabase.co',
    key: 'sb_publishable_JoYrmQKO5y_Hst_Wn2Fshg_H7dl6qvX'
  }, window.MATCHER_CONFIG || {});

  // The function's own defaults (see match_neighborhoods); the budget has none.
  var DEFAULTS = { broadband: 80, ownership: 70, vacancy: 5, w_aff: 40, w_bb: 25, w_own: 20, w_vac: 15, limit: '10' };
  var MAX_BUDGET = 100000000;
  var SCORES = [
    ['affordability_score', 'Affordability'],
    ['broadband_score', 'Broadband'],
    ['ownership_score', 'Owner-occupied'],
    ['vacancy_score', 'Low vacancy']
  ];

  var $ = function (id) { return document.getElementById(id); };
  var form = $('nm-form'), statusEl = $('nm-status'), list = $('nm-list'), go = $('nm-go');
  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  var db = null, requestNo = 0, lastQuery = null;

  try {
    if (window.supabase && CONFIG.url && CONFIG.key) db = window.supabase.createClient(CONFIG.url, CONFIG.key, { auth: { persistSession: false } });
  } catch (e) { db = null; }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : null; }
  // Match scores arrive rounded to 2 decimals; the four part scores read best as whole numbers.
  function fmtMatch(v) { var n = num(v); return n == null ? '–' : String(Math.round(n * 100) / 100); }
  function fmtScore(v) { var n = num(v); return n == null ? '–' : String(Math.round(n)); }
  // "1000000", "1,000,000", "$1.2M" and "850k" all work.
  function parseBudget(s) {
    var m = String(s || '').replace(/[\s$,]/g, '').match(/^(\d+(?:\.\d+)?)([kKmM]?)$/);
    if (!m) return null;
    var n = Number(m[1]) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] || 1);
    return isFinite(n) ? Math.round(n) : null;
  }
  function titleCase(s) { return String(s || '').toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }); }
  function zctaOf(row) { return String(row.zcta || '').trim(); }

  // ---------- form ----------
  var RANGES = [
    ['nm-broadband', 'broadband', function (v) { return v + '%'; }],
    ['nm-ownership', 'ownership', function (v) { return v + '%'; }],
    ['nm-vacancy', 'vacancy', function (v) { return v + '%'; }],
    ['nm-w-aff', 'w_aff'], ['nm-w-bb', 'w_bb'], ['nm-w-own', 'w_own'], ['nm-w-vac', 'w_vac']
  ];
  function weights() { return ['w_aff', 'w_bb', 'w_own', 'w_vac'].map(function (k) { return Number(form[k].value); }); }
  function refreshOutputs() {
    var w = weights(), total = w.reduce(function (a, b) { return a + b; }, 0);
    RANGES.forEach(function (r) {
      var input = $(r[0]), out = $(r[0] + '-out'), v = Number(input.value);
      if (r[2]) out.textContent = r[2](v);
      else out.textContent = total > 0 ? Math.round(v / total * 100) + '%' : '0%';
      input.style.setProperty('--nm-fill', ((v - input.min) / (input.max - input.min) * 100) + '%');
    });
    $('nm-weight-err').textContent = total > 0 ? '' : 'Give at least one item some weight.';
  }
  function setDefaults() {
    RANGES.forEach(function (r) { $(r[0]).value = DEFAULTS[r[1]]; });
    form.limit.value = DEFAULTS.limit;
    refreshOutputs();
  }
  function showBudgetError(msg) {
    $('nm-budget-err').textContent = msg || '';
    form.budget.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  form.budget.addEventListener('blur', function () {
    var b = parseBudget(form.budget.value);
    if (b) form.budget.value = b.toLocaleString('en-US');
  });
  form.budget.addEventListener('input', function () { showBudgetError(''); });
  [].forEach.call(document.querySelectorAll('.nm-chip[data-budget]'), function (c) {
    c.addEventListener('click', function () {
      form.budget.value = Number(c.dataset.budget).toLocaleString('en-US');
      showBudgetError('');
      search();
    });
  });
  RANGES.forEach(function (r) { $(r[0]).addEventListener('input', refreshOutputs); });
  $('nm-reset').addEventListener('click', function () {
    setDefaults();
    showBudgetError('');
    form.budget.focus();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); search(); });

  // ---------- search ----------
  function readQuery() {
    var budget = parseBudget(form.budget.value);
    if (!budget || budget <= 0) { showBudgetError('Enter your budget in dollars, for example 1,000,000 or 1.2M.'); form.budget.focus(); return null; }
    if (budget > MAX_BUDGET) { showBudgetError('Enter a budget under $100 million.'); form.budget.focus(); return null; }
    var w = weights();
    if (w.reduce(function (a, b) { return a + b; }, 0) <= 0) { refreshOutputs(); $('nm-w-aff').focus(); return null; }
    showBudgetError('');
    return {
      p_budget: budget,
      p_broadband_target: Number(form.broadband.value),
      p_ownership_target: Number(form.ownership.value),
      p_vacancy_target: Number(form.vacancy.value),
      p_affordability_weight: w[0],
      p_broadband_weight: w[1],
      p_ownership_weight: w[2],
      p_vacancy_weight: w[3],
      p_limit: Math.min(68, Math.max(1, parseInt(form.limit.value, 10) || 10))
    };
  }

  function search() {
    var q = readQuery();
    if (!q) return;
    lastQuery = q;
    run(q);
  }

  function run(q) {
    var mine = ++requestNo;
    showLoading(q);
    if (!db) { showError('The page could not connect to the database. Check your connection and reload.', null); return; }
    db.rpc('match_neighborhoods', q).then(function (r) {
      if (mine !== requestNo) return;            // a newer search has started
      if (r.error) { showError('We couldn’t get matches right now.', r.error); return; }
      var rows = Array.isArray(r.data) ? r.data : [];
      if (!rows.length) { showEmpty(q); return; }
      showResults(q, rows, {});
      addTowns(rows, mine, q);
    }, function (err) {
      if (mine !== requestNo) return;
      showError('We couldn’t reach the database. Check your connection and try again.', err);
    });
  }

  // Town names for each ZIP area, from the public zip_zcta table. Optional: results stand without them.
  function addTowns(rows, mine, q) {
    var zctas = rows.map(zctaOf).filter(Boolean);
    if (!zctas.length || !db.from) return;
    Promise.resolve().then(function () {
      return db.from('zip_zcta').select('zcta, city').in('zcta', zctas);
    }).then(function (r) {
      if (mine !== requestNo || !r || r.error || !Array.isArray(r.data)) return;
      var towns = {};
      r.data.forEach(function (x) {
        var z = String(x.zcta || ''), c = titleCase(x.city);
        if (!z || !c) return;
        towns[z] = towns[z] || [];
        if (towns[z].indexOf(c) < 0) towns[z].push(c);
      });
      showResults(q, rows, towns);
    }, function () { /* town names are optional */ });
  }

  // ---------- states ----------
  function busy(on) {
    go.disabled = on;
    go.textContent = on ? 'Finding matches…' : 'Find neighborhoods';
    list.setAttribute('aria-busy', on ? 'true' : 'false');
  }
  function showLoading() {
    busy(true);
    statusEl.className = 'nm-status is-loading';
    statusEl.textContent = 'Finding neighborhoods…';
    list.textContent = '';
    for (var i = 0; i < 3; i++) list.appendChild(el('li', 'nm-card nm-skeleton'));
  }
  function showError(msg, err) {
    busy(false);
    list.textContent = '';
    statusEl.className = 'nm-status is-error';
    statusEl.textContent = '';
    statusEl.appendChild(el('p', 'nm-status-title', msg));
    var detail = err && (err.message || err.details || err.hint);
    if (detail) statusEl.appendChild(el('p', 'nm-status-detail', 'Details: ' + String(detail).slice(0, 200)));
    var retry = el('button', 'btn btn-small btn-quiet', 'Try again');
    retry.type = 'button';
    retry.addEventListener('click', function () { if (lastQuery) run(lastQuery); });
    statusEl.appendChild(retry);
  }
  function showEmpty(q) {
    busy(false);
    list.textContent = '';
    statusEl.className = 'nm-status is-empty';
    statusEl.textContent = '';
    statusEl.appendChild(el('p', 'nm-status-title', 'No ZIP areas have a median home value at or under ' + money.format(q.p_budget) + '.'));
    statusEl.appendChild(el('p', 'nm-status-detail', 'Try a higher budget. Areas missing any of the four figures are also left out.'));
  }
  function showResults(q, rows, towns) {
    busy(false);
    statusEl.className = 'nm-status is-done';
    statusEl.textContent = '';
    var head = el('p', 'nm-status-title');
    head.appendChild(document.createTextNode(rows.length + (rows.length === 1 ? ' neighborhood' : ' neighborhoods') + ' for a budget of '));
    head.appendChild(el('b', null, money.format(q.p_budget)));
    statusEl.appendChild(head);
    statusEl.appendChild(el('p', 'nm-status-detail', 'Ranked by match score. ZIP areas with a median home value above your budget are not shown.'));

    list.textContent = '';
    rows.forEach(function (row, i) { list.appendChild(card(row, i, q, towns[zctaOf(row)] || [])); });
  }

  function card(row, i, q, townNames) {
    var li = el('li', 'nm-card');
    var rank = num(row.rank) || (i + 1);
    var zcta = zctaOf(row);
    var head = el('div', 'nm-card-head');
    head.appendChild(el('span', 'nm-rank', '#' + rank));
    var who = el('div', 'nm-who');
    var name = String(row.name || '').replace(/^ZCTA5\s*/i, '').trim();
    who.appendChild(el('h3', null, 'ZIP ' + (zcta || name || '—')));
    if (townNames.length) who.appendChild(el('p', 'nm-towns', townNames.slice(0, 3).join(' · ')));
    head.appendChild(who);

    var match = num(row.match_score);
    var ring = el('div', 'nm-match');
    ring.style.setProperty('--nm-pct', Math.max(0, Math.min(100, match || 0)) + '%');
    ring.setAttribute('role', 'img');
    ring.setAttribute('aria-label', 'Match score ' + fmtMatch(match) + ' out of 100');
    ring.appendChild(el('span', 'nm-match-num', fmtMatch(match)));
    ring.appendChild(el('span', 'nm-match-lbl', 'match'));
    head.appendChild(ring);
    li.appendChild(head);

    var value = num(row.median_home_value);
    var v = el('p', 'nm-value');
    v.appendChild(document.createTextNode('Median home value '));
    v.appendChild(el('b', null, value == null ? 'not available' : money.format(value)));
    if (value != null && q.p_budget >= value) v.appendChild(el('span', 'nm-under', money.format(q.p_budget - value) + ' under your budget'));
    li.appendChild(v);

    var dl = el('dl', 'nm-bars');
    SCORES.forEach(function (s) {
      var n = num(row[s[0]]);
      var item = el('div', 'nm-bar');
      item.appendChild(el('dt', null, s[1]));
      var dd = el('dd');
      var track = el('span', 'nm-track'); track.setAttribute('aria-hidden', 'true');
      var fill = el('span', 'nm-fill'); fill.style.width = Math.max(0, Math.min(100, n || 0)) + '%';
      track.appendChild(fill);
      dd.appendChild(track);
      dd.appendChild(el('span', 'nm-bar-num', fmtScore(n)));
      item.appendChild(dd);
      dl.appendChild(item);
    });
    li.appendChild(dl);
    return li;
  }

  setDefaults();
  statusEl.className = 'nm-status is-idle';
  statusEl.textContent = 'Enter a budget to see matching neighborhoods.';
})();

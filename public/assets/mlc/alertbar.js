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

  // Dec 26: utility alerts: power outages within 8 miles (Cal OES statewide feed from the utilities' own outage maps; California)
  var PWU = { PGE: 'PG&E', SCE: 'Southern California Edison', SDGE: 'SDG&E', SMUD: 'SMUD', LADWP: 'LADWP' };
  function pwName(u) { return PWU[String(u || '').toUpperCase()] || String(u || 'Utility'); }
  function pwCause(c) { c = String(c || '').toLowerCase(); return c ? c.replace(/\bemerg\b/, 'emergency').replace(/^./, function (m) { return m.toUpperCase(); }) : ''; }
  function pwTitle(o) { return '⚡ ' + (o.planned ? 'Planned power shutoff' : 'Power outage') + ' · ' + o.n.toLocaleString('en-US') + (o.n === 1 ? ' customer' : ' customers'); }
  function powerItem(o) {
    return '<li class="ab-item"><div class="ab-it"><b>' + esc(pwTitle(o)) + '</b><time>' + esc(when(o.start)) + '</time></div>' +
      '<p>' + esc([o.d.toFixed(1) + ' miles away', pwCause(o.cause), o.eta ? 'estimated back on ' + ends(o.eta) : 'no restore estimate yet'].filter(Boolean).join(' · ')) + '</p>' +
      '<p class="ab-meta">' + esc(pwName(o.u)) + (o.u === 'PGE' ? ' · <a href="https://pgealerts.alerts.pge.com/outagecenter/" target="_blank" rel="noopener">Outage center</a>' : '') + '</p></li>';
  }
  function localPower() { var p = data.power; return p && p.list ? p.list : []; }
  function tP(o) { return { t: pwTitle(o), s: pwName(o.u) + ' · ' + o.d.toFixed(1) + ' mi away' + (o.eta ? ' · back ' + short(o.eta) : ''), sev: o.n >= 500 ? 'red' : 'amber' }; }

  // ---------- Dec 29: one list per box: most serious first, then newest; each row opens with its arrow ----------
  // The weather service's "expires" is when the message lapses, not when the danger ends: that is in the headline ("until December 30 at 1:00AM PST")
  function endOf(x) {
    var m = /until ([A-Z][a-z]+) (\d{1,2}) at (\d{1,2}):?(\d\d)? ?([AP]M)/.exec(x.headline || ''), s = new Date(x.sent), off = /([+-]\d\d):?(\d\d)$/.exec(x.sent || '');
    if (!m || isNaN(s)) return null;
    var y = s.getFullYear(); if (/^Jan/.test(m[1]) && s.getMonth() === 11) y++;
    var d = new Date(m[1] + ' ' + m[2] + ', ' + y + ' ' + m[3] + ':' + (m[4] || '00') + ' ' + m[5] + (off ? ' GMT' + off[1] + off[2] : ''));
    return isNaN(d) ? null : d;
  }
  function endTxt(x) {
    var e = endOf(x); if (!e) return '';
    var days = Math.round((new Date(e).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5), t = e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
    return 'until ' + (days <= 0 ? t + ' today' : days === 1 ? t + ' tomorrow' : e.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' + t);
  }
  function lvl(x) {
    var t = x.title || '';
    if (x.level) return x.level === 'Red' ? 'red' : 'amber';
    if (/warning|emergency|evacuat|amber alert|abduct|shelter|tsunami/i.test(t) || x.severity === 'Extreme') return 'red';
    if (/watch|advisory|red flag/i.test(t) || /Severe|Moderate/.test(x.severity || '')) return 'amber';
    return 'blue';
  }
  function T0(v) { var n = new Date(v).getTime(); return isNaN(n) ? 0 : n; }
  function para(v) { return v ? '<p>' + esc(v) + '</p>' : ''; }
  // weather service text: undo its fixed line breaks, turn "* WHAT..." into labels, and end a cut-off text at its last full sentence
  function clean(v) {
    v = String(v || '').replace(/\r/g, '').trim(); if (!v) return '';
    if (!/[.!?)"”]$/.test(v)) { var i = Math.max(v.lastIndexOf('. '), v.lastIndexOf('.\n')); v = i > 60 ? v.slice(0, i + 1) + ' …' : v + '…'; }
    return v.replace(/([^\n])\n(?!\n|\s*[*•-] )/g, '$1 ').replace(/[ \t]+/g, ' ');
  }
  function textP(v, lead) {
    return clean(v).split(/\n+/).filter(function (l) { return l.trim() && l.trim() !== '…'; }).map(function (l, i) {
      var m = /^\s*\* ?([A-Z][A-Z \/]{2,30})\.{2,3} ?([\s\S]*)$/.exec(l), L = m ? m[1].charAt(0) + m[1].slice(1).toLowerCase() : '';
      return '<p>' + (i === 0 && lead ? '<b>' + lead + '</b> ' : '') + (m ? '<b>' + esc(L) + ':</b> ' + esc(m[2]) : esc(l.trim())) + '</p>';
    }).join('');
  }
  function metaP(L) { L = L.filter(Boolean); return L.length ? '<p class="ab-meta">' + L.join(' · ') + '</p>' : ''; }
  function lnk(u, t) { u = safeLink(u); return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + t + '</a>' : ''; }
  function rowA(x) {
    var e = endOf(x); if (e && e < Date.now()) return null;        // over
    return { lv: lvl(x), at: T0(x.sent), t: x.title, s: endTxt(x) || (x.mi != null ? Math.round(x.mi) + ' miles away' : x.statewide ? 'statewide' : x.by || ''), key: x.title + '|' + (x.headline || x.sent),
      h: textP(x.instruction, 'What to do:') + textP(x.text || (x.headline !== x.title ? x.headline : '')) + metaP([esc(x.area || ''), x.statewide ? 'statewide' : '']) + metaP([esc(x.by || ''), lnk(x.link, 'Full alert')]) };
  }
  function rowFireA(x) { var r = rowA(x); if (r && lvl(x) !== 'red') { r.lv = x.mi != null && x.mi <= 10 ? 'red' : x.mi == null || x.mi <= 30 ? 'amber' : 'blue'; } return r; }
  function rowG(x) {
    var w = x.areas || x.states || [];
    return { lv: lvl(x), at: T0(x.sent), t: x.title, s: x.n + (x.n === 1 ? ' alert' : ' alerts') + (w.length ? ' · ' + trim(w, 3, ', ') : ''), key: 'g' + x.title, h: para(x.example) + metaP([esc(w.join(', '))]) };
  }
  function rowF(f) { return { lv: 'amber', at: T0(f.from), t: '🔥 ' + f.name, s: tF(f).s, key: 'f' + f.name, h: metaP([f.from ? 'Started ' + esc(when(f.from)) : '', 'National Interagency Fire Center']) }; }
  function rowQ(q) {
    if (Date.now() - T0(q.time) > 3 * 864e5 && q.mag < 6) return null;
    return { lv: sevQ(q), at: T0(q.time), t: 'M' + Number(q.mag).toFixed(1) + ' earthquake', s: (q.mi != null ? q.mi + ' miles away · ' : '') + (q.place || ''), key: 'q' + q.time,
      h: metaP([esc(ends(q.time)), tsu(q) ? '<a href="https://www.tsunami.gov/" target="_blank" rel="noopener">Tsunami notice</a>' : '', lnk(q.link, 'USGS details')]) };
  }
  function rowD(e) { var t = tD(e); return { lv: e.level === 'Red' ? 'red' : 'amber', at: T0(e.updated || e.from), t: t.t, s: e.name || e.detail || '', key: 'd' + t.t + (e.name || ''), h: para(e.name) + metaP([esc(e.detail || ''), lnk(e.link, 'Report')]) }; }
  function rowPower() {
    var L = localPower(); if (!L.length) return null;
    var tot = L.reduce(function (t, o) { return t + o.n; }, 0), at = Math.max.apply(null, L.map(function (o) { return T0(o.start); }));
    return { lv: tot >= 100 ? 'amber' : 'blue', at: at, t: '⚡ ' + (L.length === 1 ? 'Power outage' : L.length + ' power outages'), s: tot.toLocaleString('en-US') + (tot === 1 ? ' customer' : ' customers') + ' · nearest ' + Math.min.apply(null, L.map(function (o) { return o.d; })).toFixed(1) + ' mi', key: 'power',
      h: '<ul>' + L.slice(0, 8).map(powerItem).join('') + '</ul>' + (L.length > 8 ? '<p class="ab-meta">+' + (L.length - 8) + ' smaller ones, all on the map under Closures.</p>' : '') };
  }
  // wildlife: only the last 7 days and close by (big cats and bears 15 miles, the rest 8), one row per animal
  function rowsWild() {
    var by = {};
    localWild().forEach(function (o) { if (!o.day || Date.now() - new Date(o.day + 'T12:00:00') > 7.5 * 864e5 || o.d > (o.k[2] ? 15 : 8)) return; (by[o.k[1]] = by[o.k[1]] || []).push(o); });
    return Object.keys(by).map(function (k) {
      var L = by[k].sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : a.d - b.d; }), n = Math.min.apply(null, L.map(function (o) { return o.d; }));
      return { lv: L[0].k[2] && n <= 5 ? 'amber' : 'blue', at: new Date(L[0].day + 'T12:00:00').getTime(), day: 1, t: L[0].k[0] + ' ' + k + ' seen', s: (n < 1 ? 'under a mile' : Math.round(n) + (Math.round(n) === 1 ? ' mile' : ' miles')) + ' away' + (L.length > 1 ? ' · ' + L.length + ' sightings this week' : ''), key: 'w' + k,
        h: '<ul>' + L.slice(0, 5).map(wildItem).join('') + '</ul><p class="ab-meta">Posted by people on iNaturalist. Keep pets close and give wild animals space.</p>' };
    });
  }
  function rowPolice() {
    var p = data.police; if (!p || !p.supported || !p.total) return null;
    return { lv: 'blue', at: new Date(p.day + 'T12:00:00').getTime(), day: 1, t: '🚓 Police activity', s: Number(p.total).toLocaleString('en-US') + ' calls', key: 'police', h: policeBlock().replace(/^<h3>[\s\S]*?<\/h3>/, '') };
  }
  function rows(k, d) {
    var R = [], add = function (L, f) { (L || []).forEach(function (x) { R.push(f(x)); }); }, A = d.alerts || {}, U = d.us || {}, W = d.world || {};
    if (k === 'local') { ['weather', 'advisories', 'county', 'city', 'crime'].forEach(function (s) { add(A[s], rowA); }); add(A.fire, rowFireA); R.push(rowPower()); R = R.concat(rowsWild()); add(localQuakes(), rowQ); R.push(rowPolice()); }
    else if (k === 'county') { add(d.warnings, rowA); add(d.emergency, rowA); add(d.advisories, rowA); add(d.fires, rowF); add(d.quakes, rowQ); }
    else if (k === 'state') { add(d.weather, rowG); add(d.fires, rowF); add(d.quakes, rowQ); }
    else { add(U.weather, rowG); add(U.disasters, rowD); add(U.fires, rowF); add(U.quakes, rowQ); add(W.disasters, rowD); add(W.quakes, rowQ); }
    // small quakes share one row
    var small = R.filter(function (r) { return r && r.lv === 'blue' && r.key.charAt(0) === 'q'; });
    if (small.length > 1) {
      var LQ = (k === 'local' ? localQuakes() : d.quakes || []).filter(function (q) { return small.some(function (r) { return r.key === 'q' + q.time; }); }).sort(function (a, b) { return b.mag - a.mag; });
      R = R.filter(function (r) { return small.indexOf(r) < 0; });
      R.push({ lv: 'blue', at: Math.max.apply(null, small.map(function (r) { return r.at; })), t: small.length + ' small earthquakes', s: 'largest M' + Number(LQ[0].mag).toFixed(1) + (LQ[0].mi != null ? ' · ' + LQ[0].mi + ' miles away' : '') + ' · last 3 days', key: 'quakes', h: '<ul>' + LQ.map(quakeItem).join('') + '</ul>' });
    }
    var seen = {}, rank = { red: 0, amber: 1, blue: 2 };
    return R.filter(function (r) { if (!r || seen[r.key]) return false; seen[r.key] = 1; return true; }).sort(function (a, b) { return rank[a.lv] - rank[b.lv] || b.at - a.at; });
  }
  var SORT = 'level'; try { if (localStorage.getItem('mlc-ab-sort') === 'new') SORT = 'new'; } catch (e) { /* storage off */ }
  var LV = [['red', 'Warnings'], ['amber', 'Watches & advisories'], ['blue', 'Good to know']];
  var CHEV = '<svg class="ab-ch" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  function rowHTML(r) {
    var t = !r.at ? '' : r.day ? new Date(r.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : when(r.at);
    return '<li><details class="ab-row ' + r.lv + '"><summary><i class="ab-dot" aria-hidden="true"></i><span class="ab-rt"><b>' + esc(r.t) + '</b><small>' + esc(r.s || '') + '</small></span><time>' + esc(t) + '</time>' + CHEV + '</summary><div class="ab-more">' + (r.h || '') + '</div></details></li>';
  }
  function listBody(k, d) {
    var R = rows(k, d); if (!R.length) return '<p class="ab-load">✅ All clear. Nothing active right now.</p>';
    var bar2 = '<div class="ab-sort" role="group" aria-label="Sort alerts"><button type="button" data-ab-sort="level" aria-pressed="' + (SORT === 'level') + '">Most serious</button><button type="button" data-ab-sort="new" aria-pressed="' + (SORT === 'new') + '">Newest</button></div>';
    if (SORT === 'new') return bar2 + '<ul class="ab-rows">' + R.slice().sort(function (a, b) { return b.at - a.at; }).map(rowHTML).join('') + '</ul>';
    return bar2 + LV.map(function (l) { var L = R.filter(function (r) { return r.lv === l[0]; }); return L.length ? '<h3 class="ab-lh ' + l[0] + '">' + l[1] + ' <span>' + L.length + '</span></h3><ul class="ab-rows">' + L.map(rowHTML).join('') + '</ul>' : ''; }).join('');
  }

  // ---------- the five buttons ----------
  var LOCAL_SECTIONS = [['advisories', 'Local advisories'], ['county', 'County alerts'], ['city', 'City alerts'], ['weather', 'Weather alerts'], ['crime', 'Crime & safety alerts'], ['fire', 'Fire alerts']];
  var B = {
    local: { short: 'Local alerts', label: 'Local alerts', ico: 'alert', title: 'Local alerts',
      sub: function (d) { return esc(d.place || '') + ', ' + esc(d.state || '') + ' · ZIP ' + esc(d.zip); },
      lists: function (d) { var A = d.alerts || {}; return LOCAL_SECTIONS.map(function (s) { return A[s[0]] || []; }).concat([localQuakes(), localPower(), localWild().filter(function (o) { return o.k[2]; })]); },
      urgent: function (d) { var A = d.alerts || {}; return (A.weather || []).some(function (x) { return /Severe|Extreme/.test(x.severity || ''); }) || (A.crime || []).some(function (x) { return !x.statewide; }) || (A.fire || []).some(function (x) { return x.mi != null ? x.mi <= 25 : true; }); },
      body: function (d) { var A = d.alerts || {}; return LOCAL_SECTIONS.map(function (s) { return sec(s[1], A[s[0]], alertItem); }).join('') + powerBlock() + wildBlock() + sec('Earthquakes M2.5+ within 50 miles', localQuakes(), quakeItem) + policeBlock(); },
      src: 'Weather and advisories: National Weather Service, for your exact spot. Fires: National Interagency Fire Center, wildfires within 100 miles. Wildlife: iNaturalist sightings from the last 7 days. Power outages: Cal OES statewide feed, from the utilities’ own outage maps (California). County, city and crime &amp; safety: official emergency alerts sent through FEMA IPAWS in the last 3 days (police alerts and AMBER alerts; routine crime reports aren’t published nationally). Earthquakes: U.S. Geological Survey. Police activity: the city’s open data, where published (San José today).' },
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
    // Dec 23: USA and Global share one box
    usa: { short: 'USA & world', label: 'USA & world', ico: 'star', title: 'United States & the world',
      sub: function () { return 'Breaking events only, last 3 days'; },
      lists: function (d) { var U = d.us || {}, W = d.world || {}; return [U.weather, U.fires, U.quakes, U.disasters, W.disasters, W.quakes]; },
      urgent: function (d) { var U = d.us || {}; return (U.weather || []).some(function (x) { return x.severity === 'Extreme'; }) || (U.disasters || []).some(function (e) { return e.level === 'Red'; }) || ((d.world || {}).disasters || []).some(function (e) { return e.level === 'Red'; }); },
      body: function (d) { var U = d.us || {}, W = d.world || {}, w = sec('Major disasters', W.disasters, disasterItem) + sec('Strong earthquakes', W.quakes, quakeItem);
        return '<h3 class="ab-grp">United States</h3>' + sec('Weather & emergency warnings', U.weather, groupItem) + sec('New large wildfires (300+ acres)', U.fires, fireItem) + sec('Earthquakes M4.5+', U.quakes, quakeItem) + (len(U.disasters) ? sec('Major disasters', U.disasters, disasterItem) : '') +
          '<h3 class="ab-grp">Around the world</h3>' + (w || '<p class="ab-meta">All clear outside the U.S.</p>'); },
      src: 'National Weather Service warnings, National Interagency Fire Center, U.S. Geological Survey, and the Global Disaster Alert and Coordination System (UN and European Commission) orange and red alerts. Long-running events such as droughts are left out.' },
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
    if (k === 'local') { var A = d.alerts || {}; LOCAL_SECTIONS.forEach(function (s) { add(A[s[0]], tA, s[1].replace(/ alerts$/, '')); }); add(localQuakes().filter(function (q) { return q.mag >= 3.5; }), tQ); add(localPower().slice(0, 3), tP); add(localWild().filter(function (o) { return o.k[2] && o.d <= 10 && Date.now() - new Date(o.day + 'T12:00:00') < 7 * 864e5; }).slice(0, 2), tW); }
    else if (k === 'county') { add(d.warnings, tA); add(d.emergency, tA, 'Local officials'); add(d.advisories, tA); add(d.fires, tF); add(d.quakes, tQ); }
    else if (k === 'state') { add(d.weather, tG); add(d.fires, tF); add(d.quakes, tQ); }
    else if (k === 'usa') { var U = d.us || {}, W2 = d.world || {}; add(U.weather, tG); add(U.disasters, tD); add(U.fires, tF); add(U.quakes, tQ); add(W2.disasters, tD); add(W2.quakes, tQ); }
    else { var W = d.world || {}; add(W.disasters, tD); add(W.quakes, tQ); }
    var rank = { red: 0, amber: 1, blue: 2 };
    return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev]; });
  }
  // Earthquakes (from the county check) and the city's police calls also show under Local alerts
  function localQuakes() { var c = data.county; return c && !c.loading && !c.error ? c.quakes || [] : []; }
  function powerBlock() {
    var p = data.power; if (!p || !p.ok) return '';
    var L = p.list, tot = L.reduce(function (t, o) { return t + o.n; }, 0);
    return '<h3>Utility alerts: power outages within 8 miles <span>' + (L.length ? L.length + ' · ' + tot.toLocaleString('en-US') + ' customers' : 'None right now') + '</span></h3>' +
      (L.length ? '<ul>' + L.slice(0, 6).map(powerItem).join('') + '</ul>' + (L.length > 6 ? '<p class="ab-meta">+' + (L.length - 6) + ' smaller outages. See them all on the map under Road closures or Flooding.</p>' : '') : '');
  }
  function loadPower(zip, soft) {
    if (!soft) data.power = null;
    var K = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
    fetch('https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/map_areas?select=lat,lon,state&kind=eq.zcta&geoid=eq.Z' + encodeURIComponent(zip), { headers: { apikey: K, Authorization: 'Bearer ' + K } })
      .then(function (r) { return r.json(); }).then(function (r) {
        var f = r && r[0]; if (!f || f.lat == null || zip !== zipNow) return;
        loadWild(zip, f, soft);
        if (f.state !== 'CA') return;
        var dy = 8 / 69, dx = dy / Math.cos(f.lat * Math.PI / 180);
        return fetch('https://services.arcgis.com/BLN4oKB0N1YSgvY8/arcgis/rest/services/Power_Outages_(View)/FeatureServer/0/query?where=OutageStatus%3D%27Active%27&geometry=' +
          [f.lon - dx, f.lat - dy, f.lon + dx, f.lat + dy].map(function (v) { return v.toFixed(4); }).join(',') +
          '&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&outFields=UtilityCompany,StartDate,EstimatedRestoreDate,Cause,ImpactedCustomers,OutageType&returnGeometry=true&resultRecordCount=500&f=json')
          .then(function (r2) { return r2.json(); }).then(function (x) {
            if (zip !== zipNow || !x || x.error) return;
            var rad = Math.PI / 180, list = (x.features || []).map(function (ft) {
              var a = ft.attributes || {}, g = ft.geometry || {}, ex = (g.x - f.lon) * rad * Math.cos(f.lat * rad), ey = (g.y - f.lat) * rad;
              return { u: String(a.UtilityCompany || '').toUpperCase(), start: a.StartDate, eta: a.EstimatedRestoreDate, cause: a.Cause, n: +a.ImpactedCustomers || 0, planned: /^planned/i.test(a.OutageType || ''), d: Math.sqrt(ex * ex + ey * ey) * 3958.8 };
            }).filter(function (o) { return o.d <= 8; }).sort(function (a, b) { return b.n - a.n; });
            data.power = { ok: true, list: list }; done('local');
          });
      }).catch(function () {});
  }
  // Dec 26: wildlife sightings within 25 miles in the last 30 days (iNaturalist: free data; photos only when openly licensed)
  var WILD = { 42007: ['🐆', 'Mountain lion', 1], 41638: ['🐻', 'Black bear', 1], 41976: ['🐈', 'Bobcat', 0], 42051: ['🐺', 'Coyote', 0], 30692: ['🐍', 'Rattlesnake', 0] };
  function wildKind(o) {
    var anc = (o.taxon && o.taxon.ancestor_ids) || [], id = o.taxon && o.taxon.id;
    for (var k in WILD) if (+k === id || anc.indexOf(+k) >= 0) return WILD[k];
    return ['🐾', (o.taxon && o.taxon.preferred_common_name) || 'Wild animal', 0];
  }
  function loadWild(zip, f, soft) {
    if (!soft) data.wild = null;
    var d1 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    fetch('https://api.inaturalist.org/v1/observations?lat=' + (+f.lat).toFixed(4) + '&lng=' + (+f.lon).toFixed(4) + '&radius=40&taxon_id=' + Object.keys(WILD).join(',') +
      '&d1=' + d1 + '&order_by=observed_on&per_page=60&geoprivacy=open,obscured')
      .then(function (r) { return r.json(); }).then(function (x) {
        if (zip !== zipNow || !x || !x.results) return;
        var rad = Math.PI / 180, list = x.results.map(function (o) {
          var c = o.geojson && o.geojson.coordinates, k = wildKind(o), ph = (o.photos || [])[0];
          var dmi = c ? Math.sqrt(Math.pow((c[0] - f.lon) * rad * Math.cos(f.lat * rad), 2) + Math.pow((c[1] - f.lat) * rad, 2)) * 3958.8 : 99;
          return { k: k, day: o.observed_on, place: o.place_guess || '', d: dmi, rough: !!o.obscured, url: 'https://www.inaturalist.org/observations/' + o.id,
            img: ph && ph.license_code ? String(ph.url || '').replace('/square.', '/small.') : '', by: (o.user && o.user.login) || '', lic: ph && ph.license_code ? String(ph.license_code).toUpperCase() : '' };
        }).filter(function (o) { return o.d <= 25; });
        data.wild = { ok: true, list: list }; done('local');
      }).catch(function () {});
  }
  function localWild() { var w = data.wild; return w && w.list ? w.list : []; }
  function wildItem(o) {
    return '<li class="ab-item ab-wild">' + (o.img ? '<img loading="lazy" alt="" src="' + esc(o.img) + '">' : '<span class="ab-wi" aria-hidden="true">' + o.k[0] + '</span>') +
      '<div><div class="ab-it"><b>' + esc(o.k[0] + ' ' + o.k[1]) + '</b><time>' + esc(o.day ? new Date(o.day + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') + '</time></div>' +
      '<p>' + esc((o.d < 1 ? 'Under a mile' : Math.round(o.d) + (Math.round(o.d) === 1 ? ' mile' : ' miles')) + ' away' + (o.place ? ' · ' + o.place : '') + (o.rough ? ' · location approximate' : '')) + '</p>' +
      '<p class="ab-meta"><a href="' + esc(o.url) + '" target="_blank" rel="noopener">See the sighting</a>' + (o.img ? ' · photo ' + esc(o.by) + ', ' + esc(o.lic) : '') + '</p></div></li>';
  }
  function wildBlock() {
    var w = data.wild; if (!w || !w.ok) return '';
    var L = w.list, big = L.filter(function (o) { return o.k[2]; });
    return '<h3>Wildlife sightings within 25 miles <span>' + (L.length ? L.length + ' in 30 days' + (big.length ? ' · ' + big.length + ' mountain lion or bear' : '') : 'None in 30 days') + '</span></h3>' +
      (L.length ? '<ul>' + big.concat(L.filter(function (o) { return !o.k[2]; })).slice(0, 8).map(wildItem).join('') + '</ul><p class="ab-meta">From iNaturalist, where people post the wildlife they see. Keep pets close and give wild animals space.</p>' : '');
  }
  function tW(o) { return { t: o.k[0] + ' ' + o.k[1] + ' seen ' + (o.d < 1 ? 'under a mile' : Math.round(o.d) + ' mi') + ' away', s: (o.place || 'iNaturalist') + ' · ' + o.day, sev: 'amber' }; }
  function policeBlock() {
    var p = data.police; if (!p || !p.supported || !p.total) return '';
    var t12 = function (hm) { var a = String(hm || '').split(':'), h = +a[0]; return a.length < 2 ? '' : (h % 12 || 12) + ':' + a[1] + (h < 12 ? ' AM' : ' PM'); };
    var day = new Date(p.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    var U = (p.urgent || []).slice(0, 5);
    return '<h3>Police activity <span>' + Number(p.total).toLocaleString('en-US') + ' calls · ' + esc(day) + '</span></h3>' +
      (U.length ? '<ul>' + U.map(function (c) {
        return '<li class="ab-item"><div class="ab-it"><b>' + esc(String(c.type || '').toLowerCase().replace(/\b[a-z]/g, function (m) { return m.toUpperCase(); })) + '</b><time>' + esc(t12(c.time)) + '</time></div><p class="ab-meta">' + esc(c.where || '') + (c.outcome ? ' · ' + esc(c.outcome) : '') + '</p></li>';
      }).join('') + '</ul>' : '') +
      '<p class="ab-meta"><a href="#" data-ab-police>See the full police report →</a></p>';
  }
  var ORDER = ['local', 'county', 'state', 'usa'];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tick = {};
  var data = {}, btn = {}, bar, panel, open = null, zipNow = null, stNow = null;

  function mount() {
    var wrap = document.querySelector('header.top .wrap, .mlc-alerthost'); if (!wrap || document.getElementById('mlc-alertbar')) return;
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
    load('usa', '/api/mlc-alerts?scope=global&f=2');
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
      var RR = rows(k, d), serious = RR.filter(function (r) { return r.lv !== 'blue'; }), n = serious.length;   // Dec 29: the number counts warnings, watches and advisories, not sightings and small quakes
      b.hidden = !n; b.textContent = n > 99 ? '99+' : n; btn[k].classList.toggle('urgent', serious.some(function (r) { return r.lv === 'red'; }));
      T.items = (serious.length ? serious : RR.slice(0, 3)).map(function (r) { return { t: r.t, s: r.s, sev: r.lv }; }); if (!T.items.length) T.items = [{ t: 'All clear', s: 'Nothing new right now', sev: 'green' }];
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
  function load(k, url, also, soft) {
    if (!soft) { data[k] = { loading: true }; done(k); }
    fetch(url).then(function (r) { return r.json(); }).then(fixAlerts).then(function (d) {
      if (data[k] && data[k].url && data[k].url !== url) return;
      data[k] = d.error ? { error: true } : d; done(k); if (also && !d.error) also(d);
    }).catch(function () { if (soft) return; data[k] = { error: true }; done(k); if (also) { data.usa = { error: true }; done('usa'); } });
  }
  // Dec 29: checks again every 10 minutes while the page is open (not while someone is reading the list)
  setInterval(function () { if (bar && !open && !document.hidden) { load('usa', '/api/mlc-alerts?scope=global&f=2', null, true); if (zipNow) setZip(zipNow, true); } }, 10 * 60e3);
  function setZip(zip, soft) {
    if (!zip || (zip === zipNow && !soft)) return; zipNow = zip;
    load('local', '/api/mlc-alerts?zip=' + encodeURIComponent(zip) + '&f=2', function (d) {
      data.police = null;
      if (d.place === 'San Jose' && d.state === 'CA') fetch('/api/mlc-police?city=san-jose').then(function (r) { return r.json(); }).then(function (p) { data.police = p; if (open === 'local') render(); }).catch(function () {});
      if (d.state && (soft || d.state !== stNow)) { stNow = d.state; load('state', '/api/mlc-alerts?scope=state&st=' + encodeURIComponent(d.state) + '&f=2', null, soft); }
    }, soft);
    load('county', '/api/mlc-alerts?scope=county&zip=' + encodeURIComponent(zip) + '&f=2', function () { done('local'); }, soft);
    loadPower(zip, soft);
  }
  function render() {
    if (!open) return;
    var k = open, d = data[k], h;
    if (!d || d.loading) h = '<h2 class="ab-h2">' + esc(B[k].title) + '</h2><p class="ab-load">Checking…</p>';
    else if (d.error) h = '<h2 class="ab-h2">' + esc(B[k].title) + '</h2><p class="ab-load">This couldn’t be loaded right now. Try again in a few minutes.</p>';
    else h = '<header class="ab-head"><h2>' + esc(B[k].title) + '</h2><p>' + B[k].sub(d) + '</p></header>' + listBody(k, d) +
      '<p class="ab-src">' + B[k].src + (d.at ? ' Checked ' + esc(when(d.at)) + '.' : '') + '</p>';
    panel.innerHTML = '<button type="button" class="ab-x" aria-label="Close">×</button>' + h;
    panel.querySelector('.ab-x').onclick = close;
    [].forEach.call(panel.querySelectorAll('[data-ab-sort]'), function (b) { b.onclick = function (e) { e.stopPropagation(); SORT = b.getAttribute('data-ab-sort'); try { localStorage.setItem('mlc-ab-sort', SORT); } catch (x) { /* storage off */ } render(); var f = panel.querySelector('[data-ab-sort="' + SORT + '"]'); if (f) f.focus(); }; });
    var pl = panel.querySelector('[data-ab-police]');
    if (pl) pl.onclick = function (e) {
      e.preventDefault(); close();
      if (window.__mlcPortal) document.dispatchEvent(new CustomEvent('mlc-open-police')); else location.href = 'https://mylocalcircle.us/' + zipNow;
    };
  }
  document.addEventListener('mlc-zip-change', function (e) { if (bar) setZip(e.detail); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();

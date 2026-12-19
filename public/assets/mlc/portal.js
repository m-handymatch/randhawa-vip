// mylocalcircle.us portal: /<ZIP> (layout kept in this browser) and claimed pages at /@name or name.mylocalcircle.us
// (saved in the database, edited with a private link; only a fingerprint of the edit key is stored).
(function () {
  'use strict';
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co', SBK = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
  var SBH = { apikey: SBK, Authorization: 'Bearer ' + SBK };
  var ONLINE = /(^|\.)mylocalcircle\.us$/.test(location.hostname);
  var HOME = ONLINE ? 'https://mylocalcircle.us' : location.origin;
  // A claimed page's own address: name.mylocalcircle.us (on preview copies, /@name)
  function pageUrl(n) { return ONLINE ? 'https://' + n + '.mylocalcircle.us' : HOME + '/@' + n; }
  function pageAddr(n) { return pageUrl(n).replace(/^https:\/\//, ''); }
  var LS_LAYOUT = 'mlc-portal-v1', LS_ZIP = 'mlc-portal-zip';
  var DEFAULT = [{ t: 'weather' }, { t: 'alerts' }, { t: 'news' }, { t: 'facts' }, { t: 'links' }];

  // ---------- small helpers ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https:\/\/[^\s<>"]{3,300}$/.test(u || '') ? u : ''; }
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function load(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function ago(t) {
    var d = new Date(t); if (isNaN(d)) return ''; var m = (Date.now() - d) / 6e4;
    return m < 60 ? Math.max(1, Math.round(m)) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function num(n) { return n == null ? '—' : Number(n).toLocaleString('en-US'); }
  function toast(msg) { var t = $('#pt-toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 3200); }
  function getJSON(u, h) { return fetch(u, { headers: h || {} }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function rpc(fn, body) {
    return fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, SBH), body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('Server ' + r.status); return r.json(); });
  }
  function copy(text) {
    return (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Copied'); }, function () { window.prompt('Copy this:', text); });
  }

  // ---------- icons ----------
  var I = {
    weather: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18Z"/>',
    alerts: '<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
    news: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7 8.5h10M7 12h10M7 15.5h6"/>',
    events: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
    facts: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    quakes: '<path d="M2.5 12h4l2-5 3 10 3-8 2 3h5"/>',
    links: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5"/>'
  };
  function svg(p, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }

  // Weather pictures, drawn from the forecast words
  function wxIcon(short, day) {
    var s = String(short || '').toLowerCase(), sun = '#F2B33D', cl = '#9CB3D3', dk = '#6F86A8', rn = '#2F6FDB', sn = '#8FB8EA';
    var cloud = function (c, x, y) { return '<path transform="translate(' + (x || 0) + ' ' + (y || 0) + ')" d="M14 40h30a10 10 0 0 0 1-19.9A15 15 0 0 0 16.2 23 9 9 0 0 0 14 40Z" fill="' + c + '"/>'; };
    var sunG = day === false ? '<path d="M38 12a14 14 0 1 0 14 18A11 11 0 0 1 38 12Z" fill="#C9D4EA"/>' : '<circle cx="40" cy="22" r="11" fill="' + sun + '"/><g stroke="' + sun + '" stroke-width="3" stroke-linecap="round"><path d="M40 4v4M40 36v4M22 22h4M54 22h4M27 9l3 3M50 32l3 3M27 35l3-3M50 12l3-3"/></g>';
    var g;
    if (/thunder|t-storm/.test(s)) g = cloud(dk, 0, 2) + '<path d="M30 42l-5 9h6l-3 9 9-12h-6l4-6z" fill="#F2B33D"/>';
    else if (/snow|flurr|sleet|blizzard|ice/.test(s)) g = cloud(cl, 0, -2) + '<g fill="' + sn + '"><circle cx="20" cy="50" r="3"/><circle cx="31" cy="55" r="3"/><circle cx="42" cy="50" r="3"/></g>';
    else if (/rain|shower|drizzle/.test(s)) g = cloud(/light|chance|slight/.test(s) ? cl : dk, 0, -2) + '<g stroke="' + rn + '" stroke-width="3" stroke-linecap="round"><path d="M20 46l-3 8M31 46l-3 8M42 46l-3 8"/></g>';
    else if (/fog|haze|smoke|mist/.test(s)) g = '<g stroke="' + cl + '" stroke-width="4" stroke-linecap="round"><path d="M10 24h40M14 34h38M10 44h34"/></g>';
    else if (/wind|breezy|blustery/.test(s) && !/cloud|sun|clear/.test(s)) g = '<g stroke="' + cl + '" stroke-width="4" stroke-linecap="round" fill="none"><path d="M8 26h30a6 6 0 1 0-6-6M8 36h40a6 6 0 1 1-6 6"/></g>';
    else if (/mostly cloudy|cloudy|overcast/.test(s) && !/partly/.test(s)) g = cloud(cl, -4, -4) + cloud(dk, 6, 4);
    else if (/partly|mostly sunny|mostly clear|few clouds/.test(s)) g = sunG + cloud(cl, -6, 6);
    else g = '<g transform="translate(-8 10)">' + sunG + '</g>';
    return '<svg class="wx-ico" viewBox="0 0 64 64" aria-hidden="true">' + g + '</svg>';
  }

  // Sunrise and sunset (NOAA sunrise equation)
  function sunTimes(date, lat, lon) {
    var rad = Math.PI / 180, J = date / 864e5 + 2440587.5, n = Math.round(J - 2451545 + 0.0008), Js = n - lon / 360;
    var M = (357.5291 + 0.98560028 * Js) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var L = (M + C + 282.9372) % 360, Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    var dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    var cosw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    var ms = function (j) { return new Date((j - 2440587.5) * 864e5); };
    if (cosw > 1 || cosw < -1) return { noon: ms(Jt), polar: cosw > 1 ? 'night' : 'day' };
    var w = Math.acos(cosw) / rad / 360;
    return { rise: ms(Jt - w), set: ms(Jt + w), noon: ms(Jt) };
  }

  // ---------- the widgets ----------
  var W = {
    weather: { name: 'Weather', wide: false, sub: 'National Weather Service' },
    alerts: { name: 'Alerts near you', sub: 'Weather, fire, safety, quakes' },
    news: { name: 'Local news', sub: '' },
    facts: { name: 'Town facts', sub: 'Census 2020–24' },
    links: { name: 'My links', sub: '', one: true },
    note: { name: 'Note', sub: '', max: 4 }
  };
  var ADD_ORDER = ['weather', 'alerts', 'news', 'facts', 'links', 'note'];

  var S = { mode: 'zip', zip: null, name: null, page: null, key: null, widgets: [], links: [], editing: false, draft: null, data: {} };

  function fetchZipData(zip) {
    var d = S.data = { zip: zip };
    d.wx = getJSON('/api/mlc-wx?zip=' + zip);
    d.alerts = getJSON('/api/mlc-alerts?zip=' + zip + '&f=2');
    d.county = getJSON('/api/mlc-alerts?scope=county&zip=' + zip + '&f=2');
    d.news = getJSON('/__fn/local-news?zip=' + zip, SBH);
    d.events = getJSON('/__fn/local-events?zip=' + zip, SBH);
    d.facts = getJSON(SB + '/rest/v1/map_areas?select=name,state,population,median_home_value,owner_pct,mean_commute_min,broadband_pct,land_sqmi,lat,lon&kind=eq.zcta&geoid=eq.Z' + zip, SBH)
      .then(function (r) { return r[0] || null; });
    Object.keys(d).forEach(function (k) { if (d[k] && d[k].catch) d[k].catch(function () { /* each widget shows its own error */ }); });
  }

  function fill(box, promise, fn) {
    box.innerHTML = '<p class="pt-empty">Loading…</p>';
    promise.then(function (v) { box.innerHTML = fn(v); }).catch(function () { box.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now.</p>'; });
  }

  function renderWidget(w, i) {
    var def = W[w.t]; if (!def) return '';
    var title = w.t === 'note' && w.title ? w.title : def.name;
    return '<article class="pt-w ' + esc(w.t) + (def.wide ? ' wide' : '') + '" data-i="' + i + '" aria-label="' + esc(title) + '">' +
      '<div class="pt-w-ctl" role="group" aria-label="' + esc(title) + ' controls">' +
      '<button type="button" data-act="up" aria-label="Move ' + esc(title) + ' earlier" title="Move earlier">↑</button>' +
      '<button type="button" data-act="down" aria-label="Move ' + esc(title) + ' later" title="Move later">↓</button>' +
      '<button type="button" class="rm" data-act="rm" aria-label="Remove ' + esc(title) + '" title="Remove">✕</button></div>' +
      '<div class="pt-w-h"><span class="pt-w-ico">' + svg(I[w.t]) + '</span><h2>' + esc(title) + '</h2><span class="pt-w-sub" data-sub>' + esc(def.sub) + '</span></div>' +
      '<div class="pt-w-b" data-body></div></article>';
  }

  function bodyFor(w, el) {
    var b = el.querySelector('[data-body]'), sub = el.querySelector('[data-sub]'), d = S.data, zip = S.zip;
    if (w.t === 'weather') fill(b, d.wx, function (x) {
      var h = x.hourly || [], now = h[0], days = (x.days || []);
      if (!now && !days.length) return '<p class="pt-empty">No forecast right now.</p>';
      sub.textContent = x.place + ', ' + x.state;
      var pairs = [], i = days[0] && !days[0].day ? 1 : 0;
      if (i === 1) pairs.push({ name: days[0].name, lo: days[0].temp, short: days[0].short, day: false });
      for (; i < days.length && pairs.length < 6; i += 2) pairs.push({ name: days[i].name, hi: days[i].temp, lo: days[i + 1] && days[i + 1].temp, short: days[i].short, pop: days[i].pop, day: true });
      return (now ? '<div class="wx-now">' + wxIcon(now.short, now.day) + '<div><div class="wx-temp">' + esc(now.temp) + '°</div><p>' + esc(now.short) + (now.wind ? ' · wind ' + esc(now.wind) : '') + '</p></div></div>' : '') +
        '<div class="wx-hours" role="list" aria-label="Next 12 hours">' + h.slice(1, 13).map(function (p) {
          var t = new Date(p.t).toLocaleTimeString('en-US', { hour: 'numeric', timeZone: x.tz || undefined });
          return '<div class="wx-h" role="listitem"><span>' + esc(t) + '</span>' + wxIcon(p.short, p.day).replace('class="wx-ico"', '') + '<b>' + esc(p.temp) + '°</b>' + (p.pop ? '<span class="pop">' + esc(p.pop) + '%</span>' : '<span>&nbsp;</span>') + '</div>';
        }).join('') + '</div>' +
        '<ul class="wx-days">' + pairs.map(function (p) {
          return '<li><span>' + esc(p.name) + '</span>' + wxIcon(p.short, p.day).replace('class="wx-ico"', '') + '<span class="s">' + esc(p.short) + (p.pop ? ' · ' + esc(p.pop) + '%' : '') + '</span><span>' +
            (p.hi != null ? '<span class="hi">' + esc(p.hi) + '°</span>' : '') + (p.lo != null ? '<span class="lo">' + esc(p.lo) + '°</span>' : '') + '</span></li>';
        }).join('') + '</ul>';
    });
    else if (w.t === 'alerts') fill(b, Promise.all([d.alerts, d.county.catch(function () { return null; })]), function (r) {
      var x = r[0], cty = r[1] || {}, A = x.alerts || {}, all = [];
      [['weather', 'Weather'], ['fire', 'Fire'], ['crime', 'Safety'], ['county', 'County'], ['city', 'City'], ['advisories', 'Advisory']].forEach(function (s) {
        (A[s[0]] || []).forEach(function (a) {
          var sev = /Severe|Extreme/.test(a.severity || '') || /warning|emergency/i.test(a.title || '') ? 'red' : /watch|advisory|fire|flag/i.test(a.title || '') || s[0] === 'fire' ? 'amber' : '';
          var meta = a.expires ? 'ends ' + new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : a.headline || a.area || '';
          all.push({ rank: sev === 'red' ? 0 : sev === 'amber' ? 1 : 2, html: '<li class="al ' + sev + '"><i aria-hidden="true"></i><span><b>' + esc(a.title) + '</b><span class="meta">' + esc(s[1]) + (meta ? ' · ' + esc(meta) : '') + '</span></span></li>' });
        });
      });
      (cty.quakes || []).forEach(function (q) {
        var u = safeUrl(q.link), sev = q.mag >= 4.5 ? 'red' : q.mag >= 3.5 ? 'amber' : '', t = 'M' + Number(q.mag).toFixed(1) + ' earthquake';
        all.push({ rank: sev === 'red' ? 0 : sev === 'amber' ? 1 : 2, html: '<li class="al ' + sev + '"><i aria-hidden="true"></i><span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + t + '</a>' : '<b>' + t + '</b>') +
          '<span class="meta">Earthquake · ' + esc(q.mi) + ' mi away · ' + esc(q.place) + ' · ' + esc(ago(q.time)) + '</span></span></li>' });
      });
      if (!all.length) return '<div class="al-ok">✓ No alerts, wildfires or earthquakes near you right now.</div><p class="pt-small">Checked ' + esc(ago(x.at)) + '.</p>';
      all.sort(function (a, b2) { return a.rank - b2.rank; });
      return '<ul class="pt-list">' + all.slice(0, 8).map(function (o) { return o.html; }).join('') + '</ul>' +
        (all.length > 8 ? '<p class="pt-small">+' + (all.length - 8) + ' more</p>' : '') +
        '<p class="pt-small"><button type="button" class="pt-btn pt-btn-sm" data-open-alerts>See all alerts</button> Fires within 100 miles, earthquakes M2.5+ within 50 miles, last 3 days.</p>';
    });
    else if (w.t === 'news') fill(b, d.news, function (x) {
      var a = (x.articles || []).slice(0, 7);
      if (x.location) sub.textContent = x.location.city + ', ' + x.location.state;
      if (!a.length) return '<p class="pt-empty">No local stories found right now.</p>';
      return '<ul class="pt-list">' + a.map(function (n) {
        var u = safeUrl(n.link);
        return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(n.title) + '</a>' : '<b>' + esc(n.title) + '</b>') + '<span class="meta">' + esc(n.source || '') + (n.published ? ' · ' + esc(ago(n.published)) : '') + '</span></li>';
      }).join('') + '</ul>';
    });
    else if (w.t === 'events') fill(b, d.events, function (x) {
      var e = (x.events || []).slice(0, 7);
      if (!e.length) return '<p class="pt-empty">No upcoming events are listed for ' + esc((x.places || [])[0] || 'this area') + ' yet.</p>';
      return '<ul class="pt-list">' + e.map(function (v) {
        var u = safeUrl(v.link), when = v.start ? new Date(v.start + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : (v.when || '');
        return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(v.title) + '</a>' : '<b>' + esc(v.title) + '</b>') + '<span class="meta">' + esc([when, v.venue].filter(Boolean).join(' · ')) + '</span></li>';
      }).join('') + '</ul>';
    });
    else if (w.t === 'map') {
      b.innerHTML = '<iframe title="3D map around ZIP ' + esc(zip) + '" loading="lazy" src="/assets/mlc/map3d.html?zip=' + encodeURIComponent(zip) + '&lens=own&zoom=outside&v=' + encodeURIComponent(VER) + '"></iframe>';
    }
    else if (w.t === 'facts') fill(b, d.facts, function (f) {
      if (!f) return '<p class="pt-empty">No figures for this ZIP code.</p>';
      sub.textContent = 'ZIP ' + zip + ' · Census 2020–24';
      var dens = f.population && f.land_sqmi ? Math.round(f.population / f.land_sqmi) : null;
      var it = [[num(f.population), 'people'], [f.median_home_value ? '$' + num(f.median_home_value) : '—', 'typical home value'],
        [f.owner_pct != null ? Math.round(f.owner_pct) + '%' : '—', 'own their home'], [f.mean_commute_min != null ? Math.round(f.mean_commute_min) + ' min' : '—', 'average commute'],
        [f.broadband_pct != null ? Math.round(f.broadband_pct) + '%' : '—', 'homes with broadband'], [dens != null ? num(dens) : '—', 'people per sq mi']];
      return '<div class="facts-grid">' + it.map(function (x) { return '<div class="fact"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>';
    });
    else if (w.t === 'sun') fill(b, Promise.all([d.facts, d.wx.catch(function () { return {}; })]), function (r) {
      var f = r[0], tz = (r[1] && r[1].tz) || undefined; if (!f) return '<p class="pt-empty">No location for this ZIP code.</p>';
      var st = sunTimes(Date.now(), f.lat, f.lon), fmt = function (t) { return t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }); };
      if (!st.rise) return '<p class="pt-empty">' + (st.polar === 'day' ? 'The sun doesn’t set today.' : 'The sun doesn’t rise today.') + '</p>';
      var len = (st.set - st.rise) / 6e4, frac = Math.min(1, Math.max(0, (Date.now() - st.rise) / (st.set - st.rise))), up = Date.now() > st.rise && Date.now() < st.set;
      var x = 20 + frac * 260, y = 110 - Math.sin(frac * Math.PI) * 90;
      el.dataset.tz = tz || '';
      return '<p class="sun-clock" data-clock>' + esc(new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz })) + '</p><p class="pt-small">Local time in ' + esc(f.name) + '</p>' +
        '<svg class="sun-arc" viewBox="0 0 300 124" role="img" aria-label="Sun position today"><path d="M20 110 Q150 -70 280 110" fill="none" stroke="#DCE5F0" stroke-width="3" stroke-dasharray="5 6"/>' +
        '<line x1="10" y1="110" x2="290" y2="110" stroke="#C5D3E6" stroke-width="2"/>' + (up ? '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="11" fill="#F2B33D"/>' : '') + '</svg>' +
        '<div class="sun-row"><span>Sunrise<b>' + esc(fmt(st.rise)) + '</b></span><span style="text-align:center">Daylight<b>' + Math.floor(len / 60) + 'h ' + Math.round(len % 60) + 'm</b></span><span style="text-align:right">Sunset<b>' + esc(fmt(st.set)) + '</b></span></div>';
    });
    else if (w.t === 'quakes') fill(b, d.county, function (x) {
      var q = x.quakes || [], f = x.fires || [];
      if (!q.length && !f.length) return '<div class="al-ok">✓ No earthquakes M2.5+ within 50 miles and no new wildfires in ' + esc(x.county || 'the county') + ' in the last 3 days.</div>';
      return '<ul class="pt-list">' + f.map(function (v) {
        return '<li class="al amber"><i aria-hidden="true"></i><span><b>' + esc(v.name) + '</b><span class="meta">' + esc([v.acres != null ? num(Math.round(v.acres)) + ' acres' : '', v.contained != null ? v.contained + '% contained' : '', ago(v.from)].filter(Boolean).join(' · ')) + '</span></span></li>';
      }).join('') + q.map(function (v) {
        var u = safeUrl(v.link);
        return '<li class="al ' + (v.mag >= 4.5 ? 'red' : v.mag >= 3.5 ? 'amber' : '') + '"><i aria-hidden="true"></i><span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">M' + esc(Number(v.mag).toFixed(1)) + ' · ' + esc(v.place) + '</a>' : '<b>M' + esc(Number(v.mag).toFixed(1)) + ' · ' + esc(v.place) + '</b>') +
          '<span class="meta">' + esc(v.mi) + ' miles away · ' + esc(ago(v.time)) + '</span></span></li>';
      }).join('') + '</ul>';
    });
    else if (w.t === 'links') {
      var L = S.editing ? S.draft.links : S.links;
      if (S.editing) {
        b.innerHTML = '<div data-links>' + L.map(function (l, j) {
          return '<div class="link-edit"><input aria-label="Link ' + (j + 1) + ' name" data-li="' + j + '" data-f="label" maxlength="40" value="' + esc(l.label) + '" placeholder="Name"><input aria-label="Link ' + (j + 1) + ' address" data-li="' + j + '" data-f="url" maxlength="300" value="' + esc(l.url) + '" placeholder="https://…"><button type="button" class="pt-btn pt-btn-sm" data-li-rm="' + j + '" aria-label="Remove link ' + (j + 1) + '">✕</button></div>';
        }).join('') + '</div>' + (L.length < 10 ? '<button type="button" class="pt-btn pt-btn-sm" data-li-add>+ Add a link</button>' : '') + '<p class="pt-small">Links must start with https://</p>';
      } else {
        b.innerHTML = L.length ? '<ul class="links-list">' + L.map(function (l) {
          var u = safeUrl(l.url); if (!u) return '';
          return '<li><a href="' + esc(u) + '" target="_blank" rel="noopener nofollow ugc">' + svg(I.links) + esc(l.label) + '<small>' + esc(u.replace(/^https:\/\//, '').replace(/\/$/, '')) + '</small></a></li>';
        }).join('') + '</ul>' : '<p class="pt-empty">No links yet. ' + (canEdit() ? 'Use ' + (S.mode === 'zip' ? '“Customize”' : '“Edit page”') + ' to add your favorite sites.' : '') + '</p>';
      }
    }
    else if (w.t === 'note') {
      if (S.editing) b.innerHTML = '<label class="pt-small" for="note-' + el.dataset.i + '">Note text (up to 500 characters)</label><textarea id="note-' + el.dataset.i + '" data-note maxlength="500">' + esc(w.text || '') + '</textarea>';
      else b.innerHTML = w.text ? '<p class="note-text">' + esc(w.text) + '</p>' : '<p class="pt-empty">Empty note.</p>';
    }
  }

  function canEdit() { return S.mode === 'zip' || !!S.key; }
  function list() { return S.editing ? S.draft.widgets : S.widgets; }

  function renderGrid() {
    var g = $('#pt-grid'), L = list();
    document.body.classList.toggle('editing', S.editing);
    var html = '';
    for (var i = 0; i < L.length; i++) {
      if (!S.editing && L[i].t === 'links') continue;   // shown in the top area instead
      html += renderWidget(L[i], i);
    }
    g.innerHTML = L.length ? html : '<p class="pt-empty">No widgets yet.' + (canEdit() ? ' Add some from the list above.' : '') + '</p>';
    g.querySelectorAll('.pt-w').forEach(function (el) { bodyFor(L[+el.dataset.i], el); });
    renderTray();
  }

  function renderTray() {
    var t = $('#pt-tray');
    t.hidden = !S.editing; if (!S.editing) return;
    var L = S.draft.widgets;
    t.innerHTML = '<h2>Add a widget</h2><div class="pt-row">' + ADD_ORDER.map(function (k) {
      var n = L.filter(function (w) { return w.t === k; }).length, max = W[k].max || 1;
      return '<button type="button" class="pt-btn pt-btn-sm" data-add="' + k + '"' + (n >= max || L.length >= 16 ? ' disabled' : '') + '>' + svg(I[k]).replace('<svg ', '<svg width="16" height="16" ') + esc(W[k].name) + '</button>';
    }).join('') + '</div>';
  }

  // ---------- hero ----------
  // My links sit in the top area, between the title and the buttons
  function heroLinks() {
    if (S.editing || !S.widgets.some(function (w) { return w.t === 'links'; })) return '';
    var L = (S.links || []).filter(function (l) { return l.label && safeUrl(l.url); });
    var chips = L.map(function (l) {
      return '<a class="pt-chip" href="' + esc(safeUrl(l.url)) + '" target="_blank" rel="noopener nofollow ugc" title="' + esc(l.url) + '">' + svg(I.links) + esc(l.label) + '</a>';
    }).join('');
    if (!chips && !canEdit()) return '';
    return '<nav class="pt-links" aria-label="My links"><span class="pt-links-h">My links</span>' + (chips || '<button type="button" class="pt-chip pt-chip-add" data-edit data-to-links>+ Add your links</button>') + '</nav>';
  }
  function renderHero() {
    var h = $('#pt-hero'), place = S.place || '';
    if (S.mode === 'zip') {
      document.title = (place ? place + ' · ' : '') + 'My Local Circle portal';
      h.innerHTML = '<div><p class="pt-eyebrow">Your portal · ZIP ' + esc(S.zip) + '</p><h1>' + esc(place || 'Your town') + '</h1>' +
        '<p class="pt-sub">Local weather, alerts, news and tools. Pick the widgets you like: they’re saved in this browser, no account needed.</p></div>' + heroLinks() +
        '<div class="pt-actions">' + (S.editing
          ? '<button type="button" class="pt-btn" data-reset>Reset to default</button><button type="button" class="pt-btn pt-btn-main" data-done>Done</button>'
          : '<form class="pt-zipform" data-zipform><label class="sr" for="pt-zipgo" style="position:absolute;left:-9999px">ZIP code</label><input id="pt-zipgo" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" placeholder="Other ZIP" aria-label="Show another ZIP code"><button class="pt-btn">Go</button></form>' +
            '<button type="button" class="pt-btn" data-edit>Customize</button><button type="button" class="pt-btn pt-btn-gold" data-claim>Claim your own page</button>') + '</div>';
      return;
    }
    var p = S.editing ? S.draft : S.page;
    document.title = (S.page.title || '@' + S.name) + ' · My Local Circle';
    var addr = pageAddr(S.name);
    if (S.editing) {
      h.innerHTML = '<div class="pt-editbar" role="group" aria-label="Page details">' +
        '<label>Title<input data-f="title" maxlength="60" value="' + esc(p.title) + '"></label>' +
        '<label>Page address<input value="' + esc(addr) + '" readonly></label>' +
        '<label>ZIP code<input data-f="zip" inputmode="numeric" maxlength="5" value="' + esc(p.zip) + '"></label>' +
        '<label class="full">About (up to 280 characters)<textarea data-f="about" maxlength="280">' + esc(p.about) + '</textarea></label>' +
        '<div class="pt-row"><button type="button" class="pt-btn pt-btn-main" data-save>Save changes</button><button type="button" class="pt-btn" data-cancel>Cancel</button>' +
        '<span class="pt-msg pt-err" data-err aria-live="assertive"></span></div></div>';
      return;
    }
    h.innerHTML = '<div><p class="pt-eyebrow">' + esc(addr) + (place ? ' · ' + esc(place) : '') + '</p><h1>' + esc(p.title || '@' + S.name) + '</h1>' +
      (p.about ? '<p class="pt-about">' + esc(p.about) + '</p>' : '') + '</div>' + heroLinks() +
      '<div class="pt-actions"><button type="button" class="pt-btn" data-share>Share</button>' + (S.key ? '<button type="button" class="pt-btn pt-btn-main" data-edit>Edit page</button>' : '<a class="pt-btn pt-btn-gold" href="' + esc(HOME + '/' + p.zip) + '#claim">Make your own</a>') + '</div>' +
      (S.key ? '<div class="pt-owner"><b>You can edit this page on this device.</b><button type="button" class="pt-btn pt-btn-sm" data-copykey>Copy my edit link</button>' +
        '<button type="button" class="pt-btn pt-btn-sm" data-forget>Forget on this device</button><button type="button" class="pt-btn pt-btn-sm pt-btn-danger" data-delete>Delete page</button></div>' : '');
  }

  function renderFoot() {
    var f = $('#pt-foot');
    f.innerHTML = '<span>Weather and alerts: National Weather Service, FEMA, NIFC, USGS. News: local sources. Figures: U.S. Census Bureau. <a href="/">mylocalcircle.us</a></span>' +
      (S.mode === 'page' && !S.key ? '<form data-report><label for="pt-report" style="position:absolute;left:-9999px">What’s wrong with this page?</label><input id="pt-report" maxlength="300" placeholder="Something wrong with this page? Tell us"><button class="pt-btn pt-btn-sm">Report page</button></form>' : '');
  }

  function render() { renderHero(); renderGrid(); renderFoot(); }

  // ---------- editing ----------
  function startEdit() {
    S.draft = { widgets: JSON.parse(JSON.stringify(S.widgets)), links: JSON.parse(JSON.stringify(S.links)) };
    if (S.mode === 'page') { S.draft.title = S.page.title; S.draft.about = S.page.about; S.draft.zip = S.page.zip; }
    S.editing = true; render();
    var first = $('#pt-hero input, #pt-hero button'); if (first) first.focus();
  }
  function cleanLinks(L) {
    return L.map(function (l) { return { label: String(l.label || '').trim().slice(0, 40), url: String(l.url || '').trim() }; })
      .filter(function (l) { return l.label || l.url; });
  }
  function finishZipEdit() {
    var links = cleanLinks(S.draft.links);
    var bad = links.filter(function (l) { return !l.label || !safeUrl(l.url); });
    if (bad.length) { toast('Each link needs a name and an address starting with https://'); return; }
    S.widgets = S.draft.widgets; S.links = links; S.editing = false;
    store(LS_LAYOUT, { widgets: S.widgets, links: S.links }); render(); toast('Saved in this browser');
  }
  function savePage() {
    var d = S.draft, err = $('[data-err]'), links = cleanLinks(d.links);
    if (links.some(function (l) { return !l.label || !safeUrl(l.url); })) { err.textContent = 'Each link needs a name and an address starting with https://'; return; }
    if (!/^\d{5}$/.test(d.zip || '')) { err.textContent = 'Enter a 5-digit ZIP code.'; return; }
    var btn = $('[data-save]'); btn.disabled = true; err.textContent = '';
    rpc('mlc_page_update', { p_name: S.name, p_key: S.key, p_title: d.title || '', p_about: d.about || '', p_zip: d.zip, p_widgets: d.widgets, p_links: links }).then(function (r) {
      if (!r || !r.ok) { btn.disabled = false; err.textContent = (r && r.problem) || 'Not saved. Please try again.'; return; }
      var zipChanged = d.zip !== S.page.zip;
      S.page = Object.assign({}, S.page, { title: d.title || '', about: d.about || '', zip: d.zip, widgets: d.widgets, links: links });
      S.widgets = d.widgets; S.links = links; S.editing = false;
      if (zipChanged) setZip(d.zip); else render();
      toast('Page saved');
    }).catch(function () { btn.disabled = false; err.textContent = 'Not saved: the connection failed. Please try again.'; });
  }

  document.addEventListener('input', function (e) {
    if (!S.editing) return;
    var t = e.target;
    if (t.dataset.f && t.closest('#pt-hero') && S.mode === 'page') S.draft[t.dataset.f] = t.value;
    if (t.dataset.li != null) S.draft.links[+t.dataset.li][t.dataset.f] = t.value;
    if (t.hasAttribute('data-note')) S.draft.widgets[+t.closest('.pt-w').dataset.i].text = t.value;
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a'); if (!t) return;
    if (t.hasAttribute('data-edit')) {
      startEdit();
      if (t.hasAttribute('data-to-links')) {
        if (!S.draft.links.length) { S.draft.links.push({ label: '', url: '' }); renderGrid(); }
        var lw = $('.pt-w.links'); if (lw) { lw.scrollIntoView({ behavior: 'smooth', block: 'center' }); var inp = lw.querySelector('input'); if (inp) inp.focus({ preventScroll: true }); }
      }
      return;
    }
    if (t.hasAttribute('data-done')) return finishZipEdit();
    if (t.hasAttribute('data-cancel')) { S.editing = false; render(); return; }
    if (t.hasAttribute('data-save')) return savePage();
    if (t.hasAttribute('data-reset')) { S.draft = { widgets: JSON.parse(JSON.stringify(DEFAULT)), links: S.draft.links }; renderGrid(); return; }
    if (t.hasAttribute('data-claim')) return openClaim();
    if (t.hasAttribute('data-open-alerts')) { var lb = document.querySelector('#mlc-alertbar [data-p="local"]'); if (lb) { lb.click(); lb.scrollIntoView({ block: 'nearest' }); } return; }
    if (t.dataset.add) {
      var L = S.draft.widgets; if (L.length >= 16) return;
      L.push(t.dataset.add === 'note' ? { t: 'note', text: '' } : { t: t.dataset.add });
      if (t.dataset.add === 'links' && !S.draft.links.length) S.draft.links.push({ label: '', url: '' });
      renderGrid(); var last = $('#pt-grid .pt-w:last-child'); if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
    }
    if (t.dataset.act) {
      var i = +t.closest('.pt-w').dataset.i, A = S.draft.widgets;
      if (t.dataset.act === 'rm') A.splice(i, 1);
      else { var j = t.dataset.act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= A.length) return; var x = A[i]; A[i] = A[j]; A[j] = x; }
      renderGrid();
      var again = document.querySelector('.pt-w[data-i="' + (t.dataset.act === 'rm' ? Math.min(i, A.length - 1) : (t.dataset.act === 'up' ? i - 1 : i + 1)) + '"] [data-act="' + t.dataset.act + '"]');
      if (again) again.focus();
      return;
    }
    if (t.hasAttribute('data-li-add')) { S.draft.links.push({ label: '', url: '' }); renderGrid(); return; }
    if (t.hasAttribute('data-li-rm')) { S.draft.links.splice(+t.getAttribute('data-li-rm'), 1); renderGrid(); return; }
    if (t.hasAttribute('data-share')) {
      var u = pageUrl(S.name);
      if (navigator.share) navigator.share({ title: S.page.title || '@' + S.name, url: u }).catch(function () {}); else copy(u);
      return;
    }
    if (t.hasAttribute('data-copykey')) return copy(pageUrl(S.name) + '/#key=' + S.key);
    if (t.hasAttribute('data-forget')) {
      if (!window.confirm('Forget the edit link on this device? You can still edit later by opening your saved edit link.')) return;
      store('mlc-key:' + S.name, null); S.key = null; render(); toast('Forgotten on this device'); return;
    }
    if (t.hasAttribute('data-delete')) {
      if (!window.confirm('Delete @' + S.name + ' for good? This can’t be undone, and the name becomes free for anyone to claim.')) return;
      rpc('mlc_page_delete', { p_name: S.name, p_key: S.key }).then(function (r) {
        if (!r || !r.ok) { toast((r && r.problem) || 'Not deleted.'); return; }
        store('mlc-key:' + S.name, null); location.href = HOME + '/' + S.page.zip;
      }).catch(function () { toast('Not deleted: the connection failed.'); });
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.hasAttribute('data-zipform')) { e.preventDefault(); var z = $('#pt-zipgo').value.trim(); if (/^\d{5}$/.test(z)) location.href = '/' + z; else toast('Enter a 5-digit ZIP code'); }
    if (f.hasAttribute('data-report')) {
      e.preventDefault(); var why = $('#pt-report').value.trim();
      rpc('mlc_page_report', { p_name: S.name, p_reason: why }).then(function () { f.innerHTML = '<span>Thanks, we’ll take a look.</span>'; }).catch(function () { toast('Not sent. Please try again.'); });
    }
  });

  // ---------- claim ----------
  function openClaim() {
    var d = $('#pt-claim'); if (!d.showModal) { toast('Your browser can’t open this. Please update it.'); return; }
    d.querySelector('[data-step="1"]').hidden = false; d.querySelector('[data-step="2"]').hidden = true;
    $('#pt-zip').value = S.zip || ''; $('#pt-claim-err').textContent = '';
    if (!$('#pt-title').value && S.place) $('#pt-title').placeholder = 'e.g. Our ' + S.place;
    d.showModal(); $('#pt-name').focus();
  }
  $('#pt-claim').addEventListener('click', function (e) { if (e.target.closest('[data-close]') || e.target === e.currentTarget) e.currentTarget.close(); });
  var nameTimer = null, nameOK = false;
  $('#pt-name').addEventListener('input', function () {
    var el = this, v = el.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-');
    if (v !== el.value) el.value = v;
    var msg = $('#pt-name-msg'); nameOK = false; msg.className = 'pt-msg'; msg.textContent = 'Checking…';
    clearTimeout(nameTimer);
    nameTimer = setTimeout(function () {
      if (v.length < 3) { msg.textContent = '3 to 30 letters, numbers or dashes.'; return; }
      rpc('mlc_page_check_name', { p_name: v }).then(function (r) {
        if (el.value !== v) return;
        nameOK = !!r.ok; msg.className = 'pt-msg ' + (r.ok ? 'ok' : 'bad'); msg.textContent = r.ok ? '✓ ' + pageAddr(v) + ' is free' : r.problem;
      }).catch(function () { msg.textContent = 'Couldn’t check right now.'; });
    }, 350);
  });
  $('#pt-claim-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#pt-name').value.trim(), zip = $('#pt-zip').value.trim(), err = $('#pt-claim-err'), go = $('#pt-claim-go');
    if (!/^\d{5}$/.test(zip)) { err.textContent = 'Enter a 5-digit ZIP code.'; $('#pt-zip').focus(); return; }
    if (name.length < 3) { err.textContent = 'Pick a page name.'; $('#pt-name').focus(); return; }
    go.disabled = true; err.textContent = '';
    var links = cleanLinks(S.links).filter(function (l) { return l.label && safeUrl(l.url); });
    rpc('mlc_page_claim', { p_name: name, p_zip: zip, p_title: $('#pt-title').value.trim(), p_widgets: S.widgets, p_links: links }).then(function (r) {
      go.disabled = false;
      if (!r || !r.ok) { err.textContent = (r && r.problem) || 'Not claimed. Please try again.'; return; }
      store('mlc-key:' + r.name, r.key);
      var page = pageUrl(r.name), link = page + '/#key=' + r.key;
      $('#pt-done-page').href = link; $('#pt-done-page').textContent = pageAddr(r.name);
      $('#pt-done-key').value = link;
      $('#pt-done-mail').href = 'mailto:?subject=' + encodeURIComponent('My edit link for ' + page.replace(/^https:\/\//, '')) +
        '&body=' + encodeURIComponent('Keep this private. Anyone with this link can edit my page.\n\n' + link);
      $('#pt-done-go').href = link;   // opening it there lets that address remember the key
      $('#pt-claim [data-step="1"]').hidden = true; $('#pt-claim [data-step="2"]').hidden = false; $('#pt-done-copy').focus();
    }).catch(function () { go.disabled = false; err.textContent = 'Not claimed: the connection failed. Please try again.'; });
  });
  $('#pt-done-copy').addEventListener('click', function () { $('#pt-done-key').select(); copy($('#pt-done-key').value); });

  // ---------- start ----------
  var VER = (function () { var s = document.currentScript, m = s && /[?&]v=([\w-]+)/.exec(s.src); return m ? m[1] : String(Date.now()); })();

  function setZip(zip) {
    S.zip = zip; window.__mlcZip = zip;
    document.dispatchEvent(new CustomEvent('mlc-zip-change', { detail: zip }));
    fetchZipData(zip);
    S.data.facts.then(function (f) { if (f) { S.place = f.name + ', ' + f.state; renderHero(); } }).catch(function () {});
    render();
  }

  // live clock in the Sun widget
  setInterval(function () {
    document.querySelectorAll('[data-clock]').forEach(function (c) {
      var tz = c.closest('.pt-w').dataset.tz || undefined;
      c.textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz });
    });
  }, 20000);

  var path = location.pathname, sub = location.hostname.match(/^([a-z0-9-]+)\.mylocalcircle\.us$/), m;
  if ((m = path.match(/^\/(\d{5})\/?$/))) {
    S.mode = 'zip';
    var saved = load(LS_LAYOUT);
    S.widgets = saved && Array.isArray(saved.widgets) ? saved.widgets.filter(function (w) { return w && W[w.t]; }) : JSON.parse(JSON.stringify(DEFAULT));
    S.links = saved && Array.isArray(saved.links) ? saved.links : [];
    store(LS_ZIP, m[1]);
    setZip(m[1]);
    if (location.hash === '#claim') { history.replaceState(null, '', location.pathname); openClaim(); }
  } else if (ONLINE && (m = path.match(/^\/@([a-z0-9-]{3,30})\/?$/i)) && location.hostname === 'mylocalcircle.us') {
    location.replace(pageUrl(m[1].toLowerCase()) + '/' + location.hash);
  } else {
    S.mode = 'page';
    S.name = ((m = path.match(/^\/@([a-z0-9-]{3,30})\/?$/i)) ? m[1] : sub && sub[1] !== 'www' ? sub[1] : '').toLowerCase();
    var key = null, hm = location.hash.match(/^#key=([a-f0-9]{48})$/);
    if (hm) { key = hm[1]; history.replaceState(null, '', location.pathname); } else key = load('mlc-key:' + S.name);
    rpc('mlc_page_get', { p_name: S.name }).then(function (p) {
      if (!p) {
        $('#pt-hero').innerHTML = '<div><p class="pt-eyebrow">' + esc(pageAddr(S.name)) + '</p><h1>No page here yet</h1><p class="pt-sub">Nobody has claimed this name. It could be yours.</p></div>' +
          '<div class="pt-actions"><a class="pt-btn pt-btn-gold" href="' + esc(HOME + '/' + (load(LS_ZIP) || '95110')) + '#claim">Claim a page</a></div>';
        renderFoot();
        var z0 = load(LS_ZIP); if (z0) { window.__mlcZip = z0; document.dispatchEvent(new CustomEvent('mlc-zip-change', { detail: z0 })); }
        return;
      }
      S.page = p; S.widgets = (p.widgets || []).filter(function (w) { return w && W[w.t]; }); S.links = p.links || [];
      var check = key ? rpc('mlc_page_check_key', { p_name: S.name, p_key: key }) : Promise.resolve(false);
      check.then(function (ok) {
        if (ok) { S.key = key; store('mlc-key:' + S.name, key); if (hm) toast('Edit link saved on this device'); }
        else if (key) { store('mlc-key:' + S.name, null); if (hm) toast('That edit link doesn’t match this page.'); }
        setZip(p.zip);
      }, function () { setZip(p.zip); });
    }).catch(function () { $('#pt-hero').innerHTML = '<p class="pt-empty">This page couldn’t be loaded right now. Please try again.</p>'; });
  }
})();

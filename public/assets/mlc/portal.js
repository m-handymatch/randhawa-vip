// mylocalcircle.us portal: /<ZIP> (layout kept in this browser) and claimed pages at /@name or name.mylocalcircle.us
// (saved in the database, edited with a private link; only a fingerprint of the edit key is stored).
(function () {
  'use strict';
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co', SBK = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
  var SBH = { apikey: SBK, Authorization: 'Bearer ' + SBK };
  var ONLINE = /(^|\.)mylocalcircle\.us$/.test(location.hostname);
  var HOME = ONLINE ? 'https://mylocalcircle.us' : location.origin;
  // ?embed=1: shown inside the home page below the map. No site header, heading or ticker; links open the whole tab;
  // the frame's height follows the content, and pop-ups open where the visitor is looking.
  var EMBED = /[?&]embed=1\b/.test(location.search) && (window.top !== window || /[?&]only=[a-z]+/.test(location.search));
  // Dec 30: ?embed=1&only=politics: the member area shows one panel at a time (html.pt-only); it switches panels with a message
  var ONLY = EMBED ? (/[?&]only=([a-z]+)/.exec(location.search) || [])[1] || '' : '', ONLY_SEL = { politics: '.pt-spot', laws: '.pt-y27p, .pt-w.laws', money: '.pt-money', homes: '.pt-w.homes', cook: '.pt-pocket', health: '.pt-w.health, .pt-w.wellness', games: '.pt-w.games' };
  var ALONE = !!ONLY;
  function onlyShow() { if (ALONE) document.querySelectorAll('#pt-grid > *').forEach(function (e) { e.classList.toggle('pt-on', !!ONLY_SEL[ONLY] && e.matches(ONLY_SEL[ONLY])); }); }
  var TOOL = { dream: function () { openTools(); }, schools: function () { openSchools(); } };   // screens that are one full window
  if (ALONE) {
    document.documentElement.classList.add('pt-only');
    addEventListener('cancel', function (e) { if (TOOL[ONLY] && e.target.id === 'pt-dlg') e.preventDefault(); }, true);   // it is the whole screen there, so Esc doesn't close it
    addEventListener('close', function (e) { if (TOOL[ONLY] && e.target.id === 'pt-dlg' && !e.target.open) TOOL[ONLY](); }, true);
    // opened as a page of its own from a member's public page: a slim bar with the way back
    if (window.top === window) {
      document.documentElement.classList.add('pt-solo'); var fr = (/[?&]from=([a-z0-9-]{3,30})(?:&|$)/.exec(location.search) || [])[1], solo = document.createElement('div'); solo.className = 'pt-solobar';
      solo.innerHTML = (fr ? '<a target="_self" href="https://' + fr + '.mylocalcircle.us/">← Back to ' + fr + '.mylocalcircle.us</a>' : '<a target="_self" href="/">← My Local Circle</a>') + (fr ? '<a target="_self" href="' + location.pathname + '">See the whole town page</a>' : ''); document.body.prepend(solo);
    }
    addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-only') return;
      var d = document.getElementById('pt-dlg'); if (d && d.open) d.close();
      document.dispatchEvent(new Event('mlc-tv-stop')); ONLY = e.data.what || ''; if (ONLY) { onlyShow(); scrollTo(0, 0); }
      document.documentElement.classList.toggle('pt-tools', !!TOOL[ONLY]); if (ONLY === 'schools') openSchools(); if (ONLY === 'dream') { if (typeof e.data.addr === 'string') openDream('addr', e.data.addr.slice(0, 200)); else openTools(); }
    });
  }
  if (EMBED) {
    document.documentElement.classList.add('pt-embed');
    var base = document.createElement('base'); base.target = ALONE ? '_blank' : '_top'; document.head.appendChild(base);
    var lastH = 0, postH = function () { var bd = document.body, bs = getComputedStyle(bd), h = Math.ceil(bd.scrollHeight + (parseFloat(bs.marginTop) || 0) + (parseFloat(bs.marginBottom) || 0)); if (Math.abs(h - lastH) > 2) { lastH = h; parent.postMessage({ type: 'mlc-pt-h', h: h }, location.origin); } };
    document.documentElement.style.overflow = 'hidden';
    try { new ResizeObserver(postH).observe(document.documentElement); } catch (e) { setInterval(postH, 800); }
    addEventListener('load', postH); setTimeout(postH, 500);
    addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-vis') return;
      var r = document.documentElement.style; r.setProperty('--vt', Math.max(0, e.data.top) + 'px'); r.setProperty('--vh', e.data.h + 'px');
    });
    addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-open') return;
      if (e.data.what === 'traffic' && typeof openTraffic === 'function') openTraffic();
      if (e.data.what === 'flood') openFlood();
      if (e.data.what === 'dui') openDui();
      if (e.data.what === 'homemap') openHomeMap();
      if (e.data.what === 'addr') openAddr();
      if (e.data.what === 'schools') openSchools();
      if (e.data.what === 'matcher') openTools();
      if (e.data.what === 'homes') (function go(n) { if (S.data && S.data.homes) openHomes(null); else if (n < 40) setTimeout(function () { go(n + 1); }, 150); })(0);
      if (e.data.what === 'events') openEvents();
      if (e.data.what === 'waze') openWaze();
      var sel = { claim: '[data-claim]', discover: '[data-discover]', edit: '[data-edit]' }[e.data.what];
      if (sel) { var el = document.querySelector(sel); if (el) el.click(); }
      if (e.data.what === 'bm') { bmOpen = true; renderBm(); }
      if (e.data.what === 'bm-drop' && e.data.url) addBookmark(e.data.name || '', e.data.url);
    });
  }
  // A claimed page's own address: name.mylocalcircle.us (on preview copies, /@name)
  function pageUrl(n) { return ONLINE ? 'https://' + n + '.mylocalcircle.us' : HOME + '/@' + n; }
  function pageAddr(n) { return pageUrl(n).replace(/^https:\/\//, ''); }
  var LS_LAYOUT = 'mlc-portal-v1', LS_ZIP = 'mlc-portal-zip';
  // Alerts and links sit in the top area; the cards fill four columns: weather/facts · news · markets & things to do · open houses
  var DEFAULT = [{ t: 'alerts' }, { t: 'health' }, { t: 'video' }, { t: 'homes' }, { t: 'weather' }, { t: 'news' }, { t: 'markets' }, { t: 'links' }, { t: 'wellness' }, { t: 'games' }, { t: 'dyk' }, { t: 'laws' }, { t: 'cams' }];   // Dec 26: Quiz removed; Did you know takes its spot   // Dec 23: Local video on top; comics, games, quiz last   // Dec 21: Open houses first; Weather sits on top of News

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
  // Standard marker for anything summarized by AI on mylocalcircle.us: use aiBadge() wherever AI-written text appears.
  function aiBadge(title) {
    return '<span class="mlc-ai" title="' + esc(title || 'Summarized by AI, so it can miss details') + '"><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9zM19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>AI summarized</span>';
  }
  function toast(msg) { var t = $('#pt-toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 3200); }
  // Dec 24: YouTube preview pictures come through our own server, so Google sees nothing until someone presses play
  function ytThumb(id, sz) { return SB + '/functions/v1/yt-thumb?id=' + encodeURIComponent(id) + '&s=' + (sz === 'hq' ? 'hq' : 'mq'); }
  // Dec 31: "Your day": the top-right panel, one card at a time through the day (day.js)
  function dayTools() {
    return { SB: SB, esc: esc, getJSON: getJSON, safeUrl: safeUrl, ytThumb: ytThumb, zip: function () { return S.zip; }, town: function () { return S.dayTown || S.zip; }, data: function () { return S.data; },
      recipes: function () { return S.recipes || getJSON(SB + '/functions/v1/recipes?mix=1'); }, recipe: function (r) { openDlg('🍲', r.title, 'Tonight’s dinner idea', '<div class="rc-b rc-dlg">' + recipeHTML(r) + '</div>'); }, busy: function () { return $('#pt-dlg').open; }, dlg: openDlg, ytGuard: ytGuard,
      video: function (id, t, by) { setTimeout(function () { ytGuard($('#pt-dlg-body'), id); }, 0); openDlg('▶️', by, '', '<div class="vd-player"><iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(t) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><h3 class="vd-dt">' + esc(t) + '</h3><p class="pc-src">Video from ' + esc(by) + ' on <a href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener">YouTube</a>.</p>'); } };
  }
  function dayPanel(bl) {
    var X = dayPanel.x = dayPanel.x || dayTools();
    if (!S.data || !S.data.wx || !/^\d{5}$/.test(S.zip || '')) return;
    var go = function () { S.data.wx.then(function (w) { S.dayTown = w.place ? w.place + ', ' + w.state : ''; }, function () {}).then(function () { if (bl.isConnected) window.MLCDay.show(bl, X); }); };
    if (window.MLCDay) return go(); if (dayPanel.on) return; dayPanel.on = 1;
    var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = '/assets/mlc/day.css?v=20270101b'; document.head.appendChild(c); var j = document.createElement('script'); j.src = '/assets/mlc/day.js?v=20270101e'; j.onload = go; document.head.appendChild(j);
  }
  // Dec 24: if YouTube is blocked on this network (school, office), say so instead of showing an empty player
  function ytGuard(scope, id) {
    var f = scope && scope.querySelector('iframe[src*="youtube-nocookie.com"]'); if (!f) return;
    var done = false, t = setTimeout(fail, 6000);
    function fail() { if (done || !f.isConnected) return; done = true; var m = document.createElement('div'); m.className = 'yt-blocked';
      m.innerHTML = '<b>This video can’t play here.</b><span>YouTube looks blocked on this network.</span><a href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener">Watch on youtube.com ↗</a>';
      f.replaceWith(m); }
    fetch('https://www.youtube-nocookie.com/favicon.ico', { mode: 'no-cors', cache: 'no-store' }).then(function () { done = true; clearTimeout(t); }, function () { clearTimeout(t); fail(); });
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
  function getJSON(u, h) { return fetch(u, { headers: h || {} }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { return /\/api\/mlc-alerts/.test(u) ? fixAlerts(j) : j; }); }
  function rpc(fn, body) {
    return fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, SBH), body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('Server ' + r.status); return r.json(); });
  }
  function copy(text) {
    return (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Copied'); }, function () { window.prompt('Copy this:', text); });
  }

  // ---------- icons ----------
  var I = {
    laws: '<path d="M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10M2 10l10-6 10 6z"/>',
    cams: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',   // Dec 26: Webcams
    weather: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18Z"/>',
    alerts: '<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
    news: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7 8.5h10M7 12h10M7 15.5h6"/>',
    events: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
    facts: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    quakes: '<path d="M2.5 12h4l2-5 3 10 3-8 2 3h5"/>',
    health: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/><path d="M10.5 10.5 14 12.5l-3.5 2z"/>',
    video: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M10.5 9.3v5.4l4.6-2.7-4.6-2.7Z"/>',
    comics: '<path d="M4 5h16v11H9l-4 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
    dyk: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    games: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 10v4M6 12h4"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="13" r="1"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14"/><circle cx="12" cy="17" r=".6"/>',
    wellness: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/><path d="M7.5 12h2.5l1.2-2.2 1.8 4 1.2-1.8h2.3"/>',
    links: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5"/>',
    stories: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5Z"/>',
    markets: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    explore: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    homes: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>'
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

  function milesBetween(aLat, aLon, bLat, bLon) {
    var r = Math.PI / 180, dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * 3958.8 * Math.asin(Math.sqrt(h));
  }
  function money(n) { return n == null ? '' : n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(n / 1e3) + 'K'; }
  function median(a) { a = a.filter(function (x) { return x != null && isFinite(x); }).sort(function (x, y) { return x - y; }); if (!a.length) return null; var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function pct(a, p) { a = a.filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; }

  // ---------- the big dialog (markets, homes) ----------
  // the pop-up body is reused, so a pop-up's own click handler replaces the previous one instead of piling up
  var DLG_H = {};
  function dlgClick(b, key, fn) { if (DLG_H[key]) b.removeEventListener('click', DLG_H[key]); DLG_H[key] = fn; b.addEventListener('click', fn); }
  function openDlg(ico, title, sub, html) {
    var d = $('#pt-dlg'); d.classList.remove('wx-bigdlg', 'mn-big', 'tw-big', 'tw-news', 'tw-money', 'spx-win', 'fa-win'); $('#pt-dlg-ico').textContent = ico;   // each big window brings its own look
    $('#pt-dlg-h').textContent = title; $('#pt-dlg-sub').textContent = sub || '';
    var ghb = $('#pt-dlg .gh-inline'); if (ghb) ghb.remove(); [].forEach.call(d.querySelectorAll('.ww-sky, .ww-hn'), function (q) { q.remove(); });   // Dec 26: the game "How to play" button belongs to one game only
    var isVid = /class="vd-player/.test(html);
    // full screen must be switched off before the player loads; changing it afterwards has no effect
    if (isVid) html = html.replace(/\s+allowfullscreen(="[^"]*")?/g, '').replace(/;\s*fullscreen/g, '').replace(/allow="fullscreen;?\s*/g, 'allow="')
      .replace(/(youtube-nocookie\.com\/embed\/[\w-]{11}\?)(?!enablejsapi)/g, '$1enablejsapi=1&origin=' + encodeURIComponent(location.origin) + '&');
    $('#pt-dlg-body').innerHTML = html; $('#pt-dlg-body').scrollTop = 0;
    vidSize(d, isVid); if (isVid) { endClose(d); hush(); }
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    return $('#pt-dlg-body');
  }
  // Dec 30: one sound at a time: a video here stops the home page's radio, and the radio stops the players here
  var fromRadio = false;
  function hush() { if (!fromRadio && window.parent !== window) parent.postMessage({ type: 'mlc-sound' }, location.origin); }
  document.addEventListener('mlc-tv-stop', hush);
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'mlc-radio-on') return;
    fromRadio = true; document.dispatchEvent(new Event('mlc-tv-stop')); fromRadio = false; var d = $('#pt-dlg'); if (d.open && d.classList.contains('pt-vid')) d.close();
  });
  // Dec 29: when a video in the pop-up has played to the end, the pop-up closes by itself. Live channels never close it.
  function endClose(d) {
    var f = d.querySelector('.vd-player iframe'), v = d.querySelector('.vd-player video'), st = -1, played = '', heard = false;
    if (v) v.addEventListener('ended', function () { if (!v.loop && v.isConnected && d.open) d.close(); });
    if (!f) return;
    function ask() { if (f.isConnected && f.contentWindow && /embed\/[\w-]{11}\?/.test(f.src)) f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); }
    function hear(e) {
      if (!f.isConnected) return removeEventListener('message', hear);
      if (e.source !== f.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      heard = true;
      var n = m && m.event === 'onStateChange' ? m.info : m && m.info && typeof m.info === 'object' ? m.info.playerState : null;
      if (typeof n !== 'number') return;
      st = n; if (n === 1) played = f.src;
      if (n !== 0 || played !== f.src || /live_stream/.test(f.src)) return;
      var was = f.src; setTimeout(function () { if (st === 0 && f.isConnected && f.src === was && d.open) d.close(); }, 700);   // not if it was started again
    }
    addEventListener('message', hear);
    f.addEventListener('load', function () { heard = false; st = -1; ask(); setTimeout(function () { if (!heard) ask(); }, 1500); });
  }
  // Dec 28: video pop-ups open a little bigger. Full screen isn't offered inside the site: YouTube's own buttons (and our
  // link) open the video on youtube.com in a new tab, and the pop-up here closes so it stops playing.
  function vidSize(d, isVid) {
    d.classList.toggle('pt-vid', isVid);
    if (!isVid) return;
    var f = d.querySelector('.vd-player iframe');
    if (f) {
      f.removeAttribute('allowfullscreen'); f.setAttribute('allow', (f.getAttribute('allow') || '').replace(/;?\s*fullscreen/g, ''));
      var m = /embed\/([\w-]{6,20})/.exec(f.src || ''), pl = f.closest('.vd-player');
      if (m && pl && !d.querySelector('.vd-yt')) {
        var a = document.createElement('a'); a.className = 'vd-yt'; a.target = '_blank'; a.rel = 'noopener';
        a.href = 'https://www.youtube.com/watch?v=' + m[1]; a.textContent = '\u26F6 Watch full screen on YouTube \u2197';
        a.addEventListener('click', function () { setTimeout(function () { if (d.open) d.close(); }, 50); });
        pl.after(a);
      }
    }
  }
  var lastW = null;
  document.addEventListener('click', function (e) { var w = e.target.closest && e.target.closest('.pt-w'); if (w) lastW = w; }, true);
  // leaving for YouTube's tab hides this page: close the video so it isn't playing in the background
  document.addEventListener('visibilitychange', function () { var d = $('#pt-dlg'); if (document.hidden && d && d.open && d.classList.contains('pt-vid')) d.close(); });
  $('#pt-dlg').addEventListener('close', function () {
    var d = $('#pt-dlg'); if (!d.classList.contains('pt-vid') || !lastW) return;
    var w = lastW; d.classList.remove('pt-vid');
    setTimeout(function () {                                   // back to the videos you were watching
      var fe = null; try { fe = window.frameElement; } catch (x) { fe = null; }
      var P = fe ? window.parent : window, r = w.getBoundingClientRect(), top = (fe ? fe.getBoundingClientRect().top : 0) + r.top;
      if (top < 0 || top + Math.min(r.height, 200) > P.innerHeight) P.scrollTo({ top: P.scrollY + top - 80, behavior: 'smooth' });
    }, 120);
  });
  $('#pt-dlg').addEventListener('click', function (e) { if (e.target.closest('[data-dlg-close]') || e.target === e.currentTarget) e.currentTarget.close(); });

  function placeName(f) { return f ? f.name + ', ' + f.state : 'your town'; }

  // ---------- Photo banners for the pop-ups: free Wikimedia Commons photos, credited ----------
  var PHOTOS = { markets: 'Farmers_and_Artisans_Market_at_Farmington_-_Michigan.jpg', garage: 'Yard_Sale_Northern_CA_2005.JPG',
    estate: 'Paris_-_Vintage_travel_gear_seller_at_the_marche_Dauphine_-_5212.jpg', events: 'Union_Square_street_fair.jpg', eat: 'Barbieri_-_ViaSophia25668.jpg' };
  var photoInfo = {};
  function photo(key) {
    if (!photoInfo[key]) photoInfo[key] = getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1200&titles=' + encodeURIComponent('File:' + PHOTOS[key]))
      .then(function (j) {
        var pg = j.query && j.query.pages, p0 = pg && pg[Object.keys(pg)[0]], i = p0 && p0.imageinfo && p0.imageinfo[0]; if (!i) throw new Error('none');
        var m = i.extmetadata || {}, txt = function (k) { var d = document.createElement('div'); d.innerHTML = (m[k] && m[k].value) || ''; return d.textContent.trim(); };
        return { src: i.thumburl || i.url, page: i.descriptionurl, by: txt('Artist').replace(/No machine-readable author provided\.?\s*/i, '').replace(/\s*assumed\b.*$/i, '').trim().slice(0, 60), lic: txt('LicenseShortName') };
      });
    return photoInfo[key];
  }
  function addBanner(box, key, caption) {
    if (!box || !PHOTOS[key]) return;
    var f = document.createElement('figure'); f.className = 'pt-ph pt-ph-' + key;
    f.innerHTML = '<div class="pt-ph-img"></div>' + (caption ? '<span class="pt-ph-cap">' + esc(caption) + '</span>' : '');
    box.insertBefore(f, box.firstChild);
    photo(key).then(function (x) {
      var im = new Image(); im.alt = ''; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
      im.onload = function () { f.classList.add('on'); }; im.src = x.src; f.querySelector('.pt-ph-img').appendChild(im);
      if (x.page) f.insertAdjacentHTML('beforeend', '<figcaption><a href="' + esc(x.page) + '" target="_blank" rel="noopener">Photo' + (x.by ? ': ' + esc(x.by) : '') + (x.lic ? ' · ' + esc(x.lic) : '') + ' · Wikimedia Commons</a></figcaption>');
    }).catch(function () {});
  }

  function openMarkets() {
    var b = openDlg('🥕', 'Farmers markets', 'Within 8 miles · USDA Local Food Directory', '<p class="pt-empty">Loading…</p>');
    S.data.markets.then(function (L) {
      b.innerHTML = L.length ? '<ul class="pt-list pt-biglist">' + L.map(function (m) {
        var map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.name + ' ' + (m.addr || ''));
        return '<li><a href="' + esc(map) + '" target="_blank" rel="noopener">' + esc(m.name) + '</a><span class="meta">' + esc([m.addr, m.mi != null ? m.mi.toFixed(1) + ' mi' : '', m.ebt ? 'takes SNAP/EBT' : '', m.organic ? 'organic' : ''].filter(Boolean).join(' · ')) + '</span>' +
          (m.about ? '<p class="pt-small">' + esc(m.about.length > 220 ? m.about.slice(0, 219) + '…' : m.about) + '</p>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="pt-empty">No farmers markets listed within 8 miles.</p>';
      addBanner(b, 'markets', L.length ? L.length + ' market' + (L.length === 1 ? '' : 's') + ' near you' : '');
    }, function () { b.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now.</p>'; });
  }
  // Dec 25: Farmers markets, Garage sales and Estate sales moved here from Around town
  function evMore() {
    return '<div class="ev-more"><button type="button" class="pt-g g-mk" data-open="markets"><span class="e" aria-hidden="true">🥕</span><span><b>Farmers markets</b><small data-mk-n2>Click to view</small></span></button>' +
      '<button type="button" class="pt-g g-gs" data-open="garage"><span class="e" aria-hidden="true">🏷️</span><span><b>Garage sales</b><small>Click to view</small></span></button>' +
      '<button type="button" class="pt-g g-es" data-open="estate"><span class="e" aria-hidden="true">🛋️</span><span><b>Estate sales</b><small>Click to view</small></span></button></div>';
  }
  function openEvents() {
    var b = openDlg('🎉', 'Local events', '', '<p class="pt-empty">Loading…</p>');
    var mkN = function () { if (S.data.markets) S.data.markets.then(function (L) { var s1 = b.querySelector('[data-mk-n2]'); if (s1) s1.textContent = L.length ? L.length + ' nearby' : 'None within 8 mi'; }).catch(function () {}); };
    S.data.events.then(function (x) {
      var e = x.events || [];
      $('#pt-dlg-sub').textContent = 'Near ' + ((x.places || [])[0] || 'you') + ' · plus markets and sales';
      if (!e.length) { b.innerHTML = evMore() + '<p class="pt-empty">No upcoming events are listed here yet.</p>'; mkN(); addBanner(b, 'events'); return; }
      setTimeout(mkN, 0);
      b.innerHTML = evMore() + '<ul class="pt-evcards">' + e.map(function (v) {
        var u = safeUrl(v.link), img = /^https:\/\//.test(v.image || '') ? v.image : '', when = v.start ? new Date(v.start + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + (v.time ? ' · ' + new Date('2000-01-01T' + v.time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '') : '') : (v.when || '');
        return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' : '<div>') +
          '<span class="ev-img">' + (img ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(img) + '" onerror="this.remove()">' : '') + '<span class="e" aria-hidden="true">🎉</span>' + (when ? '<span class="ev-when">' + esc(when) + '</span>' : '') + '</span>' +
          '<span class="ev-t"><b>' + esc(v.title) + '</b><small>' + esc([v.venue, v.address].filter(Boolean).join(' · ')) + '</small></span>' + (u ? '</a>' : '</div>') + '</li>';
      }).join('') + '</ul>';
    }, function () { b.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now.</p>'; });
  }
  function openSales(kind) {
    S.data.facts.then(function (f) {
      var city = f ? f.name : '', st = f ? f.state : '', where = city + ', ' + st;
      var links = kind === 'estate'
        ? [['EstateSales.net', 'Estate sales in ' + city + ', with photos, dates and addresses', 'https://www.estatesales.net/' + st + '/' + encodeURIComponent(city.replace(/ /g, '-')) + '/' + S.zip],
           ['Search the web', 'Estate sales near ' + where + ' this weekend', 'https://www.google.com/search?q=' + encodeURIComponent('estate sales near ' + where + ' this weekend')]]
        : [['Search the web', 'Garage and yard sales near ' + where + ' this weekend', 'https://www.google.com/search?q=' + encodeURIComponent('garage sales near ' + where + ' this weekend')],
           ['Craigslist', 'Garage & moving sales posted around ' + city, 'https://www.google.com/search?q=' + encodeURIComponent('site:craigslist.org garage sale ' + city + ' ' + st)],
           ['EstateSales.net', 'Some garage and moving sales are listed here too', 'https://www.estatesales.net/' + st + '/' + encodeURIComponent(city.replace(/ /g, '-')) + '/' + S.zip]];
      openDlg(kind === 'estate' ? '🛋️' : '🏷️', kind === 'estate' ? 'Estate sales' : 'Garage sales', 'Near ' + where + ' · opens in a new tab',
        '<ul class="pt-golist">' + links.map(function (l) { return '<li><a href="' + esc(l[2]) + '" target="_blank" rel="noopener"><b>' + esc(l[0]) + '</b><span>' + esc(l[1]) + '</span><i aria-hidden="true">→</i></a></li>'; }).join('') + '</ul>');
      addBanner($('#pt-dlg-body'), kind === 'estate' ? 'estate' : 'garage');
    });
  }
  function openEat() {
    S.data.facts.then(function (f) {
      var where = f ? f.name + ', ' + f.state : 'you';
      openDlg('🍽️', 'Places to eat', 'Near ' + where + ' · opens in a new tab',
        '<ul class="pt-golist">' +
        [['Google Maps', 'Top-rated restaurants near ' + where + ', with photos, menus and hours', 'https://www.google.com/maps/search/' + encodeURIComponent('best restaurants near ' + where)],
         ['Yelp', 'Restaurants in ' + where + ', with reviews and photos', 'https://www.yelp.com/search?find_desc=Restaurants&find_loc=' + encodeURIComponent(where)],
         ['OpenTable', 'Book a table near ' + where, 'https://www.opentable.com/s?term=' + encodeURIComponent(where)]]
          .map(function (l) { return '<li><a href="' + esc(l[2]) + '" target="_blank" rel="noopener"><b>' + esc(l[0]) + '</b><span>' + esc(l[1]) + '</span><i aria-hidden="true">→</i></a></li>'; }).join('') + '</ul>');
      addBanner($('#pt-dlg-body'), 'eat');
    });
  }
  function townOf(h) { return String(h.city || 'Other').replace(/_\d+$/, '').trim() || 'Other'; }
  function homesRows(x) {
    return (x.listings || []).filter(function (h) { return h && h.price; });
  }
  // Dec 29: photo cards. Listing photos belong to the listing sites, so each card shows the spot from above (USDA aerial photos, public domain)
  function homePic(h) { return h.lat != null && h.lon != null ? SB + '/functions/v1/home-aerial?lat=' + (+h.lat).toFixed(5) + '&lon=' + (+h.lon).toFixed(5) : ''; }
  function homeWhere(h, st) { return [h.address, h.unit, h.city, st, h.zip].filter(Boolean).join(' '); }
  // the usual price per square foot in each town with at least five homes to go by
  function homeUsual(rows) {
    var g = {}, out = {}; rows.forEach(function (h) { if (h.sqft && h.type !== 'Land') (g[townOf(h)] = g[townOf(h)] || []).push(h.price / h.sqft); });
    Object.keys(g).forEach(function (k) { if (g[k].length >= 5) out[k] = median(g[k]); }); return out;
  }
  var HOMES_SORT = { new: ['Newest first', function (a, c) { return (a.days == null ? 1e9 : a.days) - (c.days == null ? 1e9 : c.days); }], low: ['Lowest price', function (a, c) { return a.price - c.price; }], high: ['Highest price', function (a, c) { return c.price - a.price; }],
    big: ['Most space', function (a, c) { return (c.sqft || 0) - (a.sqft || 0); }], val: ['Lowest price per sq ft', function (a, c) { return (a.sqft && a.type !== 'Land' ? a.price / a.sqft : 1e9) - (c.sqft && c.type !== 'Land' ? c.price / c.sqft : 1e9); }] };
  function homeTile(h, st, usual) {
    var kind = hmKind(h), pp = h.sqft && kind !== 'land' ? h.price / h.sqft : 0, u = usual[townOf(h)], d = pp && u ? Math.round((pp / u - 1) * 100) : null, where = homeWhere(h, st), pic = homePic(h);
    var z = 'https://www.zillow.com/homes/' + encodeURIComponent(where) + '_rb/';
    var facts = [h.beds != null ? ['🛏️', h.beds + (h.beds === 1 ? ' bed' : ' beds')] : 0, h.baths != null ? ['🛁', h.baths + (h.baths === 1 ? ' bath' : ' baths')] : 0, h.sqft ? ['📐', num(h.sqft) + ' sq ft'] : hmLot(h) ? ['🌳', hmLot(h)] : 0].filter(Boolean);
    return '<li class="hc t' + hmTier(h.price) + '"><a class="hc-pic ' + kind + '" href="' + z + '" target="_blank" rel="noopener nofollow" title="Photos and details on Zillow"><span class="hc-ph" aria-hidden="true">' + (kind === 'land' ? '🌳' : kind === 'condo' ? '🏢' : '🏡') + '</span>' +
      (pic ? '<img src="' + pic + '" alt="" loading="lazy" decoding="async" width="480" height="300"><i class="hc-pin" aria-hidden="true"></i>' : '') +
      '<span class="hc-tag">' + esc(h.type || 'Home') + '</span>' + (h.days != null && h.days <= 7 ? '<span class="hc-new">New</span>' : '') + '<b class="hc-pr">' + esc(money(h.price)) + '</b></a>' +
      '<div class="hc-b"><p class="hc-ad"><b>' + esc([h.address, h.unit].filter(Boolean).join(' ') || 'Address not given') + '</b>' + esc([townOf(h), h.zip].filter(Boolean).join(' ')) + '</p>' +
      (facts.length ? '<p class="hc-f">' + facts.map(function (f) { return '<span><i aria-hidden="true">' + f[0] + '</i>' + esc(f[1]) + '</span>'; }).join('') + '</p>' : '') +
      '<p class="hc-m">' + [pp ? '$' + num(Math.round(pp)) + '/sq ft' + (d != null && Math.abs(d) >= 3 ? ' <em class="' + (d > 0 ? 'up' : 'dn') + '" title="Compared with the usual price per square foot of homes for sale in ' + esc(townOf(h)) + '">' + Math.abs(d) + '% ' + (d > 0 ? 'above' : 'below') + ' usual</em>' : '') : '', h.days != null ? num(h.days) + (h.days === 1 ? ' day' : ' days') + ' on market' : ''].filter(Boolean).join(' · ') + '</p>' +
      '<p class="hc-go"><a href="' + z + '" target="_blank" rel="noopener nofollow">📷 See photos ↗</a><button type="button" data-hcaddr="' + esc(where) + '">Address check</button></p></div></li>';
  }
  function openHomes(town) {
    var b = openDlg('🏡', 'Homes for sale near you', '', '<p class="pt-empty">Loading…</p>');
    $('#pt-dlg').classList.add('pt-wide');
    Promise.all([S.data.homes, S.data.facts]).then(function (r) {
      var x = r[0], f = r[1], all = homesRows(x), st = f ? f.state : '', usual = homeUsual(all), kind = 'all', sort = 'new', show = 24;
      var rows = town ? all.filter(function (h) { return townOf(h).toLowerCase() === town.toLowerCase(); }) : all;
      $('#pt-dlg-sub').textContent = (town ? town + ' · ' : '') + rows.length + ' for sale within ' + (x.miles || 10) + ' miles' + (x.fetched_at ? ' · updated ' + ago(x.fetched_at) : '');
      // Dec 29: the other house-hunting tools, one click away
      var tools = '<div class="hh-row" role="group" aria-label="More for house hunting">' + (all.length ? '<button type="button" class="pt-btn pt-btn-sm" data-open="homemap">🗺️ Open-house map</button>' : '') +
        '<button type="button" class="pt-btn pt-btn-sm" data-open="schools">🏫 Schools &amp; essentials by ZIP</button></div>';
      if (!rows.length) { b.innerHTML = tools + '<p class="pt-empty">No saved listings for this area yet.</p>'; return; }
      var n = { all: rows.length, house: 0, condo: 0, land: 0 }; rows.forEach(function (h) { n[hmKind(h)]++; });
      b.innerHTML = tools + (town ? '<p><button type="button" class="pt-btn pt-btn-sm" data-homes-all>← All towns</button></p>' : '') +
        '<div class="hc-bar"><div class="hm-bar" role="group" aria-label="Kind of home"></div><label>Sort <select>' + Object.keys(HOMES_SORT).map(function (k) { return '<option value="' + k + '">' + HOMES_SORT[k][0] + '</option>'; }).join('') + '</select></label></div>' +
        '<ul class="hc-grid"></ul><p class="hc-more"></p><p class="pt-small">Pictures show each spot from above (USDA aerial photos, public domain); the pin is the listing’s map position, and newer homes may not be in the picture yet. “See photos” opens the listing on Zillow. Listings from RentCast.</p>';
      function paint() {
        var L = rows.filter(function (h) { return kind === 'all' || hmKind(h) === kind; }).sort(HOMES_SORT[sort][1]);
        b.querySelector('.hm-bar').innerHTML = [['all', 'All homes'], ['house', '🏡 Houses'], ['condo', '🏢 Condos & townhomes'], ['land', '🌳 Land']].filter(function (k) { return n[k[0]]; }).map(function (k) { return '<button type="button" data-hck="' + k[0] + '" aria-pressed="' + (k[0] === kind) + '">' + esc(k[1]) + '<small>' + n[k[0]] + '</small></button>'; }).join('');
        b.querySelector('.hc-grid').innerHTML = L.slice(0, show).map(function (h) { return homeTile(h, st, usual); }).join('');
        b.querySelectorAll('.hc-pic img').forEach(function (i) { i.onload = function () { i.classList.add('ok'); }; i.onerror = function () { var p = i.parentNode.querySelector('.hc-pin'); if (p) p.remove(); i.remove(); }; });
        b.querySelector('.hc-more').innerHTML = L.length > show ? '<button type="button" class="pt-btn" data-hcmore>Show more homes (' + (L.length - show) + ' left)</button>' : '';
      }
      b.querySelector('.hc-bar select').onchange = function () { sort = this.value; show = 24; paint(); };
      dlgClick(b, 'homes', function (e) {
        var k = e.target.closest('[data-hck]'), a = e.target.closest('[data-hcaddr]');
        if (k) { kind = k.dataset.hck; show = 24; paint(); } else if (a) openAddr(a.dataset.hcaddr); else if (e.target.closest('[data-hcmore]')) { show += 24; paint(); }
      });
      paint();
    }, function () { b.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now.</p>'; });
  }
  // ---------- Dec 22: Address report: paste an address, see everything we know about that spot in one place ----------
  // ---------- Dec 23: Comics, Games and Quiz (below Today's wellness) ----------
  // Comics: xkcd by Randall Munroe (CC BY-NC 2.5) through /api/mlc-comic. Games: Sudoku and Word search, made here in the
  // browser, a new puzzle each day (the same for everyone). Quiz: five questions from the Open Trivia Database (CC BY-SA 4.0).
  var FUN = { comic: null, src: 'xkcd', page: 0 };
  try { FUN.src = localStorage.getItem('mlc-comic-src') || 'xkcd'; } catch (e) { /* off */ }
  var CSRC = [['xkcd', 'xkcd (science & life)'], ['turnoff', 'Tech & office (turnoff.us)'], ['world', 'Around the world'], ['pepper', 'Pepper&Carrot (fantasy)'], ['classic', 'Classic Sunday strips']];
  // Dec 23: the World tab's series
  var WSER = [['sw', 'Sandra and Woo · Germany'], ['mm', 'Max und Moritz · Germany, 1865'], ['tp', 'Töpffer · Switzerland, 1830s'], ['as', 'Ally Sloper · Britain, 1870s'], ['gt', 'Gaganendranath Tagore · India, 1910s']];
  FUN.ws = 'sw'; try { FUN.ws = localStorage.getItem('mlc-comic-world') || 'sw'; } catch (e) { /* off */ }
  // Dec 25: Gaganendranath Tagore's cartoons (India, 1910s–20s, public domain), read straight from Wikimedia Commons
  function gtComic(n) {
    if (!FUN.gt) FUN.gt = getJSON('https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=Category:Cartoons_by_Gaganendranath_Tagore&gcmtype=file&gcmlimit=100&prop=imageinfo&iiprop=url&iiurlwidth=1000&format=json&origin=*')
      .then(function (j) {
        return Object.keys((j && j.query && j.query.pages) || {}).map(function (k) { return j.query.pages[k]; })
          .filter(function (p) { return /\.(jpe?g|png|gif|tiff?)$/i.test(p.title) && p.imageinfo && p.imageinfo[0]; })
          .sort(function (a, b) { return a.title.localeCompare(b.title); });
      });
    return FUN.gt.then(function (L) {
      if (!L.length) return null;
      var i = n ? Math.min(L.length, Math.max(1, n)) : 1, p = L[i - 1], ii = p.imageinfo[0];
      var name = p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '').replace(/\s*-\s*cartoon by Gaganendranath Tagore.*$/i, '');
      var img = /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(ii.thumburl || '') ? ii.thumburl : ii.url;
      return { src: 'world', s: 'gt', num: i, total: L.length, title: name.charAt(0).toUpperCase() + name.slice(1), img: img, alt: name,
        link: ii.descriptionurl, credit: 'Cartoon by Gaganendranath Tagore (1867–1938) · public domain (Wikimedia Commons)' };
    });
  }
  function comicLoad(b, n, src, page) {
    if (src) { FUN.src = src; try { localStorage.setItem('mlc-comic-src', src); } catch (e) { /* off */ } }
    var body = b.querySelector('.cm-body'); if (body) body.classList.add('busy');
    (FUN.src === 'world' && FUN.ws === 'gt' ? gtComic(n) : getJSON('/api/mlc-comic?src=' + FUN.src + (FUN.src === 'world' ? '&s=' + FUN.ws : '') + (n ? '&n=' + n : ''))).then(function (c) {
      if (!c || !c.num) throw new Error('none');
      if (c.img && c.img.charAt(0) === '/' && c.s === 'sw') c.img = 'https://www.sandraandwoo.com' + c.img;   // an early answer had a short address
      FUN.comic = c; FUN.page = page === 'last' && c.pages ? c.pages.length - 1 : 0;
      comicDraw(b);
    }).catch(function () { b.innerHTML = comicTabs() + '<p class="pt-empty">The comic couldn’t be loaded right now.</p>'; });
  }
  function comicTabs() {
    // Dec 23: two plain drop-downs instead of rows of chips: which comic, and (for Around the world) which series
    return '<div class="cm-pick"><label><span>Comic</span><select data-cmsel aria-label="Which comic">' + CSRC.map(function (s) { return '<option value="' + s[0] + '"' + (FUN.src === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>'; }).join('') + '</select></label>' +
      (FUN.src === 'world' ? '<label><span>Series</span><select data-cmwsel aria-label="Which series">' + WSER.map(function (s) { return '<option value="' + s[0] + '"' + (FUN.ws === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>'; }).join('') + '</select></label>' : '') + '</div>';
  }
  function comicDraw(b) {
    var c = FUN.comic, pg = c.pages ? c.pages[FUN.page] : c.img, multi = c.pages && c.pages.length > 1;
    var info = c.src === 'xkcd' ? '#' + c.num + ' · ' + new Date(c.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : c.src === 'pepper' ? 'page ' + (FUN.page + 1) + ' of ' + c.pages.length : c.num + ' of ' + c.total;
    var first = c.num <= 1 && (!multi || FUN.page === 0), last = c.num >= c.total && (!multi || FUN.page === c.pages.length - 1);
    b.innerHTML = '<div class="cm-body">' + comicTabs() + '<p class="cm-t"><b>' + esc(c.title) + '</b><span>' + esc(info) + '</span></p>' +
      '<button type="button" class="cm-pic" data-cm-zoom title="' + esc(c.alt || c.title) + '"><img src="' + esc(pg) + '" alt="' + esc(c.title + (c.alt ? '. ' + c.alt : '')) + '" referrerpolicy="no-referrer" loading="lazy"></button>' +
      '<div class="cm-nav"><button type="button" data-cm="prev" aria-label="Back"' + (first ? ' disabled' : '') + '>‹</button><button type="button" data-cm="rand">🎲 Random</button>' +
      '<button type="button" data-cm="next" aria-label="Forward"' + (last ? ' disabled' : '') + '>›</button><button type="button" data-cm="today"' + ((c.src === 'xkcd' || c.src === 'turnoff' || (c.src === 'world' && c.s === 'sw')) && c.num < c.total ? '' : ' hidden') + '>Latest</button></div>' +
      '<p class="pt-small cm-src"><a href="' + esc(c.link) + '" target="_blank" rel="noopener">' + esc(c.credit) + '</a></p></div>';
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.matches) return;
    if (t.matches('[data-cmsel]')) comicLoad(t.closest('[data-body]'), 0, t.value);
    if (t.matches('[data-cmwsel]')) { FUN.ws = t.value; try { localStorage.setItem('mlc-comic-world', FUN.ws); } catch (er) { /* off */ } comicLoad(t.closest('[data-body]'), 0, 'world'); }
  });
  document.addEventListener('click', function (e) {
    var s = e.target.closest('[data-cms]'), t = e.target.closest('[data-cm]'), z = e.target.closest('[data-cm-zoom]');
    if (s) { comicLoad(s.closest('[data-body]'), 0, s.dataset.cms); return; }
    var w = e.target.closest('[data-cmw]');
    if (w) { FUN.ws = w.dataset.cmw; try { localStorage.setItem('mlc-comic-world', FUN.ws); } catch (er) { /* off */ } comicLoad(w.closest('[data-body]'), 0, 'world'); return; }
    if (z && FUN.comic) { var c = FUN.comic, im = c.pages ? c.pages[FUN.page] : c.img; openDlg('😄', c.title, c.credit, '<figure class="cm-big"><img src="' + esc(im) + '" alt="' + esc(c.title) + '" referrerpolicy="no-referrer">' + (c.alt && c.src === 'xkcd' ? '<figcaption>' + esc(c.alt) + '</figcaption>' : '') + '</figure>'); $('#pt-dlg').classList.add('pt-wide'); return; }
    if (!t || !FUN.comic) return;
    var b = t.closest('[data-body]'), cm = FUN.comic, k = t.dataset.cm, multi = cm.pages && cm.pages.length > 1;
    if (k === 'prev') { if (multi && FUN.page > 0) { FUN.page--; comicDraw(b); } else comicLoad(b, Math.max(1, cm.num - 1), null, 'last'); }
    if (k === 'next') { if (multi && FUN.page < cm.pages.length - 1) { FUN.page++; comicDraw(b); } else comicLoad(b, Math.min(cm.total, cm.num + 1)); }
    if (k === 'today') comicLoad(b, 0);
    if (k === 'rand') { var r; do { r = 1 + Math.floor(Math.random() * cm.total); } while ((cm.src === 'xkcd' && r === 404) || (r === cm.num && cm.total > 1)); comicLoad(b, r); }
  });

  // seeded random, so today's puzzle is the same for everyone
  function seeded(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }

  // ---- Sudoku ----
  function sudoku(level) {
    var rnd = seeded('sudoku|' + level + '|' + today()), g = new Array(81).fill(0);
    function ok(g, i, v) { var r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3; for (var k = 0; k < 9; k++) { if (g[r * 9 + k] === v || g[k * 9 + c] === v || g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === v) return false; } return true; }
    (function fill(i) { if (i === 81) return true; var vs = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd); for (var k = 0; k < 9; k++) { if (ok(g, i, vs[k])) { g[i] = vs[k]; if (fill(i + 1)) return true; g[i] = 0; } } return false; })(0);
    var sol = g.slice(), p = g.slice(), cells = shuffle(Array.from({ length: 81 }, function (_, i) { return i; }), rnd), keep = { easy: 40, medium: 32, hard: 27 }[level] || 36;
    function count(g, lim) { var i = g.indexOf(0); if (i < 0) return 1; var n = 0; for (var v = 1; v <= 9 && n < lim; v++) { if (ok(g, i, v)) { g[i] = v; n += count(g, lim - n); g[i] = 0; } } return n; }
    var filled = 81;
    for (var c = 0; c < 81 && filled > keep; c++) { var i = cells[c], was = p[i]; p[i] = 0; if (count(p.slice(), 2) !== 1) p[i] = was; else filled--; }
    return { puzzle: p, solution: sol };
  }
  function openSudoku(level) {
    var s = sudoku(level), key = 'mlc-sdk-' + level + '-' + today(), saved = null;
    try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { saved = null; }
    var b = openDlg('🔢', 'Sudoku · ' + level.charAt(0).toUpperCase() + level.slice(1), 'Today’s puzzle · fill every row, column and box with 1 to 9',
      '<div class="sdk"><div class="sdk-g" role="grid" aria-label="Sudoku grid">' + s.puzzle.map(function (v, i) {
        var u = saved && saved[i] ? saved[i] : '';
        return v ? '<span class="sdk-c giv" data-i="' + i + '">' + v + '</span>' : '<input class="sdk-c" data-i="' + i + '" inputmode="numeric" maxlength="1" aria-label="Row ' + (Math.floor(i / 9) + 1) + ' column ' + (i % 9 + 1) + '" value="' + u + '">';
      }).join('') + '</div><div class="sdk-bar"><button type="button" class="pt-btn pt-btn-sm" data-sdk="check">Check</button><button type="button" class="pt-btn pt-btn-sm ghost" data-sdk="clear">Start over</button><span class="sdk-msg" aria-live="polite"></span></div></div>');
    $('#pt-dlg').classList.add('pt-wide');
    var g = b.querySelector('.sdk-g'), msg = b.querySelector('.sdk-msg');
    function save() { var a = {}; [].slice.call(g.querySelectorAll('input')).forEach(function (x) { if (x.value) a[x.dataset.i] = x.value; }); try { localStorage.setItem(key, JSON.stringify(a)); } catch (e) { /* off */ } }
    g.addEventListener('input', function (e) { var x = e.target; x.value = x.value.replace(/[^1-9]/g, '').slice(-1); x.classList.remove('bad'); save(); msg.textContent = '';
      if ([].slice.call(g.querySelectorAll('input')).every(function (y) { return +y.value === s.solution[y.dataset.i]; })) msg.innerHTML = '<b>🎉 Solved! Come back tomorrow for a new one.</b>'; });
    g.addEventListener('keydown', function (e) {
      var x = e.target; if (!x.dataset || x.dataset.i == null) return;
      var i = +x.dataset.i, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key]; if (!d) return;
      e.preventDefault(); for (var j = i + d; j >= 0 && j < 81; j += d) { var y = g.querySelector('input[data-i="' + j + '"]'); if (y) { y.focus(); break; } }
    });
    dlgClick(b, 'sdk', function (e) {
      var k = e.target.closest('[data-sdk]'); if (!k) return;
      if (k.dataset.sdk === 'clear') { [].slice.call(g.querySelectorAll('input')).forEach(function (x) { x.value = ''; x.classList.remove('bad'); }); save(); msg.textContent = ''; }
      if (k.dataset.sdk === 'check') { var bad = 0, empty = 0; [].slice.call(g.querySelectorAll('input')).forEach(function (x) { if (!x.value) empty++; else if (+x.value !== s.solution[x.dataset.i]) { bad++; x.classList.add('bad'); } });
        msg.textContent = bad ? bad + ' square' + (bad > 1 ? 's' : '') + ' to fix (in red)' : empty ? 'So far so good · ' + empty + ' to go' : '🎉 Solved!'; }
    });
  }

  // ---- Solitaire (Klondike, draw one) ---- Dec 26: made here; click a card, then where it should go (double-click sends it up)
  var SOL_S = [['♠', 0, 'spades'], ['♥', 1, 'hearts'], ['♦', 1, 'diamonds'], ['♣', 0, 'clubs']];
  var SOL_R = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SOL_N = ['', 'Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
  function openSolitaire() {
    var b = openDlg('🃏', 'Solitaire', 'Klondike, draw one · build the four piles from Ace to King', '<div class="sol"></div>');
    var root = b.querySelector('.sol'), st = null, sel = null, hist = [];
    var red = function (c) { return SOL_S[c.s][1]; }, name = function (c) { return SOL_N[c.r] + ' of ' + SOL_S[c.s][2]; };
    function deal() {
      var d = []; for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) d.push({ s: s, r: r, up: false });
      for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; }
      st = { stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []], moves: 0, won: false };
      for (var c = 0; c < 7; c++) for (var k = 0; k <= c; k++) { var x = d.pop(); x.up = k === c; st.tab[c].push(x); }
      st.stock = d; hist = []; sel = null; draw();
    }
    function snap() { hist.push(JSON.stringify(st)); if (hist.length > 300) hist.shift(); }
    function canTab(c, col) { var t = col[col.length - 1]; return t ? t.up && red(t) !== red(c) && t.r === c.r + 1 : c.r === 13; }
    function canFound(c, f) { var t = f[f.length - 1]; return t ? t.s === c.s && t.r === c.r - 1 : c.r === 1; }
    function cardsOf(p) { return p.w ? st.waste.slice(-1) : p.f != null ? st.found[p.f].slice(-1) : st.tab[p.t].slice(p.k); }
    function take(p) { if (p.w) st.waste.pop(); else if (p.f != null) st.found[p.f].pop(); else { st.tab[p.t].splice(p.k); var col = st.tab[p.t]; if (col.length) col[col.length - 1].up = true; } }
    function move(p, dest, di) {
      var cs = cardsOf(p), c = cs[0]; if (!c) return false;
      if (dest === 'f') { if (cs.length !== 1 || !canFound(c, st.found[di])) return false; }
      else { if (p.t === di || !canTab(c, st.tab[di])) return false; }
      snap(); take(p); (dest === 'f' ? st.found[di] : st.tab[di]).push.apply(dest === 'f' ? st.found[di] : st.tab[di], cs);
      st.moves++; sel = null;
      if (st.found.every(function (f) { return f.length === 13; })) st.won = true;
      draw(); return true;
    }
    function toFound(p) { for (var i = 0; i < 4; i++) if (move(p, 'f', i)) return true; return false; }
    function pos(el) {   // which pile a clicked element belongs to
      if (el.hasAttribute('data-w')) return { w: 1 };
      if (el.hasAttribute('data-f')) return { f: +el.getAttribute('data-f') };
      if (el.hasAttribute('data-t')) { var a = el.getAttribute('data-t').split(':'); return { t: +a[0], k: +a[1] }; }
      return null;
    }
    var same = function (a, b2) { return a && b2 && a.w === b2.w && a.f === b2.f && a.t === b2.t && a.k === b2.k; };
    function card(c, attr, extra) {
      if (!c.up) return '<button type="button" class="sc back" ' + attr + ' style="' + (extra || '') + '" aria-label="Face-down card"></button>';
      return '<button type="button" class="sc' + (red(c) ? ' red' : '') + '" ' + attr + ' style="' + (extra || '') + '" aria-label="' + name(c) + '"><span class="r">' + SOL_R[c.r] + '</span><span class="s">' + SOL_S[c.s][0] + '</span><span class="big">' + SOL_S[c.s][0] + '</span></button>';
    }
    function draw() {
      var W = root.clientWidth || 640, cw = Math.max(38, Math.min(84, Math.floor((W - 6 * 8) / 7))), ch = Math.round(cw * 1.4), dn = Math.round(cw * 0.16), upo = Math.round(cw * 0.32);
      root.style.setProperty('--cw', cw + 'px'); root.style.setProperty('--ch', ch + 'px');
      var w = st.waste[st.waste.length - 1], tall = 0;
      var tab = st.tab.map(function (col, i) {
        var y = 0, h = col.map(function (c, k) {
          var p = { t: i, k: k }, s1 = sel && sel.t === i && k >= sel.k;
          var html = card(c, 'data-t="' + i + ':' + k + '"' + (s1 ? ' data-sel' : ''), 'top:' + y + 'px');
          y += c.up ? upo : dn; return html;
        }).join('');
        tall = Math.max(tall, y - (col.length ? (col[col.length - 1].up ? upo : dn) : 0) + ch);
        return '<div class="sol-col" data-tslot="' + i + '">' + (col.length ? '' : '<span class="sol-slot">K</span>') + h + '</div>';
      }).join('');
      root.innerHTML = '<div class="sol-top"><button type="button" class="sol-stock' + (st.stock.length ? '' : ' empty') + '" data-stock aria-label="' + (st.stock.length ? 'Draw a card (' + st.stock.length + ' left)' : 'Turn the pile over') + '">' + (st.stock.length ? '' : '↻') + '</button>' +
        '<div class="sol-waste">' + (w ? card(w, 'data-w' + (sel && sel.w ? ' data-sel' : '')) : '<span class="sol-slot"></span>') + '</div><span class="sol-gap"></span>' +
        st.found.map(function (f, i) { var t = f[f.length - 1]; return '<div class="sol-found" data-fslot="' + i + '">' + (t ? card(t, 'data-f="' + i + '"' + (sel && sel.f === i ? ' data-sel' : '')) : '<span class="sol-slot">' + SOL_S[i][0] + '</span>') + '</div>'; }).join('') + '</div>' +
        '<div class="sol-tab" style="height:' + Math.max(ch * 2, tall + 8) + 'px">' + tab + '</div>' +
        '<div class="sol-bar"><span>' + st.moves + ' moves · ' + st.found.reduce(function (n, f) { return n + f.length; }, 0) + ' of 52 up</span>' +
        '<button type="button" data-sol="undo"' + (hist.length ? '' : ' disabled') + '>↶ Undo</button><button type="button" data-sol="new">New game</button></div>' +
        (st.won ? '<div class="sol-win" role="status">🎉 You won in ' + st.moves + ' moves! <button type="button" data-sol="new">Play again</button></div>' : '');
    }
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-sol]');
      if (a) { if (a.getAttribute('data-sol') === 'new') deal(); else if (hist.length) { st = JSON.parse(hist.pop()); sel = null; draw(); } return; }
      if (e.target.closest('[data-stock]')) {
        snap(); if (st.stock.length) { var c = st.stock.pop(); c.up = true; st.waste.push(c); }
        else { if (!st.waste.length) { hist.pop(); return; } st.stock = st.waste.reverse().map(function (x) { x.up = false; return x; }); st.waste = []; }
        st.moves++; sel = null; draw(); return;
      }
      var el = e.target.closest('.sc'), p = el ? pos(el) : null;
      if (el && el.classList.contains('back')) {   // a face-down card on top of its column turns over
        var col = st.tab[p.t]; if (p.k === col.length - 1) { snap(); col[p.k].up = true; sel = null; draw(); } return;
      }
      if (sel) {
        var dest = p ? (p.f != null ? ['f', p.f] : p.t != null ? ['t', p.t] : null) : null;
        if (!dest) { var fs = e.target.closest('[data-fslot]'), ts = e.target.closest('[data-tslot]'); dest = fs ? ['f', +fs.getAttribute('data-fslot')] : ts ? ['t', +ts.getAttribute('data-tslot')] : null; }
        if (same(sel, p)) { if (!toFound(sel)) { sel = null; draw(); } return; }
        if (dest && move(sel, dest[0], dest[1])) return;
        sel = p && el ? p : null; draw(); return;
      }
      if (p) { sel = p; draw(); }
    });
    root.addEventListener('dblclick', function (e) { var el = e.target.closest('.sc:not(.back)'), p = el && pos(el); if (p && (p.w || p.f == null) && (p.w || p.k === st.tab[p.t].length - 1)) { sel = p; if (!toFound(p)) { sel = null; draw(); } } });
    // Dec 26: drag and drop (mouse or touch): pick up a face-up card (and the cards on it) and drop it on a pile; clicking still works
    var drag = null, noClick = false;
    root.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var el = e.target.closest('.sc:not(.back)'), p = el && pos(el); if (!p) return;
      drag = { p: p, x: e.clientX, y: e.clientY, on: false, els: [], id: e.pointerId };
      if (p.t != null) for (var k = p.k; k < st.tab[p.t].length; k++) { var q = root.querySelector('[data-t="' + p.t + ':' + k + '"]'); if (q) drag.els.push(q); } else drag.els = [el];
    });
    root.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) { if (dx * dx + dy * dy < 36) return; drag.on = true; try { root.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } drag.els.forEach(function (q) { q.classList.add('sol-drag'); }); }
      e.preventDefault();
      drag.els.forEach(function (q) { q.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; });
    });
    function dropAt(e) {
      var d = drag; drag = null; if (!d || !d.on) return;
      noClick = true; setTimeout(function () { noClick = false; }, 0);
      d.els.forEach(function (q) { q.style.visibility = 'hidden'; });
      var under = document.elementFromPoint(e.clientX, e.clientY);
      d.els.forEach(function (q) { q.style.visibility = ''; });
      var fs = under && under.closest('[data-fslot]'), ts = under && under.closest('[data-tslot]');
      var ok = fs ? move(d.p, 'f', +fs.getAttribute('data-fslot')) : ts ? move(d.p, 't', +ts.getAttribute('data-tslot')) : false;
      if (!ok) { sel = null; draw(); }
    }
    root.addEventListener('pointerup', dropAt);
    root.addEventListener('pointercancel', function () { if (drag) { drag = null; draw(); } });
    root.addEventListener('click', function (e) { if (noClick) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    setTimeout(deal, 0);
  }

  // ---- Sweet Swap (match-3) ---- Dec 26: an original sweets game made here; line up 3 or more of the same sweet
  var SW_N = 8, SW_K = 6, SW_MOVES = 25, SW_GOAL = 4000;
  function openSwap() {
    var b = openDlg('🍬', 'Sweet Swap', 'Swap two neighboring sweets to line up 3 or more · 4 in a row makes a striped sweet, 5 makes a sprinkle ball', '<div class="sw"></div>');
    var root = b.querySelector('.sw'), cells = [], els = {}, nid = 1, score = 0, moves = SW_MOVES, busy = false, pick = -1, cs = 40, best = 0;
    try { best = +localStorage.getItem('mlc-swap-best') || 0; } catch (e) { best = 0; }
    var rnd = function () { return Math.floor(Math.random() * SW_K); }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var mk = function (t, sp) { return { t: t, sp: sp || '', id: nid++ }; };
    function fresh() {
      cells = []; for (var i = 0; i < SW_N * SW_N; i++) {
        var t; do { t = rnd(); } while ((i % SW_N >= 2 && cells[i - 1].t === t && cells[i - 2].t === t) || (i >= 2 * SW_N && cells[i - SW_N].t === t && cells[i - 2 * SW_N].t === t));
        cells.push(mk(t));
      }
      if (!hasMove()) return fresh();
    }
    function shell() {
      var W = Math.min(root.clientWidth || 440, 440); cs = Math.floor(W / SW_N);
      root.innerHTML = '<div class="sw-bar"><span><b class="sw-score">0</b> points</span><span class="sw-goal">Goal ' + SW_GOAL.toLocaleString() + '</span><span><b class="sw-moves">' + moves + '</b> moves left</span></div>' +
        '<div class="sw-board" role="grid" aria-label="Sweet Swap board" style="width:' + cs * SW_N + 'px;height:' + cs * SW_N + 'px;--cs:' + cs + 'px"></div>' +
        '<div class="sw-foot"><span class="sw-best">Best: ' + best.toLocaleString() + '</span><button type="button" data-sw="new">New game</button></div>';
      els = {};
    }
    function place(el, i) { el.style.transform = 'translate(' + (i % SW_N) * cs + 'px,' + Math.floor(i / SW_N) * cs + 'px)'; }
    function render(spawnFrom) {   // keeps each sweet's element so swaps and falls animate
      var bd = root.querySelector('.sw-board'), seen = {};
      cells.forEach(function (c, i) {
        if (!c) return; seen[c.id] = 1;
        var el = els[c.id];
        if (!el) {
          el = document.createElement('button'); el.type = 'button'; el.className = 'sw-c'; els[c.id] = el; bd.appendChild(el);
          var from = spawnFrom && spawnFrom[c.id]; if (from != null) { el.style.transition = 'none'; el.style.transform = 'translate(' + (i % SW_N) * cs + 'px,' + (from * cs) + 'px)'; el.getBoundingClientRect(); el.style.transition = ''; }
        }
        el.className = 'sw-c t' + c.t + (c.sp ? ' sp-' + c.sp : '') + (pick === i ? ' picked' : '');
        el.setAttribute('data-i', i); el.setAttribute('aria-label', (c.sp === 'b' ? 'Sprinkle ball' : ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'][c.t] + ' sweet' + (c.sp ? ', striped' : '')) + ', row ' + (Math.floor(i / SW_N) + 1) + ', column ' + (i % SW_N + 1));
        el.innerHTML = '<i></i>'; place(el, i);
      });
      Object.keys(els).forEach(function (k) { if (!seen[k]) { var e2 = els[k]; delete els[k]; e2.classList.add('pop'); setTimeout(function () { e2.remove(); }, 220); } });
      root.querySelector('.sw-score').textContent = score.toLocaleString(); root.querySelector('.sw-moves').textContent = moves;
    }
    function runs() {   // lines of 3+ (sprinkle balls don't match by color)
      var out = [], n = SW_N, at = function (r, c) { var x = cells[r * n + c]; return x && x.sp !== 'b' ? x.t : -1; };
      for (var r = 0; r < n; r++) for (var c = 0; c < n;) { var t = at(r, c), e = c; while (e + 1 < n && t >= 0 && at(r, e + 1) === t) e++; if (t >= 0 && e - c >= 2) { var L = []; for (var k = c; k <= e; k++) L.push(r * n + k); out.push({ d: 'h', L: L }); } c = e + 1; }
      for (var c2 = 0; c2 < n; c2++) for (var r2 = 0; r2 < n;) { var t2 = at(r2, c2), e2 = r2; while (e2 + 1 < n && t2 >= 0 && at(e2 + 1, c2) === t2) e2++; if (t2 >= 0 && e2 - r2 >= 2) { var L2 = []; for (var k2 = r2; k2 <= e2; k2++) L2.push(k2 * n + c2); out.push({ d: 'v', L: L2 }); } r2 = e2 + 1; }
      return out;
    }
    function hasMove() {
      for (var i = 0; i < cells.length; i++) { if (cells[i].sp === 'b') return true;
        var nb = [i % SW_N < SW_N - 1 ? i + 1 : -1, i + SW_N < cells.length ? i + SW_N : -1];
        for (var j = 0; j < 2; j++) { var o = nb[j]; if (o < 0) continue; var t = cells[i]; cells[i] = cells[o]; cells[o] = t; var ok = runs().length > 0; cells[o] = cells[i]; cells[i] = t; if (ok) return true; } }
      return false;
    }
    function blast(set, i) {   // striped sweets clear their whole row or column when they go
      var c = cells[i]; if (!c || set[i]) return; set[i] = 1;
      if (c.sp === 'h') for (var k = 0; k < SW_N; k++) blast(set, Math.floor(i / SW_N) * SW_N + k);
      if (c.sp === 'v') for (var k2 = 0; k2 < SW_N; k2++) blast(set, k2 * SW_N + i % SW_N);
    }
    async function settle(swapped) {
      var combo = 1;
      for (;;) {
        var R = runs(); if (!R.length) break;
        var set = {}, keep = {};
        R.forEach(function (run) {
          var at = run.L.filter(function (x) { return swapped && swapped.indexOf(x) >= 0; })[0]; if (at == null) at = run.L[Math.floor(run.L.length / 2)];
          if (run.L.length >= 5) keep[at] = mk(-1, 'b');
          else if (run.L.length === 4 && !keep[at]) keep[at] = mk(cells[at].t, run.d === 'h' ? 'v' : 'h');
          run.L.forEach(function (x) { blast(set, x); });
        });
        var n = Object.keys(set).length; score += n * 60 * combo;
        Object.keys(set).forEach(function (k) { cells[k] = null; });
        Object.keys(keep).forEach(function (k) { cells[k] = keep[k]; });
        render(); await wait(200);
        drop(); combo++; swapped = null; await wait(260);
      }
      if (!hasMove()) { await wait(200); fresh(); shell(); render(); }
    }
    function drop() {
      var spawn = {};
      for (var c = 0; c < SW_N; c++) {
        var col = []; for (var r = SW_N - 1; r >= 0; r--) { var x = cells[r * SW_N + c]; if (x) col.push(x); }
        var add = SW_N - col.length; for (var a = 0; a < add; a++) { var nx = mk(rnd()); spawn[nx.id] = -1 - a; col.push(nx); }
        for (var r2 = SW_N - 1, k = 0; r2 >= 0; r2--, k++) cells[r2 * SW_N + c] = col[k];
      }
      render(spawn);
    }
    async function bomb(bi, oi) {   // a sprinkle ball clears every sweet of the color it's swapped with
      var t = cells[oi].sp === 'b' ? -2 : cells[oi].t, set = {};
      cells.forEach(function (c, i) { if (c && (t === -2 || c.t === t || i === bi)) blast(set, i); });
      score += Object.keys(set).length * 80;
      Object.keys(set).forEach(function (k) { cells[k] = null; }); render(); await wait(200); drop(); await wait(260); await settle(null);
    }
    async function trySwap(a, o) {
      if (busy || moves <= 0) return; busy = true; pick = -1;
      var t = cells[a]; cells[a] = cells[o]; cells[o] = t; render(); await wait(190);
      if (cells[a].sp === 'b' || cells[o].sp === 'b') { moves--; await bomb(cells[a].sp === 'b' ? a : o, cells[a].sp === 'b' ? o : a); }
      else if (runs().length) { moves--; await settle([a, o]); }
      else { t = cells[a]; cells[a] = cells[o]; cells[o] = t; render(); await wait(190); }
      busy = false; render();
      if (moves <= 0) over();
    }
    function over() {
      if (score > best) { best = score; try { localStorage.setItem('mlc-swap-best', String(best)); } catch (e) { /* storage off */ } }
      var stars = score >= SW_GOAL * 2 ? 3 : score >= SW_GOAL * 1.4 ? 2 : score >= SW_GOAL ? 1 : 0;
      var o = document.createElement('div'); o.className = 'sw-over'; o.setAttribute('role', 'status');
      o.innerHTML = '<b>' + (stars ? '⭐'.repeat(stars) + ' Sweet!' : 'Out of moves') + '</b><span>' + score.toLocaleString() + ' points' + (stars ? '' : ' · goal ' + SW_GOAL.toLocaleString()) + '</span><button type="button" data-sw="new">Play again</button>';
      root.querySelector('.sw-board').appendChild(o); root.querySelector('.sw-best').textContent = 'Best: ' + best.toLocaleString();
    }
    function start() { score = 0; moves = SW_MOVES; pick = -1; busy = false; fresh(); shell(); render(); }
    var adj = function (a, o) { return (Math.abs(a - o) === 1 && Math.floor(a / SW_N) === Math.floor(o / SW_N)) || Math.abs(a - o) === SW_N; };
    var down = null;
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-sw="new"]')) return start();
      var el = e.target.closest('.sw-c'); if (!el || busy) return;
      var i = +el.getAttribute('data-i');
      if (pick < 0) { pick = i; render(); return; }
      if (pick === i) { pick = -1; render(); return; }
      if (adj(pick, i)) trySwap(pick, i); else { pick = i; render(); }
    });
    root.addEventListener('pointerdown', function (e) { var el = e.target.closest('.sw-c'); if (el) down = { i: +el.getAttribute('data-i'), x: e.clientX, y: e.clientY }; });
    root.addEventListener('pointermove', function (e) {
      if (!down || busy) return; var dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.4) return;
      var i = down.i, o = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (i % SW_N < SW_N - 1 ? i + 1 : -1) : (i % SW_N > 0 ? i - 1 : -1)) : (dy > 0 ? i + SW_N : i - SW_N);
      down = null; if (o >= 0 && o < cells.length) { pick = -1; trySwap(i, o); }
    });
    root.addEventListener('pointerup', function () { down = null; });
    setTimeout(start, 0);
  }

  // ---- More games (Dec 26): written for this site, in games3.js, loaded the first time one is opened ----
  var G3 = { chess: ['♟️', 'Chess', 'You against the computer · click a piece, then where it should go'],
    hearts: ['♥️', 'Hearts', 'You and 3 computer players · avoid hearts and the queen of spades · lowest score at 100 wins', 1],
    spades: ['♠️', 'Spades', 'You and your partner (North) against West and East · bid your tricks, spades are trump · first to 500', 1],
    g2048: ['🔢', '2048', 'Slide the tiles with the arrow keys or a swipe'],
    mahjong: ['🀄', 'Mahjong', 'Tile matching · clear the pyramid two matching free tiles at a time', 1],
    go: ['⚫', 'Go', '9×9 board · you play black against the computer'],
    poker: ['🂡', 'Texas Hold’em', 'You and 3 computer players · $1,000 each · blinds $10/$20', 1],
    bridge: ['🌉', 'Mini Bridge', 'The teaching version of bridge: no bidding · you and North against East and West', 1] };
  var g3Load = null;
  function openG3(name) {
    var m = G3[name]; if (!m) return;
    var b = openDlg(m[0], m[1], m[2], '<div class="g3"><p class="pt-small">Loading…</p></div>'), root = b.querySelector('.g3');
    $('#pt-dlg').classList.toggle('g3-wide', !!m[3]);
    if (!g3Load) g3Load = new Promise(function (ok, no) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/mlc/games3.css'; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = '/assets/mlc/games3.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc);
    });
    g3Load.then(function () { if (root.isConnected && window.MLCG && window.MLCG[name]) window.MLCG[name](root); })
      .catch(function () { g3Load = null; root.innerHTML = '<p class="pt-small">This game didn’t load. Please try again.</p>'; });
  }
  $('#pt-dlg').addEventListener('close', function () { this.classList.remove('g3-wide'); if (!this.open && window.parent !== window) parent.postMessage({ type: 'mlc-dlg-closed' }, location.origin); });   // Dec 29: the home page scrolls back to its map
  // Dec 26: well-known free, open-source games to download (they're full programs, so they can't run inside this page)
  function openMoreGames() {
    var L = [['Mindustry', 'https://mindustrygame.github.io/', 'Build factories and defend them in this tower-defense strategy game.', 'Windows · Mac · Linux · Android · iPhone'],
      ['Shattered Pixel Dungeon', 'https://shatteredpixel.com/', 'A pixel-art dungeon crawler where every run is different.', 'Android · iPhone · Windows · Mac · Linux'],
      ['The Battle for Wesnoth', 'https://www.wesnoth.org/', 'Turn-based fantasy strategy with long campaigns and online play.', 'Windows · Mac · Linux · iPhone'],
      ['OpenTTD', 'https://www.openttd.org/', 'Build a transport empire of trains, buses, ships and planes.', 'Windows · Mac · Linux'],
      ['SuperTuxKart', 'https://supertuxkart.net/', 'A 3D kart racer with lots of tracks and online races.', 'Windows · Mac · Linux · Android'],
      ['Cataclysm: Dark Days Ahead', 'https://cataclysmdda.org/', 'A deep survival game set after the end of the world.', 'Windows · Mac · Linux · Android'],
      ['NetHack', 'https://www.nethack.org/', 'One of the oldest dungeon adventures, still updated today.', 'Windows · Mac · Linux']];
    openDlg('🕹️', 'More free games', 'Well-known open-source games, free to download from their official sites',
      '<ul class="mg-list">' + L.map(function (g) { return '<li><a href="' + g[1] + '" target="_blank" rel="noopener"><b>' + g[0] + ' ↗</b><span>' + g[2] + '</span><small>' + g[3] + '</small></a></li>'; }).join('') + '</ul>' +
      '<p class="pc-src">These open on each game’s own website. They’re separate programs, not part of this page.</p>');
  }
  // Dec 26: how to play each game, with links to tutorial videos (YouTube searches, so the links never go stale)
  var GHELP = {
    sudoku: ['🔢', 'Sudoku', 'Fill the 9×9 grid so every row, every column and every 3×3 box has the numbers 1 to 9 exactly once.',
      ['Some numbers are given. Click an empty square and type a number; the arrow keys move between squares.', 'Look for a row, column or box that is missing only one or two numbers.', 'Press Check to see any wrong squares in red. Your progress is saved, and there’s a new puzzle each day.', 'Easy has many given numbers; Hard has few and needs more careful logic.'],
      ['how to play sudoku for beginners', 'sudoku solving techniques']],
    chess: ['♟️', 'Chess', 'Two armies of 16 pieces. Win by checkmating the other king: it is under attack and has no safe move.',
      ['Each piece moves its own way: rooks in straight lines, bishops on diagonals, the queen both, knights in an L, the king one square.', 'Pawns move forward one square (two on their first move) and capture diagonally. A pawn reaching the far side becomes another piece.', 'Click a piece to see where it can go, then click the square.', 'Easy makes mistakes on purpose; Hard thinks three moves ahead. “Take back” undoes your last move.'],
      ['how to play chess for beginners', 'chess opening principles for beginners']],
    sol: ['🃏', 'Solitaire (Klondike)', 'Move all 52 cards onto the four piles at the top, one pile per suit, from Ace up to King.',
      ['In the seven columns, stack cards in descending order with alternating colors (red 6 on black 7).', 'Only a King can go into an empty column.', 'Click a card, then click where it should go. Double-click a card to send it up to its pile.', 'Click the deck to turn over a new card when you run out of moves.', 'Turn over hidden cards in the columns as early as you can.'],
      ['how to play klondike solitaire', 'solitaire strategy tips']],
    swap: ['🍬', 'Sweet Swap', 'Swap two side-by-side candies to line up three or more of the same kind. Matches clear and score points.',
      ['Lines of 4 or 5 score more than lines of 3.', 'New candies fall in from the top and can make chain reactions for bonus points.', 'You have a set number of moves; try to get the highest score before they run out.', 'Look near the bottom first: matches there shake up more of the board.'],
      ['match 3 game strategy tips', 'how to play match three puzzle games']],
    hearts: ['♥️', 'Hearts', 'Four players, no partners. Avoid taking hearts (1 point each) and the Queen of Spades (13 points). Lowest score wins.',
      ['Before each hand you pass three cards (left, right, across, then no pass).', 'The player with the 2♣ leads first. You must follow the suit that was led if you can.', 'Hearts can’t be led until one has been played on another suit (“broken”).', 'Take every heart and the Queen of Spades and you “shoot the moon”: everyone else gets 26 points instead.', 'The game ends when someone reaches 100.'],
      ['how to play hearts card game', 'hearts card game strategy']],
    spades: ['♠️', 'Spades', 'You and your partner (North) play against West and East. Bid how many tricks you’ll take, then try to make it.',
      ['Each player bids 0 to 13 tricks; partners’ bids are added together.', 'Follow the suit that was led if you can. Spades always beat other suits.', 'Make your bid: 10 points per trick bid, plus 1 for each extra trick (“bag”). Every 10 bags costs 100.', 'Miss your bid and you lose 10 points per trick bid. A Nil bid (no tricks) is worth 100 if you make it.', 'First team to 500 wins.'],
      ['how to play spades card game', 'spades bidding strategy']],
    g2048: ['🟧', '2048', 'Slide the tiles on a 4×4 board. Two tiles with the same number merge into one. Try to make a 2048 tile.',
      ['Use the arrow keys, or swipe on a phone. Every tile slides as far as it can.', 'After each move a new 2 (or sometimes 4) appears.', 'Keep your biggest tile in a corner and build toward it.', 'The game ends when the board is full and nothing can merge.'],
      ['how to play 2048', '2048 strategy corner method']],
    mahjong: ['🀄', 'Mahjong (solitaire)', 'Clear the pyramid of tiles by matching pairs. This is the one-player tile-matching game, not the four-player Mahjong.',
      ['Click two identical tiles to remove them.', 'A tile can only be picked if nothing is on top of it and its left or right side is open.', 'Any two Season tiles match each other, and so do any two Flower tiles.', 'Stuck? Use Hint, Undo or Shuffle. Every deal here can be cleared.'],
      ['how to play mahjong solitaire', 'mahjong solitaire tips']],
    go: ['⚫', 'Go (9×9)', 'Take turns placing stones on the corners where lines cross. Surround more of the board than the computer.',
      ['You play black and go first; the computer plays white.', 'A group of stones with no empty points next to it is captured and removed.', 'You can’t make a move that instantly repeats the board (the “ko” rule).', 'When both players pass, the game is scored: your stones plus the empty points you surround. White gets 6.5 extra points for going second.'],
      ['how to play go board game beginners', 'go game basic strategy']],
    poker: ['🃏', 'Poker (Texas Hold’em)', 'Make the best five-card hand from your two cards and five shared cards, or make everyone else fold.',
      ['Each player gets two private cards. Five shared cards come out in stages: three (the flop), one (the turn), one (the river).', 'There is a round of betting before the flop and after each stage: fold, check, call or raise.', 'Hands from best to worst: royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high card.', 'You start with $1,000 of play money; blinds are $10 and $20. No real money is involved.'],
      ['how to play texas holdem for beginners', 'texas holdem poker hand rankings']],
    bridge: ['🌉', 'Bridge (Mini Bridge)', 'A simpler way to learn bridge with no bidding. You and North are partners against East and West.',
      ['Everyone counts points: Ace 4, King 3, Queen 2, Jack 1. The side with more points chooses trumps (or no trumps) and how many tricks to try for.', 'One partner’s cards are laid face up (the “dummy”) and played by the other partner.', 'Follow the suit that was led if you can; trumps beat other suits.', 'Make your contract to score points; fall short and the other side scores.'],
      ['mini bridge how to play', 'learn bridge card game for beginners']],
    ws: ['🔍', 'Word search', 'Find every word in the list hidden in the grid of letters. A new theme every day.',
      ['Words can run across, down or diagonally, and sometimes backwards.', 'Click the first letter and then the last letter of a word to mark it.', 'Scan for an unusual letter in the word (like Q, Z or X) to find it faster.'],
      ['word search tips and tricks', 'how to solve word search puzzles fast']],
    spot: ['🔎', 'Spot it', 'Two pictures look the same, but a few things are different. Find all the differences.',
      ['Click on a difference in either picture to mark it.', 'Compare one small area at a time, side by side.', 'A new puzzle every day.'],
      ['spot the difference tips', 'how to find differences faster']]
  };
  function gHelpBtn(k) {   // Dec 26: "How to play" inside each game's window, under its title
    if (!gHelpKey(k) || $('#pt-dlg .gh-inline') || !$('#pt-dlg').open) return;
    var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'gh-inline'; bt.setAttribute('data-ghelp', k); bt.textContent = '❓ How to play · rules & videos';
    $('#pt-dlg-sub').after(bt);
  }
  function gHelpKey(k) { return /^(easy|medium|hard)$/.test(k) ? 'sudoku' : (GHELP[k] ? k : ''); }
  function openGameHelp(k) {
    var h = GHELP[gHelpKey(k)]; if (!h) return;
    var yt = function (q) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q); };
    openDlg(h[0], 'How to play ' + h[1], 'Rules, tips and tutorial videos',
      '<p class="gh-lead">' + esc(h[2]) + '</p><ul class="gh-list">' + h[3].map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<h3 class="gh-h">▶ Watch tutorial videos</h3><div class="gh-vids">' + h[4].map(function (q) { return '<a href="' + yt(q) + '" target="_blank" rel="noopener">' + esc(q.charAt(0).toUpperCase() + q.slice(1)) + ' ↗</a>'; }).join('') + '</div>' +
      '<p class="pc-src">Video links open a YouTube search in a new tab.</p>' +
      '<button type="button" class="gh-play" data-game="' + esc(k) + '">Play ' + esc(h[1].replace(/ \(.*\)$/, '')) + ' →</button>');
  }
  document.addEventListener('click', function (e) { var q = e.target.closest && e.target.closest('[data-ghelp]'); if (q) { e.preventDefault(); openGameHelp(q.dataset.ghelp); } });
  // ---- Word search ----
  var WS_THEMES = [
    ['Around town', ['PARK', 'LIBRARY', 'MARKET', 'BAKERY', 'TRAIL', 'SCHOOL', 'PLAZA', 'CAFE', 'GARDEN', 'BRIDGE', 'STATION', 'MUSEUM']],
    ['Weather', ['RAIN', 'CLOUD', 'THUNDER', 'FROST', 'BREEZE', 'SUNNY', 'STORM', 'DRIZZLE', 'SNOW', 'FOG', 'RAINBOW', 'HUMID']],
    ['In the kitchen', ['OVEN', 'SPOON', 'WHISK', 'KETTLE', 'LADLE', 'PANTRY', 'TOASTER', 'SKILLET', 'GRATER', 'BLENDER', 'APRON', 'PLATE']],
    ['Garden', ['TULIP', 'ROSE', 'SHOVEL', 'SEEDS', 'MULCH', 'DAISY', 'HOSE', 'TOMATO', 'BASIL', 'FERN', 'LILY', 'COMPOST']],
    ['Outdoors', ['HIKE', 'CAMP', 'CANYON', 'RIVER', 'MEADOW', 'SUMMIT', 'FOREST', 'LAKE', 'CREEK', 'VALLEY', 'BOULDER', 'PINE']],
    ['Neighbors', ['FRIEND', 'PORCH', 'FENCE', 'MAILBOX', 'BLOCK', 'PARTY', 'POTLUCK', 'HELLO', 'WAVE', 'DOG', 'YARD', 'STREET']],
    ['Sports', ['SOCCER', 'TENNIS', 'GOLF', 'HOCKEY', 'RUGBY', 'BOWLING', 'CYCLING', 'ROWING', 'BOXING', 'SKIING', 'KARATE', 'POLO']]
  ];
  function openWordSearch() {
    var rnd = seeded('ws|' + today()), th = WS_THEMES[Math.floor(rnd() * WS_THEMES.length)], N = 12, grid = [], placed = [];
    for (var i = 0; i < N * N; i++) grid.push('');
    var DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
    shuffle(th[1].slice(), rnd).forEach(function (w) {
      for (var tries = 0; tries < 200; tries++) {
        var d = DIRS[Math.floor(rnd() * (placed.length < 5 ? 4 : 8))], r = Math.floor(rnd() * N), c = Math.floor(rnd() * N), cells = [];
        for (var k = 0; k < w.length; k++) { var rr = r + d[0] * k, cc = c + d[1] * k; if (rr < 0 || cc < 0 || rr >= N || cc >= N) { cells = null; break; } var at = rr * N + cc; if (grid[at] && grid[at] !== w[k]) { cells = null; break; } cells.push(at); }
        if (!cells) continue; cells.forEach(function (at, k) { grid[at] = w[k]; }); placed.push({ w: w, cells: cells }); break;
      }
    });
    var AZ = 'ABCDEFGHIJKLMNOPRSTUVWY'; grid = grid.map(function (ch) { return ch || AZ[Math.floor(rnd() * AZ.length)]; });
    var b = openDlg('🔍', 'Word search · ' + th[0], 'Today’s puzzle · tap the first letter of a word, then its last letter',
      '<div class="ws"><div class="ws-g" style="--n:' + N + '">' + grid.map(function (ch, i) { return '<button type="button" class="ws-c" data-i="' + i + '">' + ch + '</button>'; }).join('') + '</div>' +
      '<div class="ws-side"><ul class="ws-list">' + placed.map(function (p) { return '<li data-w="' + p.w + '">' + p.w + '</li>'; }).join('') + '</ul><p class="ws-msg" aria-live="polite">' + placed.length + ' words to find</p></div></div>');
    $('#pt-dlg').classList.add('pt-wide');
    var first = null, found = 0;
    b.querySelector('.ws-g').addEventListener('click', function (e) {
      var c = e.target.closest('.ws-c'); if (!c) return; var i = +c.dataset.i;
      if (first == null) { first = i; c.classList.add('sel'); return; }
      var a = first; first = null; [].slice.call(b.querySelectorAll('.ws-c.sel')).forEach(function (x) { x.classList.remove('sel'); });
      var hit = placed.filter(function (p) { return !p.done && ((p.cells[0] === a && p.cells[p.cells.length - 1] === i) || (p.cells[0] === i && p.cells[p.cells.length - 1] === a)); })[0];
      if (!hit) { if (a !== i) { first = i; c.classList.add('sel'); } return; }
      hit.done = true; found++;
      hit.cells.forEach(function (k) { b.querySelector('.ws-c[data-i="' + k + '"]').classList.add('got'); });
      b.querySelector('.ws-list [data-w="' + hit.w + '"]').classList.add('got');
      b.querySelector('.ws-msg').textContent = found === placed.length ? '🎉 All found! A new puzzle comes tomorrow.' : (placed.length - found) + ' to go';
    });
  }

  // ---- Spot the difference (Dec 23): 100 puzzles, drawn here (three scenes: town, beach, winter), each picture twice;
  // the second has 5 changes. A timer runs until all 5 are found; best times are kept on this device. ----
  var SPOT = { N: 100, timer: 0, lvl: 0 };   // Dec 25: three levels: Easy (5 differences), Hard (8, busier and subtler), Expert (10, tiny changes)
  var SPOT_LV = [['Easy', 5], ['Hard', 8], ['Expert', 10]];
  try { SPOT.lvl = Math.min(2, Math.max(0, +localStorage.getItem('mlc-spot-lvl') || 0)); } catch (e) { /* off */ }
  function spotToday() { var d = new Date(), s = new Date(d.getFullYear(), 0, 0); return (Math.floor((d - s) / 864e5) % SPOT.N) + 1; }
  function spotKey() { return 'mlc-spot-best' + (SPOT.lvl ? '-' + SPOT.lvl : ''); }
  function spotBest() { try { return JSON.parse(localStorage.getItem(spotKey()) || '{}'); } catch (e) { return {}; } }
  function spotFmt(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }
  function spotShade(c, amt) {   // lighten (+) or darken (-) a #rrggbb colour
    var m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return c;
    var v = parseInt(m[1], 16), f = function (x) { return Math.max(0, Math.min(255, Math.round(amt > 0 ? x + (255 - x) * amt : x * (1 + amt)))); };
    return '#' + [v >> 16 & 255, v >> 8 & 255, v & 255].map(function (x) { return ('0' + f(x).toString(16)).slice(-2); }).join('');
  }
  function spotScene(n, lvl) {
    lvl = lvl || 0;
    var MUL = [1, 1.7, 2.3][lvl], CNT = function (k) { return Math.round(k * MUL); };
    var rnd = seeded('spot100|' + n + (lvl ? '|L' + lvl : '')), W = 480, H = 330, R = function (a, b) { return a + rnd() * (b - a); }, pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
    var theme = ['town', 'beach', 'winter'][(n - 1) % 3], night = theme !== 'beach' && rnd() < .2;
    var WALL = ['#F4A261', '#E9C46A', '#E76F51', '#8ECAE6', '#B5E48C', '#F2CC8F', '#CDB4DB', '#FFAFCC'], ROOF = ['#9B2226', '#264653', '#6D597A', '#386641', '#7F5539', '#1D3557'];
    var LEAF = ['#2D6A4F', '#40916C', '#52B788', '#1B4332', '#588157'], CAR = ['#E63946', '#1D4ED8', '#F59E0B', '#10B981', '#7C3AED'], FLOW = ['#EF476F', '#FFD166', '#F8F9FA', '#C77DFF', '#FB8500'];
    var BRIGHT = ['#EF476F', '#FFD166', '#06D6A0', '#118AB2', '#F78C6B', '#9B5DE5', '#F15BB5'];
    var obj = [], i;
    obj.push({ k: 'sun', x: R(330, 440), y: R(36, 70), r: R(20, 28), c: night ? '#F1FAEE' : theme === 'winter' ? '#FFF3B0' : '#FFD60A' });
    for (i = 0; i < CNT(3); i++) obj.push({ k: 'cloud', x: R(30, 300) + i * 40, y: R(30, 90), s: R(.8, 1.25), c: theme === 'winter' ? '#E2E8F0' : '#FFFFFF' });
    var sun0 = obj[0];
    for (i = 0; i < CNT(3); i++) { var bx0, by0, t0 = 0; do { bx0 = R(120, 440); by0 = R(40, 130); } while (Math.hypot(bx0 - sun0.x, by0 - sun0.y) < 60 && ++t0 < 30); obj.push({ k: 'bird', x: bx0, y: by0, s: R(.8, 1.3), c: '#1F2937' }); }
    if (theme === 'town' || theme === 'winter') {
      var hx = 14; while (hx < W - 90) { var hw = R(62, 84); obj.push({ k: 'house', x: hx, y: 205, w: hw, h: R(54, 70), c: pick(WALL), roof: theme === 'winter' ? '#F8FAFC' : pick(ROOF), door: pick(['#6B4226', '#1D3557', '#9B2226']), win: true, chim: rnd() < .6 }); hx += hw + R(22, 40); }
      for (i = 0; i < CNT(2); i++) obj.push({ k: 'car', x: R(30, W - 110) + i * 40, y: 284, c: pick(CAR), dir: rnd() < .5 ? 1 : -1 });
    }
    if (theme === 'town') {
      for (i = 0; i < CNT(4); i++) obj.push({ k: 'tree', x: R(20, W - 20), y: R(236, 250), s: R(.8, 1.15), c: pick(LEAF) });
      for (i = 0; i < CNT(6); i++) obj.push({ k: 'flower', x: R(10, W - 10), y: R(262, 274), c: pick(FLOW) });
      obj.push({ k: 'sign', x: R(60, W - 60), y: 262, c: '#E63946' });
    }
    if (theme === 'winter') {
      for (i = 0; i < CNT(4); i++) obj.push({ k: 'pine', x: R(20, W - 20), y: R(238, 252), s: R(.8, 1.2), c: pick(LEAF) });
      for (i = 0; i < CNT(2); i++) obj.push({ k: 'snowman', x: R(40, W - 40), y: R(262, 270), s: R(.8, 1.1), c: pick(['#E63946', '#1D4ED8', '#10B981', '#F59E0B']) });
      obj.push({ k: 'sign', x: R(60, W - 60), y: 262, c: '#E63946' });
    }
    if (theme === 'beach') {
      for (i = 0; i < CNT(3); i++) obj.push({ k: 'boat', x: R(20, W - 80), y: R(178, 205), s: R(.7, 1.1), c: pick(BRIGHT), dir: rnd() < .5 ? 1 : -1 });
      for (i = 0; i < CNT(3); i++) obj.push({ k: 'umbrella', x: R(30, W - 30), y: R(262, 282), s: R(.85, 1.15), c: pick(BRIGHT) });
      for (i = 0; i < 2; i++) obj.push({ k: 'palm', x: i ? R(W - 90, W - 20) : R(20, 90), y: 250, s: R(.9, 1.2), c: pick(LEAF) });
      for (i = 0; i < CNT(2); i++) obj.push({ k: 'ball', x: R(30, W - 30), y: R(292, 312), s: 1, c: pick(BRIGHT) });
      for (i = 0; i < CNT(2); i++) obj.push({ k: 'star', x: R(20, W - 20), y: R(300, 320), s: R(.8, 1.2), c: pick(['#F97316', '#EF4444', '#EAB308']) });
    }
    var D = SPOT_LV[lvl][1], diff = [], taken = [], used = {};
    var over = function (A, B) { return !(A[2] + 6 < B[0] || B[2] + 6 < A[0] || A[3] + 6 < B[1] || B[3] + 6 < A[1]); };
    var SMALL = { flower: 1, bird: 1, star: 1, ball: 1 };
    shuffle(obj.map(function (o, i) { return i; }), rnd).forEach(function (i) {
      if (diff.length >= D) return;
      var o = obj[i];
      if (lvl === 0) { if (used[o.k]) return; }            // Easy: one change per kind of thing, as before
      else if (o.k === 'sun' && rnd() < .5) return;
      var t, kinds;
      if (lvl === 0) {
        kinds = ['color', 'gone', 'size'];
        if (o.k === 'house') kinds = kinds.concat(['nowin', 'nochim', 'color']);
        if (o.k === 'car' || o.k === 'boat') kinds.push('flip');
        if (o.k === 'sun') kinds = ['color', 'size'];
      } else {
        kinds = lvl === 1 ? ['shade', 'gone', 'size', 'nudge'] : ['shade', 'nudge', 'size'].concat(SMALL[o.k] ? ['gone'] : []);
        if (o.k === 'house') kinds = kinds.concat(['door', 'nowin'], lvl === 1 ? ['nochim'] : []);
        if (o.k === 'car' || o.k === 'boat') kinds.push('flip');
        if (o.k === 'sun') kinds = ['shade', 'size'];
      }
      t = pick(kinds); if (t === 'nochim' && !o.chim) t = lvl ? 'shade' : 'color';
      var alt = Object.assign({}, o), SZ = [1.35, 1.22, 1.14][lvl];
      if (t === 'color') { var pal = { house: WALL, tree: LEAF, pine: LEAF, palm: LEAF, car: CAR, sun: ['#FB8500', '#F94144'], bird: ['#E63946', '#1D4ED8'], cloud: ['#CBD5E1', '#FDE68A'], flower: FLOW, star: ['#3B82F6', '#A855F7'] }[o.k] || BRIGHT; alt.c = pick(pal.filter(function (c) { return c !== o.c; })) || '#E63946'; }
      if (t === 'shade') { var amt = (lvl === 1 ? .26 : .17) * (rnd() < .5 ? -1 : 1); if (o.k === 'house' && rnd() < .4) alt.roof = spotShade(o.roof, amt); else alt.c = spotShade(o.c, amt); }
      if (t === 'gone') alt.gone = true;
      if (t === 'size') { alt.s = (o.s || 1) * SZ; if (o.r) alt.r = o.r * SZ; if (o.k === 'house') alt.h = o.h * (1 + (SZ - 1) * .8); }
      if (t === 'nudge') { if (o.k === 'house') { alt.h = o.h * (lvl === 1 ? 1.12 : 1.08); } else alt.x = o.x + (rnd() < .5 ? -1 : 1) * (lvl === 1 ? 14 : 9); }
      if (t === 'door') alt.door = pick(['#6B4226', '#1D3557', '#9B2226', '#2D6A4F'].filter(function (c) { return c !== o.door; }));
      if (t === 'nowin') alt.win = false;
      if (t === 'nochim') alt.chim = false;
      if (t === 'flip') alt.dir = -o.dir;
      o.alt = alt;
      var bx = box(o);
      if (taken.some(function (B) { return over(bx, B); })) { delete o.alt; return; }   // keep differences apart so each tap is clear
      used[o.k] = 1; taken.push(bx); diff.push(o);
    });
    function box(o) {
      var A = box1(o, o), B = o.alt ? box1(o.alt, o) : A;
      return [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[2], B[2]), Math.max(A[3], B[3])];
    }
    function box1(o, base) {
      var s = o.s || 1;
      if (o.k === 'sun') { var r = o.r; return [o.x - r * 1.4, o.y - r * 1.4, o.x + r * 1.4, o.y + r * 1.4]; }
      if (o.k === 'cloud') return [o.x - 30 * s, o.y - 22 * s, o.x + 40 * s, o.y + 14 * s];
      if (o.k === 'bird') return [o.x - 16 * s, o.y - 12 * s, o.x + 16 * s, o.y + 8 * s];
      if (o.k === 'house') return [o.x - 4, o.y - o.h - 40, o.x + o.w + 4, o.y + 2];
      if (o.k === 'tree' || o.k === 'pine') return [o.x - 32 * s, o.y - 90 * s, o.x + 32 * s, o.y + 4];
      if (o.k === 'palm') return [o.x - 40 * s, o.y - 110 * s, o.x + 40 * s, o.y + 4];
      if (o.k === 'car') return [o.x - 4, o.y - 30, o.x + 80, o.y + 12];
      if (o.k === 'boat') return [o.x - 6, o.y - 46 * s, o.x + 70 * s, o.y + 6];
      if (o.k === 'umbrella') return [o.x - 30 * s, o.y - 54 * s, o.x + 30 * s, o.y + 4];
      if (o.k === 'snowman') return [o.x - 20 * s, o.y - 70 * s, o.x + 20 * s, o.y + 4];
      if (o.k === 'ball' || o.k === 'star') return [o.x - 14 * s, o.y - 14 * s, o.x + 14 * s, o.y + 14 * s];
      if (o.k === 'flower') return [o.x - 10, o.y - 22, o.x + 10, o.y + 4];
      return [o.x - 14, o.y - 44, o.x + 14, o.y + 4];
    }
    function draw(ctx, second) {
      var g = ctx.createLinearGradient(0, 0, 0, 220);
      g.addColorStop(0, night ? '#0B1E3F' : theme === 'winter' ? '#BFDBFE' : '#7DD3FC'); g.addColorStop(1, night ? '#3D4E81' : '#E0F2FE');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (theme === 'beach') {
        ctx.fillStyle = '#0EA5E9'; ctx.fillRect(0, 165, W, 75); ctx.fillStyle = '#38BDF8'; for (var w = 0; w < W; w += 40) { ctx.beginPath(); ctx.arc(w + 20, 240, 20, Math.PI, 0); ctx.fill(); }
        ctx.fillStyle = '#FDE68A'; ctx.fillRect(0, 240, W, H - 240);
      } else {
        var gr = theme === 'winter' ? ['#F1F5F9', '#E2E8F0', '#F8FAFC'] : night ? ['#365E32', '#2F4F2A', '#2F4F2A'] : ['#86C06C', '#6AA84F', '#7CB518'];
        ctx.fillStyle = gr[0]; ctx.beginPath(); ctx.moveTo(0, 210); ctx.quadraticCurveTo(120, 150, 240, 200); ctx.quadraticCurveTo(360, 160, W, 205); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
        ctx.fillStyle = gr[1]; ctx.fillRect(0, 205, W, 70);
        ctx.fillStyle = '#4B5563'; ctx.fillRect(0, 275, W, 30); ctx.strokeStyle = '#F9FAFB'; ctx.setLineDash([14, 12]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 290); ctx.lineTo(W, 290); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = gr[2]; ctx.fillRect(0, 305, W, H - 305);
      }
      var circ = function (x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
      obj.forEach(function (o0) {
        var o = second && o0.alt ? o0.alt : o0; if (o.gone) return; var s = o.s || 1;
        ctx.save();
        if (o.k === 'sun') circ(o.x, o.y, o.r, o.c);
        if (o.k === 'cloud') [[0, 0, 16], [18, -6, 20], [36, 2, 14], [-14, 4, 12]].forEach(function (p) { circ(o.x + p[0] * s, o.y + p[1] * s, p[2] * s, o.c); });
        if (o.k === 'bird') { ctx.strokeStyle = o.c; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(o.x - 12 * s, o.y - 6 * s); ctx.quadraticCurveTo(o.x - 5 * s, o.y - 10 * s, o.x, o.y); ctx.quadraticCurveTo(o.x + 5 * s, o.y - 10 * s, o.x + 12 * s, o.y - 6 * s); ctx.stroke(); }
        if (o.k === 'house') {
          var top = o.y - o.h;
          if (o.chim) { ctx.fillStyle = '#7F5539'; ctx.fillRect(o.x + o.w * .68, top - 34, 10, 26); }
          ctx.fillStyle = o.c; ctx.fillRect(o.x, top, o.w, o.h);
          ctx.fillStyle = o.roof; ctx.beginPath(); ctx.moveTo(o.x - 6, top); ctx.lineTo(o.x + o.w / 2, top - 32); ctx.lineTo(o.x + o.w + 6, top); ctx.fill();
          if (theme === 'winter') { ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 1; ctx.stroke(); }
          ctx.fillStyle = o.door; ctx.fillRect(o.x + o.w / 2 - 8, o.y - 24, 16, 24);
          if (o.win) { ctx.fillStyle = night ? '#FDE68A' : '#E0F2FE'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; [[o.x + 8, top + 10], [o.x + o.w - 24, top + 10]].forEach(function (p) { ctx.fillRect(p[0], p[1], 16, 14); ctx.strokeRect(p[0], p[1], 16, 14); }); }
        }
        if (o.k === 'tree') { ctx.fillStyle = '#6B4226'; ctx.fillRect(o.x - 4 * s, o.y - 34 * s, 8 * s, 34 * s); [[0, -60, 26], [-16, -44, 18], [16, -44, 18]].forEach(function (p) { circ(o.x + p[0] * s, o.y + p[1] * s, p[2] * s, o.c); }); }
        if (o.k === 'pine') { ctx.fillStyle = '#6B4226'; ctx.fillRect(o.x - 4 * s, o.y - 16 * s, 8 * s, 16 * s); ctx.fillStyle = o.c; [[-26, -16, -50], [-21, -38, -70], [-15, -58, -88]].forEach(function (p) { ctx.beginPath(); ctx.moveTo(o.x + p[0] * s, o.y + p[1] * s); ctx.lineTo(o.x - p[0] * s, o.y + p[1] * s); ctx.lineTo(o.x, o.y + p[2] * s); ctx.fill(); }); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(o.x - 8 * s, o.y - 76 * s); ctx.lineTo(o.x + 8 * s, o.y - 76 * s); ctx.lineTo(o.x, o.y - 88 * s); ctx.fill(); }
        if (o.k === 'palm') { ctx.strokeStyle = '#92400E'; ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.quadraticCurveTo(o.x + 14 * s, o.y - 50 * s, o.x + 4 * s, o.y - 96 * s); ctx.stroke(); ctx.fillStyle = o.c; [-1, 1].forEach(function (d) { [0, 1].forEach(function (k) { ctx.beginPath(); ctx.ellipse(o.x + 4 * s + d * 22 * s, o.y - (96 - k * 10) * s, 26 * s, 7 * s, d * (.35 + k * .35), 0, 7); ctx.fill(); }); }); }
        if (o.k === 'car') {
          ctx.translate(o.x + 38, o.y); ctx.scale(o.dir * s, s);
          ctx.fillStyle = o.c; ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-36, -12); ctx.lineTo(-18, -14); ctx.lineTo(-8, -26); ctx.lineTo(16, -26); ctx.lineTo(26, -14); ctx.lineTo(36, -12); ctx.lineTo(36, 0); ctx.fill();
          ctx.fillStyle = '#E0F2FE'; ctx.fillRect(-4, -23, 16, 9); [-22, 22].forEach(function (x) { circ(x, 2, 7, '#111'); });
          ctx.fillStyle = '#FDE047'; ctx.fillRect(32, -10, 4, 4);
        }
        if (o.k === 'boat') {
          ctx.translate(o.x + 32 * s, o.y); ctx.scale(o.dir * s, s);
          ctx.fillStyle = '#7C2D12'; ctx.beginPath(); ctx.moveTo(-32, -8); ctx.lineTo(32, -8); ctx.lineTo(22, 4); ctx.lineTo(-22, 4); ctx.fill();
          ctx.fillStyle = '#E5E7EB'; ctx.fillRect(-1, -46, 3, 38);
          ctx.fillStyle = o.c; ctx.beginPath(); ctx.moveTo(3, -44); ctx.lineTo(26, -12); ctx.lineTo(3, -12); ctx.fill();
        }
        if (o.k === 'umbrella') { ctx.fillStyle = '#9CA3AF'; ctx.fillRect(o.x - 1.5, o.y - 50 * s, 3, 50 * s); ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(o.x, o.y - 48 * s, 28 * s, Math.PI, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(o.x, o.y - 76 * s); ctx.lineTo(o.x - 9 * s, o.y - 48 * s); ctx.lineTo(o.x + 9 * s, o.y - 48 * s); ctx.fill(); }
        if (o.k === 'ball') { circ(o.x, o.y, 11 * s, o.c); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(o.x, o.y, 11 * s, -.6, .6); ctx.lineTo(o.x, o.y); ctx.fill(); }
        if (o.k === 'star') { ctx.fillStyle = o.c; ctx.beginPath(); for (var k2 = 0; k2 < 10; k2++) { var rr = (k2 % 2 ? 5 : 12) * s, an2 = -Math.PI / 2 + k2 * Math.PI / 5; ctx.lineTo(o.x + Math.cos(an2) * rr, o.y + Math.sin(an2) * rr); } ctx.fill(); }
        if (o.k === 'snowman') { circ(o.x, o.y - 14 * s, 15 * s, '#fff'); circ(o.x, o.y - 40 * s, 11 * s, '#fff'); circ(o.x, o.y - 58 * s, 8 * s, '#fff'); ctx.fillStyle = o.c; ctx.fillRect(o.x - 9 * s, o.y - 50 * s, 18 * s, 4 * s); ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.moveTo(o.x, o.y - 58 * s); ctx.lineTo(o.x + 9 * s, o.y - 56 * s); ctx.lineTo(o.x, o.y - 55 * s); ctx.fill(); circ(o.x - 3 * s, o.y - 61 * s, 1.3 * s, '#111'); circ(o.x + 3 * s, o.y - 61 * s, 1.3 * s, '#111'); }
        if (o.k === 'flower') { ctx.strokeStyle = '#2D6A4F'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x, o.y - 14 * s); ctx.stroke(); for (var a = 0; a < 5; a++) circ(o.x + Math.cos(a * 1.257) * 5 * s, o.y - 14 * s + Math.sin(a * 1.257) * 5 * s, 3.4 * s, o.c); circ(o.x, o.y - 14 * s, 2.4 * s, '#FFD60A'); }
        if (o.k === 'sign') { ctx.fillStyle = '#9CA3AF'; ctx.fillRect(o.x - 2, o.y - 36 * s, 4, 36 * s); ctx.fillStyle = o.c; ctx.beginPath(); for (var k = 0; k < 8; k++) { var an = Math.PI / 8 + k * Math.PI / 4; ctx.lineTo(o.x + Math.cos(an) * 11 * s, o.y - 40 * s + Math.sin(an) * 11 * s); } ctx.fill(); }
        ctx.restore();
      });
    }
    return { W: W, H: H, theme: theme, diff: diff, box: box, draw: draw };
  }
  function openSpot(n) {
    n = Math.min(SPOT.N, Math.max(1, +n || spotToday()));
    clearInterval(SPOT.timer);
    var sc = spotScene(n, SPOT.lvl), W = sc.W, H = sc.H, best = spotBest(), THEMES = { town: 'Town', beach: 'Beach', winter: 'Winter' }, D = sc.diff.length;
    var b = openDlg('🔎', 'Spot ' + D + ' differences', 'Puzzle ' + n + ' of ' + SPOT.N + ' · ' + THEMES[sc.theme] + (n === spotToday() ? ' · today’s puzzle' : '') + ' · tap what’s different, in either picture',
      '<div class="sp"><div class="sp-lv" role="group" aria-label="Level">' + SPOT_LV.map(function (l, i) { return '<button type="button" data-splv="' + i + '" aria-pressed="' + (SPOT.lvl === i) + '">' + l[0] + ' <small>' + l[1] + '</small></button>'; }).join('') + '</div>' +
      '<div class="sp-top"><button type="button" data-sp="prev" aria-label="Previous puzzle"' + (n <= 1 ? ' disabled' : '') + '>‹</button><span class="sp-no">#' + n + '</span>' +
      '<button type="button" data-sp="next" aria-label="Next puzzle"' + (n >= SPOT.N ? ' disabled' : '') + '>›</button><button type="button" data-sp="rand">🎲 Random</button><button type="button" data-sp="all">All 100</button>' +
      '<span class="sp-time" aria-live="off">⏱ 0:00</span>' + (best[n] ? '<span class="sp-best">Best ' + spotFmt(best[n]) + '</span>' : '') + '</div>' +
      '<div class="sp-pics"><canvas class="sp-c" width="' + W + '" height="' + H + '" aria-label="Picture A"></canvas><canvas class="sp-c" width="' + W + '" height="' + H + '" aria-label="Picture B"></canvas></div>' +
      '<div class="sp-bar"><span class="sp-n" aria-live="polite">0 of ' + D + ' found</span><span class="sp-miss"></span><button type="button" class="pt-btn pt-btn-sm ghost" data-sp="show">Show me</button></div>' +
      '<div class="sp-all" hidden></div></div>');
    $('#pt-dlg').classList.add('pt-wide');
    var cs = [].slice.call(b.querySelectorAll('.sp-c')), cx = cs.map(function (c) { return c.getContext('2d'); }), found = [], miss = 0, t0 = Date.now(), done = false, peeked = false;
    var tEl = b.querySelector('.sp-time');
    SPOT.timer = setInterval(function () { if (!document.body.contains(tEl)) return clearInterval(SPOT.timer); if (!done) tEl.textContent = '⏱ ' + spotFmt((Date.now() - t0) / 1000); }, 500);
    function paint() {
      cx.forEach(function (ctx, i) {
        sc.draw(ctx, i === 1);
        found.forEach(function (o) { var bx = sc.box(o); ctx.strokeStyle = o.shown ? '#F59E0B' : '#16A34A'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse((bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2, (bx[2] - bx[0]) / 2 + 6, (bx[3] - bx[1]) / 2 + 6, 0, 0, 7); ctx.stroke(); });
      });
      var ok = found.filter(function (o) { return !o.shown; }).length, msg = found.length + ' of ' + D + ' found';
      if (found.length === D && !done) {
        done = true; clearInterval(SPOT.timer);
        var secs = Math.round((Date.now() - t0) / 1000);
        tEl.textContent = '⏱ ' + spotFmt(secs);
        if (!peeked) {
          var bb = spotBest(), rec = !bb[n] || secs < bb[n];
          if (rec) { bb[n] = secs; try { localStorage.setItem(spotKey(), JSON.stringify(bb)); } catch (e) { /* off */ } }
          msg = '🎉 All ' + D + ' in ' + spotFmt(secs) + (rec ? ' · your best!' : ' · best ' + spotFmt(bb[n]));
        } else msg = ok + ' of ' + D + ' found by you';
        b.querySelector('.sp-bar').insertAdjacentHTML('beforeend', n < SPOT.N ? '<button type="button" class="pt-btn pt-btn-sm" data-sp="next">Next puzzle →</button>' : '');
      } else if (done) msg = b.querySelector('.sp-n').textContent;
      b.querySelector('.sp-n').textContent = msg;
    }
    cs.forEach(function (c) {
      c.addEventListener('click', function (e) {
        if (done) return;
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
        var hit = sc.diff.filter(function (o) { if (found.indexOf(o) >= 0) return false; var bx = sc.box(o); return x >= bx[0] - 8 && x <= bx[2] + 8 && y >= bx[1] - 8 && y <= bx[3] + 8; })
          .sort(function (a, c2) { var A = sc.box(a), B = sc.box(c2); return Math.hypot((A[0] + A[2]) / 2 - x, (A[1] + A[3]) / 2 - y) - Math.hypot((B[0] + B[2]) / 2 - x, (B[1] + B[3]) / 2 - y); })[0];
        if (hit) { found.push(hit); paint(); }
        else { miss++; b.querySelector('.sp-miss').textContent = miss + ' miss' + (miss > 1 ? 'es' : ''); c.classList.remove('nope'); void c.offsetWidth; c.classList.add('nope'); }
      });
    });
    if (SPOT.h) b.removeEventListener('click', SPOT.h);         // the pop-up body is reused: one handler at a time
    b.addEventListener('click', SPOT.h = function (e) {
      var pn0 = e.target.closest('[data-spn]'); if (pn0) { openSpot(+pn0.dataset.spn); return; }
      var lv = e.target.closest('[data-splv]'); if (lv) { SPOT.lvl = +lv.dataset.splv; try { localStorage.setItem('mlc-spot-lvl', SPOT.lvl); } catch (er) { /* off */ } openSpot(n); return; }
      var k = e.target.closest('[data-sp]'); if (!k) return; var a = k.dataset.sp;
      if (a === 'show') { peeked = true; sc.diff.forEach(function (o) { if (found.indexOf(o) < 0) { o.shown = true; found.push(o); } }); paint(); }
      if (a === 'prev') openSpot(n - 1);
      if (a === 'next') openSpot(n + 1);
      if (a === 'rand') { var r2; do { r2 = 1 + Math.floor(Math.random() * SPOT.N); } while (r2 === n); openSpot(r2); }
      if (a === 'all') {
        var box = b.querySelector('.sp-all'), bb = spotBest(); box.hidden = !box.hidden;
        if (!box.hidden) box.innerHTML = '<p class="pt-small">Pick a puzzle · ✓ = solved, with your best time</p><div class="sp-grid">' + Array.from({ length: SPOT.N }, function (_, i) { var q = i + 1; return '<button type="button" data-spn="' + q + '"' + (q === n ? ' class="cur"' : '') + '>' + q + (bb[q] ? '<small>✓ ' + spotFmt(bb[q]) + '</small>' : '') + '</button>'; }).join('') + '</div>';
      }
    });
    paint();
  }
  // ---- Quiz (Open Trivia Database) ----
  var QUIZ = { q: [], i: 0, score: 0, busy: false, cat: 'mix' };
  try { QUIZ.cat = localStorage.getItem('mlc-quiz-cat') || 'mix'; } catch (e) { /* off */ }
  // Dec 23: pick a subject: Mix, Geography, Science, Space (Open Trivia Database categories)
  var QCATS = [['mix', 'Mix'], ['geo', '🌍 Geography'], ['sci', '🔬 Science'], ['space', '🚀 Space']];
  function quizTabs() { return '<div class="qz-tabs" role="group" aria-label="Quiz subject">' + QCATS.map(function (c) { return '<button type="button" data-qc="' + c[0] + '" aria-pressed="' + (QUIZ.cat === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>'; }
  function quizLoad(b) {
    if (QUIZ.busy) return; QUIZ.busy = true;
    b.innerHTML = quizTabs() + '<p class="pt-empty">Getting five questions…</p>';
    fetch('/api/mlc-quiz?cat=' + QUIZ.cat).then(function (r) { return r.json(); }).then(function (j) {
      QUIZ.busy = false;
      if (!j || !j.results || !j.results.length) throw new Error('none');
      QUIZ.q = j.results.map(function (x) {
        var dec = decodeURIComponent, opts = x.incorrect_answers.map(dec).concat([dec(x.correct_answer)]);
        return { cat: dec(x.category).replace(/^Entertainment: |^Science: /, ''), diff: dec(x.difficulty), q: dec(x.question), a: dec(x.correct_answer), opts: shuffle(opts, Math.random) };
      });
      QUIZ.i = 0; QUIZ.score = 0; quizShow(b);
    }).catch(function () { QUIZ.busy = false; b.innerHTML = '<p class="pt-empty">The quiz couldn’t be loaded. <button type="button" class="pt-btn pt-btn-sm" data-qz="new">Try again</button></p>'; });
  }
  function quizShow(b) {
    if (QUIZ.i >= QUIZ.q.length) {
      var s = QUIZ.score, n = QUIZ.q.length;
      b.innerHTML = quizTabs() + '<div class="qz-end"><div class="qz-score">' + s + '<small>/' + n + '</small></div><p>' + (s === n ? 'Perfect score! 🏆' : s >= 3 ? 'Nicely done! 👏' : 'Better luck next round!') + '</p>' +
        '<button type="button" class="pt-btn" data-qz="new">New quiz</button><p class="pt-small">Questions from the <a href="https://opentdb.com/" target="_blank" rel="noopener">Open Trivia Database</a> · CC BY-SA 4.0</p></div>';
      return;
    }
    var q = QUIZ.q[QUIZ.i];
    b.innerHTML = quizTabs() + '<div class="qz"><div class="qz-top"><span class="qz-cat">' + esc(q.cat) + '</span><span class="qz-n">' + (QUIZ.i + 1) + ' of ' + QUIZ.q.length + ' · score ' + QUIZ.score + '</span></div>' +
      '<p class="qz-q">' + esc(q.q) + '</p><div class="qz-opts">' + q.opts.map(function (o) { return '<button type="button" data-qa="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      '<div class="qz-foot"><span class="qz-fb" aria-live="polite"></span><button type="button" class="pt-btn pt-btn-sm" data-qz="next" hidden>' + (QUIZ.i + 1 < QUIZ.q.length ? 'Next question →' : 'See my score →') + '</button></div></div>';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-qa]'), k = e.target.closest('[data-qz]'), b = e.target.closest('[data-body]'), qc = e.target.closest('[data-qc]');
    if (qc && b) { QUIZ.cat = qc.dataset.qc; try { localStorage.setItem('mlc-quiz-cat', QUIZ.cat); } catch (er) { /* off */ } quizLoad(b); return; }
    if (k && b) { if (k.dataset.qz === 'new') quizLoad(b); if (k.dataset.qz === 'next') { QUIZ.i++; quizShow(b); } return; }
    if (!a || !b || a.disabled) return;
    var q = QUIZ.q[QUIZ.i], right = a.dataset.qa === q.a;
    [].slice.call(b.querySelectorAll('[data-qa]')).forEach(function (x) { x.disabled = true; if (x.dataset.qa === q.a) x.classList.add('ok'); });
    if (!right) a.classList.add('no'); else QUIZ.score++;
    b.querySelector('.qz-fb').textContent = right ? '✅ Correct!' : '❌ It’s ' + q.a;
    b.querySelector('[data-qz="next"]').hidden = false;
  });
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-game]'); if (!g) return;
    setTimeout(function () { gHelpBtn(g.dataset.game); }, 0);
    if (g.dataset.game === 'ws') openWordSearch(); else if (g.dataset.game === 'spot') openSpot(spotToday()); else if (g.dataset.game === 'sol') openSolitaire(); else if (g.dataset.game === 'swap') openSwap(); else if (g.dataset.game === 'more') openMoreGames(); else if (G3[g.dataset.game]) openG3(g.dataset.game); else openSudoku(g.dataset.game);
  });
  var ADDR = { n: 0 };
  function addrSaved() { try { return JSON.parse(localStorage.getItem('mlc-addr-recent') || '[]'); } catch (e) { return []; } }
  function addrSave(a) { try { var l = addrSaved().filter(function (x) { return x !== a; }); l.unshift(a); localStorage.setItem('mlc-addr-recent', JSON.stringify(l.slice(0, 6))); } catch (e) { /* storage off */ } }
  function miles(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 3958.8; }
  function mi(v) { return v < 0.1 ? Math.round(v * 5280 / 10) * 10 + ' ft' : (v < 10 ? v.toFixed(1) : Math.round(v)) + ' mi'; }
  // Dec 29: Find your neighborhood and the Address report share one window: "Dream builder & address check".
  // The neighborhood tool covers California only, so elsewhere the window is just the address check.
  // Dec 30: Dream builder & address check lives in the member area (Only you). Both tools show in every state; the Dream builder says it covers California
  function openTools() { openDream('dream'); }
  function openAddr(pre) { openDream('addr', pre); }
  function openDream(tab, pre) {
    var rec = addrSaved();
    var SUB = { dream: 'Set your budget and priorities, and see which California areas fit · built by Riddhant · prototype', addr: 'Paste any U.S. address to see the area, risks, schools, what’s nearby and more, all in one place' };
    var b = openDlg('🏡', 'Address check', SUB[tab],
      '<div class="db-tabs" role="group" aria-label="Choose a tool" hidden><button type="button" data-db="dream">🧭 Dream builder</button><button type="button" data-db="addr">📍 Address check</button></div>' +
      '<div data-dbp="dream" hidden></div><div data-dbp="addr" hidden>' +
      '<form class="ar-form" data-ar-form><label for="ar-q" class="pt-sr">Street address</label>' +
      '<input id="ar-q" autocomplete="street-address" placeholder="e.g. 200 E Santa Clara St, San Jose, CA 95113" value="' + esc(pre || '') + '">' +
      '<button class="pt-btn ar-go">Check address</button></form>' +
      (rec.length ? '<p class="ar-rec"><span>Recent:</span>' + rec.map(function (a) { return '<button type="button" data-ar-again="' + esc(a) + '">' + esc(a.length > 42 ? a.slice(0, 40) + '…' : a) + '</button>'; }).join('') + '</p>' : '') +
      '<div id="ar-out"></div></div>');
    $('#pt-dlg').classList.add('pt-wide');
    var tabs = b.querySelector('.db-tabs'), f = b.querySelector('[data-ar-form]');
    function both() { if (!tabs.isConnected) return; tabs.hidden = false; $('#pt-dlg-h').textContent = 'Dream builder & address check'; }
    function show(k) {
      b.querySelectorAll('[data-dbp]').forEach(function (e) { e.hidden = e.dataset.dbp !== k; });
      tabs.querySelectorAll('button').forEach(function (e) { e.setAttribute('aria-pressed', String(e.dataset.db === k)); });
      $('#pt-dlg-sub').textContent = SUB[k]; b.scrollTop = 0;
      var d = b.querySelector('[data-dbp="dream"]');
      if (k === 'dream' && !d.firstChild) d.innerHTML = '<iframe class="pt-nm-frame" title="Dream builder: find your neighborhood" src="' + esc(HOME) + '/neighborhood-matcher"></iframe>';
      // before an address is typed: an example address in this ZIP, with all its data (sample-home); the plain map when there is none
      var o = $('#ar-out'), hz = S.zip || '';
      if (k === 'addr' && !pre && o && !o.firstChild && /^\d{5}$/.test(hz)) {
        var plain = function () { if (o.isConnected && o.dataset.ex) o.innerHTML = '<section class="ar-c ar-mapc"><div id="ar-map"><iframe title="Map of your area" allow="fullscreen" src="/assets/mlc/map3d.html?mode=2d&addr=1&zip=' + hz + '&lens=own&zoom=outside&r=3&v=' + encodeURIComponent(VER) + '"></iframe></div></section>'; };
        o.dataset.ex = '1'; o.innerHTML = '<p class="ar-wait big">Finding an example address in ZIP ' + hz + '…</p>'; var n0 = ADDR.n;
        getJSON('/__fn/sample-home?zip=' + hz).then(function (x) { if (ADDR.n !== n0 || !o.isConnected) return; if (x && x.home) addrRun(x.home.address, { zip: hz, sale: x.home.kind === 'sale' }); else plain(); }).catch(function () { if (ADDR.n === n0) plain(); });
      }
      if (k === 'addr') setTimeout(function () { var q = $('#ar-q'); if (q) q.focus(); }, 50);
    }
    both();
    show(tab);
    f.addEventListener('submit', function (e) { e.preventDefault(); addrRun($('#ar-q').value); });
    dlgClick(b, 'addr', function (e) {
      var a = e.target.closest('[data-ar-again]'), t = e.target.closest('[data-db]');
      if (t) return show(t.dataset.db);
      if (a) { $('#ar-q').value = a.dataset.arAgain; addrRun(a.dataset.arAgain); }
    });
    if (pre) addrRun(pre);
  }
  function arCard(id, ico, title, html, wide) {
    return '<section class="ar-c' + (wide ? ' wide' : '') + '" id="ar-' + id + '"><h3><span aria-hidden="true">' + ico + '</span>' + esc(title) + '</h3><div class="ar-b">' + (html || '<p class="ar-wait">Loading…</p>') + '</div></section>';
  }
  function arSet(id, html) { var e = document.querySelector('#ar-' + id + ' .ar-b'); if (e) e.innerHTML = html; }
  function arRows(rows) {
    rows = rows.filter(function (r) { return r && r[1] != null && r[1] !== '' && r[1] !== '—'; });
    return rows.length ? '<dl class="ar-dl">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + r[1] + (r[2] ? '<small>' + r[2] + '</small>' : '') + '</dd>'; }).join('') + '</dl>' : '<p class="ar-none">Nothing found.</p>';
  }
  function addrRun(q, ex) {   // ex: an example shown before anyone typed an address
    q = String(q || '').trim(); if (q.length < 5) { $('#ar-q').focus(); return; }
    var run = ++ADDR.n, out = $('#ar-out');
    out.innerHTML = '<p class="ar-wait big">Looking up the address…</p>';
    getJSON('/api/mlc-addr?q=' + encodeURIComponent(q)).then(function (A) {
      if (run !== ADDR.n) return;
      if (A.error) { out.innerHTML = '<p class="pt-empty">' + esc(A.error) + '</p>'; return; }
      if (ex) A.ex = ex; else addrSave(q);
      var ll = A.lat.toFixed(6) + ',' + A.lon.toFixed(6), full = A.address;
      out.innerHTML = (ex ? '<p class="ar-ex"><b>Example</b> A sample address in ZIP ' + esc(ex.zip) + ', so you can see what a report looks like. Type any address above to check your own.</p>' : '') + '<div class="ar-head"><div><b>' + esc(full) + '</b><span>' + esc([A.place || A.city, A.county && A.county.name, A.zip && 'ZIP ' + A.zip].filter(Boolean).join(' · ')) + '</span>' +
        (A.source === 'osm' ? '<small>Matched by OpenStreetMap, so the spot may be approximate.</small>' : '') + '</div>' +
        '<div class="ar-links"><a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(full) + '" target="_blank" rel="noopener">Google Maps</a>' +
        '<a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + ll + '" target="_blank" rel="noopener">Street View</a>' +
        '<a href="https://www.zillow.com/homes/' + encodeURIComponent(full) + '_rb/" target="_blank" rel="noopener nofollow">Zillow</a>' +
        '<a href="https://www.redfin.com/search?q=' + encodeURIComponent(full) + '" target="_blank" rel="noopener nofollow">Redfin</a></div></div>' +
        '<div class="ar-grid">' +
        '<section class="ar-c wide ar-mapc"><div id="ar-map"></div><p class="ar-key"><span>🏠 this address</span><span>Dashed circle: 1 mile</span></p></section>' +
        arCard('risk', '⚠️', 'Risks at this spot') + arCard('where', '🏛️', 'Districts and schools') +
        arCard('hv', '📈', 'Home values here since 1990', '', true) + '<div id="ar-pmw" class="wide" hidden></div>' +
        arCard('near', '🚶', 'Within a mile') + arCard('zip', '👥', 'The neighborhood (ZIP ' + (A.zip || '') + ')') +
        arCard('val', '💲', 'Estimated value', '', true) + arCard('prop', '🧾', 'Property tax and sale history', '', true) + arCard('now', '🌤️', 'Right now') + arCard('homes', '🏡', 'Homes for sale nearby') + arCard('county', '💼', (A.county ? A.county.name : 'County') + ': jobs and history') +
        '</div><p class="pt-small ar-src">Sources: U.S. Census Bureau (geocoder, ACS 2020–24), FEMA flood maps, USGS elevation' + (A.state === 'CA' ? ', CAL FIRE fire hazard zones' : '') +
        ', OpenStreetMap, National Weather Service, NOAA, BLS, BEA, FEMA disaster declarations, NOAA billion-dollar disasters' + (A.state === 'CA' ? ', Caltrans' : '') +
        ', RentCast listings. Always check the official sources before you buy, rent or build.</p>';
      // ---- risks ----
      var fl = A.flood, fire = A.fire, rows = [];
      if (fl) {
        var high = fl.sfha, z = fl.zone, lbl = !z ? 'Not mapped' : high ? 'High risk (zone ' + z + ')' : z === 'D' ? 'Not studied (zone D)' : /^X/.test(z) ? (/0.2/.test(fl.sub) ? 'Moderate risk (zone X, 0.2% shaded)' : 'Low risk (zone X)') : 'Zone ' + z;
        rows.push(['Flood zone (FEMA)', '<span class="ar-pill ' + (high ? 'r' : /Moderate/.test(lbl) ? 'a' : z ? 'g' : '') + '">' + esc(lbl) + '</span>', z === 'D' ? 'FEMA hasn’t studied flood risk here; ask the city or county' : high ? 'Flood insurance usually required with a mortgage' + (fl.bfe ? ' · base flood elevation ' + fl.bfe + ' ft' : '') : '']);
      } else rows.push(['Flood zone (FEMA)', 'Couldn’t check', '']);
      if (A.state === 'CA') rows.push(['Fire hazard (CAL FIRE)', fire ? (fire.zone && !/non.?wildland/i.test(fire.zone) ? '<span class="ar-pill ' + (/very high/i.test(fire.zone) ? 'r' : /high/i.test(fire.zone) ? 'a' : 'g') + '">' + esc(fire.zone) + '</span>' : '<span class="ar-pill g">' + (/non.?wildland/i.test(fire.zone) ? 'Not a wildland fire zone' : 'Not in a mapped zone') + '</span>') : 'Couldn’t check', fire && fire.area ? esc(fire.area) : '']);
      if (A.elev_ft != null) rows.push(['Ground elevation', num(A.elev_ft) + ' ft', A.elev_ft < 15 ? 'Low-lying: check flooding and sea-level maps' : '']);
      arSet('risk', arRows(rows) + '<div id="ar-risk2"></div><p class="ar-more"><a href="https://msc.fema.gov/portal/search?AddressQuery=' + encodeURIComponent(full) + '" target="_blank" rel="noopener">FEMA flood map</a>' +
        (A.state === 'CA' ? ' · <a href="https://experience.arcgis.com/experience/03beab8511814e79a0e4eabf0d3e7247" target="_blank" rel="noopener">CAL FIRE zone viewer</a> · <a href="https://maps.conservation.ca.gov/cgs/EQZApp/app/" target="_blank" rel="noopener">Earthquake zones (CGS)</a>' : '') + '</p>');
      // ---- districts ----
      arSet('where', arRows([['City or place', esc(A.place || A.city || 'Unincorporated')], ['County', A.county ? esc(A.county.name) : null],
        ['School district', A.schools.length ? esc(A.schools.join(' · ')) : null, '<a href="https://www.greatschools.org/search/search.page?q=' + encodeURIComponent(full) + '" target="_blank" rel="noopener nofollow">Schools for this address on GreatSchools</a>'],
        ['U.S. House', A.congress ? esc(A.congress) : null], ['State Senate', A.state_senate ? esc(A.state_senate) : null], ['State Assembly / House', A.state_assembly ? esc(A.state_assembly) : null],
        ['Census tract', A.tract ? esc(A.tract.name) : null], ['Coordinates', esc(A.lat.toFixed(5) + ', ' + A.lon.toFixed(5))]]));
      addrMore(A, run);
    }).catch(function () { if (run === ADDR.n) out.innerHTML = '<p class="pt-empty">The address lookup isn’t answering right now. Try again in a minute.</p>'; });
  }
  function addrMore(A, run) {
    var zip = A.zip, cg = A.county && A.county.geoid, live = function () { return run === ADDR.n; };
    var sb = function (path) { return getJSON(SB + '/rest/v1/' + path, SBH).catch(function () { return []; }); };
    // ---- neighborhood: ZIP compared with the county ----
    Promise.all([zip ? sb('map_areas?select=geoid,population,median_home_value,owner_pct,mean_commute_min,broadband_pct,land_sqmi&geoid=eq.Z' + zip) : [], cg ? sb('map_areas?select=geoid,population,median_home_value,owner_pct,mean_commute_min,broadband_pct,land_sqmi&geoid=eq.' + cg) : [],
      sb('map_acs_extra?select=geoid,median_age,median_income,poverty_pct,uninsured_pct,bachelors_pct,foreign_born_pct,veterans_pct&geoid=in.(' + ['Z' + zip, cg].filter(Boolean).join(',') + ')'),
      zip ? sb('map_zip_buildings?select=buildings,n_large&zip=eq.' + zip) : []]).then(function (r) {
      if (!live()) return;
      var z = r[0][0] || {}, c = r[1][0] || {}, ex = {}; r[2].forEach(function (x) { ex[x.geoid] = x; }); var ze = ex['Z' + zip] || {}, ce = ex[cg] || {}, bd = r[3][0];
      var P = function (v) { return v == null ? null : Math.round(v) + '%'; }, cmp = function (v) { return v == null ? '' : 'county ' + v; };
      var dens = z.population && z.land_sqmi ? Math.round(z.population / z.land_sqmi) : null;
      arSet('zip', arRows([['People', z.population != null ? num(z.population) : null, dens ? num(dens) + ' per sq mi' : ''],
        ['Median home value', z.median_home_value ? money(z.median_home_value) : null, cmp(c.median_home_value && money(c.median_home_value))],
        ['Median household income', ze.median_income ? '$' + num(ze.median_income) : null, cmp(ce.median_income && '$' + num(ce.median_income))],
        ['Own their home', P(z.owner_pct), cmp(P(c.owner_pct))], ['Median age', ze.median_age, cmp(ce.median_age)],
        ['College degree', P(ze.bachelors_pct), cmp(P(ce.bachelors_pct))], ['Below poverty line', P(ze.poverty_pct), cmp(P(ce.poverty_pct))],
        ['No health insurance', P(ze.uninsured_pct), cmp(P(ce.uninsured_pct))], ['Born abroad', P(ze.foreign_born_pct), cmp(P(ce.foreign_born_pct))],
        ['Average commute', z.mean_commute_min ? Math.round(z.mean_commute_min) + ' min' : null, cmp(c.mean_commute_min && Math.round(c.mean_commute_min) + ' min')],
        ['Home broadband', P(z.broadband_pct), cmp(P(c.broadband_pct))], ['Buildings', bd ? num(bd.buildings) : null, '']]));
    });
    // ---- county: jobs, economy, disaster history; state's costliest hazards ----
    Promise.all([cg ? sb('map_jobs?select=year,employment,avg_annual_pay,emp_change_pct&geoid=eq.' + cg) : [], cg ? sb('map_gdp?select=year,gdp_k,gdp_prev_k,top&geoid=eq.' + cg) : [],
      cg ? sb('map_county_disasters?select=incident_type,declarations,last_declared&geoid=eq.' + cg + '&order=declarations.desc') : [], A.state ? sb('map_state_hazards?select=hazard,cost_musd,events&state=eq.' + A.state + '&order=cost_musd.desc&limit=3') : []]).then(function (r) {
      if (!live()) return;
      var j = r[0][0], g = r[1][0], dis = r[2], hz = r[3];
      var gr = g && g.gdp_prev_k ? ((g.gdp_k / g.gdp_prev_k - 1) * 100).toFixed(1) + '% from a year before' : '';
      arSet('county', arRows([['Jobs', j ? num(j.employment) : null, j && j.emp_change_pct != null ? (j.emp_change_pct > 0 ? '+' : '') + Number(j.emp_change_pct).toFixed(1) + '% in a year' : ''],
        ['Average pay', j && j.avg_annual_pay ? '$' + num(j.avg_annual_pay) + ' a year' : null, j ? String(j.year) : ''],
        ['Economy (GDP)', g ? (g.gdp_k >= 1e6 ? '$' + (g.gdp_k / 1e6).toFixed(1) + 'B' : '$' + Math.round(g.gdp_k / 1e3) + 'M') : null, gr],
        ['Federal disasters since 2000', dis.length ? dis.slice(0, 4).map(function (d) { return esc(d.incident_type) + ' ' + d.declarations; }).join(' · ') : 'None', dis[0] ? 'last ' + new Date(dis.reduce(function (a, d) { return d.last_declared > a ? d.last_declared : a; }, '') + 'T12:00:00').getFullYear() : ''],
        [A.state + '’s costliest hazards', hz.length ? hz.map(function (h) { return esc(h.hazard); }).join(' · ') : null, 'billion-dollar disasters since 1980']]));
    });
    addrValue(A, live); addrProp(A, live); addrHome(A, live);
    // ---- right now: weather, alerts, road closures, rivers ----
    if (zip) Promise.all([getJSON('/api/mlc-wx?zip=' + zip).catch(function () { return null; }), getJSON('/api/mlc-alerts?zip=' + zip + '&f=2').catch(function () { return null; }),
      getJSON('/api/mlc-traffic?zip=' + zip + '&v=2').then(function (x) { return import('/assets/mlc/county.js').then(function (m) { return m.add(x, zip); }).catch(function () { return x; }); }).catch(function () { return null; }), getJSON('/api/mlc-flood?zip=' + zip + '&v=2').catch(function () { return null; })]).then(function (r) {
      if (!live()) return;
      var wx = r[0], al = r[1], tr = r[2], fd = r[3], h = wx && wx.hourly && wx.hourly[0], d1 = wx && wx.days && wx.days[0];
      var alerts = []; if (al && al.alerts) Object.keys(al.alerts).forEach(function (k) { (al.alerts[k] || []).forEach(function (a) { if (alerts.indexOf(a.title) < 0) alerts.push(a.title); }); });
      var cl = tr && tr.closures ? tr.closures.filter(function (c) { return !c.ended && c.lat; }).map(function (c) { c.d = miles(A.lat, A.lon, c.lat, c.lon); return c; }).filter(function (c) { return c.d < 5; }).sort(function (a, b) { return a.d - b.d; }) : [];
      var gs = fd && fd.gauges ? fd.gauges.filter(function (q) { return isFinite(q.lat); }).map(function (q) { q.d = miles(A.lat, A.lon, q.lat, q.lon); return q; }).sort(function (a, b) { return a.d - b.d; }) : [];
      arSet('now', arRows([['Weather', h ? esc(h.temp + '° · ' + h.short) : null, d1 ? esc(d1.name + ': ' + d1.short) : ''],
        ['Alerts', alerts.length ? esc(alerts.slice(0, 3).join(' · ')) : 'None right now', ''],
        ['Road closures within 5 mi', tr && tr.supported ? (cl.length ? esc(cl.map(function (c) { return [c.route, c.dir].filter(Boolean).join(' ') + (c.from ? ' at ' + c.from : '') + ' · ' + mi(c.d); }).filter(function (s, i, a) { return a.indexOf(s) === i; }).slice(0, 2).join(' · ')) : 'None') : null, ''],
        ['Nearest river gauge', gs[0] ? esc(gs[0].name) + ' · ' + mi(gs[0].d) : null, gs[0] ? (gs[0].now ? 'Flooding now' : gs[0].next ? 'Forecast to flood' : 'Normal') : '']]));
    });
    else arSet('now', '<p class="ar-none">No ZIP code for this spot.</p>');
    // ---- homes for sale nearby, from this page's saved listings (no new paid searches) ----
    Promise.resolve(S.data && S.data.homes).then(function (x) {
      if (!live()) return;
      var rows = x ? homesRows(x).filter(function (h) { return h.lat != null; }).map(function (h) { h._d = miles(A.lat, A.lon, h.lat, h.lon); return h; }).filter(function (h) { return h._d <= 2; }).sort(function (a, b) { return a._d - b._d; }) : [];
      var num0 = String(A.address).match(/^\d+/), self = num0 && rows.filter(function (h) { return h._d < 0.05 && String(h.address || '').indexOf(num0[0]) === 0; })[0];
      if (!rows.length) { arSet('homes', '<p class="ar-none">No saved listings within 2 miles. Listings cover the area around ' + esc(S.zip || 'this page') + '’s ZIP code.</p>'); return; }
      var pr = rows.map(function (h) { return h.price; }), ppsf = median(rows.map(function (h) { return h.sqft ? h.price / h.sqft : null; }));
      arSet('homes', (self ? '<p class="ar-self"><b>This home is listed: ' + esc(money(self.price)) + '</b> · ' + esc([self.beds != null ? self.beds + ' bd' : '', self.baths != null ? self.baths + ' ba' : '', self.sqft ? num(self.sqft) + ' sq ft' : '', self.days != null ? self.days + ' days on market' : ''].filter(Boolean).join(' · ')) + '</p>' : '') +
        arRows([['For sale within 2 mi', String(rows.length), ''], ['Median asking price', money(median(pr)), money(Math.min.apply(null, pr)) + ' to ' + money(Math.max.apply(null, pr))], ['Median price per sq ft', ppsf ? '$' + num(Math.round(ppsf)) : null, '']]) +
        '<ul class="ar-hl">' + rows.slice(0, 5).map(function (h) {
          return '<li><a href="https://www.zillow.com/homes/' + encodeURIComponent([h.address, h.city, h.zip].filter(Boolean).join(' ')) + '_rb/" target="_blank" rel="noopener nofollow"><b>' + esc(money(h.price)) + '</b> ' + esc(h.address || '') + '<small>' + esc([h.beds != null ? h.beds + ' bd' : '', h.sqft ? num(h.sqft) + ' sq ft' : '', mi(h._d)].filter(Boolean).join(' · ')) + '</small></a></li>';
        }).join('') + '</ul>');
    });
    // ---- within a mile (OpenStreetMap) + the map ----
    var CATS = [['groc', 'Groceries', 'nwr["shop"~"^(supermarket|greengrocer)$"]'], ['school', 'Schools', 'nwr["amenity"~"^(school|kindergarten)$"]'], ['park', 'Parks & playgrounds', 'nwr["leisure"~"^(park|playground)$"]["name"]'],
      ['transit', 'Transit stops', 'nwr["highway"="bus_stop"];nwr["railway"~"^(station|tram_stop|halt)$"];nwr["public_transport"="station"]'], ['health', 'Health care', 'nwr["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]'],
      ['eat', 'Restaurants & cafes', 'nwr["amenity"~"^(restaurant|cafe|fast_food)$"]'], ['safe', 'Fire & police stations', 'nwr["amenity"~"^(fire_station|police)$"]'], ['lib', 'Libraries', 'nwr["amenity"="library"]']];
    var around = '(around:1609,' + A.lat + ',' + A.lon + ')';
    var oq = '[out:json][timeout:25];(' + CATS.map(function (c) { return c[2].split(';').map(function (s) { return s + around + ';'; }).join(''); }).join('') + ');out center tags 1500;';
    var near = fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(oq) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    near.then(function (j) {
      if (!live()) return;
      var by = {}; CATS.forEach(function (c) { by[c[0]] = []; });
      (j.elements || []).forEach(function (e) {
        var t = e.tags || {}, la = e.lat || (e.center && e.center.lat), lo = e.lon || (e.center && e.center.lon); if (la == null) return;
        var k = /supermarket|greengrocer/.test(t.shop) ? 'groc' : /school|kindergarten/.test(t.amenity) ? 'school' : /park|playground/.test(t.leisure) ? 'park' : t.highway === 'bus_stop' || t.railway || t.public_transport === 'station' ? 'transit' :
          /hospital|clinic|doctors|pharmacy/.test(t.amenity) ? 'health' : /restaurant|cafe|fast_food/.test(t.amenity) ? 'eat' : /fire_station|police/.test(t.amenity) ? 'safe' : t.amenity === 'library' ? 'lib' : null;
        if (k) by[k].push({ n: t.name || '', la: la, lo: lo, d: miles(A.lat, A.lon, la, lo) });
      });
      arSet('near', arRows(CATS.map(function (c) {
        var L = by[c[0]].sort(function (a, b) { return a.d - b.d; }), named = L.filter(function (x) { return x.n; })[0], half = L.filter(function (x) { return x.d <= 0.5; }).length;
        return [c[1], L.length ? String(L.length) : 'None', L.length ? (named ? 'nearest ' + esc(named.n) + ' · ' + mi(named.d) : 'nearest ' + mi(L[0].d)) + (half ? ' · ' + half + ' within ½ mi' : '') : ''];
      })) + '<p class="pt-small">From OpenStreetMap, which can miss places.</p>');
    }).catch(function () { if (live()) arSet('near', '<p class="ar-none">The map server is busy, so nearby places couldn’t be counted. Try again in a minute.</p>'); });
    // Dec 30: the same map as the main page, opened on this address. The spot goes after # so it is never sent anywhere.
    var mf = document.createElement('iframe'); mf.title = 'Map of ' + A.address; mf.allow = 'fullscreen';
    mf.src = '/assets/mlc/map3d.html?mode=2d&addr=1&zip=' + encodeURIComponent(A.zip || '') + '&lens=own&r=3&v=' + encodeURIComponent(VER) + '#' + encodeURIComponent(JSON.stringify({ la: A.lat, lo: A.lon, n: A.address }));
    document.getElementById('ar-map').replaceChildren(mf);
  }
  // Tax assessments, property taxes and sale history (RentCast property records). Saved per address; a new lookup is paid,
  // so only signed-in members can start one. Owner names are never shown.
  function memberToken() { try { var v = JSON.parse(localStorage.getItem('mlc-auth') || 'null'); return v && v.user && v.access_token ? v.access_token : ''; } catch (e) { return ''; } }
  // Dec 24: estimated value with comparable homes (RentCast value estimate). Members start new lookups; then everyone sees it for 30 days.
  function addrValue(A, live, ask) {
    var addr = String(A.address).replace(/,\s*(\d{5})$/, ' $1'), tok = A.ex && !ask ? '' : memberToken();
    var h = Object.assign({ 'content-type': 'application/json' }, SBH); if (tok) h['x-member-token'] = tok;
    var $$ = function (n) { return n == null ? '—' : '$' + num(Math.round(n)); };
    fetch('/__fn/property-record', { method: 'POST', headers: h, body: JSON.stringify({ address: addr, kind: 'value' }) }).then(function (r) { return r.json(); }).then(function (x) {
      if (!live()) return;
      if (!x.configured) { arSet('val', '<p class="ar-none">Value estimates aren’t set up yet.</p>'); return; }
      if (x.member_only && !x.value && A.ex && memberToken()) { arSet('val', '<p class="ar-none">Not looked up yet for this example.</p><p class="ar-more"><button type="button" class="pt-btn" data-ar-ask>See its estimated value</button></p>'); $('#ar-val [data-ar-ask]').onclick = function () { this.disabled = true; addrValue(A, live, true); }; return; }
      if (x.member_only && !x.value) { arSet('val', '<p class="ar-none">This home’s value hasn’t been estimated yet. <a href="/mypage?signin=1">Sign in</a> as a member to estimate it; after that it shows for everyone for 30 days. No phone number, no agent calls.</p>'); return; }
      if (x.error === 'budget') { arSet('val', '<p class="ar-none">This month’s value estimates are used up. Try again next month.</p>'); return; }
      if (x.error) { arSet('val', '<p class="ar-none">The value estimate isn’t answering right now. Try again in a minute.</p>'); return; }
      var v = x.value;
      if (!v || !v.price) { arSet('val', '<p class="ar-none">There isn’t enough nearby sales data to estimate this home’s value.</p>'); return; }
      var lo = v.low || v.price, hi = v.high || v.price, pct = hi > lo ? Math.max(0, Math.min(100, (v.price - lo) / (hi - lo) * 100)) : 50;
      var comps = (v.comps || []).filter(function (c) { return c.price; });
      var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''; };
      arSet('val', '<div class="ar-val"><div class="ar-val-main"><small>Estimated value</small><b>' + $$(v.price) + '</b>' +
        '<div class="ar-val-bar" aria-hidden="true"><i style="left:' + pct.toFixed(0) + '%"></i></div><span class="ar-val-rng"><span>' + $$(lo) + '</span><span>likely range</span><span>' + $$(hi) + '</span></span></div>' +
        (comps.length ? '<div class="ar-val-comps"><h4>Comparable homes</h4><table class="ar-tab"><thead><tr><th>Home</th><th>Price</th><th>Size</th><th>Distance</th><th>When</th></tr></thead><tbody>' + comps.map(function (c) {
          return '<tr><td>' + esc(String(c.address || '').split(',')[0]) + '</td><td><b>' + $$(c.price) + '</b></td><td>' + esc([c.beds != null ? c.beds + ' bd' : '', c.baths != null ? c.baths + ' ba' : '', c.sqft ? num(c.sqft) + ' sq ft' : ''].filter(Boolean).join(' · ')) +
            '</td><td>' + (c.mi != null ? c.mi.toFixed(1) + ' mi' : '') + '</td><td>' + esc(c.status === 'Active' ? 'For sale now' : d(c.removed || c.listed)) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '') + '</div>' +
        '<p class="pt-small">An automated estimate from RentCast, based on nearby listings and sales' + (x.value_at ? ', made ' + esc(ago(x.value_at)) : '') + '. It doesn’t know the home’s condition or upgrades, so treat it as a starting point, not an appraisal.</p>');
    }).catch(function () { if (live()) arSet('val', '<p class="ar-none">The value estimate isn’t answering right now.</p>'); });
  }
  // Dec 30: our own housing records (homevalue.js): values since 1990 everywhere; permits and assessor facts in San Francisco and Marin
  function addrHome(A, live) {
    var put = function (k, h) {
      if (k !== 'hv' && !document.getElementById('ar-' + k)) { var w = document.getElementById('ar-pmw'); if (!w) return; w.hidden = false; w.insertAdjacentHTML('beforeend', k === 'pm' ? arCard('pm', '🔨', 'Building permits') : arCard('sf', '🏛️', 'Assessor’s record')); }
      arSet(k, h);
    };
    var go = function () { if (live()) window.MLCHome.run({ SB: SB, SBK: SBK, esc: esc, token: memberToken, sale: function (fn) { if (ADDR.sale) fn(ADDR.sale); ADDR.onSale = fn; } }, A, put, live); };
    ADDR.sale = ADDR.onSale = null; if (window.MLCHome) return go();
    var sc = document.createElement('script'); sc.src = '/assets/mlc/homevalue.js?v=20261230a'; sc.onload = go; sc.onerror = function () { put('hv', '<p class="ar-none">This couldn’t load. Try again in a minute.</p>'); }; document.head.appendChild(sc);
  }
  function addrProp(A, live, ask) {
    var addr = String(A.address).replace(/,\s*(\d{5})$/, ' $1'), tok = A.ex && !ask ? '' : memberToken();
    var h = Object.assign({ 'content-type': 'application/json' }, SBH); if (tok) h['x-member-token'] = tok;
    var cty = A.county ? A.county.name : 'county';
    var links = '<p class="ar-more"><a href="https://www.google.com/search?q=' + encodeURIComponent(cty + ' ' + A.state + ' assessor parcel search') + '" target="_blank" rel="noopener">' + esc(cty) + ' assessor</a> · ' +
      '<a href="https://www.google.com/search?q=' + encodeURIComponent(cty + ' ' + A.state + ' property tax lookup') + '" target="_blank" rel="noopener">' + esc(cty) + ' tax collector</a> · ' +
      '<a href="https://www.zillow.com/homes/' + encodeURIComponent(A.address) + '_rb/" target="_blank" rel="noopener nofollow">Price history on Zillow</a></p>';
    fetch('/__fn/property-record', { method: 'POST', headers: h, body: JSON.stringify({ address: addr }) }).then(function (r) { return r.json(); }).then(function (x) {
      if (!live()) return;
      if (!x.configured) { arSet('prop', '<p class="ar-none">Property records aren’t set up yet.</p>' + links); return; }
      if (x.member_only && !x.record && A.ex && memberToken()) { arSet('prop', '<p class="ar-none">Not looked up yet for this example.</p><p class="ar-more"><button type="button" class="pt-btn" data-ar-ask>See its tax and sale history</button></p>' + links); $('#ar-prop [data-ar-ask]').onclick = function () { this.disabled = true; addrProp(A, live, true); }; return; }
      if (x.member_only && !x.record) {
        arSet('prop', '<p class="ar-none">Tax and sale history for this home hasn’t been looked up yet. <a href="/mypage?signin=1">Sign in</a> as a member to look it up; after that it shows for everyone.</p>' + links); return;
      }
      if (x.error === 'budget') { arSet('prop', '<p class="ar-none">This month’s property lookups are used up. Try again next month.</p>' + links); return; }
      if (x.error) { arSet('prop', '<p class="ar-none">The property lookup isn’t answering right now. Try again in a minute.</p>' + links); return; }
      var p = x.record;
      if (!x.found || !p) { arSet('prop', '<p class="ar-none">No property record was found for this address. It may be new, a unit in a larger building, or written differently in county records.</p>' + links); return; }
      if (p.last_sale_price) { ADDR.sale = { price: p.last_sale_price, date: p.last_sale_date }; if (ADDR.onSale) ADDR.onSale(ADDR.sale); }
      var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''; };
      var $$ = function (n) { return n == null ? '—' : '$' + num(Math.round(n)); };
      var facts = arRows([['Last sold', p.last_sale_price ? $$(p.last_sale_price) : (p.last_sale_date ? 'Price not recorded' : null), d(p.last_sale_date)],
        ['Home', [p.type, p.beds != null ? p.beds + ' bd' : '', p.baths != null ? p.baths + ' ba' : '', p.sqft ? num(p.sqft) + ' sq ft' : ''].filter(Boolean).join(' · ') || null, p.year ? 'built ' + p.year : ''],
        ['Lot', p.lot ? num(p.lot) + ' sq ft' : null, p.lot ? (p.lot / 43560).toFixed(2) + ' acres' : ''], ['Parcel number (APN)', p.apn ? esc(p.apn) : null, p.zoning ? 'zoning ' + esc(p.zoning) : ''],
        ['HOA', p.hoa ? $$(p.hoa) + ' a month' : null, '']]);
      var tx = {}; (p.taxes || []).forEach(function (t) { tx[t.year] = t.total; });
      var yrs = (p.assessments || []).map(function (a) { return a.year; }); (p.taxes || []).forEach(function (t) { if (yrs.indexOf(t.year) < 0) yrs.push(t.year); });
      yrs.sort(function (a, b) { return b - a; });
      var asOf = {}; (p.assessments || []).forEach(function (a) { asOf[a.year] = a; });
      var tax = yrs.length ? '<table class="ar-tab"><thead><tr><th>Year</th><th>Assessed value</th><th>Land</th><th>Building</th><th>Property tax</th></tr></thead><tbody>' + yrs.slice(0, 8).map(function (y) {
        var a = asOf[y] || {}; return '<tr><td>' + y + '</td><td>' + $$(a.value) + '</td><td>' + $$(a.land) + '</td><td>' + $$(a.improvements) + '</td><td><b>' + $$(tx[y]) + '</b></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="ar-none">No tax figures on record.</p>';
      var sales = (p.history || []).filter(function (e) { return e.date; });
      var hist = sales.length ? '<ul class="ar-sales">' + sales.slice(0, 12).map(function (e, i) {
        var prev = sales.slice(i + 1).filter(function (q) { return q.price && /sale/i.test(q.event || '') ; })[0];
        var ch = e.price && prev && /sale/i.test(e.event || '') ? Math.round((e.price / prev.price - 1) * 100) : null;
        return '<li><span class="dt">' + esc(d(e.date)) + '</span><span class="ev">' + esc(e.event || 'Record') + '</span><b>' + (e.price ? $$(e.price) : '') + '</b>' + (ch != null ? '<small class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '') + ch + '% since ' + esc(d(prev.date)) + '</small>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="ar-none">No sales on record.</p>';
      var ca = A.state === 'CA' ? '<p class="pt-small">In California, a buyer’s yearly property tax is reset from the price paid, roughly 1.1% to 1.3% of it, so the taxes above can be much lower than a new owner would pay.</p>' : '';
      arSet('prop', '<div class="ar-prop"><div>' + facts + '<h4>Sales</h4>' + hist + '</div><div><h4>Assessed value and taxes</h4>' + tax + ca + '</div></div>' +
        '<p class="pt-small">County records via RentCast' + (x.fetched_at ? ', looked up ' + esc(ago(x.fetched_at)) : '') + '. Check the county before you rely on them.</p>' + links);
    }).catch(function () { if (live()) arSet('prop', '<p class="ar-none">The property lookup isn’t answering right now.</p>' + links); });
  }
  // Map of the area around the ZIP with every saved listing as a pin (MapLibre, OpenFreeMap streets)
  var mlLoad = null;
  function loadMapLibre() {
    if (window.maplibregl) return Promise.resolve();
    if (!mlLoad) mlLoad = new Promise(function (ok, bad) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js'; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc);
    });
    return mlLoad;
  }
  var homeMap = null;
  // Dec 29: the map is drawn in steps: town cards when zoomed out, price tags closer in, then beds and baths, then size, type and days
  var HM_COL = ['#15803D', '#1D4ED8', '#7E22CE'];
  function hmTier(p) { return p < 750000 ? 0 : p < 1500000 ? 1 : 2; }
  function hmKind(h) { var t = h.type || ''; return t === 'Land' ? 'land' : /Condo|Townhouse|Apartment/.test(t) ? 'condo' : 'house'; }
  function hmLot(h) { return !h.lot ? '' : h.lot >= 21780 ? (Math.round(h.lot / 4356) / 10) + ' acres' : num(h.lot) + ' sq ft lot'; }
  function hmImages(m) {
    function cv(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); draw(x); return x.getImageData(0, 0, w, h); }
    function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
    HM_COL.forEach(function (col, i) {
      [0, 1].forEach(function (nw) {
        // a round badge with a small house; new listings get a gold ring
        m.addImage('hm-pin' + i + nw, cv(56, 56, function (x) {
          x.shadowColor = 'rgba(15,27,46,.35)'; x.shadowBlur = 5; x.shadowOffsetY = 2; x.fillStyle = nw ? '#F5B301' : '#fff'; x.beginPath(); x.arc(28, 27, 23, 0, 7); x.fill();
          x.shadowColor = 'transparent'; x.fillStyle = col; x.beginPath(); x.arc(28, 27, 18.5, 0, 7); x.fill();
          x.fillStyle = '#fff'; x.beginPath(); x.moveTo(28, 15); x.lineTo(41, 27); x.lineTo(37, 27); x.lineTo(37, 37); x.lineTo(19, 37); x.lineTo(19, 27); x.lineTo(15, 27); x.closePath(); x.fill();
          x.fillStyle = col; x.fillRect(25, 29, 6, 8);
        }), { pixelRatio: 2 });
        // the tag behind the words; it stretches to fit them
        m.addImage('hm-tag' + i + nw, cv(64, 52, function (x) {
          x.shadowColor = 'rgba(15,27,46,.3)'; x.shadowBlur = 6; x.shadowOffsetY = 2; rr(x, 6, 5, 52, 40, 13); x.fillStyle = '#fff'; x.fill();
          x.shadowColor = 'transparent'; x.lineWidth = nw ? 4 : 3; x.strokeStyle = nw ? '#F5B301' : col; x.stroke();
        }), { pixelRatio: 2, stretchX: [[24, 40]], stretchY: [[20, 30]], content: [16, 11, 48, 39] });
      });
    });
  }
  function hmCard(h, st, typ, at, n) {
    var t = hmTier(h.price), pp = h.sqft && h.type !== 'Land' ? h.price / h.sqft : 0, tw = typ[townOf(h)], d = pp && tw ? Math.round((pp / tw - 1) * 100) : null, kind = hmKind(h);
    var where = [h.address, h.unit, h.city, st, h.zip].filter(Boolean).join(' ');
    var big = [h.beds != null ? ['🛏️', h.beds, 'beds'] : 0, h.baths != null ? ['🛁', h.baths, 'baths'] : 0, h.sqft ? ['📐', num(h.sqft), 'sq ft'] : 0].filter(Boolean);
    var rows = [['Price per sq ft', pp ? '$' + num(Math.round(pp)) + (d != null ? ' <em class="' + (d > 0 ? 'up' : 'dn') + '">' + (Math.abs(d) < 3 ? 'about usual' : Math.abs(d) + '% ' + (d > 0 ? 'above' : 'below') + ' the usual') + ' for ' + esc(townOf(h)) + '</em>' : '') : ''],
      ['Lot', esc(hmLot(h).replace(' lot', ''))], ['Built', h.year ? esc(h.year) : ''], ['HOA', h.hoa ? '$' + num(Math.round(h.hoa)) + ' a month' : ''], ['On the market', h.days != null ? num(h.days) + (h.days === 1 ? ' day' : ' days') : ''], ['Listed by', esc(h.office || '')]].filter(function (r) { return r[1]; });
    return '<div class="hm-card t' + t + '">' + (homePic(h) ? '<div class="hm-pic"><img src="' + homePic(h) + '" alt="The spot from above" onerror="this.parentNode.remove()"><i class="hc-pin" aria-hidden="true"></i></div>' : '') + '<div class="hm-top"><span class="hm-ic" aria-hidden="true">' + (kind === 'land' ? '🌳' : kind === 'condo' ? '🏢' : '🏡') + '</span><span><b>' + esc(money(h.price)) + '</b><small>' + esc(h.type || 'Home') + '</small></span>' + (h.days != null && h.days <= 7 ? '<i>New</i>' : '') + '</div>' +
      '<div class="hm-in"><p class="hm-ad"><b>' + esc([h.address, h.unit].filter(Boolean).join(' ')) + '</b>' + esc([townOf(h), h.zip].filter(Boolean).join(' ')) + '</p>' +
      (big.length ? '<div class="hm-big">' + big.map(function (g) { return '<span><b>' + esc(g[1]) + '</b>' + g[2] + '</span>'; }).join('') + '</div>' : '') +
      '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' +
      '<div class="hm-go"><a href="https://www.zillow.com/homes/' + encodeURIComponent(where) + '_rb/" target="_blank" rel="noopener nofollow">Photos on Zillow ↗</a><button type="button" data-hmaddr="' + esc(where) + '">Address check</button></div>' +
      (n > 1 ? '<div class="hm-pg"><button type="button" data-hmgo="-1" aria-label="Previous home here">‹</button>' + (at + 1) + ' of ' + n + ' homes here<button type="button" data-hmgo="1" aria-label="Next home here">›</button></div>' : '') + '</div></div>';
  }
  // Dec 30: school district, schools and everyday places for any ZIP code or address (its own file, loaded when first opened)
  function openSchools() {
    var go = function () { window.MLCSchools.open({ openDlg: openDlg, esc: esc, num: num, mi: mi, miles: miles, getJSON: getJSON, loadMapLibre: loadMapLibre, SB: SB, SBH: SBH }, S.zip); };
    if (window.MLCSchools) return go();
    var sc = document.createElement('script'); sc.src = '/assets/mlc/schools.js?v=20270101c'; sc.onload = go;
    sc.onerror = function () { openDlg('🏫', 'Schools & essentials by ZIP', '', '<p class="pt-empty">This couldn’t load. Try again in a minute.</p>'); }; document.head.appendChild(sc);
  }
  function openHomeMap() {
    var b = openDlg('🗺️', 'Open-house map', 'Loading…', '<div class="hm-bar" role="group" aria-label="Kind of home"></div><div class="pt-hmap" id="pt-hmap" role="region" aria-label="Map of homes for sale"></div>' +
      '<div class="hm-key" role="group" aria-label="Show or hide by price">' + ['Under $750K', '$750K–$1.5M', 'Over $1.5M'].map(function (t, i) { return '<button type="button" data-hmt="' + i + '" aria-pressed="true"><i style="background:' + HM_COL[i] + '"></i>' + t + '</button>'; }).join('') + '<span><i class="nw"></i>Gold edge: new this week</span><span class="tip">Zoom in for more details · tap a home for everything</span></div>');
    $('#pt-dlg').classList.add('pt-wide');
    Promise.all([S.data.homes, S.data.facts, loadMapLibre()]).then(function (r) {
      if (!b.querySelector('#pt-hmap')) return;                                     // the window has moved on
      var x = r[0], f = r[1], rows = homesRows(x).filter(function (h) { return h.lat != null && h.lon != null; }), st = f ? f.state : '';
      $('#pt-dlg-sub').textContent = rows.length + ' homes for sale within ' + (x.miles || 10) + ' miles of ZIP ' + S.zip + (x.fetched_at ? ' · updated ' + ago(x.fetched_at) : '');
      if (homeMap) { try { homeMap.remove(); } catch (e) { /* gone */ } homeMap = null; }
      var center = f ? [f.lon, f.lat] : rows.length ? [rows[0].lon, rows[0].lat] : [-98.5, 39.8];
      var m = homeMap = new maplibregl.Map({ container: 'pt-hmap', style: 'https://tiles.openfreemap.org/styles/liberty', center: center, zoom: 11.5, attributionControl: { compact: true } });
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      // the usual price per square foot in each town, to compare a home with
      var typ = homeUsual(rows);
      var kind = 'all', off = {}, towns = [], pop = null, TOWN_Z = 11.6;
      function on(h) { return (kind === 'all' || hmKind(h) === kind) && !off[hmTier(h.price)]; }
      function geo() {
        return { type: 'FeatureCollection', features: rows.map(function (h, i) { return [h, i]; }).filter(function (q) { return on(q[0]); }).map(function (q) {
          var h = q[0], bb = [h.beds != null ? h.beds + ' bd' : '', h.baths != null ? h.baths + ' ba' : ''].filter(Boolean).join(' · ') || hmLot(h) || h.type || 'Home';
          return { type: 'Feature', geometry: { type: 'Point', coordinates: [h.lon, h.lat] }, properties: { i: q[1], c: HM_COL[hmTier(h.price)], k: hmTier(h.price) + '' + (h.days != null && h.days <= 7 ? 1 : 0), d: h.days == null ? 999 : h.days, p: money(h.price), l2: bb,
            l3: [h.sqft ? num(h.sqft) + ' sq ft' : '', h.type || ''].filter(Boolean).join(' · '), l4: h.days != null ? h.days + (h.days === 1 ? ' day' : ' days') + ' on market' : '' } };
        }) };
      }
      function bar() {
        var n = { all: rows.length, house: 0, condo: 0, land: 0 }; rows.forEach(function (h) { n[hmKind(h)]++; });
        b.querySelector('.hm-bar').innerHTML = [['all', 'All homes'], ['house', '🏡 Houses'], ['condo', '🏢 Condos & townhomes'], ['land', '🌳 Land']].filter(function (k) { return n[k[0]]; }).map(function (k) { return '<button type="button" data-hmk="' + k[0] + '" aria-pressed="' + (k[0] === kind) + '">' + esc(k[1]) + '<small>' + n[k[0]] + '</small></button>'; }).join('');
      }
      function townCards() {
        towns.forEach(function (t) { t.mk.remove(); }); towns = [];
        var g = {}; rows.filter(on).forEach(function (h) { (g[townOf(h)] = g[townOf(h)] || []).push(h); });
        Object.keys(g).sort(function (p, q) { return g[q].length - g[p].length; }).slice(0, 14).forEach(function (k) {
          var L = g[k], e = document.createElement('button'), X = L.map(function (h) { return h.lon; }), Y = L.map(function (h) { return h.lat; }), mid = [median(X), median(Y)];
          e.type = 'button'; e.className = 'hm-town'; e.setAttribute('aria-label', k + ': ' + L.length + ' for sale. Zoom in');
          e.innerHTML = '<b>' + esc(k) + '</b><span><em>' + L.length + '</em> for sale · ' + esc(money(median(L.map(function (h) { return h.price; })))) + ' typical</span>';
          e.addEventListener('click', function (ev) {      // go to where most of the town's homes are, not halfway to a far-off one
            ev.stopPropagation(); var c = m.cameraForBounds([[pct(X, .12), pct(Y, .12)], [pct(X, .88), pct(Y, .88)]], { padding: 70 });
            m.easeTo({ center: mid, zoom: Math.max(TOWN_Z + .5, Math.min(13.4, (c && c.zoom) || 0)), duration: 900 });
          });
          towns.push({ el: e, mk: new maplibregl.Marker({ element: e, anchor: 'center' }).setLngLat(mid).addTo(m) });
        });
        place();
      }
      // town cards: only when zoomed out, and never on top of each other (the town with more homes wins)
      function place() {
        var far = m.getZoom() < TOWN_Z, kept = [];
        towns.forEach(function (t) {
          var p = m.project(t.mk.getLngLat()), w = (t.el.offsetWidth || 150) / 2 + 3, h = (t.el.offsetHeight || 40) / 2 + 3;
          var hit = kept.some(function (q) { return Math.abs(p.x - q.x) < w + q.w && Math.abs(p.y - q.y) < h + q.h; });
          t.el.classList.toggle('off', !far || hit); if (far && !hit) kept.push({ x: p.x, y: p.y, w: w, h: h });
        });
      }
      function refresh() { if (pop) { pop.remove(); pop = null; } if (m.getSource('homes')) m.getSource('homes').setData(geo()); townCards(); }
      bar();
      b.querySelector('.hm-bar').onclick = function (e) { var t = e.target.closest('[data-hmk]'); if (t) { kind = t.dataset.hmk; bar(); refresh(); } };
      b.querySelector('.hm-key').onclick = function (e) { var t = e.target.closest('[data-hmt]'); if (t) { off[t.dataset.hmt] = !off[t.dataset.hmt]; t.setAttribute('aria-pressed', String(!off[t.dataset.hmt])); refresh(); } };
      m.on('load', function () {
        hmImages(m);
        var mi = x.miles || 10;
        if (f) {
          // Dec 23: exactly the 10-mile circle the listings come from; outside it the map is softly dimmed
          var ring = [], kx = mi / (69.17 * Math.cos(f.lat * Math.PI / 180)), ky = mi / 69.05;
          for (var a = 0; a <= 96; a++) { var t = a / 96 * 2 * Math.PI; ring.push([f.lon + Math.cos(t) * kx, f.lat + Math.sin(t) * ky]); }
          m.addSource('ring', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: ring }, properties: {} } });
          m.addSource('dim', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[f.lon - 6, f.lat - 6], [f.lon + 6, f.lat - 6], [f.lon + 6, f.lat + 6], [f.lon - 6, f.lat + 6], [f.lon - 6, f.lat - 6]], ring.slice().reverse()] }, properties: {} } });
          m.addLayer({ id: 'dim', type: 'fill', source: 'dim', paint: { 'fill-color': '#13294B', 'fill-opacity': .13 } });
          m.addLayer({ id: 'ring-g', type: 'line', source: 'ring', paint: { 'line-color': '#fff', 'line-width': 6, 'line-opacity': .7 } });
          m.addLayer({ id: 'ring', type: 'line', source: 'ring', paint: { 'line-color': '#0E9384', 'line-width': 2.5 } });
          m.addSource('ring-l', { type: 'geojson', data: { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [f.lon - kx, f.lat] }, properties: { t: mi + ' miles from ' + S.zip } }] } });
          m.addLayer({ id: 'ring-l', type: 'symbol', source: 'ring-l', layout: { 'text-field': ['get', 't'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-anchor': 'right', 'text-offset': [-.8, 0] }, paint: { 'text-color': '#0B6E63', 'text-halo-color': '#fff', 'text-halo-width': 2 } });
          m.fitBounds([[f.lon - kx, f.lat - ky], [f.lon + kx, f.lat + ky]], { padding: 24, duration: 0 });
        } else if (rows.length) {
          var bb = new maplibregl.LngLatBounds(); rows.forEach(function (h) { bb.extend([h.lon, h.lat]); });
          m.fitBounds(bb, { padding: 40, maxZoom: 14, duration: 0 });
        }
        m.addSource('homes', { type: 'geojson', data: geo() });
        m.addLayer({ id: 'homes', type: 'symbol', source: 'homes', layout: { 'icon-image': ['concat', 'hm-pin', ['get', 'k']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, .42, 11.5, .62, 14, .95], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['-', 0, ['get', 'd']] } });
        var P = [['get', 'p'], { 'font-scale': 1.12, 'text-color': ['to-color', ['get', 'c']] }], S2 = { 'font-scale': .86, 'text-color': ['to-color', '#33415C'] };
        m.addLayer({ id: 'homes-tag', type: 'symbol', source: 'homes', minzoom: TOWN_Z, layout: {
          'text-field': ['step', ['zoom'], ['format'].concat(P), 12.8, ['format'].concat(P, ['\n', {}, ['get', 'l2'], S2]), 14.2, ['format'].concat(P, ['\n', {}, ['get', 'l2'], S2, '\n', {}, ['get', 'l3'], S2, '\n', {}, ['get', 'l4'], { 'font-scale': .8, 'text-color': ['to-color', '#64748B'] }])],
          'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-line-height': 1.25, 'text-max-width': 30, 'text-anchor': 'bottom', 'text-offset': [0, -1.35], 'symbol-sort-key': ['get', 'd'],
          'icon-image': ['concat', 'hm-tag', ['get', 'k']], 'icon-text-fit': 'both', 'icon-text-fit-padding': [1, 3, 1, 3] }, paint: { 'text-color': ['to-color', ['get', 'c']] } });
        townCards(); m.on('move', place);
        ['homes', 'homes-tag'].forEach(function (l) {
          m.on('mouseenter', l, function () { m.getCanvas().style.cursor = 'pointer'; });
          m.on('mouseleave', l, function () { m.getCanvas().style.cursor = ''; });
        });
        m.on('click', function (e) {
          var seen = {}, L = m.queryRenderedFeatures([[e.point.x - 3, e.point.y - 3], [e.point.x + 3, e.point.y + 3]], { layers: ['homes-tag', 'homes'] }).map(function (q) { return q.properties.i; }).filter(function (i) { return !seen[i] && (seen[i] = 1); }), at = 0;
          if (!L.length) return;
          var box = document.createElement('div');
          function paint() { var h = rows[L[at]]; box.innerHTML = hmCard(h, st, typ, at, L.length); if (pop) pop.setLngLat([h.lon, h.lat]); }
          box.addEventListener('click', function (ev) {
            var g = ev.target.closest('[data-hmgo]'), q = ev.target.closest('[data-hmaddr]');
            if (g) { at = (at + +g.dataset.hmgo + L.length) % L.length; paint(); }
            if (q) { homeMap = null; openAddr(q.dataset.hmaddr); setTimeout(function () { try { m.remove(); } catch (er) { /* gone */ } }, 0); }
          });
          if (pop) pop.remove(); pop = null; paint();
          pop = new maplibregl.Popup({ offset: 16, maxWidth: '300px', className: 'hm-pop' }).setLngLat([rows[L[at]].lon, rows[L[at]].lat]).setDOMContent(box).addTo(m);
        });
      });
      if (!rows.length) $('#pt-dlg-sub').textContent = 'No saved listings for this area yet. The map shows ZIP ' + S.zip + '.';
    }, function () { b.innerHTML = '<p class="pt-empty">The map couldn’t be loaded right now.</p>'; });
  }
  $('#pt-dlg').addEventListener('close', function () { this.classList.remove('pt-wide'); clearInterval(SPOT.timer); ADDR.n++; var am = $('#ar-map'); if (am) am.replaceChildren(); if (homeMap) { try { homeMap.remove(); } catch (e) { /* gone */ } homeMap = null; } });

  // ---------- Discover other places: a town, a ZIP code or a state ----------
  var STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia',
    HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
    MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
    OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
    WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico' };
  function stateOf(q) {
    var u = q.trim().toUpperCase(); if (STATES[u] && q.trim().length === 2) return u;
    var l = q.trim().toLowerCase(); for (var k in STATES) if (STATES[k].toLowerCase() === l) return k; return null;
  }
  function placeRows(rows, sub) {
    if (!rows.length) return '<p class="pt-empty">No places found. Try another spelling, a 5-digit ZIP code or a state.</p>';
    return (sub ? '<p class="dz-sub">' + sub + '</p>' : '') + '<ul class="pt-places dz-places">' + rows.map(function (r) {
      return '<li><a href="/' + esc(r.zip) + '"><span class="st" aria-hidden="true">' + esc(r.state) + '</span><span class="tx"><b>' + esc(r.town) + ', ' + esc(r.state) + '</b><small>ZIP ' + esc(r.zip) + (r.more ? ' · +' + r.more + ' more' : '') +
        (r.pop ? ' · ' + num(r.pop) + ' people' : '') + '</small></span><i aria-hidden="true">→</i></a></li>';
    }).join('') + '</ul>';
  }
  // one row per town: its most populous ZIP, plus how many other ZIPs it has
  function byTown(list, max) {
    var seen = {}, out = [];
    list.forEach(function (a) {
      var k = a.name + '|' + a.state;
      if (seen[k]) { seen[k].more++; seen[k].pop += a.population || 0; return; }
      seen[k] = { town: a.name, state: a.state, zip: String(a.geoid).replace(/^Z/, ''), pop: a.population || 0, more: 0 }; out.push(seen[k]);
    });
    // biggest towns first (all their ZIP codes added up); the ZIP shown is the town's largest
    return out.sort(function (x, y) { return y.pop - x.pop; }).slice(0, max || 15);
  }
  function areas(filter, limit) {
    return getJSON(SB + '/rest/v1/map_areas?select=geoid,name,state,population&kind=eq.zcta&' + filter + '&order=population.desc.nullslast&limit=' + (limit || 60), SBH);
  }
  var POPULAR = [['New York', 'NY', '10001'], ['Chicago', 'IL', '60601'], ['Austin', 'TX', '78701'], ['Miami', 'FL', '33131'], ['Seattle', 'WA', '98101'], ['Boston', 'MA', '02108'], ['Denver', 'CO', '80202'], ['New Orleans', 'LA', '70112']];
  function openDiscover() {
    var keys = Object.keys(STATES).sort(function (a, b) { return STATES[a].localeCompare(STATES[b]); });
    var opts = keys.map(function (k) { return '<option value="' + k + '">' + esc(STATES[k]) + '</option>'; }).join('');
    openDlg('🧭', 'Discover other places in USA', 'Open any town’s page by ZIP code, town name or state',
      '<div class="dz-tabs" role="tablist" aria-label="Search by">' +
        '<button type="button" role="tab" class="on" aria-selected="true" data-dz="zip"><span aria-hidden="true">📮</span>ZIP code</button>' +
        '<button type="button" role="tab" aria-selected="false" data-dz="town"><span aria-hidden="true">🏙️</span>Town name</button>' +
        '<button type="button" role="tab" aria-selected="false" data-dz="state"><span aria-hidden="true">🗺️</span>State</button></div>' +
      '<div class="dz-pane" data-pane="zip"><form class="dz-zip" data-dz-zip><label for="dz-zip">Enter a 5-digit ZIP code</label><div class="dz-row">' +
        '<input id="dz-zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code" placeholder="e.g. 10001"><button class="dz-btn">Go →</button></div></form></div>' +
      '<div class="dz-pane" data-pane="town" hidden><form data-dz-town><label for="dz-town">Town or city</label><div class="dz-row dz-row2">' +
        '<input id="dz-town" autocomplete="off" placeholder="e.g. Santa Cruz"><select id="dz-town-st" aria-label="State (optional)"><option value="">Any state</option>' + opts + '</select></div></form></div>' +
      '<div class="dz-pane" data-pane="state" hidden><p class="dz-sub">Pick a state to see its largest towns</p><div class="dz-states">' +
        keys.map(function (k) { return '<button type="button" data-dz-st="' + k + '"><b>' + k + '</b><small>' + esc(STATES[k]) + '</small></button>'; }).join('') + '</div></div>' +
      '<div id="pt-disc-out" aria-live="polite"></div>' +
      '<div class="dz-pop" data-dz-pop><p class="dz-sub">Popular places</p><div>' + POPULAR.map(function (p) {
        return '<a href="/' + p[2] + '"><b>' + esc(p[0]) + '</b><small>' + p[1] + ' · ' + p[2] + '</small></a>'; }).join('') + '</div></div>');
    var out = $('#pt-disc-out'), pop = $('[data-dz-pop]'), timer = null, n = 0;
    function err() { out.innerHTML = '<p class="pt-empty">Search isn’t available right now. Please try again.</p>'; }
    function show(html) { out.innerHTML = html; pop.hidden = !!html; }
    function tab(k) {
      document.querySelectorAll('[data-dz]').forEach(function (b) { var on = b.getAttribute('data-dz') === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      document.querySelectorAll('.dz-pane').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== k; });
      n++; show('');
      var f = k === 'zip' ? $('#dz-zip') : k === 'town' ? $('#dz-town') : null; if (f) { f.value = ''; f.focus(); }
    }
    document.querySelectorAll('[data-dz]').forEach(function (b) { b.addEventListener('click', function () { tab(b.getAttribute('data-dz')); }); });
    // ZIP
    var zi = $('#dz-zip');
    zi.addEventListener('input', function () {
      zi.value = zi.value.replace(/\D/g, '').slice(0, 5); var v = zi.value, mine = ++n;
      if (v.length < 5) { show(v ? '<p class="dz-hint">' + (5 - v.length) + ' more digit' + (v.length === 4 ? '' : 's') + '…</p>' : ''); return; }
      areas('geoid=eq.Z' + v, 1).then(function (r) { if (mine === n) show(r.length ? placeRows(byTown(r)) : '<p class="pt-empty">No ZIP code ' + esc(v) + ' found.</p>'); }).catch(err);
    });
    $('[data-dz-zip]').addEventListener('submit', function (e) { e.preventDefault(); if (/^\d{5}$/.test(zi.value)) location.href = '/' + zi.value; });
    // Town
    var ti = $('#dz-town'), ts = $('#dz-town-st');
    function town() {
      var v = ti.value.trim().replace(/[*%(),]/g, ''), st = ts.value, mine = ++n;
      if (v.length < 2) { show(st ? '' : ''); return; }
      areas('name=ilike.' + encodeURIComponent(v + '*') + (st ? '&state=eq.' + st : ''), 80).then(function (r) { if (mine === n) show(placeRows(byTown(r, 15))); }).catch(err);
    }
    ti.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(town, 260); });
    ts.addEventListener('change', town);
    $('[data-dz-town]').addEventListener('submit', function (e) { e.preventDefault(); town(); });
    // State
    document.querySelectorAll('[data-dz-st]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-dz-st]').forEach(function (x) { x.classList.toggle('on', x === b); });
        n++; pop.hidden = true; showState(b.getAttribute('data-dz-st'));
        setTimeout(function () { out.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
      });
    });
    zi.focus();
  }
  function showState(st) {
    var out = $('#pt-disc-out'); if (!out) return;
    out.innerHTML = '<p class="pt-empty">Loading ' + esc(STATES[st] || st) + '…</p>';
    areas('state=eq.' + st, 1000).then(function (r) { out.innerHTML = placeRows(byTown(r, 24), 'Largest towns in ' + esc(STATES[st] || st) + ', by population'); },
      function () { out.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now.</p>'; });
  }

  function openGuide(kind) {
    S.data.facts.then(function (f) {
      if (!f || !window.LCGems) { toast('This guide isn’t available right now.'); return; }
      // Visitors get Wikipedia's notable spots (no paid search runs for them)
      window.LCGems.open(kind, { city: f.name, state: f.state, lat: f.lat, lon: f.lon, key: 'Z' + S.zip });
    });
  }

  function pwUrl() { return 'https://services.arcgis.com/BLN4oKB0N1YSgvY8/arcgis/rest/services/Power_Outages_(View)/FeatureServer'; }
  function pwUtil(u) { return { PGE: 'PG&E', SCE: 'SCE', SDGE: 'SDG&E', SMUD: 'SMUD', LADWP: 'LADWP' }[String(u || '').toUpperCase()] || String(u || 'Utility'); }
  function pwCause(c) { c = String(c || '').toLowerCase(); return c ? c.replace(/\bemerg\b/, 'emergency').replace(/^./, function (m) { return m.toUpperCase(); }) : ''; }
  function pwTime(ms) { return ms ? new Date(ms).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''; }
  function alertsInto(b, sub) {
    var d = S.data;
    fill(b, Promise.all([d.alerts, d.county.catch(function () { return null; }), (d.power || Promise.resolve([])).catch(function () { return []; })]), function (r) {
      var x = r[0], cty = r[1] || {}, A = x.alerts || {}, all = [], pw = r[2] || [];
      // Dec 26: power outages (utility alerts): the biggest few, with customers, cause and estimated restore time
      if (pw.length) {
        var tot = pw.reduce(function (t, o) { return t + o.n; }, 0);
        pw.slice(0, 3).forEach(function (o) {
          var sev = o.n >= 500 ? 'red' : 'amber';
          var meta = [pwUtil(o.u), o.d.toFixed(1) + ' mi away', pwCause(o.cause), o.eta ? 'est. back ' + pwTime(o.eta) : ''].filter(Boolean).join(' · ');
          all.push({ rank: sev === 'red' ? 0 : 1, html: '<li class="al ' + sev + '"><i aria-hidden="true"></i><span><b>⚡ ' + (o.planned ? 'Planned power shutoff' : 'Power outage') + ' · ' + o.n.toLocaleString() + ' customer' + (o.n === 1 ? '' : 's') + '</b><span class="meta">Utility · ' + esc(meta) + '</span></span></li>' });
        });
        if (pw.length > 3) all.push({ rank: 1.5, html: '<li class="al amber"><i aria-hidden="true"></i><span><b>⚡ ' + pw.length + ' power outages within 8 miles</b><span class="meta">Utility · ' + tot.toLocaleString() + ' customers in all' + (pw[0].u === 'PGE' ? ' · <a href="https://pgealerts.alerts.pge.com/outagecenter/" target="_blank" rel="noopener">PG&amp;E outage map ↗</a>' : '') + '</span></span></li>' });
      }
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
      if (!all.length) return '<div class="al-ok">✓ No alerts, wildfires, earthquakes or power outages near you right now.</div>';
      all.sort(function (a, b2) { return a.rank - b2.rank; });
      sub.innerHTML = '<button type="button" class="pt-mini" data-open-alerts>See all</button>';
      return '<ul class="pt-list pt-al">' + all.slice(0, 8).map(function (o) { return o.html; }).join('') + '</ul>';
    });
  }

  function policeHTML(x) {
    if (!x || !x.supported || !x.total) return '<p class="pt-empty">Police activity isn’t available here yet.</p>';
    var dayTxt = new Date(x.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    var t12 = function (hm) { var p = String(hm || '').split(':'), h = +p[0]; return p.length < 2 ? '' : (h % 12 || 12) + ':' + p[1] + '<small>' + (h < 12 ? 'AM' : 'PM') + '</small>'; };
    var ACR = { DUI: 1, DOA: 1, ATM: 1, CHP: 1, PD: 1, FD: 1, AMR: 1, GTA: 1 };
    var nice = function (t) {
      return String(t || '').toLowerCase().replace(/\bunk\b/g, 'unknown').replace(/\b[a-z][a-z']*/g, function (w) { var u = w.toUpperCase(); return ACR[u] ? u : w.charAt(0).toUpperCase() + w.slice(1); })
        .replace(/\b(\d+)(St|Nd|Rd|Th)\b/g, function (m, n, sfx) { return n + sfx.toLowerCase(); }).replace(/\bCoroners\b/, 'Coroner’s');
    };
    var where = function (w) { return nice(w).replace(/\bBlock\b/, 'block').replace(/\b([NSEW])\b/g, function (m) { return m.toUpperCase(); }); };
    var tag = function (o) {
      if (!o) return '';
      var k = /arrest/i.test(o) ? 'arr' : /report taken|citation|cited/i.test(o) ? 'rep' : /unfounded|gone on arrival|cancel/i.test(o) ? 'unf' : 'oth';
      return '<span class="pc-tag ' + k + '">' + esc(o.replace(/; dispatch record only/i, '')) + '</span>';
    };
    var U = x.urgent || [], arrests = U.filter(function (c) { return /arrest/i.test(c.outcome || ''); }).length, p1 = U.filter(function (c) { return c.priority === 1; }).length;
    var top = (x.top || []).slice(0, 8), max = top.length ? top[0].n : 1;
    return '<div class="pc-head"><span class="pc-day">' + esc(dayTxt) + '</span><span class="pc-note">Latest day ' + esc(x.city) + ' has published</span></div>' +
      '<div class="pc-stats">' +
        '<div><b>' + num(x.total) + '</b><span>calls for service</span></div>' +
        (x.stops ? '<div><b>' + num(x.stops) + '</b><span>traffic &amp; ped. stops</span></div>' : '') +
        '<div class="u"><b>' + num(U.length) + '</b><span>urgent calls</span></div>' +
        '<div class="a"><b>' + num(arrests) + '</b><span>urgent calls ending in arrest</span></div>' +
      '</div>' +
      (top.length ? '<h3 class="pc-h">Most common calls</h3><ol class="pc-bars">' + top.map(function (t) {
        return '<li><span class="l">' + esc(nice(t.type)) + '</span><span class="b"><i style="width:' + Math.max(4, Math.round(100 * t.n / max)) + '%"></i></span><b>' + num(t.n) + '</b></li>';
      }).join('') + '</ol>' : '') +
      '<h3 class="pc-h">Urgent calls <small>priority 1–2 · newest first</small></h3>' +
      (U.length ? '<div class="pc-filter" role="group" aria-label="Filter urgent calls">' +
        '<button type="button" class="on" data-pcf="all">All <b>' + U.length + '</b></button>' +
        (p1 ? '<button type="button" data-pcf="p1">Priority 1 <b>' + p1 + '</b></button>' : '') +
        (arrests ? '<button type="button" data-pcf="arr">Arrests <b>' + arrests + '</b></button>' : '') + '</div>' +
        '<ul class="pc-calls">' + U.map(function (c) {
          var arr = /arrest/i.test(c.outcome || '');
          return '<li class="' + (c.priority === 1 ? 'p1' : 'p2') + (arr ? ' arr' : '') + '"><time>' + t12(c.time) + '</time><span class="d"><b>' + esc(nice(c.type)) + '</b>' +
            '<span class="w">📍 ' + esc(where(c.where)) + '</span></span>' + tag(c.outcome) + '</li>';
        }).join('') + '</ul>' : '<p class="pt-empty">No urgent calls listed for that day.</p>') +
      '<p class="pc-src">Source: <a href="' + esc(safeUrl(x.source) || 'https://data.sanjoseca.gov/') + '" target="_blank" rel="noopener">City of San José open data</a>. Addresses are shown to the block, as the city publishes them.</p>';
  }
  function storiesHTML(x) {
    var st = (x.stories || []).slice(0, 15);
    if (!st.length) return '<p class="pt-empty">No stories right now.</p>';
    return '<ul class="pt-list">' + st.map(function (n) {
      var u = safeUrl(n.link), also = (n.also || []).slice(0, 3).filter(function (a) { return safeUrl(a.link); });
      return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(n.title) + '</a>' : '<b>' + esc(n.title) + '</b>') +
        '<span class="meta">' + esc([n.source, n.published ? ago(n.published) : ''].filter(Boolean).join(' · ')) + '</span>' +
        (also.length ? '<span class="meta also">Also from ' + also.map(function (a) { return '<a href="' + esc(safeUrl(a.link)) + '" target="_blank" rel="noopener nofollow">' + esc(String(a.source || '').replace(/ [-–] .*$/, '')) + '</a>'; }).join(', ') + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  // Dec 24: New laws: bills that passed a chamber or became law in the last two weeks (LegiScan, CC BY 4.0)
  function lawsData() {
    if (!S.laws) S.laws = S.data.facts.then(function (f) { return getJSON(SB + '/functions/v1/legis-new?st=' + encodeURIComponent((f && f.state) || '') + '&v=1227'); }).then(addCaLaws).catch(function () { return { configured: false }; });
    return S.laws;
  }
  // Dec 28: California shows every law since January 2026, newest first, instead of the last two weeks. The list is the one
  // behind New laws in 2027 (refreshed daily), so laws passed in 2027 join at the top by themselves.
  function addCaLaws(x) {
    if (!x || !x.configured || !x.state || x.state.state !== 'CA') return x;
    x.state.recentN = (x.state.items || []).length;
    return law27Data().then(function (y) {
      var L = (y && y.state && y.state.st === 'CA' && y.state.items) || [];
      L = L.filter(function (it) { return !/^[AS]CA\d/i.test(it.number || ''); });
      if (L.length) { x.state.allLaws = true; x.state.items = L.map(function (it) { return { id: it.id, number: it.number, title: it.title, date: it.date, url: it.url, code: 4, status: 'Signed into law' }; }); }
      return x;
    }).catch(function () { return x; });
  }
  function caLawsHTML(all, q, shown, max) {   // search box, list, "Show more"
    var ql = q.trim().toLowerCase(), hit = ql ? all.filter(function (it) { return (it.number + ' ' + it.title).toLowerCase().indexOf(ql) >= 0; }) : all;
    var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
    return hit.length ? '<ul class="lw-mini lw-ca">' + hit.slice(0, shown).map(function (it) {
      var u = billUrl(it.url), t = '<b>' + esc(it.number) + '</b> ' + esc(it.title);
      return '<li' + (max ? '' : ' data-lwid="' + esc(it.id) + '" tabindex="0" class="' + (String(S.billSel) === String(it.id) ? 'sel' : '') + '"') + '><span class="lw-t">' + (it.date >= '2027-01-01' ? '<span class="y27-new">2027</span>' : '') +
        (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + t + '</a>' : t) + '</span><small>Became law ' + esc(d(it.date)) + '</small></li>';
    }).join('') + (hit.length > shown ? '<li class="lw-mli"><button type="button" class="y27-more lw-more">Show more (' + (hit.length - shown).toLocaleString('en-US') + ' left)</button></li>' : '') + '</ul>'
      : '<p class="pt-small lw-none">No laws match \u201c' + esc(q) + '\u201d.</p>';
  }
  function caLawsHead(all) {
    return '<p class="lw-cah">' + all.length.toLocaleString('en-US') + ' California laws since January 2026, newest first</p>' +
      '<input class="y27-q lw-q" type="search" placeholder="Search (e.g. rent, schools)" aria-label="Search California laws">';
  }
  function caLawsWire(box, all, max) {   // box holds the head and a .lw-cal list area
    var q = '', shown = 60, out = box.querySelector('.lw-cal');
    function draw() { var ul = out.querySelector('ul'), y = ul ? ul.scrollTop : 0; out.innerHTML = caLawsHTML(all, q, shown, max); ul = out.querySelector('ul'); if (ul && shown > 60) ul.scrollTop = y; }
    box.querySelector('.lw-q').addEventListener('input', function (e) { q = e.target.value; shown = 60; draw(); });
    out.addEventListener('click', function (e) { if (e.target.closest('.lw-more')) { e.stopPropagation(); shown += 100; draw(); } });
    draw();
  }
  // Dec 28: Federal search: the last two weeks' bills plus every federal law since January 2026. An empty box shows the usual list.
  function fedSearchBox() { return '<input class="y27-q lw-q" type="search" placeholder="Search federal laws since January 2026" aria-label="Search federal laws since January 2026 and recent bills">'; }
  function fedSearchWire(box, x, plain, big) {   // plain() draws the usual list
    var q = '', shown = 60, all = null, out = box.querySelector('.lw-cal'), g = x.congress || {};
    var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
    function draw() {
      var ql = q.trim().toLowerCase();
      if (!ql) { out.innerHTML = plain(); return; }
      if (!all) { out.innerHTML = '<p class="pt-small lw-none">Searching…</p>'; return; }
      var hit = all.filter(function (it) { return (it.number + ' ' + String(it.number).replace(/[.\s]/g, '') + ' ' + it.title + ' ' + (it.law || '')).toLowerCase().indexOf(ql) >= 0; });
      out.innerHTML = hit.length ? '<ul class="lw-mini lw-ca">' + hit.slice(0, shown).map(function (it) {
        var u = lawUrl(it, true, g.session) || safeUrl(it.url), t = '<b>' + esc(it.number) + '</b> ' + esc(it.title);
        return '<li' + (big ? '' : ' data-lwid="' + esc(it.id) + '" tabindex="0"') + '><span class="lw-t">' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + t + '</a>' : t) + '</span><small>' +
          esc([it.status || 'Became law', it.law || '', d(it.date)].filter(Boolean).join(' · ')) + '</small></li>';
      }).join('') + (hit.length > shown ? '<li><button type="button" class="y27-more lw-more">Show more (' + (hit.length - shown) + ' left)</button></li>' : '') + '</ul>'
        : '<p class="pt-small lw-none">No federal laws or recent bills match “' + esc(q.trim()) + '”.</p>';
    }
    box.querySelector('.lw-q').addEventListener('input', function (e) {
      q = e.target.value; shown = 60; draw();
      if (!all) law27Data().then(function (y) {
        var by = {}; ((y && y.congress && y.congress.items) || []).concat(g.items || []).forEach(function (it) { var o = by[it.id]; by[it.id] = o ? Object.assign({}, o, it) : it; });
        all = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
        draw();
      });
    });
    out.addEventListener('click', function (e) { if (e.target.closest('.lw-more')) { e.stopPropagation(); shown += 100; var ul = out.querySelector('ul'), y = ul ? ul.scrollTop : 0; draw(); ul = out.querySelector('ul'); if (ul) ul.scrollTop = y; } });
    draw();
  }
  // Dec 24: federal bills link to the official Congress.gov page (state bills keep LegiScan's page, which links to the legislature)
  // Dec 28: California bills open on the Legislature's own site (leginfo), not LegiScan's page. Special-session bills keep their link.
  function billUrl(u) {
    var m = String(u || '').match(/^https:\/\/(?:www\.)?legiscan\.com\/CA\/bill\/((?:[AS](?:B|CA|CR|JR)|HR|SR)\d+)\/(20\d\d)$/);
    if (!m) return safeUrl(u);
    var y = +m[2]; if (y % 2 === 0) y--;                       // sessions start in odd years: 2025-2026, 2027-2028
    return 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=' + y + (y + 1) + '0' + m[1];
  }
  function lawUrl(it, fed, session) {
    if (fed) {
      var m = String(it.number || '').toUpperCase().match(/^(HB|SB|HR|SR|HJR|SJR|HCR|SCR)(\d+)$/), yr = (String(session || '').match(/(20\d\d)/) || [])[1];
      var cong = yr ? Math.floor((+yr - 1789) / 2) + 1 : 119;
      var kind = { HB: 'house-bill', SB: 'senate-bill', HR: 'house-resolution', SR: 'senate-resolution', HJR: 'house-joint-resolution', SJR: 'senate-joint-resolution', HCR: 'house-concurrent-resolution', SCR: 'senate-concurrent-resolution' };
      if (m) return 'https://www.congress.gov/bill/' + cong + (cong % 10 === 1 && cong % 100 !== 11 ? 'st' : cong % 10 === 2 && cong % 100 !== 12 ? 'nd' : cong % 10 === 3 && cong % 100 !== 13 ? 'rd' : 'th') + '-congress/' + kind[m[1]] + '/' + m[2];
    }
    return billUrl(it.url);
  }
  // Dec 26: Webcams: national park cams (NPS, everywhere) and Windy cams near you (once a Windy key is set)
  function camsPanel(el, b, sub) {
    b.innerHTML = '<p class="pt-small">Loading webcams…</p>';
    if (!S.cams) S.cams = getJSON(SB + '/functions/v1/webcams?zip=' + encodeURIComponent(S.zip || '')).catch(function () { return null; });
    S.cams.then(function (x) {
      if (!x) { b.innerHTML = '<p class="pt-small">Webcams aren’t available right now.</p>'; return; }
      var shuf = function (a) { return a.slice().sort(function () { return Math.random() - 0.5; }); };
      var nps = shuf((x.nps || []).filter(function (c) { return c.img; })).concat(shuf((x.nps || []).filter(function (c) { return !c.img; }))), wd = x.windy || [];
      var tab = wd.length ? 'near' : 'nps', at = 0, hold = false;
      function list() { return tab === 'near' ? wd : nps; }
      function tabs() {
        sub.innerHTML = '<span class="wc-tog" role="tablist" aria-label="Which webcams">' + (wd.length ? '<button type="button" role="tab" data-cm="near" aria-selected="' + (tab === 'near') + '">Near you</button>' : '') +
          '<button type="button" role="tab" data-cm="nps" aria-selected="' + (tab === 'nps') + '">National parks</button></span>';
      }
      function paint() {
        var L = list(); if (!L.length) { b.innerHTML = '<p class="pt-small">No webcams right now.</p>'; return; }
        var c = L[at % L.length];
        b.innerHTML = '<button type="button" class="wc-stage" aria-label="Open webcam: ' + esc(c.title) + '">' +
          (c.img ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(c.img) + '" onerror="this.remove()">' : '') +
          '<span class="wc-ph" aria-hidden="true">' + (c.src === 'nps' ? '🏞️' : '🌍') + '</span>' +
          (c.live ? '<span class="wc-live">● LIVE</span>' : '') + '<span class="wc-src">' + (c.src === 'nps' ? 'National Park Service' : 'Windy.com') + '</span></button>' +
          '<div class="wc-cap"><button type="button" class="wc-nav" data-cmn="-1" aria-label="Previous webcam">‹</button><p><b>' + esc(c.title) + '</b><span>' + esc([c.place, c.state].filter(Boolean).join(' · ')) + '</span></p><button type="button" class="wc-nav" data-cmn="1" aria-label="Next webcam">›</button></div>';
      }
      function open(c) {
        if (c.src === 'windy') {
          openDlg('🌍', c.title, c.place || 'Webcam',
            (c.player ? '<div class="vd-player"><iframe src="' + esc(c.player) + '" title="' + esc(c.title) + '" allow="autoplay; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' : '<img class="wc-big" alt="" referrerpolicy="no-referrer" src="' + esc(c.img) + '">') +
            '<p class="pc-src">Webcam provided by <a href="' + esc(c.link || 'https://www.windy.com/webcams') + '" target="_blank" rel="noopener">Windy.com</a>.</p>');
          return;
        }
        openDlg('🏞️', c.title, [c.place, c.state].filter(Boolean).join(' · ') || 'National Park Service',
          (c.img ? '<img class="wc-big" alt="' + esc(c.title) + '" referrerpolicy="no-referrer" src="' + esc(c.img) + '">' : '') +
          (c.about ? '<p>' + esc(c.about) + '</p>' : '') +
          '<p><a class="pt-btn" href="' + esc(c.link) + '" target="_blank" rel="noopener">' + (c.live ? '● Watch live on nps.gov ↗' : 'See the current view on nps.gov ↗') + '</a></p>' +
          '<p class="pc-src">Webcam from the National Park Service. ' + (c.img ? 'The picture above is from the park’s page; the current view opens on nps.gov.' : '') + '</p>');
      }
      tabs(); paint();
      if (el.__cm) el.removeEventListener('click', el.__cm);
      el.addEventListener('click', el.__cm = function (e) {
        var t = e.target.closest('[data-cm]'); if (t) { tab = t.getAttribute('data-cm'); at = 0; tabs(); paint(); return; }
        var n = e.target.closest('[data-cmn]'); if (n) { var L = list(); at = (at + (+n.getAttribute('data-cmn')) + L.length) % L.length; paint(); return; }
        if (e.target.closest('.wc-stage, .wc-cap p')) { var L2 = list(); if (L2.length) open(L2[at % L2.length]); }
      });
      el.addEventListener('mouseenter', function () { hold = true; }); el.addEventListener('mouseleave', function () { hold = false; });
      setInterval(function () { if (!hold && !document.hidden && el.isConnected && !($('#pt-dlg') && $('#pt-dlg').open)) { at = (at + 1) % Math.max(1, list().length); paint(); } }, 9000);
    });
  }
  function lawsPanel(el, b, sub) {
    b.innerHTML = '<p class="pt-small">Loading…</p>';
    Promise.all([lawsData(), S.data.facts.catch(function () { return null; })]).then(function (r) {
      var x = r[0], f = r[1] || {};
      if (!x || !x.configured) { b.innerHTML = '<p class="pt-small lw-off">Bills passed in ' + esc(f.state || 'your state') + ' and Congress will show here soon.</p>'; return; }
      var stN = x.state ? (x.state.recentN != null ? x.state.recentN : (x.state.items || []).length) : 0, saved = null;
      try { saved = localStorage.getItem('mlc-laws-tab'); } catch (e) { /* storage blocked */ }
      var tab = saved === 'fed' || saved === 'st' ? saved : (stN ? 'st' : 'fed');
      if (!x.state) tab = 'fed';
      function paint() {
        sub.innerHTML = '<span class="lw-tog" role="tablist" aria-label="Which government">' +
          (x.state ? '<button type="button" role="tab" data-lw="st" aria-selected="' + (tab === 'st') + '">' + esc(f.state || 'State') + '</button>' : '') +
          '<button type="button" role="tab" data-lw="fed" aria-selected="' + (tab === 'fed') + '">Federal</button></span>';
        var g = tab === 'st' ? x.state : x.congress, items = (g && g.items) || [];
        var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''; };
        var cls = function (c) { return c === 4 ? 'law' : c === 5 ? 'veto' : c === 3 ? 'both' : 'one'; };
        var short = { 4: 'Law', 3: 'Passed both', 2: 'Passed one', 5: 'Vetoed' };
        // the Politics arrows step through the newest 60 at most, so a long list never adds many bill lookups
        S.billList = items.slice(0, 60).map(function (it) { return String(it.id); }); billCount();
        if (tab === 'st' && g && g.allLaws) {
          b.innerHTML = caLawsHead(items) + '<div class="lw-cal"></div><p class="lw-foot"><button type="button" class="lw-all">Open bigger \u2192</button><span>Data: LegiScan \u00b7 CC BY 4.0</span></p>';
          caLawsWire(b, items, false); return;
        }
        var plain = function () { return items.length ? '<ul class="lw-mini">' + items.slice(0, 12).map(function (it) {
          var u = lawUrl(it, tab === 'fed', g && g.session);
          return '<li data-lwid="' + esc(it.id) + '" tabindex="0" class="' + (String(S.billSel) === String(it.id) ? 'sel' : '') + '"><span class="lw-st ' + cls(it.code) + '" title="' + esc(it.status) + '">' + esc(short[it.code] || it.status) + '</span><span class="lw-t">' +
            (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener"><b>' + esc(it.number) + '</b> ' + esc(it.title) + '</a>' : '<b>' + esc(it.number) + '</b> ' + esc(it.title)) + '</span><small>' + esc(d(it.date)) + '</small></li>';
        }).join('') + '</ul>' : '<p class="pt-small lw-none">Nothing passed in the last two weeks' + (tab === 'st' ? ' in ' + esc(f.state || 'your state') + '. The legislature may be out of session.' : ' in Congress.') + '</p>'; };
        b.innerHTML = (tab === 'fed' ? fedSearchBox() : '') + '<div class="lw-cal">' + (tab === 'fed' ? '' : plain()) + '</div>' +
          '<p class="lw-foot"><button type="button" class="lw-all">See all with details →</button><span>Data: ' + (tab === 'fed' && x.federal_source === 'Congress.gov' ? 'Congress.gov' : 'LegiScan · CC BY 4.0') + '</span></p>';
        if (tab === 'fed') fedSearchWire(b, x, plain, false);
      }
      if (el.__lwClick) el.removeEventListener('click', el.__lwClick);
      el.addEventListener('click', el.__lwClick = function (e) {
        var t = e.target.closest('[data-lw]'); if (t) { tab = t.getAttribute('data-lw'); S.billTab = tab; try { localStorage.setItem('mlc-laws-tab', tab); } catch (er) { /* storage blocked */ } paint(); billFirstOf(tab, x); billTabs(); return; }
        if (e.target.closest('.lw-all')) openLaws(tab);
        var li = e.target.closest('[data-lwid]'); if (li && !e.target.closest('a')) { S.billSel = li.getAttribute('data-lwid'); [].forEach.call(el.querySelectorAll('[data-lwid]'), function (x) { x.classList.toggle('sel', x === li); }); showBill(S.billSel, true); }
      });
      S.billTab = tab; paint(); billTabs();
      // fill the Bill details spot with the first bill until someone picks another
      var first = ((tab === 'st' ? x.state : x.congress) || {}).items; first = first && first[0];
      if (first) S.billFirst = first.id;
      if (!S.billSel) billFirstOf(tab, x);
      el.addEventListener('keydown', function (e) { var li = e.target.closest && e.target.closest('[data-lwid]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); li.click(); } });
    });
  }
  // Dec 25: "How it hits your pocket": the cost of the bill showing in Politics, and the taxes paid where you live
  function pocketShell() {
    return '<div class="bd-h pk-h"><span class="bd-ico pk-ico" aria-hidden="true">💵</span><div class="bd-ht"><h2>How Congress hits your pocket</h2><span class="bd-sub">What the bill in Politics touches and costs</span></div></div>' +
      '<div class="pk-b"><div class="pk-bill"><p class="pt-small">Loading…</p></div></div>';
  }
  var US_HOUSEHOLDS = 131e6;   // about 131 million U.S. households (Census ACS 2020-24)
  function pkMoney(n) { return n >= 1e9 ? '$' + (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + ' billion' : n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : '$' + Math.round(n).toLocaleString('en-US'); }
  function cboAmount(t) {
    // finds the first "$X million/billion" in CBO's own words, and the years it covers when CBO gives them
    var m = String(t || '').match(/\$\s?([\d.,]+)\s*(million|billion|trillion)/i); if (!m) return null;
    var v = parseFloat(m[1].replace(/,/g, '')) * (/tri/i.test(m[2]) ? 1e12 : /bil/i.test(m[2]) ? 1e9 : 1e6);
    var yrs = String(t).match(/(20\d\d)\s*[-–]\s*(20\d\d)/), save = /sav|reduc|decreas/i.test(String(t).slice(Math.max(0, m.index - 60), m.index));
    return isFinite(v) && v > 0 ? { v: v, years: yrs ? yrs[1] + '–' + yrs[2] : '', save: save } : null;
  }
  // Dec 25: Cooking videos: newest clips from cooking channels around the world (cooking-videos function); plays in the pop-up
  // Dec 25: Recipe of the day (recipes function): Wikibooks Cookbook, plus TheMealDB once a supporter key is set
  function recipeHTML(r) {
    var u = safeUrl(r.url);
    return (safeUrl(r.image) ? '<img class="rc-img" alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(safeUrl(r.image)) + '">' : '') +
      (r.description ? '<p class="rc-d">' + esc(r.description) + '</p>' : '') + (r.serves ? '<p class="rc-sv">' + esc(r.serves) + '</p>' : '') +
      '<h4>Ingredients</h4><ul class="rc-ing">' + (r.ingredients || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' +
      '<h4>Steps</h4><ol class="rc-st">' + (r.steps || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ol>' +
      '<p class="bd-src">' + (r.source === 'usda' ? 'Recipe: U.S. Department of Agriculture, <a href="' + esc(u) + '" target="_blank" rel="noopener">A Harvest of Recipes with USDA Foods</a> (public domain)' :
        r.source === 'wikibooks' ? 'Recipe: <a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>, Wikibooks Cookbook contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>' :
        r.source === 'mealdb' ? 'Recipe and photo: <a href="' + esc(u) + '" target="_blank" rel="noopener">TheMealDB</a>' :
        'Recipe: <a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(r.credit || 'source') + '</a>' + (r.year ? ', ' + esc(r.year) : '') + ' (public domain)' + (r.source === 'box' ? '' : '. A recipe from an old cookbook: please use today’s safe cooking temperatures')) + '.</p>';
  }
  // Dec 25: Find a recipe: pick a cuisine, filter the list, open a recipe (Wikibooks Cookbook categories, plus the USDA cookbook under American)
  var RF = { c: null };
  function recipeFinder() {
    var b = openDlg('🔍', 'Find a recipe', 'Search, or pick a cuisine', '<p class="pt-small">Loading cuisines…</p>');
    getJSON(SB + '/functions/v1/recipes?cuisines=1').then(function (x) {
      var C = x.cuisines || [];
      // Dec 31: search the whole recipe box by dish or ingredient
      b.innerHTML = '<input type="search" class="rf-q rf-all" placeholder="Search by dish or ingredient, like lentil soup" aria-label="Search all recipes" maxlength="80"><div class="rf-cz">' + C.map(function (c) { return '<button type="button" data-rfc="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div><div class="rf-out"></div>';
      getJSON(SB + '/functions/v1/recipes?count=1').then(function (n) { var a = b.querySelector('.rf-all'); if (a && n.count) a.placeholder = 'Search ' + Number(n.count).toLocaleString('en-US') + ' recipes by dish or ingredient'; }).catch(function () {});
      if (RF.q) { b.querySelector('.rf-all').value = RF.q; rfSearch(b, RF.q); } else if (RF.c) rfList(b, RF.c);
    }).catch(function () { b.innerHTML = '<p class="pt-small">Recipe search isn’t available right now.</p>'; });
  }
  var rfT = 0, RFS = { wikibooks: '', usda: 'USDA', box: '', boston: '1911', institute: 'classic', green: '1917', wilson: '1920' };
  function rfItem(it) { return '<li><button type="button" ' + (it.source === 'usda' ? 'data-rfu="' + it.usda + '"' : 'data-rfp="' + esc(it.page) + '"') + '>' + esc(it.title) + (RFS[it.source] ? ' <small>' + RFS[it.source] + '</small>' : '') + '</button></li>'; }
  function rfSearch(b, q) {
    var out = b.querySelector('.rf-out'); if (!out) return; RF.q = q; RF.c = '';
    [].forEach.call(b.querySelectorAll('[data-rfc]'), function (x) { x.classList.remove('on'); });
    if (q.length < 2) { out.innerHTML = ''; $('#pt-dlg-sub').textContent = 'Search, or pick a cuisine'; return; }
    getJSON(SB + '/functions/v1/recipes?q=' + encodeURIComponent(q)).then(function (x) {
      if (RF.q !== q || !out.isConnected) return;
      var I = x.items || []; $('#pt-dlg-sub').textContent = I.length ? (I.length >= 120 ? 'First ' + I.length : I.length) + (I.length === 1 ? ' recipe' : ' recipes') + ' for “' + q + '”' : 'Nothing for “' + q + '”';
      out.innerHTML = I.length ? '<ul class="rf-list">' + I.map(rfItem).join('') + '</ul>' : '<p class="pt-small">No recipes match. Try fewer or simpler words.</p>';
    }).catch(function () { if (RF.q === q) out.innerHTML = '<p class="pt-small">Recipe search isn’t available right now.</p>'; });
  }
  document.addEventListener('input', function (e) {
    if (!e.target.classList || !e.target.classList.contains('rf-all')) return;
    var v = e.target.value.trim(), b = $('#pt-dlg-body'); clearTimeout(rfT); rfT = setTimeout(function () { rfSearch(b, v); }, 350);
  });
  function rfList(b, c) {
    RF.c = c; RF.q = ''; if (b.querySelector('.rf-all')) b.querySelector('.rf-all').value = ''; $('#pt-dlg-sub').textContent = c + ' recipes';
    [].forEach.call(b.querySelectorAll('[data-rfc]'), function (x) { x.classList.toggle('on', x.getAttribute('data-rfc') === c); });
    var out = b.querySelector('.rf-out'); out.innerHTML = '<p class="pt-small">Loading ' + esc(c) + ' recipes…</p>';
    getJSON(SB + '/functions/v1/recipes?cuisine=' + encodeURIComponent(c)).then(function (x) {
      var I = x.items || [];
      if (!I.length) { out.innerHTML = '<p class="pt-small">No ' + esc(c) + ' recipes found.</p>'; return; }
      out.innerHTML = '<input type="search" class="rf-q" placeholder="Filter ' + I.length + ' ' + esc(c) + ' recipes…" aria-label="Filter recipes"><ul class="rf-list">' +
        I.map(function (it) { return '<li><button type="button" ' + (it.source === 'usda' ? 'data-rfu="' + it.usda + '"' : 'data-rfp="' + esc(it.page) + '"') + '>' + esc(it.title) + (it.source === 'usda' ? ' <small>USDA</small>' : '') + '</button></li>'; }).join('') + '</ul>';
      var q = out.querySelector('.rf-q');
      q.addEventListener('input', function () { var v = q.value.toLowerCase(); [].forEach.call(out.querySelectorAll('.rf-list li'), function (li) { li.hidden = v && li.textContent.toLowerCase().indexOf(v) < 0; }); });
    }).catch(function () { out.innerHTML = '<p class="pt-small">That list couldn’t be loaded right now.</p>'; });
  }
  function rfOpen(b, qs, back) {
    var keep = b.innerHTML;
    b.innerHTML = '<p class="pt-small">Loading the recipe…</p>';
    getJSON(SB + '/functions/v1/recipes?' + qs).then(function (x) {
      var r = x.recipe;
      if (!r) { b.innerHTML = '<p class="pt-small">That recipe couldn’t be loaded.</p>'; return; }
      $('#pt-dlg-sub').textContent = (RF.c ? RF.c + ' · ' : '') + ({ usda: 'USDA', wikibooks: 'Wikibooks', box: 'Home cook’s recipe' }[r.source] || 'Classic recipe' + (r.year ? ', ' + r.year : ''));
      b.innerHTML = '<button type="button" class="rf-back" data-rfback>← Back to ' + esc(RF.c || (RF.q ? 'results' : 'cuisines')) + '</button><h3 class="rc-t">' + esc(r.title) + '</h3>' +
        (r.missing ? '<p class="pt-small">This page doesn’t list its ingredients and steps in the usual way. <a href="' + esc(safeUrl(r.url)) + '" target="_blank" rel="noopener">Read it on Wikibooks ↗</a></p>' : '<div class="rc-b rc-dlg">' + recipeHTML(r) + '</div>');
      b.__back = keep; b.scrollTop = 0;
    }).catch(function () { b.innerHTML = '<p class="pt-small">That recipe couldn’t be loaded.</p>'; });
  }
  document.addEventListener('click', function (e) {
    var b = $('#pt-dlg-body'); if (!b || !b.contains(e.target)) return;
    var c = e.target.closest('[data-rfc]'); if (c) { rfList(b, c.getAttribute('data-rfc')); return; }
    var p = e.target.closest('[data-rfp]'); if (p) { rfOpen(b, 'page=' + encodeURIComponent(p.getAttribute('data-rfp'))); return; }
    var u = e.target.closest('[data-rfu]'); if (u) { rfOpen(b, 'usda=' + encodeURIComponent(u.getAttribute('data-rfu'))); return; }
    if (e.target.closest('[data-rfback]')) { $('#pt-dlg-h').textContent = 'Find a recipe'; recipeFinder(); }
  });
  function recipeShell() {
    return '<div class="bd-h rc-h"><span class="bd-ico rc-ico" aria-hidden="true">🥘</span><div class="bd-ht"><h2>Recipe of the day</h2><span class="bd-row"><span class="bd-tog rc-tog" role="tablist" aria-label="Recipe source"></span></span></div></div>' +
      '<div class="rc-b"><p class="pt-small">Finding today’s recipe…</p></div>';
  }
  function recipeStart(box) {
    if (!S.recipes) S.recipes = getJSON(SB + '/functions/v1/recipes').catch(function () { return { recipes: [] }; });
    S.recipes.then(function (x) {
      var L = x.recipes || [], b = box.querySelector('.rc-b'), tog = box.querySelector('.rc-tog'), at = 0;
      if (!L.length) { b.innerHTML = '<p class="pt-small">No recipe today. Check back tomorrow.</p>'; return; }
      var name = { usda: 'USDA', wikibooks: 'Wikibooks', mealdb: 'TheMealDB' };
      var paint = function () {
        var r = L[at], u = safeUrl(r.url);
        tog.innerHTML = L.length > 1 ? L.map(function (o, i) { return '<button type="button" role="tab" data-rc="' + i + '" aria-selected="' + (i === at) + '">' + esc(name[o.source] || o.source) + '</button>'; }).join('') : '';
        b.innerHTML = (safeUrl(r.image) ? '<img class="rc-img" alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(safeUrl(r.image)) + '">' : '') +
          '<h3 class="rc-t">' + esc(r.title) + (r.cuisine ? ' <small>' + esc(r.cuisine) + '</small>' : '') + '</h3>' +
          (r.description ? '<p class="rc-d">' + esc(r.description) + '</p>' : '') + (r.serves ? '<p class="rc-sv">' + esc(r.serves) + '</p>' : '') +
          (r.video ? '<button type="button" class="rc-vid" data-rcv="' + esc(r.video) + '">▶ Watch it being made</button>' : '') +
          '<h4>Ingredients</h4><ul class="rc-ing">' + (r.ingredients || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' +
          '<h4>Steps</h4><ol class="rc-st">' + (r.steps || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ol>' +
          '<p class="bd-src">' + (r.source === 'usda' ? 'Recipe: U.S. Department of Agriculture, <a href="' + esc(u) + '" target="_blank" rel="noopener">A Harvest of Recipes with USDA Foods</a> (public domain)' : r.source === 'wikibooks' ? 'Recipe: <a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>, Wikibooks Cookbook contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>'
            : 'Recipe and photo: <a href="' + esc(u) + '" target="_blank" rel="noopener">TheMealDB</a>') + '. A new recipe every day.</p>';
        b.scrollTop = 0;
      };
      box.addEventListener('click', function (e) {
        var t = e.target.closest('[data-rc]'); if (t) { at = +t.getAttribute('data-rc'); paint(); return; }
        var v = e.target.closest('[data-rcv]'); if (!v) return;
        var id = v.getAttribute('data-rcv'); if (!/^[\w-]{11}$/.test(id)) return;
        setTimeout(function () { ytGuard($('#pt-dlg-body'), id); }, 0);
        openDlg('🥘', L[at].title, 'Recipe video',
          '<div class="vd-player"><iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(L[at].title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>');
      });
      paint();
    });
  }
  function cookShell() {
    return '<div class="bd-h ck-h"><span class="bd-ico ck-ico" aria-hidden="true">🍳</span><h2 class="ck-t">Cooking <em>&amp; recipes</em></h2><button type="button" class="ck-find" data-ckfind aria-label="Find a recipe by cuisine"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><span class="ck-fw">Find a recipe</span></button></div>' +
      '<div class="ck-b"><button type="button" class="ck-stage" data-ck="open"><span class="ck-kind">Loading…</span></button>' +
      '<div class="ck-cap"><b></b><span></span></div>' +
      '<div class="ck-ctl"><button type="button" data-ck="-1" aria-label="Previous video">‹</button><button type="button" data-ck="1" aria-label="Next video">›</button></div></div>';
  }
  function cookStart(box) {
    if (box.__on) return; box.__on = true;
    if (!S.cook) S.cook = getJSON(SB + '/functions/v1/cooking-videos').catch(function () { return { items: [] }; });
    // Dec 26: a fresh random draw of recipes on every visit (from a pool that keeps growing), not the same list all day
    if (!S.recipes) S.recipes = getJSON(SB + '/functions/v1/recipes?mix=1').catch(function () { return getJSON(SB + '/functions/v1/recipes').catch(function () { return { recipes: [] }; }); });
    // Dec 31: videos that are slow or down never hold up the panel: after 6 seconds it starts with recipes alone
    var late = new Promise(function (ok) { setTimeout(function () { ok({ items: [] }); }, 6000); });
    Promise.all([Promise.race([S.cook, late]), S.recipes]).then(function (xr) {
      var x = xr[0], RC = (xr[1] && (xr[1].deck && xr[1].deck.length ? xr[1].deck : xr[1].recipes)) || [];   // Dec 25: a deck of the day's recipes, so they don't repeat
      var V = (x.items || []).filter(function (v) { return /^[\w-]{11}$/.test(v.id); }), L = [], at = 0, hold = false;
      // Dec 25: today's recipes take turns with the videos (a recipe after every two videos)
      // Dec 25: up to 100 items: every video and every recipe of the day, recipes spread evenly between the videos
      // Dec 26: shuffled every visit; what this browser showed lately goes to the back of the line
      var ckSeen = []; try { ckSeen = JSON.parse(localStorage.getItem('mlc-ck-seen') || '[]'); } catch (e) { ckSeen = []; }
      var ckKey = function (o) { return o.id ? 'v:' + o.id : 'r:' + (o.title || ''); };
      var mix = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a.filter(function (o) { return ckSeen.indexOf(ckKey(o)) < 0; }).concat(a.filter(function (o) { return ckSeen.indexOf(ckKey(o)) >= 0; })); };
      V = mix(V.slice()); RC = mix(RC.slice());
      // Dec 31: three recipes, then a video, up to 100 items; if one kind runs out the other carries on
      for (var ri = 0, vi = 0; L.length < 100 && (ri < RC.length || (!RC.length && vi < V.length));) {
        for (var k3 = 0; k3 < 3 && ri < RC.length; k3++) L.push({ recipe: RC[ri++] });
        if (vi < V.length) L.push(V[vi++]);
      }
      var st = box.querySelector('.ck-stage'), cap = box.querySelector('.ck-cap');
      if (!L.length) { st.innerHTML = '<span class="ck-kind">No cooking videos right now.</span>'; box.querySelector('.ck-ctl').hidden = true; return; }
      var paint = function () {
        var v = L[at];
        try { var sk = ckKey(v.recipe || v); ckSeen = ckSeen.filter(function (k) { return k !== sk; }).concat(sk).slice(-300); localStorage.setItem('mlc-ck-seen', JSON.stringify(ckSeen)); } catch (e) { /* storage blocked */ }
        if (v.recipe) {
          var r = v.recipe, src = { usda: 'USDA recipe', wikibooks: 'Wikibooks recipe', mealdb: 'TheMealDB recipe' }[r.source] || (r.source === 'box' ? 'Home cook’s recipe' : 'Classic recipe' + (r.year ? ' · ' + r.year : ''));
          // Dec 25: the recipe itself (ingredients and steps), not a title card; it scrolls inside, and a click opens it larger
          st.classList.add('rc-mode'); cap.hidden = true;
          st.innerHTML = '<span class="ck-rcf"><span class="ck-rcs">' + esc(src) + '</span><b class="ck-rct">🥘 ' + esc(r.title) + '</b>' + (r.serves ? '<small class="ck-rcv">' + esc(r.serves) + '</small>' : '') +
            '<span class="ck-rch">Ingredients</span><span class="ck-rcl">' + (r.ingredients || []).map(function (i) { return '<span>• ' + esc(i) + '</span>'; }).join('') + '</span>' +
            '<span class="ck-rch">Steps</span><span class="ck-rcl">' + (r.steps || []).map(function (i, n) { return '<span>' + (n + 1) + '. ' + esc(i) + '</span>'; }).join('') + '</span></span>';
          st.setAttribute('aria-label', 'Recipe: ' + r.title + '. Open it larger');
          return;
        }
        st.classList.remove('rc-mode'); cap.hidden = false;
        st.innerHTML = '<img class="bg" alt="" loading="lazy" referrerpolicy="no-referrer" src="' + ytThumb(v.id, 'mq') + '"><img class="fg" alt="" loading="lazy" referrerpolicy="no-referrer" src="' + ytThumb(v.id, 'mq') + '">' +
          '<span class="vd-play" aria-hidden="true">▶</span><span class="ck-kind">' + esc(v.cuisine || 'Cooking') + '</span>';
        st.setAttribute('aria-label', 'Play: ' + v.title);
        cap.querySelector('b').textContent = v.title; cap.querySelector('span').textContent = v.by + (v.at ? ' · ' + ago(v.at) : '');
      };
      box.addEventListener('mouseenter', function () { hold = true; }); box.addEventListener('mouseleave', function () { hold = false; });
      var shown = Date.now();
      var timer = setInterval(function () {
        if (!box.isConnected) return clearInterval(timer);
        if (hold || document.hidden || $('#pt-dlg').open) return;
        if (Date.now() - shown < (L[at].recipe ? 30000 : 12000)) return;   // Dec 25: longer pauses: 12 s a video, 30 s a recipe
        at = (at + 1) % L.length; paint(); shown = Date.now();
      }, 2000);
      box.addEventListener('click', function (e) {
        if (e.target.closest('[data-ckfind]')) { recipeFinder(); return; }
        var c = e.target.closest('[data-ck]') || (e.target.closest('.ck-cap') ? st : null); if (!c) return;
        var k = c.getAttribute('data-ck');
        if (k !== 'open') { at = (at + (+k) + L.length) % L.length; paint(); shown = Date.now(); return; }
        var v = L[at];
        if (v.recipe) { var rb = openDlg('🥘', v.recipe.title, 'Recipe of the day', '<div class="rc-b rc-dlg">' + recipeHTML(v.recipe) + '</div>'); return; }
        setTimeout(function () { ytGuard($('#pt-dlg-body'), v.id); }, 0);
        openDlg('🍳', v.by, (v.cuisine ? v.cuisine + ' · ' : '') + (v.at ? new Date(v.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''),
          '<div class="vd-player"><iframe src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
          '<h3 class="vd-dt">' + esc(v.title) + '</h3><p class="pc-src">Video from ' + esc(v.by) + ' on <a href="https://www.youtube.com/watch?v=' + v.id + '" target="_blank" rel="noopener">YouTube</a>.</p>');
      });
      paint();
    });
  }
  function pocketBill() { /* Dec 25: the pocket view now shows inside Politics (spotCycle); the top-left panel is blank */ }
  function pocketHTML(b, noTitle) {
    if (!b) return '<p class="pt-small">Pick a bill to see what it touches and what it costs.</p>';
    var d = function (x) { return x ? new Date(String(x).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
    var h = noTitle ? '' : '<p class="pk-t"><b>' + esc(b.number) + '</b> ' + esc(String(b.title || '').length > 90 ? String(b.title).slice(0, 90) + '…' : b.title) + '</p>';
    // Dec 25: what it does, in plain words: the opening of the official CRS summary
    var sm = b.congress && b.congress.summary && b.congress.summary.text, does = '';
    if (sm) { var ms = String(sm).match(/This (?:bill|resolution|joint resolution)[\s\S]*?(?<!\b[A-Z])\.(?=\s+[A-Z(]|\s*$)/); does = ms ? ms[0] : ''; }
    if (does) h += '<h3>What it does</h3><p class="pk-none">' + esc(does.length > 320 ? does.slice(0, 320) + '…' : does) + ' <small>From the Congressional Research Service summary</small></p>';
    var subj = (b.subjects || []).slice(0, 6);
    if (b.policy_area || subj.length) h += '<h3>Touches</h3><div class="pk-chips">' + (b.policy_area ? '<span class="pk-chip main">' + esc(b.policy_area) + '</span>' : '') + subj.map(function (x) { return '<span class="pk-chip">' + esc(x) + '</span>'; }).join('') + '</div>';
    if (b.latest && b.latest.text) h += '<h3>Where it stands</h3><p class="pk-none">' + esc(b.latest.text) + (b.latest.date ? ' <small>' + esc(d(b.latest.date)) + '</small>' : '') + '</p>';
    h += '<h3>What it costs you</h3>';
    if (b.state !== 'US') h += '<p class="pk-none">No federal cost estimate for state bills. State lawmakers often attach a “fiscal note” that estimates the cost to the state budget; look for one on ' + esc(b.state) + '’s bill page.</p>';
    else {
      var cbo = (b.congress && b.congress.cbo) || [];
      if (!cbo.length) h += '<p class="pk-none"><b>No cost associated.</b> The Congressional Budget Office hasn’t published a cost estimate for this bill. That usually means it’s expected to have little or no effect on the federal budget, so it shouldn’t change what you pay in taxes or receive in federal benefits. Bills like naming a post office, honoring a person or transferring a small piece of land often fall in this group. If the bill is changed in committee, CBO may still score it later.</p>';
      else {
        var c = cbo[0], amt = cboAmount(c.note), cu = safeUrl(c.url);
        h += (amt
          ? '<div class="pk-big"><b>' + esc(pkMoney(amt.v)) + '</b><span>' + (amt.save ? 'saved' : 'cost') + (amt.years ? ' over ' + esc(amt.years) : '') + ', per CBO</span></div>' +
            '<p class="pk-per">≈ <b>' + esc(pkMoney(amt.v / US_HOUSEHOLDS)) + '</b> per U.S. household <small>(simple split across 131 million households)</small></p>'
          : '<p class="pk-none">The Congressional Budget Office scored this bill' + (c.note ? ' (' + esc(String(c.note).replace(/^As (ordered )?reported by the /, '').replace(/ on (\w+ \d+, \d{4})$/, ', $1')) + ')' : '') + ', which means it’s large enough to change federal spending or revenue. CBO’s estimate says how much and over how many years; we’ll show the dollar figure and the cost per household here as soon as CBO lets us read it automatically.</p>') +
          (cu ? '<a class="pk-link" href="' + esc(cu) + '" target="_blank" rel="noopener">Read CBO’s estimate ↗</a>' : '');
      }
    }
    return h + '<p class="bd-src">Data: ' + (b.source === 'congress.gov' ? 'Congress.gov · CBO' : 'LegiScan (CC BY 4.0)') + '</p>';
  }
  document.addEventListener('keydown', function (e) { var t = e.target.closest && e.target.closest('[data-bdmore]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); t.click(); } });
  // Dec 25: a heading cut short shows in full on mouse-over (and as a tooltip)
  document.addEventListener('mouseover', function (e) {
    var h2 = e.target.closest && e.target.closest('.pt-w-h h2, .bd-h h2'); if (h2 && h2.scrollWidth > h2.clientWidth + 1 && !h2.title) h2.title = h2.textContent.trim();
  });
  // Dec 25: clicking the Politics content opens it large in the pop-up (bill view or pocket view, whichever is showing); hovering hints at it
  document.addEventListener('click', function (e) {
    var bb = e.target.closest && e.target.closest('.pt-spot .bd-b'); if (!bb || e.target.closest('a, button, input, [data-lwid]') || bb.closest('.y27')) return;
    var b = S.billData && S.billData.bill; if (!b) return;
    var more = !!e.target.closest('[data-bdmore]'), pocket = !more && !!bb.querySelector('.pk-in');
    var body = more ? (S.billHTML || '') : bb.innerHTML.replace(/<div class="bd-line"[\s\S]*?<\/div>/, '');
    var d = openDlg(pocket ? '💵' : '🏛️', (b.number ? b.number + ' · ' : '') + (pocket ? 'How Congress hits your wallet' : 'Know your Congress'), '',
      '<div class="pt-spot-dlg">' + body + '</div>');
    [].forEach.call((d && d.querySelectorAll('.pk-tt')) || [], function (x) { x.remove(); });
    // Dec 25: a cleaner layout for the pop-up: the full title once, then each part as its own card with an icon; sources at the end
    var w = d && d.querySelector('.pt-spot-dlg'); if (!w) return;
    [].forEach.call(w.querySelectorAll('.pk-lbl, .pk-t, .bd-t'), function (x) { x.remove(); });
    var srcs = [].slice.call(w.querySelectorAll('.bd-src')).map(function (x) { x.remove(); return x.innerHTML; });
    var src = w.querySelector('.pk-in') || w, kids = [].slice.call(src.children), cards = [], cur = null;
    var ICON = [[/what it does|summary/i, '📝'], [/touches/i, '🏷️'], [/where it stands/i, '📍'], [/cost/i, '💲'], [/already spent/i, '🏦'], [/news/i, '📰'], [/backed/i, '🤝'], [/vote/i, '🗳️']];
    kids.forEach(function (k) {
      if (k.tagName === 'H3') { cur = document.createElement('section'); cur.className = 'dl-card'; var t = k.textContent, ic = (ICON.filter(function (p) { return p[0].test(t); })[0] || [0, '•'])[1];
        k.insertAdjacentHTML('afterbegin', '<span class="dl-ic" aria-hidden="true">' + ic + '</span>'); cur.appendChild(k); cards.push(cur); }
      else if (k.classList && k.classList.contains('pk-x')) { [].slice.call(k.children).forEach(function (kk) {
        if (kk.tagName === 'H3') { cur = document.createElement('section'); cur.className = 'dl-card'; var t2 = kk.textContent, ic2 = (ICON.filter(function (p) { return p[0].test(t2); })[0] || [0, '•'])[1];
          kk.insertAdjacentHTML('afterbegin', '<span class="dl-ic" aria-hidden="true">' + ic2 + '</span>'); cur.appendChild(kk); cards.push(cur); }
        else if (kk.classList && kk.classList.contains('bd-src')) srcs.push(kk.innerHTML);
        else if (cur) cur.appendChild(kk); }); }
      else if (cur) cur.appendChild(k);
    });
    w.innerHTML = '<p class="dl-title">' + esc(b.title || '') + (billUrl(b.url) ? ' <a href="' + esc(billUrl(b.url)) + '" target="_blank" rel="noopener">Read the bill ↗</a>' : '') + '</p>';
    cards.forEach(function (c) { w.appendChild(c); });
    if (srcs.length) w.insertAdjacentHTML('beforeend', '<p class="dl-src">' + srcs.filter(function (x, i) { return srcs.indexOf(x) === i; }).join(' · ') + '</p>');
  });
  // Dec 25: extra context under the pocket view: federal money already spent in your state on the bill's area, and news coverage for bigger bills
  function pocketExtras(bb, b) {
    if (!b) return;
    var big = ((b.congress && b.congress.cbo) || []).length > 0 || (b.votes || []).length > 0 || (b.sponsor_count || 0) >= 20;
    S.data.facts.catch(function () { return null; }).then(function (f) {
      var cu = (((b.congress && b.congress.cbo) || [])[0] || {}).url || '';
      var st = (f && f.state) || '', qs = 'area=' + encodeURIComponent(b.policy_area || '') + '&st=' + encodeURIComponent(st) + '&title=' + encodeURIComponent(b.title || '') + '&num=' + encodeURIComponent(b.number || '') + (big ? '&big=1' : '') + (cu ? '&cbo=' + encodeURIComponent(cu) : '');
      if (!b.policy_area && !big && !cu) return;
      if (!S.billX) S.billX = {};
      if (!S.billX[qs]) S.billX[qs] = getJSON(SB + '/functions/v1/bill-extras?' + qs).catch(function () { return null; });
      S.billX[qs].then(function (x) {
        if (!x || !bb.isConnected || !bb.querySelector('.pk-in')) return;
        var h = '', L = x.local, CB = x.cbo;
        // Dec 25: CBO's dollar figure, once CBO's site lets the reader in (it doesn't yet, so this is usually empty)
        if (CB && CB.sentence) {
          var am = cboAmount(CB.sentence);
          h += '<h3>Cost, per CBO</h3><p class="pk-none">' + esc(CB.sentence) + (am ? '<br><b>≈ ' + esc(pkMoney(am.v / US_HOUSEHOLDS)) + ' per U.S. household</b>' + (am.years ? ' over ' + esc(am.years) : '') : '') + ' <small>From the Congressional Budget Office cost estimate; the per-household figure is a simple split across 131 million households.</small></p>';
        } else if (CB && CB.insignificant) h += '<h3>Cost, per CBO</h3><p class="pk-none">CBO expects no significant effect on the federal budget. <small>From the Congressional Budget Office cost estimate.</small></p>';
        if (L && L.amount > 0) {
          var amt = L.amount >= 1e9 ? '$' + (L.amount / 1e9).toFixed(1) + ' billion' : '$' + Math.round(L.amount / 1e6).toLocaleString('en-US') + ' million';
          h += '<h3>Already spent in ' + esc(L.state_name) + '</h3><p class="pk-none"><b>' + esc(amt) + '</b> from the ' + esc(L.agency) + ' in fiscal year ' + esc(L.fiscal_year) +
            (L.per_person ? ' (about $' + esc(L.per_person.toLocaleString('en-US')) + ' per resident)' : '') + ', the agency that spends most in this bill’s area. <small>Source: <a href="' + esc(safeUrl(L.url)) + '" target="_blank" rel="noopener">USAspending.gov</a>. This is existing spending, not what the bill costs.</small></p>';
        }
        var C = x.coverage || [];
        if (C.length) h += '<h3>In the news &amp; opinion</h3><ul class="pk-news">' + C.slice(0, 6).map(function (c) {
          return '<li><a href="' + esc(safeUrl(c.url)) + '" target="_blank" rel="noopener nofollow">' + esc(c.title) + '</a><small>' + esc(c.source) + (c.opinion ? ' · opinion' : '') + (c.date ? ' · ' + esc(c.date) : '') + '</small></li>';
        }).join('') + '</ul><p class="bd-src">Links to news, opinion and official statements from a range of sources, found by searching for the bill. mylocalcircle doesn’t write or endorse them.</p>';
        if (h) bb.querySelector('.pk-in').insertAdjacentHTML('beforeend', '<div class="pk-x">' + h + '</div>');
      });
    });
  }
  // Dec 25: the Politics panel: one line about the bill (number, sponsors, vote) that opens the details, then how it hits your wallet
  function spotView(b) {
    if (!b) return '';
    var p = b.parties || {}, pty = Object.keys(p).map(function (k) { return p[k] + ' ' + k; }).join(' · ');
    var v = (b.votes || [])[0], vote = v ? (v.chamber || 'Vote') + ' ' + (v.yea != null ? v.yea + '–' + (v.nay || 0) : (v.passed ? 'passed' : 'vote')) : 'no roll-call vote';
    var lead = (b.sponsors || [])[0];
    var line = '<div class="bd-line" role="button" tabindex="0" data-bdmore title="Who backed it and how the vote went"><b>' + esc(b.number || '') + '</b><span>' +
      esc([lead ? String(lead.name).replace(/^([^,]+),\s*(.+)$/, '$2 $1') + (lead.party ? ' (' + lead.party + ')' : '') + (b.sponsor_count > 1 ? ' +' + (b.sponsor_count - 1) : '') : '', pty, vote].filter(Boolean).join(' · ')) + '</span><i aria-hidden="true">›</i></div>';
    return line + '<p class="pk-lbl">💵 How Congress hits your wallet</p><div class="pk-b pk-in"><p class="pk-tt">' + esc(String(b.title || '')) + '</p>' + pocketHTML(b, true) + '</div>';
  }
  // Dec 25: the next bill comes up after 30 seconds; it waits while you point at it or a pop-up is open
  function spotCycle() {
    clearTimeout(S.spotT);
    var tick = function (ms) {
      S.spotT = setTimeout(function () {
        var sp = document.querySelector('.pt-spot'); if (!sp || sp.hidden || !sp.offsetParent) return;
        if (sp.matches(':hover') || sp.contains(document.activeElement) || document.hidden || ($('#pt-dlg') && $('#pt-dlg').open)) return tick(4000);
        if (sp.classList.contains('y27')) return tick(30000);   // Dec 26: the 2027 list stays put
        if ((S.billList || []).length > 1) billStep(1); else tick(30000);
      }, ms);
    };
    tick(30000);
  }
  function pocketFill() { pocketBill(); }
  // Dec 25: Bill details: sponsors with party, recorded votes, and (for Congress) the CRS summary and CBO cost estimates
  function billShell() {
    return '<div class="bd-h"><span class="bd-ico">' + svg(I.laws) + '</span><div class="bd-ht"><h2>Politics: Know your Congress</h2><span class="bd-row"><span class="bd-tog" role="tablist" aria-label="Which government"></span><span class="bd-n" aria-live="polite"></span></span></div></div>' +
      '<div class="bd-wrap"><button type="button" class="bd-nav" data-bdnav="-1" aria-label="Previous bill">‹</button>' +
      '<div class="bd-b"><p class="pt-small">Pick a bill in New laws to see who backed it and how the vote went.</p></div>' +
      '<button type="button" class="bd-nav" data-bdnav="1" aria-label="Next bill">›</button></div>';
  }
  // Dec 25: side arrows step through the bills listed in New laws (the tab that's showing)
  function billCount() {
    var c = document.querySelector('.pt-spot .bd-n'), L = S.billList || [], i = L.indexOf(String(S.billCur || S.billSel || S.billFirst || ''));
    if (c) c.textContent = L.length ? (i >= 0 ? i + 1 : '–') + ' of ' + L.length : '';
    [].forEach.call(document.querySelectorAll('.pt-spot .bd-nav'), function (bt) { bt.disabled = L.length < 2; });
  }
  // Dec 25: Federal / state switch in the Politics panel (same choice as the New laws tabs)
  function billTabs() {
    var t = document.querySelector('.pt-spot .bd-tog'); if (!t) return;
    lawsData().then(function (x) {
      if (!x || !x.configured) { t.innerHTML = ''; return; }
      S.data.facts.catch(function () { return null; }).then(function (f) {
        var tab = S.billTab || (function () { try { return localStorage.getItem('mlc-laws-tab'); } catch (e) { return null; } })() || 'fed';
        var st = (f && f.state) || (x.state && x.state.state) || '';
        t.innerHTML = '<button type="button" role="tab" data-bdtab="fed" aria-selected="' + (tab === 'fed' || (tab !== 'st' && tab !== 'y27')) + '">Federal</button>' +
          (x.state ? '<button type="button" role="tab" data-bdtab="st" aria-selected="' + (tab === 'st') + '">' + esc(st || 'State') + '</button>' : '');
      });
    });
  }
  function billTab(tab) {
    var spx = document.querySelector('.pt-spot');
    if (spx) spx.classList.remove('y27');
    S.billTab = tab; try { localStorage.setItem('mlc-laws-tab', tab); } catch (e) { /* storage blocked */ }
    var lt = document.querySelector('.laws [data-lw="' + tab + '"]');
    if (lt) lt.click();   // New laws repaints and shows the first bill of that tab
    else lawsData().then(function (x) { var g = tab === 'st' ? x.state : x.congress; S.billList = ((g && g.items) || []).slice(0, 60).map(function (it) { return String(it.id); }); billFirstOf(tab, x); });
    billTabs();
  }
  // Dec 26: New in 2027: laws taking effect in 2027 (signed since Jan 2026) and laws signed during 2027, for the county, state and nation
  function law27Data() {
    if (!S.law27) S.law27 = S.data.facts.catch(function () { return null; }).then(function (f) {
      return getJSON(SB + '/functions/v1/legis-new?laws=1&st=' + encodeURIComponent((f && f.state) || '') + '&zip=' + encodeURIComponent(S.zip || ''));
    }).catch(function () { return null; });
    return S.law27;
  }
  // Dec 26: Health videos get their own panel (top-right spot): health news clips and animations, flipping every 8 seconds
  function hvidShell() {
    return '<div class="bd-h"><span class="bd-ico hv-ico" aria-hidden="true">\ud83c\udfac</span><div class="bd-ht"><h2>Health videos</h2><span class="bd-row"><span class="bd-sub">CDC · NIH · Mayo · WHO · explainers</span><span class="bd-n hv-n" aria-live="polite"></span></span></div></div>' +
      '<div class="hv-wrap"><button type="button" class="hv-stage" aria-label="Loading health videos"><span class="hv-kind">Loading…</span></button>' +
      '<div class="hv-cap"><button type="button" class="hv-nav" data-hv="-1" aria-label="Previous video">‹</button><p><b></b><span></span></p><button type="button" class="hv-nav" data-hv="1" aria-label="Next video">›</button></div></div>';
  }
  function hvCard() {   // Dec 26: Health videos as the last card in Today's wellness
    return '<div class="wd2-card wd2-hv" role="group" aria-label="Health videos"><span class="hv-top"><b>\ud83c\udfac Health videos</b><span class="hv-n" aria-live="polite"></span></span>' +
      '<button type="button" class="hv-stage" aria-label="Loading health videos"><span class="hv-kind">Loading…</span></button>' +
      '<div class="hv-cap"><button type="button" class="hv-nav" data-hv="-1" aria-label="Previous video">‹</button><p><b></b><span></span></p><button type="button" class="hv-nav" data-hv="1" aria-label="Next video">›</button></div></div>';
  }
  function hvidStart(box) {
    if (box.__on) return; box.__on = true;
    if (!S.hv) S.hv = getJSON(SB + '/functions/v1/health-videos').catch(function () { return { items: [] }; });
    S.hv.then(function (x) {
      var seen = []; try { seen = JSON.parse(localStorage.getItem('mlc-hv-seen') || '[]'); } catch (e) { seen = []; }
      var L = (x.items || []).filter(function (v) { return /^[\w-]{11}$/.test(v.id) && (v.kind === 'video' || v.kind === 'animation'); });
      L = L.filter(function (v) { return seen.indexOf(v.id) < 0; }).concat(L.filter(function (v) { return seen.indexOf(v.id) >= 0; }));
      var st = box.querySelector('.hv-stage'), cap = box.querySelector('.hv-cap p'), n = box.querySelector('.hv-n'), at = 0, hold = false;
      if (!L.length) { st.innerHTML = '<span class="hv-kind">No health videos right now</span>'; return; }
      function paint() {
        var v = L[at];
        st.innerHTML = '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + ytThumb(v.id, 'mq') + '"><span class="vd-play" aria-hidden="true">▶</span><span class="hv-kind">' + (v.kind === 'animation' ? '🎞 Animation' : '▶ Video') + '</span>';
        st.setAttribute('aria-label', 'Play: ' + v.title);
        cap.innerHTML = '<b>' + esc(v.title) + '</b><span>' + esc(v.by) + (v.at ? ' · ' + esc(new Date(v.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) : '') + '</span>';
        n.textContent = (at + 1) + ' of ' + L.length;
      }
      box.addEventListener('mouseenter', function () { hold = true; }); box.addEventListener('mouseleave', function () { hold = false; });
      box.addEventListener('click', function (e) {
        var nv = e.target.closest('[data-hv]'); if (nv) { at = (at + (+nv.getAttribute('data-hv')) + L.length) % L.length; paint(); return; }
        if (!e.target.closest('.hv-stage, .hv-cap p')) return;
        var v = L[at];
        try { seen = seen.filter(function (k) { return k !== v.id; }).concat(v.id).slice(-300); localStorage.setItem('mlc-hv-seen', JSON.stringify(seen)); } catch (er) { /* storage off */ }
        setTimeout(function () { ytGuard($('#pt-dlg-body'), v.id); }, 0);
        openDlg('▶', v.by, v.at ? new Date(v.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '',
          '<div class="vd-player"><iframe src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
          '<h3 class="vd-dt">' + esc(v.title) + '</h3><p class="pc-src">Video from ' + esc(v.by) + ' on <a href="https://www.youtube.com/watch?v=' + v.id + '" target="_blank" rel="noopener">YouTube</a>. For information only, not medical advice.</p>');
      });
      setInterval(function () { if (!hold && !document.hidden && box.isConnected && !box.hidden && !($('#pt-dlg') && $('#pt-dlg').open)) { at = (at + 1) % L.length; paint(); } }, 8000);
      paint();
    });
  }
  // Dec 26: its own panel (top row, third spot)
  function law27Shell() {
    return '<div class="bd-h"><span class="bd-ico y27-ico" aria-hidden="true">\ud83d\udcdc</span><div class="bd-ht"><h2>New laws in 2027</h2><span class="bd-row"><span class="bd-sub">Taking effect in 2027 and signed this year</span><span class="bd-n y27-cnt" aria-live="polite"></span></span></div></div><div class="bd-b y27-body"></div>';
  }
  function law27Show(sp) {
    if (!sp) return;
    sp.classList.add('y27');
    var el = sp.querySelector('.y27-body'), cnt = sp.querySelector('.y27-cnt');
    el.innerHTML = '<p class="pt-small">Loading new laws…</p>'; if (cnt) cnt.textContent = '';
    law27Data().then(function (x) {
      if (!sp.classList.contains('y27')) return;
      if (!x || !x.configured) { el.innerHTML = '<p class="pt-small">New laws aren’t available right now.</p>'; return; }
      var st = (x.state && x.state.st) || '', nm = { CA: 'California' }[st] || st || 'State';
      var lv = S.law27Lv || (x.state && x.state.items.length ? 'st' : 'fed'), q = '', shown = 40;
      var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
      function list() {
        var g = lv === 'fed' ? x.congress : x.state, all = (g && g.items) || [], ql = q.toLowerCase();
        var hit = ql ? all.filter(function (it) { return (it.number + ' ' + it.title + ' ' + (it.law || '')).toLowerCase().indexOf(ql) >= 0; }) : all;
        var n27 = all.filter(function (it) { return it.date >= '2027-01-01'; }).length;
        if (cnt) cnt.textContent = all.length + ' laws';
        var note = lv === 'fed' ? 'Signed into law since January 2026. Federal laws usually take effect when signed unless they say otherwise. Laws the new Congress passes in 2027 are added as they’re signed.'
          : st === 'CA' ? 'Signed in 2026. California laws normally take effect on January 1, 2027 unless the bill says otherwise (urgency laws start right away). Laws signed in 2027 are added as they pass.'
          : 'Signed since January 2026. Start dates vary by bill (many begin January 1 or July 1), so check each one. Laws signed in 2027 are added as they pass.';
        return '<p class="y27-note">' + esc(note) + (n27 ? ' <b>' + n27 + ' signed in 2027 so far.</b>' : '') + '</p>' +
          '<input class="y27-q" type="search" placeholder="Search ' + all.length + ' laws (e.g. rent, schools, guns)" value="' + esc(q) + '" aria-label="Search new laws">' +
          (hit.length ? '<ul class="y27-list">' + hit.slice(0, shown).map(function (it) {
            var u = billUrl(it.url);
            return '<li>' + (it.date >= '2027-01-01' ? '<span class="y27-new">2027</span>' : '') + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' : '<span>') +
              '<b>' + esc(it.number) + '</b> ' + esc(it.title) + (u ? '</a>' : '</span>') + '<small>' + (it.law ? esc(it.law) + ' · ' : '') + 'Signed ' + esc(d(it.date)) + '</small></li>';
          }).join('') + '</ul>' + (hit.length > shown ? '<button type="button" class="y27-more">Show more (' + (hit.length - shown) + ' left)</button>' : '')
            : '<p class="pt-small">' + (q ? 'No laws match “' + esc(q) + '”.' : 'No new laws found yet.') + '</p>') +
          '<p class="bd-src">Data: ' + (lv === 'fed' ? 'Congress.gov' : 'LegiScan (CC BY 4.0)') + '. Check the official bill page for exact start dates.</p>';
      }
      function county() {
        var c = x.county; if (cnt) cnt.textContent = '';
        if (!c || !c.name) return '<p class="pt-small">Add your ZIP to see your county.</p>';
        var host = ''; try { host = c.site ? new URL(c.site).hostname.replace(/^www\./, '') : ''; } catch (e) { host = ''; }
        var g = function (qq) { return 'https://www.google.com/search?q=' + encodeURIComponent(qq); };
        return '<p class="y27-note">' + esc(c.name) + ' doesn’t publish its new ordinances in a feed we can read, so here are the places to look for what changes in 2027:</p>' +
          '<ul class="y27-links">' + (c.site ? '<li><a href="' + esc(c.site) + '" target="_blank" rel="noopener">🏛️ Official ' + esc(c.name) + ' website<small>' + esc(host) + '</small></a></li>' : '') +
          '<li><a href="' + esc(g('board of supervisors agenda ordinance ' + (host ? 'site:' + host : c.name + ' ' + st))) + '" target="_blank" rel="noopener">📋 Board of Supervisors agendas and ordinances<small>Search' + (host ? ' on ' + esc(host) : '') + '</small></a></li>' +
          '<li><a href="' + esc(g('"' + c.name + '" ' + st + ' code of ordinances')) + '" target="_blank" rel="noopener">📚 ' + esc(c.name) + ' code of ordinances<small>Search for the official county code</small></a></li></ul>' +
          '<p class="bd-src">County website: Wikidata. Search links open Google.</p>';
      }
      function paint() {
        var tabs = '<div class="y27-tabs" role="tablist" aria-label="Which government">' +
          [['co', (x.county && x.county.name) ? x.county.name.replace(/ County$/, '') + ' County' : 'County'], ['st', nm], ['fed', 'Federal']].map(function (t) {
            return '<button type="button" role="tab" data-y27="' + t[0] + '" aria-selected="' + (lv === t[0]) + '">' + esc(t[1]) + '</button>';
          }).join('') + '</div>';
        el.innerHTML = tabs + (lv === 'co' ? county() : list());
      }
      paint();
      if (el.__y27) { el.removeEventListener('click', el.__y27); el.removeEventListener('input', el.__y27i); }
      el.addEventListener('click', el.__y27 = function (e) {
        if (!sp.classList.contains('y27')) return;
        var t = e.target.closest('[data-y27]'); if (t) { lv = S.law27Lv = t.getAttribute('data-y27'); q = ''; shown = 40; paint(); return; }
        if (e.target.closest('.y27-more')) { shown += 60; var y = el.scrollTop; paint(); el.scrollTop = y; }
      });
      el.addEventListener('input', el.__y27i = function (e) {
        if (!e.target.classList.contains('y27-q')) return;
        q = e.target.value; shown = 40; var pos = e.target.selectionStart; paint();
        var qi = el.querySelector('.y27-q'); if (qi) { qi.focus(); try { qi.setSelectionRange(pos, pos); } catch (er) { /* fine */ } }
      });
    });
  }
  function billFirstOf(tab, x) {
    var g = tab === 'st' ? x.state : x.congress, first = g && g.items && g.items[0];
    if (first) { S.billSel = String(first.id); showBill(S.billSel, false); return; }
    S.billSel = null; S.billData = null; S.billCur = null; billCount();
    var el = document.querySelector('.pt-spot .bd-b');
    S.data.facts.catch(function () { return null; }).then(function (f) {
      var nm = (f && f.state) || 'Your state', html = tab !== 'st' ? '<p class="pt-small">Nothing passed in Congress in the last two weeks. New federal bills will show here as they move.</p>' : '<p class="pt-small">Nothing passed in ' + esc(nm) + '’s legislature in the last two weeks' + (g && g.session ? ' (' + esc(g.session) + ')' : '') + '. It may be out of session; bills will show here when it’s back.</p>';
      S.billHTML = html; if (el) el.innerHTML = html; pocketBill();
    });
  }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.pt-spot [data-bdtab]'); if (t) billTab(t.getAttribute('data-bdtab')); });
  function billStep(dir) {
    var L = S.billList || []; if (!L.length) return;
    var i = L.indexOf(String(S.billCur || S.billSel || S.billFirst || ''));
    var id = L[i < 0 ? (dir > 0 ? 0 : L.length - 1) : (i + dir + L.length) % L.length];
    S.billSel = id;
    [].forEach.call(document.querySelectorAll('.laws [data-lwid]'), function (x) { x.classList.toggle('sel', x.getAttribute('data-lwid') === id); });
    showBill(id, true);
  }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.pt-spot [data-bdnav]'); if (t) billStep(+t.getAttribute('data-bdnav')); });
  document.addEventListener('keydown', function (e) {
    if (!e.target.closest || !e.target.closest('.pt-spot') || e.target.closest('input') || document.querySelector('.pt-spot.y27') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault(); billStep(e.key === 'ArrowRight' ? 1 : -1);
  });
  function billHTML(x) {
    var b = x && x.bill; if (!b) return '<p class="pt-small">Details for this bill aren’t available right now.</p>';
    var P = b.parties || {}, pn = { D: 'Democrat', R: 'Republican', I: 'Independent', L: 'Libertarian', G: 'Green' };
    var mix = Object.keys(P).sort(function (a, c) { return P[c] - P[a]; }).map(function (k) { return '<span class="bd-pty p-' + esc(k) + '">' + esc(P[k] + ' ' + (pn[k] || k)) + '</span>'; }).join('');
    var lead = (b.sponsors || []).filter(function (p) { return p.role === 'Sponsor'; })[0];
    var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
    var u = safeUrl(b.official) || billUrl(b.url), cg = b.congress;
    var votes = (b.votes || []).length ? (b.votes || []).map(function (v) {
      var tot = (v.yea || 0) + (v.nay || 0), pct = tot ? Math.round((v.yea || 0) / tot * 100) : 0;
      return '<div class="bd-vote"><div class="bd-vt"><b>' + esc(v.chamber || 'Vote') + '</b> ' + esc(d(v.date)) + (v.passed ? ' · <span class="ok">passed</span>' : ' · <span class="no">failed</span>') + '</div>' +
        '<div class="bd-bar" role="img" aria-label="' + esc((v.yea || 0) + ' yes, ' + (v.nay || 0) + ' no') + '"><i style="width:' + pct + '%"></i></div>' +
        (v.yea != null ? '<div class="bd-vn"><span>✓ ' + esc(v.yea) + ' yes</span><span>✗ ' + esc(v.nay != null ? v.nay : '–') + ' no</span>' + (v.nv || v.absent ? '<span>' + esc((v.nv || 0) + (v.absent || 0)) + ' not voting</span>' : '') + '</div>' : '') +
        ((v.parties || []).length ? '<div class="bd-split">' + v.parties.filter(function (t) { return (t.yea || 0) + (t.nay || 0) + (t.nv || 0) > 0; }).map(function (t) { var pk = String(t.party).charAt(0).toUpperCase(); return '<span class="bd-pty p-' + esc(pk) + '">' + esc((pn[pk] || t.party) + ': ' + (t.yea || 0) + ' yes · ' + (t.nay || 0) + ' no') + '</span>'; }).join('') + '</div>' : '') +
        (v.yea == null && safeUrl(v.link) ? '<a class="bd-roll" href="' + esc(safeUrl(v.link)) + '" target="_blank" rel="noopener">See the roll call ↗</a>' : '') + '</div>';
    }).join('') : '<p class="pt-small">No recorded roll-call vote yet. Bills often pass by voice vote, which doesn’t record how each member voted.</p>';
    return '<p class="bd-t"><b>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(b.number) + '</a>' : esc(b.number)) + '</b> ' + esc(b.title) + '</p>' +
      (b.description && b.description !== b.title ? '<p class="bd-desc">' + esc(b.description) + '</p>' : '') +
      '<h3>Backed by</h3><p class="bd-sp">' + (lead ? esc(String(lead.name).replace(/^([^,]+),\s*(.+)$/, '$2 $1')) + (lead.party ? ' (' + esc(lead.party) + ')' : '') + (b.sponsor_count > 1 ? ' and ' + (b.sponsor_count - 1) + ' others' : '') : '—') + '</p>' + (mix ? '<div class="bd-ptys">' + mix + '</div>' : '') +
      '<h3>How the vote went</h3>' + votes +
      (cg && cg.summary ? '<h3>Summary <small>Congressional Research Service</small></h3><p class="bd-sum">' + esc(cg.summary.text.length > 420 ? cg.summary.text.slice(0, 420) + '…' : cg.summary.text) + '</p>' : '') +
      (cg && cg.cbo && cg.cbo.length ? '<h3>Cost <small>Congressional Budget Office</small></h3>' + cg.cbo.filter(function (c, i, all) { var k = (c.url || '') + '|' + c.title + '|' + c.date; return all.findIndex(function (o) { return (o.url || '') + '|' + o.title + '|' + o.date === k; }) === i; }).map(function (c) { var cu = safeUrl(c.url); return '<p class="bd-cbo">' + (cu ? '<a href="' + esc(cu) + '" target="_blank" rel="noopener">' + esc(c.title || 'Cost estimate') + '</a>' : esc(c.title)) + (c.date ? ' <small>' + esc(d(c.date)) + '</small>' : '') + '</p>'; }).join('') : '') +
      '<p class="bd-src">Data: ' + (b.source === 'congress.gov' ? 'Congress.gov' : 'LegiScan (CC BY 4.0)' + (cg ? ' · Congress.gov' : '')) + '</p>';
  }
  function showBill(id, chosen) {
    var sp = document.querySelector('.pt-spot'), inSpot = sp && !sp.hidden && sp.offsetParent;
    if (!inSpot && !chosen) return;
    if (inSpot && sp.classList.contains('y27')) { if (!chosen) return; sp.classList.remove('y27'); S.billTab = String(id).indexOf('cg:') === 0 ? 'fed' : 'st'; billTabs(); }   // Dec 26: picking a bill leaves the 2027 list
    if (!S.bills) S.bills = {};
    if (!S.bills[id]) S.bills[id] = getJSON(SB + '/functions/v1/legis-bill?id=' + encodeURIComponent(id)).catch(function () { return null; });
    if (inSpot) { S.billCur = String(id); billCount(); sp.querySelector('.bd-b').innerHTML = '<p class="pt-small">Loading…</p>'; }
    else openDlg('🧾', 'Bill details', 'Who backed it · how the vote went', '<p class="pt-small">Loading…</p>');
    S.bills[id].then(function (x) {
      var h = billHTML(x);
      if (inSpot) { S.billHTML = h; S.billData = x; var s2 = document.querySelector('.pt-spot .bd-b'); if (s2) { s2.innerHTML = x && x.bill ? spotView(x.bill) : h; s2.scrollTop = 0; if (x && x.bill) pocketExtras(s2, x.bill); } spotCycle(); }
      else { var body = $('#pt-dlg-body'); if (body) body.innerHTML = '<div class="bd-b">' + h + '</div>'; }
    });
  }
  function openLaws(tab) {
    openDlg('🏛️', 'New laws', 'Bills that passed or became law in the last two weeks', '<p class="ar-none">Loading…</p>');
    lawsData().then(function (x) {
      var body = $('#pt-dlg-body'); if (!body) return;
      if (!x || !x.configured) { body.innerHTML = '<p class="ar-none">New laws aren’t set up yet.</p>'; return; }
      var d = function (s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : ''; };
      var cls = function (c) { return c === 4 ? 'law' : c === 5 ? 'veto' : c === 3 ? 'both' : 'one'; };
      function block(title, g, fed) {
        var items = (g && g.items) || [];
        return '<section class="lw-sec"><h3>' + esc(title) + (g && g.session ? ' <small>' + esc(g.session) + '</small>' : '') + '</h3>' +
          (items.length ? '<ul class="lw-list">' + items.slice(0, 40).map(function (b) {
            var u = lawUrl(b, fed, g && g.session);
            return '<li><span class="lw-st ' + cls(b.code) + '">' + esc(b.status) + '</span><div><b>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(b.number) + '</a>' : esc(b.number)) + '</b> ' + esc(b.title) +
              '<small>' + esc(d(b.date)) + (b.action ? ' · ' + esc(b.action) : '') + '</small></div></li>';
          }).join('') + '</ul>' : '<p class="ar-none">Nothing passed in the last two weeks' + (g && g.session ? '' : ', or the legislature isn’t in session') + '.</p>') + '</section>';
      }
      var stName = x.state && x.state.state ? x.state.state : '';
      var showSt = x.state && tab !== 'fed', showFed = tab !== 'st' || !x.state;
      var ca = showSt && x.state.allLaws;
      if (ca) $('#pt-dlg-sub').textContent = 'Every California law since January 2026, updated daily';
      body.innerHTML = (ca ? '<div class="lw-cabox">' + caLawsHead(x.state.items) + '<div class="lw-cal"></div></div>' : showSt ? block(stName + ' legislature', x.state, false) : '') + (showFed ? '<div class="lw-cabox lw-fbox">' + fedSearchBox() + '<div class="lw-cal"></div></div>' : '') +
        '<p class="pc-src">Legislative data: ' + (showFed && x.federal_source === 'Congress.gov' ? '<a href="https://www.congress.gov/" target="_blank" rel="noopener">Congress.gov</a> (Library of Congress)' + (showSt ? ' and ' : '') : '') +
        (showSt || x.federal_source !== 'Congress.gov' ? '<a href="https://legiscan.com/" target="_blank" rel="noopener">LegiScan</a>, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>' : '') + '. Updated daily; check the official bill page for the latest status.</p>';
      if (showFed) fedSearchWire(body.querySelector('.lw-fbox'), x, function () { return block('Congress', x.congress, true); }, true);
      if (ca) caLawsWire(body.querySelector('.lw-cabox'), x.state.items, true);
    });
  }
  function exploreHTML() {
    return '' +
      '<button type="button" class="pt-x3 x-see" data-guide="see"><span class="e" aria-hidden="true">🧭</span><span><b>Top things to do</b><small data-near>Notable spots near you</small></span><i aria-hidden="true">→</i></button>' +
      '<button type="button" class="pt-x3 x-eat" data-open="eat"><span class="e" aria-hidden="true">🍽️</span><span><b>Places to eat</b><small>Restaurants near you</small></span><i aria-hidden="true">→</i></button>' +
      '<button type="button" class="pt-x3 x-qk" data-guide="quirky"><span class="e" aria-hidden="true">🎭</span><span><b>Quirky culture</b><small>Hidden gems &amp; history</small></span><i aria-hidden="true">→</i></button>';
  }
  function fillExplore(b) {
    S.data.facts.then(function (f) {
      if (!f) return;
      var n = b.querySelector('[data-near]'), e = b.querySelector('[data-eat]');
      if (n) n.textContent = 'Notable spots near ' + f.name;
      if (e) e.href = 'https://www.google.com/maps/search/' + encodeURIComponent('best restaurants near ' + f.name + ', ' + f.state);
    }).catch(function () {});
  }

  // ---------- the widgets ----------
  // rows: height in grid rows (a row is 24px plus a 16px gap: height = 40 × rows − 16)
  var W = {
    laws: { name: 'New laws', rows: 9, sub: '' },   // Dec 25: bottom row, next to Quiz (same height)
    cams: { name: 'Webcams', rows: 9, sub: '' },   // Dec 26: national park and Windy webcams, bottom row after New laws
    weather: { name: 'Weather', rows: 6, sub: '' },   // Dec 24: one row taller so the third day isn't cut off
    alerts: { name: 'Alerts near you', rows: 5, sub: '' },
    news: { name: 'News', rows: 15, sub: '' },
    stories: { name: 'Top stories', rows: 10, sub: '' },
    markets: { name: 'Around town', rows: 15, sub: '' },
    explore: { name: 'Things to do', rows: 6, bare: true },
    homes: { name: 'Open houses', rows: 15, sub: '' },
    facts: { name: 'Town facts', rows: 8, sub: 'Census' },
    health: { name: 'Health & Fitness', rows: 9, sub: '' },   // Dec 24: its own panel, left of Local video
    video: { name: 'Local video', rows: 9, sub: '' },
    wellness: { name: 'Today’s wellness news', rows: 10, sub: '' },
    links: { name: 'My links', rows: 8, sub: '', one: true },
    comics: { name: 'Comics', rows: 12, sub: '' },
    dyk: { name: 'Did you know?', rows: 9, sub: '' },   // Dec 25: replaces Comics in the bottom row
    games: { name: 'Games', rows: 9, sub: '' },
    quiz: { name: 'Quiz', rows: 9, sub: '' },
    note: { name: 'Note', rows: 4, sub: '', max: 4 }
  };
  var ADD_ORDER = ['weather', 'alerts', 'news', 'markets', 'homes', 'video', 'facts', 'wellness', 'dyk', 'comics', 'games', 'quiz', 'links', 'note'];

  var S = { mode: 'zip', zip: null, name: null, page: null, key: null, widgets: [], links: [], editing: false, draft: null, data: {} };

  // Dec 29: local stories from the newsrooms around a ZIP (town-news), scored by how near and how new; the older town search is the backup
  function townNews(zip) {
    return getJSON(SB + '/functions/v1/town-news?zip=' + zip).then(function (x) { if (!x || !(x.articles || []).length) throw new Error('none'); return x; })
      .catch(function () { return getJSON('/__fn/local-news?zip=' + zip, SBH); });
  }
  function fetchZipData(zip) {
    var d = S.data = { zip: zip };
    d.wx = getJSON('/api/mlc-wx?zip=' + zip);
    d.alerts = getJSON('/api/mlc-alerts?zip=' + zip + '&f=2');
    d.county = getJSON('/api/mlc-alerts?scope=county&zip=' + zip + '&f=2');
    d.news = townNews(zip);
    // Dec 24: free Ticketmaster events within 25 miles (events-near) plus any saved Google Events results
    d.events = Promise.all([getJSON(SB + '/functions/v1/events-near?zip=' + zip).catch(function () { return {}; }), getJSON('/__fn/local-events?zip=' + zip, SBH).catch(function () { return {}; })]).then(function (r) {
      var seen = {}, all = [].concat(r[0].events || [], r[1].events || []).filter(function (v) {
        var k = String(v.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '') + '|' + (v.start || v.when || ''); if (!v.title || seen[k]) return false; seen[k] = 1; return true;
      }).sort(function (a, b) { return String(a.start || '9999') < String(b.start || '9999') ? -1 : String(a.start || '9999') > String(b.start || '9999') ? 1 : String(a.time || '').localeCompare(String(b.time || '')); });
      return { events: all, places: r[1].places || [], configured: r[0].configured };
    });
    d.facts = getJSON(SB + '/rest/v1/map_areas?select=name,state,population,median_home_value,owner_pct,mean_commute_min,broadband_pct,land_sqmi,lat,lon&kind=eq.zcta&geoid=eq.Z' + zip, SBH)
      .then(function (r) { return r[0] || null; });
    // Dec 26: power outages within about 8 miles (Cal OES statewide feed, from the utilities' own outage maps; California only)
    d.power = d.facts.then(function (f) {
      if (!f || f.state !== 'CA' || f.lat == null) return [];
      var dy = 8 / 69, dx = dy / Math.cos(f.lat * Math.PI / 180);
      return getJSON(pwUrl() + '/0/query?where=1%3D1&geometry=' + [f.lon - dx, f.lat - dy, f.lon + dx, f.lat + dy].map(function (v) { return v.toFixed(4); }).join(',') +
        '&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&outFields=UtilityCompany,StartDate,EstimatedRestoreDate,Cause,ImpactedCustomers,OutageStatus,OutageType&returnGeometry=true&resultRecordCount=500&f=json')
        .then(function (x) { return (x.features || []).map(function (ft) { var a = ft.attributes || {}, g = ft.geometry || {}; return { u: a.UtilityCompany, start: a.StartDate, eta: a.EstimatedRestoreDate, cause: a.Cause, n: +a.ImpactedCustomers || 0, planned: /^planned/i.test(a.OutageType || ''), d: g.y != null ? miles(f.lat, f.lon, g.y, g.x) : 99 }; }).filter(function (o) { return o.d <= 8; }).sort(function (a, b) { return b.n - a.n; }); });
    }).catch(function () { return []; });
    d.stories = {};
    // Homes for sale: only listings a member's search already saved (visitors never start a paid search)
    var hh = Object.assign({ 'content-type': 'application/json' }, SBH), mt = memberToken(); if (mt) hh['x-member-token'] = mt;
    d.homes = fetch('/__fn/home-listings', { method: 'POST', headers: hh, body: JSON.stringify({ zip: zip }) })
      .then(function (r) { return r.json(); }).then(function (x) {      // "days on market" was counted when the list was saved: add the days since
        var add = x && x.fetched_at ? Math.max(0, Math.floor((Date.now() - Date.parse(x.fetched_at)) / 864e5)) : 0;
        if (add) (x.listings || []).forEach(function (l) { if (l && l.days != null) l.days += add; });
        return x;
      });
    // Farmers markets near the ZIP's centre (USDA directory, saved in 1-degree tiles)
    d.markets = d.facts.then(function (f) {
      if (!f) return [];
      var R = 8, pad = R / 69, keys = {};
      [-pad, pad].forEach(function (dy) { [-pad, pad].forEach(function (dx) { keys[Math.floor(f.lat + dy) + '_' + Math.floor(f.lon + dx / Math.cos(f.lat * Math.PI / 180))] = 1; }); });
      return Promise.all(Object.keys(keys).map(function (k) { return fetch('/data/farmers-markets/' + k + '.json').then(function (r) { return r.ok ? r.json() : { markets: [] }; }).then(function (j) { return j.markets || []; }, function () { return []; }); }))
        .then(function (tiles) {
          var seen = {}, out = [];
          [].concat.apply([], tiles).forEach(function (m) { if (seen[m.id]) return; seen[m.id] = 1; var mi = milesBetween(f.lat, f.lon, m.lat, m.lon); if (mi <= R) { m.mi = mi; out.push(m); } });
          return out.sort(function (a, b) { return a.mi - b.mi; });
        });
    });
    Object.keys(d).forEach(function (k) { if (d[k] && d[k].catch) d[k].catch(function () { /* each widget shows its own error */ }); });
  }

  // Dec 28: News: one story at a time in the front (like Health & Fitness), every 7 s, paused on hover; the full list stays below
  function newsSpot(b, kick) {
    var L = [].slice.call(b.querySelectorAll('.pt-list > li')).map(function (li) {
      var a = li.querySelector(':scope > a'), t = li.querySelector(':scope > a, :scope > b'), m = li.querySelector('.meta:not(.also)');
      return { t: t ? t.textContent : '', u: a ? a.href : '', m: m ? m.textContent : '' };
    }).filter(function (x) { return x.t; });
    if (L.length < 2 || b.querySelector('.nw-spot')) return;
    var sp = document.createElement('div'); sp.className = 'nw-spot';
    sp.innerHTML = '<a class="nw-sp-card" target="_blank" rel="noopener nofollow"></a><div class="mv-sp-nav"><button type="button" data-nws="-1" aria-label="Previous story">‹</button><span class="mv-sp-n"></span><button type="button" data-nws="1" aria-label="Next story">›</button></div>';
    b.insertBefore(sp, b.firstChild);
    var card = sp.querySelector('.nw-sp-card'), num = sp.querySelector('.mv-sp-n'), at = 0, tm = 0;
    function show(i) {
      at = (i + L.length) % L.length; var x = L[at];
      card.classList.remove('in'); void card.offsetWidth;
      card.innerHTML = '<span class="nw-sp-k">' + esc(kick) + '</span><b>' + esc(x.t) + '</b><small>' + esc(x.m) + '</small><span class="mv-sp-go">Read the story ↗</span>';
      if (x.u) card.href = x.u; else card.removeAttribute('href');
      card.classList.add('in'); num.textContent = (at + 1) + ' / ' + L.length;
    }
    function go() { clearInterval(tm); tm = setInterval(function () { if (!sp.isConnected) return clearInterval(tm); if (!sp.matches(':hover') && !document.hidden) show(at + 1); }, 7000); }
    sp.addEventListener('click', function (e) { var nb = e.target.closest('[data-nws]'); if (nb) { e.preventDefault(); show(at + (+nb.dataset.nws)); go(); } });
    show(0); go();
  }
  function fill(box, promise, fn) {
    box.innerHTML = '<p class="pt-empty">Loading…</p>';
    var turn = box.__turn = {};   // Dec 29: a slow answer never replaces what was picked after it
    promise.then(function (v) { if (box.__turn === turn) box.innerHTML = fn(v); }).catch(function () { if (box.__turn === turn) box.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now.</p>'; });
  }
  // Dec 29: USA and World from the big newsrooms' own feeds (town-news); the older Google list is only the backup
  function topStories(ed) {
    return getJSON(SB + '/functions/v1/town-news?edition=' + ed).then(function (x) { if (!(x.stories || []).length) throw new Error('none'); return x; })
      .catch(function () { return getJSON('/api/top-stories?edition=' + ed); });
  }

  function renderWidget(w, i) {
    var def = W[w.t]; if (!def) return '';
    var title = w.t === 'note' && w.title ? w.title : def.name;
    // Dec 23: Safety alerts sits on top of Weather, as wide as the card (two grid rows taller to make room)
    var top = '';   // Dec 24: Safety alerts button removed from above Weather (safetyBtn kept)
    return '<article class="pt-w ' + esc(w.t) + (def.bare ? ' bare' : '') + '" style="grid-row: span ' + ((def.rows || 8) + (top ? 1 : 0)) + '" data-i="' + i + '" aria-label="' + esc(title) + '">' +
      '<div class="pt-w-ctl" role="group" aria-label="' + esc(title) + ' controls">' +
      '<button type="button" data-act="up" aria-label="Move ' + esc(title) + ' earlier" title="Move earlier">↑</button>' +
      '<button type="button" data-act="down" aria-label="Move ' + esc(title) + ' later" title="Move later">↓</button>' +
      '<button type="button" class="rm" data-act="rm" aria-label="Remove ' + esc(title) + '" title="Remove">✕</button></div>' + top +
      (def.bare ? '<span data-sub hidden></span>' : '<div class="pt-w-h"' + (w.t === 'markets' && window.parent !== window ? ' role="button" tabindex="0" aria-label="Around town: local events, markets and sales"' : '') + '><span class="pt-w-ico">' + svg(I[w.t]) + '</span><h2>' + esc(title) + '</h2>' + (w.t === 'markets' && window.parent !== window ? '<span class="pt-plan" title="Local events, markets and sales">Open →</span>' : '') + '<span class="pt-w-sub" data-sub>' + esc(def.sub || '') + '</span></div>') +
      '<div class="pt-w-b" data-body></div></article>';
  }

  // Dec 24: after 30 s the Weather card turns into weather videos in the same spot; "Back to weather" (or the header) returns
  var WXV_RE = /\b(weather|forecasts?|storms?|stormy|rain|rainy|rainfall|showers?|snow\w*|winds?|windy|flood\w*|heat ?waves?|cold snap|freez\w*|frost\w*|fog|foggy|thunder\w*|tornado\w*|hurricanes?|atmospheric rivers?|drought|air quality|king tides?|high surf|blizzard\w*)\b/i;   // whole words only
  function isWxVid(v) { return WXV_RE.test(v.title || '') || /weather/i.test(v.by || ''); }
  // Dec 25: more weather details under the forecast: the Weather Service's own words for the next period, and from Open-Meteo
  // (free, no key) feels-like, humidity, gusts, UV, air quality, sunrise and sunset for the ZIP's centre
  // Dec 30: Storm Gap (stormgap.app, by Freestyle Web Solutions): when to drive over the mountain passes. A link only: its terms allow
  // links and say nothing about showing it inside other sites. Shown October 15 to May 15, in the states it covers.
  function gapTo(st) {
    var P = { CA: 'to Tahoe', NV: 'to Tahoe', CO: 'the I-70 passes', WA: 'the Cascades', OR: 'the Cascades' }[st], d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate(); return !P || (md > 515 && md < 1015) ? '' : P;
  }
  function wxMore(b, x) {
    if (!b || !b.isConnected || b.querySelector('.wx-more')) return;
    var box = document.createElement('div'); box.className = 'wx-more'; b.appendChild(box);
    var p0 = (x.days || [])[0], det = p0 && p0.detail ? String(p0.detail) : '';
    var txt = det ? '<p class="wx-det" title="' + esc(det) + '"><b>' + esc(p0.name) + ':</b> ' + esc(det) + '</p>' : '';
    var cell = function (k, v, t) { return v == null || v === '' ? '' : '<div' + (t ? ' title="' + esc(t) + '"' : '') + '><span>' + esc(k) + '</span><b>' + v + '</b></div>'; };
    box.innerHTML = txt + '<div class="wx-grid"></div><div class="wx-go">' + (x.lat == null ? '' : '<button type="button" class="wx-tv" data-wxt="t" aria-label="Travel: flights and roads"><span aria-hidden="true">✈️</span><b>Travel</b></button>') + '<button type="button" class="wx-vd" data-wxt="v"><span aria-hidden="true">▶</span><b>Videos</b></button>' + (x.lat == null ? '' : '<button type="button" class="wx-sky" data-wxt="s" aria-label="View from space"><span aria-hidden="true">🛰️</span><b>From space</b></button>') + (gapTo(x.state) ? '<button type="button" class="wx-sg" data-wxt="g"><span aria-hidden="true">🏔️</span><b>Storm Gap</b></button>' : '') + '</div><p class="wx-src">Forecast: National Weather Service · details: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p>';
    if (x.lat == null) return;
    var ll = 'latitude=' + (+x.lat).toFixed(3) + '&longitude=' + (+x.lon).toFixed(3);
    var f1 = getJSON('https://api.open-meteo.com/v1/forecast?' + ll + '&current=apparent_temperature,relative_humidity_2m,wind_gusts_10m,dew_point_2m,pressure_msl,visibility&daily=uv_index_max,sunrise,sunset,precipitation_sum&timezone=auto&forecast_days=1&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch').catch(function () { return null; });
    var f2 = getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?' + ll + '&current=us_aqi,pm2_5&timezone=auto').catch(function () { return null; });
    Promise.all([f1, f2]).then(function (r) {
      var g = box.querySelector('.wx-grid'); if (!g || !g.isConnected) return;
      var c = r[0] && r[0].current || {}, dd = r[0] && r[0].daily || {}, aq = r[1] && r[1].current || {}, h = '';
      var clock = function (iso) { var m = String(iso || '').match(/T(\d\d):(\d\d)/); if (!m) return null; var hh = +m[1]; return (hh % 12 || 12) + ':' + m[2] + (hh < 12 ? ' am' : ' pm'); };
      if (c.apparent_temperature != null) h += cell('Feels like', Math.round(c.apparent_temperature) + '°', c.dew_point_2m != null ? 'Dew point ' + Math.round(c.dew_point_2m) + '°' : '');
      if (c.relative_humidity_2m != null) h += cell('Humidity', Math.round(c.relative_humidity_2m) + '%');
      if (c.wind_gusts_10m != null) h += cell('Gusts', Math.round(c.wind_gusts_10m) + ' mph');
      if (dd.precipitation_sum && dd.precipitation_sum[0] != null) h += cell('Rain today', (+dd.precipitation_sum[0]).toFixed(2).replace(/^0/, '') + '″');
      if (dd.uv_index_max && dd.uv_index_max[0] != null) { var uv = Math.round(dd.uv_index_max[0]); h += cell('UV max', uv + ' <i>' + (uv < 3 ? 'low' : uv < 6 ? 'mod.' : uv < 8 ? 'high' : uv < 11 ? 'v. high' : 'extreme') + '</i>'); }
      if (aq.us_aqi != null) { var a = Math.round(aq.us_aqi), lab = a <= 50 ? 'good' : a <= 100 ? 'moderate' : a <= 150 ? 'unhealthy for some' : a <= 200 ? 'unhealthy' : a <= 300 ? 'very unhealthy' : 'hazardous';
        h += cell('Air', '<span class="aq aq' + (a <= 50 ? 1 : a <= 100 ? 2 : a <= 150 ? 3 : 4) + '">' + a + '</span>', 'US AQI ' + a + ', ' + lab + (aq.pm2_5 != null ? ' · PM2.5 ' + Math.round(aq.pm2_5) + ' µg/m³' : '')); }
      if (dd.sunrise && dd.sunrise[0]) h += cell('Sunrise', clock(dd.sunrise[0]));
      if (dd.sunset && dd.sunset[0]) h += cell('Sunset', clock(dd.sunset[0]));
      g.innerHTML = h;
    });
  }
  // Dec 26: weather clips posted by people nearby (YouTube search, see the weather-clips function) come first, then the stations' clips
  function wxHidden() { try { return JSON.parse(localStorage.getItem('mlc-wx-hide') || '[]'); } catch (e) { return []; } }
  function wxNeighbors() {
    if (!S.data.wxnb) S.data.wxnb = (S.data.wx || getJSON('/api/mlc-wx?zip=' + S.zip)).then(function (w) {
      if (!w || w.lat == null) return [];
      return getJSON(SB + '/functions/v1/weather-clips?lat=' + (+w.lat).toFixed(3) + '&lon=' + (+w.lon).toFixed(3) + '&town=' + encodeURIComponent(w.place || ''))
        .then(function (x) { return (x && x.items || []).map(function (v) { return { id: v.id, title: v.title, by: v.by, at: v.at, nb: true }; }); });
    }).catch(function () { return []; });
    return S.data.wxnb;
  }
  // Dec 29: Local video shows only TV stations near the visitor (national clips are in News TV). National ones fill in only where no station is known.
  function localRaw() {
    if (!S.data.lraw) S.data.lraw = Promise.resolve(S.data.wx || getJSON('/api/mlc-wx?zip=' + S.zip)).then(function (w) {
      if (!w || w.lat == null) return null;
      var q = '/functions/v1/local-video?lat=' + (+w.lat).toFixed(2) + '&lon=' + (+w.lon).toFixed(2);
      return getJSON(SB + q).then(function (l) { l.place = w.place; l.q = q; return l; });
    }).catch(function () { return null; });
    return S.data.lraw;
  }
  function localVids(d) {
    if (S.data.lvid) return S.data.lvid;
    if (!S.data.video) S.data.video = getJSON('/api/mlc-video?zip=' + S.zip);
    var near = localRaw();
    S.data.lvid = Promise.all([S.data.video.catch(function () { return null; }), near]).then(function (r) {
      var A = r[0], B = r[1]; if (!A && !B) throw new Error('no clips');
      var seen = {}, by = {}, pl = (B && B.place) || (A && A.place) || '';
      var L = ((A && A.items) || []).filter(function (v) { return v.scope === 'local'; }).concat(((B && B.items) || []).map(function (v) { v.scope = 'local'; return v; })).filter(function (v) { return !seen[v.id] && (seen[v.id] = 1); });
      L.forEach(function (v) { by[v.by] = 1; v.here = pl.length > 3 && v.title.toLowerCase().indexOf(pl.toLowerCase()) >= 0; });
      L.sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
      return { place: pl, at: (B && B.at) || (A && A.at), items: L.length ? L.slice(0, 90) : (A && A.items) || [], nst: Object.keys(by).length, natl: !L.length, down: !!(B && B.down), far: B && !B.near && B.stations && B.stations[0] ? B.stations[0].mi : 0 };
    });
    S.data.lvid.catch(function () { S.data.lvid = null; });
    return S.data.lvid;
  }
  function wxVidList() {
    if (!S.data.video) S.data.video = getJSON('/api/mlc-video?zip=' + S.zip);
    var hide = wxHidden();
    return Promise.all([wxNeighbors(), S.data.video.catch(function () { return { items: [] }; })]).then(function (r) {
      var nb = r[0].filter(function (v) { return hide.indexOf(v.id) < 0; }).slice(0, 8);
      var tv = (r[1].items || []).filter(function (v) { return /^[\w-]{11}$/.test(v.id) && isWxVid(v); }).slice(0, 15);
      // Dec 26: alternate a neighbor clip and a weather-news clip; whatever is left over goes at the end
      var out = []; for (var i = 0; i < Math.max(nb.length, tv.length); i++) { if (nb[i]) out.push(nb[i]); if (tv[i]) out.push(tv[i]); }
      return out;
    });
  }
  // Jan 1: the card opens one big Weather window (weather.js): forecast, videos, view from space and Storm Gap. It no longer turns into videos by itself.
  function wxHours(L) { L = L || []; var n = L.filter(function (p) { return Date.parse(p.t) + 36e5 > Date.now(); }); return n.length > 3 ? n : L; }   // leave out hours that have passed
  function openWx(tab) {
    Promise.resolve(S.data.wx).then(function (x) {
      if (!x) return; var go = function () { window.MLCWx.open({ openDlg: openDlg, esc: esc, SB: SB, loadMapLibre: loadMapLibre, wxIcon: wxIcon, ytThumb: ytThumb, ytGuard: ytGuard, vids: wxVidList, hours: wxHours, gap: gapTo(x.state) }, x, tab); }; if (window.MLCWx) return go();
      var sc = document.createElement('script'); sc.src = '/assets/mlc/weather.js?v=20270101k'; sc.onload = go; document.head.appendChild(sc);
    }).catch(function () { /* no forecast to open */ });
  }
  document.addEventListener('click', function (e) {
    var hb = e.target.closest && e.target.closest('.wx-hide');
    if (hb) {
      var hs = wxHidden(); if (hs.indexOf(hb.dataset.id) < 0) hs.push(hb.dataset.id);
      try { localStorage.setItem('mlc-wx-hide', JSON.stringify(hs.slice(-200))); } catch (x) { /* storage blocked */ }
      hb.outerHTML = '<span class="wx-hidden">Hidden. It won\u2019t show here again.</span>'; return;
    }
    var o = e.target.closest && e.target.closest('.pt-w.weather'); if (!o || e.target.closest('.pt-w-ctl, a')) return; var t = e.target.closest('[data-wxt]'); if (t || !e.target.closest('button, input')) openWx(t ? t.dataset.wxt : 'f');
  });

  function bodyFor(w, el) {
    var b = el.querySelector('[data-body]'), sub = el.querySelector('[data-sub]'), d = S.data, zip = S.zip;
    if (w.t === 'weather') fill(b, d.wx, function (x) {
      var h = wxHours(x.hourly), now = h[0], days = (x.days || []);
      if (!now && !days.length) return '<p class="pt-empty">No forecast right now.</p>';
      sub.innerHTML = '<span class="wx-pl" title="' + esc(x.place + ', ' + x.state) + '">' + esc(x.place + ', ' + x.state) + '</span><button type="button" class="wxv-open" data-wxt="f" title="Open the full forecast" aria-label="Open the full forecast">⤢<span class="wxv-w"> Open</span></button>';
      var pairs = [], i = days[0] && !days[0].day ? 1 : 0;
      if (i === 1) pairs.push({ name: 'Tonight', lo: days[0].temp, short: days[0].short, day: false });
      for (; i < days.length && pairs.length < 3; i += 2) pairs.push({ name: pairs.length || i ? days[i].name.replace(/^This /, '').replace(/ Night$/, '') : 'Today', hi: days[i].temp, lo: days[i + 1] && days[i + 1].temp, short: days[i].short, pop: days[i].pop, day: true });
      // Dec 24: today's low and high sit in the middle of the Weather heading
      var hd = el.querySelector('.pt-w-h'), p0 = pairs[0] && Object.assign({}, pairs[0]);
      if (p0 && p0.hi == null && pairs[1]) p0.hi = pairs[1].hi;   // at night: tonight's low, tomorrow's high
      if (hd && p0) {
        var hl = hd.querySelector('.wx-hl'); if (!hl) { hl = document.createElement('span'); hl.className = 'wx-hl'; hd.insertBefore(hl, sub); }
        hl.innerHTML = (p0.lo != null ? '<span class="lo" title="Low">↓ ' + esc(p0.lo) + '°</span>' : '') + (p0.hi != null ? '<span class="hi" title="High">↑ ' + esc(p0.hi) + '°</span>' : '');
        hl.setAttribute('aria-label', (p0.name || 'Today') + (p0.lo != null ? ', low ' + p0.lo + '°' : '') + (p0.hi != null ? ', high ' + p0.hi + '°' : ''));
      }
      setTimeout(function () { wxMore(b, x); }, 0);   // Dec 25: more details fill the space under the forecast
      return (now ? '<div class="wx-now">' + wxIcon(now.short, now.day) + '<div class="wx-temp">' + esc(now.temp) + '°</div><p>' + esc(now.short) + (now.wind ? '<span class="wx-wind"> · Wind ' + esc(now.wind) + '</span>' : '') + '</p></div>' : '') +
        '<div class="wx-hours" role="list" aria-label="Next hours">' + h.slice(1, 9).map(function (p) {
          var t = new Date(p.t).toLocaleTimeString('en-US', { hour: 'numeric', timeZone: x.tz || undefined }).replace(':00', '').replace(' ', '');
          return '<div class="wx-h" role="listitem"><span>' + esc(t) + '</span>' + wxIcon(p.short, p.day).replace('class="wx-ico"', '') + '<b>' + esc(p.temp) + '°</b></div>';
        }).join('') + '</div>' +
        '<ul class="wx-days">' + pairs.map(function (p) {
          return '<li><span>' + esc(p.name) + '</span>' + wxIcon(p.short, p.day).replace('class="wx-ico"', '') + '<span class="s">' + esc(p.short) + (p.pop ? ' · ' + esc(p.pop) + '%' : '') + '</span><span>' +
            (p.lo != null ? '<span class="lo">' + esc(p.lo) + '°</span>' : '') + (p.lo != null && p.hi != null ? '<span class="to" aria-hidden="true">\u2002</span>' : '') + (p.hi != null ? '<span class="hi">' + esc(p.hi) + '°</span>' : '') + '</span></li>';
        }).join('') + '</ul>';
    });
    else if (w.t === 'alerts') alertsInto(b, sub);
    else if (w.t === 'stories') {
      var ed = w.ed === 'us' ? 'us' : 'world';
      sub.innerHTML = '<span class="pt-seg" role="group" aria-label="Edition"><button type="button" data-ed="world" aria-pressed="' + (ed === 'world') + '">World</button><button type="button" data-ed="us" aria-pressed="' + (ed === 'us') + '">U.S.</button></span>';
      if (!d.stories[ed]) d.stories[ed] = topStories(ed);
      fill(b, d.stories[ed], storiesHTML);
    }
    else if (w.t === '__unused__') {
      fill(b, Promise.resolve({}), function (x) {
        var st = (x.stories || []).slice(0, 15);
        if (!st.length) return '<p class="pt-empty">No stories right now.</p>';
        return '<ul class="pt-list">' + st.map(function (n) {
          var u = safeUrl(n.link), also = (n.also || []).slice(0, 3).filter(function (a) { return safeUrl(a.link); });
          return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(n.title) + '</a>' : '<b>' + esc(n.title) + '</b>') +
            '<span class="meta">' + esc([n.source, n.published ? ago(n.published) : ''].filter(Boolean).join(' · ')) + '</span>' +
            (also.length ? '<span class="meta also">Also from ' + also.map(function (a) { return '<a href="' + esc(safeUrl(a.link)) + '" target="_blank" rel="noopener nofollow">' + esc(String(a.source || '').replace(/ [-–] .*$/, '')) + '</a>'; }).join(', ') + '</span>' : '') + '</li>';
        }).join('') + '</ul>';
      });
    }
    else if (w.t === 'comics') comicLoad(b, 0, FUN.src);
    else if (w.t === 'dyk') factsPanel(b, sub);
    else if (w.t === 'games') {
      // Dec 26: a grid of game tiles (14 games fit)
      // Dec 29: our own drawn icons (g/*.svg), name underneath, like apps on a phone
      var GT = [['easy', 'sudoku1', 'Sudoku', 'Easy'], ['medium', 'sudoku2', 'Sudoku', 'Medium'], ['hard', 'sudoku3', 'Sudoku', 'Hard'], ['chess', 'chess', 'Chess', 'vs computer'],
        ['sol', 'solitaire', 'Solitaire', 'Klondike'], ['swap', 'sweets', 'Sweet Swap', 'Match 3'], ['hearts', 'hearts', 'Hearts', '4 players'], ['spades', 'spades', 'Spades', 'Partners'],
        ['g2048', '2048', '2048', 'Slide & merge'], ['mahjong', 'mahjong', 'Mahjong', 'Match tiles'], ['go', 'go', 'Go', 'vs computer'], ['poker', 'poker', 'Poker', 'Texas Hold’em'],
        ['bridge', 'bridge', 'Bridge', 'Mini Bridge'], ['ws', 'wordsearch', 'Word search', 'Today’s theme'], ['spot', 'spotit', 'Spot it', 'Today’s #' + spotToday()], ['more', 'more', 'More games', 'Downloads']];
      b.innerHTML = '<div class="pt-gtiles">' + GT.map(function (t) { var hk = gHelpKey(t[0]); return '<div class="pt-gw"><button type="button" class="pt-gt ga" data-game="' + t[0] + '"><img src="/assets/mlc/g/' + t[1] + '.svg" alt="" width="48" height="48"><b>' + t[2] + '</b><small>' + esc(t[3]) + '</small></button>' + (hk ? '<button type="button" class="pt-gq" data-ghelp="' + t[0] + '" aria-label="How to play ' + esc(t[2]) + '" title="How to play">?</button>' : '') + '</div>'; }).join('') + '</div>';
    }
    else if (w.t === 'quiz') { if (QUIZ.q.length && QUIZ.i < QUIZ.q.length) quizShow(b); else quizLoad(b); }
    else if (w.t === 'markets') {
      // Dec 23: "Around town", with the town's name beside it
      sub.textContent = '';
      Promise.resolve(d.wx).then(function (x) {
        if (!x || !x.place) return;
        sub.textContent = x.place + (x.state ? ', ' + x.state : '');
        S.townName = x.place;
        // Dec 23: Did you know? is the first button here (it used to sit under the videos)
        var g = b.querySelector('.pt-gbtns'); if (g && !g.querySelector('.vd-dyk')) { g.insertAdjacentHTML('afterbegin', triviaBox(x)); trivia(el, x); }
      }).catch(function () { /* no name */ });
      b.innerHTML = '<div class="pt-gbtns">' +
        (S.widgets.some(function (x) { return x.t === 'explore'; }) ? '' : exploreHTML()) + '</div>';
      fillExplore(b);
      d.markets.then(function (L) { var s1 = b.querySelector('[data-mk-n]'); if (s1) s1.textContent = 'Click to view · ' + (L.length ? L.length + ' nearby' : 'none within 8 mi'); }).catch(function () {});
      d.events.then(function (x) { var n = (x.events || []).length, s2 = b.querySelector('[data-ev-n]'); if (s2) s2.textContent = 'Click to view' + (n ? ' · ' + n + ' upcoming' : ''); }).catch(function () {});
    }
    else if (w.t === 'video') {
      fill(b, localVids(d), function (x) {
        var it = (x && x.items || []).filter(function (v) { return /^[\w-]{11}$/.test(v.id) && !isWxVid(v); });   // Dec 24: weather clips live in the Weather card
        var nl = it.filter(function (v) { return v.scope === 'local'; }).length, nu = it.length - nl;
        var hh = el.querySelector('.pt-w-h h2');
        if (hh && !el.querySelector('.vd-live')) hh.insertAdjacentHTML('afterend', '<span class="vd-live"><i aria-hidden="true"></i>Live feed</span><span class="vd-priv">We keep no data · videos play in YouTube’s player</span>');
        var lv = el.querySelector('.vd-live'); if (lv) lv.lastChild.textContent = x.natl ? (x.down ? 'Local stations aren’t loading right now' : 'No local station here yet') + ' · showing national clips' : it.length + ' clips · ' + x.nst + (x.nst === 1 ? ' station' : ' stations') + (x.far ? ', nearest ' + x.far + ' miles away' : ' near ' + (x.place || 'you')) + ' · updated ' + (x.at ? ago(x.at) : 'now');
        sub.innerHTML = '';   // Dec 24: All / Bay Area / USA tabs removed
        if (false) sub.innerHTML = it.length && nl && nu ? '<span class="vd-tabs" role="group" aria-label="Show clips from">' +
          [['all', 'All', it.length], ['local', x.local ? x.market : 'Local', nl], ['usa', 'USA', nu]].filter(function (k) { return k[0] === 'all' || k[2]; }).map(function (k) {
            return '<button type="button" data-vt="' + k[0] + '" aria-pressed="' + (k[0] === 'all') + '">' + esc(k[1]) + ' <small>' + k[2] + '</small></button>';
          }).join('') + '</span>' : '';
        S.vids = it;
        if (!it.length) return '<p class="pt-empty">No new clips right now. Check back soon.</p>';
        setTimeout(function () { vdArrows(b); }, 0);
        return '<div class="vd-wrap"><button type="button" class="vd-arr l" data-dir="-1" aria-label="Earlier clips" hidden>‹</button><button type="button" class="vd-arr r" data-dir="1" aria-label="More clips" hidden>›</button><div class="vd-row">' + it.map(function (v, i) {
          return '<button type="button" class="vd-card" data-vd="' + i + '" data-sc="' + (v.scope || 'local') + '"><span class="vd-pic"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + ytThumb(v.id, 'mq') + '"><span class="vd-play" aria-hidden="true">▶</span>' +
            (v.here ? '<span class="vd-here">' + esc(x.place) + '</span>' : v.scope === 'usa' ? '<span class="vd-usa">USA</span>' : '') + '</span><span class="vd-t">' + esc(v.title) + '</span><span class="vd-m">' + esc(v.by) + (v.at ? ' · ' + ago(v.at) : '') + '</span></button>';
        }).join('') + '</div></div>';
      });
    }
    else if (w.t === 'cams') camsPanel(el, b, sub);   // Dec 26
    else if (w.t === 'laws') {   // Dec 24: New laws with a State / Federal toggle (state from the visitor's ZIP)
      lawsPanel(el, b, sub);
    }
    else if (w.t === 'health') {   // Dec 24: Health videos & charts with CDC warnings flipping underneath
      // Dec 26: the heading is two tabs: Health (videos, charts, facts, warnings) or Fitness (exercises, yoga, workouts)
      // Dec 26: by default it alternates Health and Fitness cards and the underline follows; clicking a tab keeps just that one, clicking it again goes back to alternating
      var hfMode = 'mix';   // Dec 26 (later): a picked tab is only for now: it always starts alternating, Health first
      var hfH = el.querySelector('.pt-w-h h2');
      // Jan 2: the words move slowly across the heading (they stop under the mouse); the copies are only for the eye
      var hfSetH = '<button type="button" class="hf-tab" data-hf="health" aria-pressed="false">Health</button><span class="hf-amp" aria-hidden="true">·</span><button type="button" class="hf-tab" data-hf="fitness" aria-pressed="false">Fitness</button><span class="hf-amp" aria-hidden="true">·</span><button type="button" class="hf-tab" data-hf="exercises" aria-pressed="false" title="Our own exercise and yoga animations, and the 3D ones">Exercises</button><span class="hf-amp" aria-hidden="true">·</span>';
      if (hfH) { hfH.innerHTML = '<span class="hf-track"><span class="hf-set">' + hfSetH + '</span>' + ('<span class="hf-set" aria-hidden="true">' + hfSetH.replace(/<button /g, '<button tabindex="-1" ') + '</span>').repeat(3) + '</span>'; hfH.classList.add('hf-roll'); }
      if (hfH && !el.querySelector('.hf-aid')) hfH.insertAdjacentHTML('afterend', '<button type="button" class="hf-aid" data-aid aria-label="First aid: what to do in an emergency">⛑️ First aid</button>');   // Jan 2
      var hfLine = function (kind) { el.classList.toggle('hf-fit', kind !== 'health');   // underline the kind that's showing
        el.querySelectorAll('.hf-tab').forEach(function (t) { t.setAttribute('aria-pressed', t.getAttribute('data-hf') === kind ? 'true' : 'false'); });
        sub.innerHTML = kind !== 'health' ? '<span class="hp-src">Exercises · yoga · workouts</span>' : '<span class="hp-src">CDC · NIH · Mayo · WHO</span>';
      };
      var hfSet = function (md) { el.setAttribute('data-hf', md); el.classList.toggle('hf-pin', md !== 'mix'); if (md !== 'mix') hfLine(md); };
      hfSet(hfMode); if (hfMode === 'mix') hfLine('health');
      b.addEventListener('mlc-hf-show', function (e) { if (el.getAttribute('data-hf') === 'mix') hfLine(e.detail); });
      el.querySelector('.pt-w-h').addEventListener('click', function (e) {
        if (e.target.closest('[data-aid]')) { e.stopPropagation(); return openAid(); }
        var t = e.target.closest('.hf-tab'); if (!t) return; e.stopPropagation();
        var md = t.getAttribute('data-hf'); if (md === el.getAttribute('data-hf')) md = 'mix';   // click the kept tab again to alternate
        hfSet(md); b.dispatchEvent(new CustomEvent('mlc-hf', { detail: md }));
        hfWait();
      });
      // Dec 26 (later): after a minute with a tab picked, or after opening one of its cards and closing it, go back to alternating (Health, then Fitness)
      var hfT = 0, hfOpened = false;
      var hfBack = function () { clearTimeout(hfT); if (el.getAttribute('data-hf') === 'mix') return; hfSet('mix'); hfLine('health'); b.dispatchEvent(new CustomEvent('mlc-hf', { detail: 'mix' })); };
      var hfWait = function () { clearTimeout(hfT); if (!/^(mix|exercises)$/.test(el.getAttribute('data-hf'))) hfT = setTimeout(function () { if (hfOpened && $('#pt-dlg').open) return; hfBack(); }, 60000); };
      b.addEventListener('click', function () { if (!/^(mix|exercises)$/.test(el.getAttribute('data-hf'))) hfOpened = true; }, true);   // Dec 29: Exercises stays until you pick another tab
      $('#pt-dlg').addEventListener('close', function () { if (hfOpened) { hfOpened = false; setTimeout(function () { if (!$('#pt-dlg').open) hfBack(); }, 0); } });
      b.innerHTML = wdMediaCard() + '<div class="hp-cdc" role="region" aria-label="CDC warnings"><span class="hp-cdc-k">⚠ CDC</span><div class="hp-cdc-t" aria-live="polite"><span>Loading CDC warnings…</span></div><span class="hp-cdc-n"></span></div>';
      setTimeout(function () { wdMediaStart(b); cdcStart(b); }, 0);
    }
    else if (w.t === 'wellness') {
      if (!S.wellness) S.wellness = rpc('mlc_wellness_latest', {});
      var hd = el.querySelector('.pt-w-h');
      if (hd && !hd.querySelector('.wd2-mq')) {
        var WMQ = ['❤️ Today’s health news in brief, new every morning', '🧩 5 topics: symptoms, mental health, weight & medications, prevention, chronic conditions',
          '📰 Summarized by AI from NPR, CBS, ABC, Fox News, KFF Health News, ScienceDaily and more', '👆 Tap a topic to read its stories', '🔗 Trusted links to MedlinePlus, health.gov and the 988 Lifeline', 'ℹ️ For information only, not medical advice'];
        var run = WMQ.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('<i aria-hidden="true">•</i>') + '<i aria-hidden="true">•</i>';
        var mq = document.createElement('div'); mq.className = 'wd2-mq';
        mq.innerHTML = '<span class="pt-sr">' + esc(WMQ.join('. ')) + '</span><div class="wd2-mq-t" aria-hidden="true">' + run + run + '</div>';
        hd.insertBefore(mq, sub);
        hd.insertAdjacentHTML('beforeend', aiBadge('Written by AI from today’s health headlines'));
      }
      fill(b, S.wellness, function (x) {
        if (!x || !x.digest) return '<p class="pt-empty">Today’s digest isn’t ready yet. Check back later.</p>';
        var dg = x.digest, refs = {}; (dg.refs || []).forEach(function (r) { refs[r.n] = r; });
        var by = {}; (dg.sections || []).forEach(function (sec) { if (sec.topic) by[sec.topic] = sec; });
        sub.textContent = x.day ? new Date(x.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
        S.wdState = { refs: refs, by: by, day: x.day };
        var wdOne = function (t, i) {   // Dec 26: one half of the combined Weight & prevention card
          var sec = by[t.id] || {}, st = (sec.refs || []).map(function (n) { return refs[n]; }).filter(Boolean);
          return '<button type="button" class="wd2-half" data-wd="' + i + '"><b><span aria-hidden="true">' + t.icon + '</span> ' + esc(t.heading) + '</b><span class="wd2-snip' + (sec.text ? '' : ' none') + '">' + esc(sec.text || 'No news on this topic today.') + '</span>' +
            '<span class="wd2-cta">' + (st.length ? st.length + (st.length === 1 ? ' story' : ' stories') + ' · ' : '') + 'Read more →</span></button>';
        };
        return (dg.intro ? '<p class="wd2-lead">' + esc(dg.intro) + '</p>' : '') + '<div class="wd2-row">' + WD_TOPICS.map(function (t, i) {
          if (t.id === 'prevent') return '';   // Dec 26: shares a card with Weight loss & medications
          if (t.id === 'weight') { var ip = WD_TOPICS.findIndex(function (x) { return x.id === 'prevent'; }); return '<div class="wd2-card wd2-duo wd2-c' + i + '" role="group" aria-label="Weight loss, medications, prevention and wellness">' + wdOne(t, i) + (ip >= 0 ? wdOne(WD_TOPICS[ip], ip) : '') + '</div>'; }
          var sec = by[t.id] || {}, st = (sec.refs || []).map(function (n) { return refs[n]; }).filter(Boolean);
          var pic = st.filter(function (r) { return /^https:\/\//.test(r.image || ''); })[0];
          return '<button type="button" class="wd2-card wd2-c' + i + '" data-wd="' + i + '">' +
            '<span class="wd2-pic">' + (pic ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(pic.image) + '" onerror="this.remove()">' : '') + '<span class="e" aria-hidden="true">' + t.icon + '</span></span>' +
            '<span class="wd2-b"><b>' + esc(t.heading) + '</b><span class="wd2-snip' + (sec.text ? '' : ' none') + '">' + esc(sec.text || 'No news on this topic today.') + '</span>' +
            '<span class="wd2-cta">' + (st.length ? st.length + (st.length === 1 ? ' story' : ' stories') + ' · ' : '') + 'Read more →</span></span></button>';
        }).join('') + hvCard() + '</div><p class="wd2-note">Written by AI from today’s health headlines, so it can miss details. Not medical advice.</p>';
      });
      // Dec 26: start the Health videos card once the row is on the page
      (S.wellness || Promise.resolve()).then(function () { setTimeout(function () { var c = b.querySelector('.wd2-hv'); if (c) hvidStart(c); }, 0); });
    }
    else if (w.t === 'explore') { b.innerHTML = '<div class="pt-xbtns">' + exploreHTML() + '</div>'; fillExplore(b); }
    else if (w.t === 'homes') {
      fill(b, Promise.all([d.homes, d.facts]), function (r) {
        var x = r[0], f = r[1], rows = homesRows(x);
        sub.textContent = ''; sub.style.display = 'none';
        var head = '<button type="button" class="pt-hbtn" data-open="homes"><span class="e" aria-hidden="true">🏡</span><span><b>Homes for sale</b><small>' + (rows.length ? 'Click to view · ' + rows.length + ' listings' : 'Click to view') + '</small></span></button>' +
          (window.parent !== window ? '' : '<div class="pt-row pt-oh-row"><button type="button" class="pt-btn pt-btn-sm pt-ohmap" data-open="homemap">Open-house map</button></div>');
        if (!rows.length) return head + '<p class="pt-empty">' + (x.guest ? 'No saved listings for this area yet.' : 'Market stats aren’t available for this area yet.') + '</p>';
        var by = {};
        rows.forEach(function (h) { var k = townOf(h); (by[k] = by[k] || []).push(h); });
        var towns = Object.keys(by).sort(function (a, c) { return by[c].length - by[a].length; }).slice(0, 10);
        var lo0 = pct(rows.map(function (h) { return h.price; }), 0.02), hi0 = pct(rows.map(function (h) { return h.price; }), 0.98);
        return head + towns.map(function (t) {
          var L = by[t], pr = L.map(function (h) { return h.price; }), m = median(pr), lo = Math.min.apply(null, pr), hi = Math.max.apply(null, pr);
          var ppsf = median(L.map(function (h) { return h.sqft ? h.price / h.sqft : null; })), days = median(L.map(function (h) { return h.days; }));
          var q1 = pct(pr, 0.25), q3 = pct(pr, 0.75), span = Math.max(1, hi0 - lo0);
          var x1 = Math.max(0, Math.min(100, (q1 - lo0) / span * 100)), x2 = Math.max(x1 + 3, Math.min(100, (q3 - lo0) / span * 100));
          // Dec 29: one slim row per town; the price range is in the hover text
          return '<div class="tn-row" title="' + esc(L.length + ' homes for sale in ' + t + '. Prices ' + (lo === hi ? money(lo) : money(lo) + ' to ' + money(hi))) + '">' +
            '<b class="tn-n">' + esc(t) + '</b><b class="tn-p">' + esc(money(m)) + '</b>' +
            '<span class="tn-m">' + esc([L.length + ' for sale', ppsf ? '$' + num(Math.round(ppsf)) + '/sq ft' : '', days != null ? Math.round(days) + ' days' : ''].filter(Boolean).join(' · ')) + '</span>' +
            '<span class="bar" aria-hidden="true"><i style="left:' + x1.toFixed(1) + '%;width:' + (x2 - x1).toFixed(1) + '%"></i></span></div>';
        }).join('') + '<p class="pt-small">Price: the median. Days: typical time on the market. Bar: the middle half of prices. Listings from RentCast' + (x.fetched_at ? ', updated ' + esc(ago(x.fetched_at)) : '') + '.</p>';
      });
    }
    else if (w.t === 'news') {
      var tabs = [['local', 'Local'], ['us', 'USA'], ['world', 'World']];

      var src = tabs.some(function (o) { return o[0] === w.src; }) ? w.src : 'local';
      sub.innerHTML = '<span class="pt-seg" role="group" aria-label="Which news">' + tabs.map(function (o) {
        return '<button type="button" data-src="' + o[0] + '" aria-pressed="' + (src === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</span>' + newsPubs();   // Dec 25: news-site links sit in the heading, after Local · USA · World
      var kick = src === 'local' ? '📍 Local news' : src === 'us' ? '🇺🇸 Top story · USA' : '🌍 Top story · World';
      var withSpot = function (fn) { return function (x) { var h = fn(x); setTimeout(function () { newsSpot(b, kick); }, 0); return h; }; };
      if (src === 'local') fill(b, d.news, withSpot(localNewsHTML));
      else { if (!d.stories[src]) d.stories[src] = topStories(src); fill(b, d.stories[src], withSpot(storiesHTML)); }
      function localNewsHTML(x) {
        // Dec 29: Nearby (the town, its county and around, closest and newest first) and the state; a quiet area is topped up with state stories
        var L = x.articles || [], loc = x.location || {}, st = L.filter(function (n) { return n.scope === 'state'; }), nr = L.filter(function (n) { return n.scope !== 'state'; });
        var sc = nr.length && st.length && loc.state_name ? [['near', 'Nearby'], ['state', loc.state_name]] : [];
        var on = sc.length && S.nwScope === 'state' ? 'state' : 'near';
        var a = (on === 'state' ? st : nr.length < 8 ? nr.concat(st) : nr).slice(0, 20);
        var chips = sc.length ? '<div class="nw-sc" role="group" aria-label="How close to home">' + sc.map(function (k) { return '<button type="button" data-nwsc="' + k[0] + '" aria-pressed="' + (k[0] === on) + '">' + esc(k[1]) + '</button>'; }).join('') + '</div>' : '';
        if (!a.length) return '<p class="pt-empty">No local stories found right now.</p>';
        return chips + '<p class="pt-small pt-news-where">' + esc(x.location ? 'Around ' + x.location.city + ', ' + x.location.state : '') + (x.outlets && x.outlets.length ? ' · ' + x.outlets.length + ' local newsroom' + (x.outlets.length === 1 ? '' : 's') : '') + (x.at ? ' · checked ' + esc(new Date(x.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })) : '') + '</p><ul class="pt-list">' + a.map(function (n) {
          var u = safeUrl(n.link);
          return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(n.title) + '</a>' : '<b>' + esc(n.title) + '</b>') + '<span class="meta">' + (n.area ? '📍 ' + esc(n.area) + ' · ' : '') + esc(n.source || '') + (n.published ? ' · ' + esc(ago(n.published)) : '') + '</span></li>';
        }).join('') + '</ul>';
      }
      b.onclick = function (e) { var k = e.target.closest && e.target.closest('[data-nwsc]'); if (!k) return; S.nwScope = k.getAttribute('data-nwsc'); fill(b, d.news, withSpot(localNewsHTML)); };
      // fresh stories every 15 minutes while the page stays open (not while someone is reading the panel)
      clearInterval(el.__nwT); el.__nwT = setInterval(function () {
        if (!el.isConnected) return clearInterval(el.__nwT);
        if (document.hidden || el.matches(':hover') || el.contains(document.activeElement) || S.data !== d) return;
        if (src === 'local') townNews(zip).then(function (x) { if (S.data === d && b.isConnected && (x.articles || []).length) { d.news = Promise.resolve(x); fill(b, d.news, withSpot(localNewsHTML)); } }).catch(function () { /* keep what's there */ });
        else topStories(src).then(function (x) { if (S.data === d && b.isConnected && (x.stories || []).length) { d.stories[src] = Promise.resolve(x); fill(b, d.stories[src], withSpot(storiesHTML)); } }).catch(function () { /* keep */ });
      }, 15 * 60e3);
    }
    else if (w.t === 'events') fill(b, d.events, function (x) {
      var e = (x.events || []).slice(0, 7);
      if (!e.length) return '<p class="pt-empty">No upcoming events are listed for ' + esc((x.places || [])[0] || 'this area') + ' yet.</p>';
      return '<ul class="pt-list">' + e.map(function (v) {
        var u = safeUrl(v.link), when = v.start ? new Date(v.start + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : (v.when || '');
        return '<li>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(v.title) + '</a>' : '<b>' + esc(v.title) + '</b>') + '<span class="meta">' + esc([when, v.venue].filter(Boolean).join(' · ')) + '</span></li>';
      }).join('') + '</ul>';
    });
    else if (w.t === 'map') {
      b.innerHTML = '<iframe title="Map around ZIP ' + esc(zip) + '" loading="lazy" src="/assets/mlc/map3d.html?mode=2d&zip=' + encodeURIComponent(zip) + '&lens=own&zoom=outside&v=' + encodeURIComponent(VER) + '"></iframe>';
    }
    else if (w.t === 'facts') fill(b, d.facts, function (f) {
      if (!f) return '<p class="pt-empty">No figures for this ZIP code.</p>';
      sub.textContent = 'ZIP ' + zip;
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
        }).join('') + '</ul>' : '<p class="pt-empty">No links yet. ' + (canEdit() ? 'Use ' + (S.mode === 'zip' ? '“Customize the layout of your page”' : '“Edit page”') + ' to add your favorite sites.' : '') + '</p>';
      }
    }
    else if (w.t === 'note') {
      if (S.editing) b.innerHTML = '<label class="pt-small" for="note-' + el.dataset.i + '">Note text (up to 500 characters)</label><textarea id="note-' + el.dataset.i + '" data-note maxlength="500">' + esc(w.text || '') + '</textarea>';
      else b.innerHTML = w.text ? '<p class="note-text">' + esc(w.text) + '</p>' : '<p class="pt-empty">Empty note.</p>';
    }
  }

  function canEdit() { return S.mode === 'zip' || !!S.key; }
  function list() { return ALONE ? DEFAULT : S.editing ? S.draft.widgets : S.widgets; }

  function renderGrid() {
    var g = $('#pt-grid'), L = list();
    document.body.classList.toggle('editing', S.editing);
    var html = '';
    for (var i = 0; i < L.length; i++) {
      if (!S.editing && (L[i].t === 'links' || L[i].t === 'alerts')) continue;   // shown in the top area instead
      html += renderWidget(L[i], i);
    }
    g.innerHTML = L.length ? html : '<p class="pt-empty">No widgets yet.' + (canEdit() ? ' Add some from the list above.' : '') + '</p>';
    g.querySelectorAll('.pt-w').forEach(function (el) { bodyFor(L[+el.dataset.i], el); });
    renderTray();
    stackWeatherNews();
    evenBottoms(); onlyShow();
  }
  // Stretch the last card in each column so every column ends on the same line
  // (not the Markets / things-to-do buttons: they keep their size and leave a gap below)
  // Jan 1: Sports, in Games' old spot; Games sits under it, beside Today's wellness
  function sportsPanel(g) {
    var gm = g.querySelector('.pt-w.games'), wl = g.querySelector('.pt-w.wellness'), s = g.querySelector('.pt-sports');
    if (wl) { wl.style.gridColumn = ''; wl.style.gridRow = 'span ' + W.wellness.rows; }
    if (!gm || ALONE || S.editing) { if (s) s.hidden = true; return; }
    if (!s) {
      s = document.createElement('section'); s.className = 'pt-sports'; s.setAttribute('aria-label', 'Sports');
      s.innerHTML = '<div class="bd-h"><span class="bd-ico" aria-hidden="true">🏆</span><div class="bd-ht"><h2>Sports</h2></div><button type="button" class="spx-open" aria-label="Open Sports bigger">⤢ Open</button></div><div class="spx-box"></div>'; gm.before(s);
      var go = function () { dayPanel.x = dayPanel.x || dayTools(); window.MLCSports.show(s, dayPanel.x); };
      if (window.MLCSports) go(); else {
        if (!sportsPanel.on) { sportsPanel.on = 1; var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = '/assets/mlc/sports.css?v=20270102a'; document.head.appendChild(c); var j = document.createElement('script'); j.src = '/assets/mlc/sports.js?v=20270101c'; document.head.appendChild(j); sportsPanel.js = j; }
        sportsPanel.js.addEventListener('load', function () { if (s.isConnected) go(); });
      }
    }
    s.hidden = false; s.style.gridColumn = ''; s.style.gridRow = 'span ' + W.games.rows; s.style.order = '';
  }
  // Dec 21: Weather stacks on top of News in one column (the column after Open houses)
  function stackWeatherNews() {
    var g = $('#pt-grid'); if (!g) return;
    sportsPanel(g);
    var wx = g.querySelector('.pt-w.weather'), nw = g.querySelector('.pt-w.news');
    [wx, nw, g.querySelector('.pt-w.homes'), g.querySelector('.pt-w.markets')].forEach(function (e) { if (e) e.style.gridColumn = ''; });
    g.style.gridTemplateColumns = '';
    var cols = (getComputedStyle(g).gridTemplateColumns || '').split(' ').filter(Boolean).length;
    if (ALONE) cols = 4;
    if (!wx || !nw || cols < 2 || S.editing) return;
    // with Weather and News sharing a column, wide screens can have a column left empty: use fewer, wider columns then
    var cards = g.querySelectorAll('.pt-w:not(.wellness):not(.video):not(.health):not(.laws):not(.cams)').length, need = cards - 1;
    if (need >= 2 && need < cols) { g.style.gridTemplateColumns = 'repeat(' + need + ', minmax(0, 1fr))'; cols = need; }
    var col = Math.min(cols, 1 + Math.round((wx.getBoundingClientRect().left - g.getBoundingClientRect().left) / ((g.clientWidth + 16) / cols)));
    wx.style.gridColumn = nw.style.gridColumn = String(col);
    // Dec 25: the spot beside Weather is kept empty for now (cost and other bill details will go there); News spans under both
    var sp = g.querySelector('.pt-spot'), lw = g.querySelector('.pt-w.laws');
    if (lw) lw.style.gridColumn = '';
    g.classList.remove('lw4');
    if (g.clientWidth >= 1000 || ALONE) {
      if (!sp) { sp = document.createElement('section'); sp.className = 'pt-spot'; sp.setAttribute('aria-label', 'Bill details'); sp.innerHTML = billShell(); wx.after(sp); billCount(); billTabs(); if (S.billHTML) sp.querySelector('.bd-b').innerHTML = S.billHTML; else if (S.billFirst) setTimeout(function () { showBill(S.billSel || S.billFirst, false); }, 0); }
      if (!S.topSpan) S.topSpan = wx.dataset.rows || (wx.style.gridRow.match(/(\d+)\s*$/) || [0, 6])[1];
      sp.hidden = false; sp.style.gridRow = 'span ' + S.topSpan;
      g.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))'; g.classList.add('lw4');
      // Dec 25: top row = Your pocket · Politics · Weather · Around town; Open houses moves under Your pocket
      var pk = g.querySelector('.pt-pocket');
      if (!pk) { pk = document.createElement('section'); pk.className = 'pt-pocket pt-cook'; pk.setAttribute('aria-label', 'Cooking videos'); pk.innerHTML = cookShell(); sp.after(pk); cookStart(pk); }   // Dec 25: Cooking videos
      var span = +S.topSpan + 3;   // Dec 25: top row three rows taller
      pk.hidden = false; sp.style.gridRow = pk.style.gridRow = '1 / span ' + span;
      var hm = g.querySelector('.pt-w.homes'), mk = g.querySelector('.pt-w.markets');
      // Dec 25: Around town moves under the top row (it ends where it used to); a blank panel holds the top-right spot
      if (mk && !mk.dataset.base) mk.dataset.base = mk.dataset.rows || (mk.style.gridRow.match(/(\d+)\s*$/) || [0, 15])[1];
      if (mk) mk.dataset.rows = Math.max(6, +mk.dataset.base + 3 - span);
      var bl = g.querySelector('.pt-tr');
      if (!bl) { bl = document.createElement('section'); bl.className = 'pt-blank pt-tr'; bl.setAttribute('aria-hidden', 'true'); pk.after(bl); }   // Dec 25: blank for the next idea (recipes moved into Cooking videos)
      bl.hidden = false; bl.style.gridColumn = '4'; bl.style.gridRow = '1 / span ' + span; dayPanel(bl);   // Dec 26: kept empty for the next idea (Health videos moved into Today's wellness)
      // Dec 25 (later): a second row under the top row: three blank panels (next ideas) and Did you know; everything else starts below it
      // Dec 26: Politics spans the first three top spots; the second row is Cooking · Health & Fitness · Weather · Did you know (same height as before)
      var R2 = span, top2 = span + R2 + 1, dy = g.querySelector('.pt-w.dyk');
      [].forEach.call(g.querySelectorAll('.pt-r2'), function (b) { b.hidden = true; });
      pk.style.gridRow = (span + 1) + ' / span ' + R2;
      var yp = g.querySelector('.pt-y27p');   // Dec 26: New laws in 2027 gets the third top spot
      if (!yp) { yp = document.createElement('section'); yp.className = 'pt-y27p'; yp.setAttribute('aria-label', 'New laws in 2027'); yp.innerHTML = law27Shell(); sp.after(yp); law27Show(yp); }
      yp.hidden = false; yp.style.gridColumn = '3'; yp.style.gridRow = '1 / span ' + span;
      // Dec 26: Did you know moved to the bottom row (Quiz's old spot); a "Your money" panel holds this spot for the next idea
      if (dy) { dy.style.gridColumn = ''; dy.style.gridRow = 'span 9'; }
      var mo = g.querySelector('.pt-money');
      if (!mo) { mo = document.createElement('section'); mo.className = 'pt-money'; mo.setAttribute('aria-label', 'Your money'); mo.innerHTML = '<div class="bd-h"><span class="bd-ico mo-ico" aria-hidden="true">\ud83d\udcb0</span><div class="bd-ht"><h2>Your money</h2></div></div><div class="mo-b"></div>'; pk.after(mo); moneyPanel(mo); }   // Dec 26: markets
      mo.hidden = false; mo.style.gridColumn = '4'; mo.style.gridRow = (span + 1) + ' / span ' + R2;
      S.top2 = top2;
      [[mk, top2], [hm, top2], [nw, span + 1]].forEach(function (a) { var e = a[0]; if (e) { e.dataset.top = String(a[1]); rowSpan(e, e.dataset.rows || (e.style.gridRow.match(/(\d+)\s*$/) || [0, 8])[1]); } });
      // Dec 26: Around town is now just Quirky culture, so it sits above Open houses (column 1); the line it used to set is kept in data-vend
      if (mk) { mk.dataset.vend = String(top2 + (+mk.dataset.rows || 8)); mk.dataset.rows = '3'; rowSpan(mk, 3); }   // Dec 26: just tall enough for its one button
      // Dec 26 (later): Around town is hidden (code kept); Games takes its spot above Open houses and a blank panel holds Games' old bottom-row spot
      var gm = g.querySelector('.pt-w.games'), gb = g.querySelector('.pt-gblank');
      if (gm) {
        if (!gm.dataset.grows) gm.dataset.grows = (gm.style.gridRow.match(/(\d+)\s*$/) || [0, 9])[1];
        if (!gb) { gb = document.createElement('section'); gb.className = 'pt-gblank pt-otdp'; gb.setAttribute('aria-label', 'This day in history');   // Dec 26: This day in history moved here from Did you know (for now)
          gb.innerHTML = '<div class="pt-w-h"><span class="pt-w-ico" aria-hidden="true">\ud83d\udcc5</span><h2>This day in history</h2><span class="pt-w-sub">' + esc(new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })) + '</span></div><div class="pt-w-b"></div>'; gm.after(gb); }
        gb.hidden = false; gb.style.gridColumn = ''; gb.style.gridRow = 'span ' + gm.dataset.grows;
        gm.style.gridColumn = '1'; gm.style.gridRow = top2 + ' / span ' + gm.dataset.grows;
      }
      otdMove();
      if (mk) mk.dataset.up = gm ? gm.dataset.grows : '0';
      var b3 = g.querySelector('.pt-r3');
      if (!b3) { b3 = document.createElement('section'); b3.className = 'pt-r3 pt-movies'; b3.setAttribute('aria-label', 'Movies and Shows'); b3.innerHTML = '<div class="bd-h"><span class="bd-ico mv-ico" aria-hidden="true">\ud83c\udfac</span><div class="bd-ht"><h2>Movies and Shows</h2></div></div><div class="mo-b"></div>'; bl.after(b3); moviesPanel(b3); }   // Dec 26: movies, live shows and streaming
      b3.hidden = false; b3.style.gridColumn = '4'; b3.style.gridRow = top2 + ' / span ' + Math.max(4, (mk ? +mk.dataset.vend : top2 + 8) - top2);
      // Dec 25: Health videos take Weather's top-row spot; Weather sits left of Local video (CSS order puts it just before Video)
      var he = g.querySelector('.pt-w.health'), vd = g.querySelector('.pt-w.video');
      // Dec 29: News TV takes the left third of Local video's row
      var nt = g.querySelector('.pt-ntv');
      if (vd) {
        if (!nt) { nt = document.createElement('section'); nt.className = 'pt-ntv'; nt.setAttribute('aria-label', 'News TV'); vd.before(nt); newsTvPanel(nt); }
        nt.hidden = false; nt.style.gridColumn = '2'; nt.style.gridRow = 'span ' + (vd.dataset.rows || (vd.style.gridRow.match(/(\d+)\s*$/) || [0, 9])[1]); vd.style.gridColumn = '3 / -1';
      }
      if (he && vd) {
        if (!he.dataset.hrows) he.dataset.hrows = (he.style.gridRow.match(/(\d+)\s*$/) || [0, 9])[1];
        he.style.gridColumn = '2'; he.style.gridRow = top2 + ' / span ' + R2;   // Dec 29: News took this row; Health & Fitness and Weather sit under it
        delete wx.dataset.top; wx.dataset.rows = he.dataset.hrows; rowSpan(wx, he.dataset.hrows); wx.style.gridColumn = '1';
        [].forEach.call(g.children, function (c, i) { c.style.order = String(i * 2); });
        wx.style.order = String(+vd.style.order - 1); g.classList.add('wxlow');
      } else { wx.dataset.top = '1'; rowSpan(wx, wx.dataset.rows); wx.style.gridColumn = '3'; }
      pk.style.gridColumn = '1'; sp.style.gridColumn = '1 / span 2'; if (hm) hm.style.gridColumn = '1'; nw.style.gridColumn = '2 / span 2'; if (mk) mk.style.gridColumn = '1';
      // Dec 29: News TV and Cooking trade places: News TV beside News, Cooking beside Local video
      if (nt && vd) { pk.style.gridColumn = '2'; pk.style.gridRow = nt.style.gridRow; pk.style.order = nt.style.order; nt.style.gridColumn = '1'; nt.style.gridRow = (span + 1) + ' / span ' + R2; }
    } else { var he2 = g.querySelector('.pt-w.health'); if (he2 && he2.dataset.hrows) { he2.style.gridColumn = ''; he2.style.gridRow = 'span ' + he2.dataset.hrows; }
      var mk3 = g.querySelector('.pt-w.markets'); if (mk3 && mk3.dataset.base) { mk3.dataset.rows = mk3.dataset.base; delete mk3.dataset.base; delete mk3.dataset.vend; }
      var b4 = g.querySelector('.pt-r3'); if (b4) b4.hidden = true;
      var gb2 = g.querySelector('.pt-gblank'); if (gb2) gb2.hidden = true;
      otdMove();
      var gm2 = g.querySelector('.pt-w.games'); if (gm2 && gm2.dataset.grows) { gm2.style.gridColumn = ''; gm2.style.gridRow = 'span ' + gm2.dataset.grows; }
      var bl2 = g.querySelector('.pt-tr'); if (bl2) bl2.hidden = true;
      [].forEach.call(g.querySelectorAll('.pt-r2'), function (b) { b.hidden = true; }); S.top2 = 0;
      var yp2 = g.querySelector('.pt-y27p'); if (yp2) yp2.hidden = true;
      var mo2 = g.querySelector('.pt-money'); if (mo2) mo2.hidden = true;
      var nt2 = g.querySelector('.pt-ntv'), vd2 = g.querySelector('.pt-w.video'); if (nt2) nt2.hidden = true; if (vd2) vd2.style.gridColumn = '';
      var dy2 = g.querySelector('.pt-w.dyk'); if (dy2) { dy2.style.gridColumn = ''; dy2.style.gridRow = 'span 9'; }
      if (g.classList.contains('wxlow')) { g.classList.remove('wxlow'); [].forEach.call(g.children, function (c) { c.style.order = ''; }); if (S.topSpan) { wx.dataset.rows = S.topSpan; rowSpan(wx, S.topSpan); } }
      [wx, nw, g.querySelector('.pt-w.markets'), g.querySelector('.pt-w.homes')].forEach(function (e) { if (e && e.dataset.top) { delete e.dataset.top; rowSpan(e, e.dataset.rows || 8); } }); if (sp) sp.hidden = true; var pk2 = g.querySelector('.pt-pocket'); if (pk2) pk2.hidden = true; }
  }
  addEventListener('resize', function () { clearTimeout(stackWeatherNews.t); stackWeatherNews.t = setTimeout(function () { stackWeatherNews(); evenBottoms(); }, 150); });
  // cards pinned to the top row keep starting at row 1 when their height changes
  function rowSpan(el, n) { el.style.gridRow = (el.dataset.top ? el.dataset.top + ' / ' : '') + 'span ' + n; }
  // Dec 25: Weather (beside Local video) is three rows shorter; Open houses above it takes those rows
  function wxLowPlace(g) {
    var mk = g.querySelector('.pt-w.markets'), hm = g.querySelector('.pt-w.homes'), wx = g.querySelector('.pt-w.weather'), he = g.querySelector('.pt-w.health');
    if (!g.classList.contains('wxlow') || !mk || !hm || !wx) return;
    var span = +S.topSpan + 3, V = mk.dataset.vend ? +mk.dataset.vend : (+mk.dataset.top || 1) + (+mk.dataset.rows || 8), hr = +((he && he.dataset.hrows) || 9);
    var mkUp = mk.dataset.vend ? (mk.dataset.up != null ? +mk.dataset.up : (+mk.dataset.rows || 3)) : 0;   // Dec 26: rows Around town takes above Open houses
    // Dec 25: Weather on top (under the top row), Open houses below it, down to the bottom of Local video
    var wr = Math.max(4, hr - 4), end = V + hr;
    var t2 = S.top2 || span + 1;
    if (S.top2) {                   // Dec 25: Weather sits in the second row, second from the right; Open houses takes its old spot
      // Dec 29: News in the second row, Health & Fitness and Weather side by side under it
      var nw = g.querySelector('.pt-w.news'), low = Math.max(4, V - t2);
      if (nw) nw.style.gridRow = (span + 1) + ' / span ' + (t2 - span - 1);
      wx.style.gridColumn = '3'; wx.style.gridRow = t2 + ' / span ' + low; if (he) he.style.gridRow = t2 + ' / span ' + low;
      // Dec 31: Open houses on top, Games under it (they traded places; each keeps its size)
      var gmS = g.querySelector('.pt-w.games'), hmR = Math.max(4, end - t2 - mkUp);
      hm.style.gridRow = t2 + ' / span ' + hmR;
      if (gmS && mkUp) gmS.style.gridRow = (t2 + hmR) + ' / span ' + mkUp;
      // Jan 1: Sports takes that spot; Games moves one row down, beside a narrower Today's wellness
      var spo = g.querySelector('.pt-sports'), wl = g.querySelector('.pt-w.wellness');
      if (gmS && mkUp && spo && !spo.hidden && wl) {
        spo.style.gridColumn = '1'; spo.style.gridRow = gmS.style.gridRow;
        var r5 = t2 + hmR + mkUp, h5 = W.wellness.rows; gmS.style.gridRow = r5 + ' / span ' + h5; wl.style.gridColumn = '2 / -1'; wl.style.gridRow = r5 + ' / span ' + h5;
      }
      return;
    }
    wx.style.gridRow = t2 + ' / span ' + wr;
    hm.style.gridRow = (t2 + wr) + ' / span ' + Math.max(4, end - (t2 + wr));
  }
  function evenBottoms() {
    var g = $('#pt-grid'); if (!g) return;
    var cards = [].slice.call(g.querySelectorAll('.pt-w:not(.wellness):not(.video):not(.health):not(.laws):not(.cams):not(.comics):not(.dyk):not(.games):not(.quiz)'));
    if (g.classList.contains('wxlow')) cards = cards.filter(function (el) { return !el.classList.contains('weather'); });   // Weather sits beside Local video then
    cards.forEach(function (el) { if (el.dataset.rows) rowSpan(el, el.dataset.rows); else el.dataset.rows = (el.style.gridRow.match(/(\d+)\s*$/) || [0, 8])[1]; });
    if (S.editing || innerWidth <= 760 || cards.length < 2) return;
    var cols = {}, maxB = 0;
    cards.forEach(function (el) {
      var r = el.getBoundingClientRect(), k = Math.round(r.left);
      if (!cols[k] || r.bottom > cols[k].b) cols[k] = { el: el, b: r.bottom };
      if (r.bottom > maxB) maxB = r.bottom;
    });
    // Dec 23: Around town sets the line: every other column ends exactly where it ends (longer lists scroll inside)
    var mk = g.querySelector('.pt-w.markets'), mr = mk && mk.getBoundingClientRect();
    if (mk && mk.dataset.vend) {   // Dec 26: Around town sits above Open houses; columns still end on its old line
      Object.keys(cols).forEach(function (k) {
        var c = cols[k]; if (c.el === mk || /\b(explore|weather|homes|news)\b/.test(c.el.className) || !c.el.dataset.top) return;
        rowSpan(c.el, Math.max(4, +mk.dataset.vend - +c.el.dataset.top));
      });
      wxLowPlace(g);
      return;
    }
    if (mk && mr.height) {
      Object.keys(cols).forEach(function (k) {
        var c = cols[k]; if (c.el === mk || c.el.classList.contains('explore') || (g.classList.contains('lw4') && c.el.classList.contains('weather')) || (g.classList.contains('wxlow') && c.el.classList.contains('homes'))) return;
        var d = Math.round((mr.bottom - c.b) / 40);
        if (d) rowSpan(c.el, Math.max(4, +c.el.dataset.rows + d));
      });
      wxLowPlace(g);
      return;
    }
    Object.keys(cols).forEach(function (k) {
      var c = cols[k], add = Math.round((maxB - c.b) / 40);
      if (add > 0 && !c.el.classList.contains('explore')) rowSpan(c.el, +c.el.dataset.rows + add);
    });
  }
  addEventListener('resize', function () { clearTimeout(evenBottoms.t); evenBottoms.t = setTimeout(evenBottoms, 150); });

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
  // Top box: click to drop down your bookmarks; drag a link onto it to add one
  function validLinks() { return (S.links || []).filter(function (l) { return l.label && safeUrl(l.url); }); }
  function heroLinks() {
    if (S.editing) return '';
    var n = validLinks().length; if (!canEdit() && !n) return '';
    var label = canEdit() ? (n ? 'Add or edit your personal bookmarks' : 'Add your personal bookmarks') : 'Bookmarks';
    return '<button type="button" class="pt-links empty pt-links-btn" data-bm-open aria-expanded="false" aria-controls="pt-bm-pop"' + (canEdit() ? ' title="Click to see your bookmarks, or drop a link here to add it"' : '') + '>' +
      '<span class="pt-links-h"><span class="i" aria-hidden="true">' + svg(I.links) + '</span><span class="pt-bm-t"><b>' + label + (canEdit() ? ' <small>even drag &amp; drop</small>' : '') + '</b></span></span>' +
      '<span class="pt-links-row">' + (n ? '<span class="pt-bm-n">' + n + '</span>' : '') + '<span class="pt-chip-add pt-plus" aria-hidden="true"><span class="p">' + (n ? '▾' : '+') + '</span></span></span></button>';
  }
  // The links themselves: their own full-width row under the top area
  function linksBar() {
    if (S.editing) return '';
    var L = (S.links || []).filter(function (l) { return l.label && safeUrl(l.url); });
    if (!L.length) return '';
    return '<nav class="pt-linkbar" aria-label="My links"><span class="pt-linkbar-h">' + svg(I.links) + 'My links</span>' + L.map(function (l) {
      var u = safeUrl(l.url), host = u.replace(/^https:\/\//, '').split('/')[0].replace(/^www\./, '');
      return '<a class="pt-lchip" href="' + esc(u) + '" target="_blank" rel="noopener nofollow ugc" title="' + esc(host) + '">' +
        '<img src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64" width="20" height="20" alt="" loading="lazy" referrerpolicy="no-referrer"><span>' + esc(l.label) + '</span></a>';
    }).join('') + '</nav>';
  }


  function renderHero() {
    var h = $('#pt-hero'), place = S.place || '';
    if (S.mode === 'zip') {
      document.title = (place ? place + ' ' + S.zip : 'ZIP ' + S.zip) + ': local news, weather, events and map | My Local Circle';
      var md = document.querySelector('meta[name=description]'); if (md && place) md.content = place + ' ' + S.zip + ' on one free page with no ads: local news, weather, alerts, events, open houses, recipes, games and a live map.';
      var intro = '<div class="pt-intro"><h1>' + esc(place ? place + ' ' + S.zip : 'ZIP ' + S.zip) + '</h1>' +
        kickHTML() + '</div>';
      if (!S.editing) intro = intro.replace(/<\/div>$/, '<div class="pt-intro-btns">' + trafficBtn() + '</div></div>');
      if (S.editing) { h.innerHTML = intro + '<div class="pt-actions"><button type="button" class="pt-btn" data-reset>Reset to default</button><button type="button" class="pt-btn pt-btn-main" data-done>Done</button></div>'; return; }
      h.innerHTML = intro + '<div class="pt-mid"><div class="pt-mid-r r1">' + heroLinks() + '<button type="button" class="pt-claimbox" data-claim aria-label="Claim your own page"><span class="i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/><path d="m9.5 15 1.8 1.8L15 13"/></svg></span>' +
        '<span class="pt-cl-rot" aria-hidden="true"><b class="on">Your own page</b><b></b></span><span class="pt-sr">Your own page, like liam.mylocalcircle.us</span><span class="go pt-plus2" aria-hidden="true"><span class="p">+</span></span></button></div>' +
        '<div class="pt-mid-r r2"><span class="pt-r2a"><button type="button" class="pt-discover2" data-discover aria-haspopup="dialog"><span class="dz-i dz-flag" aria-hidden="true"><span class="pole"></span><span class="fl"><i style="--k:0"></i><i style="--k:1"></i><i style="--k:2"></i><i style="--k:3"></i><i style="--k:4"></i><i style="--k:5"></i><i style="--k:6"></i><i style="--k:7"></i></span></span><span class="dz-t"><b>Discover other places in USA</b><small><em>ZIP</em><em>Town</em><em>State</em></small></span><span class="dz-go" aria-hidden="true">→</span></button></span>' + newBox() + '</div>' +
        '<div class="pt-mid-r r2 r3"><span class="pt-r2a"><button type="button" class="pt-move2" data-edit><span class="mv-i" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="4.5" rx="1.5"/><rect x="13.5" y="11" width="7" height="9.5" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/></svg></span><span class="mv-t"><b>Customize the layout of your page</b><small>Move, add or remove panels</small></span></button></span>' + soonBtn() + '</div></div>';
      fillTraffic(); tickStart();
      renderDock();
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
    h.innerHTML = '<div class="pt-intro"><p class="pt-eyebrow">' + esc(addr) + (place ? ' · ' + esc(place) : '') + '</p><h1>' + esc(p.title || '@' + S.name) + '</h1>' +
      (p.about ? '<p class="pt-about">' + esc(p.about) + '</p>' : '') + '</div>' +
      '<div class="pt-mid"><div class="pt-mid-r r1">' + heroLinks() + (S.key ? '<button type="button" class="pt-btn pt-btn-main pt-claim" data-edit>Edit page</button>' : '<a class="pt-btn pt-btn-gold pt-claim" href="' + esc(HOME + '/' + p.zip) + '#claim">Make your own</a>') + '</div>' +
      '<div class="pt-mid-r r2"><span class="pt-r2a"><button type="button" class="pt-btn" data-share>Share</button></span>' + trafficBtn() + '</div></div>' +
      '' + (S.key ? '<div class="pt-owner"><b>You can edit this page on this device.</b><button type="button" class="pt-btn pt-btn-sm" data-copykey>Copy my edit link</button>' +
        '<button type="button" class="pt-btn pt-btn-sm" data-forget>Forget on this device</button><button type="button" class="pt-btn pt-btn-sm pt-btn-danger" data-delete>Delete page</button></div>' : '');
    fillTraffic();
  }
  // ---------- Public safety alerts button (under Your own page) ----------
  // Live alerts (911 orders, police, fire, quakes, AMBER, weather) + the city's police calls where published.
  // Re-checked every 5 minutes while the page is open; a new alert flashes the button and shows a toast.
  function policeBtn() {
    return '<button type="button" class="pt-pol" data-police aria-haspopup="dialog"><span class="pt-pol-i" aria-hidden="true">🚨</span>' +
      '<span class="pt-pol-t"><b>Public safety alerts</b><small data-pol-sub>Checking…</small></span><span class="pt-pol-n" hidden></span></button>';
  }
  function policeData() {
    return S.data.facts.then(function (f) {
      if (f && f.name === 'San Jose' && f.state === 'CA') { if (!S.data.police) S.data.police = getJSON('/api/mlc-police?city=san-jose'); return S.data.police; }
      return { supported: false, city: f ? f.name : '' };
    });
  }
  function safetyCount(x) {
    var urgent = x.e911.length + x.police.length + x.amber.length + x.fire.filter(function (f) { return f.mi == null || f.mi <= 25; }).length + x.quakes.filter(function (q) { return q.mag >= 4.5; }).length;
    return { n: x.e911.length + x.police.length + x.fire.length + x.quakes.length + x.amber.length + x.weather.length, urgent: urgent };
  }
  function safetyKeys(x) {
    return [].concat(x.e911, x.police, x.fire, x.amber, x.weather).map(function (a) { return a.id || a.title + '|' + (a.headline || ''); })
      .concat(x.quakes.map(function (q) { return 'q' + (q.id || q.time); }));
  }
  function fillPolice() {
    var b = document.querySelector('[data-police]'); if (!b || !S.data || !S.data.alerts) return;
    Promise.all([emergencyData(), policeData().catch(function () { return null; })]).then(function (r) {
      var x = r[0], pc = r[1], c = safetyCount(x), sub = b.querySelector('[data-pol-sub]'), n = b.querySelector('.pt-pol-n');
      var keys = safetyKeys(x), seen = S.safetySeen;
      var fresh = seen ? keys.filter(function (k) { return seen.indexOf(k) < 0; }) : [];
      S.safetySeen = keys; S.safetyAt = Date.now();
      n.hidden = !c.n; n.textContent = c.n + ' active'; n.classList.toggle('hot', c.urgent > 0);
      b.classList.toggle('hot', c.urgent > 0);
      sub.textContent = c.n ? (c.urgent ? c.urgent + ' urgent · ' : '') + 'checked ' + (x.at ? ago(x.at) : 'just now')
        : 'All clear' + (pc && pc.supported && pc.total ? ' · ' + num(pc.total) + ' police calls ' + new Date(pc.day + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ' · watching for alerts');
      b.setAttribute('aria-label', 'Public safety alerts: ' + (c.n ? c.n + ' active' : 'all clear'));
      if (fresh.length) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); toast('🚨 New public safety alert' + (fresh.length > 1 ? 's' : '') + ' near you. Tap Public safety alerts to see.'); }
    }).catch(function () {});
  }
  function watchSafety() {
    if (S.safetyTimer) return;
    S.safetyTimer = setInterval(function () {
      if (document.hidden || !S.data || !S.zip) return;
      S.data.alerts = getJSON('/api/mlc-alerts?zip=' + S.zip + '&f=2');
      S.data.county = getJSON('/api/mlc-alerts?scope=county&zip=' + S.zip + '&f=2');
      fillPolice();
    }, 5 * 60 * 1000);
  }
  // ---------- Dec 24: Health videos, animations and charts flip through in a box at the end of Today's wellness ----------
  // Videos/animations: health organizations' public YouTube feeds (health-videos function); they play in YouTube's own player.
  // Charts: Our World in Data (CC BY 4.0), shown as their published chart images for the U.S.
  // Dec 26: about 45 Our World in Data charts (US figures, CC BY); 10 different ones are picked at random each visit
  var WDM_CHARTS_ALL = [
    ['life-expectancy', 'Life expectancy at birth'], ['share-of-adults-defined-as-obese', 'Share of adults with obesity'], ['share-of-adults-who-are-overweight', 'Share of adults who are overweight'],
    ['diabetes-prevalence', 'Diabetes among adults'], ['reported-cases-of-measles', 'Reported measles cases'], ['measles-cases-and-death', 'Measles cases and deaths'],
    ['share-of-adults-who-smoke', 'Share of adults who smoke'], ['share-of-deaths-from-major-causes', 'Leading causes of death'], ['share-of-deaths-by-cause', 'What people die from'],
    ['annual-number-of-deaths-by-cause', 'Deaths by cause each year'], ['total-alcohol-consumption-per-capita-litres-of-pure-alcohol', 'Alcohol use per person'],
    ['rate-of-premature-deaths-due-to-alcohol', 'Early deaths due to alcohol'], ['cancer-death-rates-by-age', 'Cancer death rates by age'], ['cancer-death-rates', 'Cancer death rates'],
    ['drug-overdose-death-rates', 'Drug overdose death rates'], ['child-mortality', 'Child mortality'], ['infant-mortality', 'Infant mortality'], ['maternal-mortality', 'Maternal mortality'],
    ['share-with-anxiety-disorders', 'Share of people with anxiety disorders'], ['suicide-death-rates', 'Suicide death rates'], ['hiv-death-rates', 'HIV/AIDS death rates'],
    ['death-rates-from-air-pollution', 'Deaths from air pollution'], ['death-rate-from-air-pollution-per-100000', 'Air pollution death rate'], ['dementia-death-rates', 'Dementia death rates'],
    ['stroke-death-rates', 'Stroke death rates'], ['death-rates-road-incidents', 'Road accident death rates'], ['tuberculosis-death-rates', 'Tuberculosis death rates'],
    ['physicians-per-1000-people', 'Doctors per 1,000 people'], ['nurses-and-midwives-per-1000-people', 'Nurses and midwives per 1,000 people'], ['hospital-beds-per-1000-people', 'Hospital beds per 1,000 people'],
    ['total-healthcare-expenditure-gdp', 'Health spending as a share of the economy'], ['annual-healthcare-expenditure-per-capita', 'Health spending per person'],
    ['life-expectancy-vs-healthcare-expenditure', 'Life expectancy vs. health spending'], ['healthy-life-expectancy-and-years-lived-with-disability', 'Healthy years vs. years with illness'],
    ['daily-per-capita-caloric-supply', 'Calories available per person'], ['daily-caloric-supply-derived-from-carbohydrates-protein-and-fat', 'Where our calories come from'],
    ['meat-supply-per-person', 'Meat eaten per person'], ['fruit-consumption-per-capita', 'Fruit eaten per person'], ['vegetable-consumption-per-capita', 'Vegetables eaten per person'],
    ['obesity-in-men-vs-obesity-in-women', 'Obesity in men vs. women'], ['median-age', 'Median age of the population']
  ];
  var WDM_CHARTS = WDM_CHARTS_ALL.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 10);
  // Public-domain health videos (CDC, NIH) hosted by Wikimedia Commons, played in the site's own video player (no YouTube)
  var WDM_PD = ['Clean Hands Help Prevent the Flu.webm', 'Cover Your Coughs and Sneezes - Penguin.webm', 'Warning Signs- Seasonal Flu.webm', 'Happy Handwashing Song.webm',
    'Is the Flu Vaccine safe.webm', 'What You Need To Know About Handwashing.webm', 'Don\'t Get, Don\'t Spread- Seasonal Flu.webm', '1918 Flu Pandemic.webm', 'Why Teens are Attracted to Vaping.webm'];
  function wdPdList() {
    var u = 'https://commons.wikimedia.org/w/api.php?action=query&prop=videoinfo&viprop=url|derivatives|extmetadata&viurlwidth=480&viextmetadatafilter=Artist&format=json&origin=*&titles=' +
      encodeURIComponent(WDM_PD.map(function (t) { return 'File:' + t; }).join('|'));
    return getJSON(u).then(function (j) {
      var pages = j && j.query && j.query.pages || {}, by = {};
      Object.keys(pages).forEach(function (k) {
        var p = pages[k], v = p.videoinfo && p.videoinfo[0]; if (!v || !/^https:\/\/upload\.wikimedia\.org\//.test(v.url || '')) return;
        var d = v.derivatives || [], webm = d.filter(function (x) { return /webm/.test(x.type) && x.height <= 480; }).sort(function (a, b) { return b.height - a.height; })[0],
          mp4 = d.filter(function (x) { return /quicktime|mp4/.test(x.type); })[0];
        var who = String((v.extmetadata && v.extmetadata.Artist && v.extmetadata.Artist.value) || '').replace(/<[^>]+>/g, '').trim();
        by[p.title.slice(5)] = { title: p.title.slice(5).replace(/\.webm$/i, '').replace(/- /g, ': '), by: /National Institute/.test(who) ? 'NIH' : 'CDC', poster: v.thumburl,
          webm: webm && webm.src || v.url, mp4: mp4 && mp4.src, page: v.descriptionurl };
      });
      return WDM_PD.map(function (t) { return by[t]; }).filter(function (x) { return x && /^https:\/\/upload\.wikimedia\.org\//.test(x.webm); });
    }).catch(function () { return []; });
  }
  // Jan 2: First aid (firstaid.js): a window with the steps, and short tips that take turns with the CDC warnings
  function withAid(f) {
    if (window.MLCAid) return f(window.MLCAid); if (withAid.q) return withAid.q.push(f); withAid.q = [f];
    var j = document.createElement('script'); j.src = '/assets/mlc/firstaid.js?v=20270102b'; j.onload = function () { var q = withAid.q; withAid.q = null; q.forEach(function (g) { g(window.MLCAid); }); }; j.onerror = function () { withAid.q = null; }; document.head.appendChild(j);
  }
  function openAid(id) { withAid(function (A) { A.open({ openDlg: openDlg, esc: esc }, id); }); }
  function cdcStart(root) {
    var box = root.querySelector('.hp-cdc'); if (!box || box.__on) return; box.__on = true;
    if (!S.hv) S.hv = getJSON(SB + '/functions/v1/health-videos').catch(function () { return { items: [] }; });
    if (!S.supp) S.supp = getJSON(SB + '/functions/v1/supplements').catch(function () { return { sheets: [], fda: [] }; });
    Promise.all([S.hv, S.supp]).then(function (xr) {
      var x = xr[0], fda = ((xr[1] && xr[1].fda) || []).map(function (f) { return { title: f.title, link: f.link, at: f.at, kind: 'FDA supplement alert' }; });
      var L = (x.warnings || []).concat(fda).filter(function (w) { return w.title; }).sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); }), at = 0, hold = false, t = box.querySelector('.hp-cdc-t'), n = box.querySelector('.hp-cdc-n'), k = box.querySelector('.hp-cdc-k');
      withAid(function (A) {   // one tip after each warning, a different one first each time
        var s = Math.floor(Math.random() * A.tips.length), M = []; for (var i = 0; i < Math.max(L.length, A.tips.length); i++) { if (L.length) M.push(L[i % L.length]); M.push({ aid: A.tips[(s + i) % A.tips.length] }); } var none = !L.length; L = M; at = 0; if (none) run();
      });
      function paint() {
        var w = L[at]; box.classList.toggle('aid', !!w.aid); k.textContent = w.aid ? '⛑️ First aid' : '⚠ CDC'; n.textContent = '';
        if (w.aid) { t.innerHTML = '<button type="button" class="hp-cdc-line hp-aid" data-aid-id="' + esc(w.aid.id) + '">' + esc(w.aid.tip) + '</button>'; return; }
        var u = safeUrl(w.link);
        t.innerHTML = '<span class="hp-cdc-line"><b>' + esc(w.kind) + '</b>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(w.title) + '</a>' : esc(w.title)) + (w.at ? '<small>' + esc(ago(w.at)) + '</small>' : '') + '</span>';
      }
      box.addEventListener('click', function (e) { var a = e.target.closest('[data-aid-id]'); if (a) { e.stopPropagation(); openAid(a.getAttribute('data-aid-id')); } });
      function run() { if (box.__run) return; box.__run = true;
      box.addEventListener('mouseenter', function () { hold = true; }); box.addEventListener('mouseleave', function () { hold = false; });
      box.addEventListener('focusin', function () { hold = true; }); box.addEventListener('focusout', function () { hold = false; });
      setInterval(function () { if (!hold && !document.hidden && box.isConnected) { at = (at + 1) % L.length; paint(); } }, 6000);
      paint(); }
      if (L.length) run(); else t.innerHTML = '<span>No new CDC food safety alerts or travel notices this month.</span>';
    });
  }
  // ---------- Dec 26: exercise animations, one per muscle group (drawn here: a side-view figure, the worked muscles glow) ----------
  // Each pose places the hip, the torso angle and the hand/foot targets; arms and legs are solved with 2-bone IK so limbs keep their length.
  var MV_L = { torso: 52, neck: 6, head: 10, uarm: 27, farm: 25, thigh: 36, shin: 36, foot: 12 };
  var MOVES = [
    { id: 'squat', knee: 'fwd', elbow: 'down', name: 'Squat', works: 'Thighs (quads) and glutes', hl: ['thigh', 'glute'], tempo: 2.6,
      a: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [104, 106], hand2: [98, 106], fa: 0 },
      b: { hip: [76, 140], torso: -56, foot: [102, 178], foot2: [96, 178], hand: [152, 92], hand2: [148, 96], fa: 0 },
      how: ['Stand with feet shoulder-width apart, toes slightly out.', 'Push your hips back and bend your knees as if sitting in a chair; keep your chest up and heels down.', 'Go as low as is comfortable, then press through your heels to stand.'], dose: '2–3 sets of 10–15' },
    { id: 'pushup', knee: 'down', elbow: 'up', name: 'Push-up', works: 'Chest, shoulders and triceps', hl: ['torso', 'uarm'], tempo: 2.4,
      a: { hip: [105, 148], torso: -25, foot: [40, 178], hand: [152, 178], fa: 60 },
      b: { hip: [111, 168], torso: -8, foot: [40, 178], hand: [152, 178], fa: 60 },
      how: ['Start in a high plank: hands under your shoulders, body in a straight line.', 'Bend your elbows to lower your chest toward the floor.', 'Push back up. Too hard? Do them with your knees down or hands on a counter.'], dose: '2–3 sets of 6–12' },
    { id: 'crunch', knee: 'up', elbow: 'up', name: 'Crunch', works: 'Abs (stomach muscles)', hl: ['torso'], tempo: 2.2, lying: true,
      a: { hip: [96, 172], torso: 180, foot: [150, 176], hand: [40, 160], fa: 0 },
      b: { hip: [96, 172], torso: 206, foot: [150, 176], hand: [46, 138], fa: 0 },
      how: ['Lie on your back, knees bent, feet flat, fingertips lightly behind your head.', 'Breathe out and curl your shoulders off the floor using your stomach, not your neck.', 'Lower slowly.'], dose: '2–3 sets of 12–15' },
    { id: 'bridge', knee: 'up', elbow: 'up', name: 'Glute bridge', works: 'Glutes and hamstrings', hl: ['glute', 'thigh'], tempo: 2.6, lying: true,
      a: { hip: [98, 172], torso: 180, foot: [142, 176], hand: [72, 176], fa: 0 },
      b: { hip: [100, 138], torso: 149, foot: [142, 176], hand: [76, 176], fa: 0 },
      how: ['Lie on your back, knees bent, feet flat and hip-width apart, arms by your sides.', 'Squeeze your glutes and lift your hips until your body is straight from shoulders to knees.', 'Hold a second, then lower.'], dose: '2–3 sets of 12–15' },
    { id: 'lunge', knee: 'fwd', knee2: 'down', elbow: 'back', name: 'Lunge', works: 'Thighs, glutes and balance', hl: ['thigh', 'glute'], tempo: 2.8,
      a: { hip: [100, 108], torso: -90, foot: [108, 178], foot2: [92, 178], hand: [108, 110], hand2: [104, 112], fa: 0 },
      b: { hip: [96, 142], torso: -90, foot: [142, 178], foot2: [44, 176], hand: [106, 144], hand2: [102, 146], fa: 0, fa2: 35 },
      how: ['Stand tall, then take a big step forward.', 'Bend both knees until the front thigh is about level and the back knee nears the floor.', 'Push off the front foot to come back. Switch legs.'], dose: '2–3 sets of 8–10 each leg' },
    { id: 'curl', knee: 'fwd', elbow: 'down', name: 'Biceps curl', works: 'Biceps (front of the upper arm)', hl: ['uarm'], tempo: 2.4, weight: true,
      a: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [106, 106], fa: 0 },
      b: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [116, 62], fa: 0 },
      how: ['Stand with a weight (or a water bottle) in each hand, palms forward.', 'Keep your elbows at your sides and curl the weights up toward your shoulders.', 'Lower slowly.'], dose: '2–3 sets of 10–12' },
    { id: 'press', knee: 'fwd', elbow: 'down', name: 'Overhead press', works: 'Shoulders and triceps', hl: ['shoulder', 'uarm'], tempo: 2.6, weight: true,
      a: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [110, 52], fa: 0 },
      b: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [103, 8], fa: 0 },
      how: ['Hold weights at shoulder height, elbows bent, palms forward.', 'Press straight up until your arms are almost straight; don\u2019t arch your back.', 'Lower back to your shoulders.'], dose: '2–3 sets of 8–12' },
    { id: 'row', knee: 'fwd', elbow: 'up', name: 'Bent-over row', works: 'Upper back (lats and rhomboids)', hl: ['torso', 'uarm'], tempo: 2.4, weight: true,
      a: { hip: [88, 114], torso: -32, foot: [100, 178], foot2: [94, 178], hand: [138, 140], fa: 0 },
      b: { hip: [88, 114], torso: -32, foot: [100, 178], foot2: [94, 178], hand: [116, 112], fa: 0 },
      how: ['Hold weights, bend your knees a little and hinge forward with a flat back.', 'Pull the weights toward your belly, squeezing your shoulder blades together.', 'Lower with control.'], dose: '2–3 sets of 10–12' },
    { id: 'calf', knee: 'fwd', elbow: 'back', name: 'Calf raise', works: 'Calves', hl: ['shin'], tempo: 1.8,
      a: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [108, 110], hand2: [104, 112], fa: 0 },
      b: { hip: [100, 96], torso: -90, foot: [102, 166], foot2: [96, 166], hand: [108, 98], hand2: [104, 100], fa: 52 },
      how: ['Stand tall, holding a wall or chair for balance if you like.', 'Rise up onto the balls of your feet as high as you can.', 'Lower your heels slowly.'], dose: '2–3 sets of 15–20' },
    { id: 'superman', knee: 'down', elbow: 'up', name: 'Superman', works: 'Lower back and glutes', hl: ['torso', 'glute'], tempo: 2.6, lying: true,
      a: { hip: [118, 172], torso: 180, foot: [186, 174], hand: [14, 170], fa: -10 },
      b: { hip: [118, 172], torso: 193, foot: [184, 158], hand: [18, 146], fa: -10 },
      how: ['Lie face down with arms stretched out in front.', 'Gently lift your arms, chest and legs a few inches off the floor; look down to keep your neck long.', 'Hold 2 seconds, then lower.'], dose: '2–3 sets of 8–10' }
  ];
  // Dec 26: yoga poses and stretches (same figure; the glow marks the muscles being stretched; most poses ease in, hold, ease out)
  var YOGA = [
    { id: 'dog', cat: 'yoga', hold: true, knee: 'down', elbow: 'up', name: 'Downward dog', works: 'Calves, hamstrings and shoulders', hl: ['shin', 'thigh', 'shoulder'], tempo: 6,
      a: { hip: [100, 108], torso: 48, foot: [60, 166], hand: [168, 179], fa: 55 },
      b: { hip: [96, 104], torso: 50, foot: [54, 174], hand: [168, 179], fa: 0 },
      how: ['Start on hands and knees, hands a little in front of your shoulders.', 'Tuck your toes and lift your hips up and back into an upside-down V.', 'Press the floor away, let your head hang, and let your heels sink toward the floor. Bent knees are fine.'], dose: 'Hold 5 slow breaths, 2–3 times' },
    { id: 'child', cat: 'yoga', hold: true, knee: 'fwd', elbow: 'down', name: 'Child\u2019s pose', works: 'Lower back, hips and shoulders', hl: ['torso', 'glute'], tempo: 7,
      a: { hip: [80, 140], torso: -90, foot: [48, 177], hand: [94, 150], fa: 180 },
      b: { hip: [58, 160], torso: 6, foot: [56, 177], hand: [158, 178], fa: 180 },
      how: ['Kneel with your big toes touching and knees apart.', 'Sit your hips back toward your heels and fold forward.', 'Rest your forehead down and reach your arms long in front. Breathe into your back.'], dose: 'Rest here 30–60 seconds' },
    { id: 'cobra', cat: 'yoga', hold: true, knee: 'up', elbow: 'back', name: 'Cobra', works: 'Stomach, chest and the front of the hips', hl: ['torso'], tempo: 6, lying: true,
      a: { hip: [80, 170], torso: -2, foot: [6, 174], hand: [128, 178], fa: 180 },
      b: { hip: [80, 170], torso: -34, foot: [6, 174], hand: [130, 178], fa: 180 },
      how: ['Lie face down, legs long, hands under your shoulders.', 'Press the tops of your feet down and gently lift your chest, keeping your elbows soft and close in.', 'Lift only as high as feels good for your lower back, then lower down.'], dose: 'Hold 3–5 breaths, 3 times' },
    { id: 'warrior', cat: 'yoga', hold: true, knee: 'fwd', knee2: 'down', elbow: 'down', name: 'Warrior I', works: 'Hip flexors, thighs and shoulders', hl: ['thigh', 'shoulder'], tempo: 7,
      a: { hip: [100, 108], torso: -90, foot: [108, 178], foot2: [94, 178], hand: [106, 158], hand2: [102, 158], fa: 0 },
      b: { hip: [96, 140], torso: -88, foot: [140, 178], foot2: [30, 178], hand: [104, 38], hand2: [100, 38], fa: 0, fa2: 30 },
      how: ['From standing, step one foot far back and turn that back foot out slightly.', 'Bend your front knee over your ankle; keep the back leg straight and strong.', 'Reach your arms overhead and lift through your chest. Switch sides.'], dose: 'Hold 5 breaths each side' },
    { id: 'fold', cat: 'stretch', hold: true, knee: 'fwd', elbow: 'down', name: 'Standing forward fold', works: 'Hamstrings and back', hl: ['thigh', 'torso'], tempo: 7,
      a: { hip: [100, 108], torso: -90, foot: [102, 178], foot2: [96, 178], hand: [104, 4], fa: 0 },
      b: { hip: [84, 106], torso: 50, foot: [102, 178], foot2: [96, 178], hand: [128, 178], fa: 0 },
      how: ['Stand with feet hip-width apart and reach your arms up.', 'Hinge at your hips and fold forward, letting your head and arms hang.', 'Keep your knees soft. Roll up slowly, one bit of your spine at a time.'], dose: 'Hang for 20–30 seconds, 2–3 times' },
    { id: 'seated', cat: 'stretch', hold: true, knee: 'up', elbow: 'down', name: 'Seated hamstring stretch', works: 'Hamstrings and lower back', hl: ['thigh', 'torso'], tempo: 7, lying: true,
      a: { hip: [60, 172], torso: -85, foot: [130, 174], hand: [70, 176], fa: -90 },
      b: { hip: [60, 172], torso: -22, foot: [130, 174], hand: [128, 168], fa: -90 },
      how: ['Sit tall with your legs straight out in front, toes pointing up.', 'Breathe in to lengthen your back; breathe out and hinge forward from your hips.', 'Reach toward your shins or toes. Stop where you feel a gentle pull, not pain.'], dose: 'Hold 20–30 seconds, 2–3 times' },
    { id: 'kneechest', cat: 'stretch', hold: true, knee: 'up', elbow: 'up', name: 'Knee-to-chest stretch', works: 'Lower back and glutes', hl: ['glute', 'torso'], tempo: 6, lying: true,
      a: { hip: [96, 172], torso: 180, foot: [166, 175], foot2: [166, 175], hand: [72, 177], fa: -90, fa2: -90 },
      b: { hip: [96, 172], torso: 180, foot: [166, 175], foot2: [110, 150], hand: [78, 140], fa: -90, fa2: 0 },
      how: ['Lie on your back with your legs long.', 'Hug one knee toward your chest with both hands; keep the other leg relaxed on the floor.', 'Breathe slowly, then switch legs.'], dose: 'Hold 20–30 seconds each side' }
  ];
  // Dec 26: 3D exercise clips from the Vital Animations free pack (self-hosted, per vitalanimations.com/license: not offered as downloads)
  var VITAL = [{"id": "0028", "name": "Lying leg curl", "target": "hamstrings", "more": ["glutes", "calves"], "level": "beginner", "gear": "leverage machine", "about": "The lever lying leg curl is a leverage-machine exercise targeting the hamstrings. Lying face down, you bend the knees to pull the pad toward the glutes, isolating the hamstrings.", "how": ["Lie face down on the leg curl machine and set the pad against the back of the ankles.", "Grip the handles and keep the hips pressed into the bench.", "Bend the knees and curl the pad toward the glutes.", "Squeeze the hamstrings at the top without lifting the hips.", "Lower the pad until the knees are nearly straight and repeat."]}, {"id": "0036", "name": "Dumbbell biceps curl", "target": "biceps", "more": ["forearms"], "level": "beginner", "gear": "dumbbell", "about": "The dumbbell biceps curl is a dumbbell exercise targeting the biceps. Standing with the palms up, you bend the elbows and curl both dumbbells toward the shoulders, the basic movement for building the biceps.", "how": ["Stand tall with a dumbbell in each hand and the palms facing forward.", "Pin the elbows to your sides.", "Curl both dumbbells toward the shoulders without swinging the torso.", "Squeeze the biceps at the top.", "Lower the dumbbells until the arms are straight and repeat."]}, {"id": "0085", "name": "Barbell front squat", "target": "glutes", "more": ["quads", "abs"], "level": "intermediate", "gear": "barbell", "about": "The barbell clean-grip front squat is a barbell exercise targeting the glutes. The bar rests on the front of the shoulders in a clean grip, with the fingertips under the bar and the elbows high, so the torso stays upright while the hips and thighs do the squat.", "how": ["Set the bar on the front of your shoulders and wrap your fingertips under it in a clean grip, elbows pointing forward.", "Stand with your feet about shoulder-width apart and brace your trunk.", "Sit straight down between your hips, keeping the elbows high so the bar does not roll forward.", "Descend until the thighs are at least parallel to the floor, with the heels staying down.", "Stand by driving the floor away, keeping the bar on the shoulders, and repeat."]}, {"id": "0151", "name": "Machine chest press", "target": "pectorals", "more": ["triceps", "delts"], "level": "beginner", "gear": "leverage machine", "about": "The lever chest press is a leverage-machine exercise targeting the pectorals. Seated at the machine, you press the handles straight forward from chest height until the arms are extended, a guided horizontal press for the chest.", "how": ["Sit with your back on the pad and adjust the seat so the handles start at mid-chest.", "Grip the handles and plant your feet.", "Press the handles forward until the elbows are straight but not jammed.", "Squeeze the chest at the end of the press.", "Let the handles return until the elbows are just behind the chest and repeat."]}, {"id": "0154", "name": "Incline one-arm lateral raise", "target": "delts", "more": ["traps", "upper back"], "level": "intermediate", "gear": "dumbbell", "about": "The dumbbell incline one arm lateral raise is a dumbbell exercise targeting the delts. Lying on your side on an incline bench, you raise the top dumbbell out to the side, a long path for the side deltoid of one arm.", "how": ["Set an incline bench and lie on your side so the working shoulder is on top, with the downside arm bracing you.", "Hold a dumbbell in the top hand with the arm hanging across the body.", "Raise the dumbbell out to the side until the arm is about level with the shoulder.", "Keep the elbow softly straight and the wrist quiet.", "Lower under control, finish the reps, then switch sides."]}, {"id": "0168", "name": "Leg extension", "target": "quads", "more": ["glutes"], "level": "beginner", "gear": "leverage machine", "about": "The lever leg extension is a leverage-machine exercise targeting the quads. Sitting with the shins against the pad, you straighten the knees to lift the lever, isolating the quadriceps.", "how": ["Sit on the leg extension machine and line the knee joints up with the machine's pivot.", "Place the shins behind the pad and grip the handles.", "Extend the knees until the legs are straight and the quads are tight.", "Pause without swinging the weight.", "Lower the pad until the knees are bent and repeat."]}, {"id": "0194", "name": "Close-grip push-up (on knees)", "target": "triceps", "more": ["pectorals", "delts"], "level": "beginner", "gear": "body weight", "about": "The close-grip push-up (on knees) is a bodyweight exercise targeting the triceps. The same narrow hand position as a close-grip push-up is done from the knees, which shortens the lever so beginners can practice the triceps-focused press.", "how": ["Kneel on the floor and place your hands under the chest, closer than shoulder width.", "Walk the hands forward until your body is a straight line from knees to head.", "Keep the elbows pointing back and lower the chest toward the floor.", "Pause just above the floor.", "Press back up until the arms are straight and repeat."]}, {"id": "0211", "name": "Nordic hamstring curl", "target": "hamstrings", "more": ["glutes", "abs"], "level": "intermediate", "gear": "body weight", "about": "The inverse leg curl (bench support) is a bodyweight exercise targeting the hamstrings. You kneel with the ankles fixed under a bench and lower the torso forward by extending the knees, then curl back up, a Nordic-style leg curl.", "how": ["Kneel on a pad with your ankles secured under a bench or held firmly in place.", "Start upright from the knees, with the hips straight and the hands ready in front of the chest.", "Slowly lean the body forward, keeping the hips extended, so the knees straighten and the hamstrings lower you.", "Catch yourself with the hands if you need to at the bottom.", "Curl the hamstrings to pull the torso back to upright and repeat."]}, {"id": "0262", "name": "Triceps dip", "target": "triceps", "more": ["pectorals", "delts"], "level": "beginner", "gear": "body weight", "about": "The triceps dip is a bodyweight exercise targeting the triceps. On parallel bars you stay more upright than in a chest dip and bend the elbows to lower and press the body, emphasizing the triceps.", "how": ["Support yourself on parallel bars with the arms straight and the shoulders down.", "Keep the torso upright and the legs slightly in front of you or crossed.", "Bend the elbows straight back and lower until they are about 90 degrees.", "Keep the shoulders from shrugging up.", "Press back up until the arms are straight and repeat."]}];
  function mvDir(d) { var r = d * Math.PI / 180; return [Math.cos(r), Math.sin(r)]; }
  function mvAdd(p, d, l) { return [p[0] + d[0] * l, p[1] + d[1] * l]; }
  function mvIK(root, target, a, b, pref) {     // pref: which way the middle joint bends: 'fwd' (right), 'back', 'up' or 'down'
    var dx = target[0] - root[0], dy = target[1] - root[1], d = Math.hypot(dx, dy);
    d = Math.max(Math.abs(a - b) + 0.5, Math.min(a + b - 0.3, d));
    var base = Math.atan2(dy, dx), c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), off = Math.acos(c);
    var j1 = [root[0] + a * Math.cos(base + off), root[1] + a * Math.sin(base + off)], j2 = [root[0] + a * Math.cos(base - off), root[1] + a * Math.sin(base - off)];
    var score = function (j) { return pref === 'back' ? -j[0] : pref === 'up' ? -j[1] : pref === 'down' ? j[1] : j[0]; };
    return [score(j1) >= score(j2) ? j1 : j2, [root[0] + Math.cos(base) * d, root[1] + Math.sin(base) * d]];
  }
  function mvPose(m, t) {
    var A = m.a, B = m.b, L = function (x, y) { return x + (y - x) * t; }, P = function (k, k2) { var a = A[k] || A[k2], b = B[k] || B[k2]; return [L(a[0], b[0]), L(a[1], b[1])]; };
    var hip = P('hip'), td = mvDir(L(A.torso, B.torso)), sh = mvAdd(hip, td, MV_L.torso), head = mvAdd(sh, td, MV_L.neck + MV_L.head);
    var kn = m.knee || 'fwd', kn2 = m.knee2 || kn, el = m.elbow || 'down';
    var leg = function (f, fa, pr) { var r = mvIK(hip, f, MV_L.thigh, MV_L.shin, pr); return { knee: r[0], ankle: r[1], toe: mvAdd(r[1], mvDir(fa), MV_L.foot) }; };
    var arm = function (h) { var r = mvIK(sh, h, MV_L.uarm, MV_L.farm, el); return { elbow: r[0], wrist: r[1] }; };
    var fa = L(A.fa || 0, B.fa || 0), fa2 = L(A.fa2 != null ? A.fa2 : (A.fa || 0), B.fa2 != null ? B.fa2 : (B.fa || 0));
    return { hip: hip, sh: sh, head: head, l1: leg(P('foot'), fa, kn), l2: leg(P('foot2', 'foot'), fa2, kn2), a1: arm(P('hand')), a2: arm(P('hand2', 'hand')) };
  }
  // Dec 26: a more human figure: tapered limbs, shirt and leggings, shoes, hands, a head with hair and a face; a few looks rotate by move
  var MV_LOOKS = [
    { skin: '#C68E6A', skinB: '#A9724F', hair: '#2B1B12', shirt: '#2563EB', shirtB: '#1D4ED8', pants: '#1F2937', pantsB: '#374151' },
    { skin: '#8D5A3B', skinB: '#6F4329', hair: '#120B07', shirt: '#E11D48', shirtB: '#BE123C', pants: '#1E293B', pantsB: '#334155' },
    { skin: '#F1C7A5', skinB: '#D9A985', hair: '#7A4A22', shirt: '#0D9488', shirtB: '#0F766E', pants: '#312E81', pantsB: '#4338CA' },
    { skin: '#E0AC7E', skinB: '#C48E61', hair: '#1C1C1C', shirt: '#F59E0B', shirtB: '#D97706', pants: '#111827', pantsB: '#374151' },
    { skin: '#5C3A24', skinB: '#472A18', hair: '#0B0705', shirt: '#7C3AED', shirtB: '#6D28D9', pants: '#1F2937', pantsB: '#374151' }
  ];
  function mvLook(m) { var h = 0; for (var i = 0; i < m.id.length; i++) h = (h * 31 + m.id.charCodeAt(i)) | 0; return MV_LOOKS[Math.abs(h) % MV_LOOKS.length]; }
  function mvCap(a, b, r1, r2, fill) {   // tapered capsule from a (radius r1) to b (radius r2)
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), f = function (v) { return v.toFixed(1); };
    if (l < 0.5) return '<circle cx="' + f(a[0]) + '" cy="' + f(a[1]) + '" r="' + Math.max(r1, r2) + '" fill="' + fill + '"/>';
    var nx = -dy / l, ny = dx / l;
    return '<path fill="' + fill + '" d="M' + f(a[0] + nx * r1) + ' ' + f(a[1] + ny * r1) + 'L' + f(b[0] + nx * r2) + ' ' + f(b[1] + ny * r2) +
      'A' + r2 + ' ' + r2 + ' 0 0 0 ' + f(b[0] - nx * r2) + ' ' + f(b[1] - ny * r2) + 'L' + f(a[0] - nx * r1) + ' ' + f(a[1] - ny * r1) +
      'A' + r1 + ' ' + r1 + ' 0 0 0 ' + f(a[0] + nx * r1) + ' ' + f(a[1] + ny * r1) + 'Z"/>';
  }
  function mvDot(p, r, fill, op) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r + '" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>'; }
  function mvSVG(m) {
    return '<svg class="mv-svg" viewBox="0 0 200 200" aria-hidden="true"><defs><filter id="mvglow-' + m.id + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter></defs>' +
      (m.cat === 'yoga' || m.lying ? '<rect x="14" y="179" width="172" height="4" rx="2" fill="' + (m.cat ? '#5EEAD4' : '#CBD5E1') + '"/>' : '') +
      '<line x1="6" y1="183" x2="194" y2="183" class="mv-floor"/><g class="mv-sh"></g><g class="mv-back"></g><g class="mv-front"></g><g class="mv-hl" filter="url(#mvglow-' + m.id + ')"></g></svg>';
  }
  // Dec 26: anatomy look: rounded shading (light from the upper left), muscle shapes on the limbs, worked/stretched muscles filled red
  var MV_MUS = { squat: ['quad', 'glute'], pushup: ['chest', 'tri', 'delt'], crunch: ['abs'], bridge: ['glute', 'ham'], lunge: ['quad', 'glute'], curl: ['bi'],
    press: ['delt', 'tri'], row: ['back', 'bi'], calf: ['calf'], superman: ['lowback', 'glute'], dog: ['calf', 'ham', 'delt'], child: ['lowback', 'glute'],
    cobra: ['abs', 'chest'], warrior: ['quad', 'delt'], fold: ['ham', 'lowback'], seated: ['ham', 'lowback'], kneechest: ['glute', 'lowback'] };
  var MV_LIT = [-0.45, -0.89];
  function mvShade(a, b, r1, r2, fill) {   // a limb with a soft shadow side and a highlight side
    var s = function (k, f, op, col) { return mvCap([a[0] + MV_LIT[0] * k * r1, a[1] + MV_LIT[1] * k * r1], [b[0] + MV_LIT[0] * k * r2, b[1] + MV_LIT[1] * k * r2], r1 * f, r2 * f, col).replace('/>', ' opacity="' + op + '"/>'); };
    return mvCap(a, b, r1, r2, fill) + s(-0.38, 0.62, 0.14, '#000') + s(0.4, 0.5, 0.2, '#fff');
  }
  function mvDraw(svg, m, p) {
    var c = mvLook(m), mus = MV_MUS[m.id] || [], on = function (k) { return mus.indexOf(k) >= 0; };
    var mid = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    var td = [p.sh[0] - p.hip[0], p.sh[1] - p.hip[1]], tl = Math.hypot(td[0], td[1]) || 1; td = [td[0] / tl, td[1] / tl];
    var face = [-td[1], td[0]], hd = p.head, neck = mid(p.sh, hd, .55);
    // a muscle: a small capsule along bone a→b, pushed toward the front (face side) or back
    var M = function (a, b, t0, t1, front, off, r1, r2) {
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l, dx / l];
      if ((n[0] * face[0] + n[1] * face[1]) * (front ? 1 : -1) < 0) n = [-n[0], -n[1]];
      var o = [n[0] * off, n[1] * off], p0 = mid(a, b, t0), p1 = mid(a, b, t1);
      return function (col, op) { return mvCap([p0[0] + o[0], p0[1] + o[1]], [p1[0] + o[0], p1[1] + o[1]], r1, r2, col).replace('/>', ' opacity="' + op + '"/>'); };
    };
    var RED = '#DC2626', red = '', halo = '';
    var hit = function (k, shape) { if (on(k)) { red += shape(RED, .88); halo += shape('#F87171', 1); } };
    var leg = function (L, far) {
      var sk = far ? c.skinB : c.skin, out = mvShade(p.hip, L.knee, 7.5, 5.6, sk) + mvShade(L.knee, L.ankle, 5.6, 3.8, sk);
      var q = M(p.hip, L.knee, .18, .82, true, 2.3, 4.2, 3.1), h = M(p.hip, L.knee, .15, .8, false, 2.3, 4, 3), cf = M(L.knee, L.ankle, .1, .55, false, 1.9, 3.6, 2.3);
      if (!far) out += q(c.skinB, .5) + h(c.skinB, .4) + cf(c.skinB, .5);
      out += mvShade(p.hip, mid(p.hip, L.knee, .42), 8.2, 7, far ? c.pantsB : c.pants) + mvCap(L.ankle, L.toe, 3.6, 3, '#F8FAFC') + mvCap(L.ankle, mid(L.ankle, L.toe, .5), 3.7, 3.2, '#CBD5E1');
      hit('quad', q); hit('ham', h); hit('calf', cf);
      return out;
    };
    var arm = function (A, far) {
      var sk = far ? c.skinB : c.skin, out = mvShade(p.sh, A.elbow, 4.6, 3.8, sk) + mvShade(A.elbow, A.wrist, 3.8, 2.9, sk) + mvDot(A.wrist, 3.4, sk);
      var bi = M(p.sh, A.elbow, .3, .85, true, 1.2, 2.6, 2), tr = M(p.sh, A.elbow, .25, .85, false, 1.2, 2.6, 2), de = M(p.sh, A.elbow, -.05, .22, true, .6, 5, 4);
      if (!far) out += bi(c.skinB, .5) + tr(c.skinB, .4) + de(c.skinB, .35);
      hit('bi', bi); hit('tri', tr); hit('delt', de);
      return out;
    };
    var back = leg(p.l2, true) + arm(p.a2, true);
    var torso = mvShade(p.sh, neck, 4, 3.6, c.skinB) + mvShade(p.hip, p.sh, 8.8, 10.6, c.shirt) + mvShade(p.hip, mid(p.hip, p.sh, .2), 9.2, 8.9, c.pants) +
      '<path d="M' + mid(p.hip, p.sh, .2).map(function (v, i) { return (v + face[i] * 0).toFixed(1); }).join(' ') + '" fill="none"/>';
    var ch = M(p.hip, p.sh, .62, .9, true, 4, 5, 5.5), ab = M(p.hip, p.sh, .24, .58, true, 4.4, 4, 4.4), bk = M(p.hip, p.sh, .5, .9, false, 4, 5.4, 5.8), lb = M(p.hip, p.sh, .16, .5, false, 4.2, 4.4, 4.6), gl = M(p.hip, p.sh, -.1, .08, false, 4.5, 6.5, 6.2);
    hit('chest', ch); hit('abs', ab); hit('back', bk); hit('lowback', lb); hit('glute', gl);
    var head = mvDot([hd[0] - face[0] * 1.8 + td[0] * 1.2, hd[1] - face[1] * 1.8 + td[1] * 1.2], 10.4, c.hair) +
      mvDot([hd[0] + face[0] * 1.2, hd[1] + face[1] * 1.2], 8.9, c.skin) +
      mvDot([hd[0] + face[0] * 1.2 - MV_LIT[0] * 3, hd[1] + face[1] * 1.2 - MV_LIT[1] * 3], 6, '#000', .1) +
      mvDot([hd[0] + face[0] * 1.2 + MV_LIT[0] * 3, hd[1] + face[1] * 1.2 + MV_LIT[1] * 3], 4.5, '#fff', .2) +
      mvDot([hd[0] + face[0] * 9.4 - td[0] * .6, hd[1] + face[1] * 9.4 - td[1] * .6], 1.9, c.skin) +
      mvDot([hd[0] + face[0] * 5.6 + td[0] * 2.2, hd[1] + face[1] * 5.6 + td[1] * 2.2], 1.15, '#1F2937') +
      mvDot([hd[0] - face[0] * .6, hd[1] - face[1] * .6], 2.2, c.skinB);
    var front = torso + leg(p.l1, false) + head + arm(p.a1, false);
    if (m.weight) [p.a1.wrist, p.a2.wrist].forEach(function (w) { front += '<rect x="' + (w[0] - 8).toFixed(1) + '" y="' + (w[1] - 3).toFixed(1) + '" width="16" height="6" rx="2" fill="#334155"/><rect x="' + (w[0] - 9).toFixed(1) + '" y="' + (w[1] - 5).toFixed(1) + '" width="4" height="10" rx="1.5" fill="#475569"/><rect x="' + (w[0] + 5).toFixed(1) + '" y="' + (w[1] - 5).toFixed(1) + '" width="4" height="10" rx="1.5" fill="#475569"/>'; });
    var xs = [p.hip[0], p.sh[0], p.l1.toe[0], p.l2.toe[0], p.l1.ankle[0], p.l2.ankle[0], p.head[0]], x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    svg.querySelector('.mv-sh').innerHTML = '<ellipse cx="' + ((x0 + x1) / 2).toFixed(1) + '" cy="183" rx="' + ((x1 - x0) / 2 + 12).toFixed(1) + '" ry="3.2" fill="#0F172A" opacity=".13"/>';
    svg.querySelector('.mv-back').innerHTML = back; svg.querySelector('.mv-front').innerHTML = front + red; svg.querySelector('.mv-hl').innerHTML = halo;
  }
  function mvRun(host, m) {             // animates while the drawing is on the page; still pose when motion is reduced
    host.innerHTML = mvSVG(m);
    // Dec 26: swap in the 3D mannequin (three.js, self-hosted) once it loads; the drawing stays if WebGL isn't available
    if (!window.__mlcNo3D) import('/assets/mlc/mv3d.js').then(function (mod) {
      if (!host.isConnected) return;
      try { mod.run(host, { move: m, pose: mvPose, muscles: MV_MUS[m.id] || [], onReady: function () { var sv = host.querySelector('svg.mv-svg'); if (sv) sv.remove(); host.classList.add('is3d'); } }); }
      catch (e) { window.__mlcNo3D = true; }
    }).catch(function () { window.__mlcNo3D = true; });
    var svg = host.querySelector('svg'), still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
    if (still) { mvDraw(svg, m, mvPose(m, 0.6)); return; }
    (function tick(now) {
      if (!svg.isConnected) return;
      var ph = ((now - t0) / 1000 / m.tempo) % 1, t = 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI);   // down and back up, eased
      if (m.hold) t = ph < 0.25 ? 0.5 - 0.5 * Math.cos(ph * 4 * Math.PI) : ph < 0.7 ? 1 : 0.5 + 0.5 * Math.cos((ph - 0.7) / 0.3 * Math.PI);   // ease in, hold, ease out
      mvDraw(svg, m, mvPose(m, t));
      requestAnimationFrame(tick);
    })(t0);
  }
  function wdMediaCard() {
    return '<div class="wd2-card wd2-media" role="region" aria-label="Health videos and charts" aria-roledescription="carousel">' +
      '<button type="button" class="wdm-stage" data-wdm="open"><span class="wdm-kind">Loading…</span></button>' +
      '<div class="wdm-cap"><b>Health videos &amp; charts</b><span></span></div>' +
      '<div class="wdm-ctl"><button type="button" data-wdm="-1" aria-label="Previous">‹</button><small aria-live="polite"></small><button type="button" data-wdm="1" aria-label="Next">›</button></div></div>';
  }
  function wdMediaStart(root) {
    var box = root.querySelector('.wd2-media'); if (!box || box.__on) return; box.__on = true;
    if (!S.hv) S.hv = getJSON(SB + '/functions/v1/health-videos').catch(function () { return { items: [] }; });
    if (!S.pdv) S.pdv = wdPdList();
    if (!S.supp) S.supp = getJSON(SB + '/functions/v1/supplements').catch(function () { return { sheets: [], fda: [] }; });   // Dec 26: NIH ODS fact sheets + FDA alerts
    if (!S.hloc) S.hloc = /^\d{5}$/.test(S.zip || '') ? getJSON(SB + '/functions/v1/health-local?zip=' + S.zip).catch(function () { return null; }) : Promise.resolve(null);   // Dec 26: CDC PLACES, wastewater, daily tip
    if (!S.hyear) S.hyear = getJSON(SB + '/functions/v1/health-year').catch(function () { return null; });   // Dec 26: this year's new medicines (FDA)
    Promise.all([S.hv, S.pdv, S.supp, S.hloc, S.hyear]).then(function (r) {
      var sp = ((r[2] && r[2].sheets) || []).slice(), hl = r[3], hy = r[4];
      var x = r[0], pd = r[1].slice(), vids = (x.items || []).filter(function (v) { return /^[\w-]{11}$/.test(v.id); }), list = [], ci = 0;
      // Dec 26: clips this browser showed lately go to the back of the line
      var hvSeen = []; try { hvSeen = JSON.parse(localStorage.getItem('mlc-hv-seen') || '[]'); } catch (e) { hvSeen = []; }
      vids = vids.filter(function (v) { return hvSeen.indexOf(v.id) < 0; }).concat(vids.filter(function (v) { return hvSeen.indexOf(v.id) >= 0; }));
      vids.forEach(function (v, i) {
        list.push({ t: v.kind === 'animation' ? 'ani' : 'vid', v: v });
        if (i % 2 === 1 && ci < WDM_CHARTS.length) list.push({ t: 'chart', c: WDM_CHARTS[ci++] });
        if (i % 3 === 2 && pd.length) list.push({ t: 'pd', p: pd.shift() });
        if (i % 3 === 1 && sp.length) list.push({ t: 'supp', s: sp.shift() });
      });
      while (sp.length) list.push({ t: 'supp', s: sp.shift() });
      // Dec 26: local cards near the front: your ZIP's health, germs in the wastewater, today's health tip
      // Dec 26: this year's breakthroughs: a summary card, plus a few of the year's new medicines spread through the deck
      if (hy && hy.drugs && hy.drugs.length) {
        var dr = hy.drugs.slice(1).sort(function () { return Math.random() - 0.5; }).slice(0, 4);
        dr.forEach(function (d, k) { list.splice(Math.min(10 + k * 9, list.length), 0, { t: 'drug', d: d, y: hy }); });
        list.splice(Math.min(7, list.length), 0, { t: 'year', y: hy });
      }
      if (hl && hl.tip) list.splice(Math.min(5, list.length), 0, { t: 'tip', h: hl });
      // Dec 26: 4 exercise animations (one muscle group each) spread through the deck, a different 4 each visit
      MOVES.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 4).forEach(function (mo, k) { list.splice(Math.min(2 + k * 6, list.length), 0, { t: 'move', m: mo }); });
      VITAL.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 4).forEach(function (vx, k) { list.splice(Math.min(1 + k * 7, list.length), 0, { t: 'vital', x: vx }); });   // Dec 26: 3D clips
      YOGA.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 3).forEach(function (mo, k) { list.splice(Math.min(5 + k * 8, list.length), 0, { t: 'move', m: mo }); });   // Dec 26: yoga poses and stretches
      if (hl && hl.wastewater) list.splice(Math.min(3, list.length), 0, { t: 'ww', h: hl });
      if (hl && hl.places && hl.places.measures && hl.places.measures.length) list.splice(Math.min(1, list.length), 0, { t: 'zip', h: hl });
      while (ci < WDM_CHARTS.length) list.push({ t: 'chart', c: WDM_CHARTS[ci++] });
      while (pd.length) list.push({ t: 'pd', p: pd.shift() });
      // Dec 26: split into Health and Fitness; Fitness gets every exercise, pose and 3D clip, with the workout and yoga videos between them
      var isFit = function (it) { return it.t === 'move' || it.t === 'vital' || (it.v && (it.v.kind === 'workout' || it.v.kind === 'yoga')); };
      var shuf = function (a) { return a.slice().sort(function () { return Math.random() - 0.5; }); };
      var hvOwn = !!document.querySelector('.pt-w.wellness');   // Dec 26: health videos live in Today's wellness
      var HLIST = list.filter(function (it) { return !isFit(it) && !(hvOwn && it.v && (it.v.kind === 'video' || it.v.kind === 'animation')); }), FVID = shuf(list.filter(function (it) { return it.v && isFit(it); }));
      var FCARD = shuf(MOVES.concat(YOGA).map(function (mo) { return { t: 'move', m: mo }; }).concat(VITAL.map(function (vx) { return { t: 'vital', x: vx }; })));
      var FLIST = []; FCARD.forEach(function (c, k) { FLIST.push(c); if (k % 2 === 1 && FVID.length) FLIST.push(FVID.shift()); }); FLIST = FLIST.concat(FVID);
      var MLIST = []; for (var mi = 0; mi < Math.max(HLIST.length, FLIST.length); mi++) { if (HLIST[mi]) MLIST.push(HLIST[mi]); if (FLIST[mi]) MLIST.push(FLIST[mi]); }   // Dec 26: alternate
      // Dec 29: Exercises: only the animations made for this site (exercises, yoga, stretches) and the 3D clips, taking turns; no videos
      var XA = shuf(MOVES.concat(YOGA)), XV = shuf(VITAL), XLIST = [];
      for (var xi = 0; xi < Math.max(XA.length, XV.length); xi++) { if (XA[xi]) XLIST.push({ t: 'move', m: XA[xi] }); if (XV[xi]) XLIST.push({ t: 'vital', x: XV[xi] }); }
      var pick = function (md) { return md === 'exercises' ? XLIST : md === 'fitness' ? FLIST : md === 'health' ? HLIST : MLIST; };
      var hfNow = function () { var w = root.closest('.pt-w'); return (w && w.getAttribute('data-hf')) || 'mix'; };
      list = pick(hfNow());
      if (!list.length) return;
      var at = 0, paused = false;
      root.addEventListener('mlc-hf', function (e) { list = pick(e.detail); at = 0; if (list.length) paint(); });
      function paint() {
        var it = list[at], st = box.querySelector('.wdm-stage'), cap = box.querySelector('.wdm-cap');
        if (it.t === 'vital') {
          st.innerHTML = '<span class="hl-card hl-vt"><video muted loop autoplay playsinline disablepictureinpicture controlslist="nodownload" preload="metadata" src="/assets/mlc/vital/480/' + it.x.id + '.mp4"></video><span class="sp-k">\ud83d\udcaa 3D exercise \u00b7 ' + esc(it.x.target) + '</span></span>';
          var vv = st.querySelector('video'); vv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
          cap.innerHTML = '<b>' + esc(it.x.name) + ': how to do it</b><span>Works: ' + esc([it.x.target].concat(it.x.more).join(', ')) + ' \u00b7 red = target muscle</span>';
          st.setAttribute('aria-label', 'Open exercise: ' + it.x.name);
        } else if (it.t === 'move') {
          var mvK = it.m.cat === 'yoga' ? '\ud83e\uddd8 Yoga pose' : it.m.cat === 'stretch' ? '\ud83e\udd38 Stretch' : '\ud83c\udfcb\ufe0f Exercise';
          st.innerHTML = '<span class="hl-card hl-mv' + (it.m.cat ? ' calm' : '') + '"><span class="sp-k">' + mvK + ' \u00b7 ' + esc(it.m.works) + '</span><span class="mv-stage"></span><b class="mv-n">' + esc(it.m.name) + '</b></span>';
          mvRun(st.querySelector('.mv-stage'), it.m);
          cap.innerHTML = '<b>' + esc(it.m.name) + ': how to do it</b><span>' + (it.m.cat ? 'Stretches: ' : 'Works: ') + esc(it.m.works) + ' \u00b7 red = ' + (it.m.cat ? 'muscles stretching' : 'muscles working') + '</span>';
          st.setAttribute('aria-label', 'Open exercise: ' + it.m.name);
        } else if (it.t === 'year' || it.t === 'drug') {
          var yd = it.t === 'year' ? it.y.drugs[0] : it.d;
          st.innerHTML = '<span class="hl-card hl-yr"><span class="sp-k">\ud83c\udfc6 ' + it.y.year + ' health breakthroughs</span>' +
            (it.t === 'year' ? '<b class="yr-n">' + it.y.drugs.length + '</b><span class="yr-l">new medicines approved by the FDA this year</span><span class="yr-new">Newest: <b>' + esc(yd.name) + '</b> \u00b7 ' + esc(yd.date) + '</span>'
              : '<b class="sp-t">' + esc(yd.name) + '</b><span class="yr-ing">' + esc(yd.ingredient) + ' \u00b7 approved ' + esc(yd.date) + '</span><span class="sp-w">' + esc(yd.use) + '</span>') + '</span>';
          cap.innerHTML = it.t === 'year' ? '<b>New medicines of ' + it.y.year + ': see all ' + it.y.drugs.length + '</b><span>U.S. Food and Drug Administration</span>' : '<b>New in ' + it.y.year + ': ' + esc(yd.name) + '</b><span>FDA novel drug approval</span>';
          st.setAttribute('aria-label', 'Open this year\u2019s new medicines');
        } else if (it.t === 'zip') {
          var ms = it.h.places.measures.slice(0, 4);
          st.innerHTML = '<span class="hl-card hl-zip"><span class="sp-k">\ud83d\udccd Your ZIP\u2019s health \u00b7 ' + esc(it.h.zip) + '</span>' + ms.map(function (m) {
            var good = m.us == null ? null : (m.better === 'H' ? m.zip >= m.us : m.zip <= m.us);
            return '<span class="hl-row"><span class="hl-l">' + esc(m.label) + '</span><span class="hl-v ' + (good == null ? '' : good ? 'g' : 'b') + '">' + m.zip + '%</span><span class="hl-us">US ' + (m.us == null ? '\u2013' : m.us + '%') + '</span></span>';
          }).join('') + '</span>';
          cap.innerHTML = '<b>' + esc((it.h.place || 'Your area') + ' compared with the US') + '</b><span>CDC PLACES estimates</span>';
          st.setAttribute('aria-label', 'Open your ZIP\u2019s health figures');
        } else if (it.t === 'ww') {
          var wv = it.h.wastewater, LV = { 'Very Low': 1, Low: 1, Moderate: 2, High: 3, 'Very High': 4 };
          st.innerHTML = '<span class="hl-card hl-ww"><span class="sp-k">\ud83e\udda0 Germs in the wastewater \u00b7 ' + esc(it.h.county || '') + '</span>' + wv.viruses.map(function (v) {
            return '<span class="hl-row"><span class="hl-l">' + esc(v.virus) + '</span><span class="hl-pill lv' + (LV[v.level] || 1) + '">' + esc(v.level) + '</span><span class="hl-us">' + (v.trend === 'up' ? '\u2197 rising' : v.trend === 'down' ? '\u2198 falling' : v.trend === 'same' ? '\u2192 steady' : '') + '</span></span>';
          }).join('') + '<span class="hl-wk">Week ending ' + esc(wv.week) + '</span></span>';
          cap.innerHTML = '<b>COVID-19, flu and RSV levels near you</b><span>CDC wastewater surveillance</span>';
          st.setAttribute('aria-label', 'Open wastewater levels for ' + (it.h.county || 'your county'));
        } else if (it.t === 'tip') {
          var tp = it.h.tip;
          st.innerHTML = '<span class="hl-card hl-tip">' + (tp.image ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(tp.image) + '">' : '') +
            '<span class="hl-tipt"><span class="sp-k">\ud83d\udca1 Health tip of the day</span><b>' + esc(tp.title) + '</b></span></span>';
          cap.innerHTML = '<b>' + esc(tp.title) + '</b><span>MyHealthfinder \u00b7 U.S. Dept. of Health and Human Services</span>';
          st.setAttribute('aria-label', 'Open health tip: ' + tp.title);
        } else if (it.t === 'supp') {
          var su = it.s, am = (su.amounts || [])[0];
          st.innerHTML = '<span class="sp-card"><span class="sp-k">\ud83d\udc8a Supplement facts</span><b class="sp-t">' + esc(su.title) + '</b>' +
            '<span class="sp-w">' + esc(su.what || '') + '</span>' + (am ? '<span class="sp-a"><i>Adults need</i> ' + esc(am[0]) + ': <b>' + esc(am[1]) + '</b></span>' : '') + '</span>';
          cap.innerHTML = '<b>' + esc(su.title) + ': what it does, how much, is it safe</b><span>NIH Office of Dietary Supplements</span>';
          st.setAttribute('aria-label', 'Open supplement facts: ' + su.title);
        } else if (it.t === 'pd') {
          st.innerHTML = (it.p.poster ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(it.p.poster) + '">' : '') + '<span class="vd-play" aria-hidden="true">▶</span><span class="wdm-kind">📼 Public domain</span>';
          cap.innerHTML = '<b>' + esc(it.p.title) + '</b><span>' + esc(it.p.by) + ' · Wikimedia Commons</span>';
          st.setAttribute('aria-label', 'Play: ' + it.p.title);
        } else if (it.t === 'chart') {
          st.innerHTML = '<img class="chart" alt="" loading="lazy" referrerpolicy="no-referrer" src="https://ourworldindata.org/grapher/' + it.c[0] + '.png?country=~USA"><span class="wdm-kind">📊 Chart</span>';
          cap.innerHTML = '<b>' + esc(it.c[1]) + '</b><span>Our World in Data</span>';
          st.setAttribute('aria-label', 'Open chart: ' + it.c[1]);
        } else {
          try { hvSeen = hvSeen.filter(function (k) { return k !== it.v.id; }).concat(it.v.id).slice(-300); localStorage.setItem('mlc-hv-seen', JSON.stringify(hvSeen)); } catch (e) { /* storage blocked */ }
          st.innerHTML = '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + ytThumb(it.v.id, 'mq') + '"><span class="vd-play" aria-hidden="true">▶</span><span class="wdm-kind">' + (it.t === 'ani' ? '🎞 Animation' : it.v.kind === 'yoga' ? '🧘 Yoga' : '▶ Video') + '</span>';
          cap.innerHTML = '<b>' + esc(it.v.title) + '</b><span>' + (it.v.kind === 'workout' ? '\ud83d\udcaa Workout \u00b7 ' : it.v.kind === 'yoga' ? '\ud83e\uddd8 Yoga & stretching \u00b7 ' : '') + esc(it.v.by) + '</span>';
          st.setAttribute('aria-label', 'Play: ' + it.v.title);
        }
        box.querySelector('.wdm-ctl small').textContent = (at + 1) + ' / ' + list.length;
        root.dispatchEvent(new CustomEvent('mlc-hf-show', { detail: it.t === 'move' || it.t === 'vital' ? 'exercises' : isFit(it) ? 'fitness' : 'health' }));   // Dec 26: move the underline
      }
      box.addEventListener('mouseenter', function () { paused = true; });
      box.addEventListener('mouseleave', function () { paused = false; });
      box.addEventListener('focusin', function () { paused = true; });
      box.addEventListener('focusout', function () { paused = false; });
      setInterval(function () { if (!paused && !document.hidden && box.isConnected && !$('#pt-dlg').open) { at = (at + 1) % list.length; paint(); } }, 7000);
      box.addEventListener('click', function (e) {
        e.stopPropagation();
        // Dec 25: the caption over the picture opens it too (it covers much of the picture in the short top-row spot)
        var c = e.target.closest('[data-wdm]') || (e.target.closest('.wdm-cap') ? box.querySelector('.wdm-stage') : null); if (!c) return;
        var k = c.getAttribute('data-wdm');
        if (k !== 'open') { at = (at + (+k) + list.length) % list.length; paint(); return; }
        var it = list[at];
        if (it.t === 'vital') {
          var vx = it.x, cap1 = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
          openDlg('\ud83d\udcaa', vx.name, 'Works: ' + cap1(vx.target) + (vx.more.length ? ' (also ' + vx.more.join(', ') + ')' : ''),
            '<div class="vt-big"><video muted loop autoplay playsinline disablepictureinpicture controlslist="nodownload" src="/assets/mlc/vital/1080/' + vx.id + '.mp4"></video></div>' +
            '<p class="vt-tags"><span>' + esc(cap1(vx.level)) + '</span><span>' + esc(cap1(vx.gear)) + '</span><span>Red = ' + esc(vx.target) + '</span></p>' +
            '<p>' + esc(vx.about) + '</p><h4 class="sp-h">How to do it</h4><ol class="mv-how">' + vx.how.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
            '<p class="pc-src">Animation: Vital Animations (vitalanimations.com). General fitness guidance, not medical advice. Stop if anything hurts, and check with your doctor before starting a new exercise routine if you have a health condition, an injury or are pregnant.</p>');
          setTimeout(function () { var bv = document.querySelector('#pt-dlg .vt-big video'); if (bv) bv.addEventListener('contextmenu', function (e) { e.preventDefault(); }); }, 0);
        } else if (it.t === 'move') {
          var mo = it.m;
          openDlg(mo.cat === 'yoga' ? '\ud83e\uddd8' : mo.cat === 'stretch' ? '\ud83e\udd38' : '\ud83c\udfcb\ufe0f', mo.name, (mo.cat ? 'Stretches: ' : 'Works: ') + mo.works,
            '<div class="mv-big' + (mo.cat ? ' calm' : '') + '"></div><p class="mv-key"><span class="mv-dot"></span>' + (mo.cat ? 'Red = the muscles being stretched' : 'Red = the muscles doing the work') + '</p>' +
            '<h4 class="sp-h">How to do it</h4><ol class="mv-how">' + mo.how.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
            '<p><b>Try:</b> ' + esc(mo.dose) + (mo.cat ? '. Breathe slowly and ease in; a stretch should feel like a gentle pull, never sharp pain.' : ', resting about a minute between sets. Move slowly and breathe out on the hard part.') + '</p>' +
            '<p class="pc-src">General fitness guidance, not medical advice. Stop if anything hurts, and check with your doctor before starting a new exercise routine if you have a health condition, an injury or are pregnant.</p>');
          setTimeout(function () { var bg = document.querySelector('#pt-dlg .mv-big'); if (bg) mvRun(bg, mo); }, 0);
        } else if (it.t === 'year' || it.t === 'drug') {
          var yy = it.y;
          openDlg('\ud83c\udfc6', yy.year + ' health breakthroughs', yy.drugs.length + ' new medicines approved by the FDA this year',
            '<p>Each of these is a <b>new medicine</b>: an active ingredient never approved in the U.S. before. Newest first.</p>' +
            '<input class="yr-q" type="search" placeholder="Search by name or condition, e.g. migraine" aria-label="Search this year\u2019s new medicines">' +
            '<ol class="yr-list">' + yy.drugs.map(function (d) { return '<li data-s="' + esc((d.name + ' ' + d.ingredient + ' ' + d.use).toLowerCase()) + '"><b>' + esc(d.name) + '</b> <small>' + esc(d.ingredient) + ' \u00b7 ' + esc(d.date) + '</small><span>' + esc(d.use) + '</span></li>'; }).join('') + '</ol>' +
            '<p class="pc-src">From the FDA\u2019s <a href="' + esc(safeUrl(yy.fdaUrl) || 'https://www.fda.gov/') + '" target="_blank" rel="noopener">Novel Drug Approvals for ' + yy.year + '</a>. The use shown is the one approved on that date. For information only, not medical advice: ask your doctor whether any of these is right for you.</p>');
          setTimeout(function () {
            var q = document.querySelector('#pt-dlg .yr-q'); if (!q) return;
            q.addEventListener('input', function () { var v = q.value.trim().toLowerCase(); [].forEach.call(document.querySelectorAll('#pt-dlg .yr-list li'), function (li) { li.hidden = !!v && li.dataset.s.indexOf(v) < 0; }); });
            if (it.t === 'drug') { var hit = [].find.call(document.querySelectorAll('#pt-dlg .yr-list li'), function (li) { return li.querySelector('b').textContent === it.d.name; }); if (hit) { hit.classList.add('on'); hit.scrollIntoView({ block: 'center' }); } }
          }, 50);
        } else if (it.t === 'zip') {
          var hp = it.h.places;
          openDlg('\ud83d\udccd', 'Your ZIP\u2019s health \u00b7 ' + it.h.zip, (it.h.place || '') + (it.h.state ? ', ' + it.h.state : '') + ' compared with the whole US',
            '<table class="sp-tb hl-tb"><tr><th></th><th>' + esc(it.h.zip) + '</th><th>US</th></tr>' + hp.measures.map(function (m) {
              var good = m.us == null ? null : (m.better === 'H' ? m.zip >= m.us : m.zip <= m.us);
              return '<tr><td>' + esc(m.label) + '</td><td class="' + (good == null ? '' : good ? 'g' : 'b') + '"><b>' + m.zip + '%</b></td><td>' + (m.us == null ? '\u2013' : m.us + '%') + '</td></tr>';
            }).join('') + '</table>' +
            '<p class="pc-src">Share of adults, from the CDC\u2019s <a href="https://www.cdc.gov/places/" target="_blank" rel="noopener">PLACES</a> project (2025 release). These are model-based estimates built from national surveys and Census data, not counts of actual patients. Green means better than the US average, red means worse.</p>');
        } else if (it.t === 'ww') {
          var w2 = it.h.wastewater;
          openDlg('\ud83e\udda0', 'Germs in the wastewater \u00b7 ' + (it.h.county || ''), 'Week ending ' + w2.week + ' \u00b7 ' + w2.sites + ' treatment plant' + (w2.sites === 1 ? '' : 's'),
            '<table class="sp-tb">' + w2.viruses.map(function (v) { return '<tr><td>' + esc(v.virus) + '</td><td><b>' + esc(v.level) + '</b></td><td>' + (v.trend === 'up' ? 'rising since the week before' : v.trend === 'down' ? 'falling since the week before' : v.trend === 'same' ? 'about the same as the week before' : '') + '</td></tr>'; }).join('') + '</table>' +
            '<p>Treatment plants test sewage for the viruses that cause COVID-19, flu and RSV. Levels often go up a week or two before more people get sick, so a <b>High</b> level is a good time to wash hands often, stay home when sick and keep up with vaccines.</p>' +
            '<p class="pc-src">From the CDC\u2019s <a href="https://www.cdc.gov/nwss/" target="_blank" rel="noopener">National Wastewater Surveillance System</a>. Where a county has several plants, the highest level is shown.</p>');
        } else if (it.t === 'tip') {
          var t2 = it.h.tip;
          openDlg('\ud83d\udca1', t2.title, 'Health tip of the day \u00b7 MyHealthfinder',
            (t2.image ? '<img class="wdm-big" alt="" referrerpolicy="no-referrer" src="' + esc(t2.image) + '">' : '') + '<p>' + esc(t2.summary || '') + '</p>' +
            (t2.actions || []).map(function (a) { return '<h4 class="sp-h">' + esc(a.title) + '</h4><p>' + esc(a.text) + '</p>'; }).join('') +
            '<p class="pc-src">From <a href="' + esc(safeUrl(t2.url) || 'https://odphp.health.gov/myhealthfinder') + '" target="_blank" rel="noopener">MyHealthfinder</a>, U.S. Department of Health and Human Services. For information only, not medical advice.</p>');
        } else if (it.t === 'supp') {
          var q = it.s, row = function (h, tx) { return tx ? '<h4 class="sp-h">' + h + '</h4><p>' + esc(tx) + '</p>' : ''; };
          openDlg('\ud83d\udc8a', q.title, 'Supplement facts · NIH Office of Dietary Supplements',
            '<div class="sp-dlg">' + row('What it is and what it does', q.what) +
            ((q.amounts || []).length ? '<h4 class="sp-h">How much do adults need each day?</h4>' + (q.amountNote ? '<p>' + esc(q.amountNote) + '</p>' : '') +
              '<table class="sp-tb">' + q.amounts.map(function (a) { return '<tr><td>' + esc(a[0]) + '</td><td><b>' + esc(a[1]) + '</b></td></tr>'; }).join('') + '</table>' : '') +
            row('Where you get it', q.foods) + row('Kinds of supplements', q.kinds) + row('Can it be harmful?', q.harmful) + row('Does it interact with medicines?', q.interacts) +
            '<p class="pc-src">From the <a href="' + esc(safeUrl(q.url) || 'https://ods.od.nih.gov/') + '" target="_blank" rel="noopener">NIH Office of Dietary Supplements fact sheet</a>' + (q.reviewed ? ' (reviewed ' + esc(q.reviewed) + ')' : '') +
            '. For information only, not medical advice: talk with your doctor or pharmacist before starting a supplement, especially if you take medicines, are pregnant or have a health condition.</p></div>');
        } else if (it.t === 'pd') {   // our own player: the browser's video element, no outside player or tracking
          var p = it.p;
          openDlg('📼', p.by, 'Public domain · Wikimedia Commons',
            '<div class="vd-player own"><video controls autoplay playsinline preload="metadata"' + (p.poster ? ' poster="' + esc(p.poster) + '"' : '') + '>' +
            '<source src="' + esc(p.webm) + '" type="video/webm">' + (p.mp4 ? '<source src="' + esc(p.mp4) + '" type="video/mp4">' : '') + 'Your browser can’t play this video.</video></div>' +
            '<h3 class="vd-dt">' + esc(p.title) + '</h3><p class="pc-src">A public-domain video from the ' + (p.by === 'NIH' ? 'National Institutes of Health' : 'Centers for Disease Control and Prevention') +
            ', hosted by <a href="' + esc(safeUrl(p.page) || 'https://commons.wikimedia.org/') + '" target="_blank" rel="noopener">Wikimedia Commons</a>. Plays in this site’s own player. For information only, not medical advice.</p>');
        } else if (it.t === 'chart') {
          openDlg('📊', it.c[1], 'United States · Our World in Data',
            '<img class="wdm-big" alt="' + esc(it.c[1]) + ', United States" referrerpolicy="no-referrer" src="https://ourworldindata.org/grapher/' + it.c[0] + '.png?country=~USA">' +
            '<p class="pc-src">Chart from <a href="https://ourworldindata.org/grapher/' + it.c[0] + '?country=~USA" target="_blank" rel="noopener">Our World in Data</a>, licensed CC BY 4.0. Open it there to compare other countries.</p>');
        } else {
          var v = it.v;
          setTimeout(function () { ytGuard($('#pt-dlg-body'), v.id); }, 0);
          openDlg('▶', v.by, v.at ? new Date(v.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '',
            '<div class="vd-player"><iframe src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
            '<h3 class="vd-dt">' + esc(v.title) + '</h3><p class="pc-src">Video from ' + esc(v.by) + ' on <a href="https://www.youtube.com/watch?v=' + v.id + '" target="_blank" rel="noopener">YouTube</a>. For information only, not medical advice.</p>');
        }
      });
      paint();
    });
  }

  // ---------- Today's wellness (the same daily digest as localconnect.site, read-only) ----------
  var WD_TOPICS = [
    { id: 'symptoms', icon: '🤒', heading: 'Symptoms & illness', about: 'Fatigue, headaches, stomach issues, flu and COVID-19.',
      more: [['Flu', 'https://medlineplus.gov/flu.html'], ['COVID-19', 'https://medlineplus.gov/covid19coronavirusdisease2019.html'], ['Headache', 'https://medlineplus.gov/headache.html']] },
    { id: 'mental', icon: '🧠', heading: 'Mental health', about: 'Anxiety, depression, ADHD, stress and sleep.',
      more: [['Mental health', 'https://medlineplus.gov/mentalhealth.html'], ['Sleep', 'https://medlineplus.gov/sleepdisorders.html'], ['988 Lifeline', 'https://988lifeline.org/']] },
    { id: 'weight', icon: '⚖️', heading: 'Weight loss & medications', about: 'Diet, exercise and GLP-1 drugs: eligibility, side effects, costs and coverage.',
      more: [['Weight control', 'https://medlineplus.gov/weightcontrol.html'], ['Exercise', 'https://medlineplus.gov/exerciseandphysicalfitness.html']] },
    { id: 'prevent', icon: '🛡️', heading: 'Prevention & wellness', about: 'Screenings, vaccines, hydration, nutrition and daily habits.',
      more: [['MyHealthfinder', 'https://odphp.health.gov/myhealthfinder'], ['Vaccines', 'https://medlineplus.gov/immunization.html'], ['Nutrition', 'https://medlineplus.gov/nutrition.html']] },
    { id: 'chronic', icon: '❤️', heading: 'Managing chronic conditions', about: 'High blood pressure, cholesterol, diabetes and A1C.',
      more: [['Blood pressure', 'https://medlineplus.gov/highbloodpressure.html'], ['Cholesterol', 'https://medlineplus.gov/cholesterol.html'], ['Diabetes', 'https://medlineplus.gov/diabetes.html']] }
  ];
  function openWellness(i) {
    var t = WD_TOPICS[i], W2 = S.wdState; if (!t || !W2) return;
    var sec = W2.by[t.id] || {}, st = (sec.refs || []).map(function (n) { return W2.refs[n]; }).filter(function (r) { return r && safeUrl(r.link); });
    openDlg(t.icon, t.heading, W2.day ? 'Today’s wellness news · ' + new Date(W2.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : 'Today’s wellness news',
      '<div class="wd2-focus wd2-c' + i + '"><p class="wd2-about">' + esc(t.about) + '</p>' +
      '<p class="wd2-text' + (sec.text ? '' : ' none') + '">' + esc(sec.text || 'No news on this topic today. The links below are good places to read more.') + '</p>' +
      (st.length ? '<h3 class="pc-h">Today’s stories</h3><ul class="wd2-stories">' + st.map(function (r) {
        return '<li><a href="' + esc(safeUrl(r.link)) + '" target="_blank" rel="noopener nofollow">' + (/^https:\/\//.test(r.image || '') ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(r.image) + '" onerror="this.remove()">' : '') +
          '<span><small>' + esc(r.source) + '</small><b>' + esc(r.title) + '</b></span></a></li>';
      }).join('') + '</ul>' : '') +
      '<h3 class="pc-h">Learn more</h3><div class="wd2-more">' + t.more.map(function (m) { return '<a href="' + esc(m[1]) + '" target="_blank" rel="noopener">' + esc(m[0]) + ' →</a>'; }).join('') + '</div>' +
      '<p class="wd2-note">Written by AI from today’s health headlines, so it can miss details. Not medical advice.</p></div>');
  }

  function openPolice() {
    var b = openDlg('🚓', 'Police activity', 'Loading…', '<p class="pt-empty">Loading…</p>');
    policeData().then(function (x) {
      $('#pt-dlg-sub').textContent = x && x.supported ? x.city + ' police calls for service' : 'Police activity';
      b.innerHTML = x && x.supported && x.total ? policeHTML(x) : '<p class="pt-empty">Police activity isn’t available for ' + esc((x && x.city) || 'this area') + ' yet. We add cities as they publish their police calls as open data.</p>';
    }, function () { b.innerHTML = '<p class="pt-empty">This couldn’t be loaded right now. Please try again in a moment.</p>'; });
  }
  document.addEventListener('mlc-open-police', openPolice);
  window.__mlcPortal = true;

  // ---------- Traffic closures (next to Customize). California: Caltrans lane-closure system. ----------
  function soonBtn() {
    return '<button type="button" class="pt-pol pt-soon" data-newbox><span class="pt-pol-i" aria-hidden="true">✨</span><span class="pt-pol-t"><b>Coming soon</b><small>Something new for your neighborhood</small></span></button>';
  }
  function trafficBtn() {
    return '<button type="button" class="pt-pol pt-trf" data-traffic aria-haspopup="dialog"><span class="pt-pol-i" aria-hidden="true">🚧</span>' +
      '<span class="pt-pol-t"><b>Traffic closures</b><small data-trf-sub>Checking…</small></span><span class="pt-pol-n" hidden></span></button>';
  }
  function trafficData() { if (!S.data.traffic) { var tz = S.zip; S.data.traffic = getJSON('/api/mlc-traffic?zip=' + tz).then(function (x) { return import('/assets/mlc/county.js').then(function (m) { return m.add(x, tz); }).catch(function () { return x; }); }); } return S.data.traffic; }
  function fillTraffic() {
    var b = document.querySelector('[data-traffic]'); if (!b || !S.zip) return;
    trafficData().then(function (x) {
      var sub = b.querySelector('[data-trf-sub]'), n = b.querySelector('.pt-pol-n');
      if (!x || !x.supported) { sub.textContent = 'Not available here yet'; return; }
      n.hidden = !x.total; n.textContent = x.total + ' nearby'; n.classList.toggle('hot', x.full > 0 && x.active > 0);
      sub.textContent = x.total ? (x.active ? x.active + ' happening now' : 'None right now') + (x.total - x.active ? ' · ' + (x.total - x.active) + ' in the next 24 h' : '') : 'No closures within ' + x.radius + ' mi';
      b.setAttribute('aria-label', 'Traffic closures: ' + (x.total ? x.total + ' nearby' : 'none nearby'));
    }).catch(function () { var sub = b.querySelector('[data-trf-sub]'); if (sub) sub.textContent = 'Couldn’t check right now'; });
  }
  // Dec 23: Waze's own Live Map (official embed, free): live jams, crashes, hazards and closures reported by drivers
  function openWaze() {
    var b = openDlg('🚦', 'Live traffic', 'Crashes, jams and road closures', '<p class="pt-empty">Loading the live map…</p>');
    $('#pt-dlg').classList.add('pt-wide');
    Promise.resolve(S.data.facts).then(function (f) {
      var lat = f && f.lat, lon = f && f.lon;
      if (lat == null) { b.innerHTML = '<p class="pt-empty">The live map couldn’t find this area.</p>'; return; }
      // Dec 26: Waze's embed only shows what its drivers happen to report, so the official live incident list leads and our map shows everything together
      $('#pt-dlg-sub').textContent = 'Around ' + (f.name ? f.name + ', ' + f.state : 'you') + ' · crashes, jams and road closures';
      var ll = (+lat).toFixed(5) + '%2C' + (+lon).toFixed(5);
      b.innerHTML = '<div class="wz-top">' + (window.parent !== window ? '<button type="button" class="pt-btn pt-btn-sm" data-wz-map>🗺️ See it all on our map</button>' : '') +
          '<button type="button" class="pt-btn pt-btn-sm ghost" data-open-traffic>🚧 All closures, now and planned</button>' +
          '<a class="pt-btn pt-btn-sm ghost" href="https://ul.waze.com/ul?ll=' + ll + '&navigate=no&zoom=13" target="_blank" rel="noopener">Open in Waze ↗</a></div>' +
        '<p class="pt-small wz-note">Our map shows live speeds on every road, crashes and closures, Caltrans highway cameras and power outages.</p>' +
        '<div class="wz-link" hidden></div>' +
        '<div class="wz-box"><button type="button" class="pt-btn pt-btn-sm ghost" data-wz-show>Show Waze driver reports</button> <small>police and hazards, as drivers report them</small></div>';
      // Dec 29: Waze's map loads only when asked for; the closures and incidents we have lead
      b.querySelector('[data-wz-show]').addEventListener('click', function () {
        b.querySelector('.wz-box').innerHTML = '<iframe class="wz-frame" title="Waze Live Map" src="https://embed.waze.com/iframe?zoom=13&lat=' + (+lat).toFixed(5) + '&lon=' + (+lon).toFixed(5) + '&ct=livemap" allowfullscreen></iframe>';
      });
      liveTraffic(b, true);
    }).catch(function () { b.innerHTML = '<p class="pt-empty">The live map couldn’t be loaded right now.</p>'; });
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-open-waze]')) openWaze();
    if (e.target.closest('[data-wz-map]')) { $('#pt-dlg').close(); try { parent.postMessage({ type: 'mlc-show-cf' }, location.origin); } catch (x) { /* not framed */ } }
    if (e.target.closest('[data-open-traffic]')) openTraffic();
  });
  // Dec 23: live incidents from TomTom (crashes, jams, closures, roadworks), shown above the Caltrans closures when set up
  function liveTraffic(b, withRoads) {
    Promise.all([getJSON('/api/mlc-tt?zip=' + S.zip).catch(function () { return null; }), withRoads ? trafficData().catch(function () { return null; }) : null]).then(function (r) {
      var t = r[0], x = r[1]; if (!document.body.contains(b)) return;
      var C = ((x && x.closures) || []).filter(function (c) { return c.now && !c.ended; }).sort(function (a, c) { return /full/i.test(c.type) - /full/i.test(a.type) || a.mi - c.mi; });
      var roads = C.length ? '<section class="wz-roads"><h3 class="pc-h">🚧 Closed or under work now <small>' + C.length + ' within ' + esc(x.radius) + ' miles</small></h3><ul class="tr-list">' + C.map(trafficRow).join('') + '</ul></section>' : '';
      var put = function (h) { var w = b.querySelector('.wz-link'); if (w) w.insertAdjacentHTML('afterend', h); else b.insertAdjacentHTML('afterbegin', h); };
      if (!t || !t.configured || t.error) { if (withRoads) put(roads || '<p class="pt-empty">Live incidents couldn’t be checked right now.</p>'); return; }
      var IC = { Crash: '💥', Jam: '🐢', 'Road closed': '⛔', 'Lane closed': '🚧', Roadworks: '👷', 'Broken-down vehicle': '🚗', Flooding: '🌊', Fog: '🌫️', Ice: '🧊', 'Dangerous conditions': '⚠️' };
      var L = (t.incidents || []).slice(0, 25).map(function (i) {
        return '<li class="tt-i' + (i.mag >= 3 ? ' hi' : '') + '"><span class="ic" aria-hidden="true">' + (IC[i.cat] || '⚠️') + '</span><span><b>' + esc(i.cat + (i.roads ? ' · ' + i.roads : '')) + '</b>' +
          '<span class="meta">' + esc([i.from && i.to ? i.from + ' → ' + i.to : i.from || i.desc, i.delay ? Math.round(i.delay / 60) + ' min delay' : '', i.sev, i.mi + ' mi away'].filter(Boolean).join(' · ')) + '</span></span></li>';
      }).join('');
      var html = '<section class="tt-live-box"><h3>🔴 Live right now <small>' + esc((t.total || 0) + ' incident' + (t.total === 1 ? '' : 's') + ' within 10 miles · TomTom · updated ' + ago(t.at)) + '</small></h3>' +
        (L ? '<ul class="tt-list">' + L + '</ul>' : '<p class="pt-empty">No crashes or jams reported right now' + (C.length ? '. See the closures below.' : '.') + '</p>') + '</section>';
      put(html + roads);
    }).catch(function () { /* not set up */ });
  }
  // one closure as a list row (Traffic closures and Live traffic)
  function trafficRow(c) {
      var tm = function (t) { return t ? new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''; };
      var cap = function (t) { return String(t || '').toLowerCase().replace(/\b[a-z]/g, function (m) { return m.toUpperCase(); }).replace(/\b(Sr|Us|I)\b/g, function (m) { return m.toUpperCase(); }); };
      var row = function (c) {
        if (c.src) return '<li class="' + (c.type === 'Full' ? 'full' : '') + '"><span class="tr-rt" aria-hidden="true">🚧</span><span class="tr-d"><b>' + esc(c.route + (c.dir ? ' ' + c.dir : '')) + ' · ' + (c.type === 'Full' ? 'Road closed' : c.type === 'Work' ? 'Road work' : 'Some lanes closed') + '</b>' +
          (c.note ? '<span class="w">' + esc(c.note) + '</span>' : '') + (c.alt ? '<span class="w">↪ Other route: ' + esc(c.alt) + '</span>' : '') +
          '<span class="t">' + (c.now ? '<em class="on">Now</em>' : '<em>' + esc(tm(c.start)) + '</em>') + (c.end ? ' until ' + esc(new Date(c.end).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) : '') + ' · ' + esc(c.by || c.src) + ' · ' + esc(c.mi) + ' mi away</span></span></li>';
        var full = /full/i.test(c.type), shield = String(c.route || '').replace(/^SR-?/, 'SR ').replace(/^I-?/, 'I-').replace(/^US-?/, 'US ');
        return '<li class="' + (full ? 'full' : '') + '"><span class="tr-rt' + (/^I/.test(c.route) ? ' i' : /^US/.test(c.route) ? ' us' : '') + '">' + esc(shield) + '</span>' +
          '<span class="tr-d"><b>' + esc(c.dir ? c.dir.replace(/bound$/i, '') + 'bound' : '') + (c.dir ? ' · ' : '') + esc(c.type ? c.type + (/closure/i.test(c.type) ? '' : ' closure') : 'Closure') + (c.lanes && !full ? ' · ' + esc(lanesTxt(c.lanes)) : '') + '</b>' +
          '<span class="w">📍 ' + esc(cap(c.from)) + (c.to && c.to !== c.from ? ' → ' + esc(cap(c.to)) : '') + (c.near ? ' · near ' + esc(cap(c.near)) : '') + '</span>' +
          '<span class="t">' + (c.now ? '<em class="on">Now</em>' : c.ended ? '<em>Reopened</em> ' + esc(tm(c.end)) + ' · was from ' + esc(tm(c.start)) : '<em>' + esc(tm(c.start)) + '</em>') + (c.ended ? '' : c.open_ended ? ' until further notice' : c.end ? ' until ' + esc(tm(c.end)) : '') +
          (c.work ? ' · ' + esc(c.work) : '') + (delayOk(c.delay) && c.delay !== '0' ? ' · delay ' + esc(c.delay) + ' min' : '') + ' · ' + esc(c.mi) + ' mi away</span></span></li>';
      };
      var lanesTxt = function (l) {
        var m = String(l).match(/^(.*) of (\d+) lanes$/); if (!m) return l;
        var parts = m[1].split(/,\s*/).map(function (p) { return p.replace(/^RShoulder$/i, 'right shoulder').replace(/^LShoulder$/i, 'left shoulder').replace(/^Bike Lane$/i, 'bike lane').replace(/^Left Turn$/i, 'left-turn lane').replace(/^Right Turn$/i, 'right-turn lane').replace(/^(\d+)$/, 'lane $1'); });
        return parts.join(', ') + ' closed (of ' + m[2] + ')';
      };
      var delayOk = function (d) { return /^\d+$/.test(d || ''); };
      return row(c);
  }
  function openTraffic() {
    var b = openDlg('🚧', 'Traffic closures', 'Checking…', '<p class="pt-empty">Loading…</p>');
    var wz = '<p class="wz-link"><button type="button" class="pt-btn pt-btn-sm" data-open-waze>🚦 Live traffic now</button></p>';
    trafficData().then(function (x) { setTimeout(function () { liveTraffic(b); }, 0);
      if (!x || !x.supported) {
        $('#pt-dlg-sub').textContent = (x && x.place ? x.place + ', ' + x.state : 'This area');
        b.innerHTML = wz + '<p class="pt-empty">This state doesn’t have an official road-work feed on our site yet. Live crashes and closures from TomTom still show on the map.</p>'; return;
      }
      $('#pt-dlg-sub').textContent = 'Within ' + x.radius + ' miles of ' + x.place + ', ' + x.state + ' · checked ' + ago(x.at);
      var row = trafficRow;
      var now = x.closures.filter(function (c) { return c.now; }), later = x.closures.filter(function (c) { return !c.now && !c.ended; }), done = x.closures.filter(function (c) { return c.ended; });
      b.innerHTML = wz + '<div class="pc-stats">' +
          '<div class="a"><b>' + num(x.active) + '</b><span>happening now</span></div>' +
          '<div class="u"><b>' + num(x.total - x.active) + '</b><span>starting in the next 48 h</span></div>' +
          '<div><b>' + num(x.full) + '</b><span>full road closures</span></div></div>' +
        (x.total ? '' : '<p class="pt-empty">No ' + ((x.counties || []).length ? 'road' : 'highway') + ' closures within ' + x.radius + ' miles right now or in the next 48 hours.</p>') +
        (now.length ? '<h3 class="pc-h">Happening now</h3><ul class="tr-list">' + now.map(row).join('') + '</ul>' : '') +
        (later.length ? '<h3 class="pc-h">Coming up <small>next 48 hours</small></h3><ul class="tr-list">' + later.map(row).join('') + '</ul>' : '') +
        (done.length ? '<h3 class="pc-h">Reopened <small>past 24 hours</small></h3><ul class="tr-list">' + done.map(row).join('') + '</ul>' : '') +
        '<p class="pc-src">' + (x.state !== 'CA' ? 'Road work and closures from ' + (x.states || []).map(function (c) { return '<a href="' + esc(c.link) + '" target="_blank" rel="noopener">' + esc(c.name) + '</a>'; }).join(', ') + ', through the U.S. DOT Work Zone Data Feed Registry. Dates are planned and can change.</p>' : 'State highways and freeways, from the <a href="' + esc(safeUrl(x.source) || 'https://quickmap.dot.ca.gov/') + '" target="_blank" rel="noopener">Caltrans lane-closure system</a>.' + (x.counties || []).concat(x.states || []).map(function (c) { return ' Local roads: <a href="' + esc(c.link) + '" target="_blank" rel="noopener">' + esc(c.name) + '</a>.'; }).join('') + ((x.counties || []).length ? '' : ' City streets aren’t included.') + ' Live map: <a href="https://quickmap.dot.ca.gov/" target="_blank" rel="noopener">Caltrans QuickMap</a>.</p>');
    }, function () { b.innerHTML = '<p class="pt-empty">Closures couldn’t be loaded right now. Please try again in a moment.</p>'; });
  }

  // ---------- Local video (Dec 21): clips play in YouTube's privacy-enhanced player, in the big dialog ----------
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-vd]'); if (!c || !S.vids) return;
    var v = S.vids[+c.getAttribute('data-vd')]; if (!v || !/^[\w-]{11}$/.test(v.id)) return;
    setTimeout(function () { ytGuard($('#pt-dlg-body'), v.id); }, 0);
    openDlg('▶', v.by, v.at ? new Date(v.at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '',
      '<div class="vd-player"><iframe src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
      '<h3 class="vd-dt">' + esc(v.title) + '</h3><p class="pc-src">Video from ' + esc(v.by) + ' on <a href="https://www.youtube.com/watch?v=' + v.id + '" target="_blank" rel="noopener">YouTube</a>.</p>');
  });
  $('#pt-dlg').addEventListener('close', function () { if (this.open) return; var f = $('#pt-dlg-body iframe'); if (f) f.remove(); var vv = $('#pt-dlg-body video'); if (vv) { vv.pause(); vv.remove(); } });   // stop the clip when the dialog closes
  // All / local / USA tabs on the video panel
  document.addEventListener('click', function (e) {
    var tb = e.target.closest && e.target.closest('[data-vt]'); if (!tb) return;
    var w = tb.closest('.pt-w'), want = tb.getAttribute('data-vt'), row = w && w.querySelector('.vd-row'); if (!row) return;
    [].slice.call(w.querySelectorAll('[data-vt]')).forEach(function (b) { b.setAttribute('aria-pressed', b === tb ? 'true' : 'false'); });
    [].slice.call(row.children).forEach(function (c) { c.hidden = want !== 'all' && c.getAttribute('data-sc') !== want; });
    row.scrollLeft = 0; row.dispatchEvent(new Event('scroll'));
  });
  // Arrows at both ends of the clip strip: they page through every clip and hide at the ends
  function vdArrows(box) {
    var row = box.querySelector('.vd-row'); if (!row || row.dataset.arr) return; row.dataset.arr = '1';
    var l = box.querySelector('.vd-arr.l'), r = box.querySelector('.vd-arr.r');
    function upd() { var max = row.scrollWidth - row.clientWidth - 2; l.hidden = row.scrollLeft <= 2; r.hidden = row.scrollLeft >= max; }
    [l, r].forEach(function (a) { a.addEventListener('click', function () { row.scrollBy({ left: +a.dataset.dir * row.clientWidth * 0.9, behavior: 'smooth' }); }); });
    row.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
    [].slice.call(row.querySelectorAll('img')).forEach(function (im) { im.addEventListener('load', upd, { once: true }); });
    // Dec 25: the strip moves one clip to the left every 6 seconds (back to the start at the end); it waits while you point at it or use it
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var hold = false, last = 0;
    box.addEventListener('mouseenter', function () { hold = true; }); box.addEventListener('mouseleave', function () { hold = false; });
    box.addEventListener('focusin', function () { hold = true; }); box.addEventListener('focusout', function () { hold = false; });
    row.addEventListener('pointerdown', function () { last = Date.now(); }, { passive: true });
    [l, r].forEach(function (a) { a.addEventListener('click', function () { last = Date.now(); }); });
    var tick = setInterval(function () {
      if (!row.isConnected) return clearInterval(tick);
      if (hold || document.hidden || Date.now() - last < 15000 || ($('#pt-dlg') && $('#pt-dlg').open)) return;
      var card = row.firstElementChild, step = card ? card.getBoundingClientRect().width + (parseFloat(getComputedStyle(row).columnGap) || 12) : row.clientWidth / 4;
      if (row.scrollLeft >= row.scrollWidth - row.clientWidth - 4) row.scrollTo({ left: 0, behavior: 'smooth' });
      else row.scrollBy({ left: step, behavior: 'smooth' });
    }, 6000);
  }
  // Dec 25: links to a few news sites, to the right of the headlines (plain links; nothing is loaded from them)
  var NEWS_PUBS = [['TH', 'Taste of Home', 'https://www.tasteofhome.com/', 'p-th'], ['N', 'Newsweek', 'https://www.newsweek.com/', 'p-nw'], ['NBC', 'NBC News', 'https://www.nbcnews.com/', 'p-nbc'],
    ['BBC', 'BBC', 'https://www.bbc.com/news', 'p-bbc'], ['CNBC', 'CNBC', 'https://www.cnbc.com/', 'p-cnbc']];
  function newsPubs() {
    return '<button type="button" class="nw-tv" data-newstv>📺 News TV</button><span class="nw-hpubs" aria-label="More news sites">' + NEWS_PUBS.map(function (p) {
      return '<a href="' + p[2] + '" target="_blank" rel="noopener" title="' + esc(p[1]) + ' (opens in a new tab)" aria-label="' + esc(p[1]) + '"><span class="nw-b ' + p[3] + '" aria-hidden="true">' + p[0] + '</span><span class="nw-n">' + esc(p[1]) + '</span></a>';
    }).join('') + '</span>';
  }
  // Dec 25: "Did you know?" panel: hundreds of facts from Wikipedia's Did you know section (the last three months, CC BY-SA)
  // and "On this day" history, sorted into topics by their wording; facts already seen go last
  var FX = { all: null, tab: 'all', i: 0, timer: 0 };
  var FX_TABS = [['all', 'All'], ['history', 'History'], ['geo', 'Geography & travel'], ['politics', 'Politics'], ['science', 'Science & nature'], ['arts', 'Arts & culture'], ['sports', 'Sports'], ['today', 'On this day']];
  var FX_RULES = {
    politics: /\b(election|elected|senator|senate|congress|parliament|minister|president|prime|governor|mayor|politic|party|legislat|vote|campaign|diplomat|ambassador|government|law|court|judge|constitution)/i,
    sports: /\b(football|soccer|cricket|baseball|basketball|hockey|tennis|golf|olymp|athlete|racing|race|boxer|boxing|wrestl|rugby|cyclist|swimmer|goal|league|championship|medal|coach|tournament|chess)/i,
    science: /\b(species|genus|plant|animal|bird|fish|insect|frog|snake|spider|fungus|flower|tree|dinosaur|fossil|scientist|physic|chemi|biolog|astronom|asteroid|planet|star|galaxy|disease|virus|medic|doctor|gene|mathemat|invent|discover|engineer|volcano|earthquake|climate)/i,
    geo: /\b(river|mountain|island|lake|village|town|city|country|province|county|desert|valley|coast|bay|sea|ocean|beach|forest|park|bridge|railway|railroad|station|airport|road|highway|hotel|museum|castle|church|cathedral|temple|mosque|palace|tower|tourist|travel|lighthouse|canal|harbou?r|waterfall)/i,
    arts: /\b(film|movie|song|album|music|singer|band|novel|book|poem|poet|author|writer|painting|painter|artist|sculpt|actor|actress|opera|ballet|theat|play\b|television|tv|anime|manga|game|comic|photograph|architect|composer|dance)/i,
    history: /\b(century|war|battle|ancient|empire|emperor|king|queen|prince|princess|dynasty|medieval|colonial|revolution|soldier|army|navy|castle|1[0-8]\d\d|19[0-5]\d|bc\b|archaeolog|knight|pharaoh|roman|viking)/i
  };
  function fxTopic(t) { var k = []; Object.keys(FX_RULES).forEach(function (r) { if (FX_RULES[r].test(t)) k.push(r); }); return k; }
  function fxMonths() {
    var M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], d = new Date();
    return [0, 1, 2].map(function (k) { var x = new Date(d.getFullYear(), d.getMonth() - k, 1); return x.getFullYear() + '/' + M[x.getMonth()]; });
  }
  function fxLoad() {
    if (FX.all) return FX.all;
    var hooks = function (page) {
      return fetch('https://en.wikipedia.org/w/api.php?action=parse&format=json&origin=*&prop=text&disablelimitreport=1&page=' + encodeURIComponent('Wikipedia:Did you know archive/' + page))
        .then(function (r) { return r.json(); }).then(function (j) {
          if (!j || !j.parse) return [];
          var doc = new DOMParser().parseFromString(j.parse.text['*'], 'text/html');
          return [].slice.call(doc.querySelectorAll('li')).map(function (li) {
            var t = li.textContent.replace(/\s+/g, ' ').trim(); if (!/^\.\.\.\s*that\b/.test(t)) return null;
            t = t.replace(/^\.\.\.\s*that\s*/, '').replace(/\s*\((pictured|shown|depicted|illustrated|audio featured|video featured)[^)]*\)/gi, '').replace(/\s+([,?.])/g, '$1');
            var a = li.querySelector('b a[href^="/wiki/"]') || li.querySelector('a[href^="/wiki/"]');
            return { t: 'Did you know that ' + t, w: a ? a.getAttribute('href').slice(6) : '', k: fxTopic(t) };
          }).filter(Boolean);
        }).catch(function () { return []; });
    };
    var d = new Date(), mm = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0'), m = fxMonths();
    var otd = fetch('https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/' + mm + '/' + dd).then(function (r) { return r.json(); }).then(function (j) {
      return (j.events || []).map(function (e) {
        var pg = (e.pages || [])[0];
        return { t: 'On this day in ' + e.year + ': ' + e.text, w: pg && pg.titles ? pg.titles.canonical : '', k: ['today', 'history'].concat(fxTopic(e.text)) };
      });
    }).catch(function () { return []; });
    FX.all = Promise.all([hooks(m[0]), hooks(m[1]), hooks(m[2]), otd]).then(function (r) {
      var L = r[0].concat(r[1], r[2], r[3]), u = {};
      L = L.filter(function (f) { if (u[f.t]) return false; u[f.t] = 1; return true; });
      for (var i = L.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = L[i]; L[i] = L[j]; L[j] = x; }
      var seen = fxSeen(); return L.filter(function (f) { return seen.indexOf(f.t.slice(18, 66)) < 0; }).concat(L.filter(function (f) { return seen.indexOf(f.t.slice(18, 66)) >= 0; }));
    });
    return FX.all;
  }
  function fxSeen() { try { return JSON.parse(localStorage.getItem('mlc-fx-seen') || '[]'); } catch (e) { return []; } }
  function fxMark(t) { try { var a = fxSeen(), k = t.slice(18, 66); if (a.indexOf(k) < 0) { a.push(k); localStorage.setItem('mlc-fx-seen', JSON.stringify(a.slice(-1500))); } } catch (e) { /* storage blocked */ } }
  // Dec 29: the TV window (Market TV, News TV): the networks' own free live streams and newest clips, in YouTube's player.
  // o: into (where it goes), live [[channel, name, linkOnly]], sets [[feed query, label]], onlyClips (player hidden until one is picked), noChans, noClips, note
  // A live channel that isn't streaming (or may not play on other sites) answers with an error: then its newest clip plays instead
  var TV_OFF = {};
  // Dec 30: a channel with several live shows at once is refused by YouTube's "whatever is live" link (error 150): play its round-the-clock stream by its own ID
  var TV_STREAM = { UCEAZeUIeJs0IjQiqTCdVSIg: 'KQp-e_XQnDE' };
  function tvPage(ch) { return 'https://www.youtube.com/' + (TV_STREAM[ch] ? 'watch?v=' + TV_STREAM[ch] : 'channel/' + ch + '/live'); }
  function tvSrc(ch) { return 'https://www.youtube-nocookie.com/embed/' + (TV_STREAM[ch] ? TV_STREAM[ch] + '?from=live_stream' : 'live_stream?channel=' + ch) + '&autoplay=1&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin); }
  function tvClipSrc(id) { return 'https://www.youtube-nocookie.com/embed/' + id + '?enablejsapi=1&origin=' + encodeURIComponent(location.origin) + '&autoplay=1&rel=0&playsinline=1'; }
  function tvWatch(f, ch, fail) {
    function hear(e) {
      if (!f.isConnected || f.__ch !== ch) return removeEventListener('message', hear);
      if (e.source !== f.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m && m.event === 'onError') { removeEventListener('message', hear); f.__ch = ''; TV_OFF[ch] = 1; fail(); }
    }
    f.__ch = ch; addEventListener('message', hear);
    f.addEventListener('load', function () { if (f.__ch === ch) f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); }, { once: true });
  }
  // "KTVU FOX 2 San Francisco" -> "KTVU FOX 2", "ABC7 News Bay Area" -> "ABC7"
  function tvShort(n) {
    var w = n.replace(/\b(News|Action|Eyewitness|The)\b/g, '').split(/\s+/).filter(Boolean), o = w[0] || n;
    for (var i = 1; i < w.length && !/\d$/.test(o) && /^([A-Z]{2,4}|\d+)$/.test(w[i]); i++) o += ' ' + w[i];
    return o;
  }
  // stations near the visitor as channels: [channel, name, 0, newest clip]
  // stations seen streaming live around the clock (Dec 29) go first; stations known only by their clips go last ("clip:" instead of a channel)
  var TV_247 = { 'UCVhtkN7-c8mA8GXEoxS4YQw': 1, UCinjnmQEwCddOudyCC1v7qA: 1, 'UC-BSVXejMFhhml4V_VyoGxg': 1 };
  function localChans(l, x) {
    var out = [], have = {};
    ((l && l.stations) || []).filter(function (s) { return s.ch; }).forEach(function (s) {
      have[s.by] = 1; out.push([s.ch, tvShort(s.by), 0, (l.items || []).filter(function (v) { return v.by === s.by; })[0] || null]);
    });
    out.sort(function (a, b) { return (TV_247[b[0]] || 0) - (TV_247[a[0]] || 0); });
    ((x && x.items) || []).filter(function (v) { return v.scope === 'local' && !isWxVid(v); }).sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }).forEach(function (v) {
      if (have[v.by]) return; have[v.by] = 1; TV_OFF['clip:' + v.by] = 1; out.push(['clip:' + v.by, tvShort(v.by), 0, v]);
    });
    return out;
  }
  function localTV() { return Promise.all([localRaw(), localVids(S.data).catch(function () { return null; })]).then(function (r) { return { l: r[0], ch: localChans(r[0], r[1]) }; }); }
  // Jan 2: which stream each national channel is showing right now (live-tv), so the player gets the exact one instead of "whatever is live"
  function tvLive() {
    if (tvLive.p && Date.now() - tvLive.t < 5 * 60e3) return tvLive.p; tvLive.t = Date.now();
    return tvLive.p = getJSON(SB + '/functions/v1/live-tv?ch=UCIALMKvObZNtJ6AmdCLP7Lg,UCEAZeUIeJs0IjQiqTCdVSIg,UCeY0bbntWzzVIaj2z3QigXg,UCknLrEdhRCp1aegoMqRaCZg,UCQfwfsi5VrQ8yKZ-UWmAEFg,UCNye-wNBqNL5ZzHSJj3l8Bg,UCVhtkN7-c8mA8GXEoxS4YQw,UCinjnmQEwCddOudyCC1v7qA,UC-BSVXejMFhhml4V_VyoGxg').then(function (x) {
      for (var c in (x && x.live) || {}) if (x.live[c]) { TV_STREAM[c] = x.live[c]; delete TV_OFF[c]; } }, function () { tvLive.t = 0; });
  }
  function tvWindow(o) {
    if (!o.onlyClips && !o.ready) {      // a moment at most; then play with what we know
      var ph = document.createElement('p'); ph.className = 'mv-note'; ph.textContent = 'Finding the live stream…'; o.into.innerHTML = ''; o.into.appendChild(ph); o.ready = 1;
      var go = function () { if (!o.going && ph.isConnected) { o.going = 1; tvWindow(o); } }; tvLive().then(go); return void setTimeout(go, 3500);
    }
    document.dispatchEvent(new Event('mlc-tv-stop'));      // one sound at a time: the players in the panels stop
    var src = function (v) { return v.live && TV_OFF[v.live] && v.clip ? tvClipSrc(v.clip.id) : v.live ? tvSrc(v.live) : tvClipSrc(v.id); };
    var href = function (v) { return v.live && TV_OFF[v.live] && v.clip ? 'https://www.youtube.com/watch?v=' + v.clip.id : v.live ? tvPage(v.live) : 'https://www.youtube.com/watch?v=' + v.id; };
    var n0 = o.start || 0, v0 = { live: o.live[n0][0], title: o.live[n0][1] + ' live', clip: o.live[n0][3] }, clips = [], set = o.set || o.sets[0][0], turn = 0, picked = 0;
    var html = '<div class="mk-tvw"><div class="mk-live" role="group" aria-label="Channels"' + (o.noChans ? ' hidden' : '') + '>' + o.live.map(function (l, i) {
        return l[2] ? '<a href="' + href({ live: l[0] }) + '" target="_blank" rel="noopener" title="Plays on YouTube, in a new tab">' + esc(l[1]) + ' ↗</a>'
          : '<button type="button" data-tvl="' + i + '" aria-pressed="' + (i === n0 && !o.onlyClips) + '">' + (l.length > 3 ? '📍 ' + esc(l[1]) : '🔴 ' + esc(l[1]) + ' live') + '</button>'; }).join('') +
      '</div>' +
      '<div class="mk-pl"' + (o.onlyClips ? ' hidden' : '') + '><div class="vd-player"><iframe src="' + (o.onlyClips ? 'about:blank' : src(v0)) + '" title="' + esc(v0.title) + '" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
      '<a class="vd-yt" target="_blank" rel="noopener" href="' + href(v0) + '">⛶ Watch full screen on YouTube ↗</a><p class="mv-note mk-off" role="status" hidden></p></div>' +
      '<div class="mk-tvh"' + (o.noClips ? ' hidden' : '') + '><h3>New clips</h3>' + (o.sets.length > 1 ? '<span class="pt-seg" role="group" aria-label="Which clips">' + o.sets.map(function (x) { return '<button type="button" data-tvs="' + x[0] + '" aria-pressed="' + (x[0] === set) + '">' + esc(x[1]) + '</button>'; }).join('') + '</span>' : '') + '</div>' +
      '<div class="mk-clips"' + (o.noClips ? ' hidden' : '') + '></div><p class="pc-src">Videos play from each channel on YouTube, which may show ads. ' + esc(o.note || '') + '</p></div>';
    var d = o.into; d.innerHTML = html;
    var w = d.querySelector('.mk-tvw'), f = w.querySelector('iframe'), yt = w.querySelector('.vd-yt'), box = w.querySelector('.mk-clips');
    function leave() { setTimeout(function () { $('#pt-dlg').close(); }, 50); }
    function watch(v) {
      f.__ch = ''; var note = w.querySelector('.mk-off'); note.hidden = true;
      if (v.live && !v.clip) tvWatch(f, v.live, function () {            // refused or off the air: its newest clip instead, and say so
        var nm = v.title.replace(/ live$/, ''), tries = 0, mine = picked;
        (function pick() {
          if (!f.isConnected || picked !== mine) return;
          var c = clips.filter(function (x) { return x.by && x.by.indexOf(nm) === 0; })[0]; if (!c && !clips.length && tries++ < 12) return setTimeout(pick, 500);
          note.textContent = nm + '’s live stream isn’t playing here right now.' + (c ? ' This is its newest clip.' : ' Try the YouTube link above, or pick a clip below.'); note.hidden = false;
          if (c) { f.src = tvClipSrc(c.id); f.title = c.title; yt.href = href(c); }
        })();
      });
      if (v.live && v.clip && !TV_OFF[v.live]) tvWatch(f, v.live, function () { f.src = tvClipSrc(v.clip.id); f.title = v.clip.title; yt.href = href(v.clip); }); }
    if (!o.onlyClips) watch(v0);
    function play(v, el) {
      w.querySelector('.mk-pl').hidden = false; picked++; watch(v); f.src = src(v); f.title = v.title; yt.href = href(v);
      w.querySelectorAll('[data-tvl], [data-tvc]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === el)); });
      $('#pt-dlg-body').scrollTop = 0;
    }
    function load() {
      var my = ++turn; box.innerHTML = '<p class="mv-note">Loading clips…</p>';
      getJSON(SB + (set.charAt(0) === '/' ? set : '/functions/v1/market-videos' + set)).then(function (x) {
        if (my !== turn) return; clips = (x && x.items) || [];
        box.innerHTML = clips.length ? clips.map(function (c, i) { return '<button type="button" data-tvc="' + i + '" aria-pressed="false"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + ytThumb(c.id, 'mq') + '"><b>' + esc(c.title) + '</b><small>' + esc(c.by) + (c.at ? ' · ' + ago(c.at) : '') + '</small></button>'; }).join('') : '<p class="mv-note">No new clips right now.</p>';
      }).catch(function () { if (my === turn) box.innerHTML = '<p class="mv-note">Clips couldn’t load right now. The live channels still work.</p>'; });
    }
    w.addEventListener('click', function (e) {
      var l = e.target.closest('[data-tvl]'), c = e.target.closest('[data-tvc]'), s = e.target.closest('[data-tvs]');
      if (e.target.closest('.vd-yt, .mk-live a')) return leave();
      if (s) { set = s.dataset.tvs; w.querySelectorAll('[data-tvs]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === s)); }); return load(); }
      if (l) play({ live: o.live[+l.dataset.tvl][0], title: o.live[+l.dataset.tvl][1] + ' live', clip: o.live[+l.dataset.tvl][3] }, l);
      else if (c) play(clips[+c.dataset.tvc], c);
    });
    load();
  }
  // Jan 1: one big window with tabs (News TV, Your money), like Movies and Weather. tabs: [[key, label]]; go(key, box) fills the space under them.
  function tabWin(o) {
    var dlg = $('#pt-dlg'), d = openDlg(o.ico, o.title, o.sub, '<div class="tw"><div class="tw-t" role="group" aria-label="' + esc(o.title) + ' views">' + o.tabs.map(function (t) { return '<button type="button" data-tw="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div class="tw-b"></div></div>'), root = d.querySelector('.tw'), box = root.querySelector('.tw-b'); dlg.classList.add('pt-wide', 'tw-big', o.cls);
    function stop() { box.querySelectorAll('.mk-pl iframe').forEach(function (f) { if (f.getAttribute('src') === 'about:blank') return; f.__ch = ''; f.src = 'about:blank'; f.closest('.mk-pl').hidden = true; box.querySelectorAll('[data-tvl], [data-tvc]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); }); }   // the radio started, or the window closed
    function shut(e) { if (e.target === dlg || e.target.closest('[data-dlg-close]')) stop(); }
    function off() { if (dlg.open && root.isConnected) return; stop(); dlg.removeEventListener('close', off); dlg.removeEventListener('click', shut, true); document.removeEventListener('mlc-tv-stop', stop); }
    function set(k) { root.querySelectorAll('.tw-t [data-tw]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.tw === k)); }); stop(); box.innerHTML = ''; d.scrollTop = 0; o.go(k, box); }
    root.addEventListener('click', function (e) { var t = e.target.closest('[data-tw]'); if (t) set(t.dataset.tw); });
    dlg.addEventListener('close', off); dlg.addEventListener('cancel', stop, { once: true }); dlg.addEventListener('click', shut, true); document.addEventListener('mlc-tv-stop', stop); set(o.tab);
  }
  function twPanel(k, name, sub, mark) { return '<button type="button" data-tw="' + k + '"><span class="pc" data-pic="' + k + '">' + (mark || '') + '<em aria-hidden="true">▶</em></span><span class="tx"><b>' + name + '</b><small data-say="' + k + '">' + sub + '</small></span></button>'; }
  function twPic(box, k, clip, say) { var p = box.querySelector('[data-pic="' + k + '"]'), t = box.querySelector('[data-say="' + k + '"]'); if (p && clip) p.insertAdjacentHTML('afterbegin', '<img alt="" referrerpolicy="no-referrer" src="' + ytThumb(clip.id, 'hq') + '">'); if (t && say) t.textContent = say; }
  var NEWS_LIVE = [['UCeY0bbntWzzVIaj2z3QigXg', 'NBC News'], ['UCknLrEdhRCp1aegoMqRaCZg', 'DW'], ['UCQfwfsi5VrQ8yKZ-UWmAEFg', 'France 24'], ['UCNye-wNBqNL5ZzHSJj3l8Bg', 'Al Jazeera'], ['UCBi2mrWuNuyYy4gbM6fU18Q', 'ABC live', 1], ['UCJg9wBPyKMNA5sRDnvzmkdg', 'LiveNOW from FOX', 1]];
  function openNewsTV(ch, tab) {      // ch: which channel to start on; tab: h (overview), l (local), n (national), c (new clips)
    localTV().then(function (t) {
      var l = t.l, loc = t.ch, all = loc.concat(NEWS_LIVE), LS = l && l.items && l.items.length ? [[l.q, 'Local']] : [], NS = [['?set=news&edition=us', 'USA'], ['?set=news&edition=world', 'World']], T = [['h', '📺 Overview']]; if (loc.length) T.push(['l', '📍 Local stations']); T.push(['n', '🔴 National'], ['c', '🎬 New clips']);
      var nth = function (L) { for (var i = 0; i < L.length; i++) if (L[i][0] === ch) return i; return 0; }, note = 'A local station (📍) plays live when it is streaming, otherwise its newest clip.';
      tabWin({ cls: 'tw-news', ico: '📺', title: 'News TV', sub: 'Local stations, free live news channels and the newest clips', tabs: T, tab: tab === 'l' && !loc.length ? 'n' : tab || 'h', go: function (k, box) {
        if (k === 'l') return tvWindow({ into: box, live: loc, start: nth(loc), sets: LS.length ? LS : NS, note: note }); if (k === 'n') return tvWindow({ into: box, live: NEWS_LIVE, start: nth(NEWS_LIVE), sets: NS }); if (k === 'c') return tvWindow({ into: box, live: all, sets: LS.concat(NS), onlyClips: true, noChans: true });
        box.innerHTML = '<div class="tw-f"><div class="tw-m"></div><div class="tw-p">' + (loc.length ? twPanel('l', 'Local stations', esc(names5(loc))) : '') + twPanel('n', 'National', esc(names5(NEWS_LIVE)), '<i class="lv">🔴 LIVE</i>') + twPanel('c', 'New clips', 'The newest from every channel') + '</div></div>';
        tvWindow({ into: box.querySelector('.tw-m'), live: all, start: nth(all), sets: NS, noClips: true, note: loc.length ? note : '' });
        if (loc.length) twPic(box, 'l', (l && l.items || [])[0] || loc[0][3]);
        getJSON(SB + '/functions/v1/market-videos?set=news&edition=us').then(function (x) { var C = (x && x.items) || []; twPic(box, 'n', C[0]); twPic(box, 'c', C[1] || C[0], C[1] ? C[1].title : ''); }).catch(function () { /* the panels still open */ });
      } });
    });
  }
  function names5(L) { return L.slice(0, 5).map(function (c) { return c[1].replace(/ (News|live)$/, ''); }).join(', '); }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-newstv]')) openNewsTV(); });
  // Jan 1: the small screens in the panels are pictures only; a tap opens the big window with that channel playing
  function tvPoster(name, loc) { return '<button type="button" class="mk-play" data-tvplay aria-label="Play ' + esc(name) + '"><span class="lv">' + (loc ? '📍 LOCAL' : '🔴 LIVE') + '</span><b>' + esc(name) + '</b><span class="pb" aria-hidden="true">▶</span><small>' + (loc ? 'Live now, or the newest clip' : 'Tap to watch') + '</small></button>'; }
  // Dec 29: News TV panel, left of Local video: pick a channel, watch it here, or open it bigger
  function newsTvPanel(sec) {
    var NAT = NEWS_LIVE.filter(function (l) { return !l[2]; }), LOC = [], mode = 'nat', at = 0;
    sec.innerHTML = '<div class="bd-h"><span class="bd-ico nt-ico" aria-hidden="true">📺</span><div class="bd-ht"><h2>News TV</h2></div><span class="nt-tog" role="group" aria-label="Which stations" hidden><button type="button" data-ntm="loc">Local</button><button type="button" data-ntm="nat">National</button></span></div><div class="nt-b"><div class="mk-scr"></div>' +
      '<div class="nt-ch" role="group" aria-label="Channels"></div>' +
      '<div class="mk-btns"><button type="button" class="mk-clipb" data-ntbig>⤢ Open</button><button type="button" class="mk-clipb" data-ntclips>🎬 New clips</button></div></div>';
    var scr = sec.querySelector('.mk-scr'), row = sec.querySelector('.nt-ch');
    function cur() { return mode === 'loc' ? LOC : NAT; }
    function rest() { scr.innerHTML = tvPoster(cur()[at][1], mode === 'loc'); }
    function chips() {
      row.innerHTML = cur().map(function (l, i) { return '<button type="button" data-ntc="' + i + '" aria-pressed="' + (i === at) + '">' + esc(l[1].replace(' News', '')) + '</button>'; }).join('');
      sec.querySelectorAll('[data-ntm]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.ntm === mode)); });
    }
    function play() { openNewsTV(cur()[at][0]); }
    function set(m) { mode = m; at = 0; chips(); rest(); }
    sec.addEventListener('click', function (e) {
      var c = e.target.closest('[data-ntc]'), m = e.target.closest('[data-ntm]');
      if (m) return set(m.dataset.ntm);
      if (c) { at = +c.dataset.ntc; chips(); rest(); return play(); }
      if (e.target.closest('[data-tvplay]')) return play();
      if (e.target.closest('[data-ntbig]')) return openNewsTV(cur()[at][0]);
      if (e.target.closest('[data-ntclips]')) return openNewsTV(cur()[at][0], 'c');
      if (!e.target.closest('button, a, .mk-scr')) openNewsTV(cur()[at][0]);
    });
    set('nat');
    localTV().then(function (t) {      // stations near the visitor come first when there are any
      LOC = t.ch.slice(0, 5); if (!LOC.length || !sec.isConnected) return;
      sec.querySelector('.nt-tog').hidden = false; set('loc');
    });
  }
  // Dec 26: Your money: US stocks, world markets, bonds and Treasury yields, commodities, crypto
  function moneyPanel(sec) {
    var b = sec.querySelector('.mo-b'); if (!b || b.dataset.on) return; b.dataset.on = '1';
    var TABS = [['us', 'Stocks'], ['fx', 'Currencies'], ['commod', 'Commodities'], ['world', 'Global'], ['bonds', 'Bonds'], ['crypto', 'Crypto']];
    // Dec 29: upper half: four headline numbers (a click opens every market); lower half: Bloomberg live, then the clips button
    var POSTER = tvPoster('Bloomberg');
    b.innerHTML = '<div class="mk-sum"><p class="mv-note">Loading markets…</p></div><div class="mk-spot"><div class="mk-scr">' + POSTER + '</div></div>';
    // Jan 2: no buttons: numbers on top, video below, half each; a click on the numbers opens everything (Markets, Taxes, Live TV, New clips)
    if (!ALONE) { sec.classList.add('half'); var sm = b.querySelector('.mk-sum'); sm.tabIndex = 0; sm.setAttribute('role', 'button'); sm.setAttribute('aria-label', 'Open Your money: markets, taxes, live TV and clips'); sm.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMoney(); } }); }
    // Dec 30: in the member area the panel is numbers only: no video, every market on its own tab (ALONE is the member area's one-panel view)
    if (ALONE) b.innerHTML = '<div class="mk-sum"><p class="mv-note">Loading markets…</p></div><div class="mk-tabs" role="group" aria-label="Markets">' + TABS.map(function (t, i) { return '<button type="button" data-mkt="' + t[0] + '" aria-pressed="' + !i + '">' + t[1] + '</button>'; }).join('') + '</div><div class="mk-data" tabindex="0" role="region" aria-label="Prices"></div>';
    var mkT = 'us', tabs = b.querySelector('.mk-tabs'), rowsBox = b.querySelector('.mk-data');
    if (tabs) { tabs.addEventListener('click', function (e) { var t = e.target.closest('[data-mkt]'); if (!t) return; mkT = t.dataset.mkt; tabs.querySelectorAll('button').forEach(function (q) { q.setAttribute('aria-pressed', String(q === t)); }); rowsBox.scrollTop = 0; draw(); }); rowsBox.addEventListener('click', onFlip); }
    var sum = b.querySelector('.mk-sum'), data = null, flip = false, mvp = 'day';
    try { flip = localStorage.getItem('mlc-fxflip') === '1'; } catch (e) { /* storage off */ }
    var money = function (v) { return v >= 1000 ? '$' + Math.round(v).toLocaleString() : v >= 1 ? '$' + v.toFixed(2) : '$' + v.toPrecision(3); };
    var pc = function (p) { return '<span class="mk-p ' + (p > 0.004 ? 'up' : p < -0.004 ? 'dn' : '') + '">' + (p > 0 ? '▲' : p < 0 ? '▼' : '') + Math.abs(p).toFixed(2) + '%</span>'; };
    var big = function (v) { return v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : money(v); };
    function usOpen() {
      var n = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })), m = n.getHours() * 60 + n.getMinutes(), d = n.getDay();
      return d > 0 && d < 6 && m >= 570 && m < 960;
    }
    function row(name, sub, val, chg) { return '<div class="mk-row"><span class="mk-n"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></span><span class="mk-v">' + val + chg + '</span></div>'; }
    function fundRows(g) {
      var L = (data.funds || []).filter(function (f) { return f.g === g; });
      if (!data.finnhub) return '<p class="mv-note">Prices will show here once the site’s free Finnhub key is added.</p>';
      if (!L.length) return '<p class="mv-note">Prices aren’t available right now.</p>';
      return L.map(function (f) { return row(f.name, f.about + ' · ' + f.sym, money(f.price), pc(f.pct)); }).join('');
    }
    function sumHTML() {
      var F = data.funds || [], fs = function (sym) { return F.filter(function (f) { return f.sym === sym; })[0]; };
      var spy = fs('SPY'), qqq = fs('QQQ'), dia = fs('DIA'), gld = fs('GLD'), t10 = data.treasury && data.treasury.list.filter(function (y) { return y.name === '10-year'; })[0], btc = data.crypto && data.crypto.list.filter(function (c) { return c.sym === 'BTC'; })[0];
      return [
        ['S&P 500', spy ? pc(spy.pct) : '<span class="mk-p">–</span>', spy ? money(spy.price) + ' SPY' : 'needs key'],
        qqq && !ALONE && ['Nasdaq 100', pc(qqq.pct), money(qqq.price) + ' QQQ'], dia && !ALONE && ['Dow Jones', pc(dia.pct), money(dia.price) + ' DIA'],
        ['10-yr Treasury', t10 ? '<span class="mk-p">' + t10.yield.toFixed(2) + '%</span>' : '–', t10 && t10.bps != null ? (t10.bps > 0 ? '+' : '') + t10.bps + ' bps' : ''],
        ['Gold', gld ? pc(gld.pct) : '<span class="mk-p">–</span>', gld ? money(gld.price) + ' GLD' : 'needs key'],
        ['Bitcoin', btc ? pc(btc.pct) : '–', btc ? money(btc.price) : '']
      ].filter(Boolean).map(function (t) { return '<div class="mk-tile"><small>' + t[0] + '</small>' + t[1] + '<em>' + esc(t[2]) + '</em></div>'; }).join('');
    }
    // Dec 29: top 5 winners and losers among the S&P 500: day, week or month so far
    function moversHTML() {
      var P = [['day', 'Day'], ['wk', 'Week'], ['mo', 'Month']], M = data.movers, X = M && M[mvp];
      var h = '<div class="mk-mv"><p class="mk-st mk-fxh"><span>Winners and losers</span><span class="mk-per" role="group" aria-label="Time period">' + P.map(function (q) { return '<button type="button" data-mvp="' + q[0] + '" aria-pressed="' + (q[0] === mvp) + '">' + q[1] + '</button>'; }).join('') + '</span></p>';
      if (!X || X.n < 400) return h + '<p class="mv-note">' + (M ? 'Checking all 500 companies. This fills in shortly.' : 'Winners and losers aren’t available right now.') + '</p></div>';
      var col = function (t, L) { return '<div><h4>' + t + '</h4>' + (L.map(function (r) { return '<div class="mk-m" title="' + esc(r.name + ' · ' + money(r.price)) + '"><span><b>' + esc(r.sym) + '</b>' + pc(r.pct) + '</span><span><small>' + esc(r.name) + '</small><em>' + money(r.price) + '</em></span></div>'; }).join('') || '<small>None</small>') + '</div>'; };
      return h + '<div class="mk-mvs">' + col('Top 5 up', X.up) + col('Top 5 down', X.dn) + '</div><p class="mk-key">' + (mvp === 'day' ? 'Latest trading day' : mvp === 'wk' ? 'Last 5 trading days' : 'Since the start of the month') + ', S&P 500 companies' + (X.late ? '. Can run a day or two behind' : '') + '</p></div>';
    }
    function tabHTML(tab) {
      var h = '';
      if (tab === 'us') h = '<p class="mk-st">' + (usOpen() ? '🟢 US markets open' : '⚪ US markets closed · last prices') + '</p>' + fundRows('us') + moversHTML();
      else if (tab === 'world') h = fundRows('world');
      else if (tab === 'fx') {      // Dec 29: what a dollar buys; ▲ means the dollar got stronger
        var X = data.fx;
        var day = X && new Date(X.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        h = !X ? '<p class="mv-note">Exchange rates aren’t available right now.</p>' : '<p class="mk-st mk-fxh"><span>' + (flip ? '1 of each in US dollars' : '1 US dollar buys') + ' · ' + esc(day) + '</span><button type="button" data-fxflip title="' + (flip ? 'Show what 1 US dollar buys' : 'Show what each currency is worth in dollars') + '">⇄ Flip</button></p>' +
          X.list.map(function (c) {
            var v = flip ? 1 / c.rate : c.rate, p = c.pct == null ? null : flip ? (1 / (1 + c.pct / 100) - 1) * 100 : c.pct;
            var t = flip ? '$' + (v >= 0.1 ? v.toFixed(4) : v.toPrecision(3)) : c.sign + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 4 : 2 });
            return '<div class="mk-row mk-fx"><span class="mk-n"><b>' + esc(c.name) + ' <small>' + esc(c.sym) + '</small></b></span><span class="mk-v">' + esc(t) + (p == null ? '' : pc(p)) + '</span></div>'; }).join('') +
          '<p class="mk-key">▲ ' + (flip ? 'that currency' : 'the dollar') + ' got stronger since the day before</p>';
      }
      else if (tab === 'bonds') {
        var T = data.treasury;
        h = (T ? '<p class="mk-st">US Treasury yields · ' + esc(T.date) + '</p>' + T.list.map(function (y) { return row(y.name + ' Treasury', 'yield', y.yield.toFixed(2) + '%', y.bps != null ? '<span class="mk-p ' + (y.bps > 0 ? 'up' : y.bps < 0 ? 'dn' : '') + '">' + (y.bps > 0 ? '+' : '') + y.bps + ' bps</span>' : ''); }).join('') : '') +
          '<p class="mk-st">Bond funds</p>' + fundRows('bonds');
      } else if (tab === 'commod') h = fundRows('commod');
      else {
        var C = data.crypto;
        h = !C ? '<p class="mv-note">Crypto prices aren’t available right now.</p>' :
          (C.total ? '<p class="mk-st">All crypto: ' + big(C.total.cap) + ' ' + pc(C.total.pct) + (C.total.btcShare ? ' · Bitcoin ' + Math.round(C.total.btcShare) + '%' : '') + '</p>' : '') +
          C.list.map(function (c) { return row(c.name, c.sym + (c.cap ? ' · ' + big(c.cap) + ' market value' : ''), money(c.price), pc(c.pct)); }).join('') + '<p class="mk-st">Change over 24 hours</p>';
      }
      return h + '<p class="pc-src">' + (tab === 'crypto' ? 'CoinGecko' : tab === 'fx' ? 'Frankfurter · central bank daily rates' : tab === 'bonds' ? 'U.S. Treasury · Finnhub' : 'Finnhub · prices of funds that track each market') + ' · not investment advice</p>';
    }
    // Dec 29: like Politics, a click anywhere but the tabs opens it bigger, with every market side by side
    var bigBox = null;
    function onFlip(e) {        // Dec 29: dollar to currency, or currency to dollar; remembered in this browser
      var box = e.currentTarget, mb = e.target.closest('[data-mvp]');
      if (mb) { mvp = mb.dataset.mvp; draw(); var mf = box.querySelector('[data-mvp="' + mvp + '"]'); if (mf) mf.focus({ preventScroll: true }); return; }
      if (!e.target.closest('[data-fxflip]')) return;
      flip = !flip; try { localStorage.setItem('mlc-fxflip', flip ? '1' : '0'); } catch (x) { /* storage off */ }
      draw(); var f = box.querySelector('[data-fxflip]'); if (f) f.focus({ preventScroll: true });
    }
    function bigDraw() {
      bigBox.innerHTML = '<div class="mk-sum">' + sumHTML() + '</div>' + '<div class="mk-cols">' + TABS.map(function (t) { return '<section class="mk-card"><h3>' + t[1] + '</h3>' + tabHTML(t[0]) + '</section>'; }).join('') + '</div>';
    }
    function draw() {
      if (!data) return;
      sum.innerHTML = sumHTML(); if (rowsBox) rowsBox.innerHTML = tabHTML(mkT);
      if (bigBox && bigBox.isConnected && $('#pt-dlg').open) bigDraw();
    }
    // Dec 29: Market TV: the networks' own free live streams and newest clips, in YouTube's player
    var LIVE_TV = [['UCIALMKvObZNtJ6AmdCLP7Lg', 'Bloomberg'], ['UCEAZeUIeJs0IjQiqTCdVSIg', 'Yahoo Finance']];
    // Jan 2: Taxes: pick a state; what changes in 2027, tips, official help, videos (taxes.js, loaded when first opened)
    function taxTab(box) {
      box.innerHTML = '<p class="mv-note">Loading taxes…</p>'; var hold = box.firstChild;
      var go = function () { if (hold.isConnected) window.MLCTaxes.open(box, { SB: SB, esc: esc, getJSON: getJSON, safeUrl: safeUrl, ytThumb: ytThumb, ytGuard: ytGuard, state: function () { return (S.data.facts || Promise.resolve()).then(function (f) { return f && f.state; }); } }); };
      if (window.MLCTaxes) return go(); if (!document.getElementById('tx-css')) { var c = document.createElement('link'); c.id = 'tx-css'; c.rel = 'stylesheet'; c.href = '/assets/mlc/taxes.css?v=20270102b'; document.head.appendChild(c); }
      var j = document.createElement('script'); j.src = '/assets/mlc/taxes.js?v=20270102c'; j.onload = go; j.onerror = function () { if (hold.isConnected) hold.textContent = 'Taxes didn’t load. Please try again.'; }; document.head.appendChild(j);
    }
    function openMoney(tab) {      // d (markets), t (live TV), c (new clips); the member area shows the markets only
      var sub = 'Stocks, currencies, commodities, bonds and crypto · refreshes every 5 minutes', note = 'What guests say is their opinion, not advice.';
      function markets(at) { bigBox = at; at.classList.add('mk-big'); at.addEventListener('click', onFlip); if (data) bigDraw(); else at.innerHTML = '<p class="mv-note">Loading markets…</p>'; }
      if (ALONE) { markets(openDlg('💰', 'Your money', sub, '<div></div>').firstChild); $('#pt-dlg').classList.add('pt-wide'); return; }
      tabWin({ cls: 'tw-money', ico: '💰', title: 'Your money', sub: sub, tabs: [['d', '📊 Markets'], ['x', '🧾 Taxes'], ['t', '🔴 Live TV'], ['c', '🎬 New clips']], tab: tab || 'd', go: function (k, box) {
        bigBox = null; $('#pt-dlg-sub').textContent = k === 'x' ? 'Federal and state taxes: what’s new, tips, help and videos' : sub; if (k === 'x') return taxTab(box); if (k === 't') return tvWindow({ into: box, live: LIVE_TV, sets: [['', '']], note: note }); if (k === 'c') return tvWindow({ into: box, live: LIVE_TV, sets: [['', '']], onlyClips: true, noChans: true, note: note });
        box.innerHTML = '<div class="tw-f"><div class="tw-m"></div><div class="tw-p">' + twPanel('x', 'Taxes', new Date() < new Date(2027, 3, 18) ? 'Your 2026 return: what’s new, what to have ready, due April 15' : 'What changes in 2027 for your state, tips and free help', '<span class="txi" aria-hidden="true">🧾</span>') + twPanel('t', 'Live TV', 'Bloomberg and Yahoo Finance', '<i class="lv">🔴 LIVE</i>') + twPanel('c', 'New clips', 'CNBC and market experts') + '</div></div>'; markets(box.querySelector('.tw-m'));
        getJSON(SB + '/functions/v1/market-videos').then(function (x) { var C = (x && x.items) || [], bl = C.filter(function (c) { return /^(Bloomberg|Yahoo)/.test(c.by); })[0], o2 = C.filter(function (c) { return c !== bl; })[0]; twPic(box, 't', bl || C[1]); twPic(box, 'c', o2, o2 ? o2.by + ': ' + o2.title : ''); }).catch(function () { /* the panels still open */ });
      } });
    }
    sec.addEventListener('click', function (e) {
      if (e.target.closest('[data-tvplay]')) return openMoney('t');
      if (e.target.closest('.mk-spot, .mk-data, .mk-tabs')) return;
      if (!data || e.target.closest('a, button')) return;
      openMoney();
    });
    function load() {
      Promise.all([getJSON(SB + '/functions/v1/markets'), getJSON(SB + '/functions/v1/stock-movers').catch(function () { return null; })]).then(function (r) { var x = r[0]; if (x) { x.movers = r[1] && r[1].day ? r[1] : data && data.movers; data = x; draw(); } }).catch(function () { if (!data) sum.innerHTML = '<p class="mv-note">Markets couldn’t load right now.</p>'; });
    }
    load(); setInterval(function () { if (!document.hidden && sec.isConnected) load(); }, 5 * 60000);
  }
  // Dec 26: Movies and Shows: showtimes at the nearest theaters, live shows within 50 miles, today's new streaming episodes
  function moviesPanel(sec) {
    var b = sec.querySelector('.mo-b'); if (!b || b.dataset.on) return; b.dataset.on = '1';
    b.innerHTML = '<div class="mv-tabs" role="tablist"><button type="button" data-mvt="m" aria-pressed="true">🎬 Movies</button><button type="button" data-mvt="l" aria-pressed="false">🎤 Live shows</button><button type="button" data-mvt="s" aria-pressed="false">📺 Streaming</button></div><div class="mv-body"><p class="mv-note">Loading…</p></div>';
    var body = b.querySelector('.mv-body'), tab = 'm';
    var LIVE_ON = false;   // Dec 28: Live shows is left blank for now; set to true to bring it back
    if (!S.movies) S.movies = getJSON(SB + '/functions/v1/movies-shows?zip=' + encodeURIComponent(S.zip || '')).catch(function () { return null; });
    var gq = function (q) { return 'https://www.google.com/search?q=' + encodeURIComponent(q); };
    // Dec 28: every theater within 15 miles; opening one looks up its movies and times (shared by everyone for the day)
    var mvT = S.mvTimes || (S.mvTimes = {});
    function timesHTML(t, days) {
      if (!days || !days.length) return '<p class="mv-note">No showtimes listed for this theater right now. <a href="' + gq('showtimes ' + t.name) + '" target="_blank" rel="noopener">Check on Google ↗</a></p>';
      var pick = days.length > 1 ? '<div class="mv-days">' + days.map(function (d, i) { return '<button type="button" data-mvd="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(d.day) + '</button>'; }).join('') + '</div>' : '<p class="mv-day">' + esc(days[0].day) + '</p>';
      return pick + days.map(function (d, i) {
        return '<div class="mv-dlist"' + (i ? ' hidden' : '') + ' data-mvdl="' + i + '">' + d.movies.map(function (m) {
          var ps = posters[mvKey(m.movie)];
          return '<div class="mv-mv' + (ps ? ' has-ps' : '') + '">' + (ps ? '<img class="mv-ps" loading="lazy" alt="" src="' + esc(ps.img) + '">' : '') + '<b>' + esc(m.movie) + '</b>' + m.shows.map(function (sh) { return '<div class="mv-times">' + (sh.kind && !/^standard$/i.test(sh.kind) ? '<em>' + esc(sh.kind) + '</em>' : '') + sh.times.map(function (tm) { return '<span>' + esc(tm) + '</span>'; }).join('') + '</div>'; }).join('') + '</div>';
        }).join('') + '</div>';
      }).join('');
    }
    // Dec 28: movie posters (TMDB): films in theaters now, in the same poster grid as Streaming, and beside each film's times
    var posters = {}, mvKey = function (t) { return String(t || '').toLowerCase().replace(/&/g, 'and').replace(/\((19|20)\d\d\)|\b(imax|3d)\b/g, '').replace(/[^a-z0-9]/g, ''); };
    S.movies.then(function (x) { ((x && x.now && x.now.list) || []).forEach(function (m) { posters[mvKey(m.title)] = m; }); });
    function nowHTML(x, big) {
      var L = (x.now && x.now.list) || []; if (!L.length) return '';
      return '<p class="mv-day">In theaters now</p><div class="mv-grid">' + L.slice(0, big ? 24 : 6).map(function (m) {
        return '<a class="mv-st" href="' + esc(m.url) + '" target="_blank" rel="noopener"><img loading="lazy" alt="" src="' + esc(m.img) + '"><b>' + esc(m.title) + '</b><small>' + (m.rating ? '★ ' + m.rating + ' / 10' : 'In theaters') + '</small></a>';
      }).join('') + '</div>';
    }
    function drawM(x, big) {
      var T = (x.movies && x.movies.theaters) || [];
      if (x.movies && x.movies.configured === false) return '<p class="mv-note">Showtimes aren’t set up yet.</p>';
      if (!T.length) return '<p class="mv-note">No theaters found within 15 miles.</p>';
      T.forEach(function (t) { if (t.days && !mvT[t.name]) mvT[t.name] = t.days; });
      return '' +
        '<p class="mv-day">All ' + T.length + (T.length === 1 ? ' theater' : ' theaters') + ' within ' + ((x.movies && x.movies.radius) || 15) + ' miles · tap one for movies and times</p><div class="mv-list">' +
        T.map(function (t, i) {
          return '<details class="mv-tt" data-mvi="' + i + '"><summary><span class="mv-tn"><b>' + esc(t.name) + '</b><small>' + esc([t.mi != null ? t.mi + ' mi' : '', t.rating ? '★ ' + t.rating : '', t.addr ? t.addr.split(',')[0] : ''].filter(Boolean).join(' · ')) + '</small></span></summary><div class="mv-tb"></div></details>';
        }).join('') + '</div>' + nowHTML(x, big) + '<p class="pc-src">Theaters from Google Maps · showtimes from Google (via SerpApi), checked once a day' + (((x.now && x.now.list) || []).length ? ' · posters from <a href="https://www.themoviedb.org/" target="_blank" rel="noopener"><img class="mv-tmdb" src="/assets/mlc/tmdb.svg" alt="TMDB"></a><br>This product uses the TMDB API but is not endorsed or certified by TMDB.' : '') + '</p>';
    }
    function onTT(e) {
      var d = e.target; if (!d.matches || !d.matches('details.mv-tt') || !d.open) return;
      S.movies.then(function (x) {
        var t = ((x && x.movies && x.movies.theaters) || [])[+d.dataset.mvi]; if (!t) return;
        var box = d.querySelector('.mv-tb'); if (box.dataset.done) return;
        if (mvT[t.name]) { box.innerHTML = timesHTML(t, mvT[t.name]); box.dataset.done = '1'; return; }
        box.innerHTML = '<p class="mv-note">Getting movies and times…</p>';
        getJSON(SB + '/functions/v1/movies-shows?zip=' + encodeURIComponent(S.zip || '') + '&theater=' + encodeURIComponent(t.name)).then(function (r) {
          if (r && r.budget) { box.innerHTML = '<p class="mv-note">This month’s showtime lookups are used up. <a href="' + gq('showtimes ' + t.name) + '" target="_blank" rel="noopener">See times on Google ↗</a></p>'; return; }
          var days = (r && r.days) || []; if (days.length) mvT[t.name] = days;
          box.innerHTML = timesHTML(t, days); box.dataset.done = '1';
        }).catch(function () { box.innerHTML = '<p class="mv-note">Showtimes couldn’t load. <a href="' + gq('showtimes ' + t.name) + '" target="_blank" rel="noopener">See times on Google ↗</a></p>'; });
      });
    }
    function onDay(e) {
      var b2 = e.target.closest('[data-mvd]'); if (!b2) return;
      var box = b2.closest('.mv-tb'), k = b2.dataset.mvd;
      box.querySelectorAll('[data-mvd]').forEach(function (y) { y.setAttribute('aria-pressed', String(y === b2)); });
      box.querySelectorAll('[data-mvdl]').forEach(function (y) { y.hidden = y.dataset.mvdl !== k; });
    }
    // Dec 28: like New laws, the panel shows a zoom cursor and opens a bigger Movies & Shows pop-up on click
    var mvH = sec.querySelector('.bd-h'); if (mvH && !mvH.querySelector('.mv-plan')) mvH.insertAdjacentHTML('beforeend', '<button type="button" class="mv-plan" aria-label="Plan a movie outing">🎟️ Plan outing</button>');
    // Dec 28: anywhere in the panel opens it (heading, card, theaters, posters); only the tabs, the card's arrows and the credit
    // links keep their own job. Links to a movie's or show's page work inside the pop-up.
    sec.addEventListener('click', function (e) {
      if (e.target.closest('.mv-tabs, .mv-sp-nav, .pc-src a')) return;
      if (e.target.closest('.mv-plan')) return openBig(-1, 'p');
      e.preventDefault();
      var dt = e.target.closest('details.mv-tt'), st = e.target.closest('a.mv-st'), cd = e.target.closest('.mv-sp-card');
      if (dt) return openBig(+dt.dataset.mvi);
      if (st) return openBig(-1, tab, st.getAttribute('href'));
      var m = cd && MIX[+cd.dataset.i]; if (m) return openBig(m.i != null ? m.i : -1, m.k, m.url);
      openBig(-1);
    });
    // Dec 28: Plan an outing: movie search, theater, showtime, who's going, dinner, cost; then a ticket to share or save.
    // The plan stays in this browser only. Opening a theater here uses the same once-a-day shared showtimes lookup.
    var PL = (function () { try { var o = JSON.parse(localStorage.getItem('mlc-outing') || 'null'); if (o && typeof o === 'object' && (!o.d || o.d >= isoDay(new Date()))) return o; } catch (e) { /* storage off */ } return {}; })();
    if (PL.a == null) PL.a = 2; if (PL.c == null) PL.c = 0;
    function plSave() { try { localStorage.setItem('mlc-outing', JSON.stringify(PL)); } catch (e) { /* storage off */ } }
    function isoDay(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function dayISO(label) {   // "Today", "Tomorrow", "Wed Dec 30" -> 2026-12-30
      var n = new Date(), s = String(label || '');
      if (/today|tonight/i.test(s)) return isoDay(n);
      if (/tomorrow/i.test(s)) return isoDay(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1));
      var m = s.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})/i); if (!m) return '';
      var mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase()) / 3;
      return isoDay(new Date(n.getFullYear() + (mo < n.getMonth() - 1 ? 1 : 0), mo, +m[2]));
    }
    function showAt(iso, t) {   // the start as a Date; after-midnight shows belong to the next day
      var m = String(t || '').match(/(\d{1,2})(?::(\d\d))?\s*([ap])/i), p = String(iso || '').split('-'); if (!m || p.length < 3) return null;
      var h = (+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0); return new Date(+p[0], +p[1] - 1, +p[2] + (h < 5 ? 1 : 0), h, +(m[2] || 0));
    }
    function clock(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
    function plus(d, min) { return new Date(d.getTime() + min * 60000); }
    var mvInfo = {};
    function movieInfo(m) {   // runtime, rating, story and trailer for one film (TMDB, saved for everyone)
      var id = m && (String(m.url).match(/\/movie\/(\d+)/) || [])[1]; if (!id) return Promise.resolve(null);
      return mvInfo[id] || (mvInfo[id] = getJSON(SB + '/functions/v1/movies-shows?zip=' + encodeURIComponent(S.zip || '') + '&movie=' + id).catch(function () { return null; }));
    }
    function planUI(box, x) {
      var T = (x.movies && x.movies.theaters) || [], NOW = (x.now && x.now.list) || [], info = null, busy = false, fail = '', q = '';
      T.forEach(function (t) { if (t.days && !mvT[t.name]) mvT[t.name] = t.days; });
      if (PL.th && !T.some(function (t) { return t.name === PL.th; })) { PL.th = ''; PL.d = PL.t = PL.k = ''; }
      function th() { return T.filter(function (t) { return t.name === PL.th; })[0] || null; }
      function films() {   // films in theaters now, plus anything listed at a theater someone has opened today
        var by = {}, out = []; NOW.forEach(function (m) { by[mvKey(m.title)] = 1; out.push(m); });
        T.forEach(function (t) { (mvT[t.name] || []).forEach(function (d) { d.movies.forEach(function (m) { var k = mvKey(m.movie); if (!by[k]) { by[k] = 1; out.push({ title: m.movie }); } }); }); });
        return out;
      }
      function plays(t) { return PL.m && (mvT[t.name] || []).some(function (d) { return d.movies.some(function (m) { return mvKey(m.movie) === mvKey(PL.m); }); }); }
      function loadInfo() { info = null; var t0 = PL.m, m = posters[mvKey(t0)]; if (m) movieInfo(m).then(function (r) { if (PL.m === t0 && r && !r.error) { info = r; if (box.querySelector('.op')) paint(); } }); }
      function loadTimes() {
        var t = th(); fail = ''; if (!t || mvT[t.name]) return;
        busy = true;
        getJSON(SB + '/functions/v1/movies-shows?zip=' + encodeURIComponent(S.zip || '') + '&theater=' + encodeURIComponent(t.name)).then(function (r) {
          if (r && r.budget) fail = 'This month’s showtime lookups are used up.'; else if (r && r.days && r.days.length) mvT[t.name] = r.days; else fail = 'No showtimes are listed for this theater right now.';
        }).catch(function () { fail = 'Showtimes couldn’t load.'; }).then(function () { busy = false; if (box.querySelector('.op')) paint(); });
      }
      function results() {
        var ql = q.trim().toLowerCase(), L = films().filter(function (m) { return !ql || m.title.toLowerCase().indexOf(ql) >= 0; });
        return L.length ? '<div class="op-res">' + L.slice(0, ql ? 24 : 12).map(function (m) {
          return '<button type="button" data-opm="' + esc(m.title) + '">' + (m.img ? '<img loading="lazy" alt="" src="' + esc(m.img) + '">' : '<span class="mv-ph">🎬</span>') + '<b>' + esc(m.title) + '</b></button>';
        }).join('') + '</div>' + (!ql && L.length > 12 ? '<p class="op-s">Search to find any of the ' + L.length + ' movies.</p>' : '') : '<p class="op-s">No movie in theaters now matches “' + esc(q.trim()) + '”.</p>';
      }
      function step1() {
        if (!PL.m) return '<input class="op-q" type="search" placeholder="Search movies in theaters now" aria-label="Search movies" value="' + esc(q) + '"><div class="op-r">' + results() + '</div>';
        var m = posters[mvKey(PL.m)] || {}, bits = info ? [info.cert, info.runtime ? Math.floor(info.runtime / 60) + 'h ' + (info.runtime % 60) + 'm' : '', (info.genres || []).join(', ')] : [];
        return '<div class="op-m">' + (m.img ? '<img alt="" src="' + esc(m.img) + '">' : '') + '<div><b>' + esc(PL.m) + '</b><small>' + esc(bits.concat(m.rating ? '★ ' + m.rating + ' / 10' : '').filter(Boolean).join(' · ')) + '</small>' +
          (info && info.overview ? '<p>' + esc(story(info.overview)) + '</p>' : '') + '<span class="op-l">' + (info && info.trailer ? '<a href="https://www.youtube.com/watch?v=' + esc(info.trailer) + '" target="_blank" rel="noopener">▶ Trailer</a>' : '') +
          (m.url ? '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">More about it ↗</a>' : '') + '<button type="button" data-opx="m">Change movie</button></span></div></div>';
      }
      function step2() {
        return '<select class="op-th" aria-label="Theater"><option value="">Choose from ' + T.length + ' theaters near you</option>' + T.map(function (t) {
          return '<option value="' + esc(t.name) + '"' + (t.name === PL.th ? ' selected' : '') + '>' + esc(t.name + ' · ' + t.mi + ' mi' + (plays(t) ? ' · ✓ showing it' : '')) + '</option>';
        }).join('') + '</select>';
      }
      function step3() {
        var t = th(); if (!t) return '<p class="op-s">Pick a theater to see its times.</p>';
        if (busy) return '<p class="op-s">Getting showtimes…</p>';
        if (fail) return '<p class="op-s">' + esc(fail) + ' <a href="' + esc(gq('showtimes ' + t.name)) + '" target="_blank" rel="noopener">Check on Google ↗</a></p>' + byHand();
        var D = mvT[t.name] || []; if (!D.length) return byHand();
        if (!PL.m) {
          var seen = {}, L = []; D.forEach(function (d) { d.movies.forEach(function (m) { if (!seen[m.movie]) { seen[m.movie] = 1; L.push(m.movie); } }); });
          return '<p class="op-s">Playing here. Pick one:</p><div class="op-c">' + L.map(function (n) { return '<button type="button" data-opm="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
        }
        var now = new Date(), any = false, h = D.map(function (d) {
          var iso = dayISO(d.day), ms = d.movies.filter(function (m) { return mvKey(m.movie) === mvKey(PL.m); }), b = '';
          ms.forEach(function (m) { m.shows.forEach(function (s) { s.times.forEach(function (tm) {
            var at = showAt(iso, tm); if (!at || at < now) return;
            var k = /^standard$/i.test(s.kind || '') ? '' : s.kind || '', on = PL.d === iso && PL.t === tm && (PL.k || '') === k;
            b += '<button type="button" data-opt="' + esc(iso + '|' + tm + '|' + k) + '" aria-pressed="' + on + '">' + esc(tm) + (k ? ' <i>' + esc(k) + '</i>' : '') + '</button>';
          }); }); });
          if (b) any = true; return b ? '<p class="op-d">' + esc(d.day) + '</p><div class="op-c">' + b + '</div>' : '';
        }).join('');
        return any ? h : '<p class="op-s">' + esc(PL.m) + ' has no upcoming times listed at ' + esc(t.name) + ' for the next few days. Try another theater, or <button type="button" class="op-a" data-opx="m">see what else is playing here</button>.</p>' + byHand();
      }
      function byHand() { return '<div class="op-hand"><span>Know the time already?</span><input type="date" class="op-hd" aria-label="Date" min="' + isoDay(new Date()) + '" value="' + esc(PL.d || '') + '"><input type="time" class="op-ht" aria-label="Time" value="' + esc(t24(PL.t)) + '"></div>'; }
      function t24(t) { var a = showAt('2026-01-01', t); return a ? ('0' + a.getHours()).slice(-2) + ':' + ('0' + a.getMinutes()).slice(-2) : ''; }
      function num(k, label) { return '<span class="op-n"><em>' + label + '</em><button type="button" data-opn="' + k + '|-1" aria-label="Fewer ' + label + '">−</button><b>' + PL[k] + '</b><button type="button" data-opn="' + k + '|1" aria-label="More ' + label + '">+</button></span>'; }
      function money(k, label) { return '<label class="op-$">' + label + '<input type="number" inputmode="decimal" min="0" max="999" step="0.5" placeholder="$" data-op$="' + k + '" value="' + esc(PL[k] || '') + '"></label>'; }
      function step4() {
        return '<div class="op-row">' + num('a', 'Adults') + num('c', 'Kids') + '</div><div class="op-row">' + money('pa', 'Adult ticket') + money('pc', 'Kid ticket') + money('sn', 'Snacks, total') + '</div>' +
          '<div class="op-c op-din"><span>🍽️ Eat out?</span>' + [['', 'No'], ['b', 'Before'], ['f', 'After']].map(function (o) { return '<button type="button" data-opdin="' + o[0] + '" aria-pressed="' + ((PL.din || '') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
      }
      function total() { var v = (+PL.pa || 0) * PL.a + (+PL.pc || 0) * PL.c + (+PL.sn || 0); return v > 0 ? '$' + v.toFixed(2).replace(/\.00$/, '') : ''; }
      function plan() {   // everything the ticket, the calendar and the shared text need
        var t = th(), at = showAt(PL.d, PL.t); if (!PL.m || !t || !at) return null;
        var run = info && info.runtime, drive = Math.max(5, Math.round((t.mi * 3 + 4) / 5) * 5);
        var end = run ? plus(at, run + 15) : null, din = PL.din === 'b' ? plus(at, -105) : PL.din === 'f' ? end : null;
        return { t: t, at: at, end: end, drive: drive, din: din, leave: plus(PL.din === 'b' ? plus(at, -105) : at, -(drive + (PL.din === 'b' ? 0 : 15))),
          day: at.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }), who: [PL.a ? PL.a + (PL.a === 1 ? ' adult' : ' adults') : '', PL.c ? PL.c + (PL.c === 1 ? ' kid' : ' kids') : ''].filter(Boolean).join(', ') };
      }
      function maps(s) { return 'https://www.google.com/maps/' + s; }
      function where(t) { return t.name + (t.addr ? ', ' + t.addr : '') + (/,\s*[A-Z]{2}\b/.test(t.addr || '') ? '' : ', ' + [x.place, x.state].filter(Boolean).join(', ')); }
      function meal(d) { var h = d ? d.getHours() : 19; return h < 4 ? 'Late bite' : h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Late bite'; }
      function story(t) { t = String(t || ''); if (t.length < 415) return t; var i = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? ')); return i > 150 ? t.slice(0, i + 1) : t.replace(/\s+\S*$/, '') + '…'; }
      function lines(p) {
        return [['🎬', PL.m + (PL.k ? ' (' + PL.k + ')' : '')], ['📍', p.t.name + (p.t.addr ? ', ' + p.t.addr : '')], ['🗓️', p.day + ' at ' + clock(p.at)], ['🚗', 'Leave by about ' + clock(p.leave) + ' (roughly ' + p.drive + ' min drive' + (PL.din === 'b' ? '' : ', 15 min early') + ')'],
          PL.din ? ['🍽️', PL.din === 'b' ? meal(p.din) + ' before, about ' + clock(p.din) : (p.din ? meal(p.din) + ' after, about ' + clock(p.din) : 'Eat after the movie')] : null, p.end ? ['🏁', 'Ends about ' + clock(p.end) + ' with previews'] : null, p.who ? ['👥', p.who] : null, total() ? ['💵', 'About ' + total()] : null].filter(Boolean);
      }
      function ticket() {
        var p = plan(); if (!p) return '<p class="op-s op-todo">' + (!PL.m ? 'Pick a movie' : !PL.th ? 'Pick a theater' : 'Pick a time') + ' and your plan shows up here.</p>';
        return '<div class="op-tk"><h4>🎟️ Your movie outing</h4><ul>' + lines(p).map(function (l) { return '<li><i>' + l[0] + '</i><span>' + esc(l[1]) + '</span></li>'; }).join('') + '</ul></div>' +
          '<div class="op-act"><button type="button" data-opgo="ics">📅 Add to calendar</button><button type="button" data-opgo="share">📤 Share plan</button><a href="' + esc(gq(PL.m + ' tickets ' + p.t.name + ' ' + p.day)) + '" target="_blank" rel="noopener">🎟️ Find tickets ↗</a>' +
          '<a href="' + esc(maps('dir/?api=1&destination=' + encodeURIComponent(where(p.t)))) + '" target="_blank" rel="noopener">🚗 Directions ↗</a>' + (PL.din ? '<a href="' + esc(maps('search/?api=1&query=' + encodeURIComponent('restaurants near ' + where(p.t)))) + '" target="_blank" rel="noopener">🍽️ Places to eat ↗</a>' : '') +
          '<button type="button" class="op-clr" data-opgo="clear">Start over</button></div><p class="op-s">Drive time is a rough guess from the center of your ZIP, so check traffic. Times can change: confirm with the theater. This plan is saved only in this browser.</p>';
      }
      function sec(n, title, h) { return '<section class="op-sec"><h3><i>' + n + '</i>' + title + '</h3>' + h + '</section>'; }
      function paint() {
        var sc = $('#pt-dlg-body'), y = sc ? sc.scrollTop : 0;
        box.innerHTML = '<div class="op">' + sec(1, 'Movie', step1()) + sec(2, 'Theater', step2()) + sec(3, 'Day and time', step3()) + sec(4, 'Who’s going', step4()) + '<div class="op-out">' + ticket() + '</div>' +
          (NOW.length ? '<p class="pc-src">Movie details from <a href="https://www.themoviedb.org/" target="_blank" rel="noopener"><img class="mv-tmdb" src="/assets/mlc/tmdb.svg" alt="TMDB"></a>. This product uses the TMDB API but is not endorsed or certified by TMDB. Showtimes from Google (via SerpApi).</p>' : '') + '</div>';
        if (sc) sc.scrollTop = y;
      }
      function out() { plSave(); var o = box.querySelector('.op-out'); if (o) o.innerHTML = ticket(); }
      function text(p) { return 'Movie outing\n' + lines(p).map(function (l) { return l[0] + ' ' + l[1]; }).join('\n'); }
      function ics(p) {
        var f = function (d) { return isoDay(d).replace(/-/g, '') + 'T' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2) + '00'; }, e = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); };
        var s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My Local Circle//Movie outing//EN', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@mylocalcircle.us', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + f(p.at), 'DTEND:' + f(p.end || plus(p.at, 150)),
          'SUMMARY:' + e('🎬 ' + PL.m), 'LOCATION:' + e(where(p.t)), 'DESCRIPTION:' + e(text(p)), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e('Leave for ' + PL.m), 'TRIGGER:-PT' + Math.max(15, Math.round((p.at - p.leave) / 60000)) + 'M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/calendar' })); a.download = 'movie-outing.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      }
      box.onclick = function (e) {
        if (!box.querySelector('.op')) return; var b = e.target.closest('button'); if (!b) return;
        var g = function (k) { return b.getAttribute(k); };
        if (g('data-opm') != null) { PL.m = g('data-opm'); q = ''; if (!stillOn()) PL.d = PL.t = PL.k = ''; plSave(); loadInfo(); paint(); }
        else if (g('data-opx') === 'm') { PL.m = PL.d = PL.t = PL.k = ''; info = null; plSave(); paint(); }
        else if (g('data-opt')) { var v = g('data-opt').split('|'); PL.d = v[0]; PL.t = v[1]; PL.k = v[2]; plSave(); paint(); }
        else if (g('data-opn')) { var n = g('data-opn').split('|'); PL[n[0]] = Math.max(0, Math.min(20, PL[n[0]] + (+n[1]))); if (!PL.a && !PL.c) PL.a = 1; plSave(); paint(); }
        else if (g('data-opdin') != null) { PL.din = g('data-opdin'); plSave(); paint(); }
        else if (g('data-opgo')) {
          var p = plan(), go = g('data-opgo');
          if (go === 'clear') { PL = { a: 2, c: 0 }; info = null; fail = ''; plSave(); paint(); var sc = $('#pt-dlg-body'); if (sc) sc.scrollTop = 0; return; }
          if (!p) return; if (go === 'ics') return ics(p);
          var done = function () { b.textContent = '✓ Copied'; setTimeout(function () { if (b.isConnected) b.textContent = '📤 Share plan'; }, 1800); };
          if (navigator.share) navigator.share({ title: 'Movie outing', text: text(p) }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(text(p)).then(done, function () { b.textContent = 'Couldn’t copy'; });
        }
      };
      function stillOn() { return PL.t && (mvT[PL.th] || []).some(function (d) { return dayISO(d.day) === PL.d && d.movies.some(function (m) { return mvKey(m.movie) === mvKey(PL.m) && m.shows.some(function (s) { return s.times.indexOf(PL.t) >= 0; }); }); }); }
      box.oninput = function (e) {
        if (!box.querySelector('.op')) return; var t = e.target;
        if (t.classList.contains('op-q')) { q = t.value; box.querySelector('.op-r').innerHTML = results(); }
        else if (t.hasAttribute('data-op$')) { PL[t.getAttribute('data-op$')] = t.value; out(); }
        else if (t.classList.contains('op-hd')) { PL.d = t.value; PL.k = ''; out(); }
        else if (t.classList.contains('op-ht')) { var a = t.value.split(':'); PL.t = a.length > 1 ? ((+a[0] % 12) || 12) + ':' + a[1] + (+a[0] >= 12 ? 'pm' : 'am') : ''; PL.k = ''; out(); }
      };
      box.onchange = function (e) { if (e.target.classList.contains('op-th')) { PL.th = e.target.value; if (!stillOn()) PL.d = PL.t = PL.k = ''; plSave(); loadTimes(); paint(); } };
      if (PL.m) loadInfo(); if (PL.th) loadTimes(); paint();
    }
    function openBig(openIdx, kind, url) {   // url: the movie or show to bring into view
      S.movies.then(function (x) {
        if (!x) return;
        var k0 = openIdx >= 0 ? 'm' : kind || tab, T = [['p', '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><g transform="rotate(-14 12 12)"><path d="M2.5 7.5h19v3a1.8 1.8 0 0 0 0 3.6v3h-19v-3a1.8 1.8 0 0 0 0-3.6z" fill="#9B1220" stroke="#1A0F0A" stroke-width="1.1" stroke-linejoin="round"/><path d="M16.6 8.6v7.6" stroke="#FFE7A3" stroke-width="1.1" stroke-dasharray="1.5 1.5"/><path d="M9.6 9.3l1 2 2.2.3-1.6 1.6.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.6 2.2-.3z" fill="#FFD45E"/></g></svg><span>Plan an outing</span>'], ['m', '🎬 Movies'], ['l', '🎤 Live shows'], ['s', '📺 Streaming']];
        var bx = openDlg('🎬', 'Movies and Shows', 'Around ' + (x.place || 'you') + (x.state ? ', ' + x.state : ''),
          '<div class="mv-wrap"><div class="mv-tabs" role="tablist">' + T.map(function (t) { return '<button type="button"' + (t[0] === 'p' ? ' class="mv-ptab"' : '') + ' data-bmvt="' + t[0] + '" aria-pressed="' + (t[0] === k0) + '">' + t[1] + '</button>'; }).join('') + '</div><div class="mv-bbody"></div></div>');
        var dlg = $('#pt-dlg'); dlg.classList.add('mv-bigdlg');
        var bb = bx.querySelector('.mv-bbody');
        function paintB(k) { if (k === 'p') planUI(bb, x); else bb.innerHTML = k === 'm' ? drawM(x, true) : k === 'l' ? drawL(x) : drawS(x); bx.querySelectorAll('[data-bmvt]').forEach(function (y) { y.setAttribute('aria-pressed', String(y.dataset.bmvt === k)); }); }
        paintB(k0);
        bb.addEventListener('toggle', onTT, true); bb.addEventListener('click', onDay);
        // tapping a showtime starts a plan with that movie, theater and time
        bb.addEventListener('click', function (e) {
          var s = e.target.closest('.mv-tb .mv-times span'); if (!s) return;
          var tt = ((x.movies && x.movies.theaters) || [])[+s.closest('details.mv-tt').dataset.mvi], dl = s.closest('.mv-dlist'), dy = tt && (mvT[tt.name] || [])[+dl.dataset.mvdl], k = s.parentNode.querySelector('em'); if (!dy) return;
          PL.m = s.closest('.mv-mv').querySelector('b').textContent; PL.th = tt.name; PL.d = dayISO(dy.day); PL.t = s.textContent; PL.k = k ? k.textContent : ''; plSave(); paintB('p'); $('#pt-dlg-body').scrollTop = 0;
        });
        bx.querySelector('.mv-tabs').addEventListener('click', function (e) { var t = e.target.closest('[data-bmvt]'); if (t) paintB(t.dataset.bmvt); });
        if (url) setTimeout(function () { var a = [].filter.call(bb.querySelectorAll('a.mv-st'), function (y) { return y.getAttribute('href') === url; })[0]; if (a) { a.scrollIntoView({ block: 'center' }); a.classList.add('mv-hit'); } }, 60);
        if (openIdx >= 0) setTimeout(function () { var d = bb.querySelector('details.mv-tt[data-mvi="' + openIdx + '"]'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); } }, 30);
      });
    }
    $('#pt-dlg').addEventListener('close', function () { $('#pt-dlg').classList.remove('pt-wide', 'mv-bigdlg'); });
    function drawL(x) {
      if (!LIVE_ON) return '';
      var L = x.live || {};
      if (!L.configured) return '<p class="mv-note">🎤 Concerts, theater, comedy and games within 50 miles will show here once the site’s free Ticketmaster key is added.</p><a class="mv-more" href="https://www.ticketmaster.com/discover/concerts" target="_blank" rel="noopener">Browse Ticketmaster ↗</a>';
      if (!(L.events || []).length) return '<p class="mv-note">No upcoming live shows found within 50 miles.</p>';
      return '<div class="mv-list">' + L.events.map(function (e) {
        var d = e.date ? new Date(e.date + 'T' + (e.time || '12:00:00')) : null;
        var when = d ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + (e.time ? ' · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '') : '';
        return '<a class="mv-ev" href="' + esc(e.url) + '" target="_blank" rel="noopener">' + (e.img ? '<img loading="lazy" alt="" src="' + esc(e.img) + '">' : '<span class="mv-ph">🎤</span>') +
          '<span><b>' + esc(e.name) + '</b><small>' + esc([when, e.venue, e.city, e.mi != null ? Math.round(e.mi) + ' mi' : ''].filter(Boolean).join(' · ')) + '</small>' + (e.genre && e.genre !== 'Undefined' ? '<em>' + esc(e.genre) + '</em>' : '') + '</span></a>';
      }).join('') + '</div><p class="pc-src">Live events from Ticketmaster</p>';
    }
    function drawS(x) {
      var L = (x.streaming && x.streaming.list) || [];
      if (!L.length) return '<p class="mv-note">No new streaming episodes listed for today yet.</p>';
      return '<p class="mv-day">New on streaming today</p><div class="mv-grid">' + L.map(function (v) {
        return '<a class="mv-st" href="' + esc(v.url || '#') + '" target="_blank" rel="noopener">' + (v.img ? '<img loading="lazy" alt="" src="' + esc(v.img) + '">' : '<span class="mv-ph">📺</span>') +
          (v.tag ? '<em>' + esc(v.tag) + '</em>' : '') + '<b>' + esc(v.show) + '</b><small>' + esc(v.service) + (v.s ? ' · S' + v.s + (v.n ? ' E' + v.n : '') : '') + '</small></a>';
      }).join('') + '</div><p class="pc-src">Streaming schedule from TVmaze (CC BY-SA)</p>';
    }
    function draw() {
      S.movies.then(function (x) {
        if (!x) { body.innerHTML = '<p class="mv-note">Movies and shows couldn’t load right now.</p>'; return; }
        body.innerHTML = tab === 'm' ? drawM(x) : tab === 'l' ? drawL(x) : drawS(x); body.scrollTop = 0;
      });
    }
    // Dec 28: like Health & Fitness, the panel takes turns on its own (Movies, then Streaming, then Live shows when there are
    // any), about 18 s each, paused while the mouse is over it. A tab you pick stays for a minute, then the turns carry on.
    var KINDS = ['m'], heldTill = 0;
    function setTab(k, byUser) {
      tab = k; b.querySelectorAll('[data-mvt]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.mvt === k)); }); draw();
      only = MIX.some(function (m) { return m.k === k; }) ? k : ''; at = -1; step(1); go();
      if (byUser) heldTill = Date.now() + 60000;
    }
    b.querySelector('.mv-tabs').addEventListener('click', function (e) { var t = e.target.closest('[data-mvt]'); if (t) setTab(t.dataset.mvt, true); });
    var tabT = setInterval(function () {
      if (!b.isConnected) return clearInterval(tabT);
      if (Date.now() < heldTill || b.matches(':hover') || document.hidden || KINDS.length < 2) return;
      if (body.querySelector('details.mv-tt[open]')) return;                 // someone is reading a theater's times
      setTab(KINDS[(KINDS.indexOf(tab) + 1) % KINDS.length], false);
    }, 18000);
    // Dec 28: like Health & Fitness, a big card in front takes turns: a theater, something new on streaming, a live show.
    // Picking a tab keeps the card to that kind for a minute, then it goes back to the mix. Tap the card to open it.
    var sp = document.createElement('div'); sp.className = 'mv-spot';
    sp.innerHTML = '<a class="mv-sp-card" role="button" tabindex="0"></a><div class="mv-sp-nav"><button type="button" data-mvs="-1" aria-label="Previous">‹</button><span class="mv-sp-n"></span><button type="button" data-mvs="1" aria-label="Next">›</button></div>';
    body.parentNode.insertBefore(sp, body);
    var MIX = [], only = '', at = 0, spT = 0, card = sp.querySelector('.mv-sp-card'), num = sp.querySelector('.mv-sp-n');
    function pool() { if (tab === 'l' && !LIVE_ON) return []; return only ? MIX.filter(function (m) { return m.k === only; }) : MIX; }
    function step(d) {
      var P = pool(); if (!P.length) { sp.hidden = true; return; } sp.hidden = false;
      at = ((at + d) % P.length + P.length) % P.length; var m = P[at];
      card.classList.remove('in'); void card.offsetWidth;
      card.className = 'mv-sp-card k-' + m.k + (m.img ? ' has-img' : '');
      card.style.backgroundImage = m.img ? 'linear-gradient(180deg, rgba(10,8,30,.15) 0%, rgba(10,8,30,.82) 72%), url("' + m.img.replace(/"/g, '') + '")' : '';
      card.innerHTML = '<span class="mv-sp-k">' + esc(m.kick) + '</span><b>' + esc(m.title) + '</b>' + (m.sub ? '<small>' + esc(m.sub) + '</small>' : '') + '<span class="mv-sp-go">' + esc(m.go) + '</span>';
      card.dataset.i = MIX.indexOf(m); card.classList.add('in'); num.textContent = (at + 1) + ' / ' + P.length;
    }
    function go() { clearInterval(spT); spT = setInterval(function () { if (!sp.isConnected) return clearInterval(spT); if (!sp.matches(':hover') && !document.hidden) step(1); }, 6000); }
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
    sp.addEventListener('click', function (e) {
      var nb = e.target.closest('[data-mvs]'); if (nb) { e.preventDefault(); step(+nb.dataset.mvs); go(); return; }
    });
    S.movies.then(function (x) {
      if (!x) { sp.hidden = true; return; }
      var T = ((x.movies && x.movies.theaters) || []).map(function (t, i) { return { k: 'm', i: i, kick: '🎬 Movie theater near you', title: t.name, sub: [t.mi != null ? t.mi + ' mi away' : '', t.rating ? '★ ' + t.rating : '', t.addr ? t.addr.split(',')[0] : ''].filter(Boolean).join(' · '), go: 'Movies & times ›' }; });
      var St = ((x.streaming && x.streaming.list) || []).filter(function (v) { return v.img; }).slice(0, 10).map(function (v) { return { k: 's', kick: '📺 ' + (v.tag || 'New today') + ' · ' + v.service, title: v.show, sub: v.s ? 'Season ' + v.s + (v.n ? ', episode ' + v.n : '') + (v.ep ? ' · ' + v.ep : '') : (v.ep || ''), img: v.img, url: v.url, go: 'See the show ›' }; });
      var Lv = ((LIVE_ON && x.live && x.live.events) || []).slice(0, 10).map(function (e) { return { k: 'l', kick: '🎤 Live · ' + (e.date ? new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'soon'), title: e.name, sub: [e.venue, e.city].filter(Boolean).join(' · '), img: e.img, url: e.url, go: 'Tickets ↗' }; });
      var Mv = ((x.now && x.now.list) || []).slice(0, 10).map(function (v) { return { k: 'm', kick: '🎬 In theaters now', title: v.title, sub: v.rating ? '★ ' + v.rating + ' / 10' : '', img: v.img, url: v.url, go: 'See the movie ›' }; });
      var n = Math.max(T.length, St.length, Lv.length, Mv.length);
      for (var i = 0; i < n; i++) [Mv[i], T[i], St[i], Lv[i]].forEach(function (m) { if (m) MIX.push(m); });
      KINDS = ['m', 's', 'l'].filter(function (k) { return MIX.some(function (m) { return m.k === k; }); });
      only = MIX.some(function (m) { return m.k === tab; }) ? tab : ''; at = -1; step(1); go();
    });
    draw();
  }
  // Dec 26: on wide screens This day in history gets its own panel (Games' old spot); otherwise it stays under Did you know
  function otdMove() {
    var c = document.querySelector('#pt-grid .fx-otd'); if (!c) return;
    var p = document.querySelector('#pt-grid .pt-otdp:not([hidden]) .pt-w-b'), home = document.querySelector('#pt-grid .pt-w.dyk .pt-w-b');
    var to = p || home; if (to && c.parentNode !== to) to.appendChild(c);
    var dy = document.querySelector('#pt-grid .pt-w.dyk'); if (dy) dy.classList.toggle('dyk-one', !!p);
  }
  // Dec 25: two cards: Did you know? (Wikipedia's DYK facts) above, This day in history below; each flips on its own
  function factsPanel(b, sub) {
    sub.innerHTML = '';
    var card = function (cls, ic, k) {
      return '<div class="fx-card ' + cls + '"><span class="fx-k"><span aria-hidden="true">' + ic + '</span> ' + k + '</span><p class="fx-t" aria-live="polite">Gathering facts…</p>' +
        '<div class="fx-nav"><button type="button" data-fxn="-1" aria-label="Previous">‹</button><button type="button" data-fxn="1" aria-label="Next">›</button></div>' +
        '<a class="fx-src" target="_blank" rel="noopener" hidden>Wikipedia</a><i class="fx-bar" aria-hidden="true"></i></div>';
    };
    b.innerHTML = card('fx-dyk', '💡', 'Did you know?') + card('fx-otd', '📅', 'This day in history');
    setTimeout(otdMove, 0);
    fxLoad().then(function (L) {
      if (!b.isConnected) return;
      var deck = function (el, A, fmt) {
        var i = 0, timer = 0, t = el.querySelector('.fx-t'), a = el.querySelector('.fx-src'), bar = el.querySelector('.fx-bar');
        if (!A.length) { t.textContent = 'Nothing to show right now.'; el.querySelector('.fx-nav').hidden = true; return; }
        var show = function (k) {
          i = (k + A.length) % A.length; var f = A[i];
          t.classList.add('out'); setTimeout(function () { t.textContent = fmt(f); t.classList.remove('out'); }, 180);
          fxMark(f.t); a.hidden = !f.w; if (f.w) a.href = 'https://en.wikipedia.org/wiki/' + f.w;
          if (bar) { bar.classList.remove('go'); void bar.offsetWidth; bar.classList.add('go'); }
        };
        var go = function () { clearInterval(timer); timer = setInterval(function () { if (!el.isConnected) return clearInterval(timer); if (!el.matches(':hover') && !document.hidden) show(i + 1); }, 30000); };
        el.addEventListener('click', function (e) { var nv = e.target.closest('[data-fxn]'); if (nv) { show(i + (+nv.getAttribute('data-fxn'))); go(); } });
        show(0); go();
      };
      deck(b.querySelector('.fx-dyk'), L.filter(function (f) { return f.k.indexOf('today') < 0; }), function (f) { return f.t.replace(/^Did you know that /, '… that '); });
      // this day in history, oldest first
      var O = L.filter(function (f) { return f.k.indexOf('today') >= 0; }).sort(function (x, y) { return (+(x.t.match(/in (-?\d+):/) || [0, 0])[1]) - (+(y.t.match(/in (-?\d+):/) || [0, 0])[1]); });
      var otdEl = b.querySelector('.fx-otd') || document.querySelector('#pt-grid .fx-otd');
      deck(otdEl, O, function (f) {
        var m = f.t.match(/^On this day in (-?\d+): (.*)$/); if (!m) return f.t;
        var y = +m[1]; return 'Year ' + (y < 0 ? -y + ' BC' : y) + ' · ' + m[2];
      });
      var kd = otdEl && otdEl.querySelector('.fx-k'); if (kd) kd.insertAdjacentHTML('beforeend', ' · ' + esc(new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })));
    });
  }
  // "Did you know?": short facts about the town, picked from its Wikipedia article (CC BY-SA), one at a time
  var STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico' };
  function triviaBox(x) {
    return x && x.place ? '<div class="vd-dyk"><span class="dyk-ic" aria-hidden="true">💡</span><div class="dyk-b"><span class="dyk-k">Did you know? <em>' + esc(x.place) + '</em></span>' +
      '<p class="vd-dyk-t" aria-live="polite">Looking up ' + esc(x.place) + '…</p></div>' +
      '<div class="dyk-nav"><button type="button" class="dyk-p" aria-label="Previous fact" hidden>‹</button><button type="button" class="dyk-n" aria-label="Next fact" hidden>›</button>' +
      '<a class="vd-dyk-src" hidden target="_blank" rel="noopener">Wikipedia ↗</a></div><i class="dyk-bar" aria-hidden="true"></i></div>' : '';
  }
  var dykTimer = 0;
  // Dec 25: when the town's own facts run out, facts from nearby towns and then the state follow; facts already seen go last
  function dykFacts(title, coords) {
    var u = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts' + (coords ? '|coordinates' : '') + '&explaintext=1&exsectionformat=plain&titles=' + encodeURIComponent(title);
    return fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      var pg = j && j.query && j.query.pages ? Object.values(j.query.pages)[0] : null, txt = pg && pg.extract || '';
      // keep sentences that tell a story: a year, a name's origin, a first or a famous resident; skip census tables and lists
      var L = txt.split(/\n+/).filter(function (para) { return para.length > 120; }).join(' ')
        .split(/(?<=[.!?])\s+(?=[A-Z])/).map(function (s) { return s.trim(); })
        .filter(function (s) { return s.length >= 60 && s.length <= 230 && !/census|population|households|per capita|median|%|km2|sq mi|racial|demograph|=/i.test(s); })
        .filter(function (s) { return /\b(1[5-9]\d\d|20[0-2]\d)\b|named|founded|first|oldest|largest|known as|known for|home to|nicknam|famous|originally|incorporated/i.test(s); });
      L = L.filter(function (s, i) { return L.indexOf(s) === i; });
      return { L: L, page: pg && pg.title || title, co: pg && pg.coordinates && pg.coordinates[0] };
    }).catch(function () { return { L: [], page: title }; });
  }
  function dykSeen() { try { return JSON.parse(localStorage.getItem('mlc-dyk-seen') || '[]'); } catch (e) { return []; } }
  function dykMark(f) {
    try { var a = dykSeen(), k = f.slice(0, 48); if (a.indexOf(k) < 0) { a.push(k); localStorage.setItem('mlc-dyk-seen', JSON.stringify(a.slice(-400))); } } catch (e) { /* storage blocked */ }
  }
  function trivia(el, x) {
    if (!x || !x.place) return;
    var st = STATES[x.state] || x.state || '', title = x.place + (st ? ', ' + st : '');
    var key = 'dyk:' + title, put = function (D) {
      var box = el.querySelector('.vd-dyk'); if (!box) return;
      var t = box.querySelector('.vd-dyk-t'), a = box.querySelector('.vd-dyk-src'), em = box.querySelector('.dyk-k em');
      if (!D.length) { box.remove(); return; }
      a.hidden = false;
      var i = 0, bar = box.querySelector('.dyk-bar');
      var paint = function () {
        var f = D[i]; t.textContent = f.t; dykMark(f.t);
        if (em) em.textContent = f.place;
        a.href = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(f.page.replace(/ /g, '_'));
      };
      var show = function (k) {
        i = (k + D.length) % D.length; t.classList.add('out');
        setTimeout(function () { paint(); t.classList.remove('out'); }, 220);
        if (bar) { bar.classList.remove('go'); void bar.offsetWidth; bar.classList.add('go'); }
      };
      var go = function () { clearInterval(dykTimer); dykTimer = setInterval(function () { if (!document.body.contains(t)) return clearInterval(dykTimer); if (!box.matches(':hover')) show(i + 1); }, 12000); };
      paint(); if (bar) bar.classList.add('go');
      if (D.length > 1) {
        var p = box.querySelector('.dyk-p'), n = box.querySelector('.dyk-n'); p.hidden = n.hidden = false;
        p.onclick = function () { show(i - 1); go(); }; n.onclick = function () { show(i + 1); go(); };
      }
      go();
    };
    if (S[key]) return put(S[key]);
    var short = function (pg) { return String(pg).replace(/,.*$/, ''); };
    dykFacts(title, true).then(function (home) {
      // nearby towns: places within 30 km from Wikidata (cities, towns and census places with an English Wikipedia article), nearest first
      var near = home.co ? fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(
          'SELECT ?title ?dist WHERE { SERVICE wikibase:around { ?p wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(' + (+home.co.lon) + ' ' + (+home.co.lat) + ')"^^geo:wktLiteral ; wikibase:radius "30" ; wikibase:distance ?dist . } ' +
          'VALUES ?k { wd:Q1093829 wd:Q15127012 wd:Q498162 wd:Q62049 wd:Q3957 wd:Q532 wd:Q13218357 } ?p wdt:P31 ?k . ' +
          '?a schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . } ORDER BY ?dist LIMIT 20'))
        .then(function (r) { return r.json(); }).then(function (j) {
          var seen = {}, T = ((j.results && j.results.bindings) || []).map(function (b) { return b.title.value; })
            .filter(function (tt) { var ok = tt !== home.page && !seen[tt]; seen[tt] = 1; return ok; }).slice(0, 5);
          return Promise.all(T.map(function (tt) { return dykFacts(tt); }));
        }).catch(function () { return []; }) : Promise.resolve([]);
      return Promise.all([near, st ? dykFacts(st) : Promise.resolve({ L: [], page: '' })]).then(function (r) {
        var tag = function (o, place) { return o.L.slice(0, 14).map(function (tt) { return { t: tt, place: place, page: o.page }; }); };
        var D = tag(home, x.place), N = r[0].map(function (o) { return tag(o, short(o.page)); });
        // nearby towns take turns so no single neighbor floods the card
        for (var k = 0, more = true; more; k++) { more = false; N.forEach(function (L) { if (L[k]) { D.push(L[k]); more = true; } }); }
        D = D.concat(tag(r[1], st));
        var u = {}; D = D.filter(function (f) { if (u[f.t]) return false; u[f.t] = 1; return true; });
        var seen = dykSeen(), fresh = D.filter(function (f) { return seen.indexOf(f.t.slice(0, 48)) < 0; }), old = D.filter(function (f) { return seen.indexOf(f.t.slice(0, 48)) >= 0; });
        S[key] = fresh.concat(old); put(S[key]);
      });
    }).catch(function () { var box = el.querySelector('.vd-dyk'); if (box) box.remove(); });
  }

  // ---------- Flooding (Dec 20): NWS flood alerts + NOAA river/creek gauges within 25 miles ----------
  function openFlood() {
    var b = openDlg('🌊', 'Flooding', 'Checking…', '<p class="pt-empty">Loading…</p>');
    fetch('/api/mlc-flood?zip=' + S.zip).then(function (r) { return r.json(); }).then(function (x) {
      $('#pt-dlg-sub').textContent = (x.place ? x.place + ', ' + x.state : 'Near you') + ' · checked ' + ago(x.at);
      var CAT = { major: 'Major flooding', moderate: 'Moderate flooding', minor: 'Minor flooding', action: 'Near flood stage' };
      var al = (x.alerts || []).map(function (a) {
        return '<li class="al ' + (/warning/i.test(a.title) ? 'red' : 'amber') + '"><i aria-hidden="true"></i><span><b>' + esc(a.title) + '</b><span class="meta">' +
          esc([a.headline !== a.title ? a.headline : '', a.expires ? 'ends ' + new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''].filter(Boolean).join(' · ').slice(0, 260)) + '</span>' +
          (a.instruction ? '<span class="meta">' + esc(a.instruction.slice(0, 240)) + '</span>' : '') + '</span></li>';
      }).join('');
      var gs = (x.gauges || []).map(function (g) {
        var st = g.now ? CAT[g.now] : g.next ? 'Forecast: ' + CAT[g.next].toLowerCase() : 'Normal';
        var u = safeUrl(g.link);
        return '<li class="al ' + (/major|moderate|minor/.test(g.now) ? 'red' : g.now || g.next ? 'amber' : '') + '"><i aria-hidden="true"></i><span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(g.name) + '</a>' : '<b>' + esc(g.name) + '</b>') +
          '<span class="meta">' + esc(st) + (g.stage != null ? ' · ' + esc(Number(g.stage).toFixed(1)) + ' ' + esc(g.unit || 'ft') : '') + ' · ' + esc(g.mi) + ' mi away</span></span></li>';
      }).join('');
      b.innerHTML = '<div class="pc-stats"><div class="a"><b>' + num((x.alerts || []).length) + '</b><span>flood alerts</span></div>' +
          '<div class="u"><b>' + num(x.flooding) + '</b><span>gauges in flood</span></div><div><b>' + num(x.rising) + '</b><span>forecast to flood</span></div></div>' +
        '<h3 class="pc-h">Flood watches, warnings &amp; advisories</h3>' + (al ? '<ul class="pt-list">' + al + '</ul>' : '<p class="pt-emg-ok">✓ No flood alerts for this spot right now.</p>') +
        '<h3 class="pc-h">Rivers &amp; creeks nearby <small>within 25 miles</small></h3>' + (gs ? '<ul class="pt-list">' + gs + '</ul>' : '<p class="pt-empty">No river gauges within 25 miles.</p>') +
        '<p class="pc-src">Alerts from the <a href="https://www.weather.gov/" target="_blank" rel="noopener">National Weather Service</a>; river levels from NOAA’s <a href="https://water.noaa.gov/" target="_blank" rel="noopener">National Water Prediction Service</a>. Never drive through flooded roads: turn around, don’t drown.</p>';
    }, function () { b.innerHTML = '<p class="pt-empty">Flood information couldn’t be loaded right now. Please try again in a moment.</p>'; });
  }
  // ---------- DUI checkpoints (Dec 20): announced by police to local news; last 10 days ----------
  // Dec 21: the Police pop-up: police & safety alerts, police activity (calls for service where the city publishes them,
  // police news everywhere), then DUI checkpoints
  // Dec 23: the Around town heading is a button: it opens the Out and about planner on the home page, over the map
  document.addEventListener('click', function (e) {
    var h = e.target.closest('.pt-w.markets .pt-w-h'); if (!h || window.parent === window || S.editing) return;
    openEvents();   // Dec 25: opens Local events (with markets and sales), the same as the map's Local events button
  });
  document.addEventListener('keydown', function (e) {
    var h = e.target.closest && e.target.closest('.pt-w.markets .pt-w-h'); if (!h || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); h.click();
  });
  // Dec 23: Safety alerts (police and safety alerts, police activity, DUI checkpoints), under Markets, events & things to do.
  // The home page works out its status and sends it here; on a page of its own the button just says to click.
  function safetyState() { try { return (window.parent !== window && parent.__mlcSafety) || SAFETY; } catch (e) { return SAFETY; } }
  var SAFETY = null;
  function safetyBtn() {
    var s = safetyState() || { txt: window.parent !== window ? 'Checking…' : 'Alerts, police activity, checkpoints', badge: '', hot: false, tip: '' };
    return '<div class="pt-safety-row"><button type="button" class="pt-safety" data-safety aria-describedby="pt-safety-tip"><span class="i" aria-hidden="true">🚔</span>' +
      '<span class="t"><b>Safety alerts</b><small>' + esc(s.txt) + '</small></span><span class="n' + (s.hot ? ' hot' : '') + '"' + (s.badge ? '' : ' hidden') + '>' + esc(s.badge) + '</span>' +
      '<span class="pt-safety-tip" id="pt-safety-tip" role="tooltip">' + (s.tip || '<b>Safety alerts</b><span>Police and safety alerts, police activity and DUI checkpoints</span>') + '</span></button></div>';
  }
  function safetyPaint() {
    var s = safetyState(); if (!s) return;
    [].slice.call(document.querySelectorAll('[data-safety]')).forEach(function (b) {
      b.querySelector('small').textContent = s.txt;
      var n = b.querySelector('.n'); n.hidden = !s.badge; n.textContent = s.badge; n.classList.toggle('hot', s.hot);
      b.querySelector('.pt-safety-tip').innerHTML = s.tip; b.setAttribute('aria-label', 'Safety alerts: ' + s.txt);
    });
  }
  addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'mlc-safety') { SAFETY = e.data.s; safetyPaint(); } });
  document.addEventListener('click', function (e) { if (e.target.closest('[data-safety]')) openDui(); });
  function openDui() {
    var b = openDlg('🚔', 'Safety alerts', 'Checking…', '<p class="pt-empty">Loading…</p>');
    var POLRE = /\b(police|sheriff|deput|officers?|chp|highway patrol|arrest|suspect|shooting|shot|stabb|robber|burglar|theft|stolen|homicide|murder|assault|carjack|pursuit|chase|swat|standoff|investigat)/i;
    var ED = emergencyData().catch(function () { return { police: [], amber: [], e911: [] }; });
    var PD = policeData().catch(function () { return null; });
    var NW = (S.data.news || Promise.resolve({})).then(function (n) { return n; }).catch(function () { return {}; });
    var DU = fetch('/api/mlc-dui?zip=' + S.zip + '&v=4').then(function (r) { return r.json(); }).catch(function () { return {}; });
    Promise.all([ED, PD, NW, DU]).then(function (r) {
      var x = r[0] || {}, pc = r[1], nw = r[2] || {}, du = r[3] || {};
      $('#pt-dlg-sub').textContent = (S.place || du.place || 'Near you') + (du.county ? ' · ' + du.county : '') + (x.at ? ' · checked ' + ago(x.at) : '');
      var arow = function (a, sev) {
        return '<li class="al ' + sev + '"><i aria-hidden="true"></i><span><b>' + esc(a.title) + '</b><span class="meta">' + esc([a.headline !== a.title ? a.headline : '', a.area, a.expires ? 'ends ' + new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''].filter(Boolean).join(' · ').slice(0, 240)) + '</span></span></li>';
      };
      var alerts = [].concat((x.amber || []).map(function (a) { return arow(a, 'red'); }), (x.police || []).map(function (a) { return arow(a, 'red'); }), (x.e911 || []).map(function (a) { return arow(a, 'amber'); }));
      var cut = Date.now() - 2 * 864e5, seen = {};
      var news = (nw.articles || []).filter(function (a) { var t = String(a.title || ''); if (!POLRE.test(t) || /checkpoint/i.test(t) || seen[t]) return false;   /* checkpoint stories have their own section */ seen[t] = 1; return !a.published || Date.parse(a.published) > cut; }).slice(0, 8);
      var nrow = function (a) { var u = safeUrl(a.link); return '<li class="al"><i aria-hidden="true"></i><span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(a.title) + '</a>' : '<b>' + esc(a.title) + '</b>') + '<span class="meta">' + esc([a.source, a.published ? ago(a.published) : ''].filter(Boolean).join(' · ')) + '</span></span></li>'; };
      var up = du.upcoming || [], rec = du.items || [];
      var drow = function (i, isUp) {
        var u = safeUrl(i.link), d = i.when ? new Date(i.when + 'T12:00:00Z') : null;
        var chip = isUp ? '<span class="du-date">' + (d ? '<b>' + esc(d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })) + '</b>' + esc(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })) : '<b>Soon</b>date TBA') + '</span>' : '<i aria-hidden="true"></i>';
        return '<li class="al ' + (isUp ? 'du-up' : 'amber') + '">' + chip + '<span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(i.title) + '</a>' : '<b>' + esc(i.title) + '</b>') + '<span class="meta">' + esc([i.source, i.at ? 'posted ' + ago(i.at) : ''].filter(Boolean).join(' · ')) + '</span></span></li>';
      };
      b.innerHTML =
        '<div class="pc-stats"><div class="' + (alerts.length ? 'a' : '') + '"><b>' + alerts.length + '</b><span>police &amp; safety alerts</span></div>' +
          '<div class="u"><b>' + (pc && pc.supported && pc.total ? num(pc.total) : news.length) + '</b><span>' + (pc && pc.supported && pc.total ? 'police calls (latest day)' : 'police stories, last 2 days') + '</span></div>' +
          '<div><b>' + up.length + '</b><span>DUI checkpoints coming up</span></div></div>' +
        '<h3 class="pc-h">Police &amp; safety alerts</h3>' + (alerts.length ? '<ul class="pt-list">' + alerts.join('') + '</ul>' : '<p class="pt-emg-ok">✓ No police, AMBER or emergency alerts for your area right now.</p>') +
        '<h3 class="pc-h">Police activity</h3>' +
          (pc && pc.supported && pc.total ? policeHTML(pc) : '') +
          (news.length ? (pc && pc.supported ? '<h3 class="pc-h">In the news <small>last 2 days</small></h3>' : '') + '<ul class="pt-list">' + news.map(nrow).join('') + '</ul>'
            : (pc && pc.supported ? '' : '<p class="pt-empty">No police stories in local news in the last 2 days.</p>')) +
        '<h3 class="pc-h">DUI checkpoints coming up</h3>' + (up.length ? '<ul class="pt-list">' + up.map(function (i) { return drow(i, true); }).join('') + '</ul>' : '<p class="pt-emg-ok">✓ None announced in ' + esc(du.county || du.place || 'your area') + ' for the coming days.</p>') +
          (rec.length ? '<h3 class="pc-h">Checkpoint results <small>last few days</small></h3><ul class="pt-list">' + rec.map(function (i) { return drow(i, false); }).join('') + '</ul>' : '') +
        '<p class="pc-src">Alerts from the National Weather Service and county emergency feeds; police calls from the city’s open data where published (San Jose today); stories and checkpoints from local news. In an emergency, call 911.</p>';
    }, function () { b.innerHTML = '<p class="pt-empty">Couldn’t check right now. Please try again in a moment.</p>'; });
  }



  // ---------- Emergency alerts: 911, police, fire, earthquakes, AMBER (retired from the top area) ----------
  function emergencyBtn() {
    return '<button type="button" class="pt-emg" data-emergency aria-haspopup="dialog"><span class="pt-emg-t"><span class="s" aria-hidden="true">🚨</span><b>Emergency alerts</b><span class="pt-emg-n" hidden></span></span>' +
      '<span class="pt-emg-ic" aria-hidden="true"><i class="c911">911</i><i title="Police">🚓</i><i title="Fire">🔥</i><i title="Earthquakes">〰️</i><i class="amb">AMBER</i></span></button>';
  }
  function emergencyData() {
    var d = S.data;
    return Promise.all([d.alerts.catch(function () { return {}; }), d.county.catch(function () { return {}; })]).then(function (r) {
      var A = (r[0] && r[0].alerts) || {}, C = r[1] || {};
      var amber = (A.crime || []).filter(function (a) { return /amber|abduct|child/i.test((a.title || '') + ' ' + (a.headline || '')); });
      var police = (A.crime || []).filter(function (a) { return amber.indexOf(a) < 0; }).concat(C.emergency || []);
      var e911 = (A.county || []).concat(A.city || []).filter(function (a) { return /evacuat|shelter|civil|emergency|911|hazard|boil|danger/i.test((a.title || '') + ' ' + (a.headline || '')); });
      return { e911: e911, police: police, fire: A.fire || [], quakes: C.quakes || [], amber: amber, weather: (A.weather || []).concat(A.advisories || []), county: C.county || '', at: r[0] && r[0].at };
    });
  }
  function fillEmergency() {
    var b = document.querySelector('[data-emergency]'); if (!b || !S.data || !S.data.alerts) return;
    emergencyData().then(function (x) {
      var urgent = x.e911.length + x.police.length + x.amber.length + x.fire.filter(function (f) { return f.mi == null || f.mi <= 25; }).length + x.quakes.filter(function (q) { return q.mag >= 4.5; }).length;
      var n = x.e911.length + x.police.length + x.fire.length + x.quakes.length + x.amber.length, c = b.querySelector('.pt-emg-n');
      c.hidden = !n; c.textContent = n; b.classList.toggle('hot', urgent > 0);
      b.setAttribute('aria-label', 'Emergency alerts: ' + (n ? n + ' active' : 'none right now'));
    }).catch(function () {});
  }
  function openEmergency() {
    var b = openDlg('🚨', 'Emergency alerts', 'Checking…', '<p class="pt-empty">Loading…</p>');
    emergencyData().then(function (x) {
      $('#pt-dlg-sub').textContent = (S.place || 'Near you') + (x.county ? ' · ' + x.county : '') + (x.at ? ' · checked ' + ago(x.at) : '');
      var row = function (a, sev) {
        return '<li class="al ' + sev + '"><i aria-hidden="true"></i><span><b>' + esc(a.title) + '</b><span class="meta">' + esc([a.headline !== a.title ? a.headline : '', a.area, a.expires ? 'ends ' + new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '', a.by].filter(Boolean).join(' · ').slice(0, 260)) + '</span></span></li>';
      };
      var sec = function (ico, title, list, html, none) {
        return '<section class="pt-emg-sec"><h3><span aria-hidden="true">' + ico + '</span>' + esc(title) + ' <em>' + (list.length || 'None') + '</em></h3>' + (list.length ? '<ul class="pt-list">' + html + '</ul>' : '<p class="pt-emg-ok">✓ ' + esc(none) + '</p>') + '</section>';
      };
      b.innerHTML = '<a class="pt-call911" href="tel:911"><b>📞 Call 911</b><span>for any emergency, a fire, a crime in progress or someone in danger</span></a>' +
        sec('🚨', 'Emergency orders (911)', x.e911, x.e911.map(function (a) { return row(a, 'red'); }).join(''), 'No evacuation, shelter-in-place or other emergency orders.') +
        sec('🚓', 'Police & safety', x.police, x.police.map(function (a) { return row(a, 'red'); }).join(''), 'No police alerts from local officials in the last 3 days.') +
        sec('🔥', 'Fire', x.fire, x.fire.map(function (a) { return row(a, 'amber'); }).join(''), 'No wildfires within 100 miles and no fire-weather warnings.') +
        sec('〰️', 'Earthquakes', x.quakes, x.quakes.map(function (q) {
          var u = safeUrl(q.link);
          return '<li class="al ' + (q.mag >= 4.5 ? 'red' : q.mag >= 3.5 ? 'amber' : '') + '"><i aria-hidden="true"></i><span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' : '<b>') + 'M' + esc(Number(q.mag).toFixed(1)) + ' · ' + esc(q.place) + (u ? '</a>' : '</b>') +
            '<span class="meta">' + esc(q.mi) + ' miles away · ' + esc(ago(q.time)) + '</span></span></li>';
        }).join(''), 'No earthquakes M2.5+ within 50 miles in the last 3 days.') +
        sec('🧒', 'AMBER alerts', x.amber, x.amber.map(function (a) { return row(a, 'red'); }).join(''), 'No AMBER alerts for this area right now.') +
        (x.weather.length ? sec('🌪️', 'Weather warnings & advisories', x.weather, x.weather.map(function (a) { return row(a, /warning|emergency/i.test(a.title) ? 'red' : 'amber'); }).join(''), '') : '') +
        '<p class="pt-small">From the National Weather Service, FEMA’s emergency alert system (messages from local police and officials), the National Interagency Fire Center and the U.S. Geological Survey. For everyday police activity, see News → Police.</p>';
    }, function () { b.innerHTML = '<p class="pt-empty">Alerts couldn’t be loaded right now. Please try again in a moment.</p>'; });
  }

  // Alerts near you, compact, at the top right
  function heroAlerts() {
    if (S.editing || !S.widgets.some(function (w) { return w.t === 'alerts'; })) return '';
    return '<section class="pt-heroal" aria-label="Alerts near you"><div class="pt-heroal-h">' + svg(I.alerts) + '<h2>Alerts near you</h2><span data-sub></span></div><div class="pt-heroal-b" data-body></div></section>';
  }
  function fillHeroAlerts(h) {
    var a = h.querySelector('.pt-heroal'); if (!a || !S.data || !S.data.alerts) return;
    alertsInto(a.querySelector('[data-body]'), a.querySelector('[data-sub]'));
  }

  function renderFoot() {
    var f = $('#pt-foot');
    f.innerHTML = '<span>Weather and alerts: National Weather Service, FEMA, NIFC, USGS. News: local sources. Figures: U.S. Census Bureau. <a href="/">mylocalcircle.us</a></span>' +
      (S.mode === 'page' && !S.key ? '<form data-report><label for="pt-report" style="position:absolute;left:-9999px">What’s wrong with this page?</label><input id="pt-report" maxlength="300" placeholder="Something wrong with this page? Tell us"><button class="pt-btn pt-btn-sm">Report page</button></form>' : '');
  }

  // ---------- Bookmarks dropdown ----------
  var bmOpen = false;
  function bmHost(u) { return u.replace(/^https:\/\//, '').split('/')[0].replace(/^www\./, ''); }
  function saveLinks(L, done) {
    var links = L.slice(0, 10);
    if (S.mode === 'zip') { S.links = links; if (!S.widgets.some(function (w) { return w.t === 'links'; })) S.widgets.push({ t: 'links' }); store(LS_LAYOUT, { widgets: S.widgets, links: S.links }); done && done(true); return; }
    if (!S.key) { done && done(false); return; }
    rpc('mlc_page_update', { p_name: S.name, p_key: S.key, p_title: S.page.title || '', p_about: S.page.about || '', p_zip: S.page.zip, p_widgets: S.widgets, p_links: links }).then(function (r) {
      if (r && r.ok) { S.links = links; S.page.links = links; } done && done(!!(r && r.ok), r && r.problem);
    }, function () { done && done(false); });
  }
  function bmPop() {
    var pop = document.getElementById('pt-bm-pop');
    if (!pop) { pop = document.createElement('section'); pop.id = 'pt-bm-pop'; pop.className = 'pt-bm-pop'; pop.setAttribute('aria-label', 'Bookmarks'); document.body.appendChild(pop); wireDrop(pop); }
    return pop;
  }
  function placeBm() {
    var btn = document.querySelector('[data-bm-open]'), pop = document.getElementById('pt-bm-pop'); if (!btn || !pop || !bmOpen) return;
    if (EMBED && !btn.getBoundingClientRect().width) {     // inside the home page the button lives up top, outside this frame
      var vw0 = document.documentElement.clientWidth, w0 = Math.min(380, vw0 - 24), vt = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vt')) || 0;
      pop.style.width = w0 + 'px'; pop.style.top = (vt + 20) + 'px'; pop.style.left = Math.round((vw0 - w0) / 2) + 'px'; return;
    }
    var r = btn.getBoundingClientRect(), w = Math.max(300, r.width), vw = document.documentElement.clientWidth;
    pop.style.width = w + 'px'; pop.style.top = (r.bottom + window.scrollY + 8) + 'px'; pop.style.left = Math.max(12, Math.min(r.left + window.scrollX, vw - w - 12)) + 'px';
  }
  function renderBm() {
    var pop = bmPop(), L = validLinks(), edit = canEdit();
    pop.hidden = !bmOpen; if (!bmOpen) return;
    pop.innerHTML = '<div class="pt-bm-head"><b>My bookmarks</b><span>' + L.length + (edit ? ' of 10' : '') + '</span><button type="button" class="pt-x pt-bm-x" data-bm-close aria-label="Close">×</button></div>' +
      (L.length ? '<ul class="pt-bm-list">' + L.map(function (l, k) {
        var u = safeUrl(l.url), h = bmHost(u);
        return '<li><a href="' + esc(u) + '" target="_blank" rel="noopener nofollow ugc" title="' + esc(h) + '"><img src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(h) + '&sz=64" width="20" height="20" alt="" loading="lazy" referrerpolicy="no-referrer">' +
          '<span><b>' + esc(l.label) + '</b><small>' + esc(h) + '</small></span></a>' + (edit ? '<button type="button" class="pt-bm-del" data-bm-del="' + k + '" aria-label="Delete ' + esc(l.label) + '">×</button>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="pt-empty pt-bm-empty">No bookmarks yet.</p>') +
      (edit ? (L.length < 10 ? '<form class="pt-bm-add" data-bm-add><input name="label" maxlength="40" placeholder="Name" aria-label="Bookmark name"><input name="url" maxlength="300" placeholder="https://…" aria-label="Bookmark address" inputmode="url"><button class="pt-btn pt-btn-sm pt-btn-main">Add</button></form>' : '<p class="pt-small">You have 10 bookmarks, the most a page can hold.</p>') +
        '<p class="pt-bm-tip">Tip: drag a link from a web page or the address bar and drop it on the bookmarks button or here.</p><p class="pt-bm-msg" aria-live="polite"></p>' : '');
    placeBm();
  }
  function bmMsg(t) { var m = document.querySelector('.pt-bm-msg'); if (m) m.textContent = t; else toast(t); }
  function addBookmark(label, url) {
    url = String(url || '').trim(); label = String(label || '').trim();
    if (/^http:\/\//i.test(url)) url = 'https://' + url.slice(7);
    if (!/^https:\/\//i.test(url) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) url = 'https://' + url;
    if (!safeUrl(url)) { bmMsg('That doesn’t look like a web address. It should start with https://'); return; }
    var L = validLinks();
    if (L.some(function (l) { return l.url === url; })) { bmMsg('That one is already in your bookmarks.'); return; }
    if (L.length >= 10) { bmMsg('You have 10 bookmarks, the most a page can hold. Delete one first.'); return; }
    L.push({ label: (label || bmHost(url)).slice(0, 40), url: url });
    saveLinks(L, function (ok, problem) {
      if (!ok) { bmMsg(problem || 'Not saved. Please try again.'); return; }
      renderHero(); if (bmOpen) renderBm(); toast('Bookmark added: ' + L[L.length - 1].label);
    });
  }
  // drag a link onto the button or the open list
  function linkFromDrop(dt) {
    var url = (dt.getData('text/uri-list') || '').split('\n').filter(function (x) { return x && x[0] !== '#'; })[0] || dt.getData('text/plain') || '';
    var name = '', moz = dt.getData('text/x-moz-url'); if (moz) name = (moz.split('\n')[1] || '');
    var html = dt.getData('text/html'); if (!name && html) { var d = document.createElement('div'); d.innerHTML = html; var a = d.querySelector('a'); name = (a && (a.textContent || a.title)) || (d.textContent || ''); }
    return { url: url.trim(), name: name.replace(/\s+/g, ' ').trim() };
  }
  function wireDrop(el) {
    if (el.dataset.drop) return; el.dataset.drop = '1';
    el.addEventListener('dragover', function (e) { if (!canEdit()) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; el.classList.add('pt-drop'); });
    el.addEventListener('dragleave', function () { el.classList.remove('pt-drop'); });
    el.addEventListener('drop', function (e) { if (!canEdit()) return; e.preventDefault(); el.classList.remove('pt-drop'); var x = linkFromDrop(e.dataTransfer); addBookmark(x.name, x.url); });
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-bm-open]')) { bmOpen = !bmOpen; t.closest('[data-bm-open]').setAttribute('aria-expanded', String(bmOpen)); renderBm(); if (bmOpen) { var f = document.querySelector('.pt-bm-add input'); if (f && !validLinks().length) f.focus(); } return; }
    if (t.closest('[data-bm-close]')) { bmOpen = false; renderBm(); return; }
    var del = t.closest('[data-bm-del]');
    if (del) { var L = validLinks(), k = +del.dataset.bmDel, gone = L.splice(k, 1)[0]; saveLinks(L, function (ok) { if (!ok) { bmMsg('Not deleted. Please try again.'); return; } renderHero(); renderBm(); toast('Deleted ' + gone.label); }); return; }
    if (bmOpen && !t.closest('#pt-bm-pop')) { bmOpen = false; renderBm(); }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-bm-add]'); if (!f) return; e.preventDefault(); addBookmark(f.label.value, f.url.value);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bmOpen) { bmOpen = false; renderBm(); var b = document.querySelector('[data-bm-open]'); if (b) b.focus(); } });
  window.addEventListener('resize', placeBm);

  // (bottom-left panel retired: bookmarks now drop down from the top box)
  function renderDock() {
    var old = document.getElementById('pt-dock'); if (old) old.remove();
    var btn = document.querySelector('[data-bm-open]'); if (btn) wireDrop(btn);
    return;
    var dock = document.getElementById('pt-dock');
    var L = S.editing ? [] : (S.links || []).filter(function (l) { return l.label && safeUrl(l.url); });
    if (!L.length) { if (dock) dock.remove(); return; }
    if (!dock) { dock = document.createElement('aside'); dock.id = 'pt-dock'; dock.setAttribute('aria-label', 'My bookmarks'); document.body.appendChild(dock); }
    var min = !!load('mlc-dock-min');
    dock.className = 'pt-dock' + (min ? ' min' : '');
    dock.innerHTML = '<div class="pt-dock-h"><button type="button" class="pt-dock-t" data-dock-toggle aria-expanded="' + !min + '">' + svg(I.links) + '<b>My bookmarks</b><span class="n">' + L.length + '</span></button>' +
      (canEdit() ? '<button type="button" class="pt-dock-e" data-edit data-to-links title="Add or edit bookmarks" aria-label="Add or edit bookmarks">✎</button>' : '') + '</div>' +
      '<ul class="pt-dock-l"' + (min ? ' hidden' : '') + '>' + L.map(function (l) {
        var u = safeUrl(l.url), host = u.replace(/^https:\/\//, '').split('/')[0].replace(/^www\./, '');
        return '<li><a href="' + esc(u) + '" target="_blank" rel="noopener nofollow ugc" title="' + esc(host) + '"><img src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) +
          '&sz=64" width="20" height="20" alt="" loading="lazy" referrerpolicy="no-referrer"><span>' + esc(l.label) + '</span></a></li>';
      }).join('') + '</ul>';
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-dock-toggle]')) return;
    store('mlc-dock-min', load('mlc-dock-min') ? null : 1); renderDock();
  });
  function render() { renderHero(); renderGrid(); renderFoot(); renderDock(); }
  // Dec 22: the home page's Plan a trip pop-up loads this page with ?open=… to show one thing straight away
  (function () {
    var m = /[?&]open=([a-z]+)/.exec(location.search); if (!m) return;
    var SEL = { eat: '[data-open="eat"]', events: '[data-open="events"]', homes: '[data-open="homes"]', homemap: '[data-open="homemap"]', matcher: '[data-open="matcher"]', addr: '[data-open="addr"]', see: '[data-guide="see"]', weather: '.pt-w.weather' };
    var sel = SEL[m[1]]; if (!sel) return;
    var n = 0, iv = setInterval(function () {
      var el = document.querySelector(sel); if (++n > 80) clearInterval(iv); if (!el) return;
      clearInterval(iv);
      if (m[1] === 'weather') { document.documentElement.classList.add('pt-only-wx'); el.scrollIntoView({ block: 'start' }); return; }
      setTimeout(function () { el.click(); }, 300);
    }, 150);
  })();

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
        if (!S.draft.widgets.some(function (w) { return w.t === 'links'; })) S.draft.widgets.push({ t: 'links' });
        if (!S.draft.links.length) S.draft.links.push({ label: '', url: '' });
        renderGrid();
        var lw = $('.pt-w.links'); if (lw) { lw.scrollIntoView({ behavior: 'smooth', block: 'center' }); var inp = lw.querySelector('input'); if (inp) inp.focus({ preventScroll: true }); }
      }
      return;
    }
    if (t.hasAttribute('data-done')) return finishZipEdit();
    if (t.hasAttribute('data-cancel')) { S.editing = false; render(); return; }
    if (t.hasAttribute('data-save')) return savePage();
    if (t.hasAttribute('data-reset')) { S.draft = { widgets: JSON.parse(JSON.stringify(DEFAULT)), links: S.draft.links }; renderGrid(); return; }
    if (t.hasAttribute('data-claim')) return openClaim();
    if (t.hasAttribute('data-discover')) return openDiscover();
    if (t.hasAttribute('data-emergency')) return openEmergency();
    if (t.hasAttribute('data-police')) return openPolice();
    if (t.hasAttribute('data-traffic')) return openTraffic();
    if (t.hasAttribute('data-wd')) return openWellness(+t.getAttribute('data-wd'));
    if (t.hasAttribute('data-newbox')) { toast('Coming soon to mylocalcircle.us'); return; }
    if (t.hasAttribute('data-pcf')) {
      var f = t.getAttribute('data-pcf'), box = t.closest('.pt-dlg-body, #pt-dlg-body') || document;
      t.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); });
      box.querySelectorAll('.pc-calls li').forEach(function (li) { li.hidden = f === 'p1' ? !li.classList.contains('p1') : f === 'arr' ? !li.classList.contains('arr') : false; });
      return;
    }
    if (t.dataset.goState) return showState(t.dataset.goState);
    if (t.dataset.open === 'markets') return openMarkets();
    if (t.dataset.open === 'eat') return openEat();
    if (t.dataset.open === 'events') return openEvents();
    if (t.dataset.open === 'laws') return openLaws();
    if (t.dataset.open === 'garage') return openSales('garage');
    if (t.dataset.open === 'estate') return openSales('estate');
    if (t.dataset.open === 'homes') return openHomes(null);
    if (t.dataset.open === 'homemap') return openHomeMap();
    if (t.dataset.open === 'addr') return openAddr();
    if (t.dataset.open === 'schools') return openSchools();
    if (t.dataset.open === 'matcher') return openDream('dream');
    if (t.hasAttribute('data-homes-all')) return openHomes(null);
    if (t.dataset.guide) return openGuide(t.dataset.guide);
    if (t.dataset.src) {
      var ni = +t.closest('.pt-w').dataset.i, NL = list(), nw = NL[ni]; if (!nw || (nw.src || 'local') === t.dataset.src) return;
      nw.src = t.dataset.src; if (S.mode === 'zip' && !S.editing) store(LS_LAYOUT, { widgets: S.widgets, links: S.links });
      bodyFor(nw, t.closest('.pt-w')); return;
    }
    if (t.dataset.ed) {
      var wi = +t.closest('.pt-w').dataset.i, L0 = list(), wd = L0[wi]; if (!wd || wd.ed === t.dataset.ed || (!wd.ed && t.dataset.ed === 'world')) return;
      wd.ed = t.dataset.ed; if (S.mode === 'zip' && !S.editing) store(LS_LAYOUT, { widgets: S.widgets, links: S.links });
      var el2 = t.closest('.pt-w'); bodyFor(wd, el2); return;
    }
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
  // Dec 20: "Your own page" now means an account: sign up (or sign in) at mylocalcircle.us/mypage.
  function openClaim() { (window.top || window).location.href = HOME + '/mypage?join=1'; }
  function openClaimOld() {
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

  // Your own page box: example addresses from the most popular U.S. baby names of 2025 (Social Security), boy and girl in turn
  // ---------- New rotating button (next to Discover). Fill NEW_TOGGLES with the real items later. ----------
  var NEW_TOGGLES = ['Coming soon', 'Something new for your neighborhood', 'Stay tuned'];
  function newBox() {
    return '<button type="button" class="pt-newbox" data-newbox><span class="i" aria-hidden="true">✨</span>' +
      '<span class="pt-nb-rot" aria-hidden="true"><b class="on">' + esc(NEW_TOGGLES[0]) + '</b><b></b></span><span class="pt-sr">' + esc(NEW_TOGGLES.join(', ')) + '</span>' +
      '<span class="go" aria-hidden="true">→</span></button>';
  }
  var nbAt = 0;
  if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) setInterval(function () {
    var r = document.querySelector('.pt-nb-rot'); if (!r || document.hidden || NEW_TOGGLES.length < 2 || r.closest('.pt-newbox:hover')) return;
    nbAt = (nbAt + 1) % NEW_TOGGLES.length;
    var cur = r.querySelector('b.on'), next = cur.nextElementSibling || r.firstElementChild;
    next.textContent = NEW_TOGGLES[nbAt]; cur.classList.remove('on'); void next.offsetWidth; next.classList.add('on');
  }, 2600);

  var BOYS = ['liam', 'noah', 'oliver', 'theodore', 'henry', 'james', 'elijah', 'mateo', 'william', 'lucas'];
  var GIRLS = ['olivia', 'charlotte', 'emma', 'amelia', 'sophia', 'mia', 'isabella', 'evelyn', 'sofia', 'eliana'];
  var CLAIM_SEQ = [];
  BOYS.forEach(function (b, k) { if (k % 2 === 0) CLAIM_SEQ.push(null); CLAIM_SEQ.push(b, GIRLS[k]); });   // null = "Your own page"
  var claimAt = 0;
  if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) setInterval(function () {
    var r = document.querySelector('.pt-cl-rot'); if (!r || document.hidden || r.closest('.pt-claimbox:hover')) return;
    claimAt = (claimAt + 1) % CLAIM_SEQ.length;
    var name = CLAIM_SEQ[claimAt], cur = r.querySelector('b.on'), next = cur.nextElementSibling || r.firstElementChild;
    next.className = name ? 'addr' : '';
    next.innerHTML = name ? '<em>' + name + '</em>.mylocalcircle.us' : 'Your own page';
    cur.classList.remove('on'); void next.offsetWidth; next.classList.add('on');
  }, 2600);

  // ---------- the moving ticker under the town name: the names of everything the portal offers ----------
  function marqueeItems() {
    var sj = S.place && /^San Jose, CA$/.test(S.place);
    return [['🌤️', 'Weather', 'weather'], ['⚠️', 'Local alerts', 'alerts'], ['📰', 'Local news', 'news-local'], ['🦅', 'USA news', 'news-us'], ['🌐', 'World news', 'news-world'],
      ['🚧', 'Traffic closures', 'traffic'], sj ? ['🚓', 'Police activity', 'police'] : null, ['🥕', 'Farmers markets', 'markets'], ['🎉', 'Local events', 'events'], ['🏷️', 'Garage sales', 'garage'], ['🛋️', 'Estate sales', 'estate'],
      ['🧭', 'Top things to do', 'guide-see'], ['🍽️', 'Places to eat', 'eat'], ['🎭', 'Quirky culture', 'guide-quirky'], ['🏡', 'Open houses', 'homes'], ['🗺️', 'Open-house map', 'homemap'],
      ['🔗', 'Your personal bookmarks', 'links'], ['🏠', 'Your own page', 'claim'], ['🧭', 'Discover other places in USA', 'discover'],
      ['🚨', 'County, state, USA & global alerts', 'alertbar']].filter(Boolean);
  }
  // ---------- "What's happening round the corner": the same live line as the home page ----------
  function kickHTML() {
    return '<p class="hl-kicker mlc-kick pt-kick"><span class="mlc-live" aria-hidden="true"></span>What’s happening round the corner</p><div class="mlc-tick pt-tick" id="pt-tick"></div>';
  }
  var TK = { items: [], i: 0, hold: false, timer: null, zip: null };
  function tickShow(anim) {
    var box = document.getElementById('pt-tick'); if (!box || !TK.items.length) return;
    if (!box.dataset.wired) {
      box.dataset.wired = 1;
      box.addEventListener('mouseenter', function () { TK.hold = true; }); box.addEventListener('mouseleave', function () { TK.hold = false; });
      box.addEventListener('focusin', function () { TK.hold = true; }); box.addEventListener('focusout', function () { TK.hold = false; });
    }
    var it = TK.items[TK.i % TK.items.length], line = document.createElement('span');
    line.className = 'mlc-tick-line' + (anim ? ' in' : '');
    line.innerHTML = '<b class="k-' + it.k + '">' + esc(it.tag) + '</b>' + (it.href ? '<a href="' + esc(it.href) + '" target="_blank" rel="noopener nofollow">' + esc(it.text) + '</a>' : '<span>' + esc(it.text) + '</span>');
    var old = box.querySelector('.mlc-tick-line:not(.out)');
    if (old && anim) { old.classList.add('out'); setTimeout(function () { if (old.parentNode) old.remove(); }, 420); } else box.innerHTML = '';
    box.appendChild(line);
  }
  function tickStart() {
    if (!S.data || !S.data.wx) return;
    if (TK.zip === S.zip) { tickShow(false); return; }
    TK.zip = S.zip;
    var ok = function (p) { return p ? p.catch(function () { return null; }) : Promise.resolve(null); };
    Promise.all([ok(S.data.wx), ok(S.data.alerts), ok(S.data.news)]).then(function (r) {
      var wx = r[0], al = r[1], nw = r[2], out = [], place = (wx && wx.place) || 'your town';
      var cut = function (t, n) { t = String(t || '').replace(/\s+-\s+[^-]+$/, ''); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
      if (wx && wx.hourly && wx.hourly[0]) out.push({ k: 'wx', tag: 'Now', text: wx.hourly[0].temp + '° and ' + String(wx.hourly[0].short || '').toLowerCase() + ' in ' + place });
      var A = (al && al.alerts) || {};
      ['weather', 'fire', 'crime', 'county', 'city', 'advisories'].forEach(function (k) {
        (A[k] || []).slice(0, 2).forEach(function (a) {
          out.push({ k: 'al', tag: 'Alert', text: a.title + (a.expires ? ' until ' + new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '') });
        });
      });
      if (wx && wx.days && wx.days[1]) out.push({ k: 'wx', tag: wx.days[1].name, text: wx.days[1].temp + '°, ' + String(wx.days[1].short || '').toLowerCase() });
      ((nw && nw.articles) || []).slice(0, 4).forEach(function (a) { if (safeUrl(a.link)) out.push({ k: 'nw', tag: 'News', text: cut(a.title, 78), href: a.link }); });
      TK.items = out; TK.i = 0; tickShow(false);
      clearInterval(TK.timer);
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && out.length > 1) TK.timer = setInterval(function () { if (TK.hold || document.hidden) return; TK.i = (TK.i + 1) % TK.items.length; tickShow(true); }, 4200);
    });
  }

  function marqueeHTML() {
    var one = marqueeItems().map(function (x) { return '<button type="button" class="mq-i" data-mq="' + x[2] + '"><span aria-hidden="true">' + x[0] + '</span>' + esc(x[1]) + '</button>'; }).join('<i class="mq-dot" aria-hidden="true">•</i>');
    // the list twice, so the loop is seamless; the copy is hidden from screen readers
    return '<nav class="pt-mq" aria-label="Everything on this portal"><div class="pt-mq-track"><div class="pt-mq-set">' + one + '<i class="mq-dot" aria-hidden="true">•</i></div>' +
      '<div class="pt-mq-set" aria-hidden="true">' + one.replace(/<button /g, '<button tabindex="-1" ') + '<i class="mq-dot" aria-hidden="true">•</i></div></div></nav>';
  }
  function marqueeGo(k) {
    var card = function (sel) { var el = document.querySelector(sel); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('pt-flash'); setTimeout(function () { el.classList.remove('pt-flash'); }, 1600); } return el; };
    if (k === 'police') return openPolice();
    if (k === 'traffic') return openTraffic();
    if (/^news-/.test(k)) { var src = k.slice(5), btn = document.querySelector('.pt-w.news [data-src="' + src + '"]'); if (btn) btn.click(); card('.pt-w.news'); return; }
    if (k === 'alerts') { var la = document.querySelector('#mlc-alertbar [data-p="local"]'); if (la) la.click(); return; }
    if (k === 'weather' || k === 'facts') return card('.pt-w.' + k);
    if (k === 'homes') return card('.pt-w.homes');
    if (k === 'links') return card('.pt-links');
    if (k === 'alertbar') { var lb = document.querySelector('#mlc-alertbar [data-p="county"]'); if (lb) lb.click(); return; }
    if (k === 'markets') return openMarkets();
    if (k === 'events') return openEvents();
    if (k === 'garage' || k === 'estate') return openSales(k);
    if (k === 'homemap') return openHomeMap();
    if (k === 'addr') return openAddr();
    if (k === 'schools') return openSchools();
    if (k === 'claim') return openClaim();
    if (k === 'discover') return openDiscover();
    if (k === 'guide-see') return openGuide('see');
    if (k === 'guide-quirky') return openGuide('quirky');
    if (k === 'matcher') return openTools();
    if (k === 'eat') return openEat();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-mq]'); if (b) { e.preventDefault(); marqueeGo(b.dataset.mq); } });
  // (older snapshot ticker, no longer shown)
  var TK = { items: [], i: 0, hold: false, timer: null, zip: null };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showTick(anim) {
    var box = document.getElementById('pt-tick'); if (!box || !TK.items.length) return;
    if (!box.dataset.wired) {
      box.dataset.wired = '1';
      box.addEventListener('mouseenter', function () { TK.hold = true; }); box.addEventListener('mouseleave', function () { TK.hold = false; });
      box.addEventListener('focusin', function () { TK.hold = true; }); box.addEventListener('focusout', function () { TK.hold = false; });
    }
    var it = TK.items[TK.i % TK.items.length], line = document.createElement('span');
    line.className = 'pt-tick-line' + (anim ? ' in' : '');
    var u = safeUrl(it.href);
    line.innerHTML = '<b class="k-' + it.k + '">' + esc(it.tag) + '</b>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(it.text) + '</a>' : '<span>' + esc(it.text) + '</span>');
    var old = box.querySelector('.pt-tick-line:not(.out)');
    if (old && anim) { old.classList.add('out'); setTimeout(function () { if (old.parentNode) old.remove(); }, 420); } else box.innerHTML = '';
    box.appendChild(line);
  }
  function buildTicker(zip) {
    TK.zip = zip; TK.items = []; TK.i = 0; clearInterval(TK.timer);
    var d = S.data, add = function (list) { if (TK.zip !== zip) return; TK.items = TK.items.concat(list.filter(Boolean)); if (TK.items.length && !document.querySelector('#pt-tick .pt-tick-line .k-wx + span:only-of-type')) showTick(false); };
    var cut = function (t, n) { t = String(t || '').replace(/\s+-\s+[^-]+$/, ''); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
    var first = true;
    function push(list) { var had = TK.items.length; add(list); if (first && TK.items.length && !had) { first = false; showTick(false); } }
    d.wx.then(function (x) {
      var h = (x.hourly || [])[0], days = x.days || [];
      push([h ? { k: 'wx', tag: 'Now', text: h.temp + '° and ' + String(h.short || '').toLowerCase() + ' in ' + x.place } : null,
        days[1] ? { k: 'wx', tag: days[0].day ? days[1].name : days[1].name, text: days[1].temp + '°, ' + String(days[1].short || '').toLowerCase() } : null]);
    }).catch(function () {});
    Promise.all([d.alerts.catch(function () { return {}; }), d.county.catch(function () { return {}; })]).then(function (r) {
      var A = (r[0] && r[0].alerts) || {}, out = [];
      ['weather', 'fire', 'crime', 'county', 'city', 'advisories'].forEach(function (k) { (A[k] || []).slice(0, 2).forEach(function (a) {
        out.push({ k: 'al', tag: 'Alert', text: a.title + (a.expires ? ' until ' + new Date(a.expires).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '') }); }); });
      ((r[1] && r[1].quakes) || []).slice(0, 1).forEach(function (q) { out.push({ k: 'al', tag: 'Quake', text: 'M' + Number(q.mag).toFixed(1) + ', ' + q.mi + ' miles away · ' + q.place, href: q.link }); });
      if (!out.length) out.push({ k: 'ok', tag: 'Alerts', text: 'No alerts, wildfires or earthquakes near you right now' });
      push(out);
    });
    d.news.then(function (x) { push((x.articles || []).slice(0, 3).map(function (a) { return { k: 'nw', tag: 'Local news', text: cut(a.title, 90), href: a.link }; })); }).catch(function () {});
    topStories('us').then(function (x) { var s0 = (x.stories || [])[0]; push([s0 ? { k: 'us', tag: 'USA', text: cut(s0.title, 90), href: s0.link } : null]); }).catch(function () {});
    topStories('world').then(function (x) { var s0 = (x.stories || [])[0]; push([s0 ? { k: 'us', tag: 'World', text: cut(s0.title, 90), href: s0.link } : null]); }).catch(function () {});
    d.markets.then(function (L) { if (L.length) push([{ k: 'mk', tag: 'Markets', text: L.length + ' farmers market' + (L.length > 1 ? 's' : '') + ' within 8 miles · closest: ' + L[0].name }]); }).catch(function () {});
    d.events.then(function (x) { var e = x.events || []; if (e.length) push([{ k: 'mk', tag: 'Events', text: e.length + ' upcoming · next: ' + cut(e[0].title, 70) }]); }).catch(function () {});
    Promise.all([d.homes, d.facts]).then(function (r) {
      var rows = homesRows(r[0]), f = r[1]; if (!rows.length || !f) return;
      var here = rows.filter(function (h) { return townOf(h).toLowerCase() === f.name.toLowerCase(); });
      var L = here.length ? here : rows, m = median(L.map(function (h) { return h.price; }));
      push([{ k: 'hm', tag: 'Homes', text: L.length + ' for sale in ' + (here.length ? f.name : 'the area') + ' · median ' + money(m) }]);
    }).catch(function () {});
    d.facts.then(function (f) {
      if (!f) return;
      push([{ k: 'fx', tag: 'Town', text: num(f.population) + ' people in ZIP ' + zip + (f.median_home_value ? ' · typical home $' + num(f.median_home_value) : '') }]);
      if (f.name === 'San Jose' && f.state === 'CA') getJSON('/api/mlc-police?city=san-jose').then(function (x) {
        if (x && x.total) push([{ k: 'al', tag: 'Police', text: num(x.total) + ' calls on ' + new Date(x.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + (x.top && x.top[0] ? ' · most common: ' + x.top[0].type.toLowerCase() : '') }]);
      }).catch(function () {});
    }).catch(function () {});
    if (!reduceMotion) TK.timer = setInterval(function () {
      if (TK.hold || document.hidden || TK.items.length < 2 || S.editing) return;
      TK.i = (TK.i + 1) % TK.items.length; showTick(true);
    }, 4200);
  }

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
    // Dec 21: Open houses moves ahead of Weather in saved layouts too (once), so Weather can sit over News
    if (saved && !load('mlc-order-1221')) {
      var ih = -1, iw = -1; S.widgets.forEach(function (w, i) { if (w.t === 'homes' && ih < 0) ih = i; if (w.t === 'weather' && iw < 0) iw = i; });
      if (ih > iw && iw >= 0) { var hw = S.widgets.splice(ih, 1)[0]; S.widgets.splice(iw, 0, hw); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] }); }
    }
    store('mlc-order-1221', 1);
    // Dec 21: Local video is new; add it once to saved layouts, after Open houses
    if (saved && !load('mlc-video-added') && !S.widgets.some(function (w) { return w.t === 'video'; }) && S.widgets.length < 16) {
      var hi = -1; S.widgets.forEach(function (w, i) { if (w.t === 'homes') hi = i; });
      S.widgets.splice(hi >= 0 ? hi + 1 : S.widgets.length, 0, { t: 'video' }); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] });
    }
    store('mlc-video-added', 1);
    // Dec 23: Local video moves above Open houses, Weather and Around town (once, for saved layouts)
    if (saved && !load('mlc-video-top')) {
      var vi = -1, hm = -1; S.widgets.forEach(function (w, i) { if (w.t === 'video' && vi < 0) vi = i; if (w.t === 'homes' && hm < 0) hm = i; });
      if (vi >= 0 && hm >= 0 && vi > hm) { var v = S.widgets.splice(vi, 1)[0]; S.widgets.splice(hm, 0, v); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] }); }
    }
    store('mlc-video-top', 1);
    // Dec 24: the Health videos & charts panel is new: add it once, just before Local video
    if (saved && !load('mlc-health-added') && !S.widgets.some(function (w) { return w.t === 'health'; })) {
      var vj = -1; S.widgets.forEach(function (w, i) { if (w.t === 'video' && vj < 0) vj = i; });
      S.widgets.splice(vj >= 0 ? vj : 0, 0, { t: 'health' }); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] });
    }
    store('mlc-health-added', 1);
    // Dec 24: the New laws panel is new: add it once, right after Weather
    if (saved && !load('mlc-laws-added') && !S.widgets.some(function (w) { return w.t === 'laws'; })) {
      var wj = -1; S.widgets.forEach(function (w, i) { if (w.t === 'weather' && wj < 0) wj = i; });
      S.widgets.splice(wj >= 0 ? wj + 1 : S.widgets.length, 0, { t: 'laws' }); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] });
    }
    store('mlc-laws-added', 1);
    // Dec 25: Did you know? takes Comics' place
    if (saved && !load('mlc-dyk-swap')) {
      var ci2 = -1; S.widgets.forEach(function (w, i) { if (w.t === 'comics') ci2 = i; });
      if (ci2 >= 0 && !S.widgets.some(function (w) { return w.t === 'dyk'; })) { S.widgets[ci2] = { t: 'dyk' }; store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] }); }
    }
    store('mlc-dyk-swap', 1);
    // Dec 25: New laws moves to the bottom row, right after Quiz
    if (saved && !load('mlc-laws-moved')) {
      var li = -1; S.widgets.forEach(function (w, i) { if (w.t === 'laws') li = i; });
      if (li >= 0) { var lwW = S.widgets.splice(li, 1)[0], qi = -1; S.widgets.forEach(function (w, i) { if (w.t === 'quiz') qi = i; });
        S.widgets.splice(qi >= 0 ? qi + 1 : S.widgets.length, 0, lwW); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] }); }
    }
    store('mlc-laws-moved', 1);
    // Dec 26: Webcams is new: add it once, right after New laws
    if (saved && !load('mlc-cams-added') && !S.widgets.some(function (w) { return w.t === 'cams'; })) {
      var lj = -1; S.widgets.forEach(function (w, i) { if (w.t === 'laws') lj = i; });
      S.widgets.splice(lj >= 0 ? lj + 1 : S.widgets.length, 0, { t: 'cams' }); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] });
    }
    store('mlc-cams-added', 1);
    // Dec 26: Quiz leaves the page (it can be added back under Customize) and Did you know takes its spot, right after Games
    if (saved && !load('mlc-quiz-dyk')) {
      var hadQ = S.widgets.some(function (w) { return w.t === 'quiz'; }), qAt = -1;
      S.widgets.forEach(function (w, i) { if (w.t === 'quiz' && qAt < 0) qAt = i; });
      var dkw = null; S.widgets = S.widgets.filter(function (w) { if (w.t === 'dyk') { dkw = w; return false; } return true; });
      S.widgets = S.widgets.filter(function (w) { return w.t !== 'quiz'; });
      if (dkw) { var gAt = -1; S.widgets.forEach(function (w, i) { if (w.t === 'games') gAt = i; }); S.widgets.splice(gAt >= 0 ? gAt + 1 : S.widgets.length, 0, dkw); }
      if (hadQ || dkw) store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] });
    }
    store('mlc-quiz-dyk', 1);
    // Dec 23: Comics, Games and Quiz are new: add them once, after Today's wellness
    if (saved && !load('mlc-fun-added')) {
      ['dyk', 'games', 'quiz'].forEach(function (t) { if (!S.widgets.some(function (w) { return w.t === t; }) && S.widgets.length < 16) S.widgets.push({ t: t }); });
      store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] });
    }
    store('mlc-fun-added', 1);
    // Dec 20: the wellness panel is new; add it once to layouts saved before it existed
    if (saved && !load('mlc-wellness-added') && !S.widgets.some(function (w) { return w.t === 'wellness'; }) && S.widgets.length < 16) { S.widgets.push({ t: 'wellness' }); store(LS_LAYOUT, { widgets: S.widgets, links: saved.links || [] }); }
    store('mlc-wellness-added', 1);
    // Dec 20: Town facts left the default layout; take it out of saved layouts once (it can be added back under Customize)
    if (saved && !load('mlc-facts-removed') && S.widgets.some(function (w) { return w.t === 'facts'; })) { S.widgets = S.widgets.filter(function (w) { return w.t !== 'facts'; }); store(LS_LAYOUT, { widgets: S.widgets, links: (load(LS_LAYOUT) || {}).links || saved.links || [] }); }
    store('mlc-facts-removed', 1);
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

/* Dec 22: when the portal sits inside the home page, its frame is as tall as the whole portal, so a pop-up would centre
   on the frame, often far from what you're looking at. Centre every pop-up on the visible part of the screen instead,
   size it to fit, and hold the home page still while it is open. */
(function () {
  var fe = null; try { fe = window.frameElement; } catch (e) { fe = null; }
  if (!fe || !window.HTMLDialogElement) return;
  var P = window.parent, pdoc = P.document, keep = null;
  function place(d) {
    var r = fe.getBoundingClientRect(), vh = P.innerHeight;
    var top = Math.max(0, -r.top), bot = Math.min(r.height, vh - r.top), h = Math.max(240, bot - top);
    d.style.position = 'fixed'; d.style.margin = '0 auto'; d.style.inset = 'auto 0 auto 0';
    d.style.maxHeight = Math.round(Math.min(h - 24, 900)) + 'px';
    var dh = d.getBoundingClientRect().height || Math.min(h - 24, 600);
    d.style.top = Math.round(top + Math.max(12, (h - dh) / 2)) + 'px';
  }
  function placeAll() { [].slice.call(document.querySelectorAll('dialog[open]')).forEach(place); }
  window.__mlcPlaceDlg = place;
  var backTo = null;
  function lock(on) {
    if (on && keep == null) {
      // bring the portal up to fill the screen, so the pop-up and its shade sit in the middle of the whole screen
      backTo = P.scrollY; var r = fe.getBoundingClientRect();
      if (r.top > 0 && r.height >= P.innerHeight) P.scrollTo({ top: P.scrollY + r.top, behavior: 'instant' });
      keep = pdoc.documentElement.style.overflow; pdoc.documentElement.style.overflow = 'hidden';
    }
    if (!on && keep != null && !document.querySelector('dialog[open]')) {
      pdoc.documentElement.style.overflow = keep; keep = null;
      if (backTo != null) P.scrollTo({ top: backTo, behavior: 'instant' }); backTo = null;
    }
  }
  var show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    var d = this; lock(true); show.apply(d, arguments); place(d);
    if (!d.__mlcPlaced) {
      d.__mlcPlaced = true;
      d.addEventListener('close', function () { setTimeout(function () { lock(false); }, 0); });
      if (window.ResizeObserver) new ResizeObserver(function () { if (d.open) place(d); }).observe(d);
    }
  };
  P.addEventListener('scroll', placeAll, { passive: true });
  P.addEventListener('resize', placeAll);
})();


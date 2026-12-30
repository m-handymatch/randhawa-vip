/* mylocalcircle.us: Podcasts (Dec 30). A button beside Local radio; a click opens shows by subject, shows about the area, and search.
   Episodes play straight from each show and keep playing while the visitor uses the page. Nothing loads from a show until play is pressed. */
(function () {
  if (window.__mlcPods) return;
  var FN = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/podcasts?';
  var CATS = [['news', '📰', 'News'], ['comedy', '😂', 'Comedy'], ['crime', '🕵️', 'True crime'], ['sports', '🏈', 'Sports'], ['business', '💼', 'Business'], ['health', '🧘', 'Health'], ['science', '🔬', 'Science'], ['history', '🏛️', 'History'], ['kids', '🧸', 'Kids & family'], ['society', '🌍', 'Life & society'], ['tech', '💻', 'Tech'], ['faith', '🕊️', 'Faith'], ['film', '🎬', 'TV & film'], ['learn', '🎓', 'Learning']];
  var TEASE = ['The Daily', 'Shows about your area', 'News & comedy', 'Kids & family', 'Search any show'];
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; }
  function keep(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* off */ } return null; }
  function get(q) { return fetch(FN + q).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  function art(s) { return s && s.a ? FN + 'art=' + encodeURIComponent(s.a) : ''; }
  function clock(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function long(s) { return !s ? '' : s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min' : Math.floor(s / 3600) + ' h ' + Math.round(s % 3600 / 60) + ' min'; }
  function day(d) { if (!d) return ''; var n = (Date.now() - d) / 864e5, x = new Date(d); return n < 1 && x.getDate() === new Date().getDate() ? 'Today' : n < 7 ? x.toLocaleDateString('en-US', { weekday: 'long' }) : x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: n > 300 ? 'numeric' : undefined }); }
  var POS = {}; try { POS = JSON.parse(keep('mlc-pod-pos') || '{}') || {}; } catch (e) { POS = {}; }
  function mark(u, t) { if (t > 20) POS[u] = [Math.floor(t), Date.now()]; else delete POS[u]; var k = Object.keys(POS); if (k.length > 40) { k.sort(function (a, b) { return POS[a][1] - POS[b][1]; }); delete POS[k[0]]; } keep('mlc-pod-pos', JSON.stringify(POS)); }

  var EQ = '<span class="rd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  var S = { tab: 'near', lists: {}, place: '', zip: '', show: null, cur: null, state: '', q: '', rate: 1 }, au = new Audio(), last = 0, turn = 0;
  au.preload = 'none';
  var btn = el('<div class="rd-b pd-b"><button type="button" class="rd-open" aria-haspopup="dialog" aria-expanded="false"><span class="rd-ic" aria-hidden="true">🎙️</span><span class="rd-t"><b>Podcasts</b><small></small></span>' + EQ + '<span class="rd-car" aria-hidden="true">▾</span></button><button type="button" class="rd-stop" hidden aria-label="Pause the podcast">❚❚</button></div>');
  var pan = el('<section class="rd-pan pd-pan" role="dialog" aria-label="Podcasts" hidden></section>');
  function mount() { var row = document.querySelector('.mlc-cfrow'), r = row && row.querySelector('.rd-b'); if (!r) return false; r.after(btn); row.appendChild(pan); return true; }
  var ti = 0; function tease() { var sm = btn.querySelector('small'); if (S.cur) return; sm.classList.remove('in'); void sm.offsetWidth; sm.textContent = TEASE[ti++ % TEASE.length]; sm.classList.add('in'); }
  setInterval(function () { if (!document.hidden) tease(); }, 3600);

  // ---------- playing ----------
  function play(e, s) {
    S.cur = { e: e, s: s }; S.state = 'wait'; document.dispatchEvent(new CustomEvent('mlc-audio', { detail: 'pod' }));
    var f = document.querySelector('.mlc-pt iframe, iframe.mlc-pt-frame'); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'mlc-radio-on' }, location.origin);
    if (au.__u !== e.u) { au.__u = e.u; au.src = e.u; var at = POS[e.u] && POS[e.u][0]; if (at) au.addEventListener('loadedmetadata', function () { if (au.__u === e.u && at < (au.duration || 1e9) - 15) au.currentTime = at; }, { once: true }); }
    au.playbackRate = au.defaultPlaybackRate = S.rate; var p = au.play(); if (p && p.catch) p.catch(function (x) { if (x && x.name !== 'AbortError') fail(e); });
    if ('mediaSession' in navigator && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: e.t, artist: s.t, artwork: s.a ? [{ src: art(s), sizes: '300x300' }] : [] }); try { navigator.mediaSession.setActionHandler('pause', pause); navigator.mediaSession.setActionHandler('stop', pause); navigator.mediaSession.setActionHandler('play', function () { if (S.cur) play(S.cur.e, S.cur.s); }); navigator.mediaSession.setActionHandler('seekbackward', function () { jump(-15); }); navigator.mediaSession.setActionHandler('seekforward', function () { jump(30); }); } catch (x) { /* older browser */ } }
    draw();
  }
  function pause() { if (S.cur && au.currentTime) mark(S.cur.e.u, au.currentTime); S.state = S.cur ? 'off' : ''; au.pause(); draw(); }
  function fail(e) { if (!S.cur || S.cur.e !== e) return; S.state = 'bad'; au.__u = ''; draw(); }
  function jump(n) { if (S.cur && au.duration) { au.currentTime = Math.max(0, Math.min(au.duration - 1, au.currentTime + n)); tick(); } }
  au.addEventListener('playing', function () { S.state = 'on'; draw(); });
  au.addEventListener('waiting', function () { if (S.state === 'on') { S.state = 'wait'; draw(); } });
  au.addEventListener('error', function () { if (S.cur && au.__u) fail(S.cur.e); });
  au.addEventListener('ended', function () { if (S.cur) { mark(S.cur.e.u, 0); S.state = 'off'; au.currentTime = 0; draw(); } });
  au.addEventListener('timeupdate', function () { if (S.cur && Date.now() - last > 5000) { last = Date.now(); mark(S.cur.e.u, au.currentTime); } tick(); });
  document.addEventListener('mlc-audio', function (e) { if (e.detail !== 'pod' && (S.state === 'on' || S.state === 'wait')) pause(); });
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'mlc-sound' && (S.state === 'on' || S.state === 'wait')) pause(); });
  function tick() { if (pan.hidden) return; var r = pan.querySelector('.pd-seek'); if (!r) return; var d = au.duration || (S.cur && S.cur.e.s) || 0; if (!r.__drag) { r.max = d || 1; r.value = au.currentTime || 0; } pan.querySelector('.pd-t1').textContent = clock(au.currentTime); pan.querySelector('.pd-t2').textContent = d ? clock(d) : ''; }

  // the small player in the corner (radio.js draws it)
  var MINI = { btn: btn, stop: pause, open: function () { open(true); }, flip: function () { if (S.state === 'on' || S.state === 'wait') pause(); else if (S.cur) play(S.cur.e, S.cur.s); else open(true); },
    info: function () { var c = S.cur; return { w: 'Podcasts', st: S.state, t: c ? c.e.t : 'Podcasts', s: S.state === 'wait' ? 'Loading…' : S.state === 'bad' ? 'This episode couldn’t be played' : c ? (S.state === 'on' ? '' : 'Paused · ') + c.s.t : 'Open to pick a show', a: c && c.s.a ? '<img alt="" src="' + esc(art(c.s)) + '">' : '🎙️' }; } };

  // ---------- the window ----------
  function top() {
    var c = S.cur, live = S.state === 'on' || S.state === 'wait', st = !c ? '' : S.state === 'wait' ? 'Loading…' : S.state === 'on' ? 'Now playing' : S.state === 'bad' ? 'This episode couldn’t be played' : 'Paused';
    btn.classList.toggle('on', S.state === 'on'); btn.classList.toggle('wait', S.state === 'wait'); btn.querySelector('.rd-stop').hidden = !live;
    if (c) { btn.querySelector('.rd-t b').textContent = live ? c.s.t : 'Podcasts'; var sm = btn.querySelector('small'); sm.classList.remove('in'); sm.textContent = live ? c.e.t : 'Paused: ' + c.s.t; }
    if (window.__mlcDock) window.__mlcDock.draw('pod'); if (pan.hidden) return;
    var w = pan.querySelector('.pd-now'); w.hidden = !c; if (!c) return;
    if (w.__u !== c.e.u) { w.__u = c.e.u; w.innerHTML = '<img alt="" src="' + esc(art(c.s)) + '"><div class="pd-mid"><small></small><b></b><span></span><div class="pd-bar"><i class="pd-t1">0:00</i><input class="pd-seek" type="range" min="0" max="1" step="1" value="0" aria-label="Position in the episode"><i class="pd-t2"></i></div></div><div class="pd-ctl"><button type="button" data-pj="-15" aria-label="Back 15 seconds">−15</button><button type="button" class="pd-pp" data-ppp></button><button type="button" data-pj="30" aria-label="Forward 30 seconds">+30</button><button type="button" class="pd-rate" data-prate aria-label="Speed"></button></div>'; }
    w.querySelector('.pd-mid small').textContent = st; w.querySelector('.pd-mid b').textContent = c.e.t; w.querySelector('.pd-mid span').textContent = c.s.t; var pp = w.querySelector('.pd-pp'); pp.textContent = live ? '❚❚' : '▶'; pp.setAttribute('aria-label', live ? 'Pause' : 'Play'); w.querySelector('.pd-rate').textContent = S.rate + '×'; tick();
  }
  function grid(L) { return '<ul class="pd-grid">' + L.map(function (s) { return '<li><button type="button" data-ps="' + s.id + '"><span class="pd-art"><span aria-hidden="true">🎙️</span>' + (s.a ? '<img alt="" loading="lazy" src="' + esc(art(s)) + '" onerror="this.remove()">' : '') + '<i aria-hidden="true">▶</i></span><b>' + esc(s.t) + '</b><small>' + esc(s.by) + '</small></button></li>'; }).join('') + '</ul>'; }
  function body() {
    if (pan.hidden) return; var w = pan.querySelector('.pd-body'), k = S.q ? 'q:' + S.q : S.tab, L = S.lists[k], x = S.show;
    pan.querySelector('.rd-tabs').innerHTML = '<button type="button" data-pt="near" aria-pressed="' + (!S.q && S.tab === 'near') + '">📍 About ' + esc(S.place || 'your area') + '</button>' + CATS.map(function (c) { return '<button type="button" data-pt="' + c[0] + '" aria-pressed="' + (!S.q && S.tab === c[0]) + '">' + c[1] + ' ' + esc(c[2]) + '</button>'; }).join('');
    if (x) {
      w.innerHTML = '<div class="pd-show"><button type="button" class="pd-back" data-pback>‹ All shows</button><div class="pd-sh"><img alt="" src="' + esc(art(x)) + '"><div><b>' + esc(x.t) + '</b><small>' + esc([x.by, x.g].filter(Boolean).join(' · ')) + '</small>' + (x.link ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener">See it on Apple Podcasts ↗</a>' : '') + '</div></div>' +
        (x.eps ? x.eps.length ? '<ol class="pd-eps">' + x.eps.map(function (e, i) { var me = S.cur && S.cur.e.u === e.u, live = me && (S.state === 'on' || S.state === 'wait'), at = POS[e.u]; return '<li class="' + (me ? 'me ' + S.state : '') + '"><button type="button" data-pe="' + i + '"><span class="pd-pl" aria-hidden="true">' + (live ? '❚❚' : '▶') + '</span><span><b>' + esc(e.t) + '</b><small>' + esc([day(e.d), long(e.s), at && !live ? 'stopped at ' + clock(at[0]) : ''].filter(Boolean).join(' · ')) + '</small></span></button></li>'; }).join('') + '</ol>' : '<p class="pd-none">No episodes can be played here. The link above opens the show.</p>'
          : '<p class="pd-none">' + (x.bad ? 'This show’s episodes aren’t loading right now. Please try another.' : 'Loading episodes…') + '</p>') + '</div>'; return;
    }
    w.innerHTML = !L ? '<p class="pd-none">Loading shows…</p>' : L === 'bad' ? '<p class="pd-none">Shows aren’t loading right now. Please try again in a moment.</p>' : L.length ? grid(L) : '<p class="pd-none">' + (S.q ? 'No shows found for “' + esc(S.q) + '”.' : 'No local shows found for this area yet. Pick a subject above.') + '</p>';
  }
  function draw() { top(); if (S.show) { var y = pan.querySelector('.pd-body'), t = y ? y.scrollTop : 0; body(); if (y) y.scrollTop = t; } }
  function load() {
    var k = S.q ? 'q:' + S.q : S.tab; if (S.lists[k] && S.lists[k] !== 'bad') return body(); delete S.lists[k]; body();
    var p = S.q ? get('q=' + encodeURIComponent(S.q)) : S.tab === 'near' ? near() : get('cat=' + S.tab);
    p.then(function (x) { S.lists[k] = x.shows || []; body(); }).catch(function () { S.lists[k] = 'bad'; body(); });
  }
  function near() {
    var z = window.__mlcZip || ''; if (!/^\d{5}$/.test(z)) return Promise.resolve({ shows: [] }); S.zip = z;
    return fetch('/api/mlc-wx?zip=' + z).then(function (r) { return r.json(); }).then(function (w) { return get('lat=' + (+w.lat).toFixed(1) + '&lon=' + (+w.lon).toFixed(1)); }).then(function (x) { S.place = x.place || ''; return x; });
  }
  function openShow(id) {
    var s = null; Object.keys(S.lists).forEach(function (k) { if (Array.isArray(S.lists[k])) S.lists[k].forEach(function (x) { if (x.id === id) s = s || x; }); }); if (!s) return;
    var my = ++turn; S.show = Object.assign({}, s, { eps: null }); body(); pan.querySelector('.pd-body').scrollTop = 0;
    get('id=' + id).then(function (x) { if (my === turn && S.show) { S.show = x; body(); } }).catch(function () { if (my === turn && S.show) { S.show.bad = 1; body(); } });
  }
  function place() { var r = btn.getBoundingClientRect(), up = r.top > 480 || r.top > innerHeight - r.bottom; pan.classList.toggle('up', up); pan.style.height = Math.max(340, Math.min(620, (up ? r.top : innerHeight - r.bottom) - 14)) + 'px'; }
  function open(on) {
    if (on && !pan.firstChild) pan.innerHTML = '<header><span class="rd-sign">🎙️ <em>Podcasts</em></span><form class="pd-q" role="search"><input type="search" maxlength="60" placeholder="Search any show" aria-label="Search podcasts"><button aria-label="Search">🔍</button></form><button type="button" class="rd-x2 rd-min" aria-label="Minimize" title="Minimize: keep a small player on screen">–</button><button type="button" class="rd-x2 rd-cl" aria-label="Close" title="Close">✕</button></header><div class="pd-now" hidden></div><div class="rd-tabs" role="group" aria-label="Subjects"></div><div class="pd-body"></div><p class="rd-ft">Closing this keeps the episode playing. Shows and top lists from Apple Podcasts; episodes play straight from each show, which may have ads. Shows marked explicit are left out.</p>';
    pan.hidden = !on; btn.querySelector('.rd-open').setAttribute('aria-expanded', String(on)); if (!on) return; if (window.__mlcDock) window.__mlcDock.hide('pod');
    document.dispatchEvent(new CustomEvent('mlc-panel', { detail: 'pod' })); if (S.zip && S.zip !== window.__mlcZip) { delete S.lists.near; S.place = ''; } place(); top(); load();
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.closest('.rd-stop')) return pause(); if (e.target.closest('.rd-open')) open(pan.hidden); });
  pan.addEventListener('submit', function (e) { e.preventDefault(); S.q = pan.querySelector('.pd-q input').value.trim(); S.show = null; turn++; load(); });
  pan.addEventListener('click', function (e) {
    e.stopPropagation(); var g = function (s) { return e.target.closest(s); }, t;
    if (g('.rd-min')) { open(false); if (window.__mlcDock) window.__mlcDock.show('pod', MINI); return; }
    if (g('.rd-x2')) { open(false); btn.querySelector('.rd-open').focus(); return; }
    if ((t = g('[data-pt]'))) { S.tab = t.dataset.pt; S.q = ''; S.show = null; turn++; pan.querySelector('.pd-q input').value = ''; pan.querySelector('.pd-body').scrollTop = 0; return load(); }
    if ((t = g('[data-ps]'))) return openShow(+t.dataset.ps);
    if (g('[data-pback]')) { S.show = null; turn++; return body(); }
    if ((t = g('[data-pe]'))) { var x = S.show, ep = x && x.eps && x.eps[+t.dataset.pe]; if (!ep) return; if (S.cur && S.cur.e.u === ep.u && (S.state === 'on' || S.state === 'wait')) pause(); else play(ep, x); return; }
    if (g('[data-ppp]')) { if (S.state === 'on' || S.state === 'wait') pause(); else if (S.cur) play(S.cur.e, S.cur.s); return; }
    if ((t = g('[data-pj]'))) return jump(+t.dataset.pj);
    if (g('[data-prate]')) { var R = [1, 1.25, 1.5, 2]; S.rate = R[(R.indexOf(S.rate) + 1) % R.length]; au.playbackRate = au.defaultPlaybackRate = S.rate; top(); }
  });
  pan.addEventListener('input', function (e) { if (e.target.classList.contains('pd-seek')) { e.target.__drag = 1; pan.querySelector('.pd-t1').textContent = clock(+e.target.value); } });
  pan.addEventListener('change', function (e) { if (e.target.classList.contains('pd-seek')) { e.target.__drag = 0; if (S.cur && au.duration) au.currentTime = +e.target.value; tick(); } });
  document.addEventListener('mlc-panel', function (e) { if (e.detail !== 'pod' && !pan.hidden) open(false); });
  document.addEventListener('click', function () { if (!pan.hidden) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pan.hidden) { open(false); btn.querySelector('.rd-open').focus(); } });
  addEventListener('resize', function () { if (!pan.hidden) place(); });
  window.__mlcPods = { state: S, pause: pause, audio: au };
  var n = 0, iv = setInterval(function () { if (mount() || ++n > 160) { clearInterval(iv); tease(); } }, 250);
})();

/* mylocalcircle.us: Local radio (Dec 30). A button beside the closures ticker; a click opens a tuner with nearby stations and kinds of music.
   The sound comes straight from each station and keeps playing while the visitor uses the page. Nothing loads from a station until play is pressed. */
(function () {
  if (window.__mlcRadio) return;
  var SB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co';
  // [name, dial, kind, stream, station's own site]: each was played in a browser on Dec 30, 2026
  var G = [
    ['jazz', '🎷', 'Jazz', [['WBGO Jazz', 88.3, 'Newark, New Jersey', 'https://ais-sa8.cdnstream1.com/3629_128.mp3', 'https://www.wbgo.org/'], ['SmoothJazz.com', 0, 'Monterey, California', 'https://smoothjazz.cdnstream1.com/2585_128.mp3', 'https://www.smoothjazz.com/'], ['KNKX', 88.5, 'Jazz, blues and news · Seattle', 'https://knkx-live-a.edge.audiocdn.com/6284_128k', 'https://www.knkx.org/']]],
    ['classical', '🎻', 'Classical', [['Classical KDFC', 90.3, 'San Francisco', 'https://18243.live.streamtheworld.com/KDFCFMAAC96_SC', 'https://www.kdfc.com/'], ['WQXR', 105.9, 'New York', 'https://stream.wqxr.org/wqxr-web', 'https://www.wqxr.org/'], ['WFMT', 98.7, 'Chicago', 'https://wfmt.streamguys1.com/main-source', 'https://www.wfmt.com/'], ['Peaceful Piano', 0, 'YourClassical', 'https://peacefulpiano.stream.publicradio.org/peacefulpiano.aac', 'https://www.yourclassical.org/'], ['King FM Evergreen', 0, 'Calm classical · Seattle', 'https://classicalking.streamguys1.com/evergreen-aac-128k', 'https://www.king.org/']]],
    ['country', '🤠', 'Country', [['WSM Radio', 0, 'Home of the Grand Ole Opry · Nashville', 'https://ais-sa8.cdnstream1.com/3666_96.aac', 'https://wsmradio.com/'], ['Kickin’ Country', 0, '181.FM', 'https://listen.181fm.com/181-kickincountry_128k.mp3', 'https://www.181.fm/'], ['90s Country', 0, '181.FM', 'https://listen.181fm.com/181-90scountry_128k.mp3', 'https://www.181.fm/'], ['Classic Country', 0, 'Heartland Public Radio', 'https://us2.maindigitalstream.com/ssl/7713', 'https://hpr.org/']]],
    ['rock', '🎸', 'Rock', [['Radio Paradise', 0, 'Hand-picked mix · California', 'https://stream.radioparadise.com/aac-128', 'https://radioparadise.com/'], ['Radio Paradise Rock', 0, 'Rock mix', 'https://stream.radioparadise.com/rock-128', 'https://radioparadise.com/'], ['The Vault', 0, 'Classic rock · 011.FM', 'https://listen.011fm.com/stream08', 'https://011fm.com/'], ['ClassX Radio', 89.5, 'Classic rock · Ohio', 'https://ice23.securenetsystems.net/CLASSX', 'https://www.classxradio.com/']]],
    ['pop', '🎤', 'Pop & hits', [['Power 181', 0, 'Top 40 · 181.FM', 'https://listen.181fm.com/181-power_128k.mp3', 'https://www.181.fm/'], ['OnlyHit Top Hits', 0, 'Today’s hits', 'https://api.onlyhit.us/tophits', 'https://onlyhit.us/en/radio/tophits'], ['OnlyHit K-Pop', 0, 'K-pop', 'https://kpop.onlyhit.us/play', 'https://onlyhit.us/en/radio/kpop'], ['Party 181', 0, 'Dance pop · 181.FM', 'https://listen.181fm.com/181-party_128k.mp3', 'https://www.181.fm/']]],
    ['old', '🕺', '80s & oldies', [['Awesome 80s', 0, '181.FM', 'https://listen.181fm.com/181-awesome80s_128k.mp3', 'https://www.181.fm/'], ['America’s Greatest 80s', 0, '80s hits', 'https://ais-sa2.cdnstream1.com/2281_128.mp3', 'https://www.americasgreatest80s.com/'], ['Golden Oldies', 0, '50s and 60s · 011.FM', 'https://listen.011fm.com/stream14', 'https://011fm.com/'], ['Groovy Radio', 0, '60s and 70s', 'https://r1.comcities.com/proxy/emogddug/stream', 'https://groovyradio.us/']]],
    ['indian', '🪷', 'Bollywood & Punjabi', [['Radio Mirchi Bay Area', 0, 'Bollywood', 'https://playerservices.streamtheworld.com/api/livestream-redirect/SFO_HIN_PSTAAC.aac', 'https://mirchi.in/'], ['RED FM Vancouver', 93.1, 'Punjabi and Hindi', 'https://ice24.securenetsystems.net/CKYE', 'https://vancouver.redfm.ca/'], ['Radio Zindagi', 87.7, 'Hindi hits and talk · Bay Area', 'https://18093.live.streamtheworld.com/SP_R4994213_SC', 'https://radiozindagi.com/'], ['Desi Hits 2000s', 0, 'Desi Zone', 'https://www.desizoneradio.com/relay2', 'https://www.desizoneradio.com/'], ['SikhNet: Gurdwara San Jose', 0, 'Live kirtan', 'https://radio.sikhnet.com/proxy/channel18/live', 'https://www.sikhnet.com/radio']]],
    ['latin', '💃', 'Latin', [['Amor 93.1', 93.1, 'Bachata · New York', 'https://liveaudio.lamusica.com/NY_WPAT_icy', 'https://www.lamusica.com/stations/wpat'], ['El Zol 95.3', 95.3, 'Salsa and tropical · Orlando', 'https://liveaudio.lamusica.com/ORL_WPYO_icy', 'https://www.lamusica.com/en/stations/wpyo'], ['Z 92', 92.3, 'Cuban classics · Miami', 'https://liveaudio.lamusica.com/MIA_WCMQ_icy', 'https://www.lamusica.com/stations/wcmq'], ['Latin Reggaeton', 0, 'Big R Radio', 'https://bigrradio.cdnstream1.com/5228_128', 'https://bigrradio.com/']]],
    ['chill', '🌙', 'Chill & sleep', [['Lofi Chill', 0, 'LITT Live', 'https://das-sa39.cdnstream1.com/5582_128', 'https://littlive.com/'], ['Radio Paradise Mellow', 0, 'Mellow mix', 'https://stream.radioparadise.com/mellow-128', 'https://radioparadise.com/'], ['Ambient Sleeping Pill', 0, 'Drift off', 'https://radio.stereoscenic.com/asp-h', 'https://ambientsleepingpill.com/'], ['Chilled Out', 0, '181.FM', 'https://listen.181fm.com/181-chilled_128k.mp3', 'https://www.181.fm/']]],
    ['indie', '🎧', 'Indie', [['KEXP', 90.3, 'Seattle', 'https://kexp.streamguys1.com/kexp160.aac', 'https://www.kexp.org/'], ['The Current', 89.3, 'Minneapolis', 'https://current.stream.publicradio.org/current.aac', 'https://www.thecurrent.org/'], ['WYEP', 91.3, 'Pittsburgh', 'https://ais-sa3.cdnstream1.com/2557_128.mp3', 'https://www.wyep.org/'], ['CHIRP Radio', 107.1, 'Chicago', 'https://peridot.streamguys1.com:5185/live', 'https://chirpradio.org/']]],
    ['news', '📰', 'News', [['Bloomberg Radio', 0, 'Business news', 'https://playerservices.streamtheworld.com/api/livestream-redirect/WBBRDCAAC.aac', 'https://www.bloomberg.com/radio'], ['GBH', 89.7, 'Boston public radio', 'https://wgbh-live.streamguys1.com/wgbh.mp3', 'https://www.wgbh.org/'], ['KCRW', 89.9, 'Los Angeles public radio', 'https://streams.kcrw.com/kcrw_aac', 'https://www.kcrw.com/']]]
  ];
  var now = new Date(), md = (now.getMonth() + 1) * 100 + now.getDate();
  if (md >= 1120 || md <= 106) G.push(['xmas', '🎄', 'Holiday', [['1000 Christmas', 0, 'Christmas songs', 'https://ais-edge147-dal03.cdnstream.com/2553_128.mp3', 'https://www.1000christmas.com/'], ['Christmas Classics', 0, '181.FM', 'https://listen.181fm.com/181-xtraditional_128k.mp3', 'https://www.181.fm/'], ['Christmas Kids', 0, '181.FM', 'https://listen.181fm.com/181-xkids_128k.mp3', 'https://www.181.fm/']]]);
  // dial numbers the directory leaves out
  var DIAL = { KDFC: 90.3, KCSM: 91.1, '88Nine': 88.9 }, LOOK = ['r', 'b', 'g', 'p', 'o', 't'];

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  function keep(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* off */ } return null; }
  function look(n) { var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return LOOK[h % LOOK.length]; }
  function art(s) {      // the dial number, or the call letters / first letters
    if (s.f) return '<b>' + (s.f > 200 ? s.f : s.f.toFixed(1)) + '</b><i>' + (s.f > 200 ? 'AM' : 'FM') + '</i>';
    var c = /\b[KW][A-Z]{2,3}\b/.exec(s.n); return '<b class="w">' + esc(c ? c[0] : s.n.split(/\s+/).filter(function (w) { return /^[\w’0-9]/.test(w); }).slice(0, 3).map(function (w) { return w.charAt(0); }).join('').toUpperCase()) + '</b><i>WEB</i>';
  }
  var EQ = '<span class="rd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  var S = { tab: 'near', near: null, zip: '', cur: null, state: '', bad: {} }, au = new Audio(), wait = 0;
  au.preload = 'none'; var v0 = parseFloat(keep('mlc-radio-vol')); au.volume = v0 >= 0 && v0 <= 1 ? v0 : 0.8;

  // ---------- the button, left of the closures ticker ----------
  var btn = el('<div class="rd-b"><button type="button" class="rd-open" aria-haspopup="dialog" aria-expanded="false"><span class="rd-ic" aria-hidden="true">📻</span><span class="rd-t"><b>Local radio</b><small></small></span>' + EQ + '<span class="rd-car" aria-hidden="true">▾</span></button><button type="button" class="rd-stop" hidden aria-label="Stop the radio">❚❚</button></div>');
  var pan = el('<section class="rd-pan" role="dialog" aria-label="Local radio" hidden></section>');
  function mount() {
    var tk = document.querySelector('.mlc-cft'); if (!tk || !tk.parentNode) return false;
    var row = document.createElement('div'); row.className = 'mlc-cfrow'; tk.parentNode.insertBefore(row, tk);
    row.appendChild(btn); row.appendChild(tk); row.appendChild(pan); return true;
  }
  // before anything plays, the button shows what is on offer, one at a time
  var ti = 0;
  function tease() {
    var sm = btn.querySelector('small'); if (S.cur) return;
    var L = (S.near || []).slice(0, 6).map(function (s) { return (s.f && s.n.indexOf(String(s.f)) < 0 ? s.f + ' ' : '') + s.n; }).concat(G.slice(0, 8).map(function (g) { return g[1] + ' ' + g[2]; }));
    sm.classList.remove('in'); void sm.offsetWidth; sm.textContent = L[ti++ % L.length]; sm.classList.add('in');
  }
  setInterval(function () { if (!document.hidden) tease(); }, 3200);

  // ---------- playing ----------
  function find(u) { var r = null; list('near').concat.apply(list('near'), G.map(function (g) { return list(g[0]); })).forEach(function (s) { if (s.u === u) r = r || s; }); return r; }
  function play(s) {
    S.cur = s; S.state = 'wait'; delete S.bad[s.u]; keep('mlc-radio-last', s.u); document.dispatchEvent(new CustomEvent('mlc-audio', { detail: 'radio' }));
    var f = document.querySelector('.mlc-pt iframe, iframe.mlc-pt-frame'); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'mlc-radio-on' }, location.origin);      // one sound at a time
    au.src = s.u; var p = au.play(); if (p && p.catch) p.catch(function (e) { if (e && e.name === 'AbortError') return; fail(s); });
    clearTimeout(wait); wait = setTimeout(function () { if (S.cur === s && S.state === 'wait') fail(s); }, 14000);
    if ('mediaSession' in navigator && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: s.n, artist: s.g || 'Live radio', album: 'My Local Circle' }); try { navigator.mediaSession.setActionHandler('pause', stop); navigator.mediaSession.setActionHandler('stop', stop); navigator.mediaSession.setActionHandler('play', function () { if (S.cur) play(S.cur); }); } catch (e) { /* older browser */ } }
    draw();
  }
  function stop() { clearTimeout(wait); S.state = S.cur ? 'off' : ''; au.pause(); au.removeAttribute('src'); au.load(); draw(); }
  function fail(s) { if (S.cur !== s || S.state === 'off') return; S.bad[s.u] = 1; clearTimeout(wait); S.state = 'bad'; au.pause(); au.removeAttribute('src'); au.load(); draw(); }
  au.addEventListener('playing', function () { clearTimeout(wait); S.state = 'on'; draw(); });
  au.addEventListener('waiting', function () { if (S.state === 'on') { S.state = 'wait'; draw(); } });
  au.addEventListener('error', function () { if (au.getAttribute('src') && S.cur) fail(S.cur); });
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'mlc-sound' && (S.state === 'on' || S.state === 'wait')) stop(); });      // a video started

  document.addEventListener('mlc-audio', function (e) { if (e.detail !== 'radio' && (S.state === 'on' || S.state === 'wait')) stop(); });      // a podcast started
  document.addEventListener('mlc-panel', function (e) { if (e.detail !== 'radio' && !pan.hidden) open(false); });

  function flip() { if (S.state === 'on' || S.state === 'wait') stop(); else { var l = S.cur || find(keep('mlc-radio-last')) || list(S.tab)[0]; if (l) play(l); } }

  // ---------- minimized: a small player that stays in the corner while the page scrolls (shared with Podcasts, one at a time) ----------
  var dock = (function () {
    var box = el('<section class="rd-mini" aria-label="Small player" hidden><button type="button" class="rm-pp"></button><button type="button" class="rm-open"><span class="rm-art" aria-hidden="true"></span><span class="rm-t"><b></b><small></small></span>' + EQ + '</button><button type="button" class="rm-b rm-up" title="Open the full window">⤢</button><button type="button" class="rm-b rm-x" title="Stop and close">✕</button></section>'), kind = '', o = null;
    document.body.appendChild(box); var q = function (s) { return box.querySelector(s); };
    function draw(k) {
      if (!o || k !== kind) return; var i = o.info(), live = i.st === 'on' || i.st === 'wait';
      box.className = 'rd-mini ' + kind + (live ? ' ' + i.st : ''); q('.rm-t b').textContent = i.t; q('.rm-t small').textContent = i.s; if (q('.rm-art').__h !== i.a) q('.rm-art').innerHTML = q('.rm-art').__h = i.a;
      q('.rm-pp').textContent = live ? '❚❚' : '▶'; q('.rm-pp').setAttribute('aria-label', live ? 'Pause' : 'Play'); q('.rm-open').setAttribute('aria-label', 'Open ' + i.w + ': ' + i.t); q('.rm-up').setAttribute('aria-label', 'Open ' + i.w); q('.rm-x').setAttribute('aria-label', 'Stop and close ' + i.w);
    }
    function hide(k) { if (k === kind) { box.hidden = true; kind = ''; o = null; } }
    box.addEventListener('click', function (e) {
      e.stopPropagation(); if (!o) return; var m = o, k = kind;
      if (e.target.closest('.rm-pp')) return m.flip();
      if (e.target.closest('.rm-x')) { hide(k); m.stop(); return; }
      var r = m.btn.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 20) m.btn.scrollIntoView({ block: 'center', behavior: 'instant' }); m.open();
    });
    document.addEventListener('mlc-audio', function (e) { if (kind && e.detail !== kind) hide(kind); });      // the other one started
    return { show: function (k, m) { kind = k; o = m; box.hidden = false; draw(k); q('.rm-up').focus({ preventScroll: true }); }, draw: draw, hide: hide };
  })();
  window.__mlcDock = dock;
  var MINI = { btn: btn, flip: flip, stop: stop, open: function () { open(true); }, info: function () { var c = S.cur; return { w: 'Local radio', st: S.state, t: c ? c.n : 'Local radio', s: S.state === 'wait' ? 'Tuning in…' : S.state === 'on' ? 'Live now' + (c.g ? ' · ' + c.g : '') : S.state === 'bad' ? 'Not answering. Try another station.' : c ? 'Stopped' : 'Press play to start', a: c ? '<span class="rd-art ' + look(c.n) + '">' + art(c) + '</span>' : '📻' }; } };

  // ---------- the tuner ----------
  function list(k) {
    if (k === 'near') return S.near || [];
    var g = G.filter(function (x) { return x[0] === k; })[0]; return g ? g[3].map(function (s) { return { n: s[0], f: s[1] || null, g: s[2], u: s[3], s: s[4] }; }) : [];
  }
  function dial() {
    var c = S.cur, h = '', pos = function (f) { return (f - 87.5) / 20.5 * 100; };
    for (var f = 88; f <= 108; f += 1) h += '<i class="' + (f % 4 ? '' : 'big') + '" style="left:' + pos(f).toFixed(2) + '%">' + (f % 4 ? '' : '<em>' + f + '</em>') + '</i>';
    list(S.tab).forEach(function (s) { if (s.f && s.f < 108.1) h += '<button type="button" class="dot' + (c && c.u === s.u ? ' on' : '') + '" data-rdu="' + esc(s.u) + '" style="left:' + pos(s.f).toFixed(2) + '%" title="' + esc(s.n) + '" aria-label="Play ' + esc(s.n) + '"></button>'; });
    return '<div class="rd-dial">' + h + '<span class="needle" style="left:' + pos(c && c.f && c.f < 108.1 ? c.f : 98).toFixed(2) + '%"></span></div>';
  }
  function draw() {
    var c = S.cur, on = S.state === 'on', w = S.state === 'wait', live = on || w;
    btn.classList.toggle('on', on); btn.classList.toggle('wait', w); btn.querySelector('.rd-stop').hidden = !live;
    if (c) { btn.querySelector('.rd-t b').textContent = live ? c.n : 'Local radio'; var sm = btn.querySelector('small'); sm.classList.remove('in'); sm.textContent = live ? (w ? 'Tuning in…' : 'Live now · ' + (c.g || '')) : 'Last: ' + c.n; }
    dock.draw('radio'); if (pan.hidden) return;
    var L = list(S.tab), st = !c ? 'Pick a station to start' : w ? 'Tuning in…' : on ? 'Live now' : S.state === 'bad' ? 'This station isn’t answering. Try another one.' : 'Stopped';
    pan.querySelector('.rd-now').innerHTML = '<button type="button" class="rd-pp" data-rdpp aria-label="' + (live ? 'Stop' : 'Play') + '"' + (c || L.length ? '' : ' disabled') + '>' + (live ? '❚❚' : '▶') + '</button><div class="rd-nm"><small>' + esc(st) + '</small><b>' + esc(c ? c.n : 'Local radio') + '</b><span>' + esc(c ? [c.f ? (c.f > 200 ? c.f + ' AM' : c.f.toFixed(1) + ' FM') : '', c.g].filter(Boolean).join(' · ') : 'Live stations near you, and music for every mood') + '</span></div>' + EQ +
      '<label class="rd-vol"><span aria-hidden="true">🔊</span><input type="range" min="0" max="1" step="0.02" value="' + au.volume + '" aria-label="Volume"></label>';
    pan.querySelector('.rd-now').className = 'rd-now' + (on ? ' on' : w ? ' wait' : '');
    pan.querySelector('.rd-dw').innerHTML = dial();
    pan.querySelector('.rd-tabs').innerHTML = '<button type="button" data-rdt="near" aria-pressed="' + (S.tab === 'near') + '">📍 Near you</button>' + G.map(function (g) { return '<button type="button" data-rdt="' + g[0] + '" aria-pressed="' + (S.tab === g[0]) + '">' + g[1] + ' ' + esc(g[2]) + '</button>'; }).join('');
    pan.querySelector('.rd-grid').innerHTML = L.length ? L.map(function (s) {
      var me = c && c.u === s.u;
      return '<li class="' + (me ? 'me ' + S.state : '') + (S.bad[s.u] ? ' bad' : '') + '"><button type="button" class="rd-st" data-rdu="' + esc(s.u) + '" aria-pressed="' + !!(me && live) + '"><span class="rd-art ' + look(s.n) + '">' + art(s) + '</span><span class="rd-x"><b>' + esc(s.n) + '</b><small>' + esc(S.bad[s.u] ? 'Not answering right now' : s.g || '') + '</small></span>' + (me && live ? EQ : '<span class="rd-go" aria-hidden="true">▶</span>') + '</button>' + (s.s ? '<a href="' + esc(s.s) + '" target="_blank" rel="noopener nofollow" title="Visit ' + esc(s.n) + '" aria-label="Visit ' + esc(s.n) + '’s website">↗</a>' : '') + '</li>'; }).join('')
      : '<li class="none">' + (S.tab !== 'near' ? '' : S.near ? 'No nearby stations stream openly here yet. Pick a kind of music above.' : 'Finding stations near you…') + '</li>';
  }
  function place() {      // above the button when there is room, else below it; on small screens it fills the width
    var r = btn.getBoundingClientRect(), h = pan.offsetHeight, up = r.top > h + 14 || r.top > innerHeight - r.bottom;
    pan.classList.toggle('up', up); pan.style.maxHeight = ''; var room = up ? r.top - 14 : innerHeight - r.bottom - 14; if (room > 320 && room < 600) pan.style.maxHeight = room + 'px';      // the list can still grow after this
  }
  function open(on) {
    if (on && !pan.firstChild) pan.innerHTML = '<header><span class="rd-sign">📻 Local <em>Radio</em></span><button type="button" class="rd-x2 rd-min" aria-label="Minimize" title="Minimize: keep a small player on screen">–</button><button type="button" class="rd-x2 rd-cl" aria-label="Close" title="Close">✕</button></header><div class="rd-now"></div><div class="rd-dw"></div><div class="rd-tabs" role="group" aria-label="Kind of station"></div><ul class="rd-grid"></ul><p class="rd-ft">Live from each station’s own stream, which may have ads. Closing this keeps the music on. Stations from the community directory radio-browser.info.</p>';
    pan.hidden = !on; btn.querySelector('.rd-open').setAttribute('aria-expanded', String(on)); if (on) { dock.hide('radio'); document.dispatchEvent(new CustomEvent('mlc-panel', { detail: 'radio' })); near(); draw(); place(); }
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.closest('.rd-stop')) return stop(); if (e.target.closest('.rd-open')) open(pan.hidden); });
  pan.addEventListener('click', function (e) {
    e.stopPropagation(); if (e.target.closest('.rd-min')) { open(false); dock.show('radio', MINI); return; } if (e.target.closest('.rd-x2')) { open(false); btn.querySelector('.rd-open').focus(); return; }
    var t = e.target.closest('[data-rdt]'), u = e.target.closest('[data-rdu]');
    if (t) { S.tab = t.dataset.rdt; draw(); pan.querySelector('.rd-grid').scrollTop = 0; return; }
    if (u) { var s = find(u.dataset.rdu); if (!s) return; if (S.cur && S.cur.u === s.u && (S.state === 'on' || S.state === 'wait')) stop(); else play(s); return; }
    if (e.target.closest('[data-rdpp]')) flip();
  });
  pan.addEventListener('input', function (e) { if (e.target.type === 'range') { au.volume = +e.target.value; keep('mlc-radio-vol', String(au.volume)); } });
  document.addEventListener('click', function () { if (!pan.hidden) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pan.hidden) { open(false); btn.querySelector('.rd-open').focus(); } });
  addEventListener('resize', function () { if (!pan.hidden) place(); });

  // ---------- stations near the ZIP ----------
  function near() {
    var z = window.__mlcZip || ''; if (!/^\d{5}$/.test(z) || z === S.zip) return; S.zip = z; S.near = null;
    fetch('/api/mlc-wx?zip=' + z).then(function (r) { return r.json(); }).then(function (w) {
      if (!w || w.lat == null) throw 0; return fetch(SB + '/functions/v1/local-radio?lat=' + (+w.lat).toFixed(1) + '&lon=' + (+w.lon).toFixed(1)).then(function (r) { return r.json(); });
    }).then(function (x) {
      if (z !== S.zip) return;
      S.near = (x.near || []).map(function (s) { if (!s.f) Object.keys(DIAL).forEach(function (k) { if (s.n.indexOf(k) >= 0) s.f = DIAL[k]; }); return s; }); draw();
    }).catch(function () { if (z === S.zip) { S.near = []; S.zip = ''; draw(); } });
  }
  document.addEventListener('mlc-zip-change', function () { setTimeout(near, 1500); });
  window.__mlcRadio = { play: play, stop: stop, state: S };
  var n = 0, iv = setInterval(function () { if (mount() || ++n > 120) { clearInterval(iv); tease(); setTimeout(near, 2500); } }, 250);
})();

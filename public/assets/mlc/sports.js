// mylocalcircle.us: Sports panel (Jan 1). Visitors choose their sports and put them in order; each sport has News and Videos that take turns.
// Data: the sports service (headlines that link to the newsroom, and new uploads on the leagues' own YouTube channels). The choice stays in this browser.
(function () {
  'use strict';
  var ALL = [['nfl', '🏈', 'NFL'], ['nba', '🏀', 'NBA'], ['mlb', '⚾', 'Baseball'], ['nhl', '🏒', 'Hockey'], ['soccer', '⚽', 'Soccer'], ['cfb', '🎓', 'College football'], ['cbb', '🏫', 'College basketball'], ['wnba', '⛹️‍♀️', 'WNBA'], ['tennis', '🎾', 'Tennis'], ['golf', '⛳', 'Golf'], ['f1', '🏎️', 'Formula 1'], ['nascar', '🏁', 'NASCAR'], ['cricket', '🏏', 'Cricket'], ['mma', '🥋', 'UFC & MMA'], ['boxing', '🥊', 'Boxing'], ['wrestling', '🤼', 'Wrestling'], ['rugby', '🏉', 'Rugby'], ['olympics', '🏅', 'Olympics'], ['running', '🏃', 'Running & track'], ['cycling', '🚴', 'Cycling'], ['swim', '🏊', 'Swimming'], ['ski', '⛷️', 'Ski & snowboard'], ['skate', '🏄', 'Surf & skate'], ['volleyball', '🏐', 'Volleyball'], ['pickleball', '🥒', 'Pickleball'], ['badminton', '🏸', 'Badminton'], ['tabletennis', '🏓', 'Table tennis'], ['horse', '🏇', 'Horse racing'], ['esports', '🎮', 'Esports']];
  var BY = {}; ALL.forEach(function (s) { BY[s[0]] = s; });
  var KEY = 'mlc-sports', TURN = 20000, got = {}, mine = read(), X;
  function read() { try { var v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) return v.filter(function (k, i) { return BY[k] && v.indexOf(k) === i; }); } catch (e) { /* storage off */ } return ['nfl', 'nba', 'mlb', 'soccer', 'nhl']; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) { /* storage off */ } }
  function data(k) {
    var o = got[k]; if (o && Date.now() - o.t < 20 * 60e3) return o.p;
    o = got[k] = { t: Date.now(), p: X.getJSON(X.SB + '/functions/v1/sports?s=' + k) }; o.p.catch(function () { if (got[k] === o) delete got[k]; }); return o.p;
  }
  function ago(t) { if (!t) return ''; var m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : Math.round(m / 1440) + (Math.round(m / 1440) === 1 ? ' day ago' : ' days ago'); }

  // choosing and ordering, used by the panel and the big window
  function editor() {
    var e = X.esc, rest = ALL.filter(function (s) { return mine.indexOf(s[0]) < 0; });
    return '<p class="spx-h">Your sports <small>top one shows first</small></p>' + (mine.length ? '<ol class="spx-ol">' + mine.map(function (k, i) {
        var nm = e(BY[k][2]); return '<li data-k="' + k + '"><i>' + (i + 1) + '</i><span aria-hidden="true">' + BY[k][1] + '</span><b>' + nm + '</b><button type="button" data-spx-up="' + k + '"' + (i ? '' : ' disabled') + ' aria-label="Move ' + nm + ' up">▲</button><button type="button" data-spx-dn="' + k + '"' + (i < mine.length - 1 ? '' : ' disabled') + ' aria-label="Move ' + nm + ' down">▼</button><button type="button" class="x" data-spx-rm="' + k + '" aria-label="Remove ' + nm + '">✕</button></li>'; }).join('') + '</ol>' : '<p class="spx-n">None yet. Tap a sport below to add it.</p>') +
        (rest.length ? '<p class="spx-h">Add a sport</p><div class="spx-add">' + rest.map(function (s) { return '<button type="button" data-spx-add="' + s[0] + '"><span aria-hidden="true">' + s[1] + '</span> ' + e(s[2]) + ' <em aria-hidden="true">+</em></button>'; }).join('') + '</div>' : '');
  }
  function move(k, by) { var i = mine.indexOf(k), j = i + by; if (i < 0 || j < 0 || j >= mine.length) return; mine.splice(i, 1); mine.splice(j, 0, k); }
  function edited(D, b, draw) {   // true when the button was one of the editor's
    var k = D.spxUp || D.spxDn || D.spxRm || D.spxAdd, d = D.spxUp ? 'up' : 'dn'; if (!k) return false;
    if (D.spxUp) move(k, -1); else if (D.spxDn) move(k, 1); else if (D.spxRm) mine = mine.filter(function (q) { return q !== k; }); else mine.push(k);
    save(); draw(true); var li = b.querySelector('li[data-k="' + k + '"]'); if (!li) return true;
    var q = li.querySelector('[data-spx-' + d + ']:not([disabled])') || li.querySelector('button:not([disabled])'); if (q) q.focus({ preventScroll: true }); li.classList.add('hit'); li.scrollIntoView({ block: 'nearest' }); return true;
  }
  function newsLi(v, i) { var u = X.safeUrl(v.l), e = X.esc; return u ? '<li><a data-spx-n="' + i + '" href="' + e(u) + '" target="_blank" rel="noopener"><b>' + e(v.t) + '</b><small>' + e(v.src || '') + (v.at ? ' · ' + ago(v.at) : '') + '</small></a></li>' : ''; }
  function vidBtn(v, i) { var e = X.esc; return '<button type="button" data-spx-v="' + i + '"><span class="p"><img alt="" loading="lazy" src="' + e(X.ytThumb(v.id, 'mq')) + '"><i aria-hidden="true">▶</i></span><b>' + e(v.t) + '</b><small>' + e(v.by) + (v.at ? ' · ' + ago(v.at) : '') + '</small></button>'; }

  // the panel on the page; a click anywhere opens the big window
  function view(box, st, open) {
    var e = X.esc, turn = null, held = false, n = 0;
    box.classList.add('spx');
    box.innerHTML = '<div class="spx-top"><button type="button" class="spx-ch" data-spx-edit aria-expanded="false">⚙️ Choose sports</button>' +
      '<span class="spx-tog" role="group" aria-label="News or videos"><button type="button" data-spx-m="news">📰 News</button><button type="button" data-spx-m="videos">🎬 Videos</button></span></div>' +
      '<div class="spx-row" role="group" aria-label="Your sports, in your order"></div><div class="spx-b" tabindex="0" role="region" aria-label="Sports news and videos"></div>';
    var row = box.querySelector('.spx-row'), b = box.querySelector('.spx-b'), ed = box.querySelector('[data-spx-edit]');
    function head() {
      if (mine.indexOf(st.s) < 0) st.s = mine[0] || '';
      row.hidden = st.edit || !mine.length; box.querySelector('.spx-tog').hidden = st.edit || !mine.length;
      row.innerHTML = mine.map(function (k) { return '<button type="button" data-spx-s="' + k + '" aria-pressed="' + (k === st.s) + '"><span aria-hidden="true">' + BY[k][1] + '</span> ' + e(BY[k][2]) + '</button>'; }).join('');
      box.querySelectorAll('[data-spx-m]').forEach(function (q) { q.setAttribute('aria-pressed', String(q.dataset.spxM === st.m)); });
      ed.textContent = st.edit ? '✓ Done' : '⚙️ Choose sports'; ed.setAttribute('aria-expanded', String(!!st.edit));
      var on = row.querySelector('[aria-pressed="true"]'); if (on) row.scrollLeft = Math.max(0, on.offsetLeft - row.offsetLeft - 40);
    }
    function draw(keep) {
      head(); var my = ++n; if (st.edit) { var y = b.scrollTop; b.innerHTML = editor(); b.scrollTop = keep ? y : 0; return; }
      if (!st.s) { b.innerHTML = '<p class="spx-n">Tap “Choose sports” to pick what you follow.</p>'; return; }
      b.innerHTML = '<p class="spx-n">Loading ' + e(BY[st.s][2]) + '…</p>'; b.scrollTop = 0;
      data(st.s).then(function (d) {
        if (my !== n) return; var L = (d && d[st.m]) || [];
        if (!L.length) { b.innerHTML = '<p class="spx-n">No new ' + (st.m === 'news' ? 'stories' : 'videos') + ' for ' + e(BY[st.s][2]) + ' right now.</p>'; return; }
        b.innerHTML = st.m === 'news' ? '<ul class="spx-ul">' + L.map(newsLi).join('') + '</ul>'
          : '<div class="spx-g">' + L.map(vidBtn).join('') + '</div>';
      }, function () { if (my === n) b.innerHTML = '<p class="spx-n">Sports didn’t load. <button type="button" class="spx-re" data-spx-re>Try again</button></p>'; });
    }
    box.addEventListener('click', function (ev) {
      var q = ev.target.closest('button'), D = q && q.dataset, a = ev.target.closest('a[data-spx-n]');
      if (a) { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); return open({ s: st.s, n: +a.dataset.spxN }); }
      if (!q) { if (!st.edit) open({ s: st.s }); return; }
      if ('spxEdit' in D) { st.edit = !st.edit; if (!st.edit && st.first !== mine[0]) st.s = mine[0] || ''; st.first = mine[0]; return draw(); }
      if (D.spxM) { st.m = D.spxM; st.own = true; return draw(); }        // the visitor picked: stop switching by itself
      if (D.spxS) { st.s = D.spxS; return draw(); }
      if (edited(D, b, draw)) return;
      if ('spxRe' in D) return draw();
      if (D.spxV != null) open({ s: st.s, v: +D.spxV });
    });
    // News and Videos take turns until the visitor picks one; it waits while someone is reading
    box.addEventListener('pointerenter', function () { held = true; }); box.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') held = false; });
    b.addEventListener('scroll', function () { if (b.scrollTop > 4) held = true; }, { passive: true });
    turn = setInterval(function () {
      if (!box.isConnected) return clearInterval(turn);
      if (st.own || st.edit || held || !mine.length || document.hidden || X.busy() || box.contains(document.activeElement)) return;
      st.m = st.m === 'news' ? 'videos' : 'news'; draw();
    }, TURN);
    st.first = mine[0]; draw(); return draw;
  }
  // ---------- the big window (Jan 1): like Weather's: picture tabs for your sports, a player with the videos, and the headlines beside it ----------
  function win(o, done) {
    var e = X.esc, st = { s: o.s || mine[0] || '', m: o.n != null ? 'news' : 'videos', edit: !mine.length }, n = 0, cur = null;
    var body = X.dlg('🏆', 'Sports', '', '<div class="spx spw"></div>'), d = body.closest('dialog'), box = body.firstChild, sub = d.querySelector('#pt-dlg-sub'), h = d.querySelector('#pt-dlg-h'); d.classList.add('spx-win');
    box.innerHTML = '<div class="spw-t" role="group" aria-label="Your sports, in your order"></div><div class="spx-top"><button type="button" class="spx-ch" data-spx-edit></button><span class="spx-tog" role="group" aria-label="Videos or news"><button type="button" data-spx-m="videos">🎬 Videos</button><button type="button" data-spx-m="news">📰 News</button></span></div><div class="spw-b"></div>';
    var tabs = box.querySelector('.spw-t'), b = box.querySelector('.spw-b'), ed = box.querySelector('[data-spx-edit]');
    function head() {
      if (mine.indexOf(st.s) < 0) st.s = mine[0] || ''; if (!mine.length) st.edit = true;
      h.textContent = st.edit || !st.s ? 'Sports' : BY[st.s][1] + ' ' + BY[st.s][2]; sub.textContent = st.edit ? 'Pick your sports and put them in order' : 'Latest videos and headlines';
      ed.textContent = st.edit ? '✓ Done' : '⚙️ Choose sports'; ed.setAttribute('aria-expanded', String(st.edit)); box.querySelector('.spx-tog').hidden = st.edit; tabs.hidden = st.edit; b.dataset.m = st.m;
      box.querySelectorAll('[data-spx-m]').forEach(function (q) { q.setAttribute('aria-pressed', String(q.dataset.spxM === st.m)); });
    }
    function tiles() {
      tabs.innerHTML = mine.map(function (k) { return '<button type="button" data-spx-s="' + k + '"><span class="tx"><b><span aria-hidden="true">' + BY[k][1] + '</span> ' + e(BY[k][2]) + '</b><small></small></span></button>'; }).join(''); mark();
      mine.forEach(function (k) { data(k).then(function (x) { var t = tabs.querySelector('[data-spx-s="' + k + '"]'), v = (x.videos || [])[0]; if (!t) return; if (v && !t.querySelector('img')) t.insertAdjacentHTML('afterbegin', '<img alt="" src="' + e(X.ytThumb(v.id, 'hq')) + '">'); t.querySelector('small').textContent = (x.news || []).length + ' stories · ' + (x.videos || []).length + ' videos'; }, function () {}); });
    }
    function mark() { tabs.querySelectorAll('button').forEach(function (q) { var on = q.dataset.spxS === st.s; q.setAttribute('aria-pressed', String(on)); if (on) tabs.scrollLeft = Math.max(0, q.offsetLeft - tabs.offsetLeft - 60); }); }
    function stop() { var f = b.querySelector('.spw-pl iframe'); if (f) f.remove(); }
    function show(i, play) {
      var v = cur && cur.videos[i], pl = b.querySelector('.spw-pl'); if (!v || !pl) return;
      pl.innerHTML = play ? '<iframe src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&modestbranding=1" title="' + e(v.t) + '" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>' : '<button type="button" data-spx-play="' + i + '" aria-label="Play: ' + e(v.t) + '"><img alt="" src="' + e(X.ytThumb(v.id, 'hq')) + '"><i aria-hidden="true">▶</i></button>';
      b.querySelector('.spw-cap').innerHTML = '<b>' + e(v.t) + '</b><small>' + e(v.by) + (v.at ? ' · ' + ago(v.at) : '') + ' · <a href="https://www.youtube.com/watch?v=' + v.id + '" target="_blank" rel="noopener">Full screen on YouTube ↗</a></small>';
      b.querySelectorAll('.spx-g [data-spx-v]').forEach(function (q) { q.setAttribute('aria-pressed', String(+q.dataset.spxV === i)); });
      if (play) { if (window.parent !== window) parent.postMessage({ type: 'mlc-sound' }, location.origin); X.ytGuard(pl, v.id); }
    }
    function draw(keep, at) {
      var my = ++n; stop(); head(); if (st.edit) { var y = body.scrollTop; b.innerHTML = '<div class="spw-ed">' + editor() + '</div>'; if (keep) body.scrollTop = y; return; }
      mark(); cur = null; b.innerHTML = '<p class="spx-n">Loading ' + e(BY[st.s][2]) + '…</p>'; body.scrollTop = 0;
      data(st.s).then(function (x) {
        if (my !== n || !box.isConnected) return; cur = { news: x.news || [], videos: x.videos || [] };
        b.innerHTML = '<div class="spw-v">' + (cur.videos.length ? '<div class="spw-pl"></div><div class="spw-cap"></div><div class="spx-g">' + cur.videos.map(vidBtn).join('') + '</div>' : '<p class="spx-n">No new videos for ' + e(BY[st.s][2]) + ' right now.</p>') + '</div>' +
          '<div class="spw-n"><h3>Headlines</h3>' + (cur.news.length ? '<ul class="spx-ul">' + cur.news.map(newsLi).join('') + '</ul>' : '<p class="spx-n">No new stories right now.</p>') + '</div>';
        show((at && at.v) || 0, !!at && at.v != null);
        var a = at && at.n != null && b.querySelector('[data-spx-n="' + at.n + '"]'); if (a) { a.parentNode.classList.add('hit'); a.scrollIntoView({ block: 'center' }); a.focus({ preventScroll: true }); }
      }, function () { if (my === n) b.innerHTML = '<p class="spx-n">Sports didn’t load. <button type="button" class="spx-re" data-spx-re>Try again</button></p>'; });
    }
    box.addEventListener('click', function (ev) {
      var q = ev.target.closest('button'), D = q && q.dataset; if (!q) return;
      if ('spxEdit' in D) { st.edit = !st.edit; if (!st.edit) { st.s = mine[0] || ''; tiles(); } return draw(); }
      if (D.spxM) { st.m = D.spxM; stop(); if (st.m === 'news' && cur && b.querySelector('.spw-pl:empty')) show(0); return head(); }
      if (D.spxS) { st.s = D.spxS; return draw(); }
      if (edited(D, b, draw)) return; if ('spxRe' in D) return draw();
      if (D.spxPlay != null) return show(+D.spxPlay, true);
      if (D.spxV != null) { show(+D.spxV, true); b.querySelector('.spw-pl').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
    document.addEventListener('mlc-tv-stop', function off() { if (!box.isConnected) return document.removeEventListener('mlc-tv-stop', off); var f = b.querySelector('.spw-pl iframe'); if (f) show(0); });
    d.addEventListener('close', function off() {
      if (d.open && box.isConnected) return;   // the browser reports a close late: this one belongs to the window before
      d.removeEventListener('close', off); stop(); if (box.isConnected) d.classList.remove('spx-win'); box.remove(); done();
    });
    tiles(); draw(false, o);
  }
  window.MLCSports = { show: function (sec, x) {
    X = x; if (sec.dataset.on) return; sec.dataset.on = '1'; var st = { s: '', m: 'news' }, again, open = function (o) { win(o, function () { again(); }); }; again = view(sec.querySelector('.spx-box'), st, open);
    sec.querySelector('.bd-h').addEventListener('click', function () { open({ s: st.s }); });
  } };
})();

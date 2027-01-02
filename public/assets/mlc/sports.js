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

  // one view of the panel: on the page, and again (bigger) in the pop-up window
  function view(box, big, st) {
    var e = X.esc, turn = null, held = false, n = 0;
    box.classList.add('spx'); box.classList.toggle('spx-big', !!big);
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
    function editor() {
      var rest = ALL.filter(function (s) { return mine.indexOf(s[0]) < 0; });
      b.innerHTML = '<p class="spx-h">Your sports <small>top one shows first</small></p>' + (mine.length ? '<ol class="spx-ol">' + mine.map(function (k, i) {
        var nm = e(BY[k][2]); return '<li data-k="' + k + '"><i>' + (i + 1) + '</i><span aria-hidden="true">' + BY[k][1] + '</span><b>' + nm + '</b><button type="button" data-spx-up="' + k + '"' + (i ? '' : ' disabled') + ' aria-label="Move ' + nm + ' up">▲</button><button type="button" data-spx-dn="' + k + '"' + (i < mine.length - 1 ? '' : ' disabled') + ' aria-label="Move ' + nm + ' down">▼</button><button type="button" class="x" data-spx-rm="' + k + '" aria-label="Remove ' + nm + '">✕</button></li>'; }).join('') + '</ol>' : '<p class="spx-n">None yet. Tap a sport below to add it.</p>') +
        (rest.length ? '<p class="spx-h">Add a sport</p><div class="spx-add">' + rest.map(function (s) { return '<button type="button" data-spx-add="' + s[0] + '"><span aria-hidden="true">' + s[1] + '</span> ' + e(s[2]) + ' <em aria-hidden="true">+</em></button>'; }).join('') + '</div>' : '');
    }
    function draw(keep) {
      head(); var my = ++n; if (st.edit) { var y = b.scrollTop; editor(); b.scrollTop = keep ? y : 0; return; }
      if (!st.s) { b.innerHTML = '<p class="spx-n">Tap “Choose sports” to pick what you follow.</p>'; return; }
      b.innerHTML = '<p class="spx-n">Loading ' + e(BY[st.s][2]) + '…</p>'; b.scrollTop = 0;
      data(st.s).then(function (d) {
        if (my !== n) return; var L = (d && d[st.m]) || [];
        if (!L.length) { b.innerHTML = '<p class="spx-n">No new ' + (st.m === 'news' ? 'stories' : 'videos') + ' for ' + e(BY[st.s][2]) + ' right now.</p>'; return; }
        b.innerHTML = st.m === 'news' ? '<ul class="spx-ul">' + L.map(function (v) { var u = X.safeUrl(v.l); return u ? '<li><a href="' + e(u) + '" target="_blank" rel="noopener"><b>' + e(v.t) + '</b><small>' + e(v.src || '') + (v.at ? ' · ' + ago(v.at) : '') + '</small></a></li>' : ''; }).join('') + '</ul>'
          : '<div class="spx-g">' + L.map(function (v, i) { return '<button type="button" data-spx-v="' + i + '"><span class="p"><img alt="" loading="lazy" src="' + e(X.ytThumb(v.id, big ? 'hq' : 'mq')) + '"><i aria-hidden="true">▶</i></span><b>' + e(v.t) + '</b><small>' + e(v.by) + (v.at ? ' · ' + ago(v.at) : '') + '</small></button>'; }).join('') + '</div>';
      }, function () { if (my === n) b.innerHTML = '<p class="spx-n">Sports didn’t load. <button type="button" class="spx-re" data-spx-re>Try again</button></p>'; });
    }
    function edit(f, k, d) { f(); save(); draw(true); var q = k && b.querySelector('[data-spx-' + d + '="' + k + '"]:not([disabled])') || k && b.querySelector('li[data-k="' + k + '"] button:not([disabled])'); if (q) q.focus({ preventScroll: true }); var li = k && b.querySelector('li[data-k="' + k + '"]'); if (li) { li.classList.add('hit'); li.scrollIntoView({ block: 'nearest' }); } }
    function move(k, by) { var i = mine.indexOf(k), j = i + by; if (i < 0 || j < 0 || j >= mine.length) return; mine.splice(i, 1); mine.splice(j, 0, k); }
    box.addEventListener('click', function (ev) {
      var q = ev.target.closest('button'), D = q && q.dataset; if (!q) return;
      if ('spxEdit' in D) { st.edit = !st.edit; if (!st.edit && st.first !== mine[0]) st.s = mine[0] || ''; st.first = mine[0]; return draw(); }
      if (D.spxM) { st.m = D.spxM; st.own = true; return draw(); }        // the visitor picked: stop switching by itself
      if (D.spxS) { st.s = D.spxS; return draw(); }
      if (D.spxUp) return edit(function () { move(D.spxUp, -1); }, D.spxUp, 'up');
      if (D.spxDn) return edit(function () { move(D.spxDn, 1); }, D.spxDn, 'dn');
      if (D.spxRm) return edit(function () { mine = mine.filter(function (k) { return k !== D.spxRm; }); });
      if (D.spxAdd) return edit(function () { mine.push(D.spxAdd); });
      if ('spxRe' in D) return draw();
      if (D.spxV != null) data(st.s).then(function (d) { var v = d.videos[+D.spxV]; if (v) X.video(v.id, v.t, v.by); });
    });
    // News and Videos take turns until the visitor picks one; it waits while someone is reading
    box.addEventListener('pointerenter', function () { held = true; }); box.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') held = false; });
    b.addEventListener('scroll', function () { if (b.scrollTop > 4) held = true; }, { passive: true });
    turn = setInterval(function () {
      if (!box.isConnected) return clearInterval(turn);
      if (big || st.own || st.edit || held || !mine.length || document.hidden || X.busy() || box.contains(document.activeElement)) return;
      st.m = st.m === 'news' ? 'videos' : 'news'; draw();
    }, TURN);
    st.first = mine[0]; draw(); return draw;
  }
  window.MLCSports = { show: function (sec, x) {
    X = x; if (sec.dataset.on) return; sec.dataset.on = '1'; var st = { s: '', m: 'news' }, again = view(sec.querySelector('.spx-box'), false, st);
    sec.querySelector('.bd-h').addEventListener('click', function () {
      var body = X.dlg('🏆', 'Sports', 'Your sports, in your order', '<div class="spx-box"></div>'), dl = body.closest('dialog');
      view(body.firstChild, true, { s: st.s, m: st.m }); if (dl) dl.addEventListener('close', function () { again(); }, { once: true });
    });
  } };
})();

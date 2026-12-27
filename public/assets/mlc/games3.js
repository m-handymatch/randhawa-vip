/* mylocalcircle.us: board and card games for the Games panel (Dec 26).
   Everything here is written for this site: rules, computer players and drawings. No outside game code or artwork.
   Loaded only when someone opens one of these games. Each game is window.MLCG[name](rootElement). */
(function () {
  'use strict';
  var G = window.MLCG = window.MLCG || {};
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var store = { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } } };
  G._util = { esc: esc, wait: wait, shuffle: shuffle, store: store };

  /* ============================== CHESS ============================== */
  // Board: 64 squares, a8 = 0 ... h1 = 63. Pieces: 'P','N','B','R','Q','K' white, lowercase black, '' empty.
  var CH_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  var CH_GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  var CH_NAME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  // piece-square bonuses (white's view, a8..h1), simple and classic-style
  var PST = {
    p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };
  var isW = function (p) { return p && p === p.toUpperCase(); };
  var colorOf = function (p) { return p ? (isW(p) ? 'w' : 'b') : ''; };
  function chStart() {
    var b = 'rnbqkbnrpppppppp'.split('').concat(Array(32).fill('')).concat('PPPPPPPPRNBQKBNR'.split(''));
    return { b: b, turn: 'w', castle: { K: 1, Q: 1, k: 1, q: 1 }, ep: -1, half: 0, hist: [] };
  }
  var rc = function (i) { return [i >> 3, i & 7]; }, idx = function (r, c) { return r * 8 + c; }, on = function (r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; };
  function attacked(b, sq, by) {   // is square sq attacked by color `by`?
    var r = sq >> 3, c = sq & 7, k, t, p;
    var pr = by === 'w' ? r + 1 : r - 1;
    for (k = -1; k <= 1; k += 2) if (on(pr, c + k)) { p = b[idx(pr, c + k)]; if (p && colorOf(p) === by && p.toLowerCase() === 'p') return true; }
    var N = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
    for (k = 0; k < 8; k++) { t = [r + N[k][0], c + N[k][1]]; if (on(t[0], t[1])) { p = b[idx(t[0], t[1])]; if (p && colorOf(p) === by && p.toLowerCase() === 'n') return true; } }
    var D = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (k = 0; k < 8; k++) {
      var rr = r + D[k][0], cc = c + D[k][1], first = true;
      while (on(rr, cc)) {
        p = b[idx(rr, cc)];
        if (p) {
          if (colorOf(p) === by) { var l = p.toLowerCase(); if (l === 'q' || (k < 4 && l === 'b') || (k >= 4 && l === 'r') || (first && l === 'k')) return true; }
          break;
        }
        rr += D[k][0]; cc += D[k][1]; first = false;
      }
    }
    return false;
  }
  function kingSq(b, col) { var K = col === 'w' ? 'K' : 'k'; for (var i = 0; i < 64; i++) if (b[i] === K) return i; return -1; }
  function pseudo(s) {
    var b = s.b, me = s.turn, op = me === 'w' ? 'b' : 'w', out = [], i, k;
    for (i = 0; i < 64; i++) {
      var p = b[i]; if (!p || colorOf(p) !== me) continue;
      var l = p.toLowerCase(), r = i >> 3, c = i & 7;
      if (l === 'p') {
        var dir = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7, f = idx(r + dir, c);
        if (on(r + dir, c) && !b[f]) {
          if (r + dir === last) ['q', 'r', 'b', 'n'].forEach(function (pp) { out.push({ f: i, t: f, pr: pp }); }); else out.push({ f: i, t: f });
          if (r === start && !b[idx(r + 2 * dir, c)]) out.push({ f: i, t: idx(r + 2 * dir, c), dbl: 1 });
        }
        for (k = -1; k <= 1; k += 2) if (on(r + dir, c + k)) {
          var t = idx(r + dir, c + k);
          if (b[t] && colorOf(b[t]) === op) { if (r + dir === last) ['q', 'r', 'b', 'n'].forEach(function (pp) { out.push({ f: i, t: t, pr: pp, cap: 1 }); }); else out.push({ f: i, t: t, cap: 1 }); }
          else if (t === s.ep) out.push({ f: i, t: t, ep: 1, cap: 1 });
        }
      } else if (l === 'n' || l === 'k') {
        var J = l === 'n' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
        for (k = 0; k < 8; k++) { var rr = r + J[k][0], cc = c + J[k][1]; if (!on(rr, cc)) continue; var tt = idx(rr, cc); if (!b[tt] || colorOf(b[tt]) === op) out.push({ f: i, t: tt, cap: b[tt] ? 1 : 0 }); }
        if (l === 'k') {   // castling
          var row = me === 'w' ? 7 : 0, KS = me === 'w' ? 'K' : 'k', QS = me === 'w' ? 'Q' : 'q';
          if (i === idx(row, 4) && !attacked(b, i, op)) {
            if (s.castle[KS] && !b[idx(row, 5)] && !b[idx(row, 6)] && b[idx(row, 7)] && b[idx(row, 7)].toLowerCase() === 'r' && !attacked(b, idx(row, 5), op) && !attacked(b, idx(row, 6), op)) out.push({ f: i, t: idx(row, 6), cs: 'k' });
            if (s.castle[QS] && !b[idx(row, 3)] && !b[idx(row, 2)] && !b[idx(row, 1)] && b[idx(row, 0)] && b[idx(row, 0)].toLowerCase() === 'r' && !attacked(b, idx(row, 3), op) && !attacked(b, idx(row, 2), op)) out.push({ f: i, t: idx(row, 2), cs: 'q' });
          }
        }
      } else {
        var DD = l === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : l === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
        for (k = 0; k < DD.length; k++) {
          var r2 = r + DD[k][0], c2 = c + DD[k][1];
          while (on(r2, c2)) { var t2 = idx(r2, c2); if (b[t2]) { if (colorOf(b[t2]) === op) out.push({ f: i, t: t2, cap: 1 }); break; } out.push({ f: i, t: t2 }); r2 += DD[k][0]; c2 += DD[k][1]; }
        }
      }
    }
    return out;
  }
  function make(s, m) {   // returns a new state
    var b = s.b.slice(), p = b[m.f], me = s.turn, l = p.toLowerCase(), cap = b[m.t];
    var n = { b: b, turn: me === 'w' ? 'b' : 'w', castle: { K: s.castle.K, Q: s.castle.Q, k: s.castle.k, q: s.castle.q }, ep: -1, half: s.half + 1, hist: s.hist };
    b[m.t] = m.pr ? (me === 'w' ? m.pr.toUpperCase() : m.pr) : p; b[m.f] = '';
    if (m.ep) { b[m.t + (me === 'w' ? 8 : -8)] = ''; cap = me === 'w' ? 'p' : 'P'; }
    if (m.cs) { var row = me === 'w' ? 7 : 0; if (m.cs === 'k') { b[idx(row, 5)] = b[idx(row, 7)]; b[idx(row, 7)] = ''; } else { b[idx(row, 3)] = b[idx(row, 0)]; b[idx(row, 0)] = ''; } }
    if (m.dbl) n.ep = (m.f + m.t) >> 1;
    if (l === 'k') { if (me === 'w') { n.castle.K = n.castle.Q = 0; } else { n.castle.k = n.castle.q = 0; } }
    [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(function (x) { if (m.f === x[0] || m.t === x[0]) n.castle[x[1]] = 0; });
    if (l === 'p' || cap) n.half = 0;
    return n;
  }
  function legal(s) { var me = s.turn, op = me === 'w' ? 'b' : 'w'; return pseudo(s).filter(function (m) { var n = make(s, m); return !attacked(n.b, kingSq(n.b, me), op); }); }
  function evalBoard(b) {   // + is good for white
    var sc = 0;
    for (var i = 0; i < 64; i++) { var p = b[i]; if (!p) continue; var l = p.toLowerCase(); if (isW(p)) sc += CH_VAL[l] + PST[l][i]; else sc -= CH_VAL[l] + PST[l][i ^ 56]; }
    return sc;
  }
  function search(s, depth, alpha, beta, ply, cnt) {
    cnt.n++;
    var ms = legal(s);
    if (!ms.length) return attacked(s.b, kingSq(s.b, s.turn), s.turn === 'w' ? 'b' : 'w') ? -100000 + ply : 0;
    if (depth <= 0) return (s.turn === 'w' ? 1 : -1) * evalBoard(s.b);
    ms.sort(function (a, b2) { return (b2.cap ? CH_VAL[(s.b[b2.t] || 'p').toLowerCase()] : 0) - (a.cap ? CH_VAL[(s.b[a.t] || 'p').toLowerCase()] : 0) + (b2.pr === 'q') * 800 - (a.pr === 'q') * 800; });
    for (var k = 0; k < ms.length; k++) {
      if (ms[k].pr && ms[k].pr !== 'q') continue;
      var v = -search(make(s, ms[k]), depth - 1, -beta, -alpha, ply + 1, cnt);
      if (v > alpha) alpha = v; if (alpha >= beta || cnt.n > 120000) break;
    }
    return alpha;
  }
  function bestMove(s, level) {
    var ms = legal(s).filter(function (m) { return !m.pr || m.pr === 'q'; }); if (!ms.length) return null;
    var depth = level === 'easy' ? 1 : level === 'medium' ? 2 : 3, cnt = { n: 0 }, scored = ms.map(function (m) {
      return { m: m, v: -search(make(s, m), depth - 1, -1e9, 1e9, 1, cnt) + (level === 'easy' ? Math.random() * 120 : Math.random() * 8) };
    });
    scored.sort(function (a, b2) { return b2.v - a.v; });
    return scored[0].m;
  }
  function sqName(i) { return 'abcdefgh'[i & 7] + (8 - (i >> 3)); }
  G.chess = function (root) {
    var promo = null, st = chStart(), me = store.get('mlc-chess-side', 'w'), level = store.get('mlc-chess-level', 'medium'), sel = -1, last = null, think = false, undo = [], over = '';
    function status() {
      var ms = legal(st), inCheck = attacked(st.b, kingSq(st.b, st.turn), st.turn === 'w' ? 'b' : 'w');
      if (!ms.length) return inCheck ? (st.turn === me ? 'Checkmate. The computer wins.' : 'Checkmate. You win! 🎉') : 'Stalemate: it’s a draw.';
      var left = st.b.filter(Boolean); if (left.length === 2) return 'Only the kings are left: it’s a draw.';
      if (st.half >= 100) return 'Fifty moves without a capture or pawn move: it’s a draw.';
      return (think ? 'The computer is thinking…' : st.turn === me ? 'Your move' : 'Computer’s move') + (inCheck ? ' · check!' : '');
    }
    function draw() {
      var flip = me === 'b', ms = sel >= 0 ? legal(st).filter(function (m) { return m.f === sel; }) : [], tg = {};
      ms.forEach(function (m) { tg[m.t] = m.cap ? 'cap' : 'mv'; });
      var ck = attacked(st.b, kingSq(st.b, st.turn), st.turn === 'w' ? 'b' : 'w') ? kingSq(st.b, st.turn) : -1, h = '';
      for (var v = 0; v < 64; v++) {
        var i = flip ? 63 - v : v, p = st.b[i], dark = ((i >> 3) + (i & 7)) % 2 === 1;
        h += '<button type="button" class="ch-sq' + (dark ? ' dk' : '') + (i === sel ? ' sel' : '') + (last && (i === last.f || i === last.t) ? ' last' : '') + (i === ck ? ' chk' : '') + (tg[i] ? ' ' + tg[i] : '') + '" data-sq="' + i + '" aria-label="' + sqName(i) + (p ? ', ' + (isW(p) ? 'white ' : 'black ') + CH_NAME[p.toLowerCase()] : '') + '">' +
          (p ? '<span class="ch-pc ' + (isW(p) ? 'w' : 'b') + '">' + CH_GLYPH[p.toLowerCase()] + '</span>' : '') +
          ((v & 7) === 0 ? '<i class="ch-rk">' + (8 - (i >> 3)) + '</i>' : '') + (v >= 56 ? '<i class="ch-fl">' + 'abcdefgh'[i & 7] + '</i>' : '') + '</button>';
      }
      var s = over || status();
      root.innerHTML = '<div class="g3-bar"><span class="g3-st' + (over ? ' done' : '') + '">' + esc(s) + '</span>' +
        '<select data-ch="level" aria-label="Computer level"><option value="easy"' + (level === 'easy' ? ' selected' : '') + '>Easy</option><option value="medium"' + (level === 'medium' ? ' selected' : '') + '>Medium</option><option value="hard"' + (level === 'hard' ? ' selected' : '') + '>Hard</option></select></div>' +
        '<div class="ch-board">' + h + (promo ? '<div class="ch-promo" role="dialog" aria-label="Promote your pawn"><b>Promote to</b>' + ['q', 'r', 'b', 'n'].map(function (x) { return '<button type="button" data-promo="' + x + '" aria-label="' + CH_NAME[x] + '"><span class="ch-pc ' + me + '">' + CH_GLYPH[x] + '</span></button>'; }).join('') + '</div>' : '') + '</div>' +
        '<div class="g3-bar"><button type="button" data-ch="undo"' + (undo.length && !think ? '' : ' disabled') + '>↶ Take back</button><button type="button" data-ch="new" data-side="w">New game as White</button><button type="button" data-ch="new" data-side="b">as Black</button></div>';
    }
    function finished() { var s = status(); return /Checkmate|draw/.test(s) ? s : ''; }
    async function cpu() {
      if (st.turn === me || finished()) { over = finished(); draw(); return; }
      think = true; draw(); await wait(60);
      var t0 = Date.now(), m = bestMove(st, level); await wait(Math.max(0, 350 - (Date.now() - t0)));
      think = false; if (m) { st = make(st, m); last = m; }
      over = finished(); draw();
    }
    function newGame(side) { me = side; store.set('mlc-chess-side', side); st = chStart(); sel = -1; last = null; undo = []; over = ''; think = false; draw(); if (me === 'b') cpu(); }
    root.addEventListener('change', function (e) { if (e.target.matches('[data-ch="level"]')) { level = e.target.value; store.set('mlc-chess-level', level); } });
    root.addEventListener('click', function (e) {
      var pz = e.target.closest('[data-promo]');
      if (pz && promo) { var pk = promo.filter(function (m) { return m.pr === pz.getAttribute('data-promo'); })[0]; promo = null; undo.push({ st: st, last: last }); st = make(st, pk); last = pk; sel = -1; draw(); cpu(); return; }
      if (promo) { promo = null; sel = -1; draw(); return; }
      var a = e.target.closest('[data-ch]');
      if (a && a.tagName === 'BUTTON') {
        if (a.getAttribute('data-ch') === 'new') return newGame(a.getAttribute('data-side'));
        if (a.getAttribute('data-ch') === 'undo' && undo.length && !think) { var u = undo.pop(); st = u.st; last = u.last; sel = -1; over = ''; draw(); }
        return;
      }
      var q = e.target.closest('[data-sq]'); if (!q || think || over || st.turn !== me) return;
      var i = +q.getAttribute('data-sq');
      if (sel >= 0) {
        var mv = legal(st).filter(function (m) { return m.f === sel && m.t === i; });
        if (mv.length) {
          var pick = mv[0];
          if (mv.length > 1) { promo = mv; draw(); return; }   // a pawn reaching the last row: choose the new piece
          undo.push({ st: st, last: last }); st = make(st, pick); last = pick; sel = -1; draw(); cpu(); return;
        }
      }
      sel = st.b[i] && colorOf(st.b[i]) === me && sel !== i ? i : -1; draw();
    });
    newGame(me);
  };
})();

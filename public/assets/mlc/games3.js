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

  /* ============================== CARD TABLE (Hearts, Spades, Bridge) ============================== */
  // Cards: { s: 0 clubs, 1 diamonds, 2 hearts, 3 spades; r: 2..14 }. Seats go clockwise: 0 you (South), 1 West, 2 North, 3 East.
  var SU = ['♣', '♦', '♥', '♠'], SUN = ['clubs', 'diamonds', 'hearts', 'spades'], RK = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, RKN = { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
  var rk = function (r) { return RK[r] || String(r); }, cname = function (c) { return (RKN[c.r] || c.r) + ' of ' + SUN[c.s]; };
  var redS = function (s) { return s === 1 || s === 2; };
  function deck() { var d = []; for (var s = 0; s < 4; s++) for (var r = 2; r <= 14; r++) d.push({ s: s, r: r }); return shuffle(d); }
  function sortHand(h, order) { order = order || [3, 2, 0, 1]; return h.sort(function (a, b) { return order.indexOf(a.s) - order.indexOf(b.s) || b.r - a.r; }); }
  function cardHTML(c, attr, cls) { return '<button type="button" class="gc' + (redS(c.s) ? ' red' : '') + (cls ? ' ' + cls : '') + '" ' + (attr || '') + ' aria-label="' + cname(c) + '"><span class="r">' + rk(c.r) + '</span><span class="s">' + SU[c.s] + '</span><span class="big">' + SU[c.s] + '</span></button>'; }
  function backs(n) { var h = ''; for (var i = 0; i < Math.min(n, 13); i++) h += '<i class="gb"></i>'; return h; }
  // winner of a trick: plays = [{seat, c}], trump suit or -1
  function trickWinner(plays, trump) {
    var led = plays[0].c.s, best = plays[0];
    plays.forEach(function (p) { var b = best.c, c = p.c; if ((c.s === trump && b.s !== trump) || (c.s === b.s && c.r > b.r)) best = p; });
    return best.seat;
  }
  function Table(root, opts) {
    var T = { root: root, names: opts.names, hands: [[], [], [], []], trick: [], info: ['', '', '', ''], msg: '', score: '', dummy: -1, onCard: null, playable: null, sel: {} };
    T.draw = function () {
      var me = T.hands[0], pl = T.playable;
      var seat = function (i, pos) {
        var open = i === T.dummy;
        return '<div class="ct-seat ct-' + pos + '"><b>' + esc(T.names[i]) + '</b><span class="ct-info">' + esc(T.info[i]) + '</span>' +
          (open ? '<div class="ct-dummy">' + sortHand(T.hands[i].slice()).map(function (c) { var ok = T.dummyPlayable && T.dummyPlayable.some(function (x) { return x.s === c.s && x.r === c.r; });
            return cardHTML(c, 'data-dc="' + c.s + '-' + c.r + '"', ok ? 'ok' : 'no'); }).join('') + '</div>' : '<div class="ct-backs">' + backs(T.hands[i].length) + '</div>') + '</div>';
      };
      var tr = ['s', 'w', 'n', 'e'];
      root.innerHTML = '<div class="ct-top"><span class="g3-st">' + esc(T.msg) + '</span><span class="ct-score">' + T.score + '</span></div>' +
        '<div class="ct">' + seat(2, 'n') + seat(1, 'w') + seat(3, 'e') +
        '<div class="ct-mid">' + T.trick.map(function (p) { return '<div class="ct-play ct-p' + tr[p.seat] + '">' + cardHTML(p.c, 'tabindex="-1"') + '</div>'; }).join('') + '</div>' +
        '<div class="ct-seat ct-s"><b>' + esc(T.names[0]) + '</b><span class="ct-info">' + esc(T.info[0]) + '</span></div></div>' +
        '<div class="ct-hand">' + me.map(function (c) {
          var k = c.s + '-' + c.r, ok = pl ? pl.some(function (x) { return x.s === c.s && x.r === c.r; }) : false;
          return cardHTML(c, 'data-hc="' + k + '"', (ok ? 'ok' : 'no') + (T.sel[k] ? ' picked' : ''));
        }).join('') + '</div>' + (T.extra || '');
    };
    T.pick = function (legal, fromDummy) {   // wait for the person to click one of the legal cards (their hand, or dummy's when they declare)
      return new Promise(function (ok) {
        if (fromDummy) { T.dummyPlayable = legal; T.playable = []; } else { T.playable = legal; T.dummyPlayable = null; }
        T.draw();
        T.onCard = function (c, dummy) { if (!!dummy !== !!fromDummy) return; if (!legal.some(function (x) { return x.s === c.s && x.r === c.r; })) return; T.onCard = null; T.playable = null; T.dummyPlayable = null; ok(c); };
      });
    };
    root.addEventListener('click', function (e) {
      var h = e.target.closest('[data-hc]'), d = e.target.closest('[data-dc]');
      var el = h || d; if (!el) { if (T.onClick) T.onClick(e); return; }
      var a = el.getAttribute(h ? 'data-hc' : 'data-dc').split('-'), c = { s: +a[0], r: +a[1] };
      if (T.selecting && h) { T.selecting(c); return; }
      if (T.onCard) T.onCard(c, !!d);
    });
    T.remove = function (seat, c) { T.hands[seat] = T.hands[seat].filter(function (x) { return !(x.s === c.s && x.r === c.r); }); };
    return T;
  }
  var follow = function (hand, led) { var f = hand.filter(function (c) { return c.s === led; }); return f.length ? f : hand.slice(); };
  var lowest = function (cs) { return cs.slice().sort(function (a, b) { return a.r - b.r; })[0]; };
  var highest = function (cs) { return cs.slice().sort(function (a, b) { return b.r - a.r; })[0]; };
  var has = function (cs, s, r) { return cs.some(function (c) { return c.s === s && c.r === r; }); };

  /* ============================== HEARTS ============================== */
  G.hearts = function (root) {
    var T = Table(root, { names: ['You', 'West', 'North', 'East'] }), tot = [0, 0, 0, 0], handNo = 0, stopped = false;
    var pts = function (cs) { return cs.reduce(function (n, c) { return n + (c.s === 2 ? 1 : 0) + (c.s === 3 && c.r === 12 ? 13 : 0); }, 0); };
    function scoreLine() { return T.names.map(function (n, i) { return n + ' ' + tot[i]; }).join(' · '); }
    function aiPass(h) {   // give away the queen, ace and king of spades (unless well protected), then high hearts and high cards
      var spades = h.filter(function (c) { return c.s === 3; }).length;
      return h.slice().sort(function (a, b) {
        var w = function (c) { if (c.s === 3 && c.r >= 12 && spades < 5) return 100 + c.r; if (c.s === 2) return 50 + c.r; return c.r + (h.filter(function (x) { return x.s === c.s; }).length <= 2 ? 8 : 0); };
        return w(b) - w(a);
      }).slice(0, 3);
    }
    function aiPlay(seat, legal, trick, broken, qOut) {
      var h = T.hands[seat];
      if (!trick.length) {   // leading: low cards, no hearts unless broken, keep spade honors home while the queen is out
        var opts = legal.filter(function (c) { return !(c.s === 3 && c.r >= 12 && !qOut); }); if (!opts.length) opts = legal;
        var nonH = opts.filter(function (c) { return c.s !== 2; }); if (nonH.length) opts = nonH;
        return lowest(opts);
      }
      var led = trick[0].c.s, win = trick.filter(function (p) { return p.c.s === led; }).reduce(function (m, p) { return p.c.r > m ? p.c.r : m; }, 0);
      var tp = pts(trick.map(function (p) { return p.c; }));
      if (legal[0].s === led) {
        var q = legal.filter(function (c) { return c.s === 3 && c.r === 12; })[0];
        if (q && led === 3 && win > 12) return q;   // drop the queen under a higher spade
        var under = legal.filter(function (c) { return c.r < win; });
        if (under.length) return highest(under);
        if (trick.length === 3 && !tp) return highest(legal.filter(function (c) { return !(c.s === 3 && c.r === 12); }).length ? legal.filter(function (c) { return !(c.s === 3 && c.r === 12); }) : legal);
        return lowest(legal);
      }
      var qs = legal.filter(function (c) { return c.s === 3 && c.r === 12; })[0]; if (qs) return qs;   // void: dump the queen, then big spades, hearts, high cards
      var bigS = legal.filter(function (c) { return c.s === 3 && c.r > 12; }); if (bigS.length && !qOut) return highest(bigS);
      var hs = legal.filter(function (c) { return c.s === 2; }); if (hs.length) return highest(hs);
      return highest(legal);
    }
    async function hand() {
      var d = deck(); T.hands = [0, 1, 2, 3].map(function (i) { return sortHand(d.slice(i * 13, i * 13 + 13), [0, 1, 3, 2]); });
      T.trick = []; T.info = ['0 pts', '0 pts', '0 pts', '0 pts']; T.score = scoreLine(); T.sel = {};
      var dir = handNo % 4, taken = [[], [], [], []];
      if (dir !== 3) {   // passing: left (West), right (East), across (North), then a hold hand
        var to = [1, 3, 2][dir], label = ['left (to West)', 'right (to East)', 'across (to North)'][dir];
        T.msg = 'Pick 3 cards to pass ' + label; T.playable = T.hands[0].slice();
        var picked = await new Promise(function (ok) {
          var upd = function () { var n = Object.keys(T.sel).length; T.extra = '<div class="g3-bar"><button type="button" class="g3-btn pri" data-pass' + (n === 3 ? '' : ' disabled') + '>Pass ' + n + ' of 3 cards →</button></div>'; T.draw(); };
          T.selecting = function (c) { var k = c.s + '-' + c.r; if (T.sel[k]) delete T.sel[k]; else if (Object.keys(T.sel).length < 3) T.sel[k] = c; upd(); };
          T.onClick = function (e) { if (e.target.closest('[data-pass]') && Object.keys(T.sel).length === 3) { var v = Object.keys(T.sel).map(function (k) { return T.sel[k]; }); T.selecting = null; T.onClick = null; T.sel = {}; T.extra = ''; ok(v); } };
          upd();
        });
        var gifts = [picked, aiPass(T.hands[1]), aiPass(T.hands[2]), aiPass(T.hands[3])];
        gifts.forEach(function (g, i) { g.forEach(function (c) { T.remove(i, c); }); });
        gifts.forEach(function (g, i) { var t2 = (i + [1, 3, 2][dir]) % 4; T.hands[t2] = sortHand(T.hands[t2].concat(g), [0, 1, 3, 2]); });
        T.msg = 'You received ' + gifts[(4 - [1, 3, 2][dir]) % 4].map(function (c) { return rk(c.r) + SU[c.s]; }).join(' '); T.playable = null; T.draw(); await wait(1400);
      }
      var lead = [0, 1, 2, 3].filter(function (i) { return has(T.hands[i], 0, 2); })[0], broken = false, qOut = false;
      for (var t = 0; t < 13; t++) {
        T.trick = [];
        for (var k = 0; k < 4; k++) {
          var sIdx = (lead + k) % 4, hnd = T.hands[sIdx], legal;
          if (!k) {
            legal = t === 0 ? hnd.filter(function (c) { return c.s === 0 && c.r === 2; }) : hnd.filter(function (c) { return broken || c.s !== 2; });
            if (!legal.length) legal = hnd.slice();
          } else {
            legal = follow(hnd, T.trick[0].c.s);
            if (t === 0 && legal[0].s !== T.trick[0].c.s) { var clean = legal.filter(function (c) { return c.s !== 2 && !(c.s === 3 && c.r === 12); }); if (clean.length) legal = clean; }
          }
          T.msg = sIdx === 0 ? (k ? 'Your turn: follow suit if you can' : 'Your lead' + (t === 0 ? ': the 2♣ starts' : broken ? '' : ' (hearts aren’t broken yet)')) : T.names[sIdx] + ' is playing…';
          var c = sIdx === 0 ? await T.pick(legal) : (T.draw(), await wait(520), aiPlay(sIdx, legal, T.trick, broken, qOut));
          if (stopped || !root.isConnected) return;
          T.remove(sIdx, c); T.trick.push({ seat: sIdx, c: c }); if (c.s === 2) broken = true; if (c.s === 3 && c.r === 12) qOut = true;
          T.draw();
        }
        var w = trickWinner(T.trick, -1); taken[w] = taken[w].concat(T.trick.map(function (p) { return p.c; }));
        T.info = taken.map(function (x) { return pts(x) + ' pts'; });
        T.msg = (w === 0 ? 'You take' : T.names[w] + ' takes') + ' the trick' + (pts(T.trick.map(function (p) { return p.c; })) ? ' (' + pts(T.trick.map(function (p) { return p.c; })) + ' points)' : '');
        T.draw(); await wait(1100); lead = w;
      }
      var hp = taken.map(pts), moon = hp.indexOf(26);
      if (moon >= 0) hp = hp.map(function (x, i) { return i === moon ? 0 : 26; });
      tot = tot.map(function (x, i) { return x + hp[i]; }); handNo++;
      T.trick = []; T.score = scoreLine();
      var end = Math.max.apply(null, tot) >= 100, low = Math.min.apply(null, tot);
      T.msg = (moon >= 0 ? (moon === 0 ? 'You shot the moon! Everyone else gets 26. ' : T.names[moon] + ' shot the moon! ') : 'Hand over: ' + T.names.map(function (n, i) { return n + ' +' + hp[i]; }).join(', ') + '. ') +
        (end ? (tot[0] === low ? '🎉 You win the game!' : T.names[tot.indexOf(low)] + ' wins the game.') : '');
      T.extra = '<div class="g3-bar"><button type="button" class="g3-btn pri" data-next>' + (end ? 'New game' : 'Next hand →') + '</button></div>';
      T.draw();
      await new Promise(function (ok) { T.onClick = function (e) { if (e.target.closest('[data-next]')) { T.onClick = null; T.extra = ''; if (end) { tot = [0, 0, 0, 0]; handNo = 0; } ok(); } }; });
      return hand();
    }
    hand();
  };

  /* ============================== SPADES ============================== */
  G.spades = function (root) {
    var T = Table(root, { names: ['You', 'West', 'Partner', 'East'] }), team = [0, 0], bags = [0, 0], dealer = 3, goal = 500;
    var tm = function (i) { return i % 2; };   // team 0: you and Partner (North); team 1: West and East
    function aiBid(h) {
      var n = 0;
      [0, 1, 2].forEach(function (s) { var cs = h.filter(function (c) { return c.s === s; }), L = cs.length;
        if (has(cs, s, 14)) n += 1; if (has(cs, s, 13) && L >= 2) n += L >= 6 ? .5 : .8; if (has(cs, s, 12) && L >= 3 && L <= 4) n += .3; if (L <= 1) n += .4; });
      var sp = h.filter(function (c) { return c.s === 3; });
      sp.forEach(function (c) { if (c.r >= 13) n += 1; else if (c.r === 12 && sp.length >= 3) n += .8; else if (c.r === 11 && sp.length >= 4) n += .5; });
      if (sp.length > 3) n += (sp.length - 3) * .8;
      var b = Math.round(n);
      if (b === 0 && !sp.some(function (c) { return c.r >= 11; })) return 0;
      return Math.max(1, Math.min(13, b));
    }
    function aiPlay(seat, legal, trick, broken, bid, got) {
      var partner = (seat + 2) % 4, need = bid[seat] === 0 ? -1 : (bid[seat] + bid[partner] - got[seat] - got[partner]), nil = bid[seat] === 0;
      if (!trick.length) {
        if (nil) return lowest(legal);
        var aces = legal.filter(function (c) { return c.r === 14 && c.s !== 3; }); if (aces.length) return aces[0];
        var side = legal.filter(function (c) { return c.s !== 3; }); return side.length ? lowest(side) : (need > 0 ? highest(legal) : lowest(legal));
      }
      var led = trick[0].c.s, ws = trickWinner(trick, 3), wc = trick.filter(function (p) { return p.seat === ws; })[0].c;
      var beats = function (c) { return (c.s === 3 && wc.s !== 3) || (c.s === wc.s && c.r > wc.r); };
      if (nil) { var und = legal.filter(function (c) { return !beats(c); }); return und.length ? highest(und) : lowest(legal); }
      var partnerWins = ws === partner && (trick.length === 3 || wc.r >= 13);
      var winners = legal.filter(beats);
      if (partnerWins || need <= 0 || !winners.length) { var off = legal.filter(function (c) { return c.s !== 3; }); return lowest(off.length && legal[0].s !== led ? off : legal); }
      return lowest(winners);
    }
    function scoreLine() { return 'Us ' + team[0] + ' (' + bags[0] + ' bags) · Them ' + team[1] + ' (' + bags[1] + ' bags)'; }
    async function hand() {
      var d = deck(); T.hands = [0, 1, 2, 3].map(function (i) { return sortHand(d.slice(i * 13, i * 13 + 13)); });
      dealer = (dealer + 1) % 4; T.trick = []; T.score = scoreLine();
      var bid = [null, null, null, null], got = [0, 0, 0, 0];
      T.info = ['', '', '', '']; T.info[dealer] = 'dealer';
      for (var k = 1; k <= 4; k++) {   // bidding, starting left of the dealer
        var sI = (dealer + k) % 4;
        if (sI === 0) {
          T.msg = 'Your bid: how many tricks will you take? (Nil = none, for 100 points)' + (bid[2] != null ? ' · Partner bid ' + (bid[2] || 'Nil') : ''); T.playable = [];
          bid[0] = await new Promise(function (ok) {
            T.extra = '<div class="g3-bar sp-bids">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return '<button type="button" class="g3-btn" data-bid="' + n + '">' + (n || 'Nil') + '</button>'; }).join('') + '</div>';
            T.draw(); T.onClick = function (e) { var b = e.target.closest('[data-bid]'); if (b) { T.onClick = null; T.extra = ''; ok(+b.getAttribute('data-bid')); } };
          });
        } else { bid[sI] = aiBid(T.hands[sI]); T.msg = T.names[sI] + ' bids ' + (bid[sI] || 'Nil'); }
        T.info[sI] = 'bid ' + (bid[sI] || 'Nil'); T.draw(); await wait(sI === 0 ? 200 : 700);
      }
      var lead = (dealer + 1) % 4, broken = false;
      for (var t = 0; t < 13; t++) {
        T.trick = [];
        for (var j = 0; j < 4; j++) {
          var s2 = (lead + j) % 4, hnd = T.hands[s2], legal;
          if (!j) { legal = hnd.filter(function (c) { return broken || c.s !== 3; }); if (!legal.length) legal = hnd.slice(); }
          else legal = follow(hnd, T.trick[0].c.s);
          T.msg = s2 === 0 ? (j ? 'Your turn: follow suit if you can (spades are trump)' : 'Your lead' + (broken ? '' : ' (spades aren’t broken yet)')) : T.names[s2] + ' is playing…';
          var c = s2 === 0 ? await T.pick(legal) : (T.draw(), await wait(520), aiPlay(s2, legal, T.trick, broken, bid, got));
          if (!root.isConnected) return;
          T.remove(s2, c); T.trick.push({ seat: s2, c: c }); if (c.s === 3) broken = true; T.draw();
        }
        var w = trickWinner(T.trick, 3); got[w]++;
        T.info = [0, 1, 2, 3].map(function (i) { return 'bid ' + (bid[i] || 'Nil') + ' · took ' + got[i]; });
        T.msg = (w === 0 ? 'You take' : T.names[w] + ' takes') + ' the trick'; T.draw(); await wait(1000); lead = w;
      }
      var lines = [];
      [0, 1].forEach(function (tI) {
        var a = tI, b = tI + 2, sc = 0, contract = 0, tricks = 0;
        [a, b].forEach(function (p) { if (bid[p] === 0) { sc += got[p] === 0 ? 100 : -100; lines.push(T.names[p] + (got[p] === 0 ? ' made Nil (+100)' : ' broke Nil (−100)')); bags[tI] += got[p]; } else { contract += bid[p]; tricks += got[p]; } });
        if (contract) { if (tricks >= contract) { sc += contract * 10 + (tricks - contract); bags[tI] += tricks - contract; } else sc -= contract * 10; }
        if (bags[tI] >= 10) { sc -= 100; bags[tI] -= 10; lines.push((tI ? 'Them' : 'Us') + ': 10 bags (−100)'); }
        team[tI] += sc; lines.unshift((tI ? 'Them' : 'Us') + ' bid ' + contract + ', took ' + tricks + ' (' + (sc >= 0 ? '+' : '') + sc + ')');
      });
      T.trick = []; T.score = scoreLine();
      var end = team[0] >= goal || team[1] >= goal || team[0] <= -200 || team[1] <= -200;
      T.msg = lines.join(' · ') + (end ? (team[0] > team[1] ? ' · 🎉 You and your partner win!' : ' · They win this game.') : '');
      T.extra = '<div class="g3-bar"><button type="button" class="g3-btn pri" data-next>' + (end ? 'New game' : 'Next hand →') + '</button></div>'; T.draw();
      await new Promise(function (ok) { T.onClick = function (e) { if (e.target.closest('[data-next]')) { T.onClick = null; T.extra = ''; if (end) { team = [0, 0]; bags = [0, 0]; } ok(); } }; });
      return hand();
    }
    hand();
  };

  /* ============================== 2048 ============================== */
  // The sliding-tile idea comes from the open-source game 2048 (Gabriele Cirulli, MIT); this version is written here.
  G.g2048 = function (root) {
    var N = 4, g, score, best = store.get('mlc-2048-best', 0), over, won, keep, tiles = {}, nid = 1;
    function empty() { var e = []; for (var i = 0; i < 16; i++) if (!g[i]) e.push(i); return e; }
    function add() { var e = empty(); if (!e.length) return; var i = e[Math.floor(Math.random() * e.length)]; g[i] = { v: Math.random() < .9 ? 2 : 4, id: nid++, born: 1 }; }
    function start() { g = Array(16).fill(null); score = 0; over = false; won = false; keep = false; add(); add(); draw(); }
    function slide(dir) {   // 0 left, 1 up, 2 right, 3 down
      var moved = false;
      for (var a = 0; a < N; a++) {
        var line = []; for (var b = 0; b < N; b++) { var r = dir % 2 ? (dir === 1 ? b : N - 1 - b) : a, c = dir % 2 ? a : (dir === 0 ? b : N - 1 - b); line.push(r * N + c); }
        var vals = line.map(function (i) { return g[i]; }).filter(Boolean), out = [];
        for (var k = 0; k < vals.length; k++) {
          if (k + 1 < vals.length && vals[k].v === vals[k + 1].v) { var v = vals[k].v * 2; out.push({ v: v, id: vals[k].id, merged: 1 }); score += v; if (v === 2048 && !keep) won = true; k++; }
          else out.push({ v: vals[k].v, id: vals[k].id });
        }
        line.forEach(function (i, n) { var t = out[n] || null; if ((g[i] && (!t || g[i].id !== t.id || g[i].v !== t.v)) || (!g[i] && t)) moved = true; g[i] = t; });
      }
      return moved;
    }
    function canMove() { if (empty().length) return true; for (var i = 0; i < 16; i++) { if (i % N < N - 1 && g[i].v === g[i + 1].v) return true; if (i < 12 && g[i].v === g[i + 4].v) return true; } return false; }
    function go(dir) {
      if (over || (won && !keep)) return;
      if (!slide(dir)) return;
      add(); if (score > best) { best = score; store.set('mlc-2048-best', best); }
      if (!canMove()) over = true; draw();
    }
    function draw() {
      root.innerHTML = '<div class="g3-bar"><span class="g3-st">Slide the tiles: equal numbers join. Reach 2048!</span><span class="t48-sc"><b>' + score + '</b> score</span><span class="t48-sc"><b>' + best + '</b> best</span></div>' +
        '<div class="t48" tabindex="0" aria-label="2048 board: use the arrow keys or swipe">' + g.map(function (t, i) {
          return '<div class="t48-c">' + (t ? '<span class="t48-t v' + Math.min(t.v, 4096) + (t.born ? ' born' : '') + (t.merged ? ' mrg' : '') + '">' + t.v + '</span>' : '') + '</div>';
        }).join('') + ((over || (won && !keep)) ? '<div class="t48-over"><b>' + (won ? '🎉 2048!' : 'No more moves') + '</b><span>' + score + ' points</span><div>' + (won ? '<button type="button" class="g3-btn" data-48="keep">Keep going</button>' : '') + '<button type="button" class="g3-btn pri" data-48="new">New game</button></div></div>' : '') + '</div>' +
        '<div class="g3-bar"><span>Arrow keys, or swipe on the board</span><button type="button" data-48="new">New game</button></div>';
      g.forEach(function (t) { if (t) { delete t.born; delete t.merged; } });
      var bd = root.querySelector('.t48'); if (document.activeElement === document.body || !root.contains(document.activeElement)) try { bd.focus({ preventScroll: true }); } catch (e) { /* ok */ }
    }
    root.addEventListener('click', function (e) { var b = e.target.closest('[data-48]'); if (!b) return; if (b.getAttribute('data-48') === 'keep') { keep = true; draw(); } else start(); });
    var onKey = function (e) {
      if (!root.isConnected) { document.removeEventListener('keydown', onKey); return; }
      var d = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3 }[e.key]; if (d == null) return;
      e.preventDefault(); go(d);
    };
    document.addEventListener('keydown', onKey);
    var sx = null;
    root.addEventListener('pointerdown', function (e) { if (e.target.closest('.t48')) sx = { x: e.clientX, y: e.clientY }; });
    root.addEventListener('pointerup', function (e) { if (!sx) return; var dx = e.clientX - sx.x, dy = e.clientY - sx.y; sx = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1)); });
    start();
  };

  /* ============================== MAHJONG (tile-matching solitaire) ============================== */
  // A pyramid of 82 tiles. A tile is free when nothing sits on it and its left or right side is open. Deals are built in reverse,
  // pair by pair from free spots, so every deal can be cleared.
  var MJ_KINDS = (function () {
    var k = [];
    [['dot', '筒', '#1D4ED8'], ['bam', '條', '#15803D'], ['chr', '萬', '#B91C1C']].forEach(function (x) { for (var n = 1; n <= 9; n++) k.push({ id: x[0] + n, n: n, ch: x[1], col: x[2], name: n + ' of ' + { dot: 'dots', bam: 'bamboo', chr: 'characters' }[x[0]] }); });
    [['東', 'East'], ['南', 'South'], ['西', 'West'], ['北', 'North']].forEach(function (x) { k.push({ id: 'w' + x[1], big: x[0], col: '#1F2937', name: x[1] + ' wind', sub: x[1].charAt(0) }); });
    [['中', 'Red', '#C81E1E'], ['發', 'Green', '#15803D'], ['白', 'White', '#1D4ED8']].forEach(function (x) { k.push({ id: 'd' + x[1], big: x[0], col: x[2], name: x[1] + ' dragon', sub: x[1] }); });
    return k;
  })();
  function mjLayout() {
    var L = [], add = function (x0, x1, y0, y1, z) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) L.push({ x: x, y: y, z: z }); };
    add(0, 7, 0, 5, 0); add(1, 6, 1, 4, 1); add(2, 5, 2, 3, 2); add(3, 4, 2, 3, 3);   // 48 + 24 + 8 + 4
    return L.slice(0, 82);
  }
  function mjFree(t, live) {
    if (live.some(function (o) { return o !== t && o.z === t.z + 1 && o.x === t.x && o.y === t.y; })) return false;
    var l = live.some(function (o) { return o.z === t.z && o.y === t.y && o.x === t.x - 1; }), r = live.some(function (o) { return o.z === t.z && o.y === t.y && o.x === t.x + 1; });
    return !l || !r;
  }
  function mjDeal(spots) {   // spots: tiles to fill (faces assigned so they can all be cleared)
    for (var tries = 0; tries < 200; tries++) {
      var live = spots.slice(), ok = true, kinds = shuffle(MJ_KINDS.slice()), ki = 0;
      while (live.length) {
        var fr = live.filter(function (t) { return mjFree(t, live); }); if (fr.length < 2) { ok = false; break; }
        shuffle(fr); var a = fr[0], b = fr[1], k = kinds[ki++ % kinds.length];
        a.k = k; b.k = k; live = live.filter(function (t) { return t !== a && t !== b; });
      }
      if (ok) return true;
    }
    return false;
  }
  G.mahjong = function (root) {
    var tiles, sel = null, hist = [], hint = null;
    function start() { tiles = mjLayout(); mjDeal(tiles); tiles.forEach(function (t, i) { t.i = i; t.gone = false; }); sel = null; hist = []; hint = null; draw(); }
    var live = function () { return tiles.filter(function (t) { return !t.gone; }); };
    function pairs() { var L = live(), fr = L.filter(function (t) { return mjFree(t, L); }), out = []; for (var a = 0; a < fr.length; a++) for (var b = a + 1; b < fr.length; b++) if (fr[a].k.id === fr[b].k.id) out.push([fr[a], fr[b]]); return out; }
    function face(k) { return k.big ? '<b class="mj-big" style="color:' + k.col + '">' + k.big + '</b><small>' + k.sub + '</small>' : '<b class="mj-n" style="color:' + k.col + '">' + k.n + '</b><span class="mj-ch" style="color:' + k.col + '">' + k.ch + '</span>'; }
    function draw() {
      var W = Math.min(root.clientWidth || 600, 640), tw = Math.floor(Math.min(56, (W - 24) / 8.4)), th = Math.round(tw * 1.32), L = live(), pr = pairs();
      var h = tiles.map(function (t) {
        if (t.gone) return '';
        var free = mjFree(t, L), cls = 'mj-t' + (free ? ' free' : '') + (sel === t ? ' sel' : '') + (hint && hint.indexOf(t) >= 0 ? ' hint' : '');
        return '<button type="button" class="' + cls + '" data-mj="' + t.i + '" style="left:' + (t.x * tw + 10 - t.z * 5) + 'px;top:' + (t.y * th + 10 - t.z * 5) + 'px;width:' + tw + 'px;height:' + th + 'px;z-index:' + (t.z * 100 + t.y * 10 + t.x) + '" aria-label="' + t.k.name + (free ? '' : ', blocked') + '">' + face(t.k) + '</button>';
      }).join('');
      var left = L.length, msg = !left ? '🎉 Cleared! Every tile matched.' : !pr.length ? 'No matches left. Shuffle the tiles to keep going.' : left + ' tiles left · ' + pr.length + ' possible match' + (pr.length === 1 ? '' : 'es');
      root.innerHTML = '<div class="g3-bar"><span class="g3-st' + (!left || !pr.length ? ' done' : '') + '">' + msg + '</span></div>' +
        '<div class="mj-board" style="width:' + (8 * tw + 24) + 'px;height:' + (6 * th + 24) + 'px">' + h + '</div>' +
        '<div class="g3-bar"><span>Match two free tiles that are the same. Free = nothing on top and an open left or right side.</span></div>' +
        '<div class="g3-bar"><button type="button" data-mjb="undo"' + (hist.length ? '' : ' disabled') + '>↶ Undo</button><button type="button" data-mjb="hint"' + (pr.length ? '' : ' disabled') + '>💡 Hint</button><button type="button" data-mjb="shuffle"' + (left ? '' : ' disabled') + '>🔀 Shuffle</button><button type="button" data-mjb="new">New game</button></div>';
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mjb]');
      if (b) {
        var a = b.getAttribute('data-mjb');
        if (a === 'new') return start();
        if (a === 'undo' && hist.length) { hist.pop().forEach(function (t) { t.gone = false; }); sel = null; hint = null; return draw(); }
        if (a === 'hint') { var p = pairs(); hint = p.length ? p[Math.floor(Math.random() * p.length)] : null; return draw(); }
        if (a === 'shuffle') { var L = live(); L.forEach(function (t) { t.k = null; }); mjDeal(L); sel = null; hint = null; hist = []; return draw(); }
        return;
      }
      var el = e.target.closest('[data-mj]'); if (!el) return;
      var t = tiles[+el.getAttribute('data-mj')]; if (!mjFree(t, live())) return;
      hint = null;
      if (sel && sel !== t && sel.k.id === t.k.id) { sel.gone = t.gone = true; hist.push([sel, t]); sel = null; }
      else sel = sel === t ? null : t;
      draw();
    });
    start();
  };

  /* ============================== GO (9×9) ============================== */
  G.go = function (root) {
    var N = 9, b, turn, prev, passes, caps, over, last, moves, hist;
    var nb = function (i) { var r = Math.floor(i / N), c = i % N, o = []; if (r) o.push(i - N); if (r < N - 1) o.push(i + N); if (c) o.push(i - 1); if (c < N - 1) o.push(i + 1); return o; };
    function group(bd, i) { var col = bd[i], seen = {}, st = [i], g = [], libs = {}; seen[i] = 1;
      while (st.length) { var x = st.pop(); g.push(x); nb(x).forEach(function (y) { if (!bd[y]) libs[y] = 1; else if (bd[y] === col && !seen[y]) { seen[y] = 1; st.push(y); } }); }
      return { g: g, libs: Object.keys(libs).length }; }
    function play(bd, i, col) {   // returns {b, cap} or null if illegal (occupied or suicide)
      if (bd[i]) return null; var n = bd.slice(), op = col === 1 ? 2 : 1, cap = 0; n[i] = col;
      nb(i).forEach(function (y) { if (n[y] === op) { var g = group(n, y); if (!g.libs) { g.g.forEach(function (z) { n[z] = 0; }); cap += g.g.length; } } });
      if (!group(n, i).libs) return null;
      return { b: n, cap: cap };
    }
    var key = function (bd) { return bd.join(''); };
    function legalAt(i, col) { var r = play(b, i, col); if (!r) return null; if (prev && key(r.b) === prev) return null; return r; }   // simple ko
    function score() {
      var area = [0, 0, 0], seen = {};
      for (var i = 0; i < N * N; i++) {
        if (b[i]) { area[b[i]]++; continue; } if (seen[i]) continue;
        var st = [i], reg = [], border = {}; seen[i] = 1;
        while (st.length) { var x = st.pop(); reg.push(x); nb(x).forEach(function (y) { if (!b[y] && !seen[y]) { seen[y] = 1; st.push(y); } else if (b[y]) border[b[y]] = 1; }); }
        var ks = Object.keys(border); if (ks.length === 1) area[+ks[0]] += reg.length;
      }
      return { black: area[1], white: area[2] + 6.5 };
    }
    function aiMove() {   // white: capture, rescue, attack, avoid self-atari and filling its own eyes
      var best = -1e9, pick = -1;
      for (var i = 0; i < N * N; i++) {
        var r = legalAt(i, 2); if (!r) continue;
        var v = Math.random(), ns = nb(i);
        if (ns.every(function (y) { return b[y] === 2; })) v -= 50;   // own eye
        v += r.cap * 12;
        ns.forEach(function (y) { if (b[y] === 2 && group(b, y).libs === 1) v += 8 * group(b, y).g.length; if (b[y] === 1) { var og = group(r.b, y); if (r.b[y] === 1 && og.libs === 1) v += 3 + og.g.length; } });
        var me = group(r.b, i); if (me.libs === 1 && !r.cap) v -= 6 * me.g.length; if (me.libs >= 3) v += 1;
        if (ns.some(function (y) { return b[y]; })) v += 1.2;
        var rr = Math.floor(i / N), cc = i % N, edge = Math.min(rr, cc, N - 1 - rr, N - 1 - cc); if (moves < 12) v += edge === 2 ? 1.5 : edge === 0 ? -1.5 : 0; else if (edge === 0) v -= .6;
        if (v > best) { best = v; pick = i; }
      }
      return best < -2 ? -1 : pick;
    }
    function start() { b = Array(N * N).fill(0); turn = 1; prev = null; passes = 0; caps = [0, 0, 0]; over = ''; last = -1; moves = 0; hist = []; draw(); }
    function finish() { var s = score(); over = 'Game over · Black (you) ' + s.black + ' · White ' + s.white + ' (with 6.5 komi) · ' + (s.black > s.white ? '🎉 You win!' : 'White wins.'); draw(); }
    function step(i, col) {   // i = -1 means pass
      hist.push({ b: b, prev: prev, caps: caps.slice(), last: last, passes: passes, moves: moves });
      if (i < 0) { passes++; last = -1; } else { var r = legalAt(i, col); prev = key(b); b = r.b; caps[col] += r.cap; passes = 0; last = i; }
      moves++; turn = col === 1 ? 2 : 1;
      if (passes >= 2) return finish();
      draw();
    }
    async function cpu() { await wait(350); if (over || turn !== 2 || !root.isConnected) return; step(aiMove(), 2); if (last < 0 && !over) { root.querySelector('.g3-st').textContent = 'White passes. Pass too to end the game and count.'; } }
    function draw() {
      var s = score(), h = '';
      for (var i = 0; i < N * N; i++) {
        var r = Math.floor(i / N), c = i % N, star = (r === 2 || r === 6 || r === 4) && (c === 2 || c === 6 || c === 4) && (r === 4) === (c === 4);
        h += '<button type="button" class="go-p' + (r === 0 ? ' t' : '') + (r === N - 1 ? ' b' : '') + (c === 0 ? ' l' : '') + (c === N - 1 ? ' r' : '') + (star ? ' star' : '') + '" data-go="' + i + '" aria-label="' + 'ABCDEFGHJ'[c] + (N - r) + (b[i] ? (b[i] === 1 ? ', black stone' : ', white stone') : '') + '">' +
          (b[i] ? '<i class="go-s ' + (b[i] === 1 ? 'k' : 'w') + (i === last ? ' last' : '') + '"></i>' : '') + '</button>';
      }
      root.innerHTML = '<div class="g3-bar"><span class="g3-st' + (over ? ' done' : '') + '">' + (over || (turn === 1 ? 'Your move (black)' : 'White is thinking…')) + '</span><span>Captured: you ' + caps[1] + ' · white ' + caps[2] + '</span></div>' +
        '<div class="go-board">' + h + '</div>' +
        '<div class="g3-bar"><span>Now: black ' + s.black + ' · white ' + s.white + '</span><button type="button" data-gob="undo"' + (hist.length && !over ? '' : ' disabled') + '>↶ Undo</button><button type="button" data-gob="pass"' + (over || turn !== 1 ? ' disabled' : '') + '>Pass</button><button type="button" data-gob="new">New game</button></div>' +
        '<p class="go-help">Surround more of the board than the computer. A group with no empty points next to it is captured. Two passes in a row end the game: stones still on the board count as alive, so capture dead stones first.</p>';
    }
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-gob]');
      if (a) { var k = a.getAttribute('data-gob');
        if (k === 'new') return start();
        if (k === 'pass' && turn === 1 && !over) { step(-1, 1); if (!over) cpu(); return; }
        if (k === 'undo' && hist.length) { var u; do { u = hist.pop(); } while (hist.length && u.moves % 2 === 1); b = u.b; prev = u.prev; caps = u.caps; last = u.last; passes = u.passes; moves = u.moves; turn = 1; over = ''; draw(); }
        return; }
      var p = e.target.closest('[data-go]'); if (!p || over || turn !== 1) return;
      var i = +p.getAttribute('data-go'); if (!legalAt(i, 1)) return;
      step(i, 1); if (!over) cpu();
    });
    start();
  };

  /* ============================== TEXAS HOLD'EM ============================== */
  // Hand value: [category, tiebreakers...] compared left to right. 8 straight flush ... 0 high card.
  function hand5(cs) {
    var rs = cs.map(function (c) { return c.r; }).sort(function (a, b) { return b - a; }), fl = cs.every(function (c) { return c.s === cs[0].s; });
    var u = rs.filter(function (r, i) { return rs.indexOf(r) === i; }), st = 0;
    if (u.length === 5) { if (u[0] - u[4] === 4) st = u[0]; else if (u[0] === 14 && u[1] === 5) st = 5; }
    var cnt = {}; rs.forEach(function (r) { cnt[r] = (cnt[r] || 0) + 1; });
    var grp = Object.keys(cnt).map(Number).sort(function (a, b) { return cnt[b] - cnt[a] || b - a; }), sh = grp.map(function (r) { return cnt[r]; });
    if (st && fl) return [8, st]; if (sh[0] === 4) return [7].concat(grp); if (sh[0] === 3 && sh[1] === 2) return [6].concat(grp);
    if (fl) return [5].concat(rs); if (st) return [4, st]; if (sh[0] === 3) return [3].concat(grp); if (sh[0] === 2 && sh[1] === 2) return [2].concat(grp);
    if (sh[0] === 2) return [1].concat(grp); return [0].concat(rs);
  }
  var cmpH = function (a, b) { for (var i = 0; i < Math.max(a.length, b.length); i++) { var d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  function best7(cs) { var best = null; for (var a = 0; a < cs.length; a++) for (var b = a + 1; b < cs.length; b++) { var h = hand5(cs.filter(function (_, i) { return i !== a && i !== b; })); if (!best || cmpH(h, best) > 0) best = h; } return best; }
  var HNAME = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
  function equity(hole, board, opp, sims) {   // share of random finishes this hand wins
    var used = hole.concat(board), rest = [], win = 0;
    for (var s2 = 0; s2 < 4; s2++) for (var r = 2; r <= 14; r++) if (!has(used, s2, r)) rest.push({ s: s2, r: r });
    for (var k = 0; k < sims; k++) {
      var d = shuffle(rest.slice()), bd = board.concat(d.splice(0, 5 - board.length)), mine = best7(hole.concat(bd)), beat = 0, tie = 0;
      for (var o = 0; o < opp; o++) { var oh = best7(d.splice(0, 2).concat(bd)), c = cmpH(oh, mine); if (c > 0) { beat = 1; break; } if (!c) tie++; }
      if (!beat) win += tie ? 1 / (tie + 1) : 1;
    }
    return win / sims;
  }
  G._pk = { hand5: hand5, best7: best7, cmpH: cmpH, equity: equity };
  G.poker = function (root) {
    var P, button = 0, SB = 10, BB = 20, msg = '', board = [], pot = 0, showdown = false, reveal = false, waitUser = null, handOver = false;
    function newGame() { P = [{ n: 'You', chips: 1000 }, { n: 'Ava', chips: 1000 }, { n: 'Ben', chips: 1000 }, { n: 'Cruz', chips: 1000 }]; button = 0; hand(); }
    var alive = function () { return P.filter(function (p) { return p.chips > 0 || p.inHand; }); };
    function draw(extra) {
      var seat = function (i, pos) {
        var p = P[i], out = p.chips <= 0 && !p.inHand;
        return '<div class="pk-seat pk-' + pos + (p.folded ? ' fold' : '') + (out ? ' out' : '') + (p.turn ? ' turn' : '') + '"><b>' + p.n + (i === button ? ' <i class="pk-d" title="Dealer">D</i>' : '') + '</b><span>' + (out ? 'out' : '$' + p.chips) + '</span>' +
          '<div class="pk-hole">' + (p.hole ? p.hole.map(function (c) { return (i === 0 || (reveal && !p.folded)) ? cardHTML(c, 'tabindex="-1"') : '<i class="gb"></i>'; }).join('') : '') + '</div>' +
          (p.bet ? '<em class="pk-bet">$' + p.bet + '</em>' : '') + (p.act ? '<small class="pk-act">' + esc(p.act) + '</small>' : '') + '</div>';
      };
      root.innerHTML = '<div class="ct-top"><span class="g3-st">' + esc(msg) + '</span><span class="ct-score">Blinds $' + SB + '/$' + BB + '</span></div>' +
        '<div class="pk">' + seat(2, 'n') + seat(1, 'w') + seat(3, 'e') +
        '<div class="pk-mid"><div class="pk-board">' + board.map(function (c) { return cardHTML(c, 'tabindex="-1"'); }).join('') + '</div><div class="pk-pot">Pot $' + pot + '</div></div>' + seat(0, 's') + '</div>' +
        '<div class="g3-bar pk-acts">' + (extra || '') + '</div>';
    }
    function userAct(toCall, minRaise) {
      return new Promise(function (ok) {
        var me = P[0], maxTo = me.bet + me.chips, potSize = pot + P.reduce(function (n, p) { return n + p.bet; }, 0);
        var opts = '<button type="button" class="g3-btn" data-pk="fold">Fold</button>' +
          '<button type="button" class="g3-btn" data-pk="call">' + (toCall ? 'Call $' + Math.min(toCall, me.chips) : 'Check') + '</button>';
        var curMax = Math.max.apply(null, P.map(function (p) { return p.bet; }));
        [[curMax + minRaise, 'Raise to $'], [curMax + Math.max(minRaise, potSize), 'Pot: $']].forEach(function (x) { if (x[0] < maxTo) opts += '<button type="button" class="g3-btn" data-pk="to" data-amt="' + x[0] + '">' + x[1] + x[0] + '</button>'; });
        if (me.chips > toCall) opts += '<button type="button" class="g3-btn pri" data-pk="to" data-amt="' + maxTo + '">All in $' + maxTo + '</button>';
        draw(opts);
        waitUser = function (e) { var b = e.target.closest('[data-pk]'); if (!b) return; waitUser = null; var k = b.getAttribute('data-pk'); ok(k === 'to' ? { a: 'to', amt: +b.getAttribute('data-amt') } : { a: k }); };
      });
    }
    function botAct(i, toCall, minRaise, street) {
      var p = P[i], opp = P.filter(function (q, j) { return j !== i && q.inHand && !q.folded; }).length;
      var eq = equity(p.hole, board, Math.max(1, opp), street === 0 ? 120 : 200), potSize = pot + P.reduce(function (n, q) { return n + q.bet; }, 0);
      var odds = toCall / (potSize + toCall || 1), curMax = Math.max.apply(null, P.map(function (q) { return q.bet; })), r = Math.random();
      var fair = 1 / (opp + 1);
      if (eq > fair * 1.9 && r < .7 || (r < .05 && street > 0)) { var amt = Math.min(p.bet + p.chips, curMax + Math.max(minRaise, Math.round(potSize * (.5 + Math.random() * .5) / 10) * 10)); if (amt > curMax) return { a: 'to', amt: amt }; }
      if (!toCall) return { a: 'call' };
      if (eq >= odds * 1.05 || (eq > fair * .8 && toCall <= BB)) return { a: 'call' };
      return { a: 'fold' };
    }
    async function betting(first, street) {
      var minRaise = BB, n = P.length, i = first, lastRaiser = -1, acted = {};
      var inPlay = function () { return P.filter(function (p) { return p.inHand && !p.folded; }); };
      var canAct = function () { return P.filter(function (p) { return p.inHand && !p.folded && p.chips > 0; }); };
      for (var guard = 0; guard < 60; guard++) {
        if (inPlay().length < 2) return;
        var p = P[i], curMax = Math.max.apply(null, P.map(function (q) { return q.bet; }));
        var done = canAct().every(function (q) { return acted[P.indexOf(q)] && q.bet === curMax; }) || (canAct().length === 0) || (canAct().length === 1 && canAct()[0].bet === curMax && acted[P.indexOf(canAct()[0])]);
        if (done) return;
        if (p.inHand && !p.folded && p.chips > 0) {
          var toCall = curMax - p.bet; p.turn = true;
          msg = i === 0 ? 'Your move' + (toCall ? ': $' + toCall + ' to call' : '') : p.n + ' is thinking…';
          var act;
          if (i === 0) act = await userAct(toCall, minRaise); else { draw(); await wait(650); act = botAct(i, toCall, minRaise, street); }
          if (!root.isConnected) return;
          p.turn = false;
          if (act.a === 'fold') { p.folded = true; p.act = 'Fold'; }
          else if (act.a === 'call') { var c = Math.min(toCall, p.chips); p.chips -= c; p.bet += c; p.act = toCall ? (p.chips ? 'Call' : 'All in') : 'Check'; }
          else { var add = Math.min(act.amt - p.bet, p.chips); p.chips -= add; p.bet += add; if (p.bet - curMax >= minRaise) { minRaise = p.bet - curMax; acted = {}; } p.act = p.chips ? 'Raise to $' + p.bet : 'All in'; lastRaiser = i; }
          acted[i] = true; draw();
        } else acted[i] = true;
        i = (i + 1) % n;
      }
    }
    function collect() { P.forEach(function (p) { pot += p.bet; p.contrib = (p.contrib || 0) + p.bet; p.bet = 0; }); }
    async function hand() {
      if (P[0].chips <= 0) { msg = 'You’re out of chips. Game over.'; draw('<button type="button" class="g3-btn pri" data-pk="new">New game</button>'); return; }
      if (P.filter(function (p) { return p.chips > 0; }).length === 1) { msg = '🎉 You won every chip at the table!'; draw('<button type="button" class="g3-btn pri" data-pk="new">New game</button>'); return; }
      board = []; pot = 0; reveal = false;
      P.forEach(function (p) { p.inHand = p.chips > 0; p.folded = !p.inHand; p.bet = 0; p.contrib = 0; p.act = ''; p.hole = null; p.turn = false; });
      do { button = (button + 1) % 4; } while (!P[button].inHand);
      var nextIn = function (i) { do { i = (i + 1) % 4; } while (!P[i].inHand); return i; };
      var sb = nextIn(button), bb = nextIn(sb);
      if (P.filter(function (p) { return p.inHand; }).length === 2) { sb = button; bb = nextIn(button); }
      [[sb, SB], [bb, BB]].forEach(function (x) { var p = P[x[0]], a = Math.min(x[1], p.chips); p.chips -= a; p.bet = a; p.act = x[1] === SB ? 'Small blind' : 'Big blind'; });
      var d = deck(); P.forEach(function (p) { if (p.inHand) p.hole = [d.pop(), d.pop()]; });
      var streets = [[0, 'Pre-flop'], [3, 'Flop'], [1, 'Turn'], [1, 'River']];
      for (var k = 0; k < 4; k++) {
        if (k) { d.pop(); for (var j = 0; j < streets[k][0]; j++) board.push(d.pop()); P.forEach(function (p) { if (!p.folded) p.act = ''; }); }
        msg = streets[k][1]; draw(); await wait(k ? 500 : 200);
        await betting(k ? nextIn(button) : nextIn(bb), k); if (!root.isConnected) return;
        collect(); draw();
        if (P.filter(function (p) { return p.inHand && !p.folded; }).length < 2) break;
      }
      var live = P.filter(function (p) { return p.inHand && !p.folded; });
      if (live.length === 1) { live[0].chips += pot; msg = (live[0] === P[0] ? 'You win' : live[0].n + ' wins') + ' $' + pot + ' (everyone else folded)'; }
      else {
        while (board.length < 5) board.push(d.pop());
        reveal = true; live.forEach(function (p) { p.val = best7(p.hole.concat(board)); p.act = HNAME[p.val[0]]; });
        var levels = P.filter(function (p) { return p.contrib; }).map(function (p) { return p.contrib; }).sort(function (a, b) { return a - b; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        var prev = 0, lines = [];
        levels.forEach(function (lv) {   // side pots
          var part = P.reduce(function (n, p) { return n + Math.max(0, Math.min(p.contrib, lv) - prev); }, 0); if (!part) return;
          var el = live.filter(function (p) { return p.contrib >= lv; }); if (!el.length) { prev = lv; return; }
          var top = el.reduce(function (b, p) { return !b || cmpH(p.val, b.val) > 0 ? p : b; }, null), win = el.filter(function (p) { return !cmpH(p.val, top.val); });
          win.forEach(function (p) { p.chips += Math.floor(part / win.length); }); win[0].chips += part % win.length;
          var who = win.map(function (p) { return p === P[0] ? 'You' : p.n; }).join(' & '), how = HNAME[top.val[0]].toLowerCase(), same = lines.filter(function (x) { return x.who === who && x.how === how; })[0];
          if (same) same.amt += part; else lines.push({ who: who, how: how, amt: part, s: win.length === 1 && win[0] !== P[0] });   // one line per winner, side pots added up
          prev = lv;
        });
        msg = lines.map(function (x) { return x.who + ' win' + (x.s ? 's' : '') + ' $' + x.amt + ' with ' + x.how; }).join(' · ');
      }
      pot = 0; draw('<button type="button" class="g3-btn pri" data-pk="next">Next hand →</button>');
      await new Promise(function (ok) { waitUser = function (e) { if (e.target.closest('[data-pk="next"]')) { waitUser = null; ok(); } }; });
      return hand();
    }
    root.addEventListener('click', function (e) { if (e.target.closest('[data-pk="new"]')) { waitUser = null; return newGame(); } if (waitUser) waitUser(e); });
    newGame();
  };

  /* ============================== MINI BRIDGE ============================== */
  // The official teaching form of bridge: no auction. The side with more high-card points declares; its stronger hand is declarer
  // and partner's cards go face up as dummy. Declarer picks trumps (or no trumps) and part score or game. You play South; when your
  // side declares you play both your hand and North's.
  G.bridge = function (root) {
    var T = Table(root, { names: ['You (South)', 'West', 'North', 'East'] }), total = [0, 0];
    var hcp = function (h) { return h.reduce(function (n, c) { return n + Math.max(0, c.r - 10); }, 0); };
    var STR = ['♣', '♦', '♥', '♠', 'NT'], GAME = [5, 5, 4, 4, 3];
    function aiContract(a, b) {   // a major with 8+ cards between the hands, else no trumps if balanced, else the longest suit
      var both = a.concat(b), pts = hcp(both), fit = [0, 1, 2, 3].map(function (s2) { return both.filter(function (c) { return c.s === s2; }).length; }), strain;
      if (fit[3] >= 8 || fit[2] >= 8) strain = fit[3] >= fit[2] ? 3 : 2;
      else if (Math.min.apply(null, fit) >= 2 && Math.min(a.filter(function (c) { return c.s === 0; }).length, 9) >= 0 && fit.every(function (f) { return f <= 9; }) && Math.min.apply(null, fit) >= 3) strain = 4;
      else strain = fit.indexOf(Math.max.apply(null, fit));
      return { strain: strain, game: strain >= 2 ? pts >= 25 : pts >= 28 };
    }
    function scoreOf(c, tricks) {
      var need = c.game ? GAME[c.strain] + 6 : 7, lvl = need - 6, per = c.strain === 4 ? 30 : c.strain >= 2 ? 30 : 20;
      if (tricks < need) return { made: false, pts: -50 * (need - tricks), need: need };
      var base = c.strain === 4 ? 40 + 30 * (lvl - 1) : per * lvl, over = (tricks - need) * per;
      return { made: true, pts: base + over + (base >= 100 ? 300 : 50), need: need };
    }
    function aiCard(seat, legal, trick, trump, dummySeat) {
      var partner = (seat + 2) % 4;
      if (!trick.length) {   // lead: top of a strong suit, else low from the longest side suit
        var h = T.hands[seat], bySuit = [0, 1, 2, 3].map(function (s2) { return h.filter(function (c) { return c.s === s2; }); });
        var ak = bySuit.filter(function (cs) { return has(cs, cs.length ? cs[0].s : 0, 14) && has(cs, cs.length ? cs[0].s : 0, 13); })[0]; if (ak) return ak.filter(function (c) { return c.r === 14; })[0];
        var side = bySuit.filter(function (cs, s2) { return cs.length && s2 !== trump; }).sort(function (a, b) { return b.length - a.length; })[0] || bySuit.filter(function (cs) { return cs.length; })[0];
        return side.length >= 4 ? side.slice().sort(function (a, b) { return b.r - a.r; })[3] : highest(side);
      }
      var ws = trickWinner(trick, trump), wc = trick.filter(function (p) { return p.seat === ws; })[0].c;
      var beats = function (c) { return (c.s === trump && wc.s !== trump) || (c.s === wc.s && c.r > wc.r); };
      var partnerWins = ws === partner && (trick.length === 3 || wc.r >= 13);
      var win = legal.filter(beats);
      if (partnerWins || !win.length) { var nt = legal.filter(function (c) { return c.s !== trump; }); return lowest(nt.length && legal[0].s !== trick[0].c.s ? nt : legal); }
      if (trick.length === 1 && legal[0].s === trick[0].c.s && wc.r < 12 && Math.random() < .6) return lowest(legal);   // second hand low
      return lowest(win);
    }
    async function deal() {
      var d, h, ns, ew;
      do { d = deck(); h = [0, 1, 2, 3].map(function (i) { return d.slice(i * 13, i * 13 + 13); }); ns = hcp(h[0]) + hcp(h[2]); ew = hcp(h[1]) + hcp(h[3]); } while (ns === ew);
      var weDeclare = ns > ew, decl = weDeclare ? (hcp(h[0]) >= hcp(h[2]) ? 0 : 2) : (hcp(h[1]) >= hcp(h[3]) ? 1 : 3), dummy = (decl + 2) % 4;
      var c, trump;
      T.hands = h.map(function (x) { return sortHand(x); }); T.trick = []; T.dummy = -1; T.score = 'Us ' + total[0] + ' · Them ' + total[1];
      T.info = [0, 1, 2, 3].map(function (i) { return hcp(h[i]) + ' pts'; }); T.info[1] = T.info[3] = '?';
      T.info[2] = weDeclare ? hcp(h[2]) + ' pts' : '?';
      if (weDeclare) {
        T.msg = 'Your side has ' + ns + ' of 40 points, so you declare' + (decl === 2 ? ' (North is stronger and plays as declarer; you control both hands)' : '') + '. North’s hand: ' + hcp(h[2]) + ' points. Choose the contract:';
        T.dummy = 2; T.playable = [];
        c = await new Promise(function (ok) {
          T.extra = '<div class="g3-bar br-pick"><span>Trumps:</span>' + STR.map(function (s2, i) { return '<button type="button" class="g3-btn" data-str="' + i + '">' + (i === 4 ? 'No trumps' : s2) + '</button>'; }).join('') +
            '<span>Level:</span><button type="button" class="g3-btn" data-lv="0">Part score (7 tricks)</button><button type="button" class="g3-btn" data-lv="1">Game</button><button type="button" class="g3-btn pri" data-go disabled>Play →</button></div>';
          var pick = { strain: null, game: null };
          T.draw();
          T.onClick = function (e) {
            var a = e.target.closest('[data-str]'), l = e.target.closest('[data-lv]');
            if (a) pick.strain = +a.getAttribute('data-str'); if (l) pick.game = l.getAttribute('data-lv') === '1';
            root.querySelectorAll('[data-str]').forEach(function (x) { x.classList.toggle('pri', +x.getAttribute('data-str') === pick.strain); });
            root.querySelectorAll('[data-lv]').forEach(function (x) { x.classList.toggle('pri', (x.getAttribute('data-lv') === '1') === pick.game); });
            var go = root.querySelector('[data-go]'); if (go) { go.disabled = pick.strain == null || pick.game == null; if (pick.strain != null && pick.game != null) go.textContent = 'Play ' + (pick.game ? GAME[pick.strain] : 1) + STR[pick.strain] + ' →'; }
            if (e.target.closest('[data-go]') && pick.strain != null && pick.game != null) { T.onClick = null; T.extra = ''; ok(pick); }
          };
        });
        T.dummy = -1;
      } else { c = aiContract(h[decl], h[dummy]); }
      trump = c.strain === 4 ? -1 : c.strain;
      var cName = (c.game ? GAME[c.strain] : 1) + STR[c.strain] + ' by ' + T.names[decl].replace(' (South)', '');
      var lead = (decl + 1) % 4, got = [0, 0];
      for (var t = 0; t < 13; t++) {
        T.trick = [];
        for (var k = 0; k < 4; k++) {
          var sI = (lead + k) % 4, legal = k ? follow(T.hands[sI], T.trick[0].c.s) : T.hands[sI].slice(), card;
          var mine = sI === 0 || (weDeclare && sI === 2);
          T.msg = cName + ' · ' + (mine ? (sI === 2 ? 'Play from North (dummy)' : 'Your turn') + (k ? ': follow suit if you can' : ': your lead') : T.names[sI] + ' is playing…') + ' · tricks: us ' + got[0] + ', them ' + got[1];
          if (mine) card = await T.pick(legal, sI === 2);
          else { T.draw(); await wait(520); card = aiCard(sI, legal, T.trick, trump, dummy); }
          if (!root.isConnected) return;
          T.remove(sI, card); T.trick.push({ seat: sI, c: card });
          if (t === 0 && k === 0) T.dummy = dummy;   // dummy goes face up after the opening lead
          T.draw();
        }
        var w = trickWinner(T.trick, trump); got[w % 2]++; T.info = ['', '', '', '']; T.info[decl] = 'declarer'; T.info[dummy] = 'dummy';
        T.msg = cName + ' · ' + (w === 0 ? 'You take' : T.names[w].replace(' (South)', '') + ' takes') + ' the trick · us ' + got[0] + ', them ' + got[1]; T.draw(); await wait(1000); lead = w;
      }
      var side = decl % 2, res = scoreOf(c, got[side]);
      if (res.made) total[side] += res.pts; else total[1 - side] += -res.pts;
      T.trick = []; T.dummy = -1; T.score = 'Us ' + total[0] + ' · Them ' + total[1];
      T.msg = cName + ': ' + (res.made ? 'made with ' + got[side] + ' tricks (+' + res.pts + ' to ' + (side ? 'them' : 'us') + ')' : 'went down ' + (res.need - got[side]) + ' (+' + -res.pts + ' to ' + (side ? 'us' : 'them') + ')') + '.';
      T.extra = '<div class="g3-bar"><button type="button" class="g3-btn pri" data-next>Next deal →</button></div>'; T.draw();
      await new Promise(function (ok) { T.onClick = function (e) { if (e.target.closest('[data-next]')) { T.onClick = null; T.extra = ''; ok(); } }; });
      return deal();
    }
    deal();
  };
})();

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
})();

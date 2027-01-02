// Games with friends (Jan 1): the rules, run on the server so nobody can see another hand or make an illegal move.
// start(g, n, opts) -> state S;  act(S, seat, move) changes S or throws a sentence;  view(S, seat) what that seat may see (-1: not seated);
// bot(S, seat) -> a move.  S.turn: seats to act now.  S.over: null or { win: [seats], why }.  Cards are 0..51: suit = c / 13 (♣♦♥♠), rank = c % 13 (0 = two).
import { mahjong } from './mahjong.mjs';
export const GAMES = {
  chess: { name: 'Chess', min: 2, max: 2 }, go: { name: 'Go', min: 2, max: 2 },
  hearts: { name: 'Hearts', min: 4, max: 4, bots: 1 }, spades: { name: 'Spades', min: 4, max: 4, bots: 1 }, bridge: { name: 'Bridge', min: 4, max: 4, bots: 1 }, poker: { name: 'Poker', min: 2, max: 6, bots: 1 },
  mahjong: { name: 'Mahjong', min: 4, max: 4, bots: 1 },
  sudoku: { name: 'Sudoku race', min: 1, max: 8, race: 1 }, words: { name: 'Word search race', min: 1, max: 8, race: 1 },
};
export const rnd = (n) => { const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const no = (t) => { throw new Error(t); };
const su = (c) => Math.floor(c / 13), rk = (c) => c % 13, deck = () => shuffle(Array.from({ length: 52 }, (_, i) => i));
const byR = (a, b) => rk(a) - rk(b), low = (a) => a.slice().sort(byR)[0], high = (a) => a.slice().sort(byR)[a.length - 1];
const ev = (S, e) => { S.n = (S.n || 0) + 1; (S.ev = S.ev || []).push({ n: S.n, ...e }); if (S.ev.length > 70) S.ev.splice(0, S.ev.length - 70); };
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;

// ---------------------------------------------------------------- chess: seat S.w plays white
const isW = (p) => p && p === p.toUpperCase(), col = (p) => (p ? (isW(p) ? 'w' : 'b') : '');
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8, ix = (r, c) => r * 8 + c;
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], DI = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ST = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function hit(b, sq, by) {
  const r = sq >> 3, c = sq & 7, is = (rr, cc, l) => { if (!on(rr, cc)) return false; const p = b[ix(rr, cc)]; return p && col(p) === by && l.includes(p.toLowerCase()); };
  const pr = by === 'w' ? r + 1 : r - 1; if (is(pr, c - 1, 'p') || is(pr, c + 1, 'p')) return true; for (const [a, d] of KN) if (is(r + a, c + d, 'n')) return true;
  for (const [D, L] of [[DI, 'bq'], [ST, 'rq']]) for (const [a, d] of D) { if (is(r + a, c + d, 'k')) return true; let rr = r + a, cc = c + d; while (on(rr, cc)) { if (b[ix(rr, cc)]) { if (is(rr, cc, L)) return true; break; } rr += a; cc += d; } }
  return false;
}
function pseudo(s) {
  const b = s.b, me = s.t, op = me === 'w' ? 'b' : 'w', out = [], add = (f, t, x) => out.push({ f, t, ...x });
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || col(p) !== me) continue; const l = p.toLowerCase(), r = i >> 3, c = i & 7;
    if (l === 'p') {
      const d = me === 'w' ? -1 : 1, last = me === 'w' ? 0 : 7, go = (t, x) => { if (r + d === last) for (const pr of 'qrbn') add(i, t, { ...x, pr }); else add(i, t, x); };
      if (on(r + d, c) && !b[ix(r + d, c)]) { go(ix(r + d, c)); if (r === (me === 'w' ? 6 : 1) && !b[ix(r + 2 * d, c)]) add(i, ix(r + 2 * d, c), { dbl: 1 }); }
      for (const k of [-1, 1]) if (on(r + d, c + k)) { const t = ix(r + d, c + k); if (b[t] && col(b[t]) === op) go(t); else if (t === s.ep) add(i, t, { ep: 1 }); }
    } else if (l === 'n' || l === 'k') {
      for (const [a, d] of l === 'n' ? KN : [...DI, ...ST]) if (on(r + a, c + d)) { const t = ix(r + a, c + d); if (!b[t] || col(b[t]) === op) add(i, t); }
      if (l === 'k') { const w = me === 'w' ? 7 : 0, K = me === 'w' ? 'K' : 'k', Q = me === 'w' ? 'Q' : 'q', R = me === 'w' ? 'R' : 'r'; if (i === ix(w, 4) && !hit(b, i, op)) {
        if (s.c[K] && !b[ix(w, 5)] && !b[ix(w, 6)] && b[ix(w, 7)] === R && !hit(b, ix(w, 5), op) && !hit(b, ix(w, 6), op)) add(i, ix(w, 6), { cs: 'k' });
        if (s.c[Q] && !b[ix(w, 3)] && !b[ix(w, 2)] && !b[ix(w, 1)] && b[ix(w, 0)] === R && !hit(b, ix(w, 3), op) && !hit(b, ix(w, 2), op)) add(i, ix(w, 2), { cs: 'q' });
      } }
    } else for (const [a, d] of l === 'b' ? DI : l === 'r' ? ST : [...DI, ...ST]) { let rr = r + a, cc = c + d; while (on(rr, cc)) { const t = ix(rr, cc); if (b[t]) { if (col(b[t]) === op) add(i, t); break; } add(i, t); rr += a; cc += d; } }
  }
  return out;
}
function make(s, m) {
  const b = s.b.slice(), p = b[m.f], me = s.t, l = p.toLowerCase(); let cap = b[m.t]; const c = { ...s.c }, w = me === 'w' ? 7 : 0;
  b[m.t] = m.pr ? (me === 'w' ? m.pr.toUpperCase() : m.pr) : p; b[m.f] = ''; if (m.ep) { const q = m.t + (me === 'w' ? 8 : -8); cap = b[q]; b[q] = ''; }
  if (m.cs === 'k') { b[ix(w, 5)] = b[ix(w, 7)]; b[ix(w, 7)] = ''; } if (m.cs === 'q') { b[ix(w, 3)] = b[ix(w, 0)]; b[ix(w, 0)] = ''; }
  if (l === 'k') { if (me === 'w') c.K = c.Q = 0; else c.k = c.q = 0; } for (const [q, k] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === q || m.t === q) c[k] = 0;
  return { b, t: me === 'w' ? 'b' : 'w', c, ep: m.dbl ? (m.f + m.t) >> 1 : -1, half: l === 'p' || cap ? 0 : s.half + 1, cap };
}
export function legal(s) { const me = s.t, op = me === 'w' ? 'b' : 'w', K = me === 'w' ? 'K' : 'k'; return pseudo(s).filter((m) => { const n = make(s, m); return !hit(n.b, n.b.indexOf(K), op); }); }
const pos = (s) => s.b.map((x) => x || '.').join('') + s.t + s.c.K + s.c.Q + s.c.k + s.c.q + (legal(s).some((m) => m.ep) ? s.ep : '');
const sq = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const chess = {
  start(S, n, o) { Object.assign(S, { b: [...'rnbqkbnrpppppppp', ...Array(32).fill(''), ...'PPPPPPPPRNBQKBNR'], t: 'w', c: { K: 1, Q: 1, k: 1, q: 1 }, ep: -1, half: 0, seen: {}, log: [], w: o.w ?? rnd(2), draw: -1, lastm: null }); S.seen[pos(S)] = 1; S.turn = [S.w]; },
  act(S, seat, m) {
    if (m.a === 'resign') { S.over = { win: [1 - seat], why: 'resign' }; return; }
    if (m.a === 'draw') { if (S.draw === 1 - seat) S.over = { win: [], why: 'agreed' }; else S.draw = seat; return; } if (m.a === 'nodraw') { if (S.draw === 1 - seat) S.draw = -1; return; }
    if (S.turn[0] !== seat) no('It isn’t your turn.'); const L = legal(S), x = L.find((q) => q.f === m.f && q.t === m.t && (q.pr || '') === (m.pr || '')); if (!x) no('That move isn’t allowed.');
    const p = S.b[x.f], P = p.toUpperCase(), n = make(S, x), twin = L.filter((q) => q !== x && q.t === x.t && q.f !== x.f && S.b[q.f] === p);
    let t = x.cs ? (x.cs === 'k' ? 'O-O' : 'O-O-O') : (P === 'P' ? (n.cap ? sq(x.f)[0] : '') : P + (twin.length ? (twin.some((q) => (q.f & 7) === (x.f & 7)) ? sq(x.f) : sq(x.f)[0]) : '')) + (n.cap ? 'x' : '') + sq(x.t) + (x.pr ? '=' + x.pr.toUpperCase() : '');
    Object.assign(S, { b: n.b, t: n.t, c: n.c, ep: n.ep, half: n.half, lastm: [x.f, x.t] }); if (S.draw === 1 - seat) S.draw = -1; if (!S.half) S.seen = {};
    const k = pos(S); S.seen[k] = (S.seen[k] || 0) + 1; const L2 = legal(S), chk = hit(S.b, S.b.indexOf(S.t === 'w' ? 'K' : 'k'), S.t === 'w' ? 'b' : 'w'); S.chk = chk ? 1 : 0; t += !L2.length && chk ? '#' : chk ? '+' : ''; S.log.push(t); S.turn = [1 - seat];
    const men = S.b.filter((q) => q && !/k/i.test(q)).map((q) => q.toLowerCase()).join('');
    if (!L2.length) S.over = chk ? { win: [seat], why: 'mate' } : { win: [], why: 'stalemate' }; else if (/^[bn]?$/.test(men)) S.over = { win: [], why: 'material' }; else if (S.seen[k] >= 3) S.over = { win: [], why: 'repeat' }; else if (S.half >= 100) S.over = { win: [], why: 'fifty' };
  },
  view(S, seat) { return { b: S.b, t: S.t, w: S.w, chk: S.chk, lastm: S.lastm, log: S.log, draw: S.draw, legal: !S.over && S.turn[0] === seat ? legal(S).map((m) => [m.f, m.t, m.pr || '']) : [] }; },
};

// ---------------------------------------------------------------- go: 1 black, 2 white. Area scoring, positional superko
const near = (N, i) => { const r = Math.floor(i / N), c = i % N, o = []; if (r) o.push(i - N); if (r < N - 1) o.push(i + N); if (c) o.push(i - 1); if (c < N - 1) o.push(i + 1); return o; };
const grp = (N, b, i) => { const k = b[i], seen = new Set([i]), st = [i], g = []; const libs = new Set(); while (st.length) { const x = st.pop(); g.push(x); for (const y of near(N, x)) if (!b[y]) libs.add(y); else if (b[y] === k && !seen.has(y)) { seen.add(y); st.push(y); } } return { g, libs: libs.size }; };
const put = (N, b, i, k) => { if (b[i]) return null; const n = b.slice(); let cap = 0; n[i] = k; for (const y of near(N, i)) if (n[y] === 3 - k) { const q = grp(N, n, y); if (!q.libs) { q.g.forEach((z) => { n[z] = 0; }); cap += q.g.length; } } return grp(N, n, i).libs ? { b: n, cap } : null; };
export function area(N, b) { const a = [0, 0, 0], own = b.slice(), seen = new Set(); for (let i = 0; i < N * N; i++) { if (b[i]) { a[b[i]]++; continue; } if (seen.has(i)) continue; const st = [i], reg = [], bd = new Set(); seen.add(i); while (st.length) { const x = st.pop(); reg.push(x); for (const y of near(N, x)) if (b[y]) bd.add(b[y]); else if (!seen.has(y)) { seen.add(y); st.push(y); } } if (bd.size === 1) { const k = [...bd][0]; a[k] += reg.length; reg.forEach((x) => { own[x] = k; }); } } return { black: a[1], white: a[2], own }; }
const go = {
  start(S, n, o) { const N = [9, 13].includes(o.size) ? o.size : 9; Object.assign(S, { N, b: Array(N * N).fill(0), k: 1, B: o.w ?? rnd(2), komi: 6.5, caps: [0, 0, 0], pass: 0, last: -1, moves: 0, hist: [] }); S.hist.push(S.b.join('')); S.turn = [S.B]; },
  act(S, seat, m) {
    if (m.a === 'resign') { S.over = { win: [1 - seat], why: 'resign' }; return; } if (S.turn[0] !== seat) no('It isn’t your turn.');
    if (m.a === 'pass') { S.pass++; S.last = -1; } else { if (!int(m.i, 0, S.N * S.N - 1)) no('That spot isn’t on the board.'); const r = put(S.N, S.b, m.i, S.k); if (!r) no(S.b[m.i] ? 'There’s already a stone there.' : 'That stone would have no room to breathe.'); const h = r.b.join(''); if (S.hist.includes(h)) no('That would repeat an earlier position. Play somewhere else first.'); S.b = r.b; S.caps[S.k] += r.cap; S.pass = 0; S.last = m.i; S.hist.push(h); if (S.hist.length > 400) S.hist.shift(); }
    S.moves++; S.k = 3 - S.k; S.turn = [1 - seat]; if (S.pass >= 2 || S.moves > 600) { const s = area(S.N, S.b), w = s.white + S.komi; S.turn = []; S.over = { win: [s.black > w ? S.B : 1 - S.B], why: 'count' }; }
  },
  view(S) { const s = area(S.N, S.b); return { N: S.N, b: S.b, k: S.k, B: S.B, komi: S.komi, caps: S.caps, pass: S.pass, last: S.last, black: s.black, white: s.white, own: S.over ? s.own : null }; },
};

// ---------------------------------------------------------------- trick games
const wins = (T, tr) => { let b = T[0]; for (const p of T) if ((su(p.c) === tr && su(b.c) !== tr) || (su(p.c) === su(b.c) && rk(p.c) > rk(b.c))) b = p; return b.s; };
const follow = (h, led) => { const f = h.filter((c) => su(c) === led); return f.length ? f : h.slice(); };
const ORD = [3, 2, 0, 1], sort = (h) => h.sort((a, b) => ORD.indexOf(su(a)) - ORD.indexOf(su(b)) || rk(b) - rk(a));   // colors alternate
const deal = () => { const d = deck(); return [0, 1, 2, 3].map((i) => sort(d.slice(i * 13, i * 13 + 13))); };
const drop = (h, c) => { h.splice(h.indexOf(c), 1); };
const QS = 3 * 13 + 10, C2 = 0, pts = (cs) => cs.reduce((n, c) => n + (su(c) === 2 ? 1 : c === QS ? 13 : 0), 0);
// one card onto the table; true when the trick is complete (the winner leads next)
function lay(S, hand, c, tr) { drop(S.h[hand], c); S.tk.push({ s: hand, c }); ev(S, { e: 'c', s: hand, c }); if (S.tk.length < 4) { S.at = (hand + 1) % 4; return false; } const w = wins(S.tk, tr); S.won = S.tk.slice(); S.w = w; ev(S, { e: 'w', s: w }); S.tk = []; S.at = w; return true; }

const hearts = {
  start(S, n, o) { Object.assign(S, { tot: [0, 0, 0, 0], no: 0, goal: o.goal === 50 ? 50 : 100 }); hearts.hand(S); },
  hand(S) { Object.assign(S, { h: deal(), tk: [], got: [[], [], [], []], brk: 0, t: 0, res: null, give: [null, null, null, null], dir: S.no % 4 }); ev(S, { e: 'd' }); if (S.dir === 3) hearts.go(S); else { S.ph = 'pass'; S.turn = [0, 1, 2, 3]; } },
  go(S) { S.ph = 'play'; S.at = S.h.findIndex((h) => h.includes(C2)); S.turn = [S.at]; },
  can(S) { const h = S.h[S.at]; if (!S.tk.length) { if (!S.t) return [C2]; const x = S.brk ? h : h.filter((c) => su(c) !== 2); return x.length ? x : h.slice(); } const x = follow(h, su(S.tk[0].c)); if (!S.t && su(x[0]) !== su(S.tk[0].c)) { const k = x.filter((c) => su(c) !== 2 && c !== QS); if (k.length) return k; } return x; },
  act(S, s, m) {
    if (S.ph === 'pass') { if (S.give[s]) no('You’ve already passed your cards.'); const g = m.cards; if (!Array.isArray(g) || g.length !== 3 || new Set(g).size !== 3 || !g.every((c) => S.h[s].includes(c))) no('Pick 3 cards to pass.'); S.give[s] = g; S.turn = S.turn.filter((x) => x !== s); if (S.turn.length) return; const by = [1, 3, 2][S.dir]; S.give.forEach((g2, i) => g2.forEach((c) => drop(S.h[i], c))); S.recv = []; S.give.forEach((g2, i) => { const t = (i + by) % 4; S.h[t] = sort(S.h[t].concat(g2)); S.recv[t] = g2; }); ev(S, { e: 'p' }); return hearts.go(S); }
    if (S.ph === 'done') { hearts.hand(S); return; } if (S.at !== s) no('It isn’t your turn.'); if (!hearts.can(S).includes(m.c)) no('You can’t play that card now.'); if (su(m.c) === 2) S.brk = 1; if (m.c === QS) S.q = S.no + 1;
    if (lay(S, s, m.c, -1)) { S.got[S.w].push(...S.won.map((p) => p.c)); if (++S.t === 13) { let p = S.got.map(pts); const moon = p.indexOf(26); if (moon >= 0) p = p.map((x, i) => (i === moon ? 0 : 26)); S.tot = S.tot.map((x, i) => x + p[i]); S.res = { p, moon }; S.no++; S.ph = 'done'; S.turn = []; if (Math.max(...S.tot) >= S.goal) { const lo = Math.min(...S.tot); S.over = { win: [0, 1, 2, 3].filter((i) => S.tot[i] === lo), why: 'score' }; } return; } } S.turn = [S.at];
  },
  view(S, s) { return { ph: S.ph, h: S.h[s] || [], left: S.h.map((h) => h.length), tk: S.tk, won: S.won || null, w: S.w, pts: S.got.map(pts), tot: S.tot, goal: S.goal, dir: S.dir, gave: S.give.map((g) => !!g), recv: S.recv && S.recv[s], brk: S.brk, res: S.res, can: S.ph === 'play' && S.at === s ? hearts.can(S) : [], ev: S.ev }; },
  bot(S, s) {
    if (S.ph === 'pass') { const h = S.h[s], sp = h.filter((c) => su(c) === 3).length, w = (c) => (su(c) === 3 && rk(c) >= 10 && sp < 5 ? 100 + rk(c) : su(c) === 2 ? 50 + rk(c) : rk(c) + (h.filter((x) => su(x) === su(c)).length <= 2 ? 8 : 0)); return { cards: h.slice().sort((a, b) => w(b) - w(a)).slice(0, 3) }; }
    const L = hearts.can(S), T = S.tk, q = S.q === S.no + 1; if (!T.length) { let o = L.filter((c) => !(su(c) === 3 && rk(c) >= 10 && !q)); if (!o.length) o = L; const nh = o.filter((c) => su(c) !== 2); return { c: low(nh.length ? nh : o) }; }
    const led = su(T[0].c), win = Math.max(...T.filter((p) => su(p.c) === led).map((p) => rk(p.c))); if (su(L[0]) === led) { if (L.includes(QS) && led === 3 && win > 10) return { c: QS }; const u = L.filter((c) => rk(c) < win); if (u.length) { const nq = u.filter((c) => c !== QS); return { c: high(nq.length ? nq : u) }; } const nq = L.filter((c) => c !== QS); if (T.length === 3 && !pts(T.map((p) => p.c)) && nq.length) return { c: high(nq) }; return { c: low(nq.length ? nq : L) }; }
    if (L.includes(QS)) return { c: QS }; const bs = L.filter((c) => su(c) === 3 && rk(c) > 10); if (bs.length && !q) return { c: high(bs) }; const hs = L.filter((c) => su(c) === 2); return { c: high(hs.length ? hs : L) };
  },
};
const has = (h, s, r) => h.includes(s * 13 + r);
const spades = {   // seats 0 and 2 against 1 and 3
  start(S, n, o) { Object.assign(S, { team: [0, 0], bags: [0, 0], dl: rnd(4), goal: o.goal === 250 ? 250 : 500 }); spades.hand(S); },
  hand(S) { S.dl = (S.dl + 1) % 4; Object.assign(S, { h: deal(), tk: [], bid: [null, null, null, null], got: [0, 0, 0, 0], brk: 0, t: 0, res: null, ph: 'bid', at: (S.dl + 1) % 4 }); ev(S, { e: 'd' }); S.turn = [S.at]; },
  can(S) { const h = S.h[S.at]; if (S.tk.length) return follow(h, su(S.tk[0].c)); const x = S.brk ? h : h.filter((c) => su(c) !== 3); return x.length ? x : h.slice(); },
  act(S, s, m) {
    if (S.ph === 'done') { spades.hand(S); return; } if (S.at !== s) no('It isn’t your turn.');
    if (S.ph === 'bid') { if (!int(m.bid, 0, 13)) no('Bid from 0 to 13.'); S.bid[s] = m.bid; ev(S, { e: 'b', s, b: m.bid }); S.at = (s + 1) % 4; if (S.bid.every((b) => b !== null)) S.ph = 'play'; S.turn = [S.at]; return; }
    if (!spades.can(S).includes(m.c)) no('You can’t play that card now.'); if (su(m.c) === 3) S.brk = 1;
    if (lay(S, s, m.c, 3)) { S.got[S.w]++; if (++S.t === 13) {
      S.res = [0, 1].map((t) => { let sc = 0, con = 0, tr = 0; const nil = []; for (const p of [t, t + 2]) if (S.bid[p] === 0) { const ok = S.got[p] === 0; sc += ok ? 100 : -100; nil.push([p, ok]); S.bags[t] += S.got[p]; } else { con += S.bid[p]; tr += S.got[p]; } if (con) { if (tr >= con) { sc += con * 10 + tr - con; S.bags[t] += tr - con; } else sc -= con * 10; } let pen = 0; while (S.bags[t] >= 10) { S.bags[t] -= 10; sc -= 100; pen++; } S.team[t] += sc; return { con, tr, sc, nil, pen }; });
      S.ph = 'done'; S.turn = []; const [a, b] = S.team; if ((Math.max(a, b) >= S.goal || Math.min(a, b) <= -200) && a !== b) S.over = { win: a > b ? [0, 2] : [1, 3], why: 'score' }; return; } } S.turn = [S.at];
  },
  view(S, s) { return { ph: S.ph, h: S.h[s] || [], left: S.h.map((h) => h.length), tk: S.tk, won: S.won || null, w: S.w, bid: S.bid, got: S.got, team: S.team, bags: S.bags, goal: S.goal, dl: S.dl, brk: S.brk, res: S.res, can: S.ph === 'play' && S.at === s ? spades.can(S) : [], ev: S.ev }; },
  bot(S, s) {
    const h = S.h[s]; if (S.ph === 'bid') { let n = 0; for (const u of [0, 1, 2]) { const L = h.filter((c) => su(c) === u).length; if (has(h, u, 12)) n += 1; if (has(h, u, 11) && L >= 2) n += L >= 6 ? 0.5 : 0.8; if (has(h, u, 10) && L >= 3 && L <= 4) n += 0.3; if (L <= 1) n += 0.4; } const sp = h.filter((c) => su(c) === 3); for (const c of sp) n += rk(c) >= 11 ? 1 : rk(c) === 10 && sp.length >= 3 ? 0.8 : rk(c) === 9 && sp.length >= 4 ? 0.5 : 0; if (sp.length > 3) n += (sp.length - 3) * 0.8; const b = Math.round(n); return { bid: b === 0 && !sp.some((c) => rk(c) >= 9) ? 0 : Math.max(1, Math.min(13, b)) }; }
    const L = spades.can(S), T = S.tk, pa = (s + 2) % 4, nil = S.bid[s] === 0, need = nil ? -1 : S.bid[s] + S.bid[pa] - S.got[s] - S.got[pa];
    if (!T.length) { if (nil) return { c: low(L) }; const ac = L.filter((c) => rk(c) === 12 && su(c) !== 3); if (ac.length) return { c: ac[0] }; const sd = L.filter((c) => su(c) !== 3); return { c: sd.length ? low(sd) : need > 0 ? high(L) : low(L) }; }
    const ws = wins(T, 3), wc = T.find((p) => p.s === ws).c, beats = (c) => (su(c) === 3 && su(wc) !== 3) || (su(c) === su(wc) && rk(c) > rk(wc)); if (nil) { const u = L.filter((c) => !beats(c)); return { c: u.length ? high(u) : low(L) }; }
    const W = L.filter(beats); if ((ws === pa && (T.length === 3 || rk(wc) >= 11)) || need <= 0 || !W.length) { const o = L.filter((c) => su(c) !== 3); return { c: low(o.length && su(L[0]) !== su(T[0].c) ? o : L) }; } return { c: low(W) };
  },
};
const hcp = (h) => h.reduce((n, c) => n + Math.max(0, rk(c) - 8), 0), GM = [5, 5, 4, 4, 3];
const bridge = {   // Mini Bridge: the side with more high-card points declares; partner's hand is the dummy, played by the declarer
  start(S, n, o) { Object.assign(S, { team: [0, 0], no: 0, deals: [4, 8].includes(o.deals) ? o.deals : 4 }); bridge.hand(S); },
  hand(S) { let h, a, b; do { h = deal(); a = hcp(h[0]) + hcp(h[2]); b = hcp(h[1]) + hcp(h[3]); } while (a === b); const t = a > b ? 0 : 1, d = hcp(h[t]) >= hcp(h[t + 2]) ? t : t + 2; Object.assign(S, { h, hp: h.map(hcp), tk: [], got: [0, 0], t: 0, res: null, ph: 'pick', de: d, du: (d + 2) % 4, con: null, open: 0, at: d }); ev(S, { e: 'd' }); S.turn = [d]; },
  who: (S) => (S.at === S.du ? S.de : S.at),
  can: (S) => (S.tk.length ? follow(S.h[S.at], su(S.tk[0].c)) : S.h[S.at].slice()),
  act(S, s, m) {
    if (S.ph === 'done') { bridge.hand(S); return; } if (bridge.who(S) !== s) no('It isn’t your turn.');
    if (S.ph === 'pick') { if (!int(m.st, 0, 4)) no('Choose trumps.'); const gm = !!m.game; S.con = { st: m.st, game: gm, lv: gm ? GM[m.st] : 1 }; S.ph = 'play'; S.at = (S.de + 1) % 4; ev(S, { e: 'k' }); S.turn = [bridge.who(S)]; return; }
    if (!bridge.can(S).includes(m.c)) no('You can’t play that card now.'); const tr = S.con.st === 4 ? -1 : S.con.st, full = lay(S, S.at, m.c, tr); S.open = 1;
    if (full) { S.got[S.w % 2]++; if (++S.t === 13) { const t = S.de % 2, { st, lv } = S.con, need = lv + 6, k = S.got[t], per = st >= 2 ? 30 : 20; let p; if (k < need) { p = 50 * (need - k); S.team[1 - t] += p; } else { const base = st === 4 ? 40 + 30 * (lv - 1) : per * lv; p = base + (k - need) * per + (base >= 100 ? 300 : 50); S.team[t] += p; } S.res = { made: k >= need, p, need, k }; S.no++; S.ph = 'done'; S.turn = []; if (S.no >= S.deals && S.team[0] !== S.team[1]) S.over = { win: S.team[0] > S.team[1] ? [0, 2] : [1, 3], why: 'score' }; return; } } S.turn = [bridge.who(S)];
  },
  view(S, s) { const me = s >= 0 && bridge.who(S) === s, dum = S.open || (S.ph === 'pick' && s === S.de) ? S.h[S.du] : null; return { ph: S.ph, h: S.h[s] || [], left: S.h.map((h) => h.length), tk: S.tk, won: S.won || null, w: S.w, de: S.de, du: S.du, dum, con: S.con, got: S.got, team: S.team, no: S.no, deals: S.deals, hp: S.hp.map((p, i) => (i === s || (dum && i === S.du) ? p : null)), side: [S.hp[0] + S.hp[2], S.hp[1] + S.hp[3]], at: S.at, res: S.res, can: S.ph === 'play' && me ? bridge.can(S) : [], ev: S.ev }; },
  bot(S, s) {
    if (S.ph === 'pick') { const all = S.h[S.de].concat(S.h[S.du]), f = [0, 1, 2, 3].map((u) => all.filter((c) => su(c) === u).length), p = hcp(all), st = f[3] >= 8 || f[2] >= 8 ? (f[3] >= f[2] ? 3 : 2) : Math.min(...f) >= 3 ? 4 : f.indexOf(Math.max(...f)); return { st, game: st >= 2 ? p >= 25 : p >= 28 }; }
    const L = bridge.can(S), T = S.tk, me = S.at, tr = S.con.st === 4 ? -1 : S.con.st; if (!T.length) { const by = [0, 1, 2, 3].map((u) => L.filter((c) => su(c) === u)), ak = by.find((x, u) => x.includes(u * 13 + 12) && x.includes(u * 13 + 11)); if (ak) return { c: high(ak) }; const q = by.filter((x, u) => x.length && u !== tr).sort((a, b) => b.length - a.length)[0] || L; return { c: q.length >= 4 ? q.slice().sort(byR).reverse()[3] : high(q) }; }
    const ws = wins(T, tr), wc = T.find((p) => p.s === ws).c, W = L.filter((c) => (su(c) === tr && su(wc) !== tr) || (su(c) === su(wc) && rk(c) > rk(wc))); if ((ws === (me + 2) % 4 && (T.length === 3 || rk(wc) >= 11)) || !W.length) { const o = L.filter((c) => su(c) !== tr); return { c: low(o.length && su(L[0]) !== su(T[0].c) ? o : L) }; } if (T.length === 1 && su(L[0]) === su(T[0].c) && rk(wc) < 10 && rnd(5) < 3) return { c: low(L) }; return { c: low(W) };
  },
};

// ---------------------------------------------------------------- poker: no-limit Texas hold'em with play chips
export function hand5(cs) { const r = cs.map((c) => rk(c) + 2).sort((a, b) => b - a), fl = cs.every((c) => su(c) === su(cs[0])), u = [...new Set(r)]; let st = 0; if (u.length === 5) { if (u[0] - u[4] === 4) st = u[0]; else if (u[0] === 14 && u[1] === 5) st = 5; } const n = {}; r.forEach((x) => { n[x] = (n[x] || 0) + 1; }); const g = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || b - a), h = g.map((x) => n[x]); return st && fl ? [8, st] : h[0] === 4 ? [7, ...g] : h[0] === 3 && h[1] === 2 ? [6, ...g] : fl ? [5, ...r] : st ? [4, st] : h[0] === 3 ? [3, ...g] : h[0] === 2 && h[1] === 2 ? [2, ...g] : h[0] === 2 ? [1, ...g] : [0, ...r]; }
export const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
export function best7(cs) { let b = null; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const h = hand5(cs.filter((_, k) => k !== i && k !== j)); if (!b || cmp(h, b) > 0) b = h; } return b; }
const HN = ['high card', 'a pair', 'two pair', 'three of a kind', 'a straight', 'a flush', 'a full house', 'four of a kind', 'a straight flush'];
const poker = {
  start(S, n) { Object.assign(S, { P: Array.from({ length: n }, () => ({ ch: 1000 })), bt: rnd(n), no: 0 }); poker.hand(S); },
  next: (S, i, f) => { for (let k = 1; k <= S.P.length; k++) { const j = (i + k) % S.P.length; if (f(S.P[j])) return j; } return -1; },
  hand(S) {
    const P = S.P; S.no++; S.sb = 10 * 2 ** Math.min(5, Math.floor((S.no - 1) / 10)); S.bb = S.sb * 2; for (const p of P) Object.assign(p, { in: p.ch > 0, fold: p.ch <= 0, bet: 0, put: 0, hole: null, did: '', acted: 0, val: null, show: 0 });
    const L = (p) => p.in, two = P.filter(L).length === 2; S.bt = poker.next(S, S.bt, L); const a = two ? S.bt : poker.next(S, S.bt, L), b = poker.next(S, a, L), d = deck(); for (const [i, v, t] of [[a, S.sb, 'Small blind'], [b, S.bb, 'Big blind']]) { const p = P[i], x = Math.min(v, p.ch); p.ch -= x; p.bet = p.put = x; p.did = t; } for (const p of P) if (p.in) p.hole = [d.pop(), d.pop()];
    Object.assign(S, { d, bd: [], st: 0, mr: S.bb, ph: 'bet', res: null, cur: S.bb }); ev(S, { e: 'd' }); poker.move(S, b);
  },
  live: (S) => S.P.filter((p) => p.in && !p.fold),
  move(S, from) {
    for (;;) {
      const V = poker.live(S); if (V.length < 2) return poker.end(S); const i = poker.next(S, from, (p) => p.in && !p.fold && p.ch > 0 && (!p.acted || p.bet < S.cur)), can = V.filter((p) => p.ch > 0);
      if (i >= 0 && !(can.length === 1 && S.P[i].bet >= S.cur)) { S.at = i; S.turn = [i]; return; }
      if (S.st === 3) return poker.end(S); for (const p of S.P) { p.bet = 0; p.acted = 0; if (p.in && !p.fold && p.ch > 0) p.did = ''; } S.cur = 0; S.mr = S.bb; S.st++; S.d.pop(); for (let k = 0; k < (S.st === 1 ? 3 : 1); k++) S.bd.push(S.d.pop()); ev(S, { e: 's', k: S.st }); from = S.bt;
    }
  },
  act(S, s, m) {
    if (S.ph === 'done') { poker.hand(S); return; } if (S.at !== s || !S.turn.length) no('It isn’t your turn.'); const p = S.P[s], call = Math.min(S.cur - p.bet, p.ch), pay = (x) => { p.ch -= x; p.bet += x; p.put += x; };
    if (m.a === 'fold') { p.fold = true; p.did = 'Fold'; } else if (m.a === 'call') { pay(call); p.did = call ? (p.ch ? 'Call ' + call : 'All in') : 'Check'; }
    else if (m.a === 'to') { const max = p.bet + p.ch, to = m.n; if (!int(to, 1, max) || to <= S.cur) no('That raise isn’t allowed.'); if (to < S.cur + S.mr && to !== max) no('Raise to at least ' + Math.min(max, S.cur + S.mr) + '.'); const by = to - S.cur, was = S.cur; pay(to - p.bet); S.cur = to; if (by >= S.mr) S.mr = by; p.did = p.ch ? (was ? 'Raise to ' : 'Bet ') + to : 'All in'; for (const q of S.P) if (q !== p) q.acted = by >= 0 ? 0 : q.acted; } else no('Choose fold, call or raise.');
    p.acted = 1; ev(S, { e: 'a', s, t: p.did }); poker.move(S, s);
  },
  end(S) {
    const P = S.P, V = poker.live(S), L = []; if (V.length === 1) { const t = P.reduce((n, p) => n + p.put, 0); V[0].ch += t; L.push({ w: [P.indexOf(V[0])], n: t, how: '' }); }
    else { for (const p of V) { p.val = best7(p.hole.concat(S.bd)); p.show = 1; } let prev = 0; for (const lv of [...new Set(P.filter((p) => p.put).map((p) => p.put))].sort((a, b) => a - b)) { const part = P.reduce((n, p) => n + Math.max(0, Math.min(p.put, lv) - prev), 0), el = V.filter((p) => p.put >= lv); prev = lv; if (!part) continue; if (!el.length) { const q = L[L.length - 1]; if (q) { q.n += part; P[q.w[0]].ch += part; } continue; } let top = el[0].val; for (const p of el) if (cmp(p.val, top) > 0) top = p.val; const W = el.filter((p) => !cmp(p.val, top)); W.forEach((p, i) => { p.ch += Math.floor(part / W.length) + (i < part % W.length ? 1 : 0); }); const w = W.map((p) => P.indexOf(p)), how = HN[top[0]], same = L.find((x) => x.w.join() === w.join()); if (same) same.n += part; else L.push({ w, n: part, how: el.length === 1 ? '' : how }); } }
    for (const p of P) p.bet = 0; S.res = L; S.ph = 'done'; S.turn = []; ev(S, { e: 'w' }); const left = P.filter((p) => p.ch > 0); if (left.length === 1) S.over = { win: [P.indexOf(left[0])], why: 'chips' };
  },
  view(S, s) { const p = S.P[s], my = p && S.ph === 'bet' && S.at === s && S.turn.length, max = p ? p.bet + p.ch : 0; return { ph: S.ph, st: S.st, bd: S.bd, pot: S.P.reduce((n, q) => n + q.put, 0), sb: S.sb, bb: S.bb, no: S.no, bt: S.bt, at: S.at, cur: S.cur, res: S.res, P: S.P.map((q, i) => ({ ch: q.ch, in: q.in, fold: q.fold, bet: q.bet, did: q.did, hole: q.hole && (i === s || q.show) ? q.hole : q.hole && !q.fold ? [-1, -1] : null, val: q.show && q.val ? HN[q.val[0]] : null })), me: my ? { call: Math.min(S.cur - p.bet, p.ch), min: Math.min(max, S.cur + S.mr), max } : null, have: p && p.hole && !p.fold && S.bd.length >= 3 ? HN[best7x(p.hole.concat(S.bd))[0]] : null, ev: S.ev }; },
  bot(S, s) {
    const p = S.P[s], call = Math.min(S.cur - p.bet, p.ch), opp = Math.max(1, poker.live(S).length - 1), pot = S.P.reduce((n, q) => n + q.put, 0), used = new Set(p.hole.concat(S.bd)), rest = Array.from({ length: 52 }, (_, i) => i).filter((c) => !used.has(c)); let win = 0; const N = 60;
    for (let k = 0; k < N; k++) { const d = rest.slice(), take = () => { const i = Math.floor(Math.random() * d.length), c = d[i]; d[i] = d[d.length - 1]; d.pop(); return c; }, b = S.bd.slice(); while (b.length < 5) b.push(take()); const me = best7(p.hole.concat(b)); let ok = 1; for (let o = 0; o < opp && ok; o++) { const c = cmp(best7([take(), take()].concat(b)), me); if (c > 0) ok = 0; } win += ok; }
    const eq = win / N, fair = 1 / (opp + 1), r = Math.random(), max = p.bet + p.ch; if ((eq > fair * 1.9 && r < 0.7) || (r < 0.05 && S.st)) { const to = Math.min(max, S.cur + Math.max(S.mr, Math.round((pot * (0.5 + Math.random() / 2)) / 10) * 10)); if (to > S.cur) return { a: 'to', n: to }; }
    return !call || eq >= (call / (pot + call)) * 1.05 || (eq > fair * 0.8 && call <= S.bb) ? { a: 'call' } : { a: 'fold' };
  },
};
const best7x = (cs) => (cs.length === 5 ? hand5(cs) : cs.length === 6 ? cs.map((_, i) => hand5(cs.filter((__, k) => k !== i))).sort(cmp).pop() : best7(cs));

// ---------------------------------------------------------------- races: everyone gets the same puzzle; the clock starts when you do
const BIT = (v) => 1 << (v - 1);
function solve(g, cap) {   // counts answers up to cap; g is changed only when it returns with one found and cap 1
  const R = Array(9).fill(0), C = Array(9).fill(0), B = Array(9).fill(0), E = []; for (let i = 0; i < 81; i++) { const r = Math.floor(i / 9), c = i % 9, b = Math.floor(r / 3) * 3 + Math.floor(c / 3); if (g[i]) { R[r] |= BIT(g[i]); C[c] |= BIT(g[i]); B[b] |= BIT(g[i]); } else E.push([i, r, c, b]); } let n = 0, steps = 0;
  const go2 = () => { if (++steps > 60000) { n = cap; return; } let best = -1, bm = 0, bc = 10; for (let k = 0; k < E.length; k++) { const [i, r, c, b] = E[k]; if (g[i]) continue; const m = 511 & ~(R[r] | C[c] | B[b]); let q = 0; for (let x = m; x; x &= x - 1) q++; if (q < bc) { bc = q; best = k; bm = m; if (q < 2) break; } } if (best < 0) { n++; return; } const [i, r, c, b] = E[best], V = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => bm & BIT(v))); for (const v of V) { g[i] = v; R[r] |= BIT(v); C[c] |= BIT(v); B[b] |= BIT(v); go2(); if (n >= cap) { if (cap > 1) g[i] = 0; return; } g[i] = 0; R[r] &= ~BIT(v); C[c] &= ~BIT(v); B[b] &= ~BIT(v); } }; go2(); return n;
}
const race = {
  join(S) { S.st.push(0); S.ms.push(0); S.pr.push(0); S.over = null; },
  begin(S, n) { Object.assign(S, { st: Array(n).fill(0), ms: Array(n).fill(0), pr: Array(n).fill(0), turn: [] }); },
  act(S, s, m, check) { if (m.a === 'go') { if (!S.st[s]) S.st[s] = Date.now(); return; } if (!S.st[s]) no('Press Start first.'); if (S.ms[s]) no('You’ve already finished this one.'); if (m.a === 'p') { S.pr[s] = Math.max(0, Math.min(99, Math.round(+m.n || 0))); return; } if (m.a === 'quit') { S.ms[s] = -1; } else { check(m); S.ms[s] = Math.max(1, Date.now() - S.st[s]); S.pr[s] = 100; } race.fin(S); },
  fin(S) { const d = S.ms.map((x, i) => [x, i]).filter(([x]) => x > 0).sort((a, b) => a[0] - b[0]); if (S.ms.length > 1 && S.ms.every((x) => x)) S.over = { win: d.length ? [d[0][1]] : [], why: 'time' }; },
  view: (S, s) => ({ st: s >= 0 ? S.st[s] : 0, now: Date.now(), ms: S.ms, pr: S.pr, going: S.st.map((x) => !!x) }),
};
const sudoku = {
  start(S, n, o) { const g = Array(81).fill(0); solve(g, 1); const P = g.slice(), goal = { easy: 40, medium: 48, hard: 54 }[o.level] || 40; S.level = ['easy', 'medium', 'hard'].includes(o.level) ? o.level : 'easy'; let out = 0; for (const i of shuffle(Array.from({ length: 81 }, (_, k) => k))) { if (out >= goal) break; const v = P[i]; P[i] = 0; if (solve(P.slice(), 2) === 1) out++; else P[i] = v; } S.p = P.join(''); S.a = g.join(''); race.begin(S, n); },
  join: race.join, act(S, s, m) { race.act(S, s, m, (x) => { if (String(x.grid) !== S.a) no('Not quite: at least one number is wrong.'); }); },
  view: (S, s) => ({ ...race.view(S, s), level: S.level, p: s >= 0 && S.st[s] ? S.p : null, a: s >= 0 && S.ms[s] ? S.a : null }),
};
const THEMES = [['Around town', 'PARK LIBRARY MARKET BAKERY TRAIL SCHOOL PLAZA CAFE GARDEN BRIDGE STATION MUSEUM'], ['Weather', 'RAIN CLOUD THUNDER FROST BREEZE SUNNY STORM DRIZZLE SNOW FOG RAINBOW HUMID'], ['In the kitchen', 'OVEN SPOON WHISK KETTLE LADLE PANTRY TOASTER SKILLET GRATER BLENDER APRON PLATE'], ['Garden', 'TULIP ROSE SHOVEL SEEDS MULCH DAISY HOSE TOMATO BASIL FERN LILY COMPOST'], ['Outdoors', 'HIKE CAMP CANYON RIVER MEADOW SUMMIT FOREST LAKE CREEK VALLEY BOULDER PINE'], ['Neighbors', 'FRIEND PORCH FENCE MAILBOX BLOCK PARTY POTLUCK HELLO WAVE DOG YARD STREET'], ['Sports', 'SOCCER TENNIS GOLF HOCKEY RUGBY BOWLING CYCLING ROWING BOXING SKIING KARATE POLO'], ['Music', 'GUITAR PIANO VIOLIN DRUMS FLUTE TRUMPET CELLO HARP BANJO CHORUS MELODY RHYTHM'], ['Animals', 'RABBIT OTTER FALCON TURTLE COYOTE SQUIRREL HERON BEAVER LIZARD DOLPHIN MOOSE OWL']];
const DIR = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]], wl = 12;
const line = (G, a, b) => { const r = Math.floor(a / wl), c = a % wl, R = Math.floor(b / wl), C = b % wl, dr = Math.sign(R - r), dc = Math.sign(C - c), n = Math.max(Math.abs(R - r), Math.abs(C - c)); if ((R - r) !== dr * n || (C - c) !== dc * n) return ''; let t = ''; for (let k = 0; k <= n; k++) t += G[(r + dr * k) * wl + c + dc * k]; return t; };
const words = {
  start(S, n) { const [t, w] = THEMES[rnd(THEMES.length)], G = Array(wl * wl).fill(''), L = []; for (const x of shuffle(w.split(' ')).sort((a, b) => b.length - a.length)) for (let k = 0; k < 300; k++) { const d = DIR[rnd(8)], r = rnd(wl), c = rnd(wl), e = [r + d[0] * (x.length - 1), c + d[1] * (x.length - 1)]; if (e[0] < 0 || e[1] < 0 || e[0] >= wl || e[1] >= wl) continue; const q = [...x].map((_, i) => (r + d[0] * i) * wl + c + d[1] * i); if (q.some((i, j) => G[i] && G[i] !== x[j])) continue; q.forEach((i, j) => { G[i] = x[j]; }); L.push(x); break; } const A = 'ABCDEFGHIJKLMNOPRSTUVWY'; S.g = G.map((x) => x || A[rnd(A.length)]).join(''); S.w = L.sort(); S.th = t; race.begin(S, n); },
  join: race.join, act(S, s, m) { race.act(S, s, m, (x) => { const f = new Set(); for (const q of Array.isArray(x.found) ? x.found.slice(0, 40) : []) if (Array.isArray(q) && int(q[0], 0, 143) && int(q[1], 0, 143)) { const t = line(S.g, q[0], q[1]), b = [...t].reverse().join(''); if (S.w.includes(t)) f.add(t); if (S.w.includes(b)) f.add(b); } if (f.size < S.w.length) no('There are still words to find.'); }); },
  view: (S, s) => ({ ...race.view(S, s), th: S.th, n: S.w.length, g: s >= 0 && S.st[s] ? S.g : null, w: s >= 0 && S.st[s] ? S.w : null }),
};

const E = { chess, go, hearts, spades, bridge, poker, mahjong, sudoku, words };
export function start(g, n, opts = {}) { const S = { game: g, n: 0, turn: [], over: null }; E[g].start(S, n, opts); return S; }
export function act(S, seat, m) { if (S.over) no('This game is over.'); if (!m || typeof m !== 'object') no('That move isn’t allowed.'); E[S.game].act(S, seat, m); if (S.over) S.turn = []; }
export const view = (S, seat) => ({ turn: S.turn, over: S.over, ...E[S.game].view(S, seat) });
export const bot = (S, seat) => E[S.game].bot(S, seat);
export const join = (S) => E[S.game].join(S);
export const drop1 = (S, seat) => { for (const k of ['st', 'ms', 'pr']) S[k].splice(seat, 1); S.over = null; race.fin(S); };
// computer players move until a person has to
export function run(S, isBot) { for (let k = 0; k < 300 && !S.over && S.turn.length; k++) { const s = S.turn.find(isBot); if (s === undefined) return; act(S, s, bot(S, s)); } }

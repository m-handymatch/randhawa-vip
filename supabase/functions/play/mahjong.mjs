// Mahjong for four (Jan 1): 136 tiles, no flowers, any complete hand may win. Tiles are kinds 0..33: 0-8 characters, 9-17 bamboo, 18-26 dots, 27-30 winds (E S W N), 31-33 dragons (red, green, white).
// Play passes to seat + 1. Moves: { c } discard · { a: 'win' } · { a: 'kong', k } on your turn; { a: 'win' | 'pung' | 'kong' | 'pass' } or { a: 'chow', lo } on someone's discard; { a: 'next' } after a hand.
const rnd = (n) => { const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const no = (t) => { throw new Error(t); }, ALL = Array.from({ length: 34 }, (_, k) => k), cnt = (h) => { const c = Array(34).fill(0); for (const k of h) c[k]++; return c; };
const suit = (k) => (k < 27 ? Math.floor(k / 9) : 3), ORPH = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33], del = (h, k, n = 1) => { while (n--) { const i = h.indexOf(k); if (i < 0) no('You don’t have that tile.'); h.splice(i, 1); } };
const ev = (S, e) => { S.n = (S.n || 0) + 1; (S.ev = S.ev || []).push({ n: S.n, ...e }); if (S.ev.length > 90) S.ev.splice(0, S.ev.length - 90); };

// every way to split counts into `need` sets and a pair: [{ pair, sets: [[type, kind]] }]
function splits(c, need) {
  const out = []; for (let p = 0; p < 34; p++) { if (c[p] < 2) continue; c[p] -= 2; (function go(i, sets) { while (i < 34 && !c[i]) i++; if (i === 34) { if (sets.length === need) out.push({ pair: p, sets: sets.slice() }); return; } if (c[i] >= 3) { c[i] -= 3; sets.push(['p', i]); go(i, sets); sets.pop(); c[i] += 3; } if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push(['c', i]); go(i, sets); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; } })(0, []); c[p] += 2; } return out;
}
const pairs7 = (c) => c.filter((x) => x === 2).length === 7, orphans = (c) => ORPH.every((k) => c[k]) && ORPH.reduce((a, k) => a + c[k], 0) === 14;
export const wins = (h, m) => { if (h.length + m * 3 !== 14) return false; const c = cnt(h); return (m === 0 && (pairs7(c) || orphans(c))) || splits(c, 4 - m).length > 0; };
const PTS = [1, 2, 4, 8, 16, 24, 32, 48, 64];
export function score(h, meld, self, seatW, roundW) {   // the best-paying reading of a winning hand
  const c = cnt(h), all = cnt(h), W = ['East', 'South', 'West', 'North']; for (const x of meld) { if (x.t === 'c') { all[x.k]++; all[x.k + 1]++; all[x.k + 2]++; } else all[x.k] += 3; }
  const su = new Set(ALL.filter((k) => all[k] && k < 27).map(suit)), hon = ALL.some((k) => k > 26 && all[k]), base = []; if (self) base.push(['Drew the winning tile', 1]); if (!meld.some((x) => x.t !== 'q')) base.push(['Hidden hand', 1]); if (su.size === 1) base.push(hon ? ['One suit with honors', 3] : ['All one suit', 7]); if (!su.size) base.push(['All honors', 10]);
  const C = []; if (!meld.length && orphans(c)) C.push([['Thirteen orphans', 13]]); if (!meld.length && pairs7(c)) C.push(base.concat([['Seven pairs', 4]]));
  for (const s of splits(c, 4 - meld.length)) { const sets = s.sets.concat(meld.map((x) => [x.t === 'c' ? 'c' : 'p', x.k])), f = base.slice(), ps = sets.filter((x) => x[0] === 'p').map((x) => x[1]); if (ps.length === 4) f.push(['All pungs', 3]); if (!ps.length) f.push(['All chows', 1]); for (const k of ps) { if (k > 30) f.push([['Red', 'Green', 'White'][k - 31] + ' dragons', 1]); if (k === 27 + seatW) f.push([W[seatW] + ' (your wind)', 1]); if (k === 27 + roundW) f.push([W[roundW] + ' (round wind)', 1]); } C.push(f); }
  const sum = (f) => f.reduce((a, x) => a + x[1], 0), best = C.sort((a, b) => sum(b) - sum(a))[0] || []; return { f: best, n: sum(best), pts: PTS[Math.min(8, sum(best))] };
}
// how many tiles away from ready (0 = one tile from winning, -1 = complete)
const memo = new Map();
function parts(key) {   // one suit's counts -> the useful [sets, partials, head] it can make
  let r = memo.get(key); if (r) return r; const a = key.split('').map(Number), seq = a.length === 9, i = a.findIndex((x) => x); if (i < 0) r = [[0, 0, 0]]; else {
    const S = new Map(), sub = (ks, m, t, p) => { for (const k of ks) a[k]--; for (const [x, y, z] of parts(a.join(''))) if (z + p < 2) S.set((x + m) * 100 + (y + t) * 10 + z + p, [x + m, y + t, z + p]); for (const k of ks) a[k]++; };
    sub([i], 0, 0, 0); if (a[i] > 2) sub([i, i, i], 1, 0, 0); if (a[i] > 1) { sub([i, i], 0, 1, 0); sub([i, i], 0, 0, 1); } if (seq) { const b = i < 8 && a[i + 1], d = i < 7 && a[i + 2]; if (b && d) sub([i, i + 1, i + 2], 1, 0, 0); if (b) sub([i, i + 1], 0, 1, 0); if (d) sub([i, i + 2], 0, 1, 0); }
    r = [...S.values()].filter((x, _, L) => !L.some((y) => y !== x && y[0] >= x[0] && y[1] >= x[1] && y[2] >= x[2]));
  }
  if (memo.size > 60000) memo.clear(); memo.set(key, r); return r;
}
export function away(c, m) {
  let L = [[m, 0, 0]]; for (const [a, b] of [[0, 9], [9, 18], [18, 27], [27, 34]]) { const P = parts(c.slice(a, b).join('')), N = new Map(); for (const [x, y, z] of L) for (const [q, w, e] of P) if (z + e < 2) N.set((x + q) * 1000 + (y + w) * 10 + z + e, [x + q, y + w, z + e]); L = [...N.values()]; }
  let r = 8; for (const [x, y, z] of L) { const M = Math.min(4, x); r = Math.min(r, 8 - 2 * M - Math.min(y, 4 - M) - z); }
  if (!m) { const p = c.filter((x) => x > 1).length, k = c.filter((x) => x).length; r = Math.min(r, 6 - p + Math.max(0, 7 - k)); const o = ORPH.filter((q) => c[q]).length; r = Math.min(r, 13 - o - (ORPH.some((q) => c[q] > 1) ? 1 : 0)); } return r;
}
const seen = (S, s) => { const v = cnt(S.h[s]); for (const d of S.disc) for (const k of d) v[k]++; for (const q of S.meld) for (const x of q) { if (x.t === 'c') { v[x.k]++; v[x.k + 1]++; v[x.k + 2]++; } else v[x.k] += x.t === 'p' ? 3 : 4; } return v; };
function toss(S, s, h, m) {   // the discard that keeps the hand closest to winning, with the most useful tiles still out there
  const c = cnt(h), v = seen(S, s), R = []; let lo = 9; for (const k of ALL) if (c[k]) { c[k]--; const d = away(c, m); c[k]++; lo = Math.min(lo, d); R.push([k, d]); }
  let best = null; for (const [k, d] of R) { if (d > lo) continue; c[k]--; let u = 0; for (const q of ALL) if (v[q] < 4 && c[q] < 4) { c[q]++; if (away(c, m) < d) u += 4 - v[q]; c[q]--; } c[k]++; u = u * 10 + (k > 26 ? 3 : k % 9 === 0 || k % 9 === 8 ? 2 : 0) + v[k] * 0.1; if (!best || u > best.u) best = { k, u }; } return { k: best.k, d: lo };
}
const wind = (S, s) => (s - S.de + 4) % 4, round = (S) => Math.floor(S.no / 4) % 4, nx = (s) => (s + 1) % 4;
const kongs = (S, s) => { if (!S.wall.length) return []; const c = cnt(S.h[s]); return ALL.filter((k) => c[k] === 4 || (c[k] && S.meld[s].some((x) => x.t === 'p' && x.k === k))); };
function claims(S, s, k, from) { const h = S.h[s], c = cnt(h), o = {}, has = (q) => q >= 0 && q < 27 && suit(q) === suit(k) && c[q]; if (wins(h.concat(k), S.meld[s].length)) o.win = 1; if (c[k] > 1) o.pung = 1; if (c[k] > 2 && S.wall.length) o.kong = 1; if (s === nx(from) && k < 27) { const L = [k - 2, k - 1, k].filter((lo) => lo >= 0 && lo % 9 < 7 && suit(lo) === suit(k) && [lo, lo + 1, lo + 2].every((q) => q === k || has(q))); if (L.length) o.chow = L; } return Object.keys(o).length ? o : null; }
const val = (a, s, from) => ({ win: 30, kong: 20, pung: 20, chow: 10 }[a] || 0) - ((s - from + 4) % 4), top = (o) => (o.win ? 'win' : o.pung ? 'pung' : 'chow');

export const mahjong = {
  start(S, n, o) { Object.assign(S, { tot: [0, 0, 0, 0], no: 0, deals: [4, 8].includes(o.deals) ? o.deals : 4, de: rnd(4) }); mahjong.hand(S); S.ev.length = 1; },
  hand(S) { const w = ALL.flatMap((k) => [k, k, k, k]); for (let i = w.length - 1; i > 0; i--) { const j = rnd(i + 1); [w[i], w[j]] = [w[j], w[i]]; } Object.assign(S, { wall: w, h: [0, 1, 2, 3].map(() => w.splice(-13)), disc: [[], [], [], []], meld: [[], [], [], []], res: null, last: null, cl: null, ans: null, drew: null }); ev(S, { e: 'd' }); mahjong.draw(S, S.de); },
  draw(S, s) { if (!S.wall.length) return mahjong.end(S, { s: -1, pay: [0, 0, 0, 0] }); S.drew = S.wall.pop(); S.h[s].push(S.drew); S.at = s; S.ph = 'turn'; S.cl = null; S.last = null; S.turn = [s]; ev(S, { e: 't', s }); },
  end(S, r) { S.res = r; r.pay.forEach((p, i) => { S.tot[i] += p; }); ev(S, { e: 'h', s: r.s }); S.no++; S.ph = 'done'; S.cl = null; S.turn = []; if (S.no >= S.deals) { const m = Math.max(...S.tot); S.over = { win: m > Math.min(...S.tot) ? [0, 1, 2, 3].filter((i) => S.tot[i] === m) : [], why: 'score' }; } },
  win(S, s, from, k) { const self = from < 0, r = score(S.h[s], S.meld[s], self, wind(S, s), round(S)), pay = [0, 1, 2, 3].map((i) => (i === s ? 0 : -r.pts * (self || i === from ? 2 : 1))); pay[s] = -pay.reduce((a, b) => a + b, 0); mahjong.end(S, { s, from, k, f: r.f, n: r.n, pts: r.pts, pay, wd: wind(S, s) }); },
  act(S, s, m) {
    if (S.ph === 'done') { S.de = nx(S.de); mahjong.hand(S); return; } if (m.a === 'next') return; if (!S.turn.includes(s)) no('It isn’t your turn.'); const h = S.h[s], M = S.meld[s];
    if (S.ph === 'claim') {
      const o = S.cl[s]; if (m.a === 'chow' ? !(o.chow || []).includes(m.lo) : m.a !== 'pass' && (!['win', 'pung', 'kong'].includes(m.a) || !o[m.a])) no('You can’t claim that tile.'); S.ans[s] = m.a === 'chow' ? { a: 'chow', lo: m.lo } : { a: m.a }; S.turn = S.turn.filter((i) => i !== s);
      const { s: from, k } = S.last, A = Object.keys(S.ans).map(Number).filter((i) => S.ans[i].a !== 'pass').sort((a, b) => val(S.ans[b].a, b, from) - val(S.ans[a].a, a, from)), b = A[0];
      if (b === undefined) { if (!S.turn.length) mahjong.draw(S, nx(from)); return; } if (S.turn.some((i) => val(top(S.cl[i]), i, from) > val(S.ans[b].a, b, from))) return;
      const q = S.ans[b], H = S.h[b]; S.disc[from].pop(); S.turn = []; S.cl = null; if (q.a === 'win') { H.push(k); ev(S, { e: 'm', s: b, from, w: 1 }); return mahjong.win(S, b, from, k); }
      const x = q.a === 'chow' ? { t: 'c', k: q.lo } : { t: q.a === 'kong' ? 'k' : 'p', k }; if (q.a === 'chow') { for (const z of [q.lo, q.lo + 1, q.lo + 2]) if (z !== k) del(H, z); } else del(H, k, q.a === 'kong' ? 3 : 2); S.meld[b].push(x); ev(S, { e: 'm', s: b, from, x }); if (q.a === 'kong') return mahjong.draw(S, b); S.at = b; S.ph = 'turn'; S.drew = null; S.last = null; S.turn = [b]; return;
    }
    if (m.a === 'win') { if (S.drew === null || !wins(h, M.length)) no('That hand isn’t complete yet.'); return mahjong.win(S, s, -1, S.drew); }
    if (m.a === 'kong') { if (S.drew === null || !kongs(S, s).includes(m.k)) no('You can’t make that kong.'); const p = M.find((x) => x.t === 'p' && x.k === m.k); if (p) { del(h, m.k); p.t = 'k'; } else { del(h, m.k, 4); M.push({ t: 'q', k: m.k }); } ev(S, { e: 'm', s, from: -1, x: p || M[M.length - 1], add: p ? 1 : 0 }); return mahjong.draw(S, s); }
    if (!Number.isInteger(m.c) || !h.includes(m.c)) no('Pick a tile to discard.'); del(h, m.c); S.disc[s].push(m.c); S.drew = null; S.last = { s, k: m.c }; ev(S, { e: 'x', s, k: m.c });
    const cl = {}; for (let i = nx(s); i !== s; i = nx(i)) { const o = claims(S, i, m.c, s); if (o) cl[i] = o; } const T = Object.keys(cl).map(Number); if (!T.length) return mahjong.draw(S, nx(s)); S.ph = 'claim'; S.cl = cl; S.ans = {}; S.turn = T;
  },
  view(S, s) {   // while a discard is up for grabs, nobody learns who could take it
    const me = s >= 0, my = S.turn.includes(s), h = me ? S.h[s].slice() : [], t = my && S.ph === 'turn', done = S.ph === 'done', m = me ? S.meld[s].length : 0; let sh = null, wait = [];
    if (me && !done && h.length % 3 === 1) { sh = away(cnt(h), m); if (sh < 1) { const v = seen(S, s), c = cnt(h); wait = ALL.filter((k) => c[k] < 4 && wins(h.concat(k), m)).map((k) => [k, 4 - v[k]]); } }
    return { turn: S.ph === 'claim' ? (my ? [s] : []) : S.turn, hold: S.ph === 'claim' && S.turn.some((i) => i !== s) ? 1 : 0, ph: S.ph, h: h.sort((a, b) => a - b), drew: t ? S.drew : null, at: S.at, disc: S.disc, meld: S.meld, left: S.h.map((x) => x.length), wall: S.wall.length, wd: [0, 1, 2, 3].map((i) => (i - (done ? S.de : S.de) + 4) % 4), rd: Math.floor((S.no - (done ? 1 : 0)) / 4) % 4, no: S.no, deals: S.deals, tot: S.tot, last: S.last, cl: my && S.ph === 'claim' ? S.cl[s] : null, can: t ? { win: S.drew !== null && wins(h, m) ? 1 : 0, kong: S.drew !== null ? kongs(S, s) : [] } : null, tip: t ? toss(S, s, h, m) : null, sh, wait, res: S.res, show: done ? S.h.map((x) => x.slice().sort((a, b) => a - b)) : null, ev: S.ev };
  },
  bot(S, s) {
    const h = S.h[s], m = S.meld[s].length;
    if (S.ph === 'claim') { const o = S.cl[s], k = S.last.k, c = cnt(h), now = away(c, m), dear = k > 30 || k === 27 + wind(S, s) || k === 27 + round(S); if (o.win) return { a: 'win' }; const aft = (ks) => { const q = h.slice(); for (const z of ks) del(q, z); return toss(S, s, q, m + 1).d; }; if (o.pung && (dear || (aft([k, k]) < now && (m || now < 3)))) return { a: o.kong && dear ? 'kong' : 'pung' }; if (o.chow && (m || now < 3)) { const L = o.chow.map((lo) => [lo, aft([lo, lo + 1, lo + 2].filter((z) => z !== k))]).sort((a, b) => a[1] - b[1]); if (L[0][1] < now) return { a: 'chow', lo: L[0][0] }; } return { a: 'pass' }; }
    if (S.drew !== null) { if (wins(h, m)) return { a: 'win' }; for (const k of kongs(S, s)) { const c = cnt(h), d = toss(S, s, h, m).d, add = c[k] === 1; c[k] = 0; if (away(c, m + (add ? 0 : 1)) <= d) return { a: 'kong', k }; } } return { c: toss(S, s, h, m).k };
  },
};

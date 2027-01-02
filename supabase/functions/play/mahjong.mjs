// Mahjong for four (Jan 1) in four styles (S.style): easy (any complete hand), hk (Hong Kong: flowers, 3 points to win), jp (Japanese riichi), us (American: jokers, passing, our own card in mjcard.mjs).
// Tiles are kinds 0..33: 0-8 characters, 9-17 bamboo, 18-26 dots, 27-30 winds (E S W N), 31-33 dragons (red, green, white); us adds 34 flower and 35 joker; hk adds 36-39 flowers and 40-43 seasons, set aside when drawn.
// Play passes to seat + 1. Moves: { c } discard ({ c, r: 1 } with riichi) · { a: 'win' } · { a: 'kong', k } on your turn · { a: 'swap', o, i } a joker (us); { a: 'win' | 'pung' | 'kong' | 'pass' }, { a: 'chow', lo } or { a: 'set', n } (us) on a discard; { tiles: [3] } when passing (us); { a: 'next' } after a hand.
import { CARD, rate, worth } from './mjcard.mjs';
const rnd = (n) => { const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const no = (t) => { throw new Error(t); }, ALL = Array.from({ length: 34 }, (_, k) => k), cnt = (h, n = 34) => { const c = Array(n).fill(0); for (const k of h) c[k]++; return c; }, count = (L, k) => L.filter((x) => x === k).length;
const suit = (k) => (k < 27 ? Math.floor(k / 9) : 3), term = (k) => k > 26 || k % 9 === 0 || k % 9 === 8, ORPH = ALL.filter(term), del = (h, k, n = 1) => { while (n--) { const i = h.indexOf(k); if (i < 0) no('You don’t have that tile.'); h.splice(i, 1); } };
const ev = (S, e) => { S.n = (S.n || 0) + 1; (S.ev = S.ev || []).push({ n: S.n, ...e }); if (S.ev.length > 90) S.ev.splice(0, S.ev.length - 90); };
export const STYLES = ['easy', 'hk', 'us', 'jp']; const st = (S) => S.style || 'easy', open = (M) => M.some((x) => x.t !== 'q');

// every way to split counts into `need` sets and a pair: [{ pair, sets: [[type, kind]] }]
function splits(c, need) {
  const out = []; for (let p = 0; p < 34; p++) { if (c[p] < 2) continue; c[p] -= 2; (function go(i, sets) { while (i < 34 && !c[i]) i++; if (i === 34) { if (sets.length === need) out.push({ pair: p, sets: sets.slice() }); return; } if (c[i] >= 3) { c[i] -= 3; sets.push(['p', i]); go(i, sets); sets.pop(); c[i] += 3; } if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push(['c', i]); go(i, sets); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; } })(0, []); c[p] += 2; } return out;
}
const pairs7 = (c) => count(c, 2) === 7, orphans = (c) => ORPH.every((k) => c[k]) && ORPH.reduce((a, k) => a + c[k], 0) === 14;
export const wins = (h, m) => { if (h.length + m * 3 !== 14) return false; const c = cnt(h); return (m === 0 && (pairs7(c) || orphans(c))) || splits(c, 4 - m).length > 0; };
const PTS = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128], W = ['East', 'South', 'West', 'North'], DR = ['Red', 'Green', 'White'], sum = (f) => f.reduce((a, x) => a + x[1], 0);
const withMelds = (h, meld, four) => { const a = cnt(h); for (const x of meld) { if (x.t === 'c') { a[x.k]++; a[x.k + 1]++; a[x.k + 2]++; } else a[x.k] += four && x.t !== 'p' ? 4 : 3; } return a; };
// easy and hk. q: { self, seatW, roundW, hk, fl, last, rin }
export function score(h, meld, q) {
  const c = cnt(h), all = withMelds(h, meld), su = new Set(ALL.filter((k) => all[k] && k < 27).map(suit)), hon = ALL.some((k) => k > 26 && all[k]), base = []; if (q.self) base.push(['Drew the winning tile', 1]); if (!open(meld)) base.push(['Hidden hand', 1]); if (su.size === 1) base.push(hon ? ['One suit with honors', 3] : ['All one suit', 7]); if (!su.size) base.push(['All honors', 10]);
  if (q.hk) { const F = q.fl, mine = F.filter((k) => k % 4 === q.seatW).length; if (!F.length) base.push(['No flowers', 1]); if (mine) base.push(['Your own flower', mine]); for (const a of [36, 40]) if ([0, 1, 2, 3].every((i) => F.includes(a + i))) base.push([a === 36 ? 'All four flowers' : 'All four seasons', 2]); if (q.last) base.push(['Last tile', 1]); if (q.rin) base.push(['Won after a kong', 1]); }
  const C = []; if (!meld.length && orphans(c)) C.push([['Thirteen orphans', 13]]); if (!meld.length && pairs7(c)) C.push(base.concat([['Seven pairs', 4]]));
  for (const s of splits(c, 4 - meld.length)) {
    const sets = s.sets.concat(meld.map((x) => [x.t === 'c' ? 'c' : 'p', x.k])), f = base.slice(), ps = sets.filter((x) => x[0] === 'p').map((x) => x[1]), dr = ps.filter((k) => k > 30), wn = ps.filter((k) => k > 26 && k < 31); if (ps.length === 4) f.push(['All pungs', 3]); if (!ps.length) f.push(['All chows', 1]);
    if (q.hk && dr.length === 3) f.push(['Three great dragons', 8]); else if (q.hk && dr.length === 2 && s.pair > 30) f.push(['Three small dragons', 5]); else for (const k of dr) f.push([DR[k - 31] + ' dragons', 1]);
    if (q.hk && wn.length === 4) f.push(['Four great winds', 13]); else if (q.hk && wn.length === 3 && s.pair > 26 && s.pair < 31) f.push(['Four small winds', 6]); else for (const k of wn) { if (k === 27 + q.seatW) f.push([W[q.seatW] + ' (seat wind)', 1]); if (k === 27 + q.roundW) f.push([W[q.roundW] + ' (round wind)', 1]); } C.push(f);
  }
  const best = C.sort((a, b) => sum(b) - sum(a))[0]; if (!best) return null; const n = sum(best); return { f: best, n, pts: PTS[Math.min(q.hk ? 10 : 8, n)] };
}
// Japanese: the best reading of the hand as { f, n (han), fu, base, big }, or null without a scoring element. q: { self, k, seatW, roundW, ri, dbl, ip, last, rin, first, dora, ura }
const nextT = (k) => (k < 27 ? (k % 9 === 8 ? k - 8 : k + 1) : k < 31 ? 27 + ((k - 26) % 4) : [33, 31, 32][k - 31]), GREEN = [10, 11, 12, 14, 16, 32];
export function scoreJ(h, meld, q) {
  const c = cnt(h), all = withMelds(h, meld), four = withMelds(h, meld, 1), cl = !open(meld), ks = ALL.filter((k) => all[k]), su = new Set(ks.filter((k) => k < 27).map(suit)), hon = ks.some((k) => k > 26), val = (k) => (k > 30 ? 1 : 0) + (k === 27 + q.seatW ? 1 : 0) + (k === 27 + q.roundW ? 1 : 0), pre = [], R = [];
  if (q.ri) pre.push(q.dbl ? ['Double riichi', 2] : ['Riichi', 1]); if (q.ip) pre.push(['Won within a round of riichi (ippatsu)', 1]); if (q.self && cl) pre.push(['Hidden hand, self-drawn (tsumo)', 1]); if (q.last) pre.push(['Last tile', 1]); if (q.rin && q.self) pre.push(['Won after a kong (rinshan)', 1]);
  const big0 = []; if (q.first && q.self) big0.push('Won on the first draw'); if (!su.size) big0.push('All honors'); if (ks.every((k) => term(k) && k < 27)) big0.push('All terminals'); if (ks.every((k) => GREEN.includes(k))) big0.push('All green'); if (cl && !meld.length && su.size === 1 && !hon) { const a = c.slice(Math.floor(ks[0] / 9) * 9).slice(0, 9); if (a[0] > 2 && a[8] > 2 && a.every((x) => x)) big0.push('Nine gates'); }
  const any = []; if (ks.every((k) => !term(k))) any.push(['All simples (tanyao)', 1]); if (su.size === 1) any.push(hon ? ['Half flush (honitsu)', cl ? 3 : 2] : ['Full flush (chinitsu)', cl ? 6 : 5]); if (ks.every(term) && su.size) any.push(['All terminals and honors', 2]);
  const add = (f, fu, big) => { const B = big0.concat(big || []); if (B.length) R.push({ f: B.map((x) => [x, 13]), n: 13 * B.length, fu: 0, base: 8000 * B.length, big: 1 }); else if (f.length) { const d = q.dora.reduce((a, k) => a + four[k], 0), u = q.ri ? q.ura.reduce((a, k) => a + four[k], 0) : 0, g = f.slice(); if (d) g.push(['Dora', d]); if (u) g.push(['Hidden dora', u]); const n = sum(g), b = n > 12 ? 8000 : n > 10 ? 6000 : n > 7 ? 4000 : n > 5 ? 3000 : n > 4 ? 2000 : Math.min(2000, fu * 2 ** (n + 2)); R.push({ f: g, n, fu, base: b }); } };
  if (!meld.length && orphans(c)) add([], 0, ['Thirteen orphans']); if (!meld.length && pairs7(c)) add(pre.concat(any, [['Seven pairs', 2]]), 25);
  for (const s of splits(c, 4 - meld.length)) for (const at of [-1, ...s.sets.keys()]) {
    if (at < 0 ? s.pair !== q.k : s.sets[at][0] === 'p' ? s.sets[at][1] !== q.k : q.k < s.sets[at][1] || q.k > s.sets[at][1] + 2) continue;   // which part the winning tile finished
    const L = s.sets.map(([t, k], i) => ({ t, k, hid: !(i === at && !q.self) || t === 'c', kg: 0 })).concat(meld.map((x) => ({ t: x.t === 'c' ? 'c' : 'p', k: x.k, hid: x.t === 'q', kg: x.t === 'k' || x.t === 'q' ? 1 : 0 }))), ch = L.filter((x) => x.t === 'c'), pu = L.filter((x) => x.t === 'p'), f = pre.concat(any), big = [];
    const lo = at >= 0 && s.sets[at][0] === 'c' ? s.sets[at][1] : -1, two = lo >= 0 && ((q.k === lo && lo % 9 !== 6) || (q.k === lo + 2 && lo % 9 !== 0)), pin = cl && !pu.length && !val(s.pair) && two; if (pin) f.push(['All runs, open wait (pinfu)', 1]);
    if (cl) { const n = {}; ch.forEach((x) => { n[x.k] = (n[x.k] || 0) + 1; }); const t = Object.values(n).reduce((a, x) => a + Math.floor(x / 2), 0); if (t === 2) f.push(['Two sets of twin runs', 3]); else if (t) f.push(['Twin runs (iipeiko)', 1]); }
    for (const x of pu) { if (x.k > 30) f.push([DR[x.k - 31] + ' dragons', 1]); if (x.k === 27 + q.seatW) f.push([W[q.seatW] + ' (seat wind)', 1]); if (x.k === 27 + q.roundW) f.push([W[q.roundW] + ' (round wind)', 1]); }
    const hs = (T, k) => T.some((x) => x.k === k); if ([0, 1, 2, 3, 4, 5, 6].some((i) => hs(ch, i) && hs(ch, i + 9) && hs(ch, i + 18))) f.push(['Same run in three suits', cl ? 2 : 1]); if ([0, 9, 18].some((i) => hs(ch, i) && hs(ch, i + 3) && hs(ch, i + 6))) f.push(['Straight, one to nine', cl ? 2 : 1]); if ([...Array(9).keys()].some((i) => hs(pu, i) && hs(pu, i + 9) && hs(pu, i + 18))) f.push(['Same triplet in three suits', 2]);
    const hp = pu.filter((x) => x.hid).length, kg = pu.filter((x) => x.kg).length, d = pu.filter((x) => x.k > 30).length, w = pu.filter((x) => x.k > 26 && x.k < 31).length; if (pu.length === 4) f.push(['All triplets (toitoi)', 2]); if (hp === 3) f.push(['Three hidden triplets', 2]); if (hp === 4) big.push('Four hidden triplets'); if (kg === 3) f.push(['Three kongs', 2]); if (kg === 4) big.push('Four kongs'); if (d === 3) big.push('Three great dragons'); if (d === 2 && s.pair > 30) f.push(['Three small dragons', 2]); if (w === 4) big.push('Four great winds'); if (w === 3 && s.pair > 26 && s.pair < 31) big.push('Four small winds');
    if (ch.length && term(s.pair) && L.every((x) => (x.t === 'p' ? term(x.k) : x.k % 9 === 0 || x.k % 9 === 6))) f.push(hon ? ['Ends in every set (chanta)', cl ? 2 : 1] : ['Terminals in every set (junchan)', cl ? 3 : 2]);
    let fu = 20; if (pin && q.self) fu = 20; else { if (cl && !q.self) fu += 10; if (q.self) fu += 2; fu += 2 * val(s.pair); if (at < 0 || (lo >= 0 && !two)) fu += 2; for (const x of pu) fu += 2 * (x.hid ? 2 : 1) * (term(x.k) ? 2 : 1) * (x.kg ? 4 : 1); if (fu === 20) fu = 30; fu = Math.ceil(fu / 10) * 10; } add(f, fu, big);
  }
  return R.sort((a, b) => b.base - a.base || b.n - a.n)[0] || null;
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
const wind = (S, s) => (s - S.de + 4) % 4, round = (S) => Math.floor(S.no / 4) % 4, nx = (s) => (s + 1) % 4, dear = (S, s, k) => k > 30 || k === 27 + wind(S, s) || k === 27 + round(S);
// the same distance, but to a hand this style will pay for (computer players and hints)
function cost(S, s, c, M) {
  const m = M.length, b = away(c, m), y = st(S); if (y === 'easy') return b; const T = [], op = open(M), val = ALL.some((k) => dear(S, s, k) && (c[k] > 2 || M.some((x) => x.t !== 'c' && x.k === k)));
  if (!op) T.push(b + (y === 'hk' ? 0.8 : 0)); if (y === 'jp' && val) T.push(b); if (y === 'hk' && val && op) T.push(b + 1.6);
  for (const u of [0, 1, 2]) if (M.every((x) => suit(x.k) === u || suit(x.k) === 3)) T.push(away(c.map((n, k) => (suit(k) === u || k > 26 ? n : 0)), m) + (y === 'hk' ? 0 : 0.6));
  if (M.every((x) => x.t !== 'c')) { const t = m + c.filter((n) => n > 2).length, p = count(c, 2); T.push(8 - 2 * Math.min(4, t) - Math.min(p, 5 - Math.min(4, t)) + 0.4); }
  if (y === 'jp' && M.every((x) => (x.t === 'c' ? x.k % 9 > 0 && x.k % 9 < 6 : !term(x.k)))) T.push(away(c.map((n, k) => (term(k) ? 0 : n)), m) + 0.2); return T.length ? Math.min(...T) : b + 4;
}
const seen = (S, s, n = 34) => { const v = cnt(S.h[s], n); for (const d of S.disc) for (const k of d) v[k]++; for (const q of S.meld) for (const x of q) { if (x.t === 'c') { v[x.k]++; v[x.k + 1]++; v[x.k + 2]++; } else if (x.t === 's') { v[x.k] += x.n - x.j; v[35] += x.j; } else v[x.k] += x.t === 'p' ? 3 : 4; } if (st(S) === 'jp') for (const k of S.dead.slice(0, S.dn)) v[k]++; return v; };
function toss(S, s, h, M) {   // the discard that keeps the hand closest to winning, with the most useful tiles still out there
  if (st(S) === 'us') { const c = cnt(h, 36), v = seen(S, s, 36), U = worth(c, M, v); let b = null; for (let k = 0; k < 36; k++) if (c[k] && (b === null || U[k] < U[b])) b = k; c[b]--; const r = rate(c, M, v)[0]; return { k: b, d: r ? r[0] - 1 : 9 }; }
  const c = cnt(h), v = seen(S, s), R = []; let lo = 99; for (const k of ALL) if (c[k]) { c[k]--; const d = cost(S, s, c, M); c[k]++; lo = Math.min(lo, d); R.push([k, d]); }
  let best = null; for (const [k, d] of R) { if (d > lo) continue; c[k]--; let u = 0; if (lo < 4) for (const q of ALL) if (v[q] < 4 && c[q] < 4) { c[q]++; if (cost(S, s, c, M) < d) u += 4 - v[q]; c[q]--; } c[k]++; u = u * 10 + (k > 26 ? 3 : term(k) ? 2 : 0) + v[k] * 0.1; if (!best || u > best.u) best = { k, u }; } return { k: best.k, d: lo };
}
// does this seat win with its hand (from < 0) or with tile k from someone else? -> the score, or null
function prize(S, s, k, from) {
  const y = st(S), M = S.meld[s], self = from < 0, h = self ? S.h[s] : S.h[s].concat(k);
  if (y === 'us') { const c = cnt(h, 36), v = Array(36).fill(0), b = rate(c, M, v)[0]; if (!b || b[0]) return null; const H = rate(c, M, v).filter((x) => !x[0]).sort((a, z) => z[1].v - a[1].v)[0][1], j = c[35] + M.reduce((a, x) => a + x.j, 0), f = [[CARD[H.i][0] + ': ' + CARD[H.i][3], H.v]], dbl = !j && !H.closed; if (dbl) f.push(['No jokers: doubled', H.v]); return { f, n: 0, pts: H.v * (dbl ? 2 : 1), card: H.i }; }
  if (!wins(h, M.length)) return null; const q = { self, k, seatW: wind(S, s), roundW: round(S), last: !S.wall.length, rin: self && S.rin };
  if (y === 'jp') { const r = S.rc[s]; return scoreJ(h, M, { ...q, last: q.last && !q.rin, ri: !!r, dbl: r && r.dbl, ip: r && r.ip, first: !S.own[s].length && !S.meld.some((x) => x.length), dora: S.dead.slice(0, S.dn).map(nextT), ura: S.dead.slice(5, 5 + S.dn).map(nextT) }); }
  const r = score(h, M, { ...q, hk: y === 'hk', fl: y === 'hk' ? S.fl[s] : [] }); return y === 'hk' && r && r.n < 3 ? null : r;
}
const waits = (S, s) => { const c = cnt(S.h[s]); return ALL.filter((k) => c[k] < 4 && wins(S.h[s].concat(k), S.meld[s].length)); };
const barred = (S, s) => st(S) === 'jp' && (S.fz[s] || waits(S, s).some((k) => S.own[s].includes(k)));   // Japanese: no winning on a discard you could have won with before
const kongs = (S, s) => { if (!S.wall.length || st(S) === 'us' || (st(S) === 'jp' && (S.rc[s] || S.dn > 4))) return []; const c = cnt(S.h[s]); return ALL.filter((k) => c[k] === 4 || (c[k] && S.meld[s].some((x) => x.t === 'p' && x.k === k))); };
const swaps = (S, s) => (st(S) === 'us' ? S.meld.flatMap((L, o) => L.flatMap((x, i) => (x.j && S.h[s].includes(x.k) ? [{ o, i, k: x.k }] : []))) : []);
const ready = (S, s) => { if (st(S) !== 'jp' || S.rc[s] || open(S.meld[s]) || S.tot[s] < 1000 || S.wall.length < 4) return []; const h = S.h[s]; return [...new Set(h)].filter((k) => { const c = cnt(h); c[k]--; return away(c, S.meld[s].length) === 0; }); };
function claims(S, s, k, from) {
  const h = S.h[s], o = {}, w = prize(S, s, k, from); if (w && !barred(S, s)) o.win = 1; if (S.rc && S.rc[s]) return o.win ? o : null;
  if (st(S) === 'us') { if (k === 35) return null; const c = cnt(h, 36), L = [3, 4, 5].filter((n) => { const r = Math.min(c[k], n - 1), j = n - 1 - r; if (j > c[35] || (!c[k] && j)) return false; const d = c.slice(); d[k] -= r; d[35] -= j; return rate(d, S.meld[s].concat({ t: 's', k, n, j }), Array(36).fill(0)).some((x) => x[0] < 7); }); if (L.length) o.set = L; return Object.keys(o).length ? o : null; }
  const c = cnt(h), has = (q) => q >= 0 && q < 27 && suit(q) === suit(k) && c[q]; if (st(S) === 'jp' && !S.wall.length) return o.win ? o : null; if (c[k] > 1) o.pung = 1; if (c[k] > 2 && S.wall.length && !(st(S) === 'jp' && S.dn > 4)) o.kong = 1; if (s === nx(from) && k < 27) { const L = [k - 2, k - 1, k].filter((lo) => lo >= 0 && lo % 9 < 7 && suit(lo) === suit(k) && [lo, lo + 1, lo + 2].every((q) => q === k || has(q))); if (L.length) o.chow = L; } return Object.keys(o).length ? o : null;
}
const val = (a, s, from) => ({ win: 30, kong: 20, pung: 20, set: 20, chow: 10 }[a] || 0) - ((s - from + 4) % 4), top = (o) => (o.win ? 'win' : o.set || o.pung ? 'pung' : 'chow');

export const mahjong = {
  start(S, n, o) { const y = STYLES.includes(o.style) ? o.style : 'easy'; Object.assign(S, { style: y, tot: Array(4).fill(y === 'jp' ? 25000 : 0), no: 0, deals: [4, 8].includes(o.deals) ? o.deals : 4, de: rnd(4), sticks: 0 }); mahjong.hand(S); },
  hand(S) {
    const y = st(S), w = ALL.flatMap((k) => [k, k, k, k]); if (y === 'us') w.push(...Array(8).fill(34), ...Array(8).fill(35)); if (y === 'hk') for (let k = 36; k < 44; k++) w.push(k); for (let i = w.length - 1; i > 0; i--) { const j = rnd(i + 1); [w[i], w[j]] = [w[j], w[i]]; }
    Object.assign(S, { wall: w, dead: y === 'jp' ? w.splice(0, 14) : [], dn: 1, h: [0, 1, 2, 3].map(() => w.splice(-13)), disc: [[], [], [], []], meld: [[], [], [], []], fl: [[], [], [], []], own: [[], [], [], []], rc: [null, null, null, null], fz: [0, 0, 0, 0], pend: null, rin: false, res: null, last: null, cl: null, ans: null, drew: null, pz: null }); ev(S, { e: 'd' });
    for (let i = 0, s = S.de; i < 4; i++, s = nx(s)) for (let j = 0; j < S.h[s].length; j++) while (S.h[s][j] > 35) { S.fl[s].push(S.h[s][j]); S.h[s][j] = S.wall.pop(); }
    if (y === 'us') { S.h[S.de].push(S.wall.pop()); S.ph = 'swap'; S.pz = 0; S.ans = {}; S.at = S.de; S.turn = [0, 1, 2, 3]; } else mahjong.draw(S, S.de); S.ev = S.ev.filter((e) => e.e === 'd').slice(-1);
  },
  settle(S) { if (S.pend !== null) { S.tot[S.pend] -= 1000; S.sticks++; S.pend = null; } },   // a riichi stays on the table once nobody wins on that discard
  draw(S, s, rin) {
    if (st(S) === 'jp') mahjong.settle(S); let t; do { if (!S.wall.length) return mahjong.dry(S); t = S.wall.pop(); if (t > 35) { S.fl[s].push(t); ev(S, { e: 'f', s, k: t }); } } while (t > 35);
    S.drew = t; S.h[s].push(t); S.at = s; S.rin = !!rin; S.ph = 'turn'; S.cl = null; S.last = null; S.turn = [s]; ev(S, { e: 't', s }); if (st(S) === 'jp') { if (!S.rc[s]) S.fz[s] = 0; else if (!prize(S, s, t, -1)) mahjong.act(S, s, { c: t }); }   // after riichi, tiles that don't win are discarded for you
  },
  dry(S) { const pay = [0, 0, 0, 0]; let rd = null; if (st(S) === 'jp') { rd = [0, 1, 2, 3].filter((i) => waits(S, i).length); if (rd.length % 4) [0, 1, 2, 3].forEach((i) => { pay[i] = rd.includes(i) ? 3000 / rd.length : -3000 / (4 - rd.length); }); } mahjong.end(S, { s: -1, pay, rd }); },
  end(S, r) { S.res = r; r.pay.forEach((p, i) => { S.tot[i] += p; }); ev(S, { e: 'h', s: r.s }); S.no++; S.ph = 'done'; S.cl = null; S.turn = []; if (S.no >= S.deals || (st(S) === 'jp' && Math.min(...S.tot) < 0)) { const m = Math.max(...S.tot), w = [0, 1, 2, 3].filter((i) => S.tot[i] === m); if (S.sticks) { S.tot[w[0]] += 1000 * S.sticks; S.sticks = 0; } S.over = { win: m > Math.min(...S.tot) ? w : [], why: 'score' }; } },
  win(S, s, from, k, r) {
    const self = from < 0, pay = [0, 0, 0, 0]; let pts = r.pts; if (st(S) === 'jp') { const up = (x) => Math.ceil(x / 100) * 100, D = s === S.de; for (let i = 0; i < 4; i++) if (i !== s) pay[i] = self ? -up(r.base * (D || i === S.de ? 2 : 1)) : i === from ? -up(r.base * (D ? 6 : 4)) : 0; pts = 0; } else for (let i = 0; i < 4; i++) if (i !== s) pay[i] = -r.pts * (self || i === from ? 2 : 1);
    pay[s] = -pay.reduce((a, b) => a + b, 0); const sticks = S.sticks; if (sticks) { pay[s] += 1000 * sticks; S.sticks = 0; } const u = S.rc && S.rc[s] ? S.dead.slice(5, 5 + S.dn) : null; mahjong.end(S, { s, from, k, f: r.f, n: r.n, fu: r.fu, big: r.big, card: r.card, pts, pay, sticks, ura: u });
  },
  act(S, s, m) {
    if (S.ph === 'done') { S.de = nx(S.de); mahjong.hand(S); return; } if (m.a === 'next') return; if (!S.turn.includes(s)) no('It isn’t your turn.'); const h = S.h[s], M = S.meld[s], y = st(S);
    if (S.ph === 'swap') {   // American: pass three right, across, left
      const T = m.tiles; if (!Array.isArray(T) || T.length !== 3) no('Pick three tiles to pass.'); if (T.includes(35)) no('Jokers can’t be passed.'); const c = h.slice(); for (const k of T) del(c, k); S.ans[s] = T.slice(); S.turn = S.turn.filter((i) => i !== s); if (S.turn.length) return;
      for (let i = 0; i < 4; i++) for (const k of S.ans[i]) del(S.h[i], k); S.got = []; for (let i = 0; i < 4; i++) { const to = (i + S.pz + 1) % 4; S.h[to].push(...S.ans[i]); S.got[to] = S.ans[i]; } S.ans = {}; if (++S.pz < 3) { S.turn = [0, 1, 2, 3]; return; } S.ph = 'turn'; S.ans = null; S.at = S.de; S.drew = null; S.turn = [S.de]; return;
    }
    if (S.ph === 'claim') {
      const o = S.cl[s]; if (m.a === 'chow' ? !(o.chow || []).includes(m.lo) : m.a === 'set' ? !(o.set || []).includes(m.n) : m.a !== 'pass' && (!['win', 'pung', 'kong'].includes(m.a) || !o[m.a])) no('You can’t claim that tile.'); S.ans[s] = m.a === 'chow' ? { a: 'chow', lo: m.lo } : m.a === 'set' ? { a: 'set', n: m.n } : { a: m.a }; if (o.win && m.a !== 'win' && y === 'jp') S.fz[s] = 1; S.turn = S.turn.filter((i) => i !== s);
      const { s: from, k } = S.last, A = Object.keys(S.ans).map(Number).filter((i) => S.ans[i].a !== 'pass').sort((a, b) => val(S.ans[b].a, b, from) - val(S.ans[a].a, a, from)), b = A[0];
      if (b === undefined) { if (!S.turn.length) mahjong.draw(S, nx(from)); return; } if (S.turn.some((i) => val(top(S.cl[i]), i, from) > val(S.ans[b].a, b, from))) return;
      const q = S.ans[b], H = S.h[b], r = q.a === 'win' ? prize(S, b, k, from) : null; S.disc[from].pop(); S.turn = []; S.cl = null; if (r) { S.pend = null; H.push(k); ev(S, { e: 'm', s: b, from, w: 1 }); return mahjong.win(S, b, from, k, r); } if (y === 'jp') { mahjong.settle(S); S.rc.forEach((x) => { if (x) x.ip = false; }); }
      let x; if (q.a === 'set') { const c = count(H, k), rl = Math.min(c, q.n - 1), j = q.n - 1 - rl; del(H, k, rl); del(H, 35, j); x = { t: 's', k, n: q.n, j }; } else if (q.a === 'chow') { for (const z of [q.lo, q.lo + 1, q.lo + 2]) if (z !== k) del(H, z); x = { t: 'c', k: q.lo }; } else { del(H, k, q.a === 'kong' ? 3 : 2); x = { t: q.a === 'kong' ? 'k' : 'p', k }; }
      S.meld[b].push(x); ev(S, { e: 'm', s: b, from, x: { ...x } }); if (q.a === 'kong') { if (y === 'jp') S.dn++; return mahjong.draw(S, b, 1); } S.at = b; S.ph = 'turn'; S.drew = null; S.last = null; S.turn = [b]; return;
    }
    if (m.a === 'win') { const r = S.drew === null && y !== 'us' ? null : prize(S, s, S.drew, -1); if (!r) no(y === 'hk' && wins(h, M.length) ? 'That hand is complete but isn’t worth 3 points yet.' : y === 'jp' && wins(h, M.length) ? 'That hand is complete but has no scoring element (yaku).' : 'That hand isn’t complete yet.'); return mahjong.win(S, s, -1, S.drew === null ? h[h.length - 1] : S.drew, r); }
    if (m.a === 'swap') { const x = (S.meld[m.o] || [])[m.i]; if (!x || !x.j || !h.includes(x.k)) no('You can’t take that joker.'); del(h, x.k); h.push(35); x.j--; ev(S, { e: 'j', s, o: m.o, i: m.i, x: { ...x } }); return; }
    if (m.a === 'kong') { if (S.drew === null || !kongs(S, s).includes(m.k)) no('You can’t make that kong.'); const p = M.find((x) => x.t === 'p' && x.k === m.k); if (p) { del(h, m.k); p.t = 'k'; } else { del(h, m.k, 4); M.push({ t: 'q', k: m.k }); } if (y === 'jp') { S.dn++; S.rc.forEach((x) => { if (x) x.ip = false; }); } ev(S, { e: 'm', s, from: -1, x: { ...(p || M[M.length - 1]) }, add: p ? 1 : 0 }); return mahjong.draw(S, s, 1); }
    if (!Number.isInteger(m.c) || !h.includes(m.c)) no('Pick a tile to discard.'); const R = S.rc && S.rc[s]; if (R && m.c !== S.drew) no('After riichi you can only discard the tile you drew.'); if (m.r && !ready(S, s).includes(m.c)) no('You can’t call riichi with that discard.');
    del(h, m.c); S.disc[s].push(m.c); if (y === 'jp') { const first = !S.own[s].length && !S.meld.some((x) => x.length); S.own[s].push(m.c); if (R) { R.ip = false; if (S.drew !== null && wins(h.concat(m.c), M.length)) S.fz[s] = 1; } else S.fz[s] = 0; if (m.r) { S.rc[s] = { at: S.disc[s].length - 1, ip: true, dbl: first }; S.pend = s; } }
    S.drew = null; S.last = { s, k: m.c }; ev(S, { e: 'x', s, k: m.c, ...(m.r ? { r: 1 } : {}) }); const cl = {}; for (let i = nx(s); i !== s; i = nx(i)) { const o = claims(S, i, m.c, s); if (o) cl[i] = o; if (y === 'jp' && !(o && o.win) && wins(S.h[i].concat(m.c), S.meld[i].length)) S.fz[i] = 1; }
    const T = Object.keys(cl).map(Number); if (!T.length) return mahjong.draw(S, nx(s)); S.ph = 'claim'; S.cl = cl; S.ans = {}; S.turn = T;
  },
  view(S, s) {   // while a discard is up for grabs, nobody learns who could take it
    const y = st(S), me = s >= 0, my = S.turn.includes(s), h = me ? S.h[s].slice() : [], t = my && S.ph === 'turn', done = S.ph === 'done', M = me ? S.meld[s] : [], m = M.length, held = me && (S.at === s && S.ph === 'turn'); let sh = null, wait = [], note = '', near = null;
    if (me && !done && y === 'us') { const L = rate(cnt(h, 36), M, seen(S, s, 36)), got = new Set(); near = []; for (const [d, H] of L) { if (got.has(H.i)) continue; got.add(H.i); near.push({ i: H.i, d, g: H.g, v: H.v, closed: H.closed ? 1 : 0, have: H.g.map(([k, n]) => Math.min(n, count(h, k))) }); if (near.length === 3) break; } if (!L.length) note = 'With these exposed sets, no hand on the card fits any more. You can still keep others from winning.'; else if (!held && S.ph !== 'swap') { sh = L[0][0] - 1; if (!sh) { const v = seen(S, s, 36); for (let k = 0; k < 36; k++) { const c = cnt(h, 36); c[k]++; if (rate(c, M, Array(36).fill(0)).some((x) => !x[0])) wait.push([k, (k > 33 ? 8 : 4) - v[k]]); } } } }
    else if (me && !done && !held) { sh = away(cnt(h), m); if (sh < 1) { const v = seen(S, s); wait = waits(S, s).map((k) => [k, 4 - v[k]]); if (barred(S, s)) note = 'You passed up or discarded a winning tile, so for now you can only win by drawing one yourself.'; else if (y !== 'easy' && !wait.some(([k]) => prize(S, s, k, nx(s)))) note = y === 'hk' ? 'As it stands, this hand isn’t worth the 3 points you need when someone discards the tile.' : 'This hand has no scoring element yet, so you can’t win on a discard.'; } }
    return { style: y, turn: S.ph === 'claim' ? (my ? [s] : []) : S.turn, hold: S.ph === 'claim' && S.turn.some((i) => i !== s) ? 1 : 0, ph: S.ph, h: h.sort((a, b) => a - b), drew: t ? S.drew : null, at: S.at, disc: S.disc, meld: S.meld, fl: S.fl || [[], [], [], []], wall: S.wall.length, wd: [0, 1, 2, 3].map((i) => wind(S, i)), rd: Math.floor((S.no - (done ? 1 : 0)) / 4) % 4, no: S.no, deals: S.deals, tot: S.tot, last: S.last, cl: my && S.ph === 'claim' ? S.cl[s] : null,
      can: t ? { win: (S.drew !== null || y === 'us') && prize(S, s, S.drew, -1) ? 1 : 0, kong: S.drew !== null ? kongs(S, s) : [], swap: swaps(S, s), ri: ready(S, s), only: S.rc && S.rc[s] ? 1 : 0 } : null, tip: t ? toss(S, s, h, M) : null, sh, wait, note, near, res: S.res, show: done ? S.h.map((x) => x.slice().sort((a, b) => a - b)) : null, ev: S.ev,
      ...(y === 'jp' ? { dora: S.dead.slice(0, S.dn), rc: S.rc.map((x) => (x ? x.at : -1)), sticks: S.sticks } : {}), ...(y === 'us' ? { pz: S.pz, sent: S.ph === 'swap' && me && !my ? 1 : 0, got: me && S.got && S.ph !== 'done' && !S.disc.some((d) => d.length) ? S.got[s] : null } : {}) };
  },
  bot(S, s) {
    const h = S.h[s], M = S.meld[s], y = st(S);
    if (y === 'us') {
      const c = cnt(h, 36), v = seen(S, s, 36); if (S.ph === 'swap') { const T = []; for (let i = 0; i < 3; i++) { const U = worth(c, M, v); let b = null; for (let k = 0; k < 35; k++) if (c[k] && (b === null || U[k] < U[b])) b = k; T.push(b); c[b]--; } return { tiles: T }; }
      if (S.ph === 'claim') { const o = S.cl[s], k = S.last.k; if (o.win) return { a: 'win' }; const b = rate(c, M, v)[0], now = b ? b[0] : 99; let g = null; for (const n of o.set || []) { const r = Math.min(c[k], n - 1), j = n - 1 - r, d = c.slice(), w = v.slice(); d[k] -= r; d[35] -= j; w[k] = Math.min(4, w[k]); const z = rate(d, M.concat({ t: 's', k, n, j }), w)[0]; if (z && z[0] < now && (!g || z[0] < g[1])) g = [n, z[0]]; } return g && now < 6 ? { a: 'set', n: g[0] } : { a: 'pass' }; }
      if (prize(S, s, S.drew, -1)) return { a: 'win' }; const W2 = swaps(S, s); if (W2.length) { const now = rate(c, M, v)[0]; for (const w of W2) { const d = c.slice(); d[w.k]--; d[35]++; const own = M.map((x, i) => (w.o === s && w.i === i ? { ...x, j: x.j - 1 } : x)), z = rate(d, own, v)[0]; if (z && now && z[0] <= now[0]) return { a: 'swap', o: w.o, i: w.i }; } } return { c: toss(S, s, h, M).k };
    }
    if (S.ph === 'claim') { const o = S.cl[s], k = S.last.k, c = cnt(h), now = cost(S, s, c, M), m = M.length; if (o.win) return { a: 'win' }; const aft = (ks, x) => { const q = h.slice(); for (const z of ks) del(q, z); return toss(S, s, q, M.concat(x)).d; }, dr = dear(S, s, k); if (o.pung && (dr || m || now < 3.5)) { const d = aft([k, k], { t: 'p', k }); if (d < now || (dr && y !== 'hk' && d <= now + 1)) return { a: o.kong && dr ? 'kong' : 'pung' }; } if (o.chow && (m || now < 3)) { const L = o.chow.map((lo) => [lo, aft([lo, lo + 1, lo + 2].filter((z) => z !== k), { t: 'c', k: lo })]).sort((a, b) => a[1] - b[1]); if (L[0][1] < now) return { a: 'chow', lo: L[0][0] }; } return { a: 'pass' }; }
    if (S.drew !== null) { if (prize(S, s, S.drew, -1)) return { a: 'win' }; for (const k of kongs(S, s)) { const c = cnt(h), d = toss(S, s, h, M).d, add = c[k] === 1; c[k] = 0; if (cost(S, s, c, add ? M : M.concat({ t: 'q', k })) <= d) return { a: 'kong', k }; } }
    if (S.rc && S.rc[s]) return { c: S.drew }; const k = toss(S, s, h, M).k; return ready(S, s).includes(k) ? { c: k, r: 1 } : { c: k };
  },
};

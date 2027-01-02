// mylocalcircle.us: play (Jan 1): games with friends. Keeps the tables in private.play_games and runs the rules in engine.mjs, so a player's
// browser only ever gets what that player may see. Members start games; anyone with the link can sit down with a first name.
//   POST { a, t, g, ... }   a: new, list, get, join, start, move, auto, leave, end, again   t: game token   g: a guest's own random key (never shown to others)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { CARD } from "./mjcard.mjs";
import { act, bot, drop1, GAMES, join, run, start, view } from "./engine.mjs";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20 }), URL0 = Deno.env.get("SUPABASE_URL")!, PUB = Deno.env.get("SUPABASE_ANON_KEY") || "";
// deno-lint-ignore no-explicit-any
type J = any;
const H = { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
const send = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
class Say extends Error {}
const BOTS = ["Ava", "Ben", "Cruz", "Dee", "Eli"];
const tok = () => "g-" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, "-").replace(/\//g, "_");
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("play|" + s)))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
const clean = (s: unknown) => String(s ?? "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);

async function who(req: Request, g: unknown): Promise<{ u: string | null; k: string | null }> {
  const a = req.headers.get("authorization") || "";
  if (/^Bearer eyJ/.test(a)) { const r = await fetch(URL0 + "/auth/v1/user", { headers: { Authorization: a, apikey: PUB || req.headers.get("apikey") || "" }, signal: AbortSignal.timeout(8000) }).catch(() => null); const j = r?.ok ? await r.json().catch(() => null) : null; if (j?.id) return { u: j.id, k: null }; }
  return { u: null, k: typeof g === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(g) ? await hash(g) : null };
}
const nameOf = async (u: string) => { const [p] = await sql`select coalesce(nullif(trim(first_name), ''), nullif(trim(display_name), '')) n from public.profiles where id = ${u}`; return clean(p?.n) || "Player"; };
const people = (S: J[]) => S.filter((s) => !s.b), uids = (S: J[]) => [...new Set(S.filter((s) => s.u && !s.hid).map((s) => s.u))];
const won = (g: string, s: J): number[] => {   // who leads when a game is stopped early
  if (g === "poker") { const m = Math.max(...s.P.map((p: J) => p.ch + (s.ph === "bet" ? p.put : 0))); return s.P.map((p: J, i: number) => [p.ch + (s.ph === "bet" ? p.put : 0), i]).filter(([c]: number[]) => c === m).map(([, i]: number[]) => i); }
  if (g === "mahjong") { const m = Math.max(...s.tot); return [0, 1, 2, 3].filter((i) => s.tot[i] === m); }
  if (g === "hearts") { const m = Math.min(...s.tot); return [0, 1, 2, 3].filter((i) => s.tot[i] === m); } const [a, b] = s.team; return a === b ? [] : a > b ? [0, 2] : [1, 3];
};
function out(r: J, me: number, u: string | null) {
  const s = r.state; return { t: r.token, g: r.game, name: GAMES[r.game as keyof typeof GAMES].name, opts: r.opts, host: !!u && r.host === u, me, v: r.v, idle: Math.round((Date.now() - +new Date(r.moved_at)) / 1000), seats: r.seats.map((x: J) => ({ n: x.n, b: x.b ? 1 : 0, on: x.b || Date.now() - (x.at || 0) < 45000 ? 1 : 0 })), st: !s ? "wait" : s.over ? "over" : "play", s: s ? view(s, me) : null };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H }); if (req.method !== "POST") return send({ error: "Not allowed." }, 405);
  const q: J = await req.json().catch(() => ({})); if (JSON.stringify(q).length > 6000) return send({ error: "Too much at once." }, 400);
  try {
    if (q.a === "card") return send({ card: CARD.map(([s, g, v, d, c]) => [s, g, v, d, c ? 1 : 0]) });   // the American mahjong hands, for the help panel
    const { u, k } = await who(req, q.g);
    if (q.a === "list") {
      if (!u) return send({ games: [] }); const L = await sql`select * from private.play_games where uids @> array[${u}]::uuid[] order by moved_at desc limit 40`;
      return send({ games: L.map((r) => { const me = r.seats.findIndex((x: J) => x.u === u), s = r.state; return { t: r.token, g: r.game, name: GAMES[r.game as keyof typeof GAMES].name, opts: r.opts, st: !s ? "wait" : s.over ? "over" : "play", at: r.moved_at, seats: r.seats.map((x: J) => ({ n: x.n, b: x.b ? 1 : 0 })), me, turn: !!s && !s.over && (s.turn.includes(me) || s.ph === "done" || !!s.ms && !s.ms[me]), won: s?.over ? (s.over.win.length ? s.over.win.includes(me) : null) : undefined }; }) });
    }
    if (q.a === "new") {
      if (!u) throw new Say("Sign in to start a game."); const G = GAMES[q.game as keyof typeof GAMES] as J; if (!Object.hasOwn(GAMES, q.game) || !G) throw new Say("Pick a game.");
      const [c] = await sql`select count(*)::int n from private.play_games where host = ${u} and created_at > now() - interval '1 day'`; if (c.n >= 40) throw new Say("That’s a lot of games for one day. Try again tomorrow.");
      await sql`delete from private.play_games where moved_at < now() - interval '60 days'`;
      const o = q.opts || {}, opts: J = {}; if (typeof o.level === "string") opts.level = o.level.slice(0, 8); if (typeof o.style === "string") opts.style = o.style.slice(0, 8); for (const x of ["size", "goal", "deals"]) if (Number.isInteger(o[x])) opts[x] = o[x];
      const seats = [{ n: await nameOf(u), u, at: Date.now() }], t = tok(), st = G.race ? start(q.game, 1, opts) : null;
      const [r] = await sql`insert into private.play_games (token, game, opts, host, seats, uids, state) values (${t}, ${q.game}, ${sql.json(opts)}, ${u}, ${sql.json(seats)}, ${[u]}::uuid[], ${st ? sql.json(st as J) : null}) returning *`; return send(out(r, 0, u));
    }
    if (typeof q.t !== "string" || !/^g-[A-Za-z0-9_-]{20,30}$/.test(q.t)) throw new Say("This game link isn’t complete.");
    const mine = (x: J) => !x.b && ((u && x.u === u) || (k && x.k === k));
    if (q.a === "get") {
      const [r] = await sql`select * from private.play_games where token = ${q.t}`; if (!r) return send({ gone: 1 }); const me = r.seats.findIndex(mine);
      if (me >= 0 && Date.now() - (r.seats[me].at || 0) > 20000) { await sql`update private.play_games set seats = jsonb_set(seats, ${[String(me), "at"]}::text[], ${sql.json(Date.now())}) where token = ${q.t} and seats->${me}->>'n' = ${r.seats[me].n}`; r.seats[me].at = Date.now(); }
      return send(out(r, me, u));
    }
    const name = u ? await nameOf(u) : clean(q.name);
    const r = await sql.begin(async (tx) => {
      const [r] = await tx`select * from private.play_games where token = ${q.t} for update`; if (!r) throw new Say("This game has ended."); const G = GAMES[r.game as keyof typeof GAMES] as J, S: J[] = r.seats; let me = S.findIndex(mine), s = r.state, moved = true; const isBot = (i: number) => !!S[i]?.b, host = u === r.host;
      const need = () => { if (me < 0) throw new Say("Join the game first."); }; const rule = (f: () => void) => { try { f(); } catch (e) { throw new Say((e as Error).message); } };
      if (q.a === "join") {
        if (me >= 0) { S[me].hid = false; } else {
          if (!u && !k) throw new Say("This browser is blocking guest play. Sign in instead."); if (!name) throw new Say("Type your first name."); if (s?.over && !G.race) throw new Say("This game is already over.");
          const seat = { n: S.some((x) => x.n.toLowerCase() === name.toLowerCase()) ? name.slice(0, 21) + " " + (S.length + 1) : name, u: u || undefined, k: u ? undefined : k, at: Date.now() };
          if (S.length < G.max && (!s || G.race)) { S.push(seat); if (G.race) join(s); me = S.length - 1; } else { const b = S.findIndex((x) => x.b); if (b < 0) throw new Say("Every seat is taken."); S[b] = seat; me = b; }
          if (!s && !G.bots && S.length === G.max) s = start(r.game, S.length, r.opts); else if (!s && G.bots && r.game !== "poker" && S.length === 4) { s = start(r.game, 4, r.opts); }
        }
      } else if (q.a === "start") {
        if (!host) throw new Say("Only the person who set up the game can start it."); if (s) throw new Say("It has already started."); if (!G.bots) throw new Say("Waiting for someone to join.");
        const want = r.game === "poker" ? Math.max(S.length, Math.min(6, q.bots ? Math.max(4, S.length + 1) : S.length)) : 4; if (want < 2) throw new Say("You need at least two players."); const free = BOTS.filter((n) => !S.some((x) => x.n === n)); while (S.length < want) S.push({ n: free.shift()!, b: 1 }); s = start(r.game, S.length, r.opts); run(s, isBot);
      } else if (q.a === "move") { need(); if (!s) throw new Say("The game hasn’t started."); rule(() => act(s, me, q.m)); rule(() => run(s, isBot)); if (G.race && q.m?.a === "p") moved = false; }
      else if (q.a === "auto") { need(); if (!s || s.over || !G.bots || !s.turn.length) throw new Say("There’s nobody to play for."); if (Date.now() - +new Date(r.moved_at) < 60000) throw new Say("Give them a minute first."); for (const i of s.turn.slice()) if (i !== me && s.turn.includes(i)) rule(() => act(s, i, bot(s, i))); run(s, isBot); }
      else if (q.a === "end") { need(); if (!host) throw new Say("Only the person who set up the game can end it."); if (!s || s.over || !G.bots) throw new Say("There’s nothing to end."); s.over = { win: won(r.game, s), why: "ended" }; s.turn = []; }
      else if (q.a === "again") { need(); if (!s?.over) throw new Say("Finish this one first."); const o = { ...r.opts }; if (r.game === "chess" || r.game === "go") o.w = 1 - (r.game === "chess" ? s.w : s.B); for (const x of S) x.hid = false; s = start(r.game, S.length, o); run(s, isBot); }
      else if (q.a === "leave") {
        need(); if (!s && host) { await tx`delete from private.play_games where token = ${q.t}`; return null; }
        if (!s) S.splice(me, 1); else if (s.over) S[me].hid = true; else if (G.race) { S.splice(me, 1); if (S.length) drop1(s, me); } else if (G.bots) { S[me] = { n: BOTS.find((n) => !S.some((x) => x.n === n)) || "Computer", b: 1 }; if (people(S).length) run(s, isBot); } else { rule(() => act(s, me, { a: "resign" })); S[me].hid = true; }
        if (!people(S).some((x) => !x.hid)) { await tx`delete from private.play_games where token = ${q.t}`; return null; } me = -1;
      } else throw new Say("That isn’t something I can do.");
      if (me >= 0) S[me].at = Date.now();
      const [n] = await tx`update private.play_games set seats = ${tx.json(S)}, uids = ${uids(S)}::uuid[], state = ${s ? tx.json(s) : null}, v = v + 1, moved_at = ${moved ? new Date() : r.moved_at} where token = ${q.t} returning *`; return { n, me };
    });
    return send(r ? out(r.n, r.me, u) : { gone: 1 });
  } catch (e) { if (e instanceof Say) return send({ error: e.message }, 400); console.log("play:", String(e), (e as Error).stack?.slice(0, 300)); return send({ error: "Something went wrong. Please try again." }, 500); }
});

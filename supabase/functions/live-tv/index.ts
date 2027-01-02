// mylocalcircle.us: which live stream is a TV channel showing right now? (Jan 2). GET ?ch=UC...,UC... -> { at, live: { channel: videoId | null } }.
// Why: YouTube's own "whatever is live" player refuses a channel that runs several live shows at once, and a stream's ID changes when the station restarts it.
// How: the known stream is checked with YouTube's official service (one small question for all of them, every 10 minutes); only when it has ended does it look
// through the channel's list of live shows, and after that a search, at most every 3 hours (100 of the 10,000 a day). Only channels this site already shows. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 }), KEY = Deno.env.get("YOUTUBE_KEY") || "", API = "https://www.googleapis.com/youtube/v3/";
// deno-lint-ignore no-explicit-any
type Any = any;
// national channels with the stream each was last seen on; a channel not listed here isn't looked up
// (the last three are local stations that stream around the clock, KTVU FOX 2 first)
const KNOWN: Record<string, string> = { "UCVhtkN7-c8mA8GXEoxS4YQw": "", UCinjnmQEwCddOudyCC1v7qA: "", "UC-BSVXejMFhhml4V_VyoGxg": "", UCIALMKvObZNtJ6AmdCLP7Lg: "QB5BNdBFujE", "UCEAZeUIeJs0IjQiqTCdVSIg": "KQp-e_XQnDE", UCeY0bbntWzzVIaj2z3QigXg: "SqO0I8_51YI",
  UCknLrEdhRCp1aegoMqRaCZg: "LuKwFajn37U", "UCQfwfsi5VrQ8yKZ-UWmAEFg": "HvZt-nh9sGg", "UCNye-wNBqNL5ZzHSJj3l8Bg": "gCNeDWCI0vo" };
const ALLOW = new Set(Object.keys(KNOWN));
type Row = { id: string | null; ok: number; looked: number };
const send = (b: unknown, s = 200, age = 0) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Content-Type": "application/json", "Cache-Control": age ? `public, max-age=${age}` : "no-store" } });
async function yt(p: string, q: Record<string, string>): Promise<Any> { const r = await fetch(API + p + "?" + new URLSearchParams({ ...q, key: KEY }), { signal: AbortSignal.timeout(8000) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error("youtube " + (d?.error?.errors?.[0]?.reason || r.status)); return d; }
// of these videos, the ones on the air now that may play here; the longest-running first (the round-the-clock stream), then the most watched
async function onAir(ids: string[]): Promise<Map<string, Any>> {
  const out = new Map<string, Any>(); if (!ids.length) return out;
  const L = ((await yt("videos", { part: "snippet,status,liveStreamingDetails,contentDetails", id: ids.slice(0, 50).join(","), maxResults: "50" })).items || []).filter((v: Any) => { const g = v.contentDetails?.regionRestriction; return v.snippet?.liveBroadcastContent === "live" && v.status?.embeddable && v.status?.privacyStatus === "public" && !v.liveStreamingDetails?.actualEndTime && !(g && ((g.allowed && !g.allowed.includes("US")) || g.blocked?.includes("US"))); });
  const full = (v: Any) => /24\/?7|\blive (tv|stream|news)\b|watch .* live|news now|livestream/i.test(v.snippet.title) ? 1 : 0;
  L.sort((a: Any, b: Any) => full(b) - full(a) || +(b.liveStreamingDetails?.concurrentViewers || 0) - +(a.liveStreamingDetails?.concurrentViewers || 0)); for (const v of L) out.set(v.id, v); return out;
}
let memo: { at: number; d: Record<string, Row> } | null = null, busy: Promise<Record<string, Row>> | null = null;
async function load(): Promise<Record<string, Row>> {
  if (memo) return memo.d; const o = (await sql`select items from private.legis_cache where state = 'LIVETV'`.catch(() => []))[0]; const d: Record<string, Row> = o?.items || {}; for (const c in KNOWN) d[c] ||= { id: KNOWN[c] || null, ok: 0, looked: 0 }; return d;
}
async function refresh(want: string[]): Promise<Record<string, Row>> {
  const d = { ...(await load()) }, now = Date.now(); for (const c of want) d[c] ||= { id: null, ok: 0, looked: 0 };
  const due = want.filter((c) => now - d[c].ok > 10 * 60e3 && !(d[c].id === null && now - d[c].looked < 3 * 36e5)); if (!due.length) { memo = { at: now, d }; return d; }
  const air = await onAir(due.map((c) => d[c].id).filter(Boolean) as string[]); let n = 0;
  for (const c of due) {
    if (d[c].id && air.has(d[c].id!)) { d[c] = { ...d[c], ok: now }; continue; }
    if (now - d[c].looked < 3 * 36e5) { d[c] = { ...d[c], id: null }; continue; } if (++n > 4) continue;   // four searches a visit at most
    try {   // the channel's own list of live shows first (one small question), a full search only if that has none
      const l = await yt("playlistItems", { part: "contentDetails", playlistId: "UULV" + c.slice(2), maxResults: "30" }).catch(() => ({ items: [] })), g = await onAir((l.items || []).map((i: Any) => i.contentDetails?.videoId).filter(Boolean)); if (g.size) { d[c] = { id: [...g.keys()][0], ok: now, looked: d[c].looked }; continue; }
      const r = await yt("search", { part: "id", channelId: c, eventType: "live", type: "video", maxResults: "15" }), f = await onAir((r.items || []).map((i: Any) => i.id?.videoId).filter(Boolean)); d[c] = { id: [...f.keys()][0] || null, ok: f.size ? now : 0, looked: now }; } catch (e) { console.error("live-tv", c, String((e as Error).message)); d[c] = { ...d[c], looked: now - 2.5 * 36e5 }; }
  }
  memo = { at: now, d }; await sql`insert into private.legis_cache (state, fetched_at, items) values ('LIVETV', now(), ${sql.json(d as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch((e) => console.error("save", String(e))); return d;
}
Deno.serve(async (req) => {
  if (req.method !== "GET") return send({ error: "method" }, 405); const ch = [...new Set((new URL(req.url).searchParams.get("ch") || "").split(","))].filter((c) => ALLOW.has(c)).slice(0, 12); if (!ch.length) return send({ error: "channel" }, 400);
  try { const d = await (busy ? busy.then(() => refresh(ch)) : (busy = refresh(ch).finally(() => { busy = null; }))); return send({ at: Date.now(), live: Object.fromEntries(ch.map((c) => [c, d[c]?.id || null])) }, 200, 120); } catch (e) { console.error("live-tv", String((e as Error).message || e).slice(0, 200)); return send({ error: "busy" }, 502); }
});

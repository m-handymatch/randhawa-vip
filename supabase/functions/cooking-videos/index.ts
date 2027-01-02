// mylocalcircle.us: cooking and recipe videos from around the world, for the "Cooking videos" panel.
//
// Asks YouTube's official service (YOUTUBE_KEY) for the newest uploads of well-known cooking channels and returns each clip's video ID,
// title, channel, cuisine and date; when that doesn't answer, the channels' public upload feeds are the backup (YouTube often refuses those
// to servers, which is why this panel used to fail). Clips play in YouTube's own player. Nothing about visitors is read or kept.
// One saved list for everybody (private.health_local), renewed every 2 hours: about 14 small questions each time, under 200 of the 10,000 a day.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });
const YT = Deno.env.get("YOUTUBE_KEY") || "", API = "https://www.googleapis.com/youtube/v3/", FRESH = 2 * 3600e3;
const KEY = "cooking-videos";      // the last good list, in private.health_local, for when YouTube does not answer

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);

type Src = { id: string; by: string; cuisine: string };
const SOURCES: Src[] = [
  { id: "UCbpMy0Fg74eXXkvxJrtEn3w", by: "Bon Appétit", cuisine: "American" },
  { id: "UCRIZtPl9nb9RiXc9btSTQNw", by: "Food Wishes", cuisine: "American" },
  { id: "UCxAS_aK7sS2x_bqnlJHDSHw", by: "America's Test Kitchen", cuisine: "American" },
  { id: "UCJHA_jMfCvEnv-3kRjTCQXw", by: "Binging with Babish", cuisine: "American" },
  { id: "UChBEbMKI1eCcejTtmI32UEw", by: "Joshua Weissman", cuisine: "American" },
  { id: "UCTvYEid8tmg0jqGPDkehc_Q", by: "Preppy Kitchen", cuisine: "Baking" },
  { id: "UCIEv3lZ_tNXHzL3ox-_uUGQ", by: "Gordon Ramsay", cuisine: "British" },
  { id: "UCChqsCRFePrP2X897iQkyAA", by: "Kabita's Kitchen", cuisine: "Indian" },
  { id: "UCgoxyzvouZM-tCgsYzrYtyg", by: "Nisha Madhulika", cuisine: "Indian" },
  { id: "UC54SLBnD5k5U3Q6N__UjbAw", by: "Chinese Cooking Demystified", cuisine: "Chinese" },
  { id: "UC8gFadPgK2r1ndqLI04Xvvw", by: "Maangchi", cuisine: "Korean" },
  { id: "UCJFp8uSYCjXOMnkUyb3CQ3Q", by: "Tasty", cuisine: "Quick" },
];
const SKIP = /\b(live|livestream|podcast|q&a|giveaway|merch|trailer|announcement|vlog)\b/i;

let memo: { at: number; body: unknown } | null = null;      // at is set back when showing an older list, so YouTube is asked again in 5 minutes

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
function decode(s: string): string {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

type Clip = { id: string; title: string; at: string | null; by: string; cuisine: string };
// deno-lint-ignore no-explicit-any
async function ask(p: string, q: Record<string, string>): Promise<any> {
  const r = await fetch(API + p + "?" + new URLSearchParams({ ...q, key: YT }), { signal: AbortSignal.timeout(8000) }), d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("youtube " + (d?.error?.errors?.[0]?.reason || r.status)); return d;
}
// the channel's uploads list has the channel's own ID with UU in front
async function official(s: Src): Promise<Clip[]> {
  const d = await ask("playlistItems", { part: "snippet,contentDetails", playlistId: "UU" + s.id.slice(2), maxResults: "25" });
  // deno-lint-ignore no-explicit-any
  return (d.items || []).map((i: any) => ({ id: i.contentDetails?.videoId, title: decode(String(i.snippet?.title || "")), at: i.contentDetails?.videoPublishedAt || null, by: s.by, cuisine: s.cuisine }))
    .filter((v: Clip) => /^[\w-]{11}$/.test(v.id || "") && v.title && !SKIP.test(v.title) && !/#shorts?\b/i.test(v.title));
}
// keeps clips that may play on other sites and aren't Shorts (a minute or less) or upcoming
async function playable(lists: Clip[][]): Promise<Clip[][]> {
  const ids = lists.flat().map((v) => v.id), ok = new Set<string>();
  for (let i = 0; i < ids.length; i += 50) for (const v of (await ask("videos", { part: "status,contentDetails,snippet", id: ids.slice(i, i + 50).join(","), maxResults: "50" })).items || []) {
    const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(v.contentDetails?.duration || ""), sec = m ? +(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0) : 0;
    if (v.status?.embeddable && v.status?.privacyStatus === "public" && (v.snippet?.liveBroadcastContent || "none") === "none" && sec > 62) ok.add(v.id);
  }
  return lists.map((L) => L.filter((v) => ok.has(v.id)).slice(0, 15));
}
async function collect(): Promise<Clip[][]> {
  if (YT) {
    try {
      const L = await Promise.all(SOURCES.map((s) => official(s).catch((e) => { console.error("cooking", s.by, String((e as Error).message)); return [] as Clip[]; })));
      if (L.filter((l) => l.length).length >= 3) return await playable(L);
    } catch (e) { console.error("cooking", String((e as Error).message)); }
  }
  return (await Promise.all(SOURCES.map((s) => readFeed(s).catch(() => ({ name: null, items: [] }))))).map((f) => f.items as Clip[]);
}

async function readFeed(s: Src) {
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + s.id, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return { name: null, items: [] };
  const x = await r.text();
  const name = decode((x.match(/<author>\s*<name>([^<]*)<\/name>/) || [])[1] || "");
  const items = x.split("<entry>").slice(1).map((e) => {
    const id = (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
    const title = decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
    const at = (e.match(/<published>([^<]+)<\/published>/) || [])[1] || null;
    const isShort = /\/shorts\//.test(e) || /#shorts?\b/i.test(title);
    return { id, title, at, by: s.by, cuisine: s.cuisine, isShort };
  }).filter((v) => v.id && v.title && !SKIP.test(v.title) && !v.isShort).slice(0, 15)
    .map(({ isShort: _s, ...v }) => v);
  return { name, items };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  if (new URL(req.url).searchParams.get("check") === "1") {
    const res = await Promise.all(SOURCES.map(async (s) => { const f = await readFeed(s).catch(() => ({ name: null, items: [] })); return { by: s.by, feedName: f.name, n: f.items.length }; }));
    return new Response(JSON.stringify(res), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (!memo || Date.now() - memo.at > 60 * 60e3) {     // another copy of this function may have asked already: use its list
    try { const [o] = await sql`select body, fetched_at from private.health_local where k = ${KEY}`; if (o && Date.now() - +new Date(o.fetched_at) < FRESH && o.body?.items?.length) memo = { at: Date.now(), body: o.body }; } catch (e) { console.error("read", String(e)); }
  }
  if (!memo || Date.now() - memo.at > 60 * 60e3) {
    const lists = await collect();
    // take turns across channels, newest first within each, so no single channel fills the panel
    lists.forEach((L) => L.sort((a, b) => Date.parse(b.at || "0") - Date.parse(a.at || "0")));
    const items = [];
    for (let i = 0; i < 15; i++) for (const L of lists) if (L[i]) items.push(L[i]);
    if (items.length) {
      memo = { at: Date.now(), body: { at: new Date().toISOString(), items: items.slice(0, 70) } };
      try { await sql`insert into private.health_local (k, body, fetched_at) values (${KEY}, ${sql.json(memo.body as never)}, now()) on conflict (k) do update set body = excluded.body, fetched_at = now()`; } catch (e) { console.error("save", String(e)); }
    } else {
      console.error("no channel answered");
      // show the last good list for up to a day (saved: true tells the site monitor YouTube is still down); after that no videos, and the panel shows recipes
      let last = memo?.body as { at: string | null; items: unknown[] } | undefined;
      if (!last?.items.length) { try { const [o] = await sql`select body from private.health_local where k = ${KEY}`; last = o?.body; } catch (e) { console.error("read", String(e)); } }
      const fresh = last?.at && Date.now() - Date.parse(last.at) < 24 * 3600e3;
      memo = { at: Date.now() - 55 * 60e3, body: { at: fresh ? last!.at : null, items: fresh ? last!.items : [], saved: true } };
    }
  }
  return new Response(JSON.stringify(memo.body), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": (memo.body as { saved?: boolean }).saved ? "public, max-age=120" : "public, max-age=1800" } });
});

// mylocalcircle.us: short talks about work, for the "Your day" panel. Same way as cooking-videos: public YouTube upload feeds, no key, no scraping;
// clips play in YouTube's own player. Channels that cover many subjects only show clips whose title is about work. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });
const KEY = "day-videos";      // the last good list, in private.health_local, for when YouTube does not answer

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);

type Src = { id: string; by: string; all?: boolean };
const SOURCES: Src[] = [
  { id: "UCWo4IA01TXzBeGJJKWHOG9g", by: "Harvard Business Review", all: true },
  { id: "UCAuUUnT6oDeKwE6v1NGQxug", by: "TED" },
  { id: "UCsT0YIqwnpJCM-mx7-gSA4Q", by: "TEDx Talks" },
  { id: "UCG-KntY7aVnIGXYEBQvmBAQ", by: "Thomas Frank" },
  { id: "UCoOae5nYA7VqaXzerajD0lg", by: "Ali Abdaal" },
  { id: "UCGwuxdEeCf0TIA2RbPOj-8g", by: "Stanford Graduate School of Business" },
];
const WORK = /\b(work(ing|place|day|life|load|ers?)?|jobs?|careers?|boss|manag(e|er|ers|ing|ement)|leaders?(hip)?|teams?|meetings?|productiv\w*|focus|procrastinat\w*|habits?|goals?|burnout|colleagues?|cowork\w*|interviews?|resumes?|negotiat\w*|deadlines?|time management|organi[sz]ed|company|culture|feedback|motivat\w*|hired?|salary|raise|promotion|email|office|remote|communicat\w*|presentation|public speaking|networking|skills?|systems?)\b/i;
const SENSITIVE = /\b(trump|biden|election|democrat\w*|republican\w*|war|suicide|abus\w*|murder|deleting this video)\b/i;
const SKIP = /\b(live|livestream|podcast|q&a|podcast|ep ?\d+|giveaway|merch|trailer|announcement|vlog)\b/i;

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
    return { id, title, at, by: s.by, isShort };
  }).filter((v) => v.id && v.title && !SKIP.test(v.title) && !SENSITIVE.test(v.title) && !v.isShort && (s.all || WORK.test(v.title))).slice(0, 15)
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
  if (!memo || Date.now() - memo.at > 60 * 60e3) {
    const lists = (await Promise.all(SOURCES.map((s) => readFeed(s).catch(() => ({ name: null, items: [] }))))).map((f) => f.items);
    // take turns across channels, newest first within each, so no single channel fills the panel
    lists.forEach((L) => L.sort((a, b) => Date.parse(b.at || "0") - Date.parse(a.at || "0")));
    const items = [];
    for (let i = 0; i < 15; i++) for (const L of lists) if (L[i]) items.push(L[i]);
    if (items.length) {
      memo = { at: Date.now(), body: { at: new Date().toISOString(), items: items.slice(0, 40) } };
      try { await sql`insert into private.health_local (k, body, fetched_at) values (${KEY}, ${sql.json(memo.body as never)}, now()) on conflict (k) do update set body = excluded.body, fetched_at = now()`; } catch (e) { console.error("save", String(e)); }
    } else {
      console.error("no channel answered");
      // show the last good list for up to a day (saved: true tells the site monitor YouTube is still down); after that no videos, and the panel leaves that card out
      let last = memo?.body as { at: string | null; items: unknown[] } | undefined;
      if (!last?.items.length) { try { const [o] = await sql`select body from private.health_local where k = ${KEY}`; last = o?.body; } catch (e) { console.error("read", String(e)); } }
      const fresh = last?.at && Date.now() - Date.parse(last.at) < 24 * 3600e3;
      memo = { at: Date.now() - 55 * 60e3, body: { at: fresh ? last!.at : null, items: fresh ? last!.items : [], saved: true } };
    }
  }
  return new Response(JSON.stringify(memo.body), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": (memo.body as { saved?: boolean }).saved ? "public, max-age=120" : "public, max-age=1800" } });
});

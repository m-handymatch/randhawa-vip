// mylocalcircle.us: Your money's market TV (Dec 29): new clips from financial TV and market experts.
//
// Reads the public YouTube upload feeds of the networks' own channels (no API key, no scraping) and returns each clip's
// video ID, title, channel and date. Clips play in YouTube's own player. YouTube's oEmbed answers whether a clip may be
// played on other sites; clips that may not are left out. Nothing about visitors is read or kept. Saved 15 minutes.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
type Src = { id: string; by: string; all?: boolean };
const SOURCES: Src[] = [
  { id: "UCIALMKvObZNtJ6AmdCLP7Lg", by: "Bloomberg Television" },
  { id: "UCrp_UI8XtuYfpiqluWLD7Lw", by: "CNBC Television" },
  { id: "UCEAZeUIeJs0IjQiqTCdVSIg", by: "Yahoo Finance" },
  { id: "UCCXoCcu9Rp7NPbTzIvogpZg", by: "Fox Business" },
  { id: "UCBRpqrzuuqE8TZcWw75JSdw", by: "The Compound", all: true },
  { id: "UCAzhpt9DmG6PnHXjmJTvRGQ", by: "Federal Reserve", all: true },
];
// the networks also post politics and general news: keep what is about money
const MONEY = /\b(stocks?|markets?|fed|fomc|powell|rates?|yields?|inflation|cpi|econom\w*|recession|invest\w*|earnings|bonds?|treasur\w+|dollar|oil|gold|silver|crypto\w*|bitcoin|trad(e|er|ers|ing)|tariffs?|banks?|housing|mortgages?|jobs|payrolls?|nasdaq|dow|s&p|etfs?|ipos?|shares|rally|sell-?off|bulls?|bears?|valuations?|wall street|portfolio|hedge|retail sales|nvidia|tesla|apple|microsoft|amazon|cramer|analysts?|outlook|ceo|spending|debt|deficit|budget|retire\w*|401\(?k\)?)\b/i;
let memo: { at: number; body: unknown } | null = null;

function cors(origin: string | null): Record<string, string> {
  return { "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
function decode(s: string): string {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
async function readFeed(s: Src) {
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + s.id, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return { name: null, items: [] };
  const x = await r.text(), name = decode((x.match(/<author>\s*<name>([^<]*)<\/name>/) || [])[1] || "");
  const all = x.split("<entry>").slice(1).map((e) => ({
    id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1], title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ""),
    at: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || "", by: s.by, short: /\/shorts\//.test(e) || /#shorts?\b/i.test(e.slice(0, 600)),
  })).filter((v) => v.id && v.title && !v.short && !/\blive(stream)?\b|\blive:/i.test(v.title) && Date.now() - Date.parse(v.at) < (s.all ? 21 : 4) * 864e5);
  return { name, items: (s.by === "Federal Reserve" ? all.filter((v) => /fomc|press conference|econom|outlook|inflation|chair\b/i.test(v.title) && !/supervision/i.test(v.title)).slice(0, 2) : s.all ? all : all.filter((v) => MONEY.test(v.title))).map(({ short: _s, ...v }) => v) };
}
async function plays(id: string): Promise<boolean> {
  const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id), { signal: AbortSignal.timeout(6000) }).catch(() => null);
  await r?.body?.cancel(); return !!r && r.ok;
}

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("Origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: h });
  if (new URL(req.url).searchParams.get("check") === "1") {
    const res = await Promise.all(SOURCES.map(async (s) => { const f = await readFeed(s).catch(() => ({ name: null, items: [] as { id: string; title: string; at: string }[] })); return { by: s.by, feedName: f.name, n: f.items.length, newest: f.items[0], plays: f.items[0] ? await plays(f.items[0].id) : null }; }));
    return new Response(JSON.stringify(res), { headers: { ...h, "Cache-Control": "no-store" } });
  }
  if (!memo || Date.now() - memo.at > 15 * 60e3) {
    const lists = (await Promise.all(SOURCES.map((s) => readFeed(s).catch(() => ({ name: null, items: [] }))))).map((f) => f.items.slice(0, 5));
    const flat = lists.flat(), ok = await Promise.all(flat.map((v) => plays(v.id))), good = new Set(flat.filter((_, i) => ok[i]).map((v) => v.id));
    const L = lists.map((x) => x.filter((v) => good.has(v.id)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))), items = [];
    for (let i = 0; i < 4; i++) items.push(...L.map((x) => x[i]).filter(Boolean).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)));   // one from each in turn
    if (items.length) memo = { at: Date.now(), body: { at: new Date().toISOString(), items } };
    else if (!memo) return new Response(JSON.stringify({ items: [] }), { headers: { ...h, "Cache-Control": "no-store" } });
  }
  return new Response(JSON.stringify(memo!.body), { headers: { ...h, "Cache-Control": "public, max-age=600" } });
});

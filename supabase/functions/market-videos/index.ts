// mylocalcircle.us: Market TV in Your money, and News TV in News with ?set=news (Dec 29): new clips from the networks.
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
// general news: US networks across the board, then world broadcasters
const NEWS: (Src & { edition: "us" | "world" })[] = [
  { id: "UCBi2mrWuNuyYy4gbM6fU18Q", by: "ABC News", edition: "us" }, { id: "UCeY0bbntWzzVIaj2z3QigXg", by: "NBC News", edition: "us" },
  { id: "UC8p1vwvWtl6T73JiExfWs1g", by: "CBS News", edition: "us" }, { id: "UCXIJgqnII2ZOINSWNOGFThA", by: "Fox News", edition: "us" },
  { id: "UCupvZG-5ko_eiXAupbDfxWw", by: "CNN", edition: "us" }, { id: "UC6ZFN9Tx6xh-skXCuRHCDpQ", by: "PBS NewsHour", edition: "us" },
  { id: "UCJg9wBPyKMNA5sRDnvzmkdg", by: "LiveNOW from FOX", edition: "us" }, { id: "UC52X5wxOL_s5yw0dQk7NtgA", by: "Associated Press", edition: "us" },
  { id: "UC16niRr50-MSBwiO3YDb3RA", by: "BBC News", edition: "world" }, { id: "UChqUTb7kYRX8-EiaN3XFrSQ", by: "Reuters", edition: "world" },
  { id: "UCknLrEdhRCp1aegoMqRaCZg", by: "DW News", edition: "world" }, { id: "UCQfwfsi5VrQ8yKZ-UWmAEFg", by: "FRANCE 24", edition: "world" },
  { id: "UCoMdktPbSTixAyNGwb-UYkQ", by: "Sky News", edition: "world" }, { id: "UCNye-wNBqNL5ZzHSJj3l8Bg", by: "Al Jazeera English", edition: "world" },
];
// the networks also post politics and general news: keep what is about money
const MONEY = /\b(stocks?|markets?|fed|fomc|powell|rates?|yields?|inflation|cpi|econom\w*|recession|invest\w*|earnings|bonds?|treasur\w+|dollar|oil|gold|silver|crypto\w*|bitcoin|trad(e|er|ers|ing)|tariffs?|banks?|housing|mortgages?|jobs|payrolls?|nasdaq|dow|s&p|etfs?|ipos?|shares|rally|sell-?off|bulls?|bears?|valuations?|wall street|portfolio|hedge|retail sales|nvidia|tesla|apple|microsoft|amazon|cramer|analysts?|outlook|ceo|spending|debt|deficit|budget|retire\w*|401\(?k\)?)\b/i;
const memos = new Map<string, { at: number; body: unknown }>();

function cors(origin: string | null): Record<string, string> {
  return { "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
function decode(s: string): string {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
async function readFeed(s: Src, news = false) {
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + s.id, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return { name: null, items: [] };
  const x = await r.text(), name = decode((x.match(/<author>\s*<name>([^<]*)<\/name>/) || [])[1] || "");
  const all = x.split("<entry>").slice(1).map((e) => ({
    id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1], title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ""),
    at: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || "", by: s.by, short: /\/shorts\//.test(e) || /#shorts?\b/i.test(e.slice(0, 600)),
  })).filter((v) => v.id && v.title && !v.short && !/\blive(stream)?\b|\blive:/i.test(v.title) && Date.now() - Date.parse(v.at) < (news ? 1.5 : s.all ? 21 : 4) * 864e5);
  if (news) return { name, items: all.map(({ short: _s, ...v }) => v) };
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
  const q = new URL(req.url).searchParams, news = q.get("set") === "news", ed = q.get("edition") === "world" ? "world" : "us";
  const SRC: Src[] = news ? NEWS.filter((s) => s.edition === ed) : SOURCES, slot = news ? "news:" + ed : "market";
  let memo = memos.get(slot) || null;
  if (q.get("check") === "1") {
    const res = await Promise.all(SRC.map(async (s) => { const f = await readFeed(s, news).catch(() => ({ name: null, items: [] as { id: string; title: string; at: string }[] })); return { by: s.by, feedName: f.name, n: f.items.length, newest: f.items[0], plays: f.items[0] ? await plays(f.items[0].id) : null }; }));
    return new Response(JSON.stringify(res), { headers: { ...h, "Cache-Control": "no-store" } });
  }
  if (!memo || Date.now() - memo.at > 15 * 60e3) {
    const lists = (await Promise.all(SRC.map((s) => readFeed(s, news).catch(() => ({ name: null, items: [] }))))).map((f) => f.items.slice(0, 5));
    const flat = lists.flat(), ok = await Promise.all(flat.map((v) => plays(v.id))), good = new Set(flat.filter((_, i) => ok[i]).map((v) => v.id));
    const L = lists.map((x) => x.filter((v) => good.has(v.id)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))), items = [];
    for (let i = 0; i < 4; i++) items.push(...L.map((x) => x[i]).filter(Boolean).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)));   // one from each in turn
    if (items.length) memos.set(slot, memo = { at: Date.now(), body: { at: new Date().toISOString(), items: items.slice(0, 24) } });
    else if (!memo) return new Response(JSON.stringify({ items: [] }), { headers: { ...h, "Cache-Control": "no-store" } });
  }
  return new Response(JSON.stringify(memo!.body), { headers: { ...h, "Cache-Control": "public, max-age=600" } });
});

// mylocalcircle.us: Taxes in Your money (Jan 2). GET ?st=CA -> { news (that state), at }; GET ?st=US -> { news (tax tips and planning), videos, at }.
// News: headlines from the publishers' own free feeds (FEEDS) and, for a state, one question to Google News' free feed; all link to the newsroom. Videos: uploads about taxes on the IRS's and established
// companies' own YouTube channels (YOUTUBE_KEY), only those that may play on other sites. One saved copy for everybody (private.legis_cache "TX:<state>"), renewed every 6 hours at most.
// Nothing about visitors is read or kept: the state they pick stays in their browser.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 }), KEY = Deno.env.get("YOUTUBE_KEY") || "", API = "https://www.googleapis.com/youtube/v3/", FRESH = 6 * 36e5;
// deno-lint-ignore no-explicit-any
type Any = any;
const ST: Record<string, string> = Object.fromEntries("AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming".split(",").map((x) => [x.slice(0, 2), x.slice(3)]));
const CHANNELS = ["irsvideos", "TurboTax", "HRBlock", "CharlesSchwab", "FidelityInvestments", "fidelity", "Vanguard", "NerdWallet", "EdwardJones", "Bankrate", "TwoCentsPBS", "TIAA", "MerrillEdge", "etrade", "Investopedia", "SmartAsset", "KhanAcademy", "TaxSlayer", "FreeTaxUSA"];
const send = (b: unknown, s = 200, age = 0) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Content-Type": "application/json", "Cache-Control": age ? `public, max-age=${age}` : "no-store" } });
const un = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const tag = (x: string, n: string) => un((new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`).exec(x) || [])[1] || "");
const TAX = /\b(tax(es|payers?|able|ation)?|irs|refunds?|deductions?|withholding|roth|ira|401\(?k\)?|hsa|write-?offs?)\b/i, NO = /\b(tariffs?|murder|shooting|killed|arrest\w*|sentenced|indicted|lawsuit|opinion|letter to the editor|stock(s)? to buy|fraudster|nfl|nba|celebrity)\b/i;
const FEEDS: [string, string][] = [["Kiplinger", "https://www.kiplinger.com/feeds/tag/taxes"], ["CNBC", "https://www.cnbc.com/id/10000115/device/rss/rss.html"], ["CNBC", "https://www.cnbc.com/id/21324812/device/rss/rss.html"], ["NerdWallet", "https://www.nerdwallet.com/blog/feed/"], ["TurboTax", "https://blog.turbotax.intuit.com/feed/"],
  ["TaxAct", "https://blog.taxact.com/feed/"], ["SmartAsset", "https://smartasset.com/blog/feed"], ["CPA Practice Advisor", "https://www.cpapracticeadvisor.com/feed/"], ["Tax Foundation", "https://taxfoundation.org/feed/"], ["Institute on Taxation and Economic Policy", "https://itep.org/feed/"]];
type Story = { t: string; l: string; src: string; at: number | null };
function stories(xml: string, by: string): Story[] { const out: Story[] = []; for (const m of xml.matchAll(/<item[^>]*>([\s\S]*?)<\/item>/g)) { const src = by || tag(m[1], "source"), l = tag(m[1], "link"), at = Date.parse(tag(m[1], "pubDate")); let t = tag(m[1], "title"); if (!by && src && t.endsWith(" - " + src)) t = t.slice(0, -(src.length + 3)); if (t && /^https:\/\//.test(l)) out.push({ t: t.slice(0, 220), l, src: src.slice(0, 60), at: at || null }); } return out; }
async function get(u: string): Promise<string> { const r = await fetch(u, { headers: { "User-Agent": "mylocalcircle.us taxes (feed reader)" }, signal: AbortSignal.timeout(12000) }); if (!r.ok) { await r.body?.cancel(); throw new Error(u.slice(8, 40) + " " + r.status); } return await r.text(); }
let fm: { t: number; l: Story[] } | null = null;
async function feeds(): Promise<Story[]> {   // the publishers' own feeds, one saved copy for every state
  if (fm && Date.now() - fm.t < 36e5) return fm.l; const o = await row("TXF:1").catch(() => null); if (o && Date.now() - +new Date(o.fetched_at) < 3 * 36e5) { fm = { t: Date.now(), l: o.items.l }; return fm.l; }
  let l: Story[] = []; for (const [by, u] of FEEDS) { try { l = l.concat(stories(await get(u), by).filter((v) => TAX.test(v.t) && !NO.test(v.t) && v.at && Date.now() - v.at < 90 * 864e5).slice(0, 30)); } catch (e) { console.error("taxes", String((e as Error).message)); } }
  if (l.length) { fm = { t: Date.now(), l }; await put("TXF:1", { l }); return l; } return o?.items.l || [];
}
async function news(st: string): Promise<Story[]> {
  let L = await feeds(); const seen = new Set<string>(), by: Record<string, number> = {};
  if (st === "US") L = L.filter((v) => !/^(CPA|Tax Foundation|Institute)/.test(v.src));   // the tips list: practical guides only; policy groups and trade news show under their state
  else { const nm = new RegExp("\\b" + (st === "DC" ? "(D\\.C\\.|District of Columbia)" : st === "VA" ? "(?<!West )Virginia" : st === "WA" ? "Washington( state)?(?! (Post|D))" : ST[st]) + "\\b"); L = L.filter((v) => nm.test(v.t));
    try { L = L.concat(stories(await get("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=" + encodeURIComponent(`"${ST[st]}" taxes 2027 when:45d`)), "").filter((v) => TAX.test(v.t) && !NO.test(v.t) && nm.test(v.t))); } catch (e) { console.error("taxes", String((e as Error).message)); } }
  const k = (v: Story) => v.t.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(" ").slice(0, 6).join(" ");
  return L.sort((a, b) => (b.at || 0) - (a.at || 0)).filter((v) => { const q = k(v); if (seen.has(q) || (by[v.src] || 0) >= 4) return false; seen.add(q); by[v.src] = (by[v.src] || 0) + 1; return true; }).slice(0, 24);
}
async function yt(p: string, q: Record<string, string>): Promise<Any> { const r = await fetch(API + p + "?" + new URLSearchParams({ ...q, key: KEY }), { signal: AbortSignal.timeout(9000) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error("youtube " + (d?.error?.errors?.[0]?.reason || r.status)); return d; }
const row = async (k: string) => (await sql`select items, fetched_at from private.legis_cache where state = ${k}`)[0]; const put = (k: string, v: unknown) => sql`insert into private.legis_cache (state, fetched_at, items) values (${k}, now(), ${sql.json(v as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`;
async function channel(h: string): Promise<{ u: string; by: string } | null> {   // the handle's uploads list, asked once a month
  const k = "SPCH:" + h, o = await row(k); if (o && Date.now() - +new Date(o.fetched_at) < 30 * 864e5) return o.items.u ? o.items : null;
  const c = (await yt("channels", { part: "snippet,contentDetails,statistics", forHandle: "@" + h })).items?.[0], v = c && +(c.statistics?.subscriberCount || 0) > 20000 ? { u: c.contentDetails?.relatedPlaylists?.uploads || "", by: String(c.snippet?.title || h).slice(0, 50), id: c.id } : { u: "", by: "" }; await put(k, v); return v.u ? v : null;
}
const VT = /\b(tax(es)?|irs|refunds?|deductions?|withholding|roth|write-?offs?|1099|w-?[24]|schedule [a-z]|tax credits?)\b/i, VN = /(#shorts?\b|\btariffs?\b|en espa\u00f1ol|espa\u00f1ol|\basl\b|americano de se|live ?stream|podcast|\blive\b|stock market|credit cards?|credit score|\bnil\b|student-athletes?|501\(c|due diligence|tax forum|tax pros?\b|preparers?|careers?|teks|credit unions?|betting)/i;
async function videos() {
  const bad: string[] = [], L = (await Promise.all(CHANNELS.map(async (h) => { try { const c = await channel(h); if (!c) { bad.push(h); return []; } let all: Any[] = [], p = ""; for (let i = 0; i < 4; i++) { const d = await yt("playlistItems", { part: "snippet,contentDetails", playlistId: c.u, maxResults: "50", ...(p ? { pageToken: p } : {}) }); all = all.concat(d.items || []); p = d.nextPageToken || ""; if (!p) break; }
    return all.map((i: Any) => ({ id: i.contentDetails?.videoId, t: un(String(i.snippet?.title || "")), by: c.by, at: Date.parse(i.contentDetails?.videoPublishedAt || "") })).filter((v: Any) => /^[\w-]{11}$/.test(v.id || "") && v.t && VT.test(v.t) && !VN.test(v.t) && Date.now() - v.at < 500 * 864e5).slice(0, 12); } catch (e) { console.error("taxes", h, String((e as Error).message)); return []; } })));
  const all: Any[] = []; for (let i = 0; i < 12; i++) for (const l of L) if (l[i]) all.push(l[i]); if (!all.length) return { list: [], bad };
  const ok = new Set<string>(); for (let i = 0; i < Math.min(all.length, 150); i += 50) for (const v of (await yt("videos", { part: "status,contentDetails,snippet", id: all.slice(i, i + 50).map((v) => v.id).join(","), maxResults: "50" })).items || []) {
    const s = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(v.contentDetails?.duration || ""), sec = s ? +(s[1] || 0) * 3600 + +(s[2] || 0) * 60 + +(s[3] || 0) : 0, g = v.contentDetails?.regionRestriction; if (v.status?.embeddable && v.status?.privacyStatus === "public" && !v.contentDetails?.contentRating?.ytRating && sec > 62 && sec < 3600 && (v.snippet?.liveBroadcastContent || "none") === "none" && !(g && ((g.allowed && !g.allowed.includes("US")) || g.blocked?.includes("US")))) ok.add(v.id); }
  return { list: all.filter((v) => ok.has(v.id)).slice(0, 48).map((v) => ({ ...v, t: v.t.replace(/\s*#\w+/g, "").replace(/\s*\|[^|]*$/, "").slice(0, 140) })), bad };
}
const busy = new Map<string, Promise<Any>>();
async function taxes(st: string): Promise<Any> {
  const k = "TX5:" + st, o = await row(k).catch(() => null); if (o && Date.now() - +new Date(o.fetched_at) < (o.items.news?.length ? FRESH : 36e5)) return o.items; const was = o?.items || { news: [], videos: [] };
  const [n, v] = await Promise.allSettled([news(st), st === "US" ? videos() : Promise.resolve(null)]), d: Any = { st, at: Date.now(), news: n.status === "fulfilled" && n.value.length ? n.value : was.news }; if (st === "US") d.videos = v.status === "fulfilled" && v.value?.list.length ? v.value.list : was.videos;
  if (n.status === "rejected") console.error("taxes", String(n.reason)); if (v.status === "rejected") console.error("taxes", String(v.reason)); await put(k, d).catch((e) => console.error("save", String(e))); return d;
}
Deno.serve(async (req) => {
  if (req.method !== "GET") return send({ error: "method" }, 405); const s = (new URL(req.url).searchParams.get("st") || "US").toUpperCase(); if (s !== "US" && !Object.hasOwn(ST, s)) return send({ error: "state" }, 400);
  try { if (!busy.has(s)) busy.set(s, taxes(s).finally(() => busy.delete(s))); return send(await busy.get(s), 200, 1800); } catch (e) { console.error("taxes", String((e as Error).message || e).slice(0, 200)); return send({ error: "busy" }, 502); }
});

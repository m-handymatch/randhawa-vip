// mylocalcircle.us: Sports panel (Jan 1). GET ?s=nfl -> { s, at, news: [{ t, l, src, at }], videos: [{ id, t, by, at }] } for one sport.
// News: headlines from Google News' free feed, linking to the newsroom that wrote them. Videos: new uploads on the leagues' own YouTube channels (YOUTUBE_KEY, one
// small question per channel), only those that may play on other sites; they play in YouTube's player. One saved copy per sport for everybody (private.legis_cache "SP:<sport>"), renewed
// at most every 40 minutes. Nothing about visitors is read or kept; a person's choice of sports stays in their browser.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 }), KEY = Deno.env.get("YOUTUBE_KEY") || "", API = "https://www.googleapis.com/youtube/v3/", FRESH = 40 * 60e3;
// Left out because they refuse to play on other sites (tested Jan 1): NFL, NFL Films, FIFA, Formula 1.
// deno-lint-ignore no-explicit-any
type Any = any;
const SPORTS: Record<string, [string, string[]]> = {
  nfl: ["NFL", ["NFLonCBS", "NFLonFOX", "NFLonNBC", "ESPNNFL", "NFLonESPN"]], nba: ["NBA basketball", ["NBA", "espn"]], mlb: ["MLB baseball", ["MLB", "MLBNetwork", "JomboyMedia", "FoulTerritoryShow", "SNYtv", "NESN"]], nhl: ["NHL OR hockey", ["NHL", "Sportsnet"]], soccer: ['soccer OR "Premier League" OR MLS OR "Champions League"', ["MLS", "CBSSportsGolazo", "premierleague"]],
  cfb: ["college football", ["espncfb", "CFBONFOX", "secnetwork"]], cbb: ["college basketball NCAA", ["MarchMadness", "CBBonFOX", "accdigitalnetwork"]], wnba: ["WNBA", ["WNBA"]], tennis: ["tennis ATP OR WTA", ["TennisTV", "WTA", "australianopen", "Wimbledon"]], golf: ["golf PGA OR LPGA", ["PGATOUR", "LPGA", "GolfDigest"]],
  f1: ['"Formula 1"', ["TheRace", "SkySportsF1", "autosport", "motorsport", "FIAFormulaE"]], nascar: ["NASCAR", ["NASCAR", "NASCARonFOX", "dirtyMoMedia"]], cricket: ["cricket ICC OR Test OR T20", ["ICC", "cricketcomau", "englandcricket"]], mma: ["UFC OR MMA", ["ufc", "PFLMMA"]], boxing: ["boxing fight", ["MatchroomBoxing", "trboxing", "PremierBoxingChampions"]], wrestling: ["WWE wrestling", ["WWE", "AEW"]],
  rugby: ["rugby", ["worldrugby", "SixNationsRugby", "AllBlacks", "englandrugby"]], olympics: ["Olympics", ["Olympics", "Paralympics"]], running: ["marathon OR \"track and field\"", ["WorldAthletics", "bostonmarathon"]], cycling: ["cycling race UCI OR \"Tour de France\"", ["gcn", "gcnracing"]], swim: ["swimming championships", ["WorldAquatics", "usaswimming"]], ski: ["skiing OR snowboarding", ["fisalpine", "fisfreestyle", "usskiandsnowboard", "RedBullSnow", "TetonGravity"]],
  volleyball: ["volleyball", ["VolleyballWorld"]], pickleball: ["pickleball", ["PPATour", "majorleaguepickleball"]], badminton: ["badminton", ["bwftv", "BadmintonInsight", "badmintonengland", "BadmintonFamly", "BadmintonEurope"]], tabletennis: ["\"table tennis\"", ["WTTGlobal"]], horse: ["\"horse racing\"", ["AmericasBestRacing", "BreedersCup", "KentuckyDerby", "NYRAvideo", "racingtv", "GreatBritishRacing", "fei"]], skate: ["skateboarding OR surfing competition", ["wsl", "StreetLeague", "ThrasherMagazine", "braille"]], esports: ["esports tournament", ["LoLEsports", "VALORANTEsports"]],
};
const send = (b: unknown, s = 200, age = 0) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Content-Type": "application/json", "Cache-Control": age ? `public, max-age=${age}` : "no-store" } });
const un = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const tag = (x: string, n: string) => un((new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`).exec(x) || [])[1] || "");
// betting, coupons and TV listings aren't news
const NO = /\b(odds|bet(s|ting)?|parlay\w*|promo|bonus|sportsbook|(best|expert|our|staff|week \d+) picks|predictions?|fantasy|dfs|prop bets?|how to watch|live ?stream\w*|where to watch|tv channels?|watch espn|start times?|tickets|coupon|massacre|rape\w*|sexual\w*|abus\w*)\b/i, NOV = /\b(live ?stream|watch ?along|podcast|odds|bet(s|ting)?|picks|fantasy|#shorts?)\b/i;
async function news(q: string) {
  const r = await fetch("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=" + encodeURIComponent(q + " when:2d"), { headers: { "User-Agent": "mylocalcircle.us sports" }, signal: AbortSignal.timeout(9000) }); if (!r.ok) { await r.body?.cancel(); throw new Error("news " + r.status); }
  const seen = new Set<string>(), by: Record<string, number> = {}, out = []; for (const m of (await r.text()).matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const src = tag(m[1], "source"), l = tag(m[1], "link"), at = Date.parse(tag(m[1], "pubDate")); let t = tag(m[1], "title"); if (src && t.endsWith(" - " + src)) t = t.slice(0, -(src.length + 3)); const k = t.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(" ").slice(0, 6).join(" ");
    if (!t || !/^https:\/\//.test(l) || NO.test(t) || seen.has(k) || (by[src] || 0) >= 3) continue; seen.add(k); by[src] = (by[src] || 0) + 1; out.push({ t: t.slice(0, 220), l, src: src.slice(0, 60), at: at || null }); if (out.length >= 60) break; }
  return out.map((v, i) => ({ v, r: i + Math.max(0, Date.now() - (v.at || 0)) / 36e5 })).sort((a, b) => a.r - b.r).slice(0, 24).map((x) => x.v);   // what's talked about most, with newer stories first
}
async function yt(p: string, q: Record<string, string>): Promise<Any> { const r = await fetch(API + p + "?" + new URLSearchParams({ ...q, key: KEY }), { signal: AbortSignal.timeout(9000) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error("youtube " + (d?.error?.errors?.[0]?.reason || r.status)); return d; }
const row = async (k: string) => (await sql`select items, fetched_at from private.legis_cache where state = ${k}`)[0]; const put = (k: string, v: unknown) => sql`insert into private.legis_cache (state, fetched_at, items) values (${k}, now(), ${sql.json(v as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`;
async function channel(h: string): Promise<{ u: string; by: string } | null> {   // the handle's uploads list, asked once a month
  const k = "SPCH:" + h, o = await row(k); if (o && Date.now() - +new Date(o.fetched_at) < 30 * 864e5) return o.items.u ? o.items : null;
  const c = (await yt("channels", { part: "snippet,contentDetails,statistics", forHandle: "@" + h })).items?.[0], v = c && +(c.statistics?.subscriberCount || 0) > 20000 ? { u: c.contentDetails?.relatedPlaylists?.uploads || "", by: String(c.snippet?.title || h).slice(0, 50), id: c.id } : { u: "", by: "" }; await put(k, v); return v.u ? v : null;
}
async function videos(hs: string[], why: Any) {
  const L = (await Promise.all(hs.map(async (h) => { try { const c = await channel(h); if (!c) { why[h] = "no channel"; return []; } const d = await yt("playlistItems", { part: "snippet,contentDetails", playlistId: c.u, maxResults: "25" }); why[h] = (d.items || []).length; return (d.items || []).map((i: Any) => ({ id: i.contentDetails?.videoId, t: un(String(i.snippet?.title || "")), by: c.by, at: Date.parse(i.contentDetails?.videoPublishedAt || "") })).filter((v: Any) => /^[\w-]{11}$/.test(v.id || "") && v.t && !NOV.test(v.t) && Date.now() - v.at < 45 * 864e5); } catch (e) { console.error("sports", h, String((e as Error).message)); return []; } })));
  const all: Any[] = []; for (let i = 0; i < 25; i++) for (const l of L) if (l[i]) all.push(l[i]); if (!all.length) return [];
  const ok = new Set<string>(), no: Record<string, number> = {}; why.no = no; for (let i = 0; i < Math.min(all.length, 100); i += 50) for (const v of (await yt("videos", { part: "status,contentDetails,snippet", id: all.slice(i, i + 50).map((v) => v.id).join(","), maxResults: "50" })).items || []) {
    const s = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(v.contentDetails?.duration || ""), sec = s ? +(s[1] || 0) * 3600 + +(s[2] || 0) * 60 + +(s[3] || 0) : 0, g = v.contentDetails?.regionRestriction; if (!v.status?.embeddable) no[v.snippet?.channelTitle] = (no[v.snippet?.channelTitle] || 0) + 1; if (v.status?.embeddable && v.status?.privacyStatus === "public" && !v.contentDetails?.contentRating?.ytRating && sec > 62 && sec < 2400 && (v.snippet?.liveBroadcastContent || "none") === "none" && !(g && ((g.allowed && !g.allowed.includes("US")) || g.blocked?.includes("US")))) ok.add(v.id); }
  return all.filter((v) => ok.has(v.id)).slice(0, 24).map((v) => ({ ...v, t: v.t.slice(0, 140) }));
}
const busy = new Map<string, Promise<Any>>();
async function sport(s: string): Promise<Any> {
  const why: Any = {}, k = "SP3:" + s, o = await row(k).catch(() => null); if (o && Date.now() - +new Date(o.fetched_at) < FRESH) return o.items; const was = o?.items || { news: [], videos: [] };
  const [n, v] = await Promise.allSettled([news(SPORTS[s][0]), videos(SPORTS[s][1], why)]), d = { s, at: Date.now(), news: n.status === "fulfilled" && n.value.length ? n.value : was.news, videos: v.status === "fulfilled" && v.value.length ? v.value : was.videos }; if (n.status === "rejected") console.error("sports", String(n.reason)); if (v.status === "rejected") console.error("sports", String(v.reason)); if (d.videos.length < 8) console.warn("sports few", s, JSON.stringify(why)); if (d.news.length || d.videos.length) await put(k, d).catch((e) => console.error("save", String(e))); return d;
}
Deno.serve(async (req) => {
  if (req.method !== "GET") return send({ error: "method" }, 405); const s = new URL(req.url).searchParams.get("s") || ""; if (!Object.hasOwn(SPORTS, s)) return send({ error: "sport" }, 400);
  try { if (!busy.has(s)) busy.set(s, sport(s).finally(() => busy.delete(s))); return send(await busy.get(s), 200, 600); } catch (e) { console.error("sports", String((e as Error).message || e).slice(0, 200)); return send({ error: "busy" }, 502); }
});

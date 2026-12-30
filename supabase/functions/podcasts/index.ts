// mylocalcircle.us: Podcasts (Dec 30): top shows by subject, shows about the area, search, and each show's newest episodes.
//
// Shows come from Apple's public podcast directory (charts, search and lookup; no key). Episodes come from the show's own public RSS feed,
// and the sound plays straight from the show. Shows marked explicit are left out. Nothing about visitors is kept.
//   ?cat=news        -> { shows: [{ id, t, by, a, g }] }      top shows (saved for a day)
//   ?lat=&lon=       -> { place, shows }                      shows about the nearest big city (saved for a week)
//   ?q=              -> { shows }                             search
//   ?id=             -> { t, by, a, link, eps: [{ t, d, s, u }] }   newest 20 episodes (saved for an hour)
//   ?art=            -> the show's cover, passed on so the visitor's browser doesn't contact Apple
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const CATS: Record<string, number> = { news: 1489, comedy: 1303, crime: 1488, sports: 1545, business: 1321, health: 1512, science: 1533, history: 1487, kids: 1305, society: 1324, tech: 1318, faith: 1314, film: 1309, learn: 1304 };
// big cities: [lat, lon, name shown, words that must be in the show's or maker's name]
const CITY: [number, number, string, string[]][] = [[37.8, -122.35, "the Bay Area", ["Bay Area", "San Francisco", "KQED", "Oakland", "Marin"]], [37.34, -121.89, "San Jose", ["San Jose", "Silicon Valley", "Bay Area"]], [38.58, -121.49, "Sacramento", ["Sacramento", "CapRadio"]], [34.05, -118.24, "Los Angeles", ["Los Angeles", "LAist", "KCRW"]], [32.72, -117.16, "San Diego", ["San Diego", "KPBS"]],
  [36.74, -119.79, "Fresno", ["Fresno"]], [47.61, -122.33, "Seattle", ["Seattle", "KUOW"]], [45.52, -122.68, "Portland", ["Portland", "Oregon"]], [36.17, -115.14, "Las Vegas", ["Las Vegas", "Nevada"]], [33.45, -112.07, "Phoenix", ["Phoenix", "Arizona"]], [32.22, -110.97, "Tucson", ["Tucson"]], [40.76, -111.89, "Salt Lake City", ["Salt Lake", "Utah"]], [39.74, -104.99, "Denver", ["Denver", "Colorado"]], [35.08, -106.65, "Albuquerque", ["Albuquerque", "New Mexico"]], [43.62, -116.2, "Boise", ["Boise", "Idaho"]],
  [29.76, -95.37, "Houston", ["Houston"]], [32.78, -96.8, "Dallas", ["Dallas", "Fort Worth", "KERA"]], [30.27, -97.74, "Austin", ["Austin", "KUT"]], [29.42, -98.49, "San Antonio", ["San Antonio"]], [35.47, -97.52, "Oklahoma City", ["Oklahoma"]], [39.1, -94.58, "Kansas City", ["Kansas City", "KCUR"]], [38.63, -90.2, "St. Louis", ["St. Louis"]], [41.26, -95.93, "Omaha", ["Omaha", "Nebraska"]], [41.59, -93.62, "Des Moines", ["Des Moines", "Iowa"]], [44.98, -93.27, "the Twin Cities", ["Minneapolis", "Twin Cities", "Minnesota", "MPR News"]],
  [43.04, -87.91, "Milwaukee", ["Milwaukee", "Wisconsin", "WUWM"]], [43.07, -89.4, "Madison", ["Madison", "Wisconsin"]], [41.88, -87.63, "Chicago", ["Chicago", "WBEZ"]], [39.77, -86.16, "Indianapolis", ["Indianapolis", "Indiana"]], [42.33, -83.05, "Detroit", ["Detroit", "Michigan"]], [41.5, -81.69, "Cleveland", ["Cleveland", "Ideastream"]], [39.96, -83, "Columbus", ["Columbus", "Ohio"]], [39.1, -84.51, "Cincinnati", ["Cincinnati"]], [40.44, -80, "Pittsburgh", ["Pittsburgh"]], [42.89, -78.88, "Buffalo", ["Buffalo"]],
  [38.25, -85.76, "Louisville", ["Louisville", "Kentucky"]], [36.16, -86.78, "Nashville", ["Nashville", "WPLN"]], [35.15, -90.05, "Memphis", ["Memphis"]], [33.75, -84.39, "Atlanta", ["Atlanta", "WABE"]], [29.95, -90.07, "New Orleans", ["New Orleans", "Louisiana"]], [33.52, -86.81, "Birmingham", ["Alabama"]], [35.23, -80.84, "Charlotte", ["Charlotte", "WFAE"]], [35.78, -78.64, "Raleigh", ["Raleigh", "North Carolina"]], [36.85, -75.98, "Hampton Roads", ["Virginia Beach", "Hampton Roads", "Norfolk"]], [37.54, -77.44, "Richmond", ["Richmond", "Virginia"]],
  [38.91, -77.04, "Washington, D.C.", ["Washington DC", "D.C.", "WAMU"]], [39.29, -76.61, "Baltimore", ["Baltimore", "Maryland"]], [39.95, -75.17, "Philadelphia", ["Philadelphia", "Philly", "WHYY"]], [40.71, -74.01, "New York", ["New York City", "NYC", "WNYC"]], [41.77, -72.67, "Hartford", ["Connecticut"]], [42.36, -71.06, "Boston", ["Boston", "WBUR", "GBH"]], [41.82, -71.41, "Providence", ["Rhode Island"]], [28.54, -81.38, "Orlando", ["Orlando"]], [27.95, -82.46, "Tampa Bay", ["Tampa", "St. Petersburg"]], [25.76, -80.19, "Miami", ["Miami", "South Florida", "WLRN"]], [30.33, -81.66, "Jacksonville", ["Jacksonville"]], [21.31, -157.86, "Hawaii", ["Hawaii", "Honolulu"]], [61.22, -149.9, "Alaska", ["Alaska"]]];

type Show = { id: number; t: string; by: string; a: string; g: string };
const mem = new Map<string, { t: number; v: unknown }>();
async function saved<T>(k: string, hours: number, make: () => Promise<T | null>, db = true): Promise<T | null> {
  const m = mem.get(k); if (m && Date.now() - m.t < hours * 36e5) return m.v as T;
  const [row] = db ? await sql`select fetched_at, items from private.legis_cache where state = ${"POD:" + k}`.catch(() => []) : [];
  if (row && Date.now() - +new Date(row.fetched_at) < hours * 36e5) { mem.set(k, { t: +new Date(row.fetched_at), v: row.items }); return row.items as T; }
  const v = await make().catch((e) => { console.error(k, String(e)); return null; });
  if (v == null) return (row?.items as T) ?? null;
  mem.set(k, { t: Date.now(), v }); if (mem.size > 500) mem.delete(mem.keys().next().value!);
  if (db) await sql`insert into private.legis_cache (state, fetched_at, items) values (${"POD:" + k}, now(), ${sql.json(v as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => {});
  return v;
}
async function apple(path: string): Promise<any> {
  const r = await fetch("https://itunes.apple.com/" + path, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "mylocalcircle.us/1.0" } });
  if (!r.ok) { await r.body?.cancel(); throw new Error("apple " + r.status); }
  return r.json();
}
function show(x: any): Show | null {
  if (!x?.collectionId || !x.feedUrl || x.collectionExplicitness === "explicit" || x.contentAdvisoryRating === "Explicit") return null;
  return { id: x.collectionId, t: x.collectionName || "", by: x.artistName || "", a: (String(x.artworkUrl600 || x.artworkUrl100 || "").match(/^https:\/\/is\d+-ssl\.mzstatic\.com\/(.+)$/) || [])[1]?.replace(/\/\d+x\d+bb\./, "/300x300bb.") || "", g: x.primaryGenreName || "" };
}
async function top(cat: string): Promise<Show[]> {
  const j = await apple(`us/rss/toppodcasts/limit=100/genre=${CATS[cat]}/json`), ids = (j.feed?.entry || []).map((e: any) => +e.id?.attributes?.["im:id"]).filter(Boolean);
  const L = await apple("lookup?entity=podcast&id=" + ids.join(",")), by = new Map<number, Show>();
  for (const x of L.results || []) { const s = show(x); if (s) by.set(s.id, s); }
  return ids.map((i: number) => by.get(i)).filter((s: Show | undefined): s is Show => !!s).slice(0, 24);
}
const search = async (q: string, n = 40): Promise<Show[]> => ((await apple("search?media=podcast&country=US&limit=" + n + "&term=" + encodeURIComponent(q))).results || []).filter((x: any) => !x.releaseDate || Date.now() - Date.parse(x.releaseDate) < 200 * 864e5).map(show).filter((s: Show | null): s is Show => !!s);
async function nearby(c: typeof CITY[number]): Promise<Show[]> {
  const all = await Promise.all(c[3].slice(0, 4).map((w) => search(w, 50).catch(() => [] as Show[]))), seen = new Set<number>(), re = new RegExp(c[3].map((w) => "\\b" + w.replace(/\./g, "\\.")).join("|"), "i"), out: Show[] = [];
  for (let i = 0; i < 50; i++) for (const L of all) { const s = L[i]; if (s && !seen.has(s.id) && re.test(s.t + " " + s.by) && !/realtor|real estate|law firm|church/i.test(s.t + " " + s.by)) { seen.add(s.id); out.push(s); } }
  return out.slice(0, 24);
}
const plain = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([\da-f]+);/gi, (_, d) => String.fromCodePoint(parseInt(d, 16))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
async function episodes(id: number) {
  const x = (await apple("lookup?id=" + id)).results?.[0], s = show(x); if (!s) return null;
  const r = await fetch(String(x.feedUrl).replace(/^http:/, "https:"), { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "mylocalcircle.us/1.0 (podcast reader)", Accept: "application/rss+xml, application/xml, text/xml" } });
  if (!r.ok || !r.body) throw new Error("feed " + r.status);
  const rd = r.body.getReader(), dec = new TextDecoder(); let xml = "";      // newest episodes come first: stop once there are enough
  while (xml.length < 2_500_000) { const { done, value } = await rd.read(); if (done) break; xml += dec.decode(value, { stream: true }); if (xml.length % 7 === 0 && xml.split("</item>").length > 40) break; }
  await rd.cancel().catch(() => {});
  const eps = xml.split(/<item[\s>]/).slice(1).map((i) => {
    const u = plain((i.match(/<enclosure[^>]*\surl=["']([^"']+)["']/) || [])[1] || "").replace(/^http:/, "https:"), d = (i.match(/<itunes:duration>([^<]+)</) || [])[1] || "", p = plain(d).split(":").map(Number);
    return { t: plain((i.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || ""), d: new Date(plain((i.match(/<pubDate>([^<]+)</) || [])[1] || "")).getTime() || 0, s: p.some(isNaN) ? 0 : p.reduce((a, b) => a * 60 + b, 0), u, bad: /<itunes:explicit>\s*(yes|true|explicit)/i.test(i) || !/type=["']audio/i.test((i.match(/<enclosure[^>]*>/) || [""])[0]) };
  }).filter((e) => e.t && /^https:\/\//.test(e.u) && !e.bad).sort((a, b) => b.d - a.d).slice(0, 20).map(({ bad: _b, ...e }) => e);
  return { ...s, link: String(x.collectionViewUrl || "").split("?")[0], eps };
}

Deno.serve(async (req) => {
  const o = req.headers.get("Origin") || "", h: Record<string, string> = { "Access-Control-Allow-Origin": ALLOWED.has(o) ? o : "https://mylocalcircle.us", "Vary": "Origin", "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: h });
  const p = new URL(req.url).searchParams, send = (v: unknown, age: number) => new Response(JSON.stringify(v ?? { error: "try-later" }), { status: v ? 200 : 502, headers: { ...h, "Cache-Control": v ? "public, max-age=" + age : "no-store" } });
  const art = p.get("art"), cat = p.get("cat") || "", q = (p.get("q") || "").trim().slice(0, 60), id = +(p.get("id") || 0);
  if (art) {
    if (!/^image\/thumb\/[\w\/.\-]+\/300x300bb\.(jpg|png|webp)$/.test(art) || art.includes("..")) return new Response(null, { status: 400 });
    const r = await fetch("https://is1-ssl.mzstatic.com/" + art, { signal: AbortSignal.timeout(9000) }).catch(() => null);
    if (!r?.ok || !/^image\//.test(r.headers.get("Content-Type") || "")) { await r?.body?.cancel(); return new Response(null, { status: 404 }); }
    return new Response(r.body, { headers: { "Content-Type": r.headers.get("Content-Type")!, "Cache-Control": "public, max-age=2592000, immutable" } });
  }
  if (CATS[cat]) { const s = await saved("cat:" + cat, 24, () => top(cat)); return send(s && { shows: s }, 3600); }
  if (q.length >= 2) { const s = await saved("q:" + q.toLowerCase(), 12, () => search(q, 30), false); return send(s && { shows: s.slice(0, 24) }, 3600); }
  if (Number.isInteger(id) && id > 0 && id < 1e11) return send(await saved("id:" + id, 1, () => episodes(id), false), 900);
  const lat = parseFloat(p.get("lat") || ""), lon = parseFloat(p.get("lon") || "");
  if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    const far = (c: typeof CITY[number]) => Math.hypot(c[0] - lat, (c[1] - lon) * Math.cos(lat * Math.PI / 180)), c = CITY.slice().sort((a, b) => far(a) - far(b))[0];
    if (far(c) > 3.2) return send({ place: "", shows: [] }, 3600);
    const s = await saved("near:" + c[2], 168, () => nearby(c)); return send(s && { place: c[2], shows: s }, 3600);
  }
  return new Response(JSON.stringify({ error: "what" }), { status: 400, headers: h });
});

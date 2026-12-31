// mylocalcircle.us "News > Local": current stories that matter where you live.
// 1. The local papers, news sites and TV stations around a ZIP (outlets.ts), read from the feeds they publish, kept 15 minutes each.
// 2. A statewide newsroom, so every ZIP has something current.
// 3. The town search the site already had (local-news function), minus its junk.
// Each story is scored by how close to home it is and how fresh it is. Only headlines and links are passed on.
// Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { sameStory, smallQuake } from "./dedupe.js";
import { OUTLETS, STATES, type Outlet } from "./outlets.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20 });
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const FRESH = 15 * 60e3, HOUR = 3600e3;
type Story = { title: string; link: string; source: string; published: string; text?: string };
type Out = Story & { area: string; score: number; kind: string; scope: string; more?: boolean; also?: { source: string; link: string }[] };
const STN: Record<string, string> = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "D.C.", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico" };

function cors(o: string | null): Record<string, string> {
  const ok = o && (ALLOWED.has(o) || /^https:\/\/[a-z0-9-]+\.mylocalcircle\.us$/.test(o) || /^http:\/\/localhost(:\d+)?$/.test(o));
  return { "Access-Control-Allow-Origin": ok ? o! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const json = (b: unknown, o: string | null, status = 200, age = 300) => new Response(JSON.stringify(b), { status, headers: { ...cors(o), "Content-Type": "application/json", "Cache-Control": `public, max-age=${age}` } });

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", eacute: "é" };
function text(s: string | null | undefined): string {
  let t = String(s ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  for (let i = 0; i < 2; i++) t = t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) || 32)).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d) || 32)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
  return t.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
const tag = (x: string, n: string) => { const m = x.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, "i")); return m ? m[1] : null; };

function parse(xml: string, source: string): Story[] {
  const out: Story[] = [];
  for (const it of (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? []).slice(0, 60)) {
    const title = text(tag(it, "title")).slice(0, 220);
    const link = text(tag(it, "link")) || (it.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
    const t = Date.parse(text(tag(it, "pubDate") ?? tag(it, "published") ?? tag(it, "updated") ?? tag(it, "dc:date")));
    if (!title || !/^https:\/\/[^\s<>"]{5,600}$/.test(link) || isNaN(t) || t > Date.now() + HOUR || Date.now() - t > 72 * HOUR) continue;
    const cats = (it.match(/<category[\s\S]*?<\/category>/gi) ?? []).slice(0, 12).map(text).join(" | ");
    out.push({ title, link, source, published: new Date(Math.min(t, Date.now())).toISOString(), text: (text(tag(it, "description")).slice(0, 260) + " | " + cats).slice(0, 460) });
  }
  return out;
}

// one newsroom's feed, saved 15 minutes; an older copy is served at once while a new one is fetched
const memo = new Map<string, { at: number; items: Story[]; ok: boolean; why?: string }>();
async function pull(d: string, n: string, u?: string) {
  const r = await fetch(u ?? `https://${d}/feed/`, { headers: { "User-Agent": "mylocalcircle.us local news (headlines and links only)", Accept: "application/rss+xml, application/xml, text/xml, */*" }, signal: AbortSignal.timeout(9000) }).catch(() => null);
  let items: Story[] = [], why = "";
  if (!r) why = "no answer"; else if (!r.ok) { why = "status " + r.status; await r.body?.cancel(); } else { items = parse((await r.text()).slice(0, 3e6), n); if (!items.length) why = "nothing recent"; }
  const old = memo.get(d);
  const v = { at: Date.now(), items: items.length ? items : (old?.items ?? []), ok: items.length > 0, why };
  memo.set(d, v);
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${"NF:" + d}, now(), 'news feed', ${sql.json({ items: v.items, ok: v.ok, why } as never)})
    on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => {});
  return v;
}
async function feed(d: string, n: string, u?: string): Promise<Story[]> {
  let v = memo.get(d);
  if (!v || Date.now() - v.at > FRESH) {
    const [row] = await sql`select fetched_at, items from private.legis_cache where state = ${"NF:" + d}`.catch(() => []);
    if (row && (!v || +new Date(row.fetched_at) > v.at)) { v = { at: +new Date(row.fetched_at), items: row.items?.items ?? [], ok: !!row.items?.ok, why: row.items?.why }; memo.set(d, v); }
  }
  const age = v ? Date.now() - v.at : Infinity;
  if (v && age < FRESH) return v.items;
  const job = pull(d, n, u).catch(() => v ?? { at: 0, items: [], ok: false });
  // deno-lint-ignore no-explicit-any
  if (v && age < 2 * HOUR && v.items.length) { (globalThis as any).EdgeRuntime?.waitUntil?.(job); return v.items; }
  return (await job).items;
}

const JUNK_SRC = /news\s?break|maxpreps|sports illustrated|ticket|getty|howl\.link|dosya|times of india|yelp|islands\.com|realtor|zillow|redfin|247sports|stubhub|seatgeek|legacy\.com|pr ?newswire|ein ?presswire|openpr|globenewswire|business wire|arctic ice|on3|rivals|espn|cbs sports|yahoo sports|bleacher|hoodline|msn|aol|nfl\.com|nba\.com|si\.com|fansided|stocktitan|benzinga|pluang|travel ?and|world ?atlas|only in your state/i;
const JUNK = /obituar|in memoriam|death notice|celebration of life|tickets? (on sale|for sale)|how to (watch|stream)|most recommended|monthly weather outlook|coupon|promo code|horoscope|astrolog|lottery|powerball|mega millions|winning numbers|crossword|wordle|connections hints|sponsored|paid (post|content)|partner content|gift guide|best deals|black friday|prime day|\bbestreviews\b|\bodds\b|betting|sportsbook|photo gallery|photos of the day|letters? to the editor|^letters?:|^opinion|^commentary|^editorial|dear abby|ask amy|miss manners|\brecipe|quiz:|sudoku|comics|newsletter|\bpodcast\b|weekly ad|\| ad\b|stock photo|roster|boys (basketball|volleyball|soccer)|girls (basketball|volleyball|soccer)|stories of 20\d\d|stories led to|community voices|most[- ]read|\brecap:|20\d\d in review|year in (review|photos)|^photos:|^movies?:|best (films|movies|albums|books|tv)|^[A-Z][a-z]{2} \d+, 20\d\d;|high school (hockey|basketball|football|wrestling)/i;
const SPANISH = /\b(que|una|de|ley|nueva|los|las|del|para|puede|está|cómo|años)\b/gi;
const SPORT = /\b(sports?|nfl|nba|mlb|nhl|mls|wnba|ncaa|49ers|warriors|sharks|quarterback|touchdown|playoffs?|basketball|football|baseball|hockey|soccer|volleyball|coach|preview:|recap|bowl game|draft pick|non-conference|first half|matchup|unbeaten|all-american|athletics|broncos|nuggets|lakers|clippers|dodgers|padres|chargers|seahawks|mavericks|astros|texans|spurs|blackhawks|packers|brewers|vikings|timberwolves|pistons|browns|cavaliers|bengals|steelers|phillies|sixers|flyers|orioles|celtics|bruins|red sox|yankees|mets|knicks|sabres|marlins|buccaneers|jaguars|falcons|braves|pelicans|predators|grizzlies|colts|pacers|diamondbacks|golden knights|athletics|badgers|buckeyes|wolverines|longhorns|sooners|jayhawks|wildcats)\b/i;
const WEATHER = /\b(weather|forecast|storm|rain|snow|wind|temperatures?|cloudy|gusts?|showers?)\b/i;
const PASSING = /\b(warning|watch|advisory|storms?|rain|snow|winds?|gusts?|flood\w*|outages?|closed|closures?|closes|reopen\w*|roads open|forecast|weather|traffic|crash|today|tonight|missing)\b/i;
const CRIME = /\b(arrest|suspect|murder|homicide|stabb|shooting|shot|robber|burglar|theft|stolen|dui|sentenced|charged|convicted|assault|police|sheriff|deput)/i;
const VITAL = /\b(evacuat|flood|wildfire|fire|storm|wind advisory|warning|outage|power|road|highway|closure|closed|reopen|bridge|ferry|transit|train|school|water|council|supervisors|mayor|budget|tax|measure|housing|rent|hospital|health|recall|landslide|tsunami|snow|heat|tide|construction|opens?|opening|closing|layoffs?)\b/i;
const COMMON = new Set(["ross", "marshall", "sonoma county", "union", "washington", "jackson", "madison", "franklin", "lincoln", "paris", "china", "mexico", "cuba", "moscow", "london", "milan", "peru", "lebanon", "home", "orange", "independence", "liberty", "hope", "bath", "reading", "mobile", "nice", "price", "taylor", "thomas", "nelson", "henry", "logan", "austin", "dallas", "jordan", "kelly", "tracy", "gary", "eugene", "florence", "helena", "augusta", "clinton", "trump", "obama", "harris", "newman", "wilson", "davis", "allen", "grant", "scott", "howard", "warren", "douglas", "craig", "bishop", "young", "early", "green", "rich", "friend", "power", "winter", "summer", "ford", "cross", "park", "center", "lake", "plains", "republic", "commerce", "enterprise"]);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const named = (list: string[]) => list.length ? new RegExp(`(^|[^\\p{L}])(${list.map(esc).join("|")})(?![\\p{L}])`, "iu") : null;
const mi = (a: number, b: number, c: number, d: number) => { const x = (d - b) * Math.cos((a + c) / 2 * Math.PI / 180), y = c - a; return Math.sqrt(x * x + y * y) * 69.05; };

type Place = { city: string; state: string; lat: number; lon: number; county: string; near: string[]; inCounty: Set<string> };
const places = new Map<string, Place | null>();
async function place(zip: string): Promise<Place | null> {
  if (places.has(zip)) return places.get(zip)!;
  const [z] = await sql`select z.city, z.state, c.lat, c.lon, k.name county, a.county_geoid cg from public.zip_zcta z join public.zcta_centroids c on c.zcta = z.zcta
    left join public.map_areas a on a.geoid = 'Z' || z.zcta left join public.map_areas k on k.geoid = a.county_geoid where z.zip = ${zip}`;
  if (!z) { places.set(zip, null); return null; }
  const lat = +z.lat, lon = +z.lon;
  const near = await sql`select z.city, min(power((c.lon - ${lon}) * cos(radians(${lat})), 2) + power(c.lat - ${lat}, 2)) d from public.zip_zcta z join public.zcta_centroids c on c.zcta = z.zcta
    where c.lat between ${lat - 0.22} and ${lat + 0.22} and c.lon between ${lon - 0.3} and ${lon + 0.3} and z.city <> ${z.city} group by 1 order by 2 limit 24`;
  const own = z.cg ? await sql`select distinct z.city from public.map_areas a join public.zip_zcta z on 'Z' || z.zcta = a.geoid where a.county_geoid = ${z.cg} and z.city <> ${z.city} limit 150` : [];
  const good = (c: string) => c.length > 3 && !COMMON.has(c.toLowerCase());
  const mine = own.map((r) => String(r.city)).filter(good);
  const p = { inCounty: new Set(mine.map((c) => c.toLowerCase())), city: z.city, state: z.state, lat, lon, county: String(z.county || "").replace(/ (Parish|Borough|Census Area|Municipality)$/, " $1"), near: [...new Set([...near.map((r) => String(r.city)).filter(good), ...mine])] };
  places.set(zip, p); return p;
}

function build(p: Place, lists: { o: Outlet | null; items: Story[] }[]) {
  const st = STN[p.state] ?? p.state, now = Date.now(), all: Out[] = [];
  const base = p.county.replace(/ (County|Parish|Borough|Census Area|Municipality)$/, "");
  const rCity = named([p.city])!, rCounty = p.county ? named([p.county, ...(base.length > 4 && !COMMON.has(base.toLowerCase()) && base.toLowerCase() !== st.toLowerCase() ? [base] : [])]) : null, rNear = named(p.near), rState = named([st]);
  for (const { o, items } of lists) {
    const rHome = o ? named(o.c) : null;
    for (const s of items) {
      if (JUNK_SRC.test(s.source) || JUNK.test(s.title) || smallQuake(s) || (s.title.match(SPANISH) ?? []).length > 1 || / sports?\b/i.test(s.source)) continue;
      const h = (now - Date.parse(s.published)) / HOUR; if (!(h >= 0 && h <= 72)) continue;
      const body = s.title + " | " + (s.text ?? ""), wide = !!o && (o.k === "t" || o.r >= 40), local = !wide;   // a region-wide newsroom must name the town or county in the headline
      let rel = 0, area = "", scope = "city"; const statewide = !!o && o.r <= 1;
      const other = new RegExp(`(^|\\W)${esc(p.city)},? (${Object.entries(STN).filter(([k]) => k !== p.state).map(([k, v]) => esc(v) + "|" + k).join("|")})\\b`).test(s.title);   // the same name in another state
      if (rCity.test(s.title) && !other) { rel = 62; area = p.city; }
      else if (rCity.test(body) && !other && local) { rel = 50; area = p.city; }
      else if (rCounty?.test(s.title)) { rel = 50; area = p.county; scope = "county"; }
      else if (rNear?.test(s.title)) { rel = 42; const m = s.title.match(rNear); area = p.near.find((c) => c.toLowerCase() === m![2].toLowerCase()) ?? "Nearby"; scope = p.inCounty.has(area.toLowerCase()) ? "county" : "near"; }
      else if (rCounty?.test(body)) { rel = wide ? 28 : 40; area = wide ? "Nearby" : p.county; scope = wide ? "near" : "county"; }
      else if (rCity.test(body) && !other) { rel = 30; area = "Nearby"; scope = "near"; }
      else if (o && !statewide && rHome?.test(s.title)) { scope = "near"; rel = o.k === "l" ? 34 : 24; area = o.c.find((c) => c.toLowerCase() === s.title.match(rHome!)![2].toLowerCase()) ?? o.c[0]; }
      else if (o && !statewide && rHome?.test(body)) { scope = "near"; rel = o.k === "l" ? 26 : 16; area = "Nearby"; }
      else if (rState?.test(s.title)) { rel = 18; area = st; scope = "state"; }
      else if (o && (o.k === "l" || statewide) && !/\b(trump|white house|congress|senate|israel|ukraine|gaza|russia|china|iran|cuba|hollywood|celebrity)\b/i.test(body)) { rel = 12; area = statewide ? st : "Nearby"; scope = statewide ? "state" : "near"; }
      else continue;
      const sport = SPORT.test(s.title) || /\|\s*sports?\b/i.test(s.text ?? ""), crime = CRIME.test(s.title), vital = VITAL.test(s.title);
      if (sport && rel < 40) continue;
      if (h > 30 && PASSING.test(s.title)) continue;   // storms, closures and outages are over by then
      const score = rel + (vital ? 12 : 0) - (sport ? 34 : 0) - (crime ? 6 : 0) - (h <= 12 ? h * 0.9 : 10.8 + (h - 12) * 0.75);
      if (h > 48 && rel < 50) continue;
      all.push({ title: s.title, link: s.link, source: s.source, published: s.published, area, scope, score, kind: sport ? "sport" : crime ? "crime" : WEATHER.test(s.title) ? "weather" : "news" });
    }
  }
  all.sort((a, b) => b.score - a.score);
  // the first 24 are the mixed list; the rest ("more") fill the town, county, nearby and state tabs, up to 20 each
  const kept: Out[] = [], n: Record<string, number> = {}, bump = (k: string) => { n[k] = (n[k] ?? 0) + 1; };
  for (const a of all) {
    const twin = kept.find((k) => k.link === a.link || sameStory(k, a));
    if (twin) { if (a.source !== twin.source && !(twin.also ??= []).some((x) => x.source === a.source)) twin.also.push({ source: a.source, link: a.link }); continue; }
    const top = kept.length - (n.more ?? 0) < 24 && (n[a.source] ?? 0) < 7 && !(a.kind === "sport" && (n.sport ?? 0) >= 2) && !(a.kind === "weather" && (n.weather ?? 0) >= 3) && !(a.kind === "crime" && (n.crime ?? 0) >= 5);
    const lim = { sport: 4, weather: 4, crime: 7 }[a.kind];
    if (!top && ((n["s:" + a.scope] ?? 0) >= 20 || (lim && (n[a.scope + a.kind] ?? 0) >= lim))) continue;
    bump("s:" + a.scope); bump(a.scope + a.kind);
    if (top) { bump(a.source); bump(a.kind); } else { a.more = true; bump("more"); }
    kept.push(a);
  }
  // deno-lint-ignore no-explicit-any
  return kept.map(({ score: _s, kind: _k, _w, _k: _kk, ...a }: any) => { delete a._k; return a; });
}

// USA and World: the big newsrooms' own feeds; stories several of them carry come first, then the newest
const BIG: Record<string, [string, string][]> = {
  us: [["NPR", "https://feeds.npr.org/1003/rss.xml"], ["CBS News", "https://www.cbsnews.com/latest/rss/us"], ["ABC News", "https://abcnews.go.com/abcnews/usheadlines"], ["NBC News", "https://feeds.nbcnews.com/nbcnews/public/news"], ["PBS News", "https://www.pbs.org/newshour/feeds/rss/headlines"],
    ["Fox News", "https://moxie.foxnews.com/google-publisher/us.xml"], ["The New York Times", "https://rss.nytimes.com/services/xml/rss/nyt/US.xml"], ["The Hill", "https://thehill.com/homenews/feed/"], ["The Guardian", "https://www.theguardian.com/us-news/rss"], ["BBC News", "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml"]],
  world: [["BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml"], ["NPR", "https://feeds.npr.org/1004/rss.xml"], ["The New York Times", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml"], ["Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"], ["The Guardian", "https://www.theguardian.com/world/rss"], ["CBS News", "https://www.cbsnews.com/latest/rss/world"],
    ["ABC News", "https://abcnews.go.com/abcnews/internationalheadlines"], ["Fox News", "https://moxie.foxnews.com/google-publisher/world.xml"], ["DW", "https://rss.dw.com/rdf/rss-en-world"], ["France 24", "https://www.france24.com/en/rss"]],
};
async function headlines(ed: string) {
  const L = (await Promise.all(BIG[ed].map(([n, u]) => feed(ed + ":" + n, n, u)))).flat(), now = Date.now();
  const got = L.filter((s) => { const h = (now - Date.parse(s.published)) / HOUR; return h >= 0 && h < 24 && !JUNK.test(s.title) && !SPORT.test(s.title) && !/^(watch|listen|video|live)\b:?|\b(video duration|in pictures|briefing)\b/i.test(s.title) && !/ \| [A-Z][\p{L}’'-]+( [A-Z][\p{L}’'-]+){1,3}$/u.test(s.title) && !/\/(opinion|commentisfree|sport|sports)\//.test(s.link); }).sort((a, b) => b.published.localeCompare(a.published));
  const kept: (Story & { also: { source: string; link: string }[] })[] = [];
  for (const a of got) {
    const twin = kept.find((k) => k.link === a.link || sameStory(k, a));
    if (!twin) kept.push({ ...a, also: [] }); else if (a.source !== twin.source && !twin.also.some((x) => x.source === a.source)) twin.also.push({ source: a.source, link: a.link });
  }
  const score = (k: typeof kept[0]) => Math.min(4, k.also.length) * 5 - (now - Date.parse(k.published)) / HOUR;
  const n: Record<string, number> = {};
  return kept.sort((a, b) => score(b) - score(a)).filter((k) => (n[k.source] = (n[k.source] ?? 0) + 1) <= 5).slice(0, 30).map((k) => ({ title: k.title, link: k.link, source: k.source, published: k.published, also: k.also.slice(0, 4) }));
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(o) });
  if (req.method !== "GET") return json({ error: "Use GET" }, o, 405);
  const q = new URL(req.url).searchParams;
  if (q.has("check")) {   // how each newsroom's feed is doing: ?check=0, 40, 80 ...
    const all = [...OUTLETS.map((x) => [x.d, x.n, x.u]), ...Object.values(STATES)] as [string, string, string?][], from = Math.max(0, Number(q.get("check")) || 0);
    const r = await Promise.all(all.slice(from, from + 40).map(async ([d, n, u]) => { const it = await feed(d, n, u), v = memo.get(d); return [d, it.length, it.length ? Math.round((Date.now() - Math.max(...it.map((i) => Date.parse(i.published)))) / 36e4) / 10 + "h" : v?.why ?? "", v?.ok]; }));
    return json({ total: all.length, from, r }, o, 200, 0);
  }
  const ed = q.get("edition") ?? "";
  if (BIG[ed]) { const stories = await headlines(ed); return json({ edition: ed, stories, fetched_at: new Date().toISOString(), ...(q.has("diag") ? { feeds: BIG[ed].map(([n]) => [n, memo.get(ed + ":" + n)?.items.length, memo.get(ed + ":" + n)?.why]) } : {}) }, o); }
  const zip = q.get("zip") ?? "";
  if (!/^\d{5}$/.test(zip)) return json({ error: "zip" }, o, 400);
  const p = await place(zip); if (!p) return json({ error: "We don't have that ZIP" }, o, 404);
  const near = OUTLETS.map((x) => ({ x, m: mi(p.lat, p.lon, x.p[0], x.p[1]) })).filter((v) => v.m <= v.x.r).sort((a, b) => (a.x.k === b.x.k ? a.m / a.x.r - b.m / b.x.r : a.x.k === "l" ? -1 : 1)).slice(0, 14).map((v) => v.x);
  const sn = STATES[p.state];
  const extra = p.state === "CA" ? OUTLETS.filter((x) => x.d === "latimes-ca") : [];
  const base = Deno.env.get("SUPABASE_URL")!, key = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const lists = await Promise.all([
    ...[...near, ...extra].map(async (x) => ({ o: x as Outlet | null, items: await feed(x.d, x.n, x.u) })),
    ...(sn && !near.some((x) => x.d === sn[0]) ? [feed(sn[0], sn[1]).then((items) => ({ o: { d: sn[0], n: sn[1], c: [STN[p.state]], p: [0, 0], r: 0, k: "t" } as Outlet, items }))] : []),
    fetch(`${base}/functions/v1/local-news?zip=${zip}`, { headers: { apikey: key }, signal: AbortSignal.timeout(7000) }).then((r) => r.json()).then((x) => ({ o: null, items: ((x.articles ?? []) as Story[]).filter((a) => a.published && a.source && !/^https?:/.test(a.source)) })).catch(() => ({ o: null, items: [] })),
  ]);
  const articles = build(p, lists);
  return json({ location: { zip, city: p.city, state: p.state, state_name: STN[p.state] ?? p.state, county: p.county }, articles, outlets: [...new Set(near.map((x) => x.n))], at: new Date().toISOString() }, o);
});

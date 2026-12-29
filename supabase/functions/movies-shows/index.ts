// mylocalcircle.us: the Movies and Shows panel (Dec 26).
//  - Movies (Dec 28): every theater within 15 miles of the ZIP (Google Maps results via SerpApi, saved 30 days). A theater's
//    showtimes are looked up only when someone opens it (?zip=..&theater=..), saved per theater per day so everyone shares them. Secret SERPAPI_KEY is the same
//    account the events lookup uses, so a monthly budget (MOVIES_MONTHLY_LIMIT, default 60 searches) keeps the plan safe.
//  - Live shows: concerts, theater, comedy, family and sports events within 50 miles from Ticketmaster's free Discovery API
//    (secret TICKETMASTER_KEY); skipped until it is set.
//  - Streaming: today's new episodes on streaming services from TVmaze's public schedule (free, CC BY-SA; no key).
//  - Movie posters (Dec 28): films in US theaters now from TMDB (free key, secret TMDB_KEY: either the API key or the read
//    access token; must carry TMDB's credit line). One shared list, saved 12 hours. Hidden until the key is set.
// Nothing about visitors is kept; the ZIP only picks the area.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
// Dec 28: keys saved in the admin page's key manager (encrypted in Supabase Vault) come first, then the Supabase secret of the same name
async function savedKey(name: string): Promise<string> {
  const [v] = await sql`select decrypted_secret s from vault.decrypted_secrets where name = ${"key:" + name}`.catch(() => []);
  return String(v?.s || Deno.env.get(name) || "").trim();
}
const SERP = Deno.env.get("SERPAPI_KEY") || "", TM = await savedKey("TICKETMASTER_KEY");
const LIMIT = Number(Deno.env.get("MOVIES_MONTHLY_LIMIT") ?? "60");
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const good = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{8,600}$/.test(u) ? u : null);
const clip = (s: unknown, n: number) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const STATES: Record<string, string> = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico" };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

// ---------- movies (SerpApi, saved per ZIP per day, monthly budget) ----------
async function takeBudget(): Promise<boolean> {
  const key = "MOVIES:BUDGET:" + today().slice(0, 7);
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${key}, now(), 'showtimes budget', ${sql.json({ n: 0 })}) on conflict (state) do nothing`;
  const r = await sql`update private.legis_cache set items = jsonb_build_object('n', coalesce((items->>'n')::int, 0) + 1), fetched_at = now()
    where state = ${key} and coalesce((items->>'n')::int, 0) < ${LIMIT} returning 1`;
  return r.length > 0;
}
async function serpMaps(q: string, lat: number, lon: number) {
  if (!(await takeBudget())) return { budget: true };
  const params = new URLSearchParams({ engine: "google_maps", type: "search", q, ll: `@${lat.toFixed(5)},${lon.toFixed(5)},11z`, hl: "en", gl: "us" });
  params.set("api" + "_key", SERP);
  const r = await fetch("https://serpapi.com/search.json?" + params, { signal: AbortSignal.timeout(30000) }).catch(() => null);
  return r && r.ok ? await r.json().catch(() => null) : null;
}
async function serp(q: string, loc: string) {
  if (!(await takeBudget())) return { budget: true };
  const params = new URLSearchParams({ engine: "google", q, location: loc, hl: "en", gl: "us" });
  params.set("api" + "_key", SERP);
  const r = await fetch("https://serpapi.com/search.json?" + params, { signal: AbortSignal.timeout(30000) }).catch(() => null);
  return r && r.ok ? await r.json().catch(() => null) : null;
}
async function cacheGet(key: string, maxHours: number) {
  const [row] = await sql`select items, fetched_at, fetched_at > now() - make_interval(hours => ${maxHours}) fresh from private.legis_cache where state = ${key}`;
  return row || null;
}
async function cachePut(key: string, label: string, v: unknown) {
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${key}, now(), ${label}, ${sql.json(v as never)})
    on conflict (state) do update set fetched_at = now(), items = excluded.items`;
}
const miles = (a: number, b: number, c: number, d: number) => { const x = (d - b) * Math.cos(((a + c) / 2) * Math.PI / 180), y = c - a; return Math.sqrt(x * x + y * y) * 69.05; };
// theaters within 15 miles of a ZIP: Google Maps results for "movie theaters" (saved 30 days)
const RADIUS = 15;
async function theaters(zip: string, _loc: string, lat: number, lon: number) {
  const key = "MOVIES:TL2:" + zip, row = await cacheGet(key, 24 * 30);
  if (row && row.fresh) return row.items;
  if (!SERP) return row ? row.items : [];
  const j = await serpMaps("movie theaters", lat, lon);
  // deno-lint-ignore no-explicit-any
  if (!j || (j as any).budget) return row ? row.items : [];
  // deno-lint-ignore no-explicit-any
  const places = ((j as any).local_results || []) as any[];
  const seen = new Set<string>();
  const list = places.filter((p) => /theat|cinema|movie|imax/i.test(String(p.type || "") + " " + (p.types || []).join(" ") + " " + String(p.title || ""))).map((p) => {
    const g = p.gps_coordinates || {};
    return { name: clip(p.title, 90), rating: Number(p.rating) || null, reviews: Number(p.reviews) || null, addr: clip(p.address, 120),
      mi: g.latitude ? Math.round(miles(lat, lon, Number(g.latitude), Number(g.longitude)) * 10) / 10 : null };
  }).filter((t) => { const k = t.name.toLowerCase(); if (!t.name || t.mi == null || t.mi > RADIUS || seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => (a.mi as number) - (b.mi as number)).slice(0, 20);
  if (list.length) await cachePut(key, "theaters", list);
  return list.length ? list : row ? row.items : [];
}
// one theater's showtimes for the coming days (saved per theater per day, so nearby ZIPs share it)
async function theaterTimes(name: string, loc: string, cacheOnly = false) {
  const key = "MOVIES:ST:" + name.toLowerCase().slice(0, 80) + ":" + today();
  const row = await cacheGet(key, 30);
  if (row) return row.items;
  if (!SERP || cacheOnly) return null;
  const j = await serp("showtimes " + name, loc);
  // deno-lint-ignore no-explicit-any
  if (!j || (j as any).budget) return (j as any)?.budget ? { budget: true } : null;
  // deno-lint-ignore no-explicit-any
  const days = (((j as any).showtimes || []) as any[]).slice(0, 3).map((d) => ({
    day: clip(d.day, 30) + (d.date ? " " + clip(d.date, 20) : ""),
    // deno-lint-ignore no-explicit-any
    movies: ((d.movies || []) as any[]).map((m) => ({ movie: clip(m.name, 120),
      // deno-lint-ignore no-explicit-any
      shows: ((m.showing || []) as any[]).map((s) => ({ kind: clip(s.type, 30), times: (Array.isArray(s.time) ? s.time : []).map((t: unknown) => clip(t, 12)).filter(Boolean).slice(0, 16) })).filter((s) => s.times.length) }))
      .filter((m) => m.movie && m.shows.length).slice(0, 40),
  })).filter((d) => d.movies.length);
  const v = { days };
  if (days.length) await cachePut(key, "showtimes", v);
  // deno-lint-ignore no-explicit-any
  else await cachePut("MOVIES:DBG", "why no showtimes", { q: name, loc, error: (j as any).error || null, keys: Object.keys(j as any).slice(0, 30), kg: Object.keys((j as any).knowledge_graph || {}).slice(0, 40) }).catch(() => {});
  return v;
}
async function movies(zip: string, city: string, st: string, lat: number, lon: number) {
  if (!SERP) return { configured: false, theaters: [] };
  const loc = `${city}, ${STATES[st] || st}, United States`;
  const T = await theaters(zip, loc, lat, lon);
  // deno-lint-ignore no-explicit-any
  const near = (T as any[]).slice().sort((a, b) => (a.mi ?? 99) - (b.mi ?? 99));
  const out = [];
  let budget = false;
  for (const t of near) {
    // deno-lint-ignore no-explicit-any
    const v: any = await theaterTimes(t.name, loc, true).catch(() => null);   // only times someone already looked up today
    out.push({ ...t, days: v?.days || null });
  }
  return { configured: true, theaters: out, budget, radius: RADIUS };
}
// one theater's times, when someone opens it: only theaters on this ZIP's list, so the lookup can't be pointed elsewhere
async function oneTheater(zip: string, name: string, city: string, st: string, lat: number, lon: number) {
  if (!SERP) return { configured: false };
  const loc = `${city}, ${STATES[st] || st}, United States`;
  // deno-lint-ignore no-explicit-any
  const T = (await theaters(zip, loc, lat, lon)) as any[];
  const t = T.find((x) => x.name === name);
  if (!t) return { error: "unknown theater" };
  // deno-lint-ignore no-explicit-any
  const v: any = await theaterTimes(t.name, loc).catch(() => null);
  return { theater: t.name, days: v?.days || [], budget: !!v?.budget };
}

// ---------- posters: films in US theaters now (TMDB) ----------
const TMDB = await savedKey("TMDB_KEY");
async function inTheaters() {
  if (!TMDB) return { configured: false, list: [] };
  const key = "MOVIES:NOW", row = await cacheGet(key, 12);
  if (row && row.fresh) return { configured: true, list: row.items };
  const token = TMDB.length > 60;   // the long one is the read access token, the short one the API key
  const pages = await Promise.all([1, 2, 3].map((p) => {
    const q = new URLSearchParams({ region: "US", language: "en-US", page: String(p) });
    if (!token) q.set("api" + "_key", TMDB);
    return fetch("https://api.themoviedb.org/3/movie/now_playing?" + q, { headers: token ? { Authorization: "Bearer " + TMDB, Accept: "application/json" } : { Accept: "application/json" }, signal: AbortSignal.timeout(15000) })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  }));
  const seen = new Set<number>();
  // deno-lint-ignore no-explicit-any
  const list = pages.flatMap((j: any) => (j?.results || []) as any[]).filter((m) => {
    if (!m?.id || m.adult || !m.title || !/^\/[\w-]+\.(jpg|png)$/.test(String(m.poster_path || "")) || seen.has(m.id)) return false;
    seen.add(m.id); return true;
  }).map((m) => ({ title: clip(m.title, 120), date: clip(m.release_date, 10), rating: Number(m.vote_count) >= 20 ? Math.round(Number(m.vote_average) * 10) / 10 : null,
    img: "https://image.tmdb.org/t/p/w342" + m.poster_path, url: "https://www.themoviedb.org/movie/" + Number(m.id) }));
  if (list.length) await cachePut(key, "in theaters now", list);
  return { configured: true, list: list.length ? list : row ? row.items : [] };
}

// one film's runtime, US rating, story and trailer, for the outing planner: only films on the in-theaters list (saved 30 days)
async function movieDetails(id: number) {
  // deno-lint-ignore no-explicit-any
  const now = (await inTheaters()).list as any[];
  if (!now.some((m) => String(m.url).endsWith("/movie/" + id))) return { error: "unknown movie" };
  const key = "MOVIES:TM:" + id, row = await cacheGet(key, 24 * 30);
  if (row && row.fresh) return row.items;
  const token = TMDB.length > 60, q = new URLSearchParams({ language: "en-US", append_to_response: "release_dates,videos" });
  if (!token) q.set("api" + "_key", TMDB);
  const r = await fetch(`https://api.themoviedb.org/3/movie/${id}?` + q, { headers: token ? { Authorization: "Bearer " + TMDB, Accept: "application/json" } : { Accept: "application/json" }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  const j = r && r.ok ? await r.json().catch(() => null) : null;
  if (!j) return row ? row.items : { error: "unavailable" };
  // deno-lint-ignore no-explicit-any
  const us = ((j.release_dates?.results || []) as any[]).find((c) => c.iso_3166_1 === "US");
  // deno-lint-ignore no-explicit-any
  const vids = ((j.videos?.results || []) as any[]).filter((v) => v.site === "YouTube" && v.type === "Trailer" && /^[\w-]{11}$/.test(String(v.key)));
  const v = { runtime: Number(j.runtime) || null, overview: clip(j.overview, 420),
    // deno-lint-ignore no-explicit-any
    cert: clip(((us?.release_dates || []) as any[]).map((d) => d.certification).find(Boolean), 10), genres: ((j.genres || []) as any[]).slice(0, 3).map((g) => clip(g.name, 24)),
    trailer: (vids.find((v) => v.official) || vids[0])?.key || null };
  await cachePut(key, "movie details", v);
  return v;
}

// ---------- live shows (Ticketmaster) ----------
const tmemo = new Map<string, { at: number; v: unknown }>();
async function live(lat: number, lon: number) {
  if (!TM) return { configured: false, events: [] };
  const key = lat.toFixed(2) + "," + lon.toFixed(2), hit = tmemo.get(key);
  if (hit && Date.now() - hit.at < 30 * 60e3) return hit.v;
  const q = new URLSearchParams({ latlong: lat.toFixed(4) + "," + lon.toFixed(4), radius: "50", unit: "miles", size: "60", sort: "date,asc", locale: "*",
    startDateTime: new Date().toISOString().replace(/\.\d+Z$/, "Z") });
  q.set("api" + "key", TM);
  const r = await fetch("https://app.ticketmaster.com/discovery/v2/events.json?" + q, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  const j = r && r.ok ? await r.json().catch(() => null) : null;
  const seen = new Set<string>();
  // deno-lint-ignore no-explicit-any
  const events = ((j?._embedded?.events || []) as any[]).map((e) => {
    const v = e._embedded?.venues?.[0] || {}, c = e.classifications?.[0] || {};
    // deno-lint-ignore no-explicit-any
    const img = ((e.images || []) as any[]).filter((i) => i.ratio === "16_9" && i.width >= 300).sort((a, b) => a.width - b.width)[0]?.url;
    return { name: clip(e.name, 120), date: clip(e.dates?.start?.localDate, 10), time: clip(e.dates?.start?.localTime, 8), venue: clip(v.name, 90),
      city: clip(v.city?.name, 50), mi: Number(e.distance) || null, url: good(e.url), img: good(img) || null,
      kind: clip(c.segment?.name, 30), genre: clip(c.genre?.name, 30) };
  }).filter((e) => { const k = e.name + "|" + e.date; if (!e.url || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
  const v = { configured: true, events };
  tmemo.set(key, { at: Date.now(), v });
  return v;
}

// ---------- streaming (TVmaze) ----------
let smemo: { day: string; v: unknown } | null = null;
async function streaming() {
  const d = today();
  if (smemo && smemo.day === d) return smemo.v;
  const get = (u: string) => fetch(u, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const [us, all] = await Promise.all([get(`https://api.tvmaze.com/schedule/web?date=${d}&country=US`), get(`https://api.tvmaze.com/schedule/web?date=${d}`)]);
  const by = new Map<number, Record<string, unknown>>();
  // deno-lint-ignore no-explicit-any
  for (const e of [...(us as any[]), ...(all as any[])]) {
    const s = e?._embedded?.show; if (!s || by.has(s.id)) continue;
    const svc = s.webChannel?.name || s.network?.name; if (!svc) continue;
    if (s.language !== "English") continue;
    const cc = s.webChannel?.country?.code || s.network?.country?.code || null; if (cc && cc !== "US") continue;
    const tag = e.season === 1 && e.number === 1 ? "New series" : e.number === 1 ? "New season" : e.type === "significant_special" ? "Special" : "";
    by.set(s.id, { show: clip(s.name, 90), ep: clip(e.name, 90), s: e.season, n: e.number, service: clip(svc, 40), tag, img: good(s.image?.medium) || null,
      url: good(s.url), genres: (s.genres || []).slice(0, 2).map((g: string) => clip(g, 20)), weight: Number(s.weight) || 0, rating: Number(s.rating?.average) || null });
  }
  // deno-lint-ignore no-explicit-any
  const list = [...by.values()].sort((a: any, b: any) => (b.tag ? 1 : 0) - (a.tag ? 1 : 0) || b.weight - a.weight).slice(0, 30);
  const v = { day: d, list };
  if (list.length) smemo = { day: d, v };
  return v;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const zip = new URL(req.url).searchParams.get("zip") || "";
  if (!/^\d{5}$/.test(zip)) return new Response(JSON.stringify({ error: "zip" }), { status: 400, headers: { ...cors(origin), "Content-Type": "application/json" } });
  const [a] = await sql`select name, state, lat, lon from public.map_areas where geoid = ${"Z" + zip} limit 1`;
  if (!a) return new Response(JSON.stringify({ error: "unknown zip" }), { status: 404, headers: { ...cors(origin), "Content-Type": "application/json" } });
  const mid = new URL(req.url).searchParams.get("movie") || "";
  if (mid) {
    const v = /^\d{1,9}$/.test(mid) ? await movieDetails(Number(mid)).catch(() => ({ error: "unavailable" })) : { error: "movie" };
    return new Response(JSON.stringify(v), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
  }
  const th = (new URL(req.url).searchParams.get("theater") || "").slice(0, 90);
  if (th) {
    const v = await oneTheater(zip, th, String(a.name || ""), String(a.state || ""), Number(a.lat), Number(a.lon)).catch(() => ({ days: [] }));
    return new Response(JSON.stringify(v), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=1800" } });
  }
  const [m, l, s, now] = await Promise.all([
    movies(zip, String(a.name || ""), String(a.state || ""), Number(a.lat), Number(a.lon)).catch(() => ({ theaters: [] })),
    live(Number(a.lat), Number(a.lon)).catch(() => ({ configured: !!TM, events: [] })),
    streaming().catch(() => ({ list: [] })),
    inTheaters().catch(() => ({ configured: !!TMDB, list: [] })),
  ]);
  return new Response(JSON.stringify({ place: a.name, state: a.state, movies: m, live: l, streaming: s, now,
    credit: "Showtimes: Google via SerpApi · Live events: Ticketmaster · Streaming: TVmaze (CC BY-SA) · Posters: TMDB" }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=600" } });
});

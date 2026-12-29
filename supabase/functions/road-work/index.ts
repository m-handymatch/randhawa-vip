// mylocalcircle.us: road work and closures from state transportation departments (Dec 28).
//
// Sources: the feeds in the U.S. DOT Work Zone Data Feed Registry (data.transportation.gov/d/69qe-yiui). All use one shared
// format (WZDx 4.x / CWZ 1.0), so one reader covers every state. Feeds marked `key` stay off until their secret is set.
// Each feed is read at most every 20 minutes, only when someone near that state looks, trimmed to what is closed now or in
// the next 48 hours, and shared by everyone. The ZIP only picks the area; nothing about visitors is kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const FRESH = 20 * 60e3, RADIUS = 15, AHEAD = 48 * 3600e3;

// st: states covered · name/link: the credit · key: secret name · q: key goes in the address · h: key goes in this header
type Feed = { id: string; st: string[]; name: string; link: string; url: string; key?: string; q?: string; h?: string; local?: boolean };
const F: Feed[] = [
  { id: "odot", st: ["OK"], name: "Oklahoma DOT", link: "https://oktraffic.org/", url: "https://oktraffic.org/api/Geojsons/workzones?&access_token=feOPynfHRJ5sdx8tf3IN5yOsGz89TAUuzHsN3V0jo1Fg41LcpoLhIRltaTPmDngD" },
  { id: "iowa", st: ["IA"], name: "Iowa DOT", link: "https://www.511ia.org/", url: "https://iowa-atms.cloud-q-free.com/api/rest/dataprism/wzdx/wzdxfeed" },
  { id: "fdot", st: ["FL"], name: "Florida DOT", link: "https://fl511.com/", url: "https://api.depot.fdot.gov/wzdx-latest" },
  { id: "fldot", st: ["FL"], name: "Florida DOT", link: "https://fl511.com/", url: "https://us-datacloud.one.network/fdot/feed.json?app_key=c4090b04-26de-c9ee-873b2bd9a38c" },
  { id: "mndot", st: ["MN"], name: "Minnesota DOT", link: "https://511mn.org/", url: "https://mn.carsprogram.org/carsapi_v1/api/wzdx" },
  { id: "mdot", st: ["MD"], name: "Maryland DOT", link: "https://chart.maryland.gov/", url: "https://filter.ritis.org/wzdx_v4.1/mdot.geojson" },
  { id: "mcdot", st: ["AZ"], name: "Maricopa County DOT", link: "https://www.aztech.org/", url: "https://wzdxapi.aztech.org/construction" },
  { id: "modot", st: ["MO"], name: "Missouri DOT", link: "https://traveler.modot.org/", url: "https://traveler.modot.org/timconfig/feed/desktop/mo_wzdx.json" },
  { id: "stcharles", st: ["MO"], name: "St. Charles County", link: "https://www.sccmo.org/", url: "https://scc.ridsi-dash.com:5000/wzdx.geojson" },
  { id: "wisdot", st: ["WI"], name: "Wisconsin DOT", link: "https://511wi.gov/", url: "https://511wi.gov/api/wzdx" },
  { id: "hidot", st: ["HI"], name: "Hawaii DOT", link: "https://hidot.hawaii.gov/", url: "https://ai.blyncsy.io/wzdx/hidot/feed" },
  { id: "wsdot", st: ["WA"], name: "Washington State DOT", link: "https://wsdot.com/travel/real-time/", url: "https://wzdx.wsdot.wa.gov/api/v4/WorkZoneFeed" },
  { id: "kytc", st: ["KY"], name: "Kentucky Transportation Cabinet", link: "https://goky.ky.gov/", url: "https://storage.googleapis.com/kytc-its-2020-openrecords/public/feeds/WZDx/kytc_wzdx_v4.1.geojson" },
  { id: "njdot", st: ["NJ"], name: "New Jersey (NJIT)", link: "https://511nj.org/", url: "https://smartworkzones.njit.edu/nj/wzdx" },
  { id: "kansas", st: ["KS"], name: "Kansas DOT", link: "https://www.kandrive.gov/", url: "https://ks.carsprogram.org/carsapi_v1/api/wzdx" },
  { id: "austin", st: ["TX"], name: "City of Austin", link: "https://data.austintexas.gov/d/d9mm-cjw9", url: "https://data.austintexas.gov/download/d9mm-cjw9" },
  { id: "dedot", st: ["DE"], name: "Delaware DOT", link: "https://deldot.gov/", url: "https://wzdx.e-dot.com/del_dot_feed_wzdx_v4.1.geojson" },
  { id: "ladotd", st: ["LA"], name: "Louisiana DOTD", link: "https://www.511la.org/", url: "https://wzdx.e-dot.com/la_dot_d_feed_wzdx_v4.1.geojson" },
  { id: "iddot", st: ["ID"], name: "Idaho DOT", link: "https://511.idaho.gov/", url: "https://511.idaho.gov/api/wzdx" },
  { id: "indot", st: ["IN"], name: "Indiana DOT", link: "https://511in.org/", url: "https://in.carsprogram.org/carsapi_v1/api/wzdx" },
  { id: "necdot", st: ["NH", "VT", "ME"], name: "New Hampshire, Vermont and Maine DOTs", link: "https://newengland511.org/", url: "https://api.dx.ne-compass.com/wzdx-latest/" },
  { id: "msdot", st: ["MS"], name: "Mississippi DOT", link: "https://www.mdottraffic.com/", url: "https://api.mdottraffic.com/prod/v3/data/wzdx" },
  { id: "nddot", st: ["ND"], name: "North Dakota DOT", link: "https://travel.dot.nd.gov/", url: "https://travelfiles.dot.nd.gov/geojson_nc/wzdx_geojson.json" },
  { id: "sddot", st: ["SD"], name: "South Dakota DOT", link: "https://sd511.org/", url: "https://sd.cdn.iteris-atis.com/wzdx/sd_wzdx_v1.geojson" },
  { id: "omaha", st: ["NE"], name: "City of Omaha", link: "https://keepomahamoving.com/", url: "https://us-datacloud.one.network/nebraska/omaha/feed.json?app_key=c4090b04-26de-c9ee-873b2bd9a38c" },
  { id: "gdot", st: ["GA"], name: "Georgia DOT", link: "https://511ga.org/", url: "https://us-datacloud.one.network/wzdxopenfeed?app_key=c4090b04-26de-c9ee-873b2bd9a38c" },
  { id: "nps", st: ["*"], name: "National Park Service", link: "https://www.nps.gov/", url: "https://developer.nps.gov/api/v1/roadevents?type=workzone", key: "NPS_KEY", h: "X-Api-Key" },
  // free, but each needs a key (secret name in `key`)
  { id: "bay511", st: ["CA"], name: "511 SF Bay", link: "https://511.org/", url: "https://api.511.org/traffic/wzdx", key: "BAY511_KEY", q: "api_key", local: true },
  { id: "cdot", st: ["CO"], name: "Colorado DOT", link: "https://www.cotrip.org/", url: "https://data.cotrip.org/api/v1/wzdx", key: "COTRIP_KEY", q: "apiKey" },
  { id: "txdot", st: ["TX"], name: "Texas DOT", link: "https://drivetexas.org/", url: "https://api.drivetexas.org/api/conditions.wzdx.geojson", key: "DRIVETEXAS_KEY", q: "key" },
  { id: "ohio", st: ["OH"], name: "Ohio DOT", link: "https://www.ohgo.com/", url: "https://publicapi.ohgo.com/api/work-zones/wzdx/4.2", key: "OHGO_KEY", q: "api-key" },
  { id: "idot", st: ["IL"], name: "Illinois DOT", link: "https://www.gettingaroundillinois.com/", url: "https://wzad-idot.illinois.gov/cwz/01.00", key: "IDOT_KEY", q: "api_key" },
  { id: "vdot", st: ["VA"], name: "Virginia DOT", link: "https://511.vdot.virginia.gov/", url: "https://data.511-atis-ttrip-prod.iteriscloud.com/smarterRoads/workzone/workZoneJSON/current/workZone.json", key: "VDOT_KEY", q: "token" },
  { id: "ptc", st: ["PA"], name: "Pennsylvania Turnpike", link: "https://www.paturnpike.com/", url: "https://atms.paturnpike.com/api/WZDxWorkZoneFeed", key: "PATURNPIKE_KEY", q: "api_key" },
  { id: "ncdot", st: ["NC"], name: "North Carolina DOT", link: "https://drivenc.gov/", url: "https://drivenc.gov/api/wzdx", key: "DRIVENC_KEY", q: "key" },
  { id: "ordot", st: ["OR"], name: "Oregon DOT", link: "https://tripcheck.com/", url: "https://api.odot.state.or.us/WZDx/v4.0/Workzones", key: "ODOT_OR_KEY", h: "Ocp-Apim-Subscription-Key" },
];
// city feeds list every permit: only full closures anywhere nearby and lane closures close to home are worth showing
const CITY = new Set(["City of Austin", "City of Omaha", "Maricopa County DOT", "St. Charles County"]), rank = { Full: 0, Lane: 1, Work: 2 };
// keys come from the admin page's key manager (encrypted in Supabase Vault), or a Supabase secret of the same name; re-read every 5 minutes
let KEYS: Record<string, string> = {}, keysAt = 0;
async function loadKeys() {
  if (Date.now() - keysAt < 5 * 60e3) return;
  const rows = await sql`select substr(name, 5) n, decrypted_secret s from vault.decrypted_secrets where name like 'key:%'`.catch(() => null);
  if (!rows) return;
  keysAt = Date.now(); KEYS = {};
  for (const f of F) if (f.key) { const v = String(rows.find((x) => x.n === f.key)?.s || Deno.env.get(f.key) || "").trim(); if (v) KEYS[f.key] = v; }
}
const on = (f: Feed) => !f.key || !!KEYS[f.key];

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const clip = (s: unknown, n: number) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const r5 = (n: number) => Math.round(n * 1e5) / 1e5;
type Item = { r: string; d: string; t: "Full" | "Lane" | "Work"; s: string; e: string; n: string; a: string; b: string; p: number[][] };

const skipped: Record<string, Record<string, number>> = {};   // how many entries were left out of each feed and why (feed status only)
// deno-lint-ignore no-explicit-any
function trim(j: any, f: Feed): Item[] {
  const now = Date.now(), out: Item[] = [], seen = new Set<string>();
  const why: Record<string, number> = skipped[f.id] = {}, skip = (k: string) => { why[k] = (why[k] || 0) + 1; };
  // deno-lint-ignore no-explicit-any
  for (const ft of (j?.features || []) as any[]) {
    const p = ft?.properties || {}, c = p.core_details || p, g = ft?.geometry;
    if (!g?.coordinates || /detour/i.test(String(c.event_type || ""))) { skip("no place or detour"); continue; }
    const s = Date.parse(p.start_date || c.start_date || ""), e = Date.parse(p.end_date || c.end_date || "");
    const off = !isFinite(s) ? "no start" : !isFinite(e) ? "no end" : e < now ? "ended" : s > now + AHEAD ? "later" : /completed|cancelled/i.test(String(p.event_status || c.event_status || "")) ? "completed" : "";
    if (off) { skip(off); continue; }
    const imp = String(p.vehicle_impact || "").toLowerCase();
    if (/^all-lanes-open/.test(imp)) { skip("all lanes open"); continue; }                                     // work beside the road: nothing is closed
    const t = /^all-lanes-closed/.test(imp) ? "Full" : /closed|alternating|flagging|one-way/.test(imp) ? "Lane" : "Work";
    let pts: number[][] = g.type === "Point" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates.flat() : g.coordinates;
    if (!Array.isArray(pts) || !pts.length) continue;
    pts = pts.filter((q) => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]) && Math.abs(q[1]) <= 72 && q[0] < -60);
    if (!pts.length) continue;
    if (pts.length > 50) { const step = (pts.length - 1) / 49; pts = Array.from({ length: 50 }, (_, i) => pts[Math.round(i * step)]); }
    pts = pts.map((q) => [r5(q[0]), r5(q[1])]);
    const names = (Array.isArray(c.road_names) ? c.road_names : [c.road_name]).map((x: unknown) => clip(x, 60)).filter(Boolean);
    const full = clip(c.description || p.description, 2000), note = full.length > 280 ? full.slice(0, 278).replace(/\s+\S*$/, "") + "…" : full, r = road(names[0] || clip(c.name, 60), note, f);
    // only a shoulder is closed: every lane and ramp is open, so it isn't worth a line
    if (t === "Work" && /shoulders?\s+closed/i.test(full) && !/(lane|ramp|road|street|bridge)s?\b[^.;]*\bclos|closures/i.test(full)) continue;
    if (f.local && /^(I|US|SR|CA|Hwy|State Route|Interstate)[\s-]?\d/i.test(r)) continue;   // Caltrans already covers these
    const k = [r, s, e, pts[0].join()].join("|"); if (seen.has(k)) continue; seen.add(k);
    const d = clip(c.direction, 14);
    out.push({ r, d: /^(north|south|east|west)bound$/i.test(d) ? d.toLowerCase() : "", t, s: new Date(s).toISOString(), e: new Date(e).toISOString(), n: note,
      a: clip(p.beginning_cross_street, 70), b: clip(p.ending_cross_street, 70), p: pts });
  }
  return out.slice(0, 6000);
}
// readable road names: "005" in Washington is I-5, "I-94 WB" already says its direction elsewhere, some feeds only name the road in the note
const WA_I = new Set([5, 82, 90, 182, 205, 405, 705]), WA_US = new Set([2, 12, 97, 101, 195, 197, 395, 730]);
function road(r: string, note: string, f: Feed): string {
  if (f.id === "wsdot" && /^\d{1,3}$/.test(r)) { const n = Number(r); return (WA_I.has(n) ? "I-" : WA_US.has(n) ? "US-" : "SR-") + n; }
  r = r.replace(/\s+(NB|SB|EB|WB|[NSEW])$/i, "").trim();
  if (!r || /^(road work|unknown|n\/?a|null)$/i.test(r)) r = note.split(/[.:;]|\sFR(OM)?\s/i)[0].slice(0, 60).trim() || "Road work";
  return r;
}
type Saved = { at: number; items: Item[]; err?: string; raw?: number };
const memo = new Map<string, Saved>(), busy = new Map<string, Promise<Saved>>();
async function pull(f: Feed): Promise<Saved> {
  const k = f.key ? KEYS[f.key] || "" : "", u = new URL(f.url), h: Record<string, string> = { Accept: "application/geo+json, application/json", "User-Agent": "mylocalcircle.us/1.0 (community site)" };
  if (f.q) u.searchParams.set(f.q, k);
  if (f.h) h[f.h] = k;
  const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(28000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error("HTTP " + r.status); }
  const j = JSON.parse((await r.text()).replace(/^\uFEFF/, ""));
  if (!Array.isArray(j?.features)) throw new Error("not a road-work list");
  const v: Saved = { at: Date.now(), items: trim(j, f), raw: j.features.length };
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${"WZ4:" + f.id}, now(), 'road work', ${sql.json({ raw: v.raw, items: v.items } as never)})
    on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => null);
  return v;
}
// Dec 29: only our own words, never the raw error: a network error quotes the address, and the address can hold a key
function why(e: unknown): string {
  const m = String((e as Error)?.message || ""), h = m.match(/^HTTP (\d{3})$/);
  return h ? h[0] : m === "not a road-work list" ? m : (e as Error)?.name === "TimeoutError" ? "too slow" : e instanceof SyntaxError ? "not data" : "unreachable";
}
function refresh(f: Feed): Promise<Saved> {
  let p = busy.get(f.id);
  if (!p) {
    p = pull(f).catch((e) => ({ at: Date.now() - FRESH + 3 * 60e3, items: memo.get(f.id)?.items || [], err: why(e) }))   // try again in 3 minutes
      .then((v) => { memo.set(f.id, v); busy.delete(f.id); return v; });
    busy.set(f.id, p);
  }
  return p;
}
async function feed(f: Feed): Promise<Saved> {
  let m = memo.get(f.id);
  if (!m) {
    const [row] = await sql`select fetched_at, items from private.legis_cache where state = ${"WZ4:" + f.id}`;
    // deno-lint-ignore no-explicit-any
    if (row) { m = { at: Date.parse(row.fetched_at), items: (row.items as any)?.items || [], raw: (row.items as any)?.raw }; memo.set(f.id, m); }
  }
  if (m && Date.now() - m.at < FRESH) return m;
  const p = refresh(f);
  if (m && !m.err && Date.now() - m.at < 6 * 3600e3) {      // answer from the saved copy and update it behind the scenes
    // deno-lint-ignore no-explicit-any
    try { (globalThis as any).EdgeRuntime?.waitUntil(p); } catch { /* not available */ }
    return m;
  }
  return p;
}
const dist = (a: number, b: number, c: number, d: number) => { const x = (d - b) * Math.cos((a + c) / 2 * Math.PI / 180), y = c - a; return Math.sqrt(x * x + y * y) * 69.05; };

// Dec 29: one line per job. States list each work shift, each direction and each block separately; entries become one when they
// share the road, the kind of closure, the job's description (dates and directions aside) and the place. Different ramps stay apart.
type Near = Item & { mi: number; src: string; link: string };
type Merged = Near & { ps?: number[][][]; more?: string[][] };
const job = (n: string) => n.toLowerCase().replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?|\d{1,2}:\d{2}(:\d{2})?\s*([ap]\.?m\.?)?/g, "").replace(/\b(north|south|east|west)(bound)?\b|\b[nsew]b\b/g, "").replace(/\s+/g, " ").trim();
function merge(L: Near[]): Merged[] {
  const now = Date.now(), groups = new Map<string, Near[][]>();
  for (const i of L) {
    const k = [i.src, i.r.replace(/(\d)[NSEW]\b/, "$1"), i.t, job(i.n)].join("|"), cs = groups.get(k) || [];
    const c = cs.find((g) => g.some((m) => Math.abs(m.mi - i.mi) < 1 && m.p.some((a) => i.p.some((b) => dist(a[1], a[0], b[1], b[0]) <= 0.25))));
    if (c) c.push(i); else cs.push([i]);
    groups.set(k, cs);
  }
  return [...groups.values()].flat().map((g) => {
    if (g.length === 1) return g[0];
    const spans: number[][] = [];                                  // join shifts that overlap; keep separate ones apart
    for (const [s, e] of g.map((x) => [Date.parse(x.s), Date.parse(x.e)]).sort((a, b) => a[0] - b[0])) {
      const l = spans[spans.length - 1]; if (l && s <= l[1]) l[1] = Math.max(l[1], e); else spans.push([s, e]);
    }
    const [first, ...rest] = spans.filter((x) => x[1] > now), iso = (n: number) => new Date(n).toISOString();
    const base = [...g].sort((a, b) => Number(Date.parse(a.s) > first[1]) - Number(Date.parse(b.s) > first[1]) || Number(Date.parse(b.e) > now) - Number(Date.parse(a.e) > now) || a.mi - b.mi)[0], ds = new Set(g.map((x) => x.d)), blocks = new Set(g.map((x) => [x.a, x.b].sort().join())), paths = new Map(g.map((x) => [x.p.map(String).sort().join(";"), x.p]));
    return { ...base, mi: Math.min(...g.map((x) => x.mi)), s: iso(first[0]), e: iso(first[1]), d: ds.size > 1 ? "both directions" : base.d, a: blocks.size > 1 ? "" : base.a, b: blocks.size > 1 ? "" : base.b,
      ps: [...paths.values()].slice(0, 25), more: rest.slice(0, 3).map((x) => x.map(iso)) };
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const send = (v: unknown, age = 300) => new Response(JSON.stringify(v), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=" + age } });
  await loadKeys();
  const q = new URL(req.url).searchParams, id = q.get("feed");
  if (id) {   // how one feed is doing (same saved copy as everyone gets)
    const f = F.find((x) => x.id === id); if (!f) return send({ error: "feed" });
    if (!on(f)) return send({ feed: id, on: false });
    const v = await feed(f), n = (t: string) => v.items.filter((i) => i.t === t).length;
    return send({ feed: id, on: true, err: v.err || null, listed: v.raw ?? null, kept: v.items.length, full: n("Full"), lane: n("Lane"), work: n("Work"), skipped: skipped[id] || null, at: new Date(v.at).toISOString(), sample: v.items[0] ? { ...v.items[0], p: v.items[0].p.length } : null }, 30);
  }
  const zip = q.get("zip") || ""; if (!/^\d{5}$/.test(zip)) return send({ error: "zip" });
  const [c] = await sql`select lat, lon, state from public.map_areas where geoid = ${"Z" + zip} limit 1`;
  if (!c) return send({ supported: false });
  const lat = Number(c.lat), lon = Number(c.lon), dy = RADIUS / 69, dx = dy / Math.cos(lat * Math.PI / 180);
  const near = await sql`select distinct state from public.map_areas where kind = 'zcta' and lat between ${lat - dy} and ${lat + dy} and lon between ${lon - dx} and ${lon + dx} and state is not null limit 6`;
  const sts = new Set<string>([String(c.state), ...near.map((x) => String(x.state))]);
  const use = F.filter((f) => on(f) && (f.st[0] === "*" || f.st.some((s) => sts.has(s))));
  const own = use.some((f) => f.st.includes(String(c.state)));
  const got = await Promise.all(use.map((f) => feed(f).then((v) => ({ f, v })).catch(() => ({ f, v: { at: 0, items: [], err: "x" } as Saved }))));
  const now = Date.now(), seen = new Set<string>(), found = got.flatMap(({ f, v }) => v.items.filter((i) => Date.parse(i.e) > now).map((i) => {
    let mi = 999; for (const p of i.p) { const m = dist(lat, lon, p[1], p[0]); if (m < mi) mi = m; }
    return { ...i, mi: Math.round(mi * 10) / 10, src: f.name, link: f.link };
  })).filter((i) => { const k = i.r + i.s + i.p[0].join(); if (i.mi > (i.t === "Full" ? RADIUS : i.t === "Lane" ? (CITY.has(i.src) ? 4 : RADIUS) : CITY.has(i.src) ? 0 : 8) || seen.has(k)) return false; seen.add(k); return true; });
  const items = merge(found).sort((a, b) => rank[a.t] - rank[b.t] || a.mi - b.mi).slice(0, 60).sort((a, b) => a.mi - b.mi);   // closures first when there are too many to show
  const ok = got.filter((g) => !g.v.err || g.v.items.length);
  return send({ supported: own && ok.length > 0, radius: RADIUS, sources: [...new Map(ok.map((g) => [g.f.name, { name: g.f.name, link: g.f.link }])).values()], total: items.length, items });
});

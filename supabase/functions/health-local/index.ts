// mylocalcircle.us: local health cards for the "Health videos & charts" panel.
// All U.S. government sources, free to reuse, no keys:
//  - CDC PLACES (data.cdc.gov, ZCTA data, 2025 release): health estimates for a ZIP, next to the U.S. average
//  - CDC wastewater viral activity levels (data.cdc.gov): COVID-19, flu A and RSV in the county's wastewater
//  - MyHealthfinder (U.S. Department of Health and Human Services): a different health tip each day
// ZIP to county comes from our own map_areas table. Results are cached 12 hours per ZIP. Nothing about visitors is kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us", "https://localconnect.site"]);
const UA = { "User-Agent": "mylocalcircle.us health panel (https://mylocalcircle.us/privacy)" };
const PLACES = "https://data.cdc.gov/resource/kee5-23sr.json";
const WW = "https://data.cdc.gov/resource/atcp-73re.json";
const MEASURES: [string, string, string][] = [   // field, label, "lower is better" (L) or "higher is better" (H)
  ["obesity_crudeprev", "Adults with obesity", "L"], ["diabetes_crudeprev", "Diabetes", "L"], ["bphigh_crudeprev", "High blood pressure", "L"],
  ["csmoking_crudeprev", "Smoke cigarettes", "L"], ["sleep_crudeprev", "Sleep under 7 hours", "L"], ["lpa_crudeprev", "No leisure-time exercise", "L"],
  ["depression_crudeprev", "Depression", "L"], ["checkup_crudeprev", "Had a checkup this year", "H"], ["binge_crudeprev", "Binge drinking", "L"],
  ["casthma_crudeprev", "Asthma", "L"],
];
const STATES: Record<string, string> = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico" };

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const j = (u: string) => fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
const text = (h: string) => String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&rsquo;|&#8217;/g, "\u2019").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const sentences = (t: string, n = 2) => ((t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]).slice(0, n).join("").trim());

let usMemo: { at: number; v: Record<string, number> } | null = null;
async function usAverages() {
  if (usMemo && Date.now() - usMemo.at < 30 * 864e5) return usMemo.v;
  const sel = MEASURES.map(([f]) => `sum(${f}*totalpopulation)/sum(totalpopulation) as ${f}`).join(",");
  const r = (await j(PLACES + "?$select=" + encodeURIComponent(sel)))[0] || {};
  const v: Record<string, number> = {}; MEASURES.forEach(([f]) => { if (r[f] != null) v[f] = Math.round(+r[f] * 10) / 10; });
  usMemo = { at: Date.now(), v }; return v;
}
async function places(zip: string) {
  const [row] = await j(PLACES + "?zcta5=" + zip);
  if (!row) return null;
  const us = await usAverages().catch(() => ({} as Record<string, number>));
  return { pop: +row.totalpopulation || null, measures: MEASURES.filter(([f]) => row[f] != null).map(([f, label, dir]) => ({ label, zip: +row[f], us: us[f] ?? null, better: dir })) };
}
async function wastewater(state: string, county: string) {
  const c = county.replace(/ (County|Parish|Borough|Census Area|Municipality)$/i, "").replace(/'/g, "''");
  const rows = await j(WW + "?$where=" + encodeURIComponent(`state_territory='${state.replace(/'/g, "''")}' AND counties_served like '%${c}%'`) + "&$order=week_end DESC&$limit=60");
  if (!rows.length) return null;
  const weeks = [...new Set(rows.map((r: any) => String(r.week_end).slice(0, 10)))].sort().reverse();
  const RANK: Record<string, number> = { "Very Low": 0, Low: 1, Moderate: 2, High: 3, "Very High": 4 };
  const NAME: Record<string, string> = { "SARS-CoV-2": "COVID-19", "Influenza A virus": "Flu (A)", RSV: "RSV" };
  const worst = (wk: string, p: string) => rows.filter((r: any) => String(r.week_end).slice(0, 10) === wk && r.pathogen_target === p && r.site_wval_category in RANK)
    .reduce((m: string | null, r: any) => (m == null || RANK[r.site_wval_category] > RANK[m] ? r.site_wval_category : m), null);
  const out = Object.keys(NAME).map((p) => {
    const now = worst(weeks[0], p), prev = weeks[1] ? worst(weeks[1], p) : null;
    return now ? { virus: NAME[p], level: now, trend: prev == null ? null : RANK[now] > RANK[prev] ? "up" : RANK[now] < RANK[prev] ? "down" : "same" } : null;
  }).filter(Boolean);
  return out.length ? { week: weeks[0], sites: new Set(rows.filter((r: any) => String(r.week_end).slice(0, 10) === weeks[0]).map((r: any) => r.site)).size, viruses: out } : null;
}
let topics: { at: number; v: { Id: string; Title: string }[] } | null = null;
async function tip() {
  if (!topics || Date.now() - topics.at > 7 * 864e5) {
    const r = await j("https://odphp.health.gov/myhealthfinder/api/v4/itemlist.json?Type=topic");
    topics = { at: Date.now(), v: (r?.Result?.Items?.Item || []).filter((t: any) => t.Id && t.Title) };
  }
  const L = topics.v; if (!L.length) return null;
  const day = Math.floor(Date.now() / 864e5), t = L[day % L.length];
  const r = await j("https://odphp.health.gov/myhealthfinder/api/v4/topicsearch.json?TopicId=" + encodeURIComponent(t.Id));
  const res = r?.Result?.Resources?.Resource?.[0]; if (!res) return null;
  const secs = (res.Sections?.section || []) as { Title: string; Content: string }[];
  const overview = secs.find((s) => /overview/i.test(s.Title)) || secs[0];
  const actions = secs.filter((s) => /^take action/i.test(s.Title)).slice(0, 4).map((s) => ({ title: s.Title.replace(/^take action:\s*/i, ""), text: sentences(text(s.Content), 2) }));
  return { title: res.Title, image: /^https:\/\//.test(res.ImageUrl || "") ? res.ImageUrl : null, summary: sentences(text(overview?.Content || ""), 3), actions,
    url: /^https:\/\/odphp\.health\.gov\//.test(res.AccessibleVersion || "") ? res.AccessibleVersion : "https://odphp.health.gov/myhealthfinder" };
}

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  const zip = (new URL(req.url).searchParams.get("zip") || "").trim();
  if (!/^\d{5}$/.test(zip)) return new Response('{"error":"zip"}', { status: 400, headers: h });
  const k = "v1|" + zip + "|" + Math.floor(Date.now() / 864e5);
  const hit = await sql`select body from private.health_local where k = ${k} and fetched_at > now() - interval '12 hours'`;
  if (hit.length) return new Response(JSON.stringify(hit[0].body), { headers: { ...h, "Cache-Control": "public, max-age=3600" } });

  const area = await sql`select z.name, z.state, c.name as county from public.map_areas z left join public.map_areas c on c.kind <> 'zcta' and right(c.geoid, 5) = z.county_geoid where z.geoid = ${"Z" + zip} limit 1`;
  const a = area[0] || {};
  const [pl, ww, tp] = await Promise.all([
    places(zip).catch((e) => (console.error("places", String(e)), null)),
    a.county && STATES[a.state] ? wastewater(STATES[a.state], a.county).catch((e) => (console.error("ww", String(e)), null)) : Promise.resolve(null),
    tip().catch((e) => (console.error("tip", String(e)), null)),
  ]);
  const body = { zip, place: a.name || null, county: a.county || null, state: a.state || null, places: pl, wastewater: ww, tip: tp, at: new Date().toISOString() };
  if (pl || ww || tp) await sql`insert into private.health_local (k, body) values (${k}, ${sql.json(body)}) on conflict (k) do update set body = excluded.body, fetched_at = now()`;
  return new Response(JSON.stringify(body), { headers: { ...h, "Cache-Control": "public, max-age=3600" } });
});

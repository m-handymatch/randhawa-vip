// mylocalcircle.us: bills that recently passed a chamber or became law, for one state and for Congress.
//
// Source: LegiScan API (free public key, CC BY 4.0 — credit "LegiScan" wherever shown). Needs the secret LEGISCAN_KEY.
// Dec 25: Congress comes from the official Congress.gov API instead when CONGRESS_KEY is set (5,000 requests an hour,
// public domain); cached the same way under state "US". LegiScan stays for the 50 states.
// One getMasterList call per jurisdiction per day at most (cached in private.legis_cache and shared by all
// visitors), so visitor traffic never adds LegiScan queries. A monthly cap (private.take_legis_request, 8,000)
// keeps us under LegiScan's 10,000-a-month limit. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const KEY = Deno.env.get("LEGISCAN_KEY") || "", CKEY = Deno.env.get("CONGRESS_KEY") || "";
const CG_PATH: Record<string, string> = { HR: "house-bill", S: "senate-bill", HRES: "house-resolution", SRES: "senate-resolution", HJRES: "house-joint-resolution",
  SJRES: "senate-joint-resolution", HCONRES: "house-concurrent-resolution", SCONRES: "senate-concurrent-resolution" };
const CG_LABEL: Record<string, string> = { HR: "H.R.", S: "S.", HRES: "H.Res.", SRES: "S.Res.", HJRES: "H.J.Res.", SJRES: "S.J.Res.", HCONRES: "H.Con.Res.", SCONRES: "S.Con.Res." };
const ord = (n: number) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
// what the latest action says about how far a bill got
function cgStatus(t: string): number {
  if (/became public law|signed by president/i.test(t)) return 4;
  if (/vetoed/i.test(t)) return 5;
  if (/presented to president|cleared for white house|passed (house|senate)[^.]*agreed to (house|senate) amendment|resolving differences/i.test(t)) return 3;
  if (/passed (house|senate)|on passage passed|received in the (senate|house)|passed\/agreed to in (house|senate)/i.test(t)) return 2;
  return 0;
}
async function refreshCongress() {
  const from = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().replace(/\.\d{3}Z$/, "Z"), seen = new Set<string>();
  // deno-lint-ignore no-explicit-any
  const items: any[] = [];
  let url: string | null = `https://api.congress.gov/v3/bill?format=json&limit=250&sort=updateDate+desc&fromDateTime=${from}`;
  for (let page = 0; url && page < 5; page++) {
    // Dec 27: the key goes in a header (api.data.gov accepts X-Api-Key); a failed first page keeps the saved list instead of emptying it
    const r = await fetch(url, { headers: { "X-Api-Key": CKEY }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!r || !r.ok) { if (page === 0) throw new Error("congress.gov " + (r ? r.status : "unreachable")); break; }
    const j = await r.json().catch(() => null);
    for (const b of j?.bills || []) {
      const type = String(b.type || "").toUpperCase(), code = cgStatus(String(b.latestAction?.text || ""));
      const date = b.latestAction?.actionDate, key = `${b.congress}/${type}/${b.number}`;
      if (!code || !date || !CG_PATH[type] || seen.has(key) || Date.parse(date) < Date.now() - KEEP_DAYS * 864e5) continue;
      seen.add(key);
      items.push({ id: `cg:${b.congress}/${type.toLowerCase()}/${b.number}`, number: `${CG_LABEL[type]} ${b.number}`, title: String(b.title || "").slice(0, 300),
        status: STATUS[code], code, date, action: String(b.latestAction?.text || "").slice(0, 200),
        url: `https://www.congress.gov/bill/${ord(Number(b.congress))}-congress/${CG_PATH[type]}/${b.number}` });
    }
    url = j?.pagination?.next || null;
  }
  items.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.code - a.code);
  const list = items.slice(0, 60), congress = list[0] ? Number(String(list[0].id).slice(3).split("/")[0]) : 0;
  const session = congress ? `${ord(congress)} Congress` : "";
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values ('US', now(), ${session}, ${sql.json(list)})
    on conflict (state) do update set fetched_at = now(), session = excluded.session, items = excluded.items`;
  return { state: "US", session, fetched_at: new Date().toISOString(), items: list, source: "congress.gov" };
}
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC US".split(" "));
const STATUS: Record<number, string> = { 2: "Passed one chamber", 3: "Passed both chambers", 4: "Signed into law", 5: "Vetoed" };
const KEEP_DAYS = 14, FRESH_HOURS = 24;
const LAW_FROM = "2026-01-01";   // Dec 26: "New in 2027" = laws signed from 2026 on (most take effect in 2027), plus laws signed during 2027

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const safeUrl = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{3,400}$/.test(u) ? u : null);

async function refresh(st: string) {
  const [{ ok }] = await sql`select private.take_legis_request() ok`;
  if (!ok) return null;
  const u = `https://api.legiscan.com/?key=${encodeURIComponent(KEY)}&op=getMasterList&state=${st}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r || !r.ok) return null;
  const j = await r.json().catch(() => null);
  if (!j || j.status !== "OK" || !j.masterlist) return null;
  const ml = j.masterlist, cut = Date.now() - KEEP_DAYS * 864e5;
  // deno-lint-ignore no-explicit-any
  const items = Object.keys(ml).filter((k) => k !== "session").map((k) => ml[k] as any)
    .filter((b) => STATUS[b?.status] && b?.status_date && Date.parse(b.status_date) >= cut)
    .map((b) => ({ id: b.bill_id, number: String(b.number || "").slice(0, 20), title: String(b.title || b.description || "").slice(0, 300),
      status: STATUS[b.status], code: b.status, date: b.status_date, action: String(b.last_action || "").slice(0, 200), url: safeUrl(b.url) }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.code - a.code)
    .slice(0, 60);
  const session = String(ml.session?.session_name || ml.session?.session_title || "").slice(0, 80);
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${st}, now(), ${session}, ${sql.json(items)})
    on conflict (state) do update set fetched_at = now(), session = excluded.session, items = excluded.items`;
  // Dec 26: laws signed since LAW_FROM (status 4 = passed/signed) for "New in 2027"; same master list, no extra request
  // deno-lint-ignore no-explicit-any
  const signed = Object.keys(ml).filter((k) => k !== "session").map((k) => ml[k] as any)
    .filter(isLaw).map(lawItem);
  await mergeLaws(st, signed, session);
  return { state: st, session, fetched_at: new Date().toISOString(), items };
}
// Dec 26: a signed bill (status 4), not a resolution (AR, SR, HR, ACR, SJR...) or a proposed constitutional amendment (ACA, SCA: voters decide those)
// deno-lint-ignore no-explicit-any
const isLaw = (b: any) => b?.status === 4 && b?.status_date && b.status_date >= LAW_FROM && !/^([A-Z]{0,3}R|[AS]CA)\d+$/i.test(String(b.number || ""));
// deno-lint-ignore no-explicit-any
const lawItem = (b: any) => ({ id: b.bill_id, number: String(b.number || "").slice(0, 20), title: String(b.title || b.description || "").slice(0, 300), date: b.status_date, url: safeUrl(b.url) });
// deno-lint-ignore no-explicit-any
async function mergeLaws(st: string, add: any[], session: string | null) {
  const [old] = await sql`select items, session from private.legis_cache where state = ${st + "+L"}`;
  const byId = new Map<string, unknown>();
  // deno-lint-ignore no-explicit-any
  for (const it of [...((old?.items as any[]) || []), ...add]) if (it && it.date >= LAW_FROM && !/^([A-Z]{0,3}R|[AS]CA)\d+$/i.test(String(it.number || ""))) byId.set(String(it.id), it);
  // deno-lint-ignore no-explicit-any
  const laws = [...byId.values()].sort((a: any, b: any) => String(b.date).localeCompare(String(a.date))).slice(0, 5000);
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${st + "+L"}, now(), ${session ?? old?.session ?? ""}, ${sql.json(laws)})
    on conflict (state) do update set fetched_at = now(), session = excluded.session, items = excluded.items`;
}
// Dec 26: once per state, also read the session(s) that ran in 2026 (a new session may already have started), within the monthly cap
async function addPriorSessions(st: string) {
  const [done] = await sql`select 1 from private.legis_cache where state = ${st + "+P"}`;
  if (done) return;
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${st + "+P"}, now(), '', '[]'::jsonb) on conflict (state) do nothing`;
  const take = async () => { const [{ ok }] = await sql`select private.take_legis_request() ok`; return ok; };
  if (!(await take())) return;
  const r = await fetch(`https://api.legiscan.com/?key=${encodeURIComponent(KEY)}&op=getSessionList&state=${st}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  const j = r && r.ok ? await r.json().catch(() => null) : null;
  // deno-lint-ignore no-explicit-any
  const ss = ((j?.sessions || []) as any[]).filter((x) => Number(x.year_start) <= 2026 && Number(x.year_end) >= 2026).slice(0, 3);
  for (const x of ss) {
    if (!(await take())) break;
    const r2 = await fetch(`https://api.legiscan.com/?key=${encodeURIComponent(KEY)}&op=getMasterList&id=${encodeURIComponent(String(x.session_id))}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
    const j2 = r2 && r2.ok ? await r2.json().catch(() => null) : null;
    const ml = j2?.masterlist; if (!ml) continue;
    // deno-lint-ignore no-explicit-any
    await mergeLaws(st, Object.keys(ml).filter((k) => k !== "session").map((k) => ml[k] as any).filter(isLaw).map(lawItem), null);
  }
  await sql`update private.legis_cache set items = ${sql.json(ss.map((x) => ({ id: x.session_id, name: x.session_name })))} where state = ${st + "+P"}`;
}

async function get(st: string) {
  const [row] = await sql`select state, session, fetched_at, items, fetched_at > now() - make_interval(hours => ${FRESH_HOURS}) fresh from private.legis_cache where state = ${st}`;
  const oldSource = st === "US" && CKEY && row && Array.isArray(row.items) && row.items.length && !String(row.items[0].id).startsWith("cg:");   // switch to Congress.gov right away
  const emptyOld = row && Array.isArray(row.items) && !row.items.length && Date.parse(row.fetched_at) < Date.now() - 2 * 3600e3;   // Dec 27: an empty list is re-checked every 2 hours
  if (row && row.fresh && !oldSource && !emptyOld) return { state: st, session: row.session, fetched_at: row.fetched_at, items: row.items };
  if (row) await sql`update private.legis_cache set fetched_at = now() where state = ${st}`;   // claim the refresh so parallel visitors don't repeat it
  const fresh = st === "US" && CKEY ? await refreshCongress().catch(() => null) : KEY ? await refresh(st).catch(() => null) : null;
  if (!fresh && row) await sql`update private.legis_cache set fetched_at = ${row.fetched_at} where state = ${st}`;
  return fresh || (row ? { state: st, session: row.session, fetched_at: row.fetched_at, items: row.items, stale: true } : { state: st, items: [] });
}

// Dec 26: federal public laws signed since LAW_FROM (Congress.gov /law; the 119th and, from Jan 2027, the 120th Congress)
async function refreshUSLaws() {
  // deno-lint-ignore no-explicit-any
  const items: any[] = [];
  for (const c of [119, 120]) {
    for (let off = 0; off < 1000; off += 250) {
      const r = await fetch(`https://api.congress.gov/v3/law/${c}?format=json&limit=250&offset=${off}`, { headers: { "X-Api-Key": CKEY }, signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (!r || !r.ok) break;
      const j = await r.json().catch(() => null), bills = j?.bills || [];
      for (const b of bills) {
        const type = String(b.type || "").toUpperCase(), date = b.latestAction?.actionDate, pl = (b.laws || [])[0];
        if (!date || date < LAW_FROM || !CG_PATH[type]) continue;
        items.push({ id: `cg:${c}/${type.toLowerCase()}/${b.number}`, number: `${CG_LABEL[type]} ${b.number}`, law: pl ? `${pl.type || "Public Law"} ${pl.number}` : "", title: String(b.title || "").slice(0, 300), date,
          url: `https://www.congress.gov/bill/${ord(c)}-congress/${CG_PATH[type]}/${b.number}` });
      }
      if (bills.length < 250) break;
    }
  }
  items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const list = items.slice(0, 500);
  await sql`insert into private.legis_cache (state, fetched_at, session, items) values ('US+L', now(), '', ${sql.json(list)})
    on conflict (state) do update set fetched_at = now(), items = excluded.items`;
  return list;
}
async function getLaws(st: string) {
  if (st !== "US" && KEY) await addPriorSessions(st).catch(() => null);
  const [row] = await sql`select items, session, fetched_at > now() - interval '30 hours' fresh from private.legis_cache where state = ${st + "+L"}`;
  if (row && row.fresh) return { items: row.items, session: row.session };
  if (st === "US") { const l = CKEY ? await refreshUSLaws().catch(() => null) : null; return { items: l || row?.items || [], session: "" }; }
  if (KEY) { await refresh(st).catch(() => null); const [r2] = await sql`select items, session from private.legis_cache where state = ${st + "+L"}`; if (r2) return { items: r2.items, session: r2.session }; }
  return { items: row?.items || [], session: row?.session || "" };
}
// Dec 26: the visitor's county (from our ZIP table) and its official website (Wikidata P856, found by county FIPS P882); cached 30 days
async function getCounty(zip: string) {
  if (!/^\d{5}$/.test(zip)) return null;
  const [a] = await sql`select c.name, z.county_geoid g from public.map_areas z left join public.map_areas c on c.kind <> 'zcta' and right(c.geoid, 5) = z.county_geoid where z.geoid = ${"Z" + zip} limit 1`;
  if (!a || !a.g) return null;
  const key = "C" + a.g, [row] = await sql`select items, fetched_at > now() - interval '30 days' fresh from private.legis_cache where state = ${key}`;
  // deno-lint-ignore no-explicit-any
  let site = row ? ((row.items as any)?.[0]?.site ?? null) : null;
  if (!row || !row.fresh) {
    const q = `SELECT ?site WHERE { ?c wdt:P882 "${a.g}"; wdt:P856 ?site . } LIMIT 3`;
    const r = await fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q), { headers: { "User-Agent": "mylocalcircle.us/1.0 (community site)", Accept: "application/sparql-results+json" }, signal: AbortSignal.timeout(12000) }).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    // deno-lint-ignore no-explicit-any
    const found = (j?.results?.bindings || []).map((x: any) => safeUrl(x.site?.value)).filter(Boolean)[0];
    if (found || !row) site = found || null;
    await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${key}, now(), ${a.name || ""}, ${sql.json([{ site }])})
      on conflict (state) do update set fetched_at = now(), session = excluded.session, items = excluded.items`;
  }
  return { name: a.name || null, geoid: a.g, site };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const qs = new URL(req.url).searchParams, st = (qs.get("st") || "").toUpperCase();
  if (!KEY && !CKEY) return new Response(JSON.stringify({ configured: false }), { headers: { ...cors(origin), "Content-Type": "application/json" } });
  if (qs.has("laws")) {   // Dec 26: New in 2027 (county links, state laws, federal laws)
    const [state, us, county] = await Promise.all([STATES.has(st) && st !== "US" ? getLaws(st) : Promise.resolve(null), getLaws("US"), getCounty(qs.get("zip") || "").catch(() => null)]);
    return new Response(JSON.stringify({ configured: true, from: LAW_FROM, state: state && { st, ...state }, congress: us, county, credit: "LegiScan (CC BY 4.0) · Congress.gov" }),
      { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
  }
  const [state, us] = await Promise.all([STATES.has(st) && st !== "US" ? get(st) : Promise.resolve(null), get("US")]);
  return new Response(JSON.stringify({ configured: true, state, congress: us, federal_source: CKEY ? "Congress.gov" : "LegiScan", credit: "LegiScan (CC BY 4.0)" }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=600" } });
});

// mylocalcircle.us: bills that recently passed a chamber or became law, for one state and for Congress.
//
// Source: LegiScan API (free public key, CC BY 4.0 — credit "LegiScan" wherever shown). Needs the secret LEGISCAN_KEY.
// One getMasterList call per jurisdiction per day at most (cached in private.legis_cache and shared by all
// visitors), so visitor traffic never adds LegiScan queries. A monthly cap (private.take_legis_request, 8,000)
// keeps us under LegiScan's 10,000-a-month limit. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const KEY = Deno.env.get("LEGISCAN_KEY") || "";
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC US".split(" "));
const STATUS: Record<number, string> = { 2: "Passed one chamber", 3: "Passed both chambers", 4: "Signed into law", 5: "Vetoed" };
const KEEP_DAYS = 14, FRESH_HOURS = 24;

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
  return { state: st, session, fetched_at: new Date().toISOString(), items };
}

async function get(st: string) {
  const [row] = await sql`select state, session, fetched_at, items, fetched_at > now() - make_interval(hours => ${FRESH_HOURS}) fresh from private.legis_cache where state = ${st}`;
  if (row && row.fresh) return { state: st, session: row.session, fetched_at: row.fetched_at, items: row.items };
  if (row) await sql`update private.legis_cache set fetched_at = now() where state = ${st}`;   // claim the refresh so parallel visitors don't repeat it
  const fresh = KEY ? await refresh(st).catch(() => null) : null;
  if (!fresh && row) await sql`update private.legis_cache set fetched_at = ${row.fetched_at} where state = ${st}`;
  return fresh || (row ? { state: st, session: row.session, fetched_at: row.fetched_at, items: row.items, stale: true } : { state: st, items: [] });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const st = (new URL(req.url).searchParams.get("st") || "").toUpperCase();
  if (!KEY) return new Response(JSON.stringify({ configured: false }), { headers: { ...cors(origin), "Content-Type": "application/json" } });
  const [state, us] = await Promise.all([STATES.has(st) && st !== "US" ? get(st) : Promise.resolve(null), get("US")]);
  return new Response(JSON.stringify({ configured: true, state, congress: us, credit: "LegiScan (CC BY 4.0)" }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=1800" } });
});

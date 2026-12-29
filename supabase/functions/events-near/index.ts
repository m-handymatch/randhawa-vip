// mylocalcircle.us: upcoming events within about 25 miles of a ZIP code, free for every visitor.
//
// Source: Ticketmaster Discovery API (free key, 5,000 calls a day): concerts, sports, theater, family shows.
// Needs the secret TICKETMASTER_KEY (Supabase dashboard -> Edge Functions -> Secrets). Without it the
// function answers { configured: false, events: [] } and the site falls back to its other event sources.
// Results are kept in memory for an hour per ZIP. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });
// Dec 28: keys saved in the admin page's key manager (encrypted in Supabase Vault) come first, then the Supabase secret of the same name
async function savedKey(name: string): Promise<string> {
  const [v] = await sql`select decrypted_secret s from vault.decrypted_secrets where name = ${"key:" + name}`.catch(() => []);
  return String(v?.s || Deno.env.get(name) || "").trim();
}
let TMKEY: Promise<string> | null = null;

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const RADIUS_MI = 25, DAYS = 14, MAX = 40;
const memo = new Map<string, { at: number; body: unknown }>();

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
}
const json = (body: unknown, origin: string | null, maxAge = 900) =>
  new Response(JSON.stringify(body), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": `public, max-age=${maxAge}` } });
const safeUrl = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{3,500}$/.test(u) ? u : null);

async function centroid(zip: string): Promise<{ lat: number; lon: number } | null> {
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  const r = await fetch(`${url}/rest/v1/zcta_centroids?select=lat,lon&zcta=eq.${zip}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!r.ok) return null;
  const row = (await r.json())[0];
  return row && isFinite(row.lat) && isFinite(row.lon) ? { lat: +row.lat, lon: +row.lon } : null;
}

// deno-lint-ignore no-explicit-any
function mapEvent(e: any) {
  const v = e?._embedded?.venues?.[0] || {}, c = e?.classifications?.[0] || {};
  const img = (e?.images || []).filter((i: any) => i?.ratio === "16_9" && i?.width >= 300).sort((a: any, b: any) => a.width - b.width)[0];
  const cat = [c?.segment?.name, c?.genre?.name].filter((x: unknown) => typeof x === "string" && x !== "Undefined" && x !== "Miscellaneous");
  return {
    title: String(e?.name || "").slice(0, 140),
    start: e?.dates?.start?.localDate || null,
    time: e?.dates?.start?.timeTBA || e?.dates?.start?.noSpecificTime ? null : (e?.dates?.start?.localTime || null),
    venue: v?.name ? String(v.name).slice(0, 100) : null,
    address: [v?.address?.line1, v?.city?.name, v?.state?.stateCode].filter(Boolean).join(", ").slice(0, 160) || null,
    place: v?.city?.name || null,
    category: [...new Set(cat)].join(" · ") || null,
    image: safeUrl(img?.url),
    link: safeUrl(e?.url),
    source: "Ticketmaster",
  };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const zip = new URL(req.url).searchParams.get("zip") || "";
  if (!/^\d{5}$/.test(zip)) return json({ error: "zip" }, origin, 60);
  const key = await (TMKEY ||= savedKey("TICKETMASTER_KEY"));
  if (!key) return json({ configured: false, events: [] }, origin, 300);
  const hit = memo.get(zip);
  if (hit && Date.now() - hit.at < 3600e3) return json(hit.body, origin);
  const c = await centroid(zip);
  if (!c) return json({ configured: true, events: [] }, origin, 300);
  const now = new Date(), end = new Date(now.getTime() + DAYS * 864e5);
  const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");
  const q = new URLSearchParams({ apikey: key, latlong: `${c.lat.toFixed(4)},${c.lon.toFixed(4)}`, radius: String(RADIUS_MI), unit: "miles",
    startDateTime: iso(now), endDateTime: iso(end), size: "80", sort: "date,asc", locale: "en-us" });
  const r = await fetch("https://app.ticketmaster.com/discovery/v2/events.json?" + q, { signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r || !r.ok) return json({ configured: true, events: hit ? (hit.body as { events: unknown[] }).events : [], stale: true }, origin, 300);
  const j = await r.json();
  const seen = new Set<string>(), events = [];
  for (const e of j?._embedded?.events || []) {
    const m = mapEvent(e);
    const k = (m.title + "|" + m.start + "|" + m.venue).toLowerCase();   // one row per show, not per ticket type
    if (!m.title || !m.start || seen.has(k)) continue;
    seen.add(k); events.push(m);
    if (events.length >= MAX) break;
  }
  const body = { configured: true, at: now.toISOString(), radius: RADIUS_MI, events };
  memo.set(zip, { at: Date.now(), body });
  return json(body, origin);
});

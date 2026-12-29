// mylocalcircle.us: webcams for the Webcams panel (Dec 26).
//  - National Park Service webcams (NPS Data API, free under the data.gov terms). Secret NPS_KEY; until it is set we use
//    api.data.gov's shared DEMO_KEY, which is enough because the list is fetched at most once a day and cached.
//  - Windy webcams near the visitor (Windy Webcams API, free tier). Secret WINDY_KEY; skipped until it is set. Windy's image
//    URLs carry tokens that expire after 10 minutes, so this part is cached only 5 minutes and images use the URLs Windy gives.
// Nothing about visitors is kept; the visitor's ZIP only picks the area.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
// Dec 28: keys saved in the admin page's key manager (encrypted in Supabase Vault) come first, then the Supabase secret of the same name
async function savedKey(name: string): Promise<string> {
  const [v] = await sql`select decrypted_secret s from vault.decrypted_secrets where name = ${"key:" + name}`.catch(() => []);
  return String(v?.s || Deno.env.get(name) || "").trim();
}
const NPS = (await savedKey("NPS_KEY")) || "DEMO_KEY", WINDY = await savedKey("WINDY_KEY");
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const good = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{8,500}$/.test(u) ? u : null);
// NPS data sometimes doubles the host ("https://www.nps.govhttps://www.nps.gov/..."); keep the last full URL
const fixUrl = (u: unknown) => good(typeof u === "string" ? u.replace(/^(https?:\/\/[^/]+)(?=https?:\/\/)/i, "") : u);
const clip = (s: unknown, n: number) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

// deno-lint-ignore no-explicit-any
async function npsCams(): Promise<any[]> {
  const [row] = await sql`select items, fetched_at > now() - interval '24 hours' fresh from private.legis_cache where state = 'WEBCAM:NPS'`;
  // deno-lint-ignore no-explicit-any
  if (row && row.fresh && Array.isArray(row.items) && row.items.length) return (row.items as any[]).map((c) => ({ ...c, img: fixUrl(c.img), link: fixUrl(c.link) }));
  const r = await fetch("https://developer.nps.gov/api/v1/webcams?limit=600", { headers: { "X-Api-Key": NPS }, signal: AbortSignal.timeout(25000) }).catch(() => null);
  const j = r && r.ok ? await r.json().catch(() => null) : null;
  if (!j?.data) return row?.items || [];
  // deno-lint-ignore no-explicit-any
  const items = (j.data as any[]).filter((c) => String(c.status || "Active") === "Active" && good(c.url)).map((c) => {
    const park = (c.relatedParks || [])[0] || {}, img = (c.images || []).map((i: { url?: string }) => fixUrl(i.url)).filter(Boolean)[0] || null;
    return { id: "nps-" + c.id, src: "nps", title: clip(c.title, 120), place: clip(park.fullName, 100), state: clip(park.states, 20), about: clip(c.description, 400),
      img, link: fixUrl(c.url), live: !!c.isStreaming, lat: Number(c.latitude) || null, lon: Number(c.longitude) || null };
  }).filter((c) => c.img || c.live);
  if (items.length) await sql`insert into private.legis_cache (state, fetched_at, session, items) values ('WEBCAM:NPS', now(), 'NPS webcams', ${sql.json(items)})
    on conflict (state) do update set fetched_at = now(), items = excluded.items`;
  return items.length ? items : row?.items || [];
}
const wmemo = new Map<string, { at: number; items: unknown[] }>();
async function windyCams(lat: number, lon: number) {
  if (!WINDY || !isFinite(lat) || !isFinite(lon)) return [];
  const key = lat.toFixed(1) + "," + lon.toFixed(1), hit = wmemo.get(key);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.items;
  const u = `https://api.windy.com/webcams/api/v3/webcams?nearby=${lat.toFixed(3)},${lon.toFixed(3)},150&limit=40&include=images,location,player,urls`;
  const r = await fetch(u, { headers: { "x-windy-api-key": WINDY }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  const j = r && r.ok ? await r.json().catch(() => null) : null;
  // deno-lint-ignore no-explicit-any
  const items = ((j?.webcams || []) as any[]).filter((w) => w.status === "active").map((w) => ({
    id: "windy-" + w.webcamId, src: "windy", title: clip(w.title, 120), place: clip([w.location?.city, w.location?.region].filter(Boolean).join(", "), 100),
    img: good(w.images?.current?.preview) || good(w.images?.current?.thumbnail), player: good(w.player?.live) || good(w.player?.day),
    link: good(w.urls?.detail), lat: w.location?.latitude ?? null, lon: w.location?.longitude ?? null,
  })).filter((w) => w.img);
  wmemo.set(key, { at: Date.now(), items });
  return items;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const qs = new URL(req.url).searchParams, zip = qs.get("zip") || "";
  // Dec 26: a spot can be given directly (the hike planner asks for cameras near a trailhead)
  let lat = Number(qs.get("lat")), lon = Number(qs.get("lon"));
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && qs.get("lat") && qs.get("lon"))) { lat = NaN; lon = NaN; }
  if (isNaN(lat) && /^\d{5}$/.test(zip)) { const [a] = await sql`select lat, lon from public.map_areas where geoid = ${"Z" + zip} limit 1`; if (a) { lat = Number(a.lat); lon = Number(a.lon); } }
  const [nps, windy] = await Promise.all([npsCams().catch(() => []), windyCams(lat, lon).catch(() => [])]);
  return new Response(JSON.stringify({ nps, windy, windyOn: !!WINDY, npsKey: NPS !== "DEMO_KEY", credit: "National Park Service · Windy.com" }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });
});

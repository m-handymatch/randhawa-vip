// mylocalcircle.us: Caltrans highway cameras for the map's Closures & flooding view (Dec 26).
//
// Source: Caltrans CWWP2 CCTV feeds (https://cwwp2.dot.ca.gov), published for third-party apps; Caltrans data is generally
// public domain (https://dot.ca.gov/conditions-of-use). We read the 12 district lists at most every 6 hours per function
// instance and return the cameras inside the map view. Snapshots and live video load straight from Caltrans; nothing is stored.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
type Cam = { id: string; n: string; r: string; d: string; lat: number; lon: number; img: string; v: string | null; c: string };
const good = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{8,300}$/.test(u) ? u : null);
let memo: { at: number; cams: Cam[] } | null = null, loading: Promise<Cam[]> | null = null;

async function district(n: number): Promise<Cam[]> {
  const dd = String(n).padStart(2, "0");
  const r = await fetch(`https://cwwp2.dot.ca.gov/data/d${n}/cctv/cctvStatusD${dd}.json`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r || !r.ok) return [];
  const j = await r.json().catch(() => null), out: Cam[] = [];
  for (const row of j?.data || []) {
    const c = row?.cctv, L = c?.location || {}, im = c?.imageData || {};
    const lat = Number(L.latitude), lon = Number(L.longitude), img = good(im.static?.currentImageURL);
    if (!c || String(c.inService) !== "true" || !isFinite(lat) || !isFinite(lon) || !img) continue;
    out.push({ id: `d${n}-${c.index}`, n: String(L.locationName || "").slice(0, 120), r: String(L.route || ""), d: String(L.direction || ""), lat, lon, img,
      v: good(im.streamingVideoURL), c: String(L.county || "") });
  }
  return out;
}
async function all(): Promise<Cam[]> {
  if (memo && Date.now() - memo.at < 6 * 3600e3) return memo.cams;
  if (!loading) loading = Promise.all(Array.from({ length: 12 }, (_, i) => district(i + 1))).then((l) => {
    const cams = l.flat(); if (cams.length) memo = { at: Date.now(), cams }; loading = null; return memo ? memo.cams : cams;
  }).catch(() => { loading = null; return memo?.cams || []; });
  return loading;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const b = (new URL(req.url).searchParams.get("bbox") || "").split(",").map(Number);   // west,south,east,north
  const cams = await all();
  let list = cams;
  if (b.length === 4 && b.every(isFinite)) list = cams.filter((c) => c.lon >= b[0] && c.lon <= b[2] && c.lat >= b[1] && c.lat <= b[3]);
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  if (list.length > 500 && isFinite(cx)) list = list.slice().sort((a, z) => (Math.hypot(a.lon - cx, a.lat - cy) - Math.hypot(z.lon - cx, z.lat - cy))).slice(0, 500);
  return new Response(JSON.stringify({ count: list.length, total: cams.length, cams: list, source: "Caltrans CWWP2" }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=900" } });
});

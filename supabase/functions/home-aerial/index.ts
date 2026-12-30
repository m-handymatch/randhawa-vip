// mylocalcircle.us: Homes for sale (Dec 29): a photo of the spot from above.
//
// The picture is from the National Agriculture Imagery Program (USDA, public domain), read from Microsoft's open Planetary Computer.
// It comes through here so the visitor's browser never talks to anyone else about the home they are looking at. Nothing is logged or kept.
// GET ?lat=&lon= -> a 480 x 300 JPEG of about 85 x 53 metres, or 404 when there is no picture.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const PC = "https://planetarycomputer.microsoft.com/api";
type Item = { id: string; b: number[] };
const items: Item[] = [];                    // photo sheets already looked up: one covers many homes

async function sheet(lat: number, lon: number): Promise<string | null> {
  const m = 0.0008, have = items.find((i) => lon - m > i.b[0] && lon + m < i.b[2] && lat - m > i.b[1] && lat + m < i.b[3]);
  if (have) return have.id;
  const r = await fetch(PC + "/stac/v1/search", { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(12000),
    body: JSON.stringify({ collections: ["naip"], intersects: { type: "Point", coordinates: [lon, lat] }, limit: 1, sortby: [{ field: "datetime", direction: "desc" }] }) });
  if (!r.ok) throw new Error("search " + r.status);
  const f = (await r.json()).features?.[0]; if (!f) return null;
  if (!items.some((i) => i.id === f.id)) { items.push({ id: f.id, b: f.bbox }); if (items.length > 400) items.shift(); }
  return f.id;
}

Deno.serve(async (req) => {
  const none = (s: number) => new Response(null, { status: s, headers: { "Cache-Control": s === 404 ? "public, max-age=86400" : "no-store" } });
  if (req.method !== "GET") return none(405);
  const ref = req.headers.get("Referer") || "";
  if (ref && !/^https:\/\/([\w-]+\.)?mylocalcircle\.us(\/|$)/.test(ref)) return none(403);
  const p = new URL(req.url).searchParams, lat = +(+(p.get("lat") || "x")).toFixed(5), lon = +(+(p.get("lon") || "x")).toFixed(5);
  if (!(lat > 17 && lat < 72 && lon > -180 && lon < -64)) return none(400);
  try {
    const id = await sheet(lat, lon); if (!id) return none(404);
    const h = 26.5 / 111000, w = 42.5 / (111000 * Math.cos(lat * Math.PI / 180));
    const u = PC + "/data/v1/item/bbox/" + [lon - w, lat - h, lon + w, lat + h].map((v) => v.toFixed(6)).join(",") + "/480x300.jpg?collection=naip&item=" + encodeURIComponent(id) + "&assets=image&asset_bidx=image%7C1%2C2%2C3&resampling=bilinear";
    const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
    if (!r.ok || !/^image\//.test(r.headers.get("Content-Type") || "")) { await r.body?.cancel(); return none(502); }
    return new Response(r.body, { headers: { "Content-Type": r.headers.get("Content-Type")!, "Cache-Control": "public, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch (_e) { return none(502); }
});

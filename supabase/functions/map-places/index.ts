// mylocalcircle.us map: places OpenStreetMap is thin on, from Overture Maps (free, CDLA-Permissive-2.0 / Apache-2.0).
//   GET ?k=vet&x=2612&y=6330   one zoom-14 map tile -> { items: [{ n, lat, lon, a, p, w }] }
// Overture's own map tiles are read one tile at a time (nationwide) and the few places we need are saved for 30 days,
// so the site keeps working from its own copy if Overture moves or changes its files. Only vets for now.
// Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { PMTiles } from "npm:pmtiles@3.2.1";
import { VectorTile } from "npm:@mapbox/vector-tile@1.3.1";
import Pbf from "npm:pbf@3.2.1";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const DAY = 864e5, Z = 14;
type Item = { n: string; lat: number; lon: number; a: string | null; p: string | null; w: string | null; c: number };

function reply(b: unknown, o: string | null, status = 200, age = 86400) {
  const ok = o && (ALLOWED.has(o) || /^https:\/\/[a-z0-9-]+\.mylocalcircle\.us$/.test(o) || /^http:\/\/localhost(:\d+)?$/.test(o));
  return new Response(JSON.stringify(b), { status, headers: { "Access-Control-Allow-Origin": ok ? o! : "https://mylocalcircle.us", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": `public, max-age=${age}` } });
}

let rel: { at: number; p: PMTiles } | null = null;
async function tiles(): Promise<PMTiles> {
  if (rel && Date.now() - rel.at < DAY / 2) return rel.p;
  const c = await fetch("https://stac.overturemaps.org/catalog.json", { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
  const v = String(c?.latest ?? ""); if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(v)) throw new Error("release");
  rel = { at: Date.now(), p: new PMTiles(`https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${v}/places.pmtiles`) };
  return rel.p;
}
// deno-lint-ignore no-explicit-any
const js = (s: unknown): any => { try { return JSON.parse(String(s ?? "null")); } catch { return null; } };
const clean = (s: unknown, n: number) => { const t = String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim(); return t ? t.slice(0, n) : null; };

const VET = new Set(["veterinarian", "veterinary_care", "animal_hospital", "emergency_pet_hospital", "emergency_veterinary_hospital", "pet_emergency_service"]);
const VETNAME = /\bveterinar|\b(animal|pet|cat|equine) (hospital|clinic|medical)|\bvet(s|co)?\b/i;
const NOTVET = /thrift|pharmacy|grooming|groomer|kennel|supply|\btech(nician)?\b school|cremat/i;
// deno-lint-ignore no-explicit-any
function isVet(p: any) {
  const t = js(p.taxonomy) ?? {}, h: string[] = t.hierarchy ?? [], n = String(p["@name"] ?? "");
  if (NOTVET.test(n)) return false;
  return VET.has(t.primary) || (h.includes("animal_or_pet_service") && VETNAME.test(n));
}

async function read(x: number, y: number): Promise<Item[]> {
  const t = await (await tiles()).getZxy(Z, x, y); if (!t) return [];
  const l = new VectorTile(new Pbf(new Uint8Array(t.data))).layers.place; if (!l) return [];
  const got: Item[] = [];
  for (let i = 0; i < l.length; i++) {
    const f = l.feature(i), p = f.properties;
    if (Number(p.confidence ?? 0) < 0.5 || /closed/i.test(String(p.operating_status ?? "")) || !isVet(p)) continue;
    const g = f.toGeoJSON(x, y, Z).geometry; if (g.type !== "Point") continue;
    const q = f.loadGeometry()[0][0]; if (q.x < 0 || q.y < 0 || q.x >= l.extent || q.y >= l.extent) continue;   // belongs to the next tile
    const [lon, lat] = g.coordinates as number[], n = clean(js(p.names)?.primary ?? p["@name"], 90); if (!n) continue;
    const a = (js(p.addresses) ?? [])[0] ?? {}, w = String((js(p.websites) ?? [])[0] ?? "");
    got.push({ n, lat: +lat.toFixed(6), lon: +lon.toFixed(6), a: clean([a.freeform, a.locality].filter(Boolean).join(", "), 120), p: clean((js(p.phones) ?? [])[0], 24), w: /^https?:\/\/[^\s"<>]{4,300}$/.test(w) ? w : null, c: Number(p.confidence) });
  }
  // the same clinic listed twice (same phone or same name, a few doors apart) counts once
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), out: Item[] = [];
  for (const v of got.sort((a, b) => b.c - a.c)) {
    if (out.some((o) => Math.hypot((o.lat - v.lat) * 111e3, (o.lon - v.lon) * 88e3) < 250 && ((o.p && o.p === v.p) || key(o.n).startsWith(key(v.n)) || key(v.n).startsWith(key(o.n))))) continue;
    out.push(v);
  }
  return out;
}

const memo = new Map<string, Item[]>();
Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method !== "GET") return reply({ error: "Use GET" }, o, 405, 0);
  const q = new URL(req.url).searchParams, x = Number(q.get("x")), y = Number(q.get("y"));
  if (q.get("k") !== "vet" || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x > 5400 || y < 3400 || y > 7600) return reply({ error: "Ask for a place in the US" }, o, 400, 0);
  if (q.has("why")) {   // what was left out of this tile, and why
    const l = new VectorTile(new Pbf(new Uint8Array((await (await tiles()).getZxy(Z, x, y))!.data))).layers.place, r = [];
    for (let i = 0; i < l.length; i++) { const v = l.feature(i).properties; if (/vet|animal|\bpet/i.test(String(v["@name"]) + String(v.taxonomy)) && !/veterans/i.test(String(v["@name"]))) r.push([v["@name"], js(v.taxonomy)?.primary, v.operating_status, v.confidence, isVet(v)]); }
    return reply({ r }, o, 200, 0);
  }
  const id = `OV:vet:${x}/${y}`;
  if (memo.has(id)) return reply({ items: memo.get(id) }, o);
  const [row] = await sql`select fetched_at, items from private.legis_cache where state = ${id}`.catch(() => []);
  let items: Item[] | null = row ? (row.items?.items ?? []) : null;
  if (!row || Date.now() - +new Date(row.fetched_at) > 30 * DAY) {
    try {
      items = await read(x, y);
      await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${id}, now(), 'map places', ${sql.json({ items } as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => {});
    } catch { rel = null; if (!items) return reply({ error: "busy" }, o, 503, 0); }
  }
  if (memo.size > 3000) memo.clear();
  memo.set(id, items!);
  return reply({ items }, o);
});

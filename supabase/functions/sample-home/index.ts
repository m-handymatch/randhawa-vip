// mylocalcircle.us: one example home for a ZIP, for the Address check and the Homes panel.
//   GET ?zip=55001 -> { home: { address, lat, lon, kind, facts: { flood, sfha, elev }, value } | null }
// The first request for a ZIP finds a home and saves it for everyone: a home that has been listed for sale when we have one,
// otherwise a San Francisco or Marin permit address, or a street address from Overture Maps (free; built from the National Address Database). The address is checked with our own address lookup before it is saved.
// No owner or resident names. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { PMTiles } from "npm:pmtiles@3.2.1";
import { VectorTile } from "npm:@mapbox/vector-tile@1.3.1";
import Pbf from "npm:pbf@3.2.1";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const okOrigin = (o: string | null) => !!o && /^https:\/\/([a-z0-9-]+\.)?mylocalcircle\.us$/.test(o);
function reply(b: unknown, o: string | null, status = 200, age = 86400) {
  return new Response(JSON.stringify(b), { status, headers: { "Access-Control-Allow-Origin": okOrigin(o) ? o! : "https://mylocalcircle.us", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": `public, max-age=${age}` } });
}
// deno-lint-ignore no-explicit-any
const get = async (u: string): Promise<any> => {
  const r = await fetch(u, { signal: AbortSignal.timeout(9000), headers: { "User-Agent": "mylocalcircle.us", "Accept": "application/json" } });
  if (!r.ok) throw new Error(new URL(u).hostname + " " + r.status);
  return r.json();
};
let rel: { at: number; p: PMTiles } | null = null;
async function tiles(): Promise<PMTiles> {
  if (rel && Date.now() - rel.at < 432e5) return rel.p;
  const c = await get("https://stac.overturemaps.org/catalog.json"), v = String(c?.latest ?? "");
  if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(v)) throw new Error("release");
  rel = { at: Date.now(), p: new PMTiles(`https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${v}/addresses.pmtiles`) };
  return rel.p;
}
// street addresses in the ZIP, from the map tile at its middle outwards; a few streets, no unit numbers (those are mostly apartments)
async function nearby(zip: string, lat: number, lon: number): Promise<string[]> {
  const T = await tiles(), Z = 14, n = 2 ** Z, r = lat * Math.PI / 180;
  const x = Math.floor((lon + 180) / 360 * n), y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n), out: string[] = [], seen = new Set<string>();
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const t = await T.getZxy(Z, x + dx, y + dy); if (!t) continue;
    const vt = new VectorTile(new Pbf(new Uint8Array(t.data))), L = vt.layers[Object.keys(vt.layers)[0]]; if (!L) continue;
    const units = new Map<string, number>(), rows: [string, string][] = [];
    for (let i = 0; i < L.length; i++) {
      const p = L.feature(i).properties, num = String(p.number ?? ""), st = String(p.street ?? "").trim();
      if (!i && !out.length) console.log("overture", Object.keys(p).join(","), JSON.stringify(p).slice(0, 300), L.length);
      if (!/^[1-9]\d{0,5}$/.test(num) || !st || (p.postcode && String(p.postcode).slice(0, 5) !== zip)) continue;
      const k = num + " " + st; units.set(k, (units.get(k) ?? 0) + (p.unit ? 5 : 1)); rows.push([k, st]);
    }
    // step through the list so the picks are spread out
    for (let i = Math.floor(rows.length / 3); i < rows.length && out.length < 5; i++) { const [k, st] = rows[i]; if (seen.has(st) || (units.get(k) ?? 0) > 2 || /hwy|highway|frontage/i.test(st)) continue; seen.add(st); out.push(k); }
    if (out.length >= 5) break;
  }
  return out;
}

async function check(q: string, zip: string) {
  const a = await get("https://mylocalcircle.us/api/mlc-addr?q=" + encodeURIComponent(q));
  if (!a || a.error || a.zip !== zip || a.source !== "census" || !a.flood) return null;
  const f = a.flood, z = f.zone;
  const flood = !z ? "Flood risk not mapped" : f.sfha ? "High flood risk" : z === "D" ? "Flood risk not studied" : /^X/.test(z) ? (/0.2/.test(f.sub ?? "") ? "Moderate flood risk" : "Low flood risk") : "Flood zone " + z;
  return { address: a.address as string, lat: a.lat as number, lon: a.lon as number, facts: { flood, sfha: !!f.sfha, elev: a.elev_ft ?? null } };
}

async function find(zip: string) {
  const [c] = await sql`select j->>'town' town, j->>'state' st, (j->>'lat')::float8 lat, (j->>'lon')::float8 lon from (select public.school_zip(${zip}, null, null) j) q`;
  if (!c || c.lat == null) return null;
  const tries: [string, string][] = [];
  const sale = await sql`select raw->>'formattedAddress' a from private.listing_details where zip = ${zip} and raw->>'propertyType' = 'Single Family' and raw->>'addressLine2' is null and raw->>'addressLine1' ~ '^[0-9]' order by (raw->>'status' = 'Active') desc, last_seen desc limit 2`;
  sale.forEach((s) => tries.push([String(s.a), "sale"]));
  const [t] = await sql`select initcap(city) city, state from public.zip_zcta where zip = ${zip} limit 1`;
  const town = t?.city ?? c.town, st = t?.state ?? c.st;
  if (!tries.length) {
    const pm = await sql`select regexp_replace(split_part(address, ',', 1), '\\s+(#|UNIT|APT).*$', '') a from private.home_permits where zip = ${zip} and kinds && array['kitchen','roof','deck'] and address ~ '^[0-9]+ ' group by 1 having count(*) between 2 and 6 order by a limit 200`;
    for (let i = 0; i < 3 && pm.length > 10; i++) tries.push([`${pm[Math.floor(pm.length * (i + 1) / 4)].a}, ${town}, ${st} ${zip}`, "map"]);
  }
  if (tries.length < 2) {
    try { (await nearby(zip, c.lat, c.lon)).forEach((a) => tries.push([`${a}, ${town}, ${st} ${zip}`, "map"])); } catch (e) { console.error("overture", String(e)); }
  }
  for (const [q, kind] of tries.slice(0, 7)) {
    try { const h = await check(q, zip); if (h) return { ...h, kind }; } catch (e) { console.error("check", String(e)); }
  }
  return null;
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": okOrigin(o) ? o! : "https://mylocalcircle.us", "Access-Control-Allow-Headers": "apikey, authorization, content-type" } });
  const zip = new URL(req.url).searchParams.get("zip") ?? "";
  if (!/^\d{5}$/.test(zip)) return reply({ error: "zip" }, o, 400, 60);
  try {
    const [s] = await sql`select address, lat, lon, kind, facts, value, found_at > now() - interval '7 days' fresh from private.sample_homes where zip = ${zip}`;
    if (s?.address) return reply({ home: { address: s.address, lat: s.lat, lon: s.lon, kind: s.kind, facts: s.facts, value: s.value } }, o);
    if (s?.fresh) return reply({ home: null }, o, 200, 3600);
    const [n] = await sql`select count(*)::int n from private.sample_homes where found_at > now() - interval '1 day'`;
    if (n.n >= 1500) return reply({ home: null }, o, 200, 600);
    const h = await find(zip);
    const [v] = await sql`select latest from private.hv_history where kind = 'zip' and id = ${zip}`;
    await sql`insert into private.sample_homes (zip, address, lat, lon, kind, facts, value, found_at)
      values (${zip}, ${h?.address ?? null}, ${h?.lat ?? null}, ${h?.lon ?? null}, ${h?.kind ?? null}, ${h ? sql.json(h.facts) : null}, ${v?.latest ?? null}, now())
      on conflict (zip) do update set address = excluded.address, lat = excluded.lat, lon = excluded.lon, kind = excluded.kind, facts = excluded.facts, value = excluded.value, found_at = now()`;
    return reply({ home: h ? { ...h, value: v?.latest ?? null } : null }, o, 200, h ? 86400 : 3600);
  } catch (e) {
    console.error("sample-home", String(e));
    return reply({ error: "busy" }, o, 503, 30);
  }
});

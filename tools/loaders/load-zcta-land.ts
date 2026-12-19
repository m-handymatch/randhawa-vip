// One-off loader: ZIP (ZCTA) land area from the Census Gazetteer into public.map_zcta_land (then copied into map_areas by SQL).
// Re-runs refused within 10 minutes; retired afterwards (410 stub).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";
const CORS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { count } = await db.from("map_areas").select("geoid", { count: "exact", head: true }).eq("kind", "zcta").not("land_sqmi", "is", null);
  if ((count || 0) > 30000) return new Response(JSON.stringify({ skipped: "already loaded", count }), { status: 429, headers: CORS });
  let url = "", buf: Uint8Array | null = null;
  for (const y of [2025, 2024]) {
    url = `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/${y}_Gazetteer/${y}_Gaz_zcta_national.zip`;
    const r = await fetch(url, { headers: { "User-Agent": "mylocalcircle.us data loader" } });
    if (r.ok) { buf = new Uint8Array(await r.arrayBuffer()); break; }
  }
  if (!buf) return new Response(JSON.stringify({ error: "gazetteer not found" }), { status: 502, headers: CORS });
  const files = unzipSync(buf), name = Object.keys(files).find((n) => /\.txt$/i.test(n))!;
  const lines = strFromU8(files[name]).split(/\r?\n/).filter(Boolean);
  const SEP = lines[0].includes("|") ? "|" : "\t";
  const h = lines[0].replace(/^\uFEFF/, "").split(SEP).map((s) => s.trim().toUpperCase()), iG = h.indexOf("GEOID"), iL = h.indexOf("ALAND_SQMI"), iW = h.indexOf("AWATER_SQMI");
  const land = new Map<string, number>();
  if (iG < 0 || iL < 0) return new Response(JSON.stringify({ error: "columns", header: h }), { status: 500, headers: CORS });
  for (const l of lines.slice(1)) { const c = l.split(SEP); if (c.length <= Math.max(iG, iL) || !/^\d{5}$/.test(c[iG].trim())) continue; land.set("Z" + c[iG].trim(), Number(c[iL])); }
  const rows = Array.from(land, ([geoid, land_sqmi]) => ({ geoid, land_sqmi }));
  for (let i = 0; i < rows.length; i += 2000) {
    const { error } = await db.from("map_zcta_land").upsert(rows.slice(i, i + 2000), { onConflict: "geoid" });
    if (error) return new Response(JSON.stringify({ error: error.message, at: i }), { status: 500, headers: CORS });
  }
  const n = rows.length;
  return new Response(JSON.stringify({ source: url, file: name, gazetteer_rows: land.size, loaded: n, columns: { iG, iL, iW } }), { headers: CORS });
});

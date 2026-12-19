// One-off loader: per-ZIP building figures (GlobalBuildingAtlas) from https://tiles.mylocalcircle.us/gba/zip_stats.json
// into public.map_zip_buildings. Re-runs are refused within 10 minutes of a load; retired afterwards (410 stub).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const CORS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: last } = await db.from("map_zip_buildings").select("updated_at").order("updated_at", { ascending: false }).limit(1);
  if (last && last[0] && Date.now() - Date.parse(last[0].updated_at as string) < 10 * 60 * 1000)
    return new Response(JSON.stringify({ skipped: "loaded less than 10 minutes ago" }), { status: 429, headers: CORS });
  const r = await fetch("https://tiles.mylocalcircle.us/gba/zip_stats.json");
  if (!r.ok) return new Response(JSON.stringify({ error: `zip_stats.json ${r.status}` }), { status: 502, headers: CORS });
  const d = await r.json(), F: string[] = d.fields, now = new Date().toISOString();
  const rows = Object.entries(d.zips as Record<string, number[]>).filter(([z]) => /^\d{5}$/.test(z)).map(([zip, v]) => {
    const o: Record<string, unknown> = { zip, updated_at: now }; F.forEach((f, i) => (o[f] = v[i])); return o;
  });
  for (let i = 0; i < rows.length; i += 1000) {
    const { error } = await db.from("map_zip_buildings").upsert(rows.slice(i, i + 1000), { onConflict: "zip" });
    if (error) return new Response(JSON.stringify({ error: error.message, at: i }), { status: 500, headers: CORS });
  }
  return new Response(JSON.stringify({ zips: rows.length, tiles: d.tiles, buildings: d.buildings, unassigned: d.unassigned }), { headers: CORS });
});

// mylocalcircle.us: places for an outing (Jan 1), from Overture Maps' free tiles (land use: OpenStreetMap, ODbL; places: CDLA-Permissive-2.0 / Apache-2.0).
//   GET ?k=golf|hike|park|fun|movie&lat=38.1&lon=-122.6  -> { items: [{ n, t, a, w, p, h, par, lat, lon, mi }] }
// The spot is rounded to about 7 miles and each answer is saved for 60 days, so an area is read once. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { PMTiles } from "npm:pmtiles@3.2.1";
import { VectorTile } from "npm:@mapbox/vector-tile@1.3.1";
import Pbf from "npm:pbf@3.2.1";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
// deno-lint-ignore no-explicit-any
type J = any;
const MI: Record<string, number> = { golf: 25, hike: 20, park: 10, fun: 8, movie: 8 };
const FUN: Record<string, string> = { bowling_alley: "Bowling", arcade: "Arcade", miniature_golf_course: "Mini golf", escape_room: "Escape room", escape_rooms: "Escape room", ice_skating_rink: "Ice rink", roller_skating_rink: "Roller rink", trampoline_park: "Trampolines", karaoke: "Karaoke", karaoke_venue: "Karaoke", laser_tag: "Laser tag", go_kart_club: "Go-karts", go_kart_track: "Go-karts", board_game_cafe: "Board games" };
const clean = (s: unknown, n: number) => { const t = String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim(); return t ? t.slice(0, n) : null; };
const js = (x: unknown): J => { try { return JSON.parse(String(x ?? "null")); } catch { return null; } };
const site = (x: unknown) => { let w = String(x || "").trim(); if (w && !/^https?:\/\//i.test(w)) w = "https://" + w; w = w.replace(/^http:/i, "https:"); return /^https:\/\/[^\s"'<>]{4,300}$/.test(w) ? w : null; };
const miles = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
const reply = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Content-Type": "application/json", "Cache-Control": s === 200 ? "public, max-age=86400" : "no-store" } });

let rel: { at: number; v: string } | null = null, files: Record<string, PMTiles> = {};
async function tiles(name: string): Promise<PMTiles> {
  if (!rel || Date.now() - rel.at > 432e5) {
    const c = await (await fetch("https://stac.overturemaps.org/catalog.json", { signal: AbortSignal.timeout(8000) })).json(), v = String(c?.latest ?? "");
    if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(v)) throw new Error("release"); rel = { at: Date.now(), v }; files = {};
  }
  return files[name] ||= new PMTiles(`https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${rel.v}/${name}.pmtiles`);
}
// named features of one layer in the tiles around a spot, each with its middle point and the size of the piece seen
async function scan(name: string, layer: string, z: number, r: number, la: number, lo: number, each: (p: J, lat: number, lon: number, size: number) => void): Promise<number> {
  const P = await tiles(name), n = 2 ** z, X = Math.floor((lo + 180) / 360 * n), Y = Math.floor((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n), T: [number, number][] = []; let bad = 0;
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) T.push([X + a, Y + b]);
  const all = T.length, work = async () => { for (let t = T.pop(); t; t = T.pop()) {
    const [x, y] = t; let d; try { d = await P.getZxy(z, x, y); } catch { bad++; continue; } if (!d) continue;
    const L = new VectorTile(new Pbf(new Uint8Array(d.data))).layers[layer]; if (!L) continue;
    for (let i = 0; i < L.length; i++) {
      const f = L.feature(i), p = f.properties; if (!p["@name"]) continue; const b = f.bbox!(), cx = (b[0] + b[2]) / 2 / L.extent, cy = (b[1] + b[3]) / 2 / L.extent;
      if (layer === "place" && (cx < 0 || cy < 0 || cx >= 1 || cy >= 1)) continue;
      each(p, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + cy) / n))) * 180 / Math.PI, (x + cx) / n * 360 - 180, (b[2] - b[0]) * (b[3] - b[1]));
    }
  } };
  await Promise.all(Array.from({ length: 10 }, work)); return bad / all;
}
const same = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\b(the|golf|course|club|country|links|and|at|resort)\b/g, "").replace(/ /g, "");

async function land(la: number, lo: number): Promise<Record<string, J[]> | null> {
  const G = new Map<string, J>(), H = new Map<string, J>(), Q = new Map<string, J>(), put = (M: Map<string, J>, k: string, v: J) => { const o = M.get(k); if (!o || v.s > o.s) M.set(k, { ...v, w: v.w || o?.w || null, p: v.p || o?.p || null, a: v.a || o?.a || null }); };
  const bad = await scan("base", "land_use", 12, 6, la, lo, (p, lat, lon, s) => {
    const c = String(p.class), g = js(p.source_tags) || {}, n = clean(js(p.names)?.primary ?? p["@name"], 90); if (!n || /\b(closed|abandoned)\b/i.test(n) || g.disused === "yes") return;
    const v = { n, lat: +lat.toFixed(5), lon: +lon.toFixed(5), s, w: site(g.website || g["contact:website"] || g.url), p: clean(g.phone || g["contact:phone"], 24), a: clean([[String(g["addr:housenumber"] || "").split(";")[0], g["addr:street"]].filter(Boolean).join(" "), g["addr:city"]].filter(Boolean).join(", "), 120) };
    if (c === "golf_course") {
      if (/disc golf|driving range|mini(ature)? golf|putting/i.test(n) || /disc/.test(g.sport || "")) return; const D = String(g.description || ""), acc = String(g.access || ""), h = +(g.holes || g["golf:holes"] || /^(\d+)_hole/.exec(g["golf:course"] || "")?.[1] || /\b(9|18|27|36) ?-?holes?\b/i.exec(D)?.[1] || 0), par = D.match(/\bpar ?(\d\d)\b/gi);
      const priv = /private|members|no\b/.test(acc), pub = /yes|public|permissive/.test(acc) || /city|county|municipal|park/i.test(g.operator || "");
      put(G, same(n) || n, { ...v, t: priv ? "Members only" : pub ? "Public course" : /country club/i.test(n) ? "May be members only" : "Golf course", h: h >= 6 && h <= 72 ? h : null, par: par?.length === 1 ? +par[0].replace(/\D/g, "") : null, priv: priv ? 1 : 0 });
    } else if (/^(nature_reserve|state_park|national_park)$/.test(c)) put(H, n, { ...v, t: c === "state_park" ? "State park" : c === "national_park" ? "National park" : "Nature preserve" });
    else if (c === "park") { put(Q, n, { ...v, t: "Park" }); if (/regional|open space|county park|state/i.test(n)) put(H, n, { ...v, t: "Park" }); }
  });
  if (bad > .25) return null;
  // smaller parks close by only show on the closer tiles
  await scan("base", "land_use", 13, 2, la, lo, (p, lat, lon, s) => { const n = clean(js(p.names)?.primary ?? p["@name"], 90); if (n && p.class === "park") put(Q, n, { n, t: "Park", lat: +lat.toFixed(5), lon: +lon.toFixed(5), s, w: null, p: null, a: null }); });
  const golf = [...G.values()]; // "X - East Course" next to "X"
  return { golf: golf.filter((v) => !golf.some((o) => o !== v && v.n.startsWith(o.n + " - "))), hike: [...H.values()], park: [...Q.values()] };
}
async function spots(la: number, lo: number): Promise<Record<string, J[]> | null> {
  const M = new Map<string, J>(), F = new Map<string, J>();
  const bad = await scan("places", "place", 14, 5, la, lo, (p, lat, lon) => {
    const c = Number(p.confidence ?? 0); if (c < .6 || /closed/i.test(String(p.operating_status ?? ""))) return; const k = String(js(p.taxonomy)?.primary || p.basic_category || ""), n = clean(js(p.names)?.primary ?? p["@name"], 90); if (!n) return;
    const A = (js(p.addresses) ?? [])[0] ?? {}, v = { n, lat: +lat.toFixed(5), lon: +lon.toFixed(5), s: c, w: site((js(p.websites) ?? [])[0]), p: clean((js(p.phones) ?? [])[0], 24), a: clean([A.freeform, A.locality].filter(Boolean).join(", "), 120) };
    if (/^(movie_theater|cinema|drive_in_theat(er|re))$/.test(k) && /theat|cinema|cinemark|amc|regal|movie|imax|drive.?in|screen|film|alamo|landmark|megaplex/i.test(n) && !/studio|production|animation|ranch/i.test(n)) M.set(n.toLowerCase(), { ...v, t: "Movie theater" });
    else if (FUN[k] && c >= .7) F.set(n.toLowerCase(), { ...v, t: FUN[k] });
  });
  return bad > .25 ? null : { movie: [...M.values()], fun: [...F.values()] };
}

Deno.serve(async (req) => {
  const u = new URL(req.url), k = u.searchParams.get("k") || "", la = +(u.searchParams.get("lat") || NaN), lo = +(u.searchParams.get("lon") || NaN);
  if (req.method !== "GET" || !MI[k] || !(la > 17 && la < 72 && lo > -180 && lo < -64)) return reply({ error: "bad request" }, 400);
  const A = Math.round(la * 10) / 10, B = Math.round(lo * 10) / 10, key = (x: string) => `outing2:${x}:${A}:${B}`, [s] = await sql`select body, fetched_at from private.health_local where k = ${key(k)}`; let items: J[] | null = s?.body?.items || null;
  if (!items || Date.now() - +new Date(s.fetched_at) > 60 * 864e5) {
    const got = await (k === "movie" || k === "fun" ? spots(A, B) : land(A, B)).catch((e) => { console.log("outing-places", String(e)); return null; });
    if (got) { items = got[k]; for (const x in got) await sql`insert into private.health_local (k, body, fetched_at) values (${key(x)}, ${sql.json({ items: got[x] })}, now()) on conflict (k) do update set body = excluded.body, fetched_at = now()`; }
  }
  if (!items) return reply({ error: "busy" }, 503);
  return reply({ items: items.map((v) => ({ ...v, s: undefined, mi: Math.round(miles(la, lo, v.lat, v.lon) * 10) / 10 })).filter((v) => v.mi <= MI[k]).sort((a, b) => (a.priv || 0) - (b.priv || 0) || a.mi - b.mi).slice(0, 40) });
});

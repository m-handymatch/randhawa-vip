// mylocalcircle.us: View from space (Jan 1). Which satellite pictures NOAA has for a spot: the loop frames for its Weather Service office's area, its region, or lightning.
//   GET ?lat=38.1&lon=-122.6&st=CA&v=near|region|flash  -> { v, place, sat, base, frames: [[file, unix minutes]...] }   The browser then loads the pictures from NOAA itself.
// Pictures: NOAA/NESDIS/STAR GOES Image Viewer (free to use with credit); GeoColor by CSU/CIRA and NOAA. The spot is rounded to about 7 miles; nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const CDN = "https://cdn.star.nesdis.noaa.gov/", UA = { "User-Agent": "mylocalcircle.us" };
const REGION: Record<string, [string, string, string]> = {}; const R = (k: string, sat: string, n: string, s: string) => { for (const x of s.split(" ")) REGION[x] = [k, sat, n]; };
R("psw", "GOES18", "the Pacific Southwest", "CA NV"); R("pnw", "GOES18", "the Pacific Northwest", "WA OR ID"); R("ak", "GOES18", "Alaska", "AK"); R("hi", "GOES18", "Hawaii", "HI"); R("nr", "GOES19", "the Northern Rockies", "MT WY ND SD NE"); R("sr", "GOES19", "the Southern Rockies", "AZ UT CO NM"); R("umv", "GOES19", "the Upper Mississippi Valley", "MN WI IA"); R("cgl", "GOES19", "the Great Lakes", "MI IL IN OH");
R("sp", "GOES19", "the Southern Plains", "TX OK KS"); R("smv", "GOES19", "the Southern Mississippi Valley", "AR LA MS MO TN"); R("se", "GOES19", "the Southeast", "AL GA FL SC NC KY"); R("ne", "GOES19", "the Northeast", "ME NH VT MA RI CT NY NJ PA DE MD DC WV VA"); R("pr", "GOES19", "Puerto Rico", "PR VI");
const send = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Content-Type": "application/json", "Cache-Control": s === 200 ? "public, max-age=120" : "no-store" } });
const offices = new Map<string, [string, string]>(), lists = new Map<string, { at: number; f: [string, number][] }>();

async function office(la: string, lo: string): Promise<[string, string]> {
  const k = la + "," + lo, o = offices.get(k); if (o) return o; const r = await fetch(`https://api.weather.gov/points/${k}`, { headers: UA, signal: AbortSignal.timeout(8000) }); if (!r.ok) { await r.body?.cancel(); return ["", ""]; }
  const p = (await r.json())?.properties ?? {}, id = String(p.cwa || p.gridId || "").toLowerCase(), c = String(p.relativeLocation?.properties?.city || "").slice(0, 60); const v: [string, string] = [/^[a-z]{3}$/.test(id) ? id : "", c]; if (offices.size > 3000) offices.clear(); offices.set(k, v); return v;
}
async function frames(path: string): Promise<[string, number][]> {   // the last three hours, about one every ten minutes
  const hit = lists.get(path); if (hit && Date.now() - hit.at < 150e3) return hit.f; const r = await fetch(CDN + path, { headers: { ...UA, Range: "bytes=-120000" }, signal: AbortSignal.timeout(12000) }); if (!r.ok) { await r.body?.cancel(); return []; }
  const t = (await r.text()).slice(-400000), by: Record<string, [string, number][]> = {}; for (const m of t.matchAll(/href="((\d{4})(\d{3})(\d\d)(\d\d)_[\w-]+-(\d+)x(\d+)\.jpg)"/g)) { const w = +m[6]; if (w < 500 || w > 1200) continue; (by[w] ||= []).push([m[1], Date.UTC(+m[2], 0, +m[3], +m[4], +m[5]) / 6e4]); }
  const w = Object.keys(by).map(Number).sort((a, b) => a - b)[0]; if (!w) return []; const L = by[w].sort((a, b) => a[1] - b[1]), end = L[L.length - 1][1], out: [string, number][] = []; for (let i = L.length - 1; i >= 0 && end - L[i][1] <= 185; i--) if (!out.length || out[0][1] - L[i][1] >= 9) out.unshift(L[i]); if (lists.size > 400) lists.clear(); lists.set(path, { at: Date.now(), f: out }); return out;
}
Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams, lat = Number(q.get("lat")), lon = Number(q.get("lon")), st = String(q.get("st") || "").toUpperCase(), v = q.get("v") || "near"; if (!q.get("lat") || !(Math.abs(lat) <= 72) || !(Math.abs(lon) <= 180) || !["near", "region", "flash"].includes(v)) return send({ error: "Where?" }, 400);
  try {   // NOAA has no office views for Alaska
    const reg = REGION[st], [o, city] = v === "region" || st === "AK" ? ["", ""] : await office(lat.toFixed(1), lon.toFixed(1)); let path = "", place = "", f: [string, number][] = [];
    if (o) { path = `WFO/${o}/${v === "flash" ? "EXTENT3" : "GEOCOLOR"}/`; place = city ? "the area around " + city : "your area"; f = await frames(path); }
    if (!f.length && reg) { path = `${reg[1]}/${v === "flash" ? "GLM" : "ABI"}/SECTOR/${reg[0]}/${v === "flash" ? "EXTENT3" : "GEOCOLOR"}/`; place = reg[2]; f = await frames(path); }
    return f.length ? send({ v, place, region: path.includes("/SECTOR/") ? 1 : 0, sat: (f[0][0].match(/_(GOES\d\d)/) || [])[1] || "", base: CDN + path, frames: f }) : send({ error: "NOAA has no pictures for this spot right now." }, 404);
  } catch (e) { console.log("sky:", String(e)); return send({ error: "The satellite pictures couldn’t load. Try again in a few minutes." }, 503); }
});

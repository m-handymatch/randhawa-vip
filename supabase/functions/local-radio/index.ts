// mylocalcircle.us: Local radio (Dec 30): radio stations near a place that stream on the open web.
//
// The list comes from Radio Browser (radio-browser.info), a community directory whose data is public domain. Each stream is tried
// once here before it is listed. The music itself always comes straight from the station; nothing is copied or passed through.
// GET ?lat=&lon= -> { near: [{ n, f, b, g, u, s, mi }] }  (name, dial number, FM/AM, kind of music, stream, station's site, miles)
// The place is rounded to half a degree and saved for a day (private.legis_cache, "RADIO:<tile>"); nothing about visitors is kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const HOSTS = ["https://de1.api.radio-browser.info", "https://nl1.api.radio-browser.info", "https://all.api.radio-browser.info"];
// networks that keep their streams for their own apps, and re-streams of other people's channels
const SKIP = /ihrhls|iheart|tunein|stingray|exclusive\.radio|audacy|nba\.com|mlb\.com|siriusxm|zeno\.fm|onlineradiobox|dopebeat|bgp\.rodeo/i;
const RUDE = /booty|porn|xxx|sex|bong|weed|nazi|\bfuck|shit|conspira/i;
type Station = { n: string; f: number | null; b: string; g: string; u: string; s: string; mi: number };

const KINDS: [RegExp, string][] = [[/jazz|bebop/, "Jazz"], [/classical|opera|symphon/, "Classical"], [/bollywood|hindi|punjabi|telugu|tamil|desi/, "Indian"], [/npr|public radio|news/, "News & public radio"], [/sports/, "Sports"], [/country|americana|bluegrass/, "Country"],
  [/hip.?hop|rap|r&b|rnb|soul|funk/, "Hip hop & soul"], [/spanish|mexican|latin|salsa|bachata|cumbia|banda/, "Latin"], [/christian|gospel|sikh|gurdwara|catholic|worship/, "Faith"], [/80s|1980s|70s|90s|oldies|classic hits/, "Oldies & classic hits"], [/classic rock|rock|metal|punk/, "Rock"],
  [/indie|alternative|college/, "Indie & college"], [/ambient|chill|downtempo|lounge/, "Chill"], [/dance|house|edm|electronic/, "Dance & electronic"], [/pop|top 40|hits|adult contemporary/, "Pop & hits"], [/community|variety|eclectic|freeform/, "Community & variety"], [/chinese|cantonese|mandarin/, "Chinese"], [/talk/, "Talk"]];
function miles(a: number, b: number, c: number, d: number): number {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(h));
}
function shape(s: Record<string, any>, lat: number, lon: number): (Station & { c: number; call: string }) | null {
  const raw = String(s.name || "").replace(/\s+/g, " ").trim(), tags = String(s.tags || "").toLowerCase();
  const fm = raw.match(/\b(8[7-9]|9\d|10[0-7])\.\d\b/), am = raw.match(/\b([5-9]\d\d|1[0-7]\d\d)\s*AM\b|\bAM\s*([5-9]\d\d|1[0-7]\d\d)\b/i);
  const call = (raw.match(/\b[KW][A-Z]{2,3}\b/) || [""])[0];
  let n = raw.replace(/\((?:[^)]*(?:kbps|aac|mp3|flac)[^)]*|\d+k[^)]*)\)/gi, "").replace(/\b\d{2,3}\s?k(bps)?\b|\bAAC\+?\b|\bMP3\b|[®™]/gi, "").replace(/\s*[-–,|]\s*(?:[A-Z][\w. ]+,\s*)?(?:[A-Z]{2}|California|Wisconsin|New York|Minnesota)\s*$/, "").replace(/\s+/g, " ").replace(/[\s\-–|,]+$/, "").trim();
  if (n.length > 44) n = n.slice(0, 43).trim() + "…";
  const kind = KINDS.find(([re]) => re.test(tags + " " + raw.toLowerCase()));
  if (!n || RUDE.test(raw + " " + tags)) return null;
  let site = ""; try { const u = new URL(s.homepage); if (/^https?:$/.test(u.protocol)) site = u.href; } catch { /* none */ }
  return { n, f: fm ? +fm[0] : am ? +(am[1] || am[2]) : null, b: fm ? "FM" : am ? "AM" : "", g: kind ? kind[1] : "Variety", u: s.url_resolved, s: site, mi: Math.round(miles(lat, lon, s.geo_lat, s.geo_long)), c: +s.clickcount || 0, call };
}
// the stream answers with sound, over https, and lets a browser play it
async function plays(u: string): Promise<boolean> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try { const r = await fetch(u, { signal: c.signal, headers: { "User-Agent": "Mozilla/5.0 (mylocalcircle.us stream check)" } }); const ok = r.ok && r.url.startsWith("https:") && /audio|octet|mpeg|aac/i.test(r.headers.get("Content-Type") || ""); c.abort(); return ok; }
  catch { return false; } finally { clearTimeout(t); }
}
async function find(lat: number, lon: number): Promise<Station[] | null> {
  for (const h of HOSTS) {
    const r = await fetch(h + "/json/stations/search?" + new URLSearchParams({ geo_lat: String(lat), geo_long: String(lon), geo_distance: "105000", hidebroken: "true", is_https: "true", order: "clickcount", reverse: "true", limit: "150" }), { signal: AbortSignal.timeout(9000), headers: { "User-Agent": "mylocalcircle.us/1.0" } }).catch(() => null);
    if (!r || !r.ok) { await r?.body?.cancel(); continue; }
    const rows = (await r.json()) as Record<string, any>[], seen = new Set<string>();
    const L = rows.filter((s) => !s.hls && /MP3|AAC/i.test(s.codec || "") && !(s.bitrate > 330) && s.geo_lat && /^https:/.test(s.url_resolved || "") && !SKIP.test(s.url_resolved + " " + s.name))
      .map((s) => shape(s, lat, lon)).filter((s): s is NonNullable<typeof s> => !!s)
      .sort((a, b) => (b.call || b.f ? 1 : 0) - (a.call || a.f ? 1 : 0) || b.c - a.c)
      .filter((s) => { const root = new URL(s.u).host.split(".").slice(-2).join("."), k = s.call || s.n.toLowerCase().replace(/[^a-z]/g, "").slice(0, 9), k2 = /somafm|radioparadise|lighthouseradio|181fm/.test(root) ? root : "", k3 = s.f ? "f" + s.f : ""; if (seen.has(k) || (k2 && seen.has(k2)) || (k3 && seen.has(k3))) return false; [k, k2, k3].forEach((x) => x && seen.add(x)); return true; })
      .slice(0, 28);
    const ok = await Promise.all(L.map((s) => plays(s.u)));
    return L.filter((_, i) => ok[i]).slice(0, 18).map(({ c: _c, call: _d, ...s }) => s);
  }
  return null;
}

Deno.serve(async (req) => {
  const o = req.headers.get("Origin") || "", h: Record<string, string> = { "Access-Control-Allow-Origin": ALLOWED.has(o) ? o : "https://mylocalcircle.us", "Vary": "Origin", "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: h });
  const p = new URL(req.url).searchParams, lat = Math.round(parseFloat(p.get("lat") || "") * 2) / 2, lon = Math.round(parseFloat(p.get("lon") || "") * 2) / 2;
  if (!(lat > 17 && lat < 72 && lon > -180 && lon < -64)) return new Response(JSON.stringify({ error: "place" }), { status: 400, headers: h });
  const k = `RADIO:${lat},${lon}`, [row] = await sql`select fetched_at, items from private.legis_cache where state = ${k}`.catch(() => []);
  let near = row?.items as Station[] | undefined;
  if (!row || Date.now() - +new Date(row.fetched_at) > 864e5) {
    const got = await find(lat, lon);
    if (got && (got.length || !near)) { near = got; await sql`insert into private.legis_cache (state, fetched_at, items) values (${k}, now(), ${sql.json(got as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => {}); }
  }
  return new Response(JSON.stringify({ near: near || [] }), { headers: { ...h, "Cache-Control": near ? "public, max-age=3600" : "no-store" } });
});

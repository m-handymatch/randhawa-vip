// mylocalcircle.us: weather clips posted by people near a town, for the Weather panel's videos ("From your neighbors").
//
// Uses YouTube's official search (Data API v3, key in the YOUTUBE_KEY secret): videos from the last 2 days that are
// tagged with a place within 40 km and match weather words, plus a same-day search by town name when that's thin.
// Strict safe search; TV stations and news channels are left out (their clips come from the station feeds already).
// Each ~10 km area is searched at most once every 3 hours and the result kept in private.wx_clips, so a day of
// visitors stays well inside the search allowance. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const KEY = Deno.env.get("YOUTUBE_KEY") || "";
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us", "https://localconnect.site"]);
const WX = /\b(rain|rains|raining|rainy|storm|storms|stormy|thunder|lightning|hail|snow|snowing|wind|windy|gust|flood|flooding|flooded|fog|foggy|atmospheric river|downpour|tornado|weather|sunset|rainbow|heat|wildfire smoke)\b/i;
const NEWS = /\b(news|nbc|abc|cbs|fox|ktvu|kron|kpix|kgo|ksbw|kcra|kxtv|kovr|telemundo|univision|weather channel|accuweather|weather nation|meteorologist|forecast)\b/i;
const OFF = /\b(music|song|lyrics|asmr|sleep|relax|ambience|ambient|10 hours|white noise|gameplay|minecraft|fortnite|roblox|trailer)\b/i;

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}

type Clip = { id: string; title: string; by: string; ch: string; at: string; near: boolean };

async function search(params: Record<string, string>, near: boolean): Promise<Clip[]> {
  const u = new URL("https://www.googleapis.com/youtube/v3/search");
  const base = { part: "snippet", type: "video", safeSearch: "strict", maxResults: "15", relevanceLanguage: "en", key: KEY };
  for (const [k, v] of Object.entries({ ...base, ...params })) u.searchParams.set(k, v);
  const r = await fetch(u, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("youtube " + r.status + " " + (await r.text()).slice(0, 200));
  const d = await r.json();
  return (d.items || []).map((it: any) => ({
    id: it.id?.videoId, title: decode(it.snippet?.title || ""), by: decode(it.snippet?.channelTitle || ""), ch: it.snippet?.channelId || "",
    at: it.snippet?.publishedAt || "", near,
  })).filter((c: Clip) => /^[\w-]{11}$/.test(c.id || "") && !NEWS.test(c.by) && !NEWS.test(c.title) && !OFF.test(c.title) && WX.test(c.title));
}
function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  const u = new URL(req.url);
  const lat = +(u.searchParams.get("lat") || NaN), lon = +(u.searchParams.get("lon") || NaN);
  const town = (u.searchParams.get("town") || "").replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 60);
  const out = (v: unknown, s = 200, age = 900) => new Response(JSON.stringify(v), { status: s, headers: { ...h, "Cache-Control": "public, max-age=" + age } });
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return out({ error: "lat and lon" }, 400, 60);
  if (!KEY) return out({ configured: false, items: [] }, 200, 300);

  const k = lat.toFixed(1) + "," + lon.toFixed(1);
  const hit = await sql`select body from private.wx_clips where k = ${k} and fetched_at > now() - interval '3 hours'`;
  if (hit.length) return out(hit[0].body);

  const since = new Date(Date.now() - 48 * 3600e3).toISOString();
  let items: Clip[] = [], err = "";
  try {
    items = await search({ location: lat.toFixed(4) + "," + lon.toFixed(4), locationRadius: "40km", order: "date", publishedAfter: since,
      q: "rain|storm|snow|wind|flood|fog|hail|lightning|weather|rainbow" }, true);
    if (items.length < 6 && town) {
      const more = await search({ order: "relevance", publishedAfter: since, regionCode: "US",
        q: '"' + town + '" rain|storm|flood|snow|wind|weather' }, false);
      const seen = new Set(items.map((c) => c.id));
      for (const c of more) if (!seen.has(c.id)) { seen.add(c.id); items.push(c); }
    }
  } catch (e) { err = String(e).slice(0, 200); }
  // one clip per channel, newest first, at most 12
  const per = new Set<string>();
  items = items.sort((a, b) => b.at.localeCompare(a.at)).filter((c) => (per.has(c.ch) ? false : (per.add(c.ch), true))).slice(0, 12);
  const body = { configured: true, items, at: new Date().toISOString(), ...(err ? { note: "search unavailable" } : {}) };
  if (!err) await sql`insert into private.wx_clips (k, body) values (${k}, ${sql.json(body)})
                      on conflict (k) do update set body = excluded.body, fetched_at = now()`;
  else console.error(err);
  return out(body, 200, err ? 120 : 900);
});

// town-warm: keeps headlines fresh for the public town pages (localconnect.site/town/<city>-<st>).
// pg_cron (private.kick_town_warm) calls it every 10 minutes with header x-warm-key. Each run takes the
// next towns from public.town_warm_next (largest cities first, then the ones checked longest ago),
// searches the free Google News feed for each, and saves the headlines in local_news_cache under the
// same "<city>|<ST>|google" key the members' feed uses. No paid APIs.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const PER_RUN = Number(Deno.env.get("TOWN_WARM_PER_RUN") ?? "12");

const STATE_NAMES: Record<string, string> = {
  AL: "alabama", AK: "alaska", AZ: "arizona", AR: "arkansas", CA: "california", CO: "colorado",
  CT: "connecticut", DE: "delaware", DC: "district of columbia", FL: "florida", GA: "georgia",
  HI: "hawaii", ID: "idaho", IL: "illinois", IN: "indiana", IA: "iowa", KS: "kansas", KY: "kentucky",
  LA: "louisiana", ME: "maine", MD: "maryland", MA: "massachusetts", MI: "michigan", MN: "minnesota",
  MS: "mississippi", MO: "missouri", MT: "montana", NE: "nebraska", NV: "nevada", NH: "new hampshire",
  NJ: "new jersey", NM: "new mexico", NY: "new york", NC: "north carolina", ND: "north dakota",
  OH: "ohio", OK: "oklahoma", OR: "oregon", PA: "pennsylvania", RI: "rhode island",
  SC: "south carolina", SD: "south dakota", TN: "tennessee", TX: "texas", UT: "utah", VT: "vermont",
  VA: "virginia", WA: "washington", WV: "west virginia", WI: "wisconsin", WY: "wyoming",
  PR: "puerto rico",
};

type Article = { title: string; link: string; source: string | null; published: string | null; image: null; summary: null; place?: string };

function isoDate(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const v = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value) ? value.replace(" ", "T") + "Z" : value;
  const t = Date.parse(v);
  return isNaN(t) ? null : new Date(t).toISOString();
}


// ---- Google News search feed (free, no key) ----
function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&")
    .trim();
}

function tag(item: string, name: string): string | null {
  const m = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]) : null;
}

async function googleNews(place: string, state: string): Promise<Article[]> {
  const stateName = STATE_NAMES[state] ?? state;
  // Both the place and the state name must appear, so "Oakland" doesn't match Oakland, Michigan.
  // "Saint Paul" is usually written "St. Paul" in headlines.
  const names = /^Saint /.test(place) ? [place, place.replace(/^Saint /, "St. ")] : [place];
  const q = `${names.length > 1 ? "(" + names.map((n) => `"${n}"`).join(" OR ") + ")" : `"${place}"`} "${stateName}" when:3d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, { headers: { "User-Agent": "localconnect.site local news" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) return [];
  const xml = await res.text();
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const out: Article[] = [];
  for (const item of items.slice(0, 40)) {
    let title = tag(item, "title");
    const link = tag(item, "link");
    if (!title || !link || !/^https:\/\//.test(link)) continue;
    const source = tag(item, "source");
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    // Keep only headlines that name the place; the rest are usually statewide or national.
    if (!names.some((n) => title!.toLowerCase().includes(n.toLowerCase()))) continue;
    out.push({ title: title.slice(0, 300), link, source, published: isoDate(tag(item, "pubDate")), image: null, summary: null });
  }
  return out;
}


Deno.serve(async (req) => {
  const key = req.headers.get("x-warm-key");
  if (!key) return new Response("not allowed", { status: 401 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: towns, error } = await db.rpc("town_warm_next", { p_key: key, p_n: PER_RUN });
  if (error) return new Response("not allowed", { status: 401 });
  const done: string[] = [];
  // A few at a time, gently.
  const list = (towns ?? []) as { city: string; state: string }[];
  for (let i = 0; i < list.length; i += 3) {
    await Promise.all(list.slice(i, i + 3).map(async (t) => {
      const areaKey = `${t.city.toLowerCase()}|${t.state}|google`;
      const found = await googleNews(t.city, t.state).catch(() => []);
      if (!found.length) { done.push(`${t.city}, ${t.state}: 0`); return; }
      await db.from("local_news_cache").upsert({
        area_key: areaKey, city: t.city, state: t.state,
        articles: found.map((a) => ({ ...a, place: t.city })), fetched_at: new Date().toISOString(),
      });
      done.push(`${t.city}, ${t.state}: ${found.length}`);
    }));
    await new Promise((r) => setTimeout(r, 400));
  }
  return new Response(JSON.stringify({ ok: true, towns: done }), { headers: { "Content-Type": "application/json" } });
});

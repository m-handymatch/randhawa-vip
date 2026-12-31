// mylocalcircle.us: health videos and animations for the "Health videos & charts" box in Today's wellness.
//
// Reads the public YouTube upload feeds of a few health organizations (no API key, no scraping) and
// returns each clip's video ID, title, channel and date. Clips play in YouTube's own player on the site.
// Nothing about visitors is read or kept. Results are kept in memory for 30 minutes per function instance.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const MAX_AGE_DAYS = 45;   // news-style clips; animations may be older

type Src = { id: string; by: string; kind: "video" | "animation" | "workout" | "yoga"; healthOnly?: boolean; stretchOnly?: boolean };
const SOURCES: Src[] = [
  { id: "UCiMg06DjcUk5FRiM3g5sqoQ", by: "CDC", kind: "video" },
  { id: "UC_NQ14VoXhmabaSZ4RWgKWw", by: "NIH", kind: "video" },
  { id: "UC07-dOwgza1IguKA86jqxNA", by: "World Health Organization", kind: "video" },
  { id: "UC8fQzKHIhSoZeSq3bwQx4mw", by: "Mayo Clinic", kind: "video" },
  { id: "UCxyiSz4m161Z6frOsFxJpgw", by: "Cleveland Clinic", kind: "video" },
  { id: "UCATNzbTbfeoMhNonZGZmrhA", by: "Johns Hopkins Medicine", kind: "video" },
  { id: "UCNI0qOojpkhsUtaQ4_2NUhQ", by: "Osmosis", kind: "animation" },
  { id: "UC85VW73bQLEjs_taFKP7TwQ", by: "Nucleus Medical Media", kind: "animation" },
  { id: "UCsooa4yRKGN_zEE8iknghZA", by: "TED-Ed", kind: "animation", healthOnly: true },
  // Dec 26: more animated explainers (general-science channels: health topics only)
  { id: "UCsXVk37bltHxD1rDPwtNM8Q", by: "Kurzgesagt", kind: "animation", healthOnly: true },
  { id: "UCZYTClx2T1of7BRZ86-8fow", by: "SciShow", kind: "animation", healthOnly: true },
  { id: "UCC552Sd-3nyi_tk2BudLUzA", by: "AsapSCIENCE", kind: "animation", healthOnly: true },
  { id: "UCiTGKA9W0G0TL8Hm7Uf_u9A", by: "Alila Medical Media", kind: "animation" },
  { id: "UCesNt4_Z-Pm41RzpAClfVcg", by: "Armando Hasudungan", kind: "animation" },
  // Dec 26: follow-along workouts (their public upload feeds)
  { id: "UCiP6wD_tYlYLYh3agzbByWQ", by: "Fitness Blender", kind: "workout" },
  { id: "UCBINFWq52ShSgUFEoynfSwg", by: "POPSUGAR Fitness", kind: "workout" },
  { id: "UCpQ34afVgk8cRQBjSJ1xuJQ", by: "MadFit", kind: "workout" },
  { id: "UChVRfsT_ASBZk10o0An7Ucg", by: "Pamela Reif", kind: "workout" },
  { id: "UCCgLoMYIyP0U56dEhEL1wXQ", by: "Chloe Ting", kind: "workout" },
  { id: "UC68TLK0mAEzUyHx5x5k-S1Q", by: "Jeff Nippard", kind: "workout" },
  { id: "UCXIJ2-RSIGn53HA-x9RDevA", by: "HASfit", kind: "workout" },
  // Dec 26: yoga and stretching follow-alongs (public uploads). Bob & Brad post many topics, so only their stretch/mobility clips count.
  { id: "UCFKE7WVJfvaHW5q283SxchA", by: "Yoga With Adriene", kind: "yoga" },
  { id: "UCX32D3gKXENrhOXdZjWWtMA", by: "Yoga with Kassandra", kind: "yoga" },
  { id: "UCxYVPua6HC46HzgT8IIn3vg", by: "Yoga With Bird", kind: "yoga" },
  { id: "UC2ZEmNa1Q2yottu4fn3Ok7Q", by: "DoYogaWithMe", kind: "yoga" },
  { id: "UCciuZl2ydLCvN5txlLW0rIg", by: "Yoga With Tim", kind: "yoga" },
  { id: "UCHJBoCDxaCTRrwCHXEBA-BA", by: "Mady Morrison (in German)", kind: "yoga" },
  { id: "UCU0DZhN-8KFLYO6beSaYljg", by: "Tom Merrick", kind: "yoga", stretchOnly: true },
  { id: "UCmTe0LsfEbpkDpgrxKAWbRA", by: "Bob & Brad", kind: "yoga", stretchOnly: true },
];
const ROUTINE = /(\d+\s*-?\s*(min|minute|day)\b|yoga|stretch|hiit|pilates|follow along|routine|workout (for|with|at home)|home workout|full body workout)/i;
const YOGA = /\b(yoga|stretch\w*|flow|yin|vinyasa|hatha|mobility|flexib\w*|restorative|morning|bedtime|gentle|hips?|back pain|neck|shoulders?|hamstrings?|splits?)\b/i;
const STRETCH = /\b(stretch\w*|mobility|flexib\w*|loosen|tight|yoga|limber)\b/i;
const yogaOk = (s: Src, t: string) => s.kind !== "yoga" || (s.stretchOnly ? STRETCH.test(t) : YOGA.test(t));
const WORKOUT = /\b(workout|exercise|yoga|stretch\w*|hiit|cardio|pilates|abs|core|strength|walk(ing)?|mobility|full body|arms?|legs?|glutes?|beginner|minute|min)\b/i;
// Long meetings and staff features aren't a good fit for a small flipping box.
const SKIP = /\b(call|webinar|town hall|grand rounds|livestream|live stream|press (conference|briefing)|day in the life|commencement|board meeting|year-end|testimonial|fellowship|residency|recruit\w*|careers?|alumni|donor|gala|ribbon|groundbreaking|meet (dr|our|the team)|employee|staff spotlight|award|congratulat\w*|loves our|study with|promo|sponsored|giveaway|merch|subscribe)\b|,\s*(MD|DO|PhD|RN|NP|PA-C)\b|^(dr\.?|doctor)\s+[A-Z]\w+\s+[A-Z]\w+$/i;
const HEALTH = /\b(health\w*|body|brain|heart|blood|sleep|disease|virus\w*|vaccin\w*|cancer|medicine|medical|immune|gut|diet|food|eat\w*|exercise|muscle\w*|bones?|lungs?|skin|eyes?|teeth|pain|stress|anxiety|depression|drugs?|antibiotic\w*|bacteria|cells?|genes?|dna|allerg\w*|aging|wake|breath\w*)\b/i;

const SAVED = "health-videos";      // the last good list, in private.health_local, for when YouTube does not answer
let memo: { at: number; body: unknown } | null = null;

// Dec 24: CDC warnings for the same panel: food safety recalls/alerts and travel health notices (public CDC RSS feeds).
const WARN_FEEDS = [
  { url: "https://tools.cdc.gov/api/v2/resources/media/379374.rss", kind: "Food safety" },
  { url: "https://tools.cdc.gov/api/v2/resources/media/285740.rss", kind: "Travel notice" },
];
async function readWarnings() {
  const out: { title: string; link: string | null; at: string | null; kind: string }[] = [];
  await Promise.all(WARN_FEEDS.map(async (f) => {
    const r = await fetch(f.url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!r || !r.ok) return;
    const x = await r.text(), now = Date.now();
    x.split("<item>").slice(1, 20).forEach((e) => {
      const title = decode(((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").replace(/<!\[CDATA\[|\]\]>/g, ""));
      const link = ((e.match(/<link>([^<]+)<\/link>/) || [])[1] || "").trim();
      const at = ((e.match(/<pubDate>([^<]+)<\/pubDate>/) || [])[1] || "").trim();
      const t = at ? Date.parse(at) : NaN;
      if (title && (!isFinite(t) || now - t < 30 * 864e5)) out.push({ title, link: /^https:\/\//.test(link) ? link : null, at: isFinite(t) ? new Date(t).toISOString() : null, kind: f.kind });
    });
  }));
  return out.sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 16);
}

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
}
function decode(s: string): string {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

// Dec 26: with the YouTube key, each channel's last 50 uploads (1 unit per channel, kept 6 hours) instead of the feed's 15,
// and a random handful from each on every refresh, so the box doesn't show the same clips all week
const KEY = Deno.env.get("YOUTUBE_KEY") || "";
const deep: Record<string, { at: number; list: { id: string; title: string; at: string | null; by: string; kind: string }[] }> = {};
async function readDeep(s: Src) {
  const hit = deep[s.id]; if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.list;
  const u = "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=UU" + s.id.slice(2) + "&key=" + encodeURIComponent(KEY);
  const r = await fetch(u, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("playlist " + r.status);
  const d = await r.json();
  (s as Src & { chan?: string }).chan = d.items?.[0]?.snippet?.channelTitle || s.by;
  const list = (d.items || []).map((it: any) => ({ id: it.snippet?.resourceId?.videoId, title: decode(it.snippet?.title || ""), at: it.snippet?.publishedAt || null, by: s.by, kind: s.kind }))
    .filter((v: any) => v.id && v.title && !/^(private|deleted) video$/i.test(v.title));
  deep[s.id] = { at: Date.now(), list };
  return list;
}
const pick = <T,>(a: T[], n: number) => a.slice().sort(() => Math.random() - 0.5).slice(0, n);
async function readFeed(s: Src) {
  if (KEY) {
    const all = await readDeep(s).catch(() => null);
    if (all) {
      const now = Date.now();
      const ok = all.filter((v) => !SKIP.test(v.title) && !/#shorts/i.test(v.title) && (!s.healthOnly || HEALTH.test(v.title)) && (s.kind !== "workout" || (WORKOUT.test(v.title) && ROUTINE.test(v.title))) && yogaOk(s, v.title) &&
        (s.kind !== "video" || (v.at && now - Date.parse(v.at) < 180 * 864e5)));
      return pick(ok, s.kind === "video" ? 4 : 5);
    }
  }
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + s.id, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return [];
  const x = await r.text(), now = Date.now();
  const chan = decode((x.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
  (s as Src & { chan?: string }).chan = chan;
  return x.split("<entry>").slice(1).map((e) => {
    const id = (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
    const title = decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
    const at = (e.match(/<published>([^<]+)<\/published>/) || [])[1] || null;
    return { id, title, at, by: s.by, kind: s.kind };
  }).filter((v) => v.id && v.title && !SKIP.test(v.title) && !/#shorts/i.test(v.title) &&
    (!s.healthOnly || HEALTH.test(v.title)) && (s.kind !== "workout" || WORKOUT.test(v.title)) && yogaOk(s, v.title) &&
    (s.kind !== "video" || (v.at && now - Date.parse(v.at) < MAX_AGE_DAYS * 864e5)))
    .slice(0, s.kind === "video" ? 4 : s.kind === "workout" ? 4 : 5);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  if (new URL(req.url).searchParams.has("check")) {
    const r = await Promise.all(SOURCES.map(async (s) => { const l = await readFeed(s).catch(() => []); return { by: s.by, feed: (s as Src & { chan?: string }).chan || null, n: l.length, first: l[0]?.title || null }; }));
    return new Response(JSON.stringify(r), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (!memo || Date.now() - memo.at > 30 * 60e3) {
    const [lists, warnings] = await Promise.all([Promise.all(SOURCES.map((s) => readFeed(s).catch(() => []))), readWarnings().catch(() => [])]);
    // newest first within each kind, then alternate video / animation so the box mixes them
    const vids = pick(lists.flat().filter((v) => v.kind === "video"), 999);
    const anis = pick(lists.flat().filter((v) => v.kind === "animation"), 999);
    const wos = lists.flat().filter((v) => v.kind === "workout").sort(() => Math.random() - 0.5);
    const yos = lists.flat().filter((v) => v.kind === "yoga").sort(() => Math.random() - 0.5);
    const items = [];
    for (let i = 0; i < Math.max(vids.length, anis.length, wos.length, yos.length); i++) { if (vids[i]) items.push(vids[i]); if (wos[i]) items.push(wos[i]); if (anis[i]) items.push(anis[i]); if (yos[i]) items.push(yos[i]); }
    if (items.length) {
      memo = { at: Date.now(), body: { at: new Date().toISOString(), items: items.slice(0, 60), warnings } };
      try { await sql`insert into private.health_local (k, body, fetched_at) values (${SAVED}, ${sql.json(memo.body as never)}, now()) on conflict (k) do update set body = excluded.body, fetched_at = now()`; } catch (e) { console.error("save", String(e)); }
    } else {
      console.error("no channel answered");
      // show the last good list for up to a day; saved: true tells the site monitor YouTube is still down
      let last = memo?.body as { at: string | null; items: unknown[] } | undefined;
      if (!last?.items.length) { try { const [o] = await sql`select body from private.health_local where k = ${SAVED}`; last = o?.body; } catch (e) { console.error("read", String(e)); } }
      const fresh = last?.at && Date.now() - Date.parse(last.at) < 24 * 3600e3;
      memo = { at: Date.now() - 25 * 60e3, body: { at: fresh ? last!.at : null, items: fresh ? last!.items : [], warnings, saved: true } };      // ask YouTube again in 5 minutes
    }
  }
  return new Response(JSON.stringify(memo.body), {
    headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
  });
});

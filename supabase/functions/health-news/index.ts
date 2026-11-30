// localconnect.site: health headlines from several outlets' public RSS feeds.
//
// Only each headline, its link, the outlet and the time are shown; readers go to the outlet's site
// for the story. Each feed is read at most once every HEALTH_CACHE_HOURS (default 2) and saved in
// health_news_cache; saved headlines are returned at once and refreshed in the background.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

const CACHE_HOURS = Number(Deno.env.get("HEALTH_CACHE_HOURS") ?? "2");
const PER_SOURCE = 8;
const MAX_AGE_DAYS = 10;
const ALLOWED_ORIGINS = new Set(["https://localconnect.site", "https://www.localconnect.site"]);

export const FEEDS = [
  { key: "epoch", name: "The Epoch Times", url: "https://feed.theepochtimes.com/health/feed" },
  { key: "npr", name: "NPR", url: "https://feeds.npr.org/1128/rss.xml" },
  { key: "fox", name: "Fox News", url: "https://moxie.foxnews.com/google-publisher/health.xml" },
  { key: "cbs", name: "CBS News", url: "https://www.cbsnews.com/latest/rss/health" },
  { key: "abc", name: "ABC News", url: "https://abcnews.com/abcnews/healthheadlines" },
  { key: "sciencedaily", name: "ScienceDaily", url: "https://www.sciencedaily.com/rss/health_medicine.xml" },
  { key: "kff", name: "KFF Health News", url: "https://kffhealthnews.org/feed/" },
];

type Item = { title: string; link: string; at: string | null; image?: string | null };

// Branch preview copies of the site (e.g. https://mandeep-preview-randhawa-vip.man-592.workers.dev).
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+-randhawa-vip\.man-592\.workers\.dev$/;

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || PREVIEW_ORIGIN.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://localconnect.site",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
}
function reply(status: number, body: unknown, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
  });
}

function decode(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}
function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : null;
}

// The story's picture, when the feed gives one (media:content / media:thumbnail / enclosure / an <img> in the text).
export function imageOf(block: string): string | null {
  const unq = (u: string) => u.replace(/&amp;/g, "&").replace(/&#38;/g, "&");
  const cands: { u: string; w: number }[] = [];
  for (const m of block.matchAll(/<media:(?:content|thumbnail)\b([^>]*)>/gi)) {
    const a = m[1];
    const u = a.match(/\burl=["']([^"']+)["']/i)?.[1];
    if (!u) continue;
    if (/medium=["'](video|audio)["']/i.test(a) || /type=["'](video|audio)/i.test(a)) continue;
    cands.push({ u: unq(u), w: Number(a.match(/\bwidth=["'](\d+)/i)?.[1] ?? 0) });
  }
  for (const m of block.matchAll(/<enclosure\b([^>]*)>/gi)) {
    const u = m[1].match(/\burl=["']([^"']+)["']/i)?.[1];
    if (u && /type=["']image\//i.test(m[1])) cands.push({ u: unq(u), w: 0 });
  }
  const img = block.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  if (img) cands.push({ u: unq(img[1]), w: 0 });
  const ok = cands.filter((c) => /^https:\/\//.test(c.u) && !/\.(mp4|mp3|m3u8)(\?|$)/i.test(c.u) && !/pixel|tracking|feedburner|1x1/i.test(c.u));
  ok.sort((a, b) => b.w - a.w);
  return ok[0]?.u ?? null;
}

export function parseFeed(xml: string, now = Date.now()): Item[] {
  const out: Item[] = [];
  const seen = new Set<string>();
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const title = tag(block, "title");
    let link = tag(block, "link");
    if (!link) {
      const g = tag(block, "guid");
      if (g && /^https?:\/\//.test(g)) link = g;
    }
    if (!title || !link || !/^https?:\/\//.test(link) || seen.has(link)) continue;
    const when = tag(block, "pubDate") ?? tag(block, "dc:date");
    const t = when ? Date.parse(when.replace(/\b(EST|EDT|CST|CDT|MST|MDT|PST|PDT)\b/, (z) =>
      ({ EST: "-0500", EDT: "-0400", CST: "-0600", CDT: "-0500", MST: "-0700", MDT: "-0600", PST: "-0800", PDT: "-0700" } as Record<string, string>)[z])) : NaN;
    if (!isNaN(t) && now - t > MAX_AGE_DAYS * 864e5) continue;
    seen.add(link);
    out.push({ title: title.slice(0, 200), link, at: isNaN(t) ? null : new Date(t).toISOString(), image: imageOf(block) });
  }
  out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  return out.slice(0, PER_SOURCE);
}

async function readFeed(db: SupabaseClient, feed: typeof FEEDS[number], stale: Item[]): Promise<Item[]> {
  // Claim the refresh so other visitors don't fetch the same feed for 15 minutes.
  await db.from("health_news_cache").upsert({
    source: feed.key, items: stale, fetched_at: new Date(Date.now() - (CACHE_HOURS * 60 - 15) * 60e3).toISOString(),
  });
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": "localconnect.site health headlines (RSS reader)", "Accept": "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return stale;
    const items = parseFeed(await res.text());
    if (!items.length) return stale;
    const now = new Date().toISOString();
    await db.from("health_news_cache").upsert({ source: feed.key, items, fetched_at: now, updated_at: now });
    return items;
  } catch (err) {
    console.log(`health-news: ${feed.key}: ${String(err).slice(0, 160)}`);
    return stale;
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return reply(405, { error: "Use GET" }, origin);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: rows } = await db.from("health_news_cache").select("source, items, fetched_at, updated_at");
  const saved = new Map((rows ?? []).map((r) => [r.source as string, r]));

  const jobs: Promise<unknown>[] = [];
  const lists = await Promise.all(FEEDS.map(async (f) => {
    const row = saved.get(f.key);
    const stale = (row?.items as Item[] | undefined) ?? [];
    const fresh = row && Date.now() - new Date(row.fetched_at as string).getTime() < CACHE_HOURS * 3600e3;
    if (fresh) return stale;
    if (stale.length) { jobs.push(readFeed(db, f, stale)); return stale; } // answer now, refresh in background
    return await readFeed(db, f, stale);
  }));
  if (jobs.length) {
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    const all = Promise.allSettled(jobs);
    if (rt?.waitUntil) rt.waitUntil(all); else await all;
  }

  const items = lists.flatMap((list, i) => list.map((it) => ({ ...it, source: FEEDS[i].name, key: FEEDS[i].key })))
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  const sources = FEEDS.filter((_, i) => lists[i].length).map((f) => ({ key: f.key, name: f.name }));
  return reply(200, { items, sources }, origin);
});

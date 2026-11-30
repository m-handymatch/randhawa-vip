// top-stories: today's world / U.S. headlines from Google News (free RSS), for the "Top stories" panel.
// GET ?edition=world|us. Saved in private.top_stories_cache for 20 minutes; if Google doesn't answer,
// the last saved list is served. The site's Worker (/api/top-stories) also caches the answer.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const FEEDS: Record<string, string> = {
  world: "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en",
  us: "https://news.google.com/rss/headlines/section/topic/NATION?hl=en-US&gl=US&ceid=US:en",
};
const FRESH_MS = 20 * 60 * 1000;

function decode(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&").trim();
}
function tag(item: string, name: string): string | null {
  const m = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : null;
}
const iso = (d: string | null) => { const t = Date.parse(d ?? ""); return isNaN(t) ? null : new Date(t).toISOString(); };
const httpsOnly = (u: string | null) => (u && /^https:\/\//.test(u) ? u : null);

function parse(xml: string) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const out = [];
  for (const item of items.slice(0, 30)) {
    let title = tag(item, "title");
    const link = httpsOnly(tag(item, "link"));
    if (!title || !link) continue;
    const source = tag(item, "source");
    if (source && title.endsWith(" - " + source)) title = title.slice(0, -(source.length + 3));
    const also: { link: string; source: string }[] = [];
    const desc = tag(item, "description") ?? "";
    const re = /<a href="([^"]+)"[^>]*>[\s\S]*?<\/a>(?:\s|&nbsp;)*<font[^>]*>([^<]+)<\/font>/g;
    let m;
    while ((m = re.exec(desc)) && also.length < 4) {
      const u = httpsOnly(decode(m[1])), src = decode(m[2]);
      if (u && src && src !== source && !also.some((a) => a.source === src)) also.push({ link: u, source: src });
    }
    out.push({ title: title.slice(0, 300), link, source, published: iso(tag(item, "pubDate")), also });
  }
  return out;
}

Deno.serve(async (req) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
  const ed = new URL(req.url).searchParams.get("edition");
  const edition = ed && FEEDS[ed] ? ed : "world";
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: cached } = await db.rpc("top_stories_get", { p_edition: edition });
  if (cached && Date.now() - new Date(cached.fetched_at).getTime() < FRESH_MS && cached.stories?.length) {
    return new Response(JSON.stringify({ edition, stories: cached.stories, fetched_at: cached.fetched_at }), { headers: cors });
  }
  let stories: unknown[] = [];
  for (let attempt = 0; attempt < 2 && !stories.length; attempt++) {
    const r = await fetch(FEEDS[edition], { headers: { "User-Agent": "localconnect.site top stories" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (r?.ok) stories = parse(await r.text());
  }
  if (stories.length) {
    await db.rpc("top_stories_put", { p_edition: edition, p_stories: stories });
    return new Response(JSON.stringify({ edition, stories, fetched_at: new Date().toISOString() }), { headers: cors });
  }
  return new Response(JSON.stringify({ edition, stories: cached?.stories ?? [], fetched_at: cached?.fetched_at ?? null, stale: true }), { headers: cors });
});

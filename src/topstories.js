// GET /api/top-stories?edition=world|us : today's top headlines from Google News (free RSS, no key),
// for the "Top stories" panel. Each story keeps up to four other outlets covering it ("Also from").
// Cached at the edge for 20 minutes, so Google sees a handful of requests an hour at most.
const FEEDS = {
  world: 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en',
  us: 'https://news.google.com/rss/headlines/section/topic/NATION?hl=en-US&gl=US&ceid=US:en',
  top: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en',
};
const CACHE_SECONDS = 1200;

function decode(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, '&').trim();
}
function tag(item, name) {
  const m = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : null;
}
function iso(d) { const t = Date.parse(d || ''); return isNaN(t) ? null : new Date(t).toISOString(); }
const httpsOnly = (u) => (/^https:\/\//.test(u || '') ? u : null);

export function parseTopStories(xml) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  const out = [];
  for (const item of items.slice(0, 30)) {
    let title = tag(item, 'title');
    const link = httpsOnly(tag(item, 'link'));
    if (!title || !link) continue;
    const source = tag(item, 'source');
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    // The description is an HTML list of the same story at other outlets.
    const also = [];
    const desc = tag(item, 'description') || '';
    const re = /<a href="([^"]+)"[^>]*>[\s\S]*?<\/a>(?:\s|&nbsp;)*<font[^>]*>([^<]+)<\/font>/g;
    let m;
    while ((m = re.exec(desc)) && also.length < 4) {
      const u = httpsOnly(decode(m[1])), src = decode(m[2]);
      if (u && src && src !== source && !also.some((a) => a.source === src)) also.push({ link: u, source: src });
    }
    out.push({ title: title.slice(0, 300), link, source, published: iso(tag(item, 'pubDate')), also });
  }
  return out;
}

export async function topStories(request, ctx, url) {
  const edition = FEEDS[url.searchParams.get('edition')] ? url.searchParams.get('edition') : 'world';
  const cache = caches.default;
  const key = new Request(url.origin + '/api/top-stories?edition=' + edition, { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  let stories = [], note = null;
  try {
    const r = await fetch(FEEDS[edition], { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; localconnect.site top stories)', Accept: 'application/rss+xml, application/xml, text/xml' } });
    if (r.ok) { const xml = await r.text(); stories = parseTopStories(xml); if (!stories.length) note = 'empty ' + xml.length; }
    else note = 'status ' + r.status;
  } catch (e) { note = 'error ' + (e && e.message); }
  const res = new Response(JSON.stringify({ edition, stories, note, fetched_at: new Date().toISOString() }), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${stories.length ? CACHE_SECONDS : 60}` },
  });
  if (stories.length) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

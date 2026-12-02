// GET /api/top-stories?edition=world|us : today's top headlines for the "Top stories" panel.
// GET /api/top-stories?edition=topic:<id> : articles for a member page's Articles section.
// Google News answers Cloudflare's servers unreliably, so the Supabase function "top-stories"
// fetches the feed and keeps the last good list; here we just cache its answer for 10 minutes.
const FN = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/top-stories';
const EDITIONS = ['world', 'us', 'topic:gardening', 'topic:handyman', 'topic:plumbing', 'topic:electrical', 'topic:cleaning',
  'topic:car', 'topic:garage', 'topic:realestate', 'topic:business', 'topic:community'];
const CACHE_SECONDS = 600;

export async function topStories(request, ctx, url) {
  const ed = url.searchParams.get('edition');
  const edition = EDITIONS.includes(ed) ? ed : 'world';
  const cache = caches.default;
  const key = new Request('https://localconnect.site/api/top-stories?edition=' + encodeURIComponent(edition), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  let body = { edition, stories: [] };
  try {
    const r = await fetch(FN + '?edition=' + encodeURIComponent(edition));
    if (r.ok) body = await r.json();
  } catch { /* none */ }
  const ok = Array.isArray(body.stories) && body.stories.length > 0;
  const res = new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${ok ? (edition.startsWith('topic:') ? 3600 : CACHE_SECONDS) : 60}` },
  });
  if (ok) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

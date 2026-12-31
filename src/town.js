// Public town pages for search engines and newcomers: localconnect.site/town/<city>-<st>
// (e.g. /town/novato-ca), an index at /towns, plus /sitemap.xml and /robots.txt.
// Built on the server from the public.town_page / public.town_list database functions, which only
// return what's safe to show anyone: event and headline titles with links, neighbors' sale titles and
// dates (no addresses), member page names, and homes-for-sale counts and prices (no listings).
const SUPABASE_URL = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN'; // public key
const ORIGIN = 'https://localconnect.site';
const CACHE_SECONDS = 3600;
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana',
  IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
  OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico' };
const OBITUARY = /obituar|\bobits?\b|in memoriam|passed away|death notice|funeral (home|service)|celebration of life|died peacefully|\blegacy\.com\b/i;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function safeUrl(u) {
  try { const x = new URL(String(u || '')); return x.protocol === 'https:' || x.protocol === 'http:' ? x.toString() : null; } catch { return null; }
}
export function townSlug(city, st) { return String(city).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + String(st).toLowerCase(); }
function money(n) { return n == null ? '' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(n / 1e3) + 'K'; }
function dateText(d, opts) {
  const t = Date.parse(d && d.length === 10 ? d + 'T12:00:00' : d);
  return isNaN(t) ? '' : new Date(t).toLocaleDateString('en-US', Object.assign({ month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' }, opts || {}));
}
function timeText(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  return ((h % 12) || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm');
}

async function rpc(name, body) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (!r.ok) throw new Error(name + ' ' + r.status);
  return r.json();
}

function shell({ title, description, canonical, body, jsonld }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${ORIGIN}/assets/logo-512.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,600;6..72,700&family=Public+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/town.css?v=20261130c">
<link rel="icon" href="/assets/favicon-64.png" type="image/png">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head><body>
<header class="tw-top"><div class="tw-wrap tw-bar">
<a class="tw-brand" href="/"><img src="/assets/logo-192.png" width="44" height="44" alt=""><span>localconnect<b>.site</b></span></a>
<nav><a href="/towns">Towns</a><a class="tw-join" href="/?join=1">Join free</a></nav>
</div></header>
${body}
<footer class="tw-foot"><div class="tw-wrap">
<p>Headlines and events link to their original sources; localconnect.site shows titles and dates only. Home figures come from current for-sale listings and are not appraisals.</p>
<p><a href="/">localconnect.site</a> · <a href="/towns">All towns</a> · <a href="/privacy.html">Privacy</a> · <a href="/rules.html">House rules</a></p>
</div></footer>
</body></html>`;
}

function cta(city) {
  return `<section class="tw-cta"><div>
<h2>Your free neighborhood homepage</h2>
<p>Join to see ${esc(city)}'s news, events, weather, homes for sale, garage sales and health news together on one calm page. Members can also get their own free web page, like <b>yourname.localconnect.site</b>.</p>
</div><a class="tw-btn" href="/?join=1">Join free</a></section>`;
}

async function townPage(env, slug) {
  const m = slug.match(/^([a-z0-9-]+)-([a-z]{2})$/);
  if (!m || !STATES[m[2].toUpperCase()]) return null;
  const state = m[2].toUpperCase();
  const cityGuess = m[1].replace(/-/g, ' ');
  const [d, list] = await Promise.all([rpc('town_page', { p_city: cityGuess, p_state: state }), rpc('town_list_json').catch(() => [])]);
  const known = d && (d.known || list.some((t) => townSlug(t.city, t.state) === slug));
  if (!d || (!known && !d.zips.length)) return null;
  const city = d.city, place = `${city}, ${state}`;
  const canonical = `${ORIGIN}/town/${townSlug(city, state)}`;

  // Typical home value by ZIP (Zillow Research data the site already publishes in /data/home-values/).
  let values = [];
  try {
    const hv = await env.ASSETS.fetch(new Request(ORIGIN + '/data/home-values/' + state + '.json')).then((r) => (r.ok ? r.json() : null));
    if (hv) {
      // The city-wide figure first, then up to six ZIPs (big cities have dozens).
      const lc = city.toLowerCase();
      const cv = hv.cities && (hv.cities[lc] || hv.cities[lc.replace(/^saint /, 'st. ')] || hv.cities[lc.replace(/^saint /, 'st ')]);
      if (cv) values.push({ label: 'typical home value, ' + city, v: cv[0], c: cv[1] });
      if (hv.zips) d.zips.filter((z) => hv.zips[z]).slice(0, cv ? 5 : 6).forEach((z) => values.push({ label: 'typical home value, ZIP ' + z, v: hv.zips[z][0], c: hv.zips[z][1] }));
    }
  } catch { /* skip */ }

  // About the town: Wikipedia's summary and photo (the same source as "About your city" on the main page).
  let about = null;
  try {
    const wt = `${city}, ${STATES[state]}`.replace(/ /g, '_');
    const wr = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(wt), {
      headers: { 'User-Agent': 'localconnect.site town pages (https://localconnect.site)', Accept: 'application/json' }, cf: { cacheTtl: 86400 },
    });
    if (wr.ok) {
      const w = await wr.json();
      if (w && w.type !== 'disambiguation' && w.extract) {
        about = { text: w.extract, // Wikipedia serves only set sizes (330, 500, 960, 1280, 1920); a picture smaller than that keeps the size it gave us
          img: (w.thumbnail && w.thumbnail.source ? (w.originalimage && w.originalimage.width > 500 ? w.thumbnail.source.replace(/\/\d+px-/, '/500px-') : w.thumbnail.source) : null), url: (w.content_urls && w.content_urls.desktop && w.content_urls.desktop.page) || null };
      }
    }
  } catch { /* no about box */ }

  const events = (d.events || []).filter((e) => e.title).slice(0, 10);
  const news = (d.news || []).filter((a) => a.title && !OBITUARY.test(a.title + ' ' + (a.source || ''))).slice(0, 8);
  const sales = d.sales || [], pages = d.pages || [], homes = d.homes;
  const parts = [];
  if (about) {
    const u = safeUrl(about.url), im = safeUrl(about.img);
    parts.push(`<section class="tw-card tw-about">${im ? `<img class="tw-about-img" src="${esc(im)}" alt="${esc(city)}, ${esc(state)}" loading="lazy">` : ''}<div><h2>About ${esc(city)}</h2><p>${esc(about.text)}</p>${u ? `<p class="tw-muted">From <a href="${esc(u)}" rel="noopener" target="_blank">Wikipedia</a> (CC BY-SA).</p>` : ''}</div></section>`);
  }

  if (events.length) parts.push(`<section class="tw-card"><h2>Upcoming events in ${esc(city)}</h2><ul class="tw-events">${events.map((e) => {
    const u = safeUrl(e.link);
    const when = e.when || dateText(e.start, { weekday: 'short' });
    const t = u ? `<a href="${esc(u)}" rel="nofollow noopener" target="_blank">${esc(e.title)}</a>` : esc(e.title);
    return `<li><span class="tw-date">${esc(when)}</span><span class="tw-what">${t}${e.venue ? `<span class="tw-muted">${esc(e.venue)}</span>` : ''}</span></li>`;
  }).join('')}</ul></section>`);

  if (news.length) parts.push(`<section class="tw-card"><h2>${esc(city)} in the news</h2><ul class="tw-news">${news.map((a) => {
    const u = safeUrl(a.link);
    return `<li>${u ? `<a href="${esc(u)}" rel="nofollow noopener" target="_blank">${esc(a.title)}</a>` : esc(a.title)}<span class="tw-muted">${esc([a.source, dateText(a.published)].filter(Boolean).join(' · '))}</span></li>`;
  }).join('')}</ul></section>`);

  if (homes || values.length) {
    let h = `<section class="tw-card"><h2>Homes in ${esc(city)}</h2><div class="tw-stats">`;
    if (homes) {
      h += `<div><b>${homes.n}</b><span>homes for sale nearby</span></div>`;
      if (homes.median) h += `<div><b>${money(homes.median)}</b><span>median asking price</span></div>`;
      if (homes.low && homes.high) h += `<div><b>${money(homes.low)}–${money(homes.high)}</b><span>price range</span></div>`;
      if (homes.days != null) h += `<div><b>${Math.round(homes.days)} days</b><span>median time on market</span></div>`;
    }
    values.forEach((v) => {
      h += `<div><b>${money(v.v)}${typeof v.c === 'number' ? ` <em class="${v.c >= 0 ? 'up' : 'down'}">${v.c >= 0 ? '▲' : '▼'}${Math.abs(v.c).toFixed(1)}%</em>` : ''}</b><span>${esc(v.label)}</span></div>`;
    });
    h += `</div><p class="tw-muted">${homes ? 'For-sale figures from current listings (RentCast). ' : ''}${values.length ? 'Typical home value: Zillow Home Value Index, 12-month change.' : ''}</p></section>`;
    parts.push(h);
  }

  if (sales.length) parts.push(`<section class="tw-card"><h2>Garage &amp; estate sales</h2><ul class="tw-news">${sales.map((s) => {
    const days = s.starts_on === s.ends_on ? dateText(s.starts_on, { weekday: 'short' }) : dateText(s.starts_on, { weekday: 'short' }) + ' – ' + dateText(s.ends_on, { weekday: 'short' });
    const hours = s.opens ? ' · ' + timeText(s.opens) + (s.closes ? '–' + timeText(s.closes) : '') : '';
    return `<li>${esc(s.title)}<span class="tw-muted">${s.kind === 'estate' ? 'Estate sale' : 'Garage sale'} · ${esc(days + hours)} · posted by a neighbor</span></li>`;
  }).join('')}</ul><p class="tw-muted">Members see addresses and photos.</p></section>`);

  if (pages.length) parts.push(`<section class="tw-card"><h2>Neighbors and local businesses</h2><ul class="tw-pages">${pages.map((p) =>
    `<li><a href="https://${esc(p.slug)}.localconnect.site/">${esc(p.title)}</a><span class="tw-muted">${esc({ agent: 'Real estate agent', pro: 'Home services', business: 'Local business' }[p.type] || 'Neighbor')}</span></li>`).join('')}</ul></section>`);

  const nearby = list.filter((t) => t.state === state && t.city !== city).slice(0, 24);
  const more = nearby.length ? `<section class="tw-card tw-more"><h2>More towns in ${esc(STATES[state])}</h2><p>${nearby.map((t) =>
    `<a href="/town/${townSlug(t.city, t.state)}">${esc(t.city)}</a>`).join(' ')}</p></section>` : '';

  const bits = [events.length && 'upcoming events', news.length && 'local news', (homes || values.length) && 'homes for sale and home values', sales.length && 'garage sales'].filter(Boolean);
  const description = `${place}: ${bits.length ? bits.join(', ') : 'local news and events'} in one place, updated daily on localconnect.site.`;
  const body = `<main class="tw-wrap tw-main">
<p class="tw-crumbs"><a href="/towns">Towns</a> › ${esc(STATES[state])}</p>
<h1>${esc(city)}, ${esc(state)}</h1>
<p class="tw-lead">What's happening in ${esc(city)} this week: ${esc(bits.length ? bits.join(', ') : 'news and events')}.${d.population ? ` <span class="tw-pop">Population ${Number(d.population).toLocaleString('en-US')} (U.S. Census Bureau estimate, 2024).</span>` : ''}</p>
${parts.join('\n') || `<section class="tw-card"><p>Nothing posted for ${esc(city)} yet. Join to get local news and events as they come in.</p></section>`}
${cta(city)}
${more}
</main>`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Towns', item: ORIGIN + '/towns' },
    { '@type': 'ListItem', position: 2, name: place, item: canonical } ] };
  return shell({ title: `${place}: local news, events & homes for sale | localconnect.site`, description, canonical, body, jsonld });
}

async function townsIndex() {
  const list = await rpc('town_list_json');
  const byState = {};
  list.forEach((t) => { (byState[t.state] = byState[t.state] || []).push(t); });
  const biggest = list.filter((t) => t.population).slice(0, 50);
  const body = `<main class="tw-wrap tw-main"><h1>Towns on localconnect.site</h1>
<p class="tw-lead">Local news, home values, events and garage sales for ${list.length.toLocaleString('en-US')} U.S. cities and towns, largest first in each state.</p>
${biggest.length ? `<section class="tw-card tw-more"><h2>Largest cities</h2><p>${biggest.map((t) =>
    `<a href="/town/${townSlug(t.city, t.state)}">${esc(t.city)}, ${esc(t.state)}</a>`).join(' ')}</p></section>` : ''}
${Object.keys(byState).sort().map((st) => `<section class="tw-card tw-more"><h2>${esc(STATES[st] || st)}</h2><p>${byState[st].map((t) =>
    `<a href="/town/${townSlug(t.city, t.state)}">${esc(t.city)}</a>`).join(' ')}</p></section>`).join('\n')}
${cta('your town')}</main>`;
  return shell({ title: 'Towns: local news, events & homes for sale | localconnect.site',
    description: 'Pick your town for local news, upcoming events, homes for sale and garage sales, updated daily.', canonical: ORIGIN + '/towns', body });
}

async function sitemap() {
  const list = await rpc('town_list_json').catch(() => []);
  const urls = [{ loc: ORIGIN + '/', pri: '1.0' }, { loc: ORIGIN + '/towns', pri: '0.8' }]
    .concat(list.map((t) => ({ loc: `${ORIGIN}/town/${townSlug(t.city, t.state)}`, mod: t.updated, pri: '0.7' })));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `<url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${String(u.mod).slice(0, 10)}</lastmod>` : ''}<changefreq>daily</changefreq><priority>${u.pri}</priority></url>`).join('\n') +
    '\n</urlset>\n';
}

const ROBOTS = `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /doctors.html
Sitemap: ${ORIGIN}/sitemap.xml
`;

// Returns a Response for town/sitemap/robots paths, or null for anything else.
export async function handleTown(request, env, ctx, url) {
  const p = url.pathname;
  let kind = null;
  // Preview copies (*.workers.dev) stay out of search engines.
  if (p === '/robots.txt' && url.hostname.endsWith('.workers.dev')) return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (p === '/robots.txt') return new Response(ROBOTS, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
  if (p === '/sitemap.xml') kind = 'sitemap';
  else if (p === '/towns' || p === '/towns/') kind = 'index';
  else if (/^\/town\/[a-z0-9-]+\/?$/.test(p)) kind = 'town';
  else return null;

  const cache = caches.default;
  const key = new Request(url.origin + p.replace(/\/$/, ''), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  let html, type = 'text/html; charset=utf-8', status = 200;
  try {
    if (kind === 'sitemap') { html = await sitemap(); type = 'application/xml; charset=utf-8'; }
    else if (kind === 'index') html = await townsIndex();
    else html = await townPage(env, p.split('/')[2]);
  } catch (err) {
    return new Response('Town pages are unavailable right now. Please try again soon.', { status: 503, headers: { 'content-type': 'text/plain' } });
  }
  if (html == null) {
    status = 404;
    html = shell({ title: 'Town not found | localconnect.site', description: 'This town has no page yet.', canonical: ORIGIN + '/towns',
      body: `<main class="tw-wrap tw-main"><h1>We don't have that town yet</h1><p class="tw-lead">See <a href="/towns">all towns</a>, or join free and add your ZIP code: your town's page fills in as news and events come in.</p></main>` });
  }
  const res = new Response(html, { status, headers: { 'content-type': type, 'cache-control': status === 200 ? `public, max-age=${CACHE_SECONDS}` : 'no-store' } });
  if (status === 200) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

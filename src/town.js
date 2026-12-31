// Town pages for residents: mylocalcircle.us/town/<city>-<st>. This is My Local Circle's own version (branch m-site): weather, events,
// news, schools, libraries and farmers markets. The sister site (branch main) has a different page about homes and businesses,
// so search engines don't see two copies of the same page. Schools, libraries and nearby towns come from public.town_local.
// (e.g. /town/novato-ca), an index at /towns, plus /sitemap.xml and /robots.txt.
// Built on the server from the public.town_page / public.town_list database functions, which only
// return what's safe to show anyone: event and headline titles with links, neighbors' sale titles and
// dates (no addresses), member page names, and homes-for-sale counts and prices (no listings).
const SUPABASE_URL = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN'; // public key
const ORIGIN = 'https://mylocalcircle.us';
const VER = '20261231c'; // bump to drop saved copies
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
<meta property="og:image" content="${ORIGIN}/assets/mlc/logo-512.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,600;6..72,700&family=Public+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/town.css?v=20261130c">
<link rel="stylesheet" href="/assets/mlc/town.css?v=${VER}">
<link rel="icon" href="/assets/mlc/favicon-64.png" type="image/png">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head><body>
<header class="tw-top"><div class="tw-wrap tw-bar">
<a class="tw-brand" href="/"><img src="/assets/mlc/logo-192.png" width="44" height="44" alt=""><span>My Local <b>Circle</b></span></a>
<nav><a href="/towns">Towns</a><a class="tw-join" href="/?join=1">Join free</a></nav>
</div></header>
${body}
<footer class="tw-foot"><div class="tw-wrap">
<p>Headlines and events link to their original sources; My Local Circle shows titles and dates only. Check times with the organizer before you go.</p>
<p><a href="/">mylocalcircle.us</a> · <a href="/towns">All towns</a> · <a href="/privacy.html">Privacy</a> · <a href="/rules.html">House rules</a></p>
</div></footer>
</body></html>`;
}

function cta(city) {
  return `<section class="tw-cta"><div>
<h2>Your free neighborhood homepage</h2>
<p>See ${esc(city)}'s weather, alerts, news, events, map, recipes and games together on one free page, with no ads. Members can also get their own free web page, like <b>yourname.mylocalcircle.us</b>.</p>
</div><a class="tw-btn" href="/?join=1">Join free</a></section>`;
}

const num = (n) => Number(n || 0).toLocaleString('en-US');
function grades(a, b) { const g = (x) => ({ PK: 'Pre-K', KG: 'K', UG: 'Ungraded', AE: 'Adult' }[x] || String(x || '').replace(/^0/, '')); return !a ? '–' : a === b || !b ? g(a) : g(a) + '–' + g(b); }
function miles(a, b, c, d) { const k = Math.PI / 180; return 3959 * Math.acos(Math.min(1, Math.sin(a * k) * Math.sin(c * k) + Math.cos(a * k) * Math.cos(c * k) * Math.cos((d - b) * k))); }
async function getJson(u, ttl) {
  const r = await fetch(u, { headers: { 'User-Agent': 'mylocalcircle.us town pages (https://mylocalcircle.us)', Accept: 'application/geo+json, application/json' }, cf: { cacheTtl: ttl, cacheEverything: true }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('fetch ' + r.status);
  return r.json();
}
// Seven days from the National Weather Service: each day's high with that night's low
async function weather(lat, lon) {
  const pt = await getJson(`https://api.weather.gov/points/${+lat.toFixed(3)},${+lon.toFixed(3)}`, 86400 * 7), u = pt.properties && pt.properties.forecast;
  if (!u) return null;
  const f = await getJson(u, 3600), out = [], by = {};
  (f.properties.periods || []).forEach((q) => {
    const k = String(q.startTime).slice(0, 10), rain = (q.probabilityOfPrecipitation && q.probabilityOfPrecipitation.value) || 0;
    if (/^(overnight|early morning)/i.test(q.name)) return; // what is left of last night
    let w = by[k]; if (!w) { w = by[k] = { day: new Date(k + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }), hi: null, lo: null, text: q.shortForecast, rain: 0 }; out.push(w); }
    if (q.isDaytime) { w.hi = q.temperature; w.text = q.shortForecast; } else w.lo = q.temperature;
    w.rain = Math.max(w.rain, rain);
  });
  return out.length > 2 ? out.slice(0, 7) : null;
}
// Markets within 12 miles, from the one-degree files in /data/farmers-markets/
async function farmersMarkets(env, lat, lon) {
  const files = new Set(); [-.18, .18].forEach((a) => [-.24, .24].forEach((b) => files.add(Math.floor(lat + a) + '_' + Math.floor(lon + b))));
  const got = await Promise.all([...files].map((f) => env.ASSETS.fetch(new Request(`${ORIGIN}/data/farmers-markets/${f}.json`)).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
  return got.flatMap((g) => (g && g.markets) || []).map((k) => ({ name: k.name, addr: String(k.addr || '').replace(/ ,/g, ','), ebt: k.ebt, d: miles(lat, lon, k.lat, k.lon) })).filter((k) => k.name && k.d <= 12).sort((a, b) => a.d - b.d).slice(0, 8).map((k) => Object.assign(k, { mi: Math.round(k.d) }));
}

async function townPage(env, slug) {
  const m = slug.match(/^([a-z0-9-]+)-([a-z]{2})$/);
  if (!m || !STATES[m[2].toUpperCase()]) return null;
  const state = m[2].toUpperCase();
  const cityGuess = m[1].replace(/-/g, ' ');
  const [d, list, local] = await Promise.all([rpc('town_page', { p_city: cityGuess, p_state: state }), rpc('town_list_json').catch(() => []), rpc('town_local', { p_city: cityGuess, p_state: state }).catch(() => null)]);
  const known = d && (d.known || list.some((t) => townSlug(t.city, t.state) === slug));
  if (!d || (!known && !d.zips.length)) return null;
  const city = d.city, place = `${city}, ${state}`;
  const canonical = `${ORIGIN}/town/${townSlug(city, state)}`;

  const L = local || {}, at = L.lat != null;
  const [wx, markets] = await Promise.all([at ? weather(L.lat, L.lon).catch(() => null) : null, at ? farmersMarkets(env, L.lat, L.lon).catch(() => []) : []]);

  // About the town: Wikipedia's summary and photo (the same source as "About your city" on the main page).
  let about = null;
  try {
    const wt = `${city}, ${STATES[state]}`.replace(/ /g, '_');
    const wr = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(wt), {
      headers: { 'User-Agent': 'mylocalcircle.us town pages (https://mylocalcircle.us)', Accept: 'application/json' }, cf: { cacheTtl: 86400 },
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
  const sales = d.sales || [], pages = d.pages || [];
  const parts = [];
  if (wx) parts.push(`<section class="tw-card"><h2>${esc(city)} weather this week</h2><ul class="tw-wx">${wx.map((w) =>
    `<li><b>${esc(w.day)}</b><span class="tw-t">${w.hi != null ? w.hi + '°' : ''}${w.lo != null ? ` <i>${w.lo}°</i>` : ''}</span><span>${esc(w.text)}</span>${w.rain >= 20 ? `<em>${w.rain}% rain or snow</em>` : ''}</li>`).join('')}</ul><p class="tw-muted">Forecast: National Weather Service. High first, then the overnight low.</p></section>`);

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

  const C = L.counts || {}, schools = L.schools || [], libs = L.libraries || [], dist = L.districts || [];
  if (C.n) {
    const by = [C.elementary && `${C.elementary} elementary`, C.middle && `${C.middle} middle`, C.high && `${C.high} high`].filter(Boolean).join(', ');
    const scored = schools.some((x) => x.ela != null || x.math != null), yr = (schools.find((x) => x.year) || {}).year;
    parts.push(`<section class="tw-card"><h2>Public schools in ${esc(city)}</h2>
<p>${C.n === 1 ? 'One public school has' : `${num(C.n)} public schools have`} a ${esc(city)} address${by ? ` (${by})` : ''}, with about ${num(C.students)} students.${dist.length ? ` ${dist.length === 1 ? 'School district' : 'School districts'}: ${esc(dist.map((x) => x.name).join(', '))}.` : ''}</p>
<table class="tw-tb"><thead><tr><th>${schools.length < C.n ? 'Largest schools' : 'School'}</th><th>Grades</th><th>Students</th>${scored ? '<th>Reading</th><th>Math</th>' : ''}</tr></thead><tbody>${schools.map((x) =>
      `<tr><td>${esc(x.name)}</td><td>${esc(grades(x.lo, x.hi))}</td><td>${num(x.students)}</td>${scored ? `<td>${x.ela == null ? '–' : Math.round(x.ela) + '%'}</td><td>${x.math == null ? '–' : Math.round(x.math) + '%'}</td>` : ''}</tr>`).join('')}</tbody></table>
<p class="tw-muted">School list: National Center for Education Statistics.${scored ? ` Reading and math: share of tested students who met or exceeded the California standard, ${yr}.` : ''} Ask the district which school serves your address.</p></section>`);
  }

  if (libs.length) parts.push(`<section class="tw-card"><h2>Public libraries in ${esc(city)}</h2><ul class="tw-news">${libs.map((b) => {
    const ph = String(b.phone || '').replace(/\D/g, '');
    return `<li><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${b.name}, ${b.street}, ${city}, ${state} ${b.zip}`)}" rel="nofollow noopener" target="_blank">${esc(b.name)}</a><span class="tw-muted">${esc(`${b.street || ''}, ${b.zip || ''}`)}${ph.length === 10 ? ` · <a href="tel:+1${ph}">(${ph.slice(0, 3)}) ${ph.slice(3, 6)}-${ph.slice(6)}</a>` : ''}</span></li>`;
  }).join('')}</ul><p class="tw-muted">Library list: Institute of Museum and Library Services. Call for today's hours.</p></section>`);

  if (markets.length) parts.push(`<section class="tw-card"><h2>Farmers markets near ${esc(city)}</h2><ul class="tw-news">${markets.map((k) =>
    `<li><b>${esc(k.name)}</b><span class="tw-muted">${esc(k.addr)} · ${k.mi < 1 ? 'under 1 mile' : k.mi === 1 ? 'about 1 mile' : `about ${k.mi} miles`} from the center of ${esc(city)}${k.ebt ? ' · takes EBT/SNAP' : ''}</span></li>`).join('')}</ul><p class="tw-muted">From the USDA National Farmers Market Directory. Many markets are seasonal, so check before you go.</p></section>`);

  if (sales.length) parts.push(`<section class="tw-card"><h2>Garage &amp; estate sales</h2><ul class="tw-news">${sales.map((s) => {
    const days = s.starts_on === s.ends_on ? dateText(s.starts_on, { weekday: 'short' }) : dateText(s.starts_on, { weekday: 'short' }) + ' – ' + dateText(s.ends_on, { weekday: 'short' });
    const hours = s.opens ? ' · ' + timeText(s.opens) + (s.closes ? '–' + timeText(s.closes) : '') : '';
    return `<li>${esc(s.title)}<span class="tw-muted">${s.kind === 'estate' ? 'Estate sale' : 'Garage sale'} · ${esc(days + hours)} · posted by a neighbor</span></li>`;
  }).join('')}</ul><p class="tw-muted">Members see addresses and photos.</p></section>`);

  if (pages.length) parts.push(`<section class="tw-card"><h2>Neighbors and local businesses</h2><ul class="tw-pages">${pages.map((p) =>
    `<li><a href="https://${esc(p.slug)}.mylocalcircle.us/">${esc(p.title)}</a><span class="tw-muted">${esc({ agent: 'Real estate agent', pro: 'Home services', business: 'Local business' }[p.type] || 'Neighbor')}</span></li>`).join('')}</ul></section>`);

  if (about) {
    const u = safeUrl(about.url), im = safeUrl(about.img);
    parts.push(`<section class="tw-card tw-about">${im ? `<img class="tw-about-img" src="${esc(im)}" alt="${esc(city)}, ${esc(state)}" loading="lazy">` : ''}<div><h2>About ${esc(city)}</h2><p>${esc(about.text)}</p>${u ? `<p class="tw-muted">From <a href="${esc(u)}" rel="noopener" target="_blank">Wikipedia</a> (CC BY-SA).</p>` : ''}</div></section>`);
  }

  const have = new Set(list.map((t) => townSlug(t.city, t.state)));
  const nearby = (L.near || []).filter((t) => have.has(townSlug(t.city, t.state)));
  // The live page for each ZIP code here (a big city's first 24)
  const zips = (d.zips || []).filter((z) => /^\d{5}$/.test(z)).sort();
  const live = zips.length ? `<section class="tw-card tw-more"><h2>Live pages by ZIP code</h2><p>${zips.slice(0, 24).map((z) => `<a href="/${z}">${z}</a>`).join(' ')}</p><p class="tw-muted tw-after">Weather, alerts, news, open houses and a live map for each ZIP code in ${esc(city)}.</p></section>` : '';
  const more = nearby.length ? `<section class="tw-card tw-more"><h2>Towns near ${esc(city)}</h2><p>${nearby.map((t) =>
    `<a href="/town/${townSlug(t.city, t.state)}">${esc(t.city)}, ${esc(t.state)}</a>`).join(' ')}</p></section>` : '';

  const bits = [wx && 'the week\'s weather', events.length && 'upcoming events', news.length && 'local news', C.n && 'public schools', libs.length && 'libraries', markets.length && 'farmers markets', sales.length && 'garage sales'].filter(Boolean);
  const said = bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0] || 'local news and events';
  const description = `${place} for the people who live there: ${said}. Free, with no ads, on My Local Circle.`;
  const body = `<main class="tw-wrap tw-main">
<p class="tw-crumbs"><a href="/towns">Towns</a> › ${esc(STATES[state])}</p>
<h1>${esc(city)}, ${esc(state)}</h1>
<p class="tw-lead">Living in ${esc(city)}: ${esc(said)}, on one page.${d.population ? ` <span class="tw-pop">Population ${Number(d.population).toLocaleString('en-US')} (U.S. Census Bureau estimate, 2024).</span>` : ''}</p>
${parts.join('\n') || `<section class="tw-card"><p>Nothing posted for ${esc(city)} yet. Join to get local news and events as they come in.</p></section>`}
${live}
${cta(city)}
${more}
</main>`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Towns', item: ORIGIN + '/towns' },
    { '@type': 'ListItem', position: 2, name: place, item: canonical } ] };
  return shell({ title: `${place}: weather, news, events, schools & libraries | My Local Circle`, description, canonical, body, jsonld });
}

async function townsIndex() {
  const list = await rpc('town_list_json');
  const byState = {};
  list.forEach((t) => { (byState[t.state] = byState[t.state] || []).push(t); });
  const biggest = list.filter((t) => t.population).slice(0, 50);
  const body = `<main class="tw-wrap tw-main"><h1>Towns on My Local Circle</h1>
<p class="tw-lead">Weather, local news, events, schools, libraries and farmers markets for ${list.length.toLocaleString('en-US')} U.S. cities and towns, largest first in each state.</p>
${biggest.length ? `<section class="tw-card tw-more"><h2>Largest cities</h2><p>${biggest.map((t) =>
    `<a href="/town/${townSlug(t.city, t.state)}">${esc(t.city)}, ${esc(t.state)}</a>`).join(' ')}</p></section>` : ''}
${Object.keys(byState).sort().map((st) => `<section class="tw-card tw-more"><h2>${esc(STATES[st] || st)}</h2><p>${byState[st].map((t) =>
    `<a href="/town/${townSlug(t.city, t.state)}">${esc(t.city)}</a>`).join(' ')}</p></section>`).join('\n')}
${cta('your town')}</main>`;
  return shell({ title: 'Find your town: weather, news, events & schools | My Local Circle',
    description: 'Pick your town for the week\'s weather, local news, events, public schools, libraries and farmers markets. Free, with no ads.', canonical: ORIGIN + '/towns', body });
}

async function sitemap() {
  const list = await rpc('town_list_json').catch(() => []);
  const urls = [{ loc: ORIGIN + '/', pri: '1.0' }, { loc: ORIGIN + '/towns', pri: '0.8' }, { loc: ORIGIN + '/map', pri: '0.6' }]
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
  if (p === '/sitemap.xml' || p === '/sitemap-mlc.xml') kind = 'sitemap';
  else if (p === '/towns' || p === '/towns/') kind = 'index';
  else if (/^\/town\/[a-z0-9-]+\/?$/.test(p)) kind = 'town';
  else return null;

  const cache = caches.default;
  const key = new Request(url.origin + p.replace(/\/$/, '') + '?v=' + VER, { method: 'GET' });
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
    html = shell({ title: 'Town not found | My Local Circle', description: 'This town has no page yet.', canonical: ORIGIN + '/towns',
      body: `<main class="tw-wrap tw-main"><h1>We don't have that town yet</h1><p class="tw-lead">See <a href="/towns">all towns</a>, or join free and add your ZIP code: your town's page fills in as news and events come in.</p></main>` });
  }
  const res = new Response(html, { status, headers: { 'content-type': type, 'cache-control': status === 200 ? `public, max-age=${CACHE_SECONDS}` : 'no-store' } });
  if (status === 200) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

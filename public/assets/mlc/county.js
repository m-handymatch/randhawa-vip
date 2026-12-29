// Dec 28: road closures on county and town roads, added to the Caltrans list (Caltrans only covers state highways), and
// road work from other states' transportation departments (our road-work function reads the U.S. DOT registry's feeds).
// Each entry is a county's own public closures layer. The request goes from the browser to the county's map service with
// no information about the visitor. To add a county: its layer URL, name, link, and the box it covers.
const FEEDS = [{
  name: 'Marin County', link: 'https://emergency.marincounty.gov/', box: [-123.05, 37.8, -122.35, 38.35],
  url: 'https://services6.arcgis.com/T8eS7sop5hLmgRRH/arcgis/rest/services/RoadClosures_public_644e875191144d27aa4ce6e9ea195909/FeatureServer',
  fix: [[/fair\s*fax/ig, 'Fairfax'], [/bol+in+as/ig, 'Bolinas'], [/limatour/ig, 'Limantour'], [/mt\.\s*/ig, 'Mt. '], [/fairfax bolinas/ig, 'Fairfax-Bolinas']]
}];
const DB = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/map_areas?select=lat,lon&geoid=eq.Z', KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
const RW = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/road-work?zip=';
const memo = {}, spots = {}, works = {};
const dist = (a, b, c, d) => { const x = (d - b) * Math.cos((a + c) / 2 * Math.PI / 180), y = c - a; return Math.sqrt(x * x + y * y) * 69.05; };
const json = (u, h) => fetch(u, { headers: h || {} }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

function load(f) {
  const m = memo[f.name]; if (m && Date.now() - m.t < 5 * 60e3) return m.p;
  const q = (n) => json(f.url + '/' + n + '/query?where=' + encodeURIComponent("activeincid = 'Yes' AND endtime > CURRENT_TIMESTAMP") +
    '&outFields=*&outSR=4326&geometryPrecision=5&maxAllowableOffset=0.0001&f=geojson').catch(() => ({ features: [] }));
  const p = Promise.all([q(1), q(0)]).then((r) => {
    const tidy = (s, n) => (f.fix || []).reduce((t, x) => t.replace(x[0], x[1]), clean(s, n));
    const lines = [], seen = {};
    (r[0].features || []).concat(r[1].features || []).forEach((ft) => {
      const a = ft.properties || {}, g = ft.geometry; if (!g || !a.street || /\btest\b/i.test(a.street + ' ' + a.ReportingAgency)) return;
      const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [[g.coordinates]];
      const name = tidy(a.street, 80), start = new Date(a.starttime), end = new Date(a.endtime), now = Date.now();
      if (start - now > 48 * 3600e3) return;
      if (g.type === 'Point' && seen[name]) return; seen[name] = 1;          // a barrier on a road already drawn as a line
      const all = parts.flat(), mid = all[Math.floor(all.length / 2)], full = /all/i.test(a.laneimpact || '') || (!a.laneimpact && /no access|hard|residential/i.test(a.accessallowed || ''));
      lines.push({ county: f.name, src: f.name, link: f.link, route: name, dir: '', type: full ? 'Full' : 'Lane', lanes: '', from: '', to: '', near: '', work: '', delay: '', lat: mid[1], lon: mid[0], all, path: g.type === 'Point' ? null : parts,
        now: start <= now, ended: false, open_ended: false, start: start.toISOString(), end: end.toISOString(), note: tidy(a.description, 400), why: clean(a.reason, 30), by: clean(a.ReportingAgency, 60),
        access: clean(a.accessallowed, 40), alt: /^none\.?$/i.test(clean(a.altroute, 9)) ? '' : tidy(a.altroute, 160) });
    });
    return lines;
  });
  memo[f.name] = { t: Date.now(), p }; return p;
}
// adds the closures near a ZIP to the /api/mlc-traffic answer; anything that fails leaves that answer as it was
function stateRoads(zip) {
  const m = works[zip]; if (m && Date.now() - m.t < 5 * 60e3) return m.p;
  const p = json(RW + zip).then((r) => r || {}).catch(() => ({})); works[zip] = { t: Date.now(), p }; return p;
}
export async function add(x, zip) { return withStates(await withCounties(x, zip), zip); }
async function withStates(x, zip) {
  if (!x || x.states || !/^\d{5}$/.test(zip || '')) return x;
  const r = await stateRoads(zip), I = r.items || []; if (!I.length && !r.supported) return x;
  const at = (t) => new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const now = Date.now(), got = I.map((i) => { const lines = (i.ps || [i.p]).filter((p) => p.length > 1), again = (i.more || []).map((m) => at(m[0]) + ' to ' + at(m[1])).join('; '); const mid = i.p[Math.floor(i.p.length / 2)];
    return { src: i.src, link: i.link, by: i.src, route: i.r, dir: i.d || '', type: i.t, lanes: '', from: '', to: '', near: '', work: '', delay: '', lat: mid[1], lon: mid[0], path: lines.length ? lines : null,
      now: Date.parse(i.s) <= now, ended: false, open_ended: false, start: i.s, end: i.e, note: i.n + (i.a && i.b && i.a !== i.b && i.n.indexOf(i.a) < 0 ? (i.n ? ' ' : '') + '(' + i.a + ' to ' + i.b + ')' : '') + (again ? ' Also ' + again + '.' : ''), why: '', access: '', alt: '', mi: i.mi }; });
  const o = Object.assign({}, x, { supported: true, radius: x.radius || r.radius || 15, at: x.at || new Date().toISOString(), states: r.sources || [], closures: (x.closures || []).concat(got).sort((a, b) => a.mi - b.mi) });
  o.total = (x.total || 0) + got.length; o.active = (x.active || 0) + got.filter((k) => k.now).length; o.full = (x.full || 0) + got.filter((k) => k.type === 'Full').length;
  return o;
}
async function withCounties(x, zip) {
  if (!x || !x.supported || x.counties || !/^\d{5}$/.test(zip || '')) return x;
  try {
    const c = (await (spots[zip] = spots[zip] || json(DB + zip, { apikey: KEY })))[0]; if (!c) return x;
    const pad = (x.radius || 15) / 60, near = FEEDS.filter((f) => c.lon > f.box[0] - pad && c.lon < f.box[2] + pad && c.lat > f.box[1] - pad && c.lat < f.box[3] + pad);
    if (!near.length) return x;
    const got = (await Promise.all(near.map((f) => load(f).catch(() => [])))).flat().map((k) => {
      const mi = Math.min(...k.all.map((p) => dist(c.lat, c.lon, p[1], p[0]))); const o = Object.assign({}, k, { mi: Math.round(mi * 10) / 10 }); delete o.all; return o;
    }).filter((k) => k.mi <= (x.radius || 15));
    const o = Object.assign({}, x, { counties: near.map((f) => ({ name: f.name, link: f.link })), closures: (x.closures || []).concat(got).sort((a, b) => a.mi - b.mi) });
    o.total = (x.total || 0) + got.length; o.active = (x.active || 0) + got.filter((k) => k.now).length; o.full = (x.full || 0) + got.filter((k) => k.type === 'Full').length;
    return o;
  } catch (e) { return x; }
}

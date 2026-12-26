// LocalConnect Worker (localconnect.site). Other domains get a 404; randhawa.vip is no longer used.
// Runs before every request.
//
// The site is private while SITE_IS_PUBLIC (below) is false: only the addresses in the
// variable LOCK_TO_IPS (or the older ALLOWED_IPS) can open it. Set it in Cloudflare (Workers & Pages -> randhawa-vip -> Settings ->
// Variables and Secrets) to comma-separated addresses and/or ranges, e.g.
//   "98.97.27.131"   or   "98.97.0.0/16, 2001:db8::/32"
//
// Member pages: any <name>.localconnect.site shows member.html, which loads that member's page.
// Needs a proxied DNS record for * and a Worker route for *.localconnect.site/* (see README).
import { handleTown } from './town.js';
import { topStories } from './topstories.js';
const PRIMARY = 'localconnect.site';
// Set to true to open the site to everyone.
const SITE_IS_PUBLIC = true;

// mylocalcircle.us: Mandeep's second copy of the whole site, built from the m-site branch by
// its own Worker (see README, "Second copy"). It uses the live database and accounts, opens only
// for ADMIN_IPS (or LOCK_TO_IPS), is hidden from search engines and shows a small badge.
// www.mylocalcircle.us redirects to it. On the live Worker this host never arrives, so none of
// this changes localconnect.site.
const MIRROR_DOMAIN = 'mylocalcircle.us';
const MIRROR_IS_PUBLIC = true;   // Dec 26, 2026: mylocalcircle.us is open to everyone; set to false to make it private again
const SUPABASE_URL_FOR_MIRROR = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co';


// The Supabase functions only answer pages on localconnect.site, so on the mirror the page sends
// its function calls to /__fn/<name> on its own address and this Worker passes them on.
const FN_BASE = SUPABASE_URL_FOR_MIRROR + '/functions/v1/';
const MIRROR_FETCH_SHIM = '<script>(function(){var B=' + JSON.stringify(FN_BASE) + ',f=window.fetch.bind(window);' +
  'window.fetch=function(i,o){try{var u=typeof i==="string"?i:(i instanceof URL?i.href:i.url);' +
  'if(u&&u.indexOf(B)===0){var n="/__fn/"+u.slice(B.length);if(typeof i==="string"||i instanceof URL)return f(n,o);return f(new Request(n,i),o);}}catch(e){}' +
  'return f(i,o);};})();</script>';

// ---- mylocalcircle.us: local alerts and global events (public feeds, cached at the edge) ----
const ALERT_UA = { 'User-Agent': '(mylocalcircle.us, alerts panel)', Accept: 'application/geo+json, application/json' };
const SB_REST = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/';
const SB_PUB = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN';
async function getJSON(u, headers, ms = 9000) {
  const r = await fetch(u, { headers: headers || ALERT_UA, signal: AbortSignal.timeout(ms), cf: { cacheTtl: 120 } });
  if (!r.ok) throw new Error(`${new URL(u).host} ${r.status}`);
  if (r.status === 204) return { features: [] };
  const t = await r.text();
  return t.trim() ? JSON.parse(t) : { features: [] };
}
// CAP / SAME event codes from local authorities
const CRIME = new Set(['LEW', 'CAE', 'BLU', 'CDW', 'SPW']);
const FIRE_CODES = new Set(['FRW']);
// Breaking events only: sudden-onset, started or updated in the last 3 days. U.S. first, then world.
const US_PLACE = /(, (AK|AL|AR|AZ|CA|CO|CT|DE|FL|GA|HI|IA|ID|IL|IN|KS|KY|LA|MA|MD|ME|MI|MN|MO|MS|MT|NC|ND|NE|NH|NJ|NM|NV|NY|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VA|VT|WA|WI|WV|WY|PR)$)|Alaska|California|Hawaii|Nevada|Washington|Oregon|Puerto Rico|Utah|Idaho|Montana|Wyoming|Texas|Oklahoma|Arkansas|Tennessee|Missouri|Aleutian|U\.S\. Virgin|Guam|Northern Mariana|Saipan|American Samoa/;
const NWS_BREAKING = ['Tornado Warning', 'Tornado Emergency', 'Flash Flood Emergency', 'Hurricane Warning', 'Typhoon Warning', 'Tropical Storm Warning', 'Storm Surge Warning',
  'Tsunami Warning', 'Blizzard Warning', 'Ice Storm Warning', 'Extreme Wind Warning', 'Winter Storm Warning', 'Extreme Heat Warning', 'Excessive Heat Warning', 'Extreme Cold Warning',
  'Earthquake Warning', 'Volcano Warning', 'Fire Warning', 'Evacuation Immediate', 'Civil Emergency Message', 'Civil Danger Warning', 'Nuclear Power Plant Warning',
  'Radiological Hazard Warning', 'Hazardous Materials Warning', 'Shelter In Place Warning', 'Law Enforcement Warning', 'Child Abduction Emergency', 'Dust Storm Warning', 'Avalanche Warning', 'Flash Flood Warning'];
async function mlcGlobal() {
  const now = Date.now(), cut = now - 3 * 864e5, d = (x) => new Date(x).toISOString().slice(0, 10);
  const ts = new Date(cut).toISOString().slice(0, 19).replace('T', ' ');
  const [g, q, nws, fires] = await Promise.allSettled([
    getJSON(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;WF&alertlevel=Orange;Red&fromdate=${d(now - 10 * 864e5)}&todate=${d(now)}`, { Accept: 'application/json', 'User-Agent': ALERT_UA['User-Agent'] }, 9000),
    getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson'),
    getJSON(`https://api.weather.gov/alerts/active?status=actual&message_type=alert,update&event=${encodeURIComponent(NWS_BREAKING.join(','))}`, null, 12000),
    getJSON(`https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=${encodeURIComponent(`IncidentTypeCategory='WF' AND IncidentSize>=300 AND FireDiscoveryDateTime>=TIMESTAMP '${ts}'`)}&outFields=IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty,POOState&orderByFields=IncidentSize%20DESC&resultRecordCount=15&f=json`),
  ]);
  const TYPE = { EQ: 'Earthquake', TC: 'Tropical cyclone', FL: 'Flood', VO: 'Volcano', WF: 'Wildfire' };
  const us = { weather: [], fires: [], quakes: [], disasters: [] }, world = { disasters: [], quakes: [] };
  if (g.status === 'fulfilled') for (const f of g.value.features || []) {
    const p = f.properties || {};
    const last = Date.parse(p.todate || p.fromdate), first = Date.parse(p.fromdate);
    if (!(last >= cut) || !(first >= now - 10 * 864e5)) continue;          // still active and recent
    const e = { type: TYPE[p.eventtype] || p.eventtype, name: p.name || p.eventname, country: p.country, level: p.alertlevel, from: p.fromdate, updated: p.todate,
      detail: p.severitydata && p.severitydata.severitytext, link: p.url && (p.url.report || p.url.details) };
    (/United States/i.test(p.country || '') ? us.disasters : world.disasters).push(e);
  }
  if (q.status === 'fulfilled') for (const f of q.value.features || []) {
    const p = f.properties || {};
    if (p.time < cut) continue;
    const e = { mag: p.mag, place: p.place, time: new Date(p.time).toISOString(), tsunami: !!p.tsunami, alert: p.alert, link: p.url };
    if (US_PLACE.test(p.place || '')) us.quakes.push(e);
    else if (p.mag >= 6 || p.sig >= 600 || p.tsunami || /yellow|orange|red/.test(p.alert || '')) world.quakes.push(e);
  }
  if (nws.status === 'fulfilled') {
    const by = new Map();
    for (const f of nws.value.features || []) {
      const p = f.properties || {};
      if (Date.parse(p.sent) < cut) continue;
      const states = new Set(((p.geocode && p.geocode.UGC) || []).map((u) => u.slice(0, 2)));
      const k = p.event, x = by.get(k) || { title: k, n: 0, states: new Set(), sent: p.sent, severity: p.severity, example: p.headline };
      x.n++; states.forEach((s) => x.states.add(s));
      if (p.sent > x.sent) { x.sent = p.sent; x.example = p.headline; }
      if (p.severity === 'Extreme') x.severity = 'Extreme';
      by.set(k, x);
    }
    us.weather = [...by.values()].map((x) => ({ ...x, states: [...x.states].sort() }))
      .sort((a, b) => (NWS_BREAKING.indexOf(a.title) - NWS_BREAKING.indexOf(b.title)) || b.n - a.n);
  }
  if (fires.status === 'fulfilled') us.fires = (fires.value.features || []).map((f) => {
    const a = f.attributes || {};
    return { name: (a.IncidentName || 'Wildfire') + ' fire', acres: a.IncidentSize, contained: a.PercentContained, from: a.FireDiscoveryDateTime ? new Date(a.FireDiscoveryDateTime).toISOString() : null,
      area: [a.POOCounty, a.POOState && a.POOState.replace(/^US-/, '')].filter(Boolean).join(', ') };
  });
  world.disasters.sort((a, b) => ((b.level === 'Red') - (a.level === 'Red')) || (b.updated || '').localeCompare(a.updated || ''));
  world.quakes.sort((a, b) => b.mag - a.mag); us.quakes.sort((a, b) => b.mag - a.mag);
  return { us, world, sources: { gdacs: g.status, usgs: q.status, nws: nws.status, nifc: fires.status }, at: new Date().toISOString() };
}

const ST_NAME = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico' };
// State-level breaking events: the national warning list plus a few that matter at state scale
const NWS_STATE = NWS_BREAKING.concat(['Red Flag Warning', 'High Wind Warning', 'Flood Warning', 'Coastal Flood Warning', 'Lake Effect Snow Warning', 'Freeze Warning', 'Hard Freeze Warning', 'High Surf Warning', 'Severe Thunderstorm Warning']);
async function mlcState(st) {
  const name = ST_NAME[st]; if (!name) return { error: 'state' };
  const now = Date.now(), cut = now - 3 * 864e5, ts = new Date(cut).toISOString().slice(0, 19).replace('T', ' ');
  const [nws, fires, q] = await Promise.allSettled([
    getJSON(`https://api.weather.gov/alerts/active?area=${st}&status=actual&message_type=alert,update&event=${encodeURIComponent(NWS_STATE.join(','))}`, null, 12000),
    getJSON(`https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=${encodeURIComponent(`IncidentTypeCategory='WF' AND POOState='US-${st}' AND IncidentSize>=50 AND FireDiscoveryDateTime>=TIMESTAMP '${ts}'`)}&outFields=IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty,POOState&orderByFields=IncidentSize%20DESC&resultRecordCount=15&f=json`),
    getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson'),
  ]);
  const out = { st, name, weather: [], fires: [], quakes: [] };
  if (nws.status === 'fulfilled') {
    const by = new Map();
    for (const f of nws.value.features || []) {
      const p = f.properties || {};
      if (Date.parse(p.sent) < cut) continue;
      const x = by.get(p.event) || { title: p.event, n: 0, areas: new Set(), sent: p.sent, severity: p.severity, example: p.headline };
      x.n++; (p.areaDesc || '').split(';').map((a) => a.trim()).filter(Boolean).forEach((a) => x.areas.add(a));
      if (p.sent > x.sent) { x.sent = p.sent; x.example = p.headline; }
      if (p.severity === 'Extreme') x.severity = 'Extreme';
      by.set(p.event, x);
    }
    out.weather = [...by.values()].map((x) => ({ ...x, areas: [...x.areas] })).sort((a, b) => (NWS_STATE.indexOf(a.title) - NWS_STATE.indexOf(b.title)) || b.n - a.n);
  }
  if (fires.status === 'fulfilled') out.fires = (fires.value.features || []).map((f) => {
    const a = f.attributes || {};
    return { name: (a.IncidentName || 'Wildfire') + ' fire', acres: a.IncidentSize, contained: a.PercentContained, from: a.FireDiscoveryDateTime ? new Date(a.FireDiscoveryDateTime).toISOString() : null, area: a.POOCounty ? a.POOCounty + ' County' : '' };
  });
  if (q.status === 'fulfilled') {
    const re = new RegExp(`(, ${st}$)|${name}`);
    out.quakes = (q.value.features || []).map((f) => f.properties || {}).filter((p) => p.time >= cut && p.mag >= 3.5 && re.test(p.place || ''))
      .map((p) => ({ mag: p.mag, place: p.place, time: new Date(p.time).toISOString(), tsunami: !!p.tsunami, link: p.url })).sort((a, b) => b.mag - a.mag).slice(0, 10);
  }
  out.sources = { nws: nws.status, nifc: fires.status, usgs: q.status }; out.at = new Date().toISOString();
  return out;
}

// County: every NWS alert for the whole county, county emergency messages (IPAWS), fires and nearby quakes, last 3 days
async function mlcCounty(zip) {
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,lat,lon,county_geoid&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  if (!z || !z.county_geoid) return { error: 'unknown ZIP' };
  const fips = z.county_geoid, st = z.state, lat = +z.lat, lon = +z.lon, now = Date.now(), cut = now - 3 * 864e5;
  const ts = new Date(cut).toISOString().slice(0, 19).replace('T', ' '), since = new Date(cut).toISOString();
  const [cn, nws, fires, q, ipaws] = await Promise.allSettled([
    getJSON(`${SB_REST}map_areas?select=name&kind=eq.county&geoid=eq.${fips}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }),
    getJSON(`https://api.weather.gov/alerts/active/zone/${st}C${fips.slice(2)}`),
    getJSON(`https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=${encodeURIComponent(`IncidentTypeCategory='WF' AND POOFips='${fips}' AND FireDiscoveryDateTime>=TIMESTAMP '${ts}'`)}&outFields=IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty&orderByFields=IncidentSize%20DESC&resultRecordCount=15&f=json`),
    getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson'),
    getJSON(`https://www.fema.gov/api/open/v1/IpawsArchivedAlerts?$filter=sent%20gt%20%27${since}%27%20and%20sender%20ne%20%27w-nws.webmaster@noaa.gov%27&$orderby=sent%20desc&$top=1000`, { Accept: 'application/json', 'User-Agent': ALERT_UA['User-Agent'] }, 12000),
  ]);
  const out = { zip, fips, st, county: cn.status === 'fulfilled' && cn.value[0] ? cn.value[0].name : '', warnings: [], advisories: [], emergency: [], fires: [], quakes: [] };
  if (nws.status === 'fulfilled') for (const f of nws.value.features || []) {
    const p = f.properties || {};
    const item = { title: p.event, headline: p.headline, area: p.areaDesc, severity: p.severity, sent: p.sent, expires: p.expires || p.ends, by: p.senderName,
      text: (p.description || '').slice(0, 600), instruction: (p.instruction || '').slice(0, 400), link: `https://forecast.weather.gov/MapClick.php?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}` };
    (/warning|emergency/i.test(p.event || '') ? out.warnings : out.advisories).push(item);
  }
  if (ipaws.status === 'fulfilled') {
    const SAME = '0' + fips;
    for (const a of ipaws.value.IpawsArchivedAlerts || []) {
      if (a.status !== 'Actual' || a.msgType === 'Cancel') continue;
      const i = (a.info || []).find((x) => !x.language || /^en/i.test(x.language)); if (!i) continue;
      const codes = (i.area || []).flatMap((ar) => (ar.geocode || []).filter((g) => g.valueName === 'SAME').map((g) => g.value));
      if (!codes.includes(SAME)) continue;
      out.emergency.push({ title: i.event || i.headline, headline: i.headline, area: (i.area || []).map((x) => x.areaDesc).join('; ').slice(0, 200), sent: a.sent, expires: i.expires,
        by: i.senderName || a.sender, text: (i.description || '').slice(0, 600), instruction: (i.instruction || '').slice(0, 400) });
      if (out.emergency.length >= 12) break;
    }
  }
  if (fires.status === 'fulfilled') out.fires = (fires.value.features || []).map((f) => {
    const a = f.attributes || {};
    return { name: (a.IncidentName || 'Wildfire') + ' fire', acres: a.IncidentSize, contained: a.PercentContained, from: a.FireDiscoveryDateTime ? new Date(a.FireDiscoveryDateTime).toISOString() : null };
  });
  if (q.status === 'fulfilled') out.quakes = (q.value.features || []).filter((f) => f.properties.time >= cut).map((f) => {
    const [x, y] = f.geometry.coordinates, mi = 3958.8 * Math.hypot((x - lon) * Math.PI / 180 * Math.cos(lat * Math.PI / 180), (y - lat) * Math.PI / 180);
    return { mag: f.properties.mag, place: f.properties.place, time: new Date(f.properties.time).toISOString(), tsunami: !!f.properties.tsunami, link: f.properties.url, mi: Math.round(mi) };
  }).filter((e) => e.mi <= 50).sort((a, b) => b.mag - a.mag).slice(0, 10);
  out.sources = { nws: nws.status, nifc: fires.status, usgs: q.status, ipaws: ipaws.status }; out.at = new Date().toISOString();
  return out;
}

async function mlcAlerts(request, ctx, url) {
  const cache = caches.default, key = new Request(url.toString(), { method: 'GET' });
  const hit = await cache.match(key); if (hit) return hit;
  const send = (obj, ttl) => {
    const res = new Response(JSON.stringify(obj), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } });
    ctx.waitUntil(cache.put(key, res.clone())); return res;
  };
  if (url.searchParams.get('scope') === 'global') return send(await mlcGlobal(), 600);
  if (url.searchParams.get('scope') === 'county') {
    const cz = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
    if (cz.length !== 5) return new Response('{"error":"zip"}', { status: 400, headers: { 'content-type': 'application/json' } });
    return send(await mlcCounty(cz), 300);
  }
  if (url.searchParams.get('scope') === 'state') return send(await mlcState((url.searchParams.get('st') || '').toUpperCase().slice(0, 2)), 600);

  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return new Response('{"error":"zip"}', { status: 400, headers: { 'content-type': 'application/json' } });
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,lat,lon,county_geoid&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  if (!z) return send({ error: 'unknown ZIP' }, 3600);
  const lat = Number(z.lat).toFixed(4), lon = Number(z.lon).toFixed(4), county = z.county_geoid || '', st = county.slice(0, 2);
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const [nws, fires, ipaws] = await Promise.allSettled([
    getJSON(`https://api.weather.gov/alerts/active?point=${lat},${lon}`),
    getJSON(`https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=IncidentTypeCategory%3D%27WF%27&geometry=${lon}%2C${lat}&geometryType=esriGeometryPoint&inSR=4326&distance=100&units=esriSRUnit_StatuteMile&outFields=IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty,POOState&returnGeometry=true&outSR=4326&f=json`),
    getJSON(`https://www.fema.gov/api/open/v1/IpawsArchivedAlerts?$filter=sent%20gt%20%27${since}%27%20and%20sender%20ne%20%27w-nws.webmaster@noaa.gov%27&$orderby=sent%20desc&$top=1000`, { Accept: 'application/json', 'User-Agent': ALERT_UA['User-Agent'] }, 12000),
  ]);
  const out = { advisories: [], county: [], city: [], weather: [], crime: [], fire: [] };
  if (nws.status === 'fulfilled') for (const f of nws.value.features || []) {
    const p = f.properties || {};
    const item = { title: p.event, headline: p.headline, area: p.areaDesc, severity: p.severity, sent: p.sent, expires: p.expires || p.ends,
      by: p.senderName, text: (p.description || '').slice(0, 600), instruction: (p.instruction || '').slice(0, 400), link: `https://forecast.weather.gov/MapClick.php?lat=${lat}&lon=${lon}` };
    if (/red flag|fire/i.test(p.event || '')) out.fire.push(item);
    else if (/advisory|statement|outlook|air quality/i.test(p.event || '') || p.severity === 'Minor') out.advisories.push(item);
    else out.weather.push(item);
  }
  if (fires.status === 'fulfilled') for (const f of fires.value.features || []) {
    const a = f.attributes || {}, g = f.geometry || {};
    const mi = g.y != null ? Math.round(3958.8 * Math.hypot((g.x - lon) * Math.PI / 180 * Math.cos(lat * Math.PI / 180), (g.y - lat) * Math.PI / 180)) : null;
    out.fire.push({ title: (a.IncidentName || 'Wildfire') + ' fire', headline: [a.IncidentSize != null ? Math.round(a.IncidentSize).toLocaleString('en-US') + ' acres' : '', a.PercentContained != null ? a.PercentContained + '% contained' : '', mi != null ? mi + ' miles away' : ''].filter(Boolean).join(' · '),
      area: [a.POOCounty, a.POOState && a.POOState.replace(/^US-/, '')].filter(Boolean).join(', '), sent: a.FireDiscoveryDateTime ? new Date(a.FireDiscoveryDateTime).toISOString() : null, by: 'National Interagency Fire Center', mi });
  }
  if (ipaws.status === 'fulfilled') {
    const SAME = '0' + county, STATEWIDE = '0' + st + '000';
    for (const a of ipaws.value.IpawsArchivedAlerts || []) {
      if (a.status !== 'Actual' || a.msgType === 'Cancel') continue;
      for (const i of a.info || []) {
        if (i.language && !/^en/i.test(i.language)) continue;
        const codes = (i.area || []).flatMap((ar) => (ar.geocode || []).filter((g) => g.valueName === 'SAME').map((g) => g.value));
        const here = codes.includes(SAME), state = codes.includes(STATEWIDE);
        if (!here && !state) continue;
        const code = ((i.eventCode || []).find((c) => c.valueName === 'SAME') || {}).value || '';
        if (i.expires && Date.parse(i.expires) < Date.now() - 864e5) continue;
        const item = { title: i.event || i.headline, headline: i.headline, area: (i.area || []).map((x) => x.areaDesc).join('; ').slice(0, 200), sent: a.sent, expires: i.expires,
          by: i.senderName || a.sender, text: (i.description || '').slice(0, 600), instruction: (i.instruction || '').slice(0, 400), statewide: !here };
        if (CRIME.has(code) || /amber|abduct|police|law enforcement|shooter|suspect|missing/i.test(i.event + ' ' + i.headline)) out.crime.push(item);
        else if (FIRE_CODES.has(code) || /fire|evacuat.*fire/i.test(i.event || '')) out.fire.push(item);
        else if (!here) continue;
        else if (/city|town|village|police department|\bpd\b|borough/i.test(item.by || '')) out.city.push(item);
        else out.county.push(item);
        break;
      }
    }
  }
  const seen = new Set();
  for (const k of Object.keys(out)) out[k] = out[k].filter((x) => { const h = k + (x.headline || x.title) + (x.sent || ''); if (seen.has(h)) return false; seen.add(h); return true; }).slice(0, 12);
  out.fire.sort((a, b) => (a.mi ?? -1) - (b.mi ?? -1));
  return send({ zip, place: z.name, state: z.state, county, alerts: out,
    sources: { nws: nws.status, fires: fires.status, ipaws: ipaws.status }, at: new Date().toISOString() }, 300);
}

// Weather for the portal: NWS forecast for a ZIP's centre (cached 20 min at the edge).
async function mlcWeather(request, ctx, url) {
  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  const jres = (o, s = 200, ttl = 0) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': ttl ? `public, max-age=${ttl}` : 'no-store' } });
  if (zip.length !== 5) return jres({ error: 'zip' }, 400);
  const cache = caches.default, key = new Request(`${url.origin}/api/mlc-wx?zip=${zip}`, { method: 'GET' });
  const hit = await cache.match(key); if (hit) return hit;
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,lat,lon&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  if (!z) return jres({ error: 'unknown ZIP' }, 404);
  const pt = await getJSON(`https://api.weather.gov/points/${(+z.lat).toFixed(4)},${(+z.lon).toFixed(4)}`);
  const P = pt.properties || {};
  const [fc, hr] = await Promise.allSettled([getJSON(P.forecast), getJSON(P.forecastHourly)]);
  const days = fc.status === 'fulfilled' ? (fc.value.properties.periods || []).slice(0, 10).map((p) => ({ name: p.name, temp: p.temperature, unit: p.temperatureUnit, day: p.isDaytime,
    short: p.shortForecast, pop: p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value, wind: [p.windSpeed, p.windDirection].filter(Boolean).join(' '), detail: p.detailedForecast })) : [];
  const hourly = hr.status === 'fulfilled' ? (hr.value.properties.periods || []).slice(0, 12).map((p) => ({ t: p.startTime, temp: p.temperature, short: p.shortForecast,
    pop: p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value, wind: p.windSpeed, day: p.isDaytime })) : [];
  const out = { zip, place: z.name, state: z.state, lat: z.lat, lon: z.lon, tz: P.timeZone || null, days, hourly, at: new Date().toISOString() };
  const res = jres(out, 200, 1200);
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// The portal page (ZIP portals, claimed pages at /@name and name.mylocalcircle.us).
async function portalPage(request, env) {
  const url = new URL(request.url);
  let res = await env.ASSETS.fetch(new Request(new URL('/assets/mlc/portal', url), request));
  if (res.status >= 300 && res.status < 400 && res.headers.get('location')) res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('location'), url), request));
  const html = (await res.text()).replace(/__MLC_VER__/g, MLC_VER);
  return new Response(html, { status: res.ok ? 200 : res.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
    'x-robots-tag': MIRROR_IS_PUBLIC ? 'all' : 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN' } });
}

// San Jose police calls for service (city open data, block-level addresses). Latest published day, cached 1 hour.
const SJ_CKAN = 'https://data.sanjoseca.gov/api/3/action/';
// ---------- Traffic closures near a ZIP (California: Caltrans lane-closure system, free open data) ----------
const CA_DIST = { '001': 4, '003': 10, '005': 10, '007': 3, '009': 10, '011': 3, '013': 4, '015': 1, '017': 3, '019': 6, '021': 3, '023': 1, '025': 11, '027': 9, '029': 6, '031': 6,
  '033': 1, '035': 2, '037': 7, '039': 6, '041': 4, '043': 10, '045': 1, '047': 10, '049': 2, '051': 9, '053': 5, '055': 4, '057': 3, '059': 12, '061': 3, '063': 2, '065': 8,
  '067': 3, '069': 5, '071': 8, '073': 11, '075': 4, '077': 10, '079': 5, '081': 4, '083': 5, '085': 4, '087': 5, '089': 2, '091': 3, '093': 2, '095': 4, '097': 4, '099': 10,
  '101': 3, '103': 2, '105': 2, '107': 6, '109': 10, '111': 7, '113': 3, '115': 3 };
function milesApart(a, b, c, d) { const R = 3958.8, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
async function mlcTraffic(request, ctx, url) {
  const jres = (o, ttl) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } });
  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return new Response('{"error":"zip"}', { status: 400, headers: { 'content-type': 'application/json' } });
  const cache = caches.default, key = new Request(`${url.origin}/api/mlc-traffic?zip=${zip}`, { method: 'GET' });
  const hit = await cache.match(key); if (hit) return hit;
  const send = (o, ttl) => { const res = jres(o, ttl); ctx.waitUntil(cache.put(key, res.clone())); return res; };
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,lat,lon,county_geoid&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  if (!z) return send({ error: 'unknown ZIP' }, 3600);
  const cty = String(z.county_geoid || '');
  if (!cty.startsWith('06') || !CA_DIST[cty.slice(2)]) return send({ supported: false, place: z.name, state: z.state }, 86400);
  const dd = String(CA_DIST[cty.slice(2)]).padStart(2, '0'), lat = +z.lat, lon = +z.lon, R = 15, now = Date.now() / 1000, soon = now + 48 * 3600, back = now - 24 * 3600;   // Dec 21: past 24 h and next 48 h
  const r = await fetch(`https://cwwp2.dot.ca.gov/data/d${+dd}/lcs/lcsStatusD${dd}.json`, { headers: ALERT_UA, signal: AbortSignal.timeout(20000), cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) throw new Error('caltrans ' + r.status);
  const j = await r.json(), out = [];
  for (const row of j.data || []) {
    const L = row.lcs || {}, b = (L.location || {}).begin || {}, e = (L.location || {}).end || {}, c = L.closure || {}, ts = c.closureTimestamp || {};
    const bl = +b.beginLatitude, bo = +b.beginLongitude; if (!isFinite(bl) || !isFinite(bo) || !bl) continue;
    const mi = milesApart(lat, lon, bl, bo); if (mi > R) continue;
    if ((c.code1022 || {}).isCode1022 === 'true' || (c.code1098 || {}).isCode1098 === 'true') continue;   // cancelled or already reopened
    const st = +ts.closureStartEpoch || 0, en = ts.isClosureEndIndefinite === 'true' ? 0 : (+ts.closureEndEpoch || 0);
    const onNow = (c.code1097 || {}).isCode1097 === 'true' || (st <= now && (!en || en >= now));
    if (en && en < back) continue;                                   // ended more than a day ago
    const ended = !!(en && en < now && !onNow);
    if (!onNow && st > soon) continue;
    const route = (b.beginRoute || '').replace(/^([A-Z]+)-?/, '$1-') + (b.beginRouteSuffix && b.beginRouteSuffix !== 'Not Applicable' ? '' : '');
    out.push({
      route: b.beginRoute || '', dir: b.beginDirection || (L.location || {}).travelFlowDirection || '', type: c.typeOfClosure || '', work: c.typeOfWork || '',
      lanes: c.lanesClosed && c.totalExistingLanes ? `${c.lanesClosed} of ${c.totalExistingLanes} lanes` : '', facility: c.facility || '',
      from: b.beginLocationName || b.beginFreeFormDescription || '', to: e.endLocationName || e.endFreeFormDescription || '', near: b.beginNearbyPlace || '', county: b.beginCounty || '',
      start: st ? new Date(st * 1000).toISOString() : null, end: en ? new Date(en * 1000).toISOString() : null, open_ended: ts.isClosureEndIndefinite === 'true',
      delay: /^\d+$/.test(c.estimatedDelay || '') && c.estimatedDelay !== '0' ? c.estimatedDelay : '', now: onNow, ended, mi: Math.round(mi * 10) / 10, lat: Math.round(bl * 1e5) / 1e5, lon: Math.round(bo * 1e5) / 1e5,
    });
  }
  const rank = (x) => (x.now ? 0 : x.ended ? 2 : 1) * 10 + (/full/i.test(x.type) ? 0 : 1);
  out.sort((a, b) => rank(a) - rank(b) || a.mi - b.mi);
  return send({ supported: true, place: z.name, state: z.state, district: +dd, radius: R, total: out.filter((x) => !x.ended).length, active: out.filter((x) => x.now).length, ended: out.filter((x) => x.ended).length, hours: { back: 24, ahead: 48 }, full: out.filter((x) => /full/i.test(x.type)).length,
    closures: out.slice(0, 60), source: `https://cwwp2.dot.ca.gov/documentation/lcs/lcs.htm`, at: new Date().toISOString() }, 600);
}

// Hike route (Dec 22): the walking route through the clicked points, kept to paths and trails (OSRM's foot profile on
// OpenStreetMap, run by FOSSGIS), with its elevation (Open-Meteo) and the numbers a hiker wants.
async function mlcHikeRoute(request, ctx, url) {
  const cache = caches.default, key = new Request(url.toString(), { method: 'GET' });
  const hit = await cache.match(key); if (hit) return hit;
  const pts = String(url.searchParams.get('pts') || '').split(';').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90);
  const bad = (m, st = 400) => new Response(JSON.stringify({ error: m }), { status: st, headers: { 'content-type': 'application/json' } });
  if (pts.length < 2 || pts.length > 25) return bad('2 to 25 points');
  const r = await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/driving/' + pts.map((p) => p[0].toFixed(6) + ',' + p[1].toFixed(6)).join(';') + '?overview=full&geometries=geojson&steps=true&continue_straight=false',
    { headers: { 'User-Agent': 'mylocalcircle.us hike planner' }, signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.code !== 'Ok' || !j.routes || !j.routes[0]) return bad(j.message || 'No walking route found between those points', 422);
  const rt = j.routes[0], line = rt.geometry.coordinates;
  const hav = (a, b) => { const R = 6371008.8, la1 = a[1] * Math.PI / 180, la2 = b[1] * Math.PI / 180, dl = la2 - la1, dn = (b[0] - a[0]) * Math.PI / 180; const h = Math.sin(dl / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const cum = [0]; for (let k = 1; k < line.length; k++) cum.push(cum[k - 1] + hav(line[k - 1], line[k]));
  const total = cum[cum.length - 1] || rt.distance;
  // up to 100 evenly spaced samples for the elevation profile
  const N = Math.min(100, Math.max(2, Math.round(total / 40))), samp = [];
  for (let k = 0, s2 = 0; k < N; k++) {
    const d = total * k / (N - 1); while (s2 < cum.length - 2 && cum[s2 + 1] < d) s2++;
    const seg = cum[s2 + 1] - cum[s2] || 1, f = Math.min(1, Math.max(0, (d - cum[s2]) / seg)), a = line[s2], b = line[s2 + 1] || a;
    samp.push({ d, lon: a[0] + (b[0] - a[0]) * f, lat: a[1] + (b[1] - a[1]) * f });
  }
  let elev = [];
  try {
    const e = await fetch('https://api.open-meteo.com/v1/elevation?latitude=' + samp.map((p) => p.lat.toFixed(5)).join(',') + '&longitude=' + samp.map((p) => p.lon.toFixed(5)).join(','), { signal: AbortSignal.timeout(10000) }).then((x) => x.json());
    elev = e.elevation || [];
  } catch (e) { elev = []; }
  let gain = 0, loss = 0, lo = Infinity, hi = -Infinity, last = null;
  elev.forEach((m) => { if (!isFinite(m)) return; lo = Math.min(lo, m); hi = Math.max(hi, m); if (last == null) { last = m; return; } const dd = m - last; if (Math.abs(dd) >= 3) { if (dd > 0) gain += dd; else loss -= dd; last = m; } });
  const mi = total / 1609.344, gainFt = gain * 3.28084;
  const hours = mi / 2.5 + gainFt / 2000;                                   // a steady hiking pace, plus an hour per 2,000 ft of climb
  const score = Math.sqrt(gainFt * 2 * mi), level = score < 50 ? 'Easy' : score < 100 ? 'Moderate' : score < 150 ? 'Moderately strenuous' : score < 200 ? 'Strenuous' : 'Very strenuous';
  const names = []; const byName = {};
  (rt.legs || []).forEach((lg) => (lg.steps || []).forEach((st) => { const n = (st.name || '').trim(); if (!n) return; if (!(n in byName)) { byName[n] = 0; names.push(n); } byName[n] += st.distance; }));
  const off = (j.waypoints || []).map((w) => Math.round(w.distance || 0));
  const body = {
    miles: Math.round(mi * 100) / 100, km: Math.round(total / 10) / 100, hours: Math.round(hours * 10) / 10,
    gain_ft: Math.round(gainFt), loss_ft: Math.round(loss * 3.28084), low_ft: isFinite(lo) ? Math.round(lo * 3.28084) : null, high_ft: isFinite(hi) ? Math.round(hi * 3.28084) : null,
    level, score: Math.round(score), loop: hav(pts[0], pts[pts.length - 1]) < 150,
    trails: names.map((n) => ({ name: n, mi: Math.round(byName[n] / 1609.344 * 100) / 100 })).filter((t) => t.mi >= 0.05).slice(0, 12),
    profile: samp.map((p, k) => [Math.round(p.d / 1609.344 * 100) / 100, isFinite(elev[k]) ? Math.round(elev[k] * 3.28084) : null]),
    snap_m: off, line, start: line[0], end: line[line.length - 1],
    credit: 'Route: OSRM on OpenStreetMap (FOSSGIS). Elevation: Open-Meteo.'
  };
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=86400' } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// Local video (Dec 21): the newest clips from the area's TV newsrooms, read from each YouTube channel's public feed
// (no key, no scraping of pages beyond finding a channel's id once). Embedded on the portal with YouTube's own player.
const VID_MARKETS = {
  bay: { name: 'Bay Area', counties: ['06001', '06013', '06041', '06055', '06075', '06081', '06085', '06087', '06095', '06097'],
    channels: [
      { name: 'KTVU FOX 2', h: ['@KTVU', '@ktvufox2'] },
      { name: 'ABC7 News Bay Area', id: 'UCYUbNjkuE4lsr2v1Id2O1oA' },
      { name: 'NBC Bay Area', h: ['@nbcbayarea', '@NBCBayArea'] },
      { name: 'KRON4', h: ['@KRON4News', '@kron4', 'user/KRONNEWS', 'c/KRON4News'] },
      { name: 'CBS News Bay Area', h: ['@CBSSanFrancisco', 'user/CBSSanFrancisco', '@cbsnewsbayarea'] },
      { name: 'KQED', h: ['@KQED', '@KQEDNews'] },
    ] },
};
// Dec 21: national newsrooms too, for everyone (local ones first in the strip; a USA tab shows these alone)
const VID_USA = { name: 'USA', channels: [
  { name: 'PBS NewsHour', h: ['@PBSNewsHour'] }, { name: 'Associated Press', h: ['@AssociatedPress'] }, { name: 'NBC News', h: ['@NBCNews'] },
  { name: 'ABC News', h: ['@ABCNews'] }, { name: 'CBS News', h: ['@CBSNews'] }, { name: 'Reuters', h: ['@Reuters'] }, { name: 'NPR', h: ['@NPR'] },
  { name: 'Scripps News', h: ['@ScrippsNews'] }, { name: 'FOX Weather', h: ['@foxweather'] } ] };
async function ytChannelId(ch, ctx) {
  if (ch.id) return ch.id;
  const cache = caches.default;
  for (const h of ch.h || []) {
    const key = new Request('https://mylocalcircle.us/__yt-id/' + encodeURIComponent(h));
    const hit = await cache.match(key); if (hit) { const v = await hit.text(); if (v) return v; continue; }
    let id = '';
    try {
      const r = await fetch('https://www.youtube.com/' + h, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mylocalcircle.us/1.0)', 'Accept-Language': 'en-US' }, signal: AbortSignal.timeout(8000) });
      const x = r.ok ? await r.text() : '';
      id = ((x.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || x.match(/"externalId":"(UC[\w-]{22})"/) || [])[1]) || '';
    } catch (e) { id = ''; }
    ctx.waitUntil(cache.put(key, new Response(id, { headers: { 'cache-control': `public, max-age=${id ? 604800 : 3600}` } })));
    if (id) return id;
  }
  return '';
}
async function ytFeed(ch, ctx) {
  const id = await ytChannelId(ch, ctx); if (!id) return { name: ch.name, ok: false, why: 'no channel id', items: [] };
  // YouTube sometimes answers 503 to cloud servers: try twice, and keep the last good copy for 12 hours to fall back on
  const good = new Request('https://mylocalcircle.us/__yt-feed/' + id);
  try {
    let r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + id, { signal: AbortSignal.timeout(8000), cf: { cacheTtl: 900 } });
    if (!r.ok) { await new Promise((ok) => setTimeout(ok, 500)); r = await fetch('https://www.youtube.com/feeds/videos.xml?playlist_id=UU' + id.slice(2), { signal: AbortSignal.timeout(8000), cf: { cacheTtl: 900 } }); }   // the uploads playlist feed
    if (!r.ok) { await new Promise((ok) => setTimeout(ok, 700)); r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + id + '&r=1', { signal: AbortSignal.timeout(8000) }); }
    let x = r.ok ? await r.text() : '';
    if (r.ok && x.includes('<entry>')) ctx.waitUntil(caches.default.put(good, new Response(x, { headers: { 'cache-control': 'public, max-age=43200' } })));
    else { const old = await caches.default.match(good); if (old) { x = await old.text(); r = { ok: true, status: 200, stale: true }; } }
    const dec = (t) => String(t || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
    const items = [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
      const e = m[1], vid = (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
      return vid ? { id: vid, title: dec((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1]), at: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || null,
        views: +((e.match(/<media:statistics views="(\d+)"/) || [])[1] || 0), short: /\/shorts\//.test((e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || ''), by: ch.name, channel: id } : null;
    }).filter(Boolean);
    return { name: ch.name, ok: r.ok, why: r.ok ? '' : 'feed ' + r.status, id, items };
  } catch (e) { return { name: ch.name, ok: false, why: String(e && e.message || e), id, items: [] }; }
}
async function mlcVideo(request, ctx, url) {
  const cache = caches.default, key = new Request(url.toString(), { method: 'GET' });
  const dbg = url.searchParams.get('debug') === '1';
  if (!dbg) { const hit = await cache.match(key); if (hit) return hit; }
  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return new Response('{"error":"zip"}', { status: 400, headers: { 'content-type': 'application/json' } });
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,county_geoid&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0] || {};
  const mk = Object.values(VID_MARKETS).find((m) => m.counties.includes(z.county_geoid)) || null;
  const chans = (mk ? mk.channels.map((c) => ({ ...c, scope: 'local' })) : []).concat(VID_USA.channels.map((c) => ({ ...c, scope: 'usa' })));
  const use = mk || VID_USA, feeds = await Promise.all(chans.map((c) => ytFeed(c, ctx).then((f) => { f.items.forEach((i) => { i.scope = c.scope; }); return f; })));
  const town = String(z.name || '').replace(/,.*$/, ''), townRe = town ? new RegExp('\\b' + town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i') : null;
  const cut = Date.now() - 4 * 864e5;
  let items = [].concat(...feeds.map((f) => f.items)).filter((i) => !i.at || Date.parse(i.at) > cut);
  items.forEach((i) => { i.here = !!(townRe && townRe.test(i.title)); });
  // the town's own stories first, then the newest; no more than 3 in a row from one station
  items.sort((a, b) => (b.here - a.here) || ((a.scope === 'local' ? 0 : 1) - (b.scope === 'local' ? 0 : 1)) || (b.at || '').localeCompare(a.at || ''));
  // Dec 21: no duplicates. The same clip twice, the same story from two stations (most of the same key words),
  // and the shows that repeat every day (forecasts, full newscasts, live streams) once each.
  const STOP = new Set('the a an and or of in on at to for from with by as is are was were be after before over into about this that its it his her their new news bay area live watch video update says say said'.split(' '));
  const stem = (w) => w.replace(/(ings?|ed|es|s)$/, '').replace(/e$/, '');            // saving / saves / saved -> sav
  const words = (t) => new Set(String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOP.has(w)).map(stem));
  const same = (a, b) => { let n = 0; a.forEach((w) => { if (b.has(w)) n++; }); return n >= 4 || (n >= 3 && n / Math.min(a.size, b.size) >= 0.34); };
  const SHOW = /forecast|first alert|weather (update|outlook)|full (newscast|broadcast|episode)|news at \d|newscast|morning edition|evening edition|headlines for|top stories|live:|livestream|live stream|\d{1,2}\s?(am|pm)\b/i;
  const out = [], per = {}, seenIds = new Set(), seenShow = new Set(), kept = [];
  for (const i of items) {
    if (seenIds.has(i.id)) continue;
    const m = i.title.match(SHOW), showKey = m ? i.by + '|' + m[0].toLowerCase().replace(/\d.*/, '#') : '';
    if (showKey && seenShow.has(showKey)) continue;
    const w = words(i.title);
    if (kept.some((k) => same(w, k))) continue;
    per[i.by] = (per[i.by] || 0) + 1;
    seenIds.add(i.id); if (showKey) seenShow.add(showKey); kept.push(w); out.push(i);
    if (out.length >= 120) break;     // Dec 21: every clip from the last 4 days (the strip scrolls)
  }
  const body = { zip, place: town, state: z.state || '', market: use.name, local: !!mk, items: out, stations: feeds.map((f) => ({ name: f.name, ok: f.ok, n: f.items.length, ...(dbg ? { why: f.why, id: f.id } : {}) })), at: new Date().toISOString() };
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=900' } });
  if (!dbg) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// Flooding near a ZIP (Dec 20): NWS flood watches/warnings/advisories for the point, plus river and creek gauges
// within ~25 miles from the NOAA National Water Prediction Service, with their flood category.
async function mlcFlood(request, ctx, url) {
  const cache = caches.default, key = new Request(url.toString(), { method: 'GET' });
  const hit = await cache.match(key); if (hit) return hit;
  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return new Response('{"error":"zip"}', { status: 400, headers: { 'content-type': 'application/json' } });
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,lat,lon&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  const send = (obj, ttl) => { const res = new Response(JSON.stringify(obj), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } }); ctx.waitUntil(cache.put(key, res.clone())); return res; };
  if (!z) return send({ error: 'unknown ZIP' }, 3600);
  const lat = +z.lat, lon = +z.lon, dLat = 0.36, dLon = 0.36 / Math.cos(lat * Math.PI / 180);
  const mi = (a, b) => Math.round(3958.8 * Math.hypot((b - lon) * Math.PI / 180 * Math.cos(lat * Math.PI / 180), (a - lat) * Math.PI / 180) * 10) / 10;
  const [nws, gg] = await Promise.allSettled([
    getJSON(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`),
    getJSON(`https://api.water.noaa.gov/nwps/v1/gauges?bbox.xmin=${(lon - dLon).toFixed(3)}&bbox.ymin=${(lat - dLat).toFixed(3)}&bbox.xmax=${(lon + dLon).toFixed(3)}&bbox.ymax=${(lat + dLat).toFixed(3)}&srid=EPSG_4326`, { Accept: 'application/json', 'User-Agent': ALERT_UA['User-Agent'] }),
  ]);
  const alerts = nws.status === 'fulfilled' ? (nws.value.features || []).map((f) => f.properties || {})
    .filter((p) => /flood|hydrologic|high surf|storm surge|tsunami/i.test(p.event || ''))
    .filter((p) => { const on = Date.parse(p.onset || p.effective || p.sent || 0), off = Date.parse(p.ends || p.expires || 0); return (!on || on <= Date.now() + 48 * 36e5) && (!off || off >= Date.now() - 24 * 36e5); })
    .map((p) => ({ title: p.event, headline: p.headline, area: p.areaDesc, severity: p.severity, sent: p.sent, expires: p.expires || p.ends, by: p.senderName,
      text: (p.description || '').slice(0, 700), instruction: (p.instruction || '').slice(0, 400) })) : [];
  const RANK = { major: 4, moderate: 3, minor: 2, action: 1 };
  const gauges = gg.status === 'fulfilled' ? (gg.value.gauges || []).map((g) => {
    const o = (g.status && g.status.observed) || {}, fc = (g.status && g.status.forecast) || {};
    const cat = String(o.floodCategory || '').toLowerCase(), fcat = String(fc.floodCategory || '').toLowerCase();
    return { id: g.lid, name: g.name, lat: g.latitude, lon: g.longitude, mi: mi(g.latitude, g.longitude), stage: o.primary, unit: o.primaryUnit, at: o.validTime,
      now: RANK[cat] ? cat : '', next: RANK[fcat] ? fcat : '', link: `https://water.noaa.gov/gauges/${String(g.lid || '').toLowerCase()}` };
  }).filter((g) => g.mi <= 25 && g.id && !(g.stage <= -900)).sort((a, b) => (RANK[b.now] || 0) - (RANK[a.now] || 0) || (RANK[b.next] || 0) - (RANK[a.next] || 0) || a.mi - b.mi).slice(0, 12) : [];
  const flooding = gauges.filter((g) => RANK[g.now] >= 2).length, rising = gauges.filter((g) => !(RANK[g.now] >= 2) && RANK[g.next] >= 2).length;
  return send({ zip, place: z.name, state: z.state, alerts, gauges, flooding, rising,
    warn: alerts.filter((a) => /warning/i.test(a.title)).length, sources: { nws: nws.status, gauges: gg.status }, at: new Date().toISOString() }, 600);
}

// DUI / sobriety checkpoints (Dec 20): police announce them to local news; we read Google News' public RSS search
// for the town and county over the last 10 days. Links go to the publishers.
// DUI checkpoints (Dec 21): upcoming ones and recent results. Police announce checkpoints a day or a few ahead,
// through local news. Sources, all public: the site's local-news feed for the ZIP; GDELT's worldwide news index
// (one nationwide search, kept for an hour, then matched to the town or county); and Bing News search for the town
// and county. Each story is sorted into "coming up" (with its date, when the headline or summary gives one) or "results".
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function duiWhen(text, pubIso) {
  const t = String(text || '').toLowerCase(), pub = pubIso ? new Date(pubIso) : new Date();
  const day0 = new Date(Date.UTC(pub.getUTCFullYear(), pub.getUTCMonth(), pub.getUTCDate()));
  let m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (m) {
    const mo = MONTHS.indexOf(m[1].slice(0, 3)); let d = new Date(Date.UTC(pub.getUTCFullYear(), mo, +m[2]));
    if (d < day0 - 200 * 864e5) d = new Date(Date.UTC(pub.getUTCFullYear() + 1, mo, +m[2]));
    return d;
  }
  if (/\btonight\b|\btoday\b/.test(t)) return day0;
  if (/\btomorrow\b/.test(t)) return new Date(+day0 + 864e5);
  m = t.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (m) { const want = WEEKDAYS.indexOf(m[1]); let add = (want - day0.getUTCDay() + 7) % 7; return new Date(+day0 + add * 864e5); }
  if (/\bthis weekend\b/.test(t)) { const add = (6 - day0.getUTCDay() + 7) % 7; return new Date(+day0 + add * 864e5); }
  return null;
}
async function duiGdelt(ctx) {
  const key = new Request('https://mylocalcircle.us/__dui-gdelt-v1');
  const hit = await caches.default.match(key); if (hit) return hit.json();
  const q = '("DUI checkpoint" OR "sobriety checkpoint" OR "DUI/driver\'s license checkpoint") sourcecountry:US sourcelang:english';
  const r = await fetch('https://api.gdeltproject.org/api/v2/doc/doc?' + new URLSearchParams({ query: q, mode: 'artlist', format: 'json', maxrecords: '250', timespan: '10d', sort: 'datedesc' }), { headers: { 'User-Agent': 'mylocalcircle.us local news' }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error('gdelt ' + r.status);
  const j = await r.json().catch(() => ({}));
  const gd = (s) => { const m = String(s || '').match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/); return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : null; };
  const list = (j.articles || []).map((a) => ({ title: String(a.title || '').replace(/\s+/g, ' ').trim(), link: a.url || '', source: a.domain || '', at: gd(a.seendate) }));
  ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify(list), { headers: { 'cache-control': 'public, max-age=3600', 'content-type': 'application/json' } })));
  return list;
}
async function duiBing(place, state) {
  const q = `"${place}" ${state} (DUI checkpoint OR sobriety checkpoint)`;
  const r = await fetch('https://www.bing.com/news/search?' + new URLSearchParams({ q, format: 'rss', qft: 'interval="8"' }), { headers: { 'User-Agent': 'mylocalcircle.us local news' }, signal: AbortSignal.timeout(8000), cf: { cacheTtl: 1800 } });
  if (!r.ok) throw new Error('bing ' + r.status);
  const x = await r.text(), dec = (t) => String(t || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const g = (tag) => dec((m[1].match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1]);
    let link = g('link'); const u = (link.match(/[?&]url=([^&]+)/) || [])[1]; if (u) { try { link = decodeURIComponent(u); } catch (e) { /* keep */ } }
    return { title: g('title'), link, source: g('News:Source') || g('news:source') || '', at: g('pubDate') ? new Date(g('pubDate')).toISOString() : null, about: g('description').replace(/<[^>]+>/g, ' ').slice(0, 400) };
  });
}
async function mlcDui(request, ctx, url) {
  const cache = caches.default, key = new Request(url.toString(), { method: 'GET' });
  const dbg = url.searchParams.get('debug') === '1';
  if (!dbg) { const hit = await cache.match(key); if (hit) return hit; }
  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return new Response('{"error":"zip"}', { status: 400, headers: { 'content-type': 'application/json' } });
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,county_geoid&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  const send = (obj, ttl) => { const res = new Response(JSON.stringify(obj), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } }); if (!dbg) ctx.waitUntil(cache.put(key, res.clone())); return res; };
  if (!z) return send({ error: 'unknown ZIP' }, 3600);
  let county = '';
  if (z.county_geoid) { try { county = ((await getJSON(`${SB_REST}map_areas?select=name&kind=eq.county&geoid=eq.${z.county_geoid}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0] || {}).name || ''; } catch (e) { /* town only */ } }
  const town = String(z.name || '').replace(/,.*$/, ''), cty = county.replace(/\s+(County|Parish|Borough)$/i, '');
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // the town, its county and every other town in that county (so Glendale counts for Los Angeles County)
  let towns = [];
  if (z.county_geoid) { try { towns = (await getJSON(`${SB_REST}map_areas?select=name&kind=eq.zcta&county_geoid=eq.${z.county_geoid}&limit=400`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB })).map((r) => String(r.name || '').replace(/,.*$/, '')); } catch (e) { towns = []; } }
  const names = [...new Set([town, cty].concat(towns).filter((n) => n && n.length > 2))].sort((a, b) => b.length - a.length);
  const placeRe = new RegExp('\\b(' + names.map(esc).join('|') + ')\\b', 'i');
  const isDui = (t) => /checkpoint/i.test(t) && /dui|dwi|sobriety|impaired|driver.?s license|drunk/i.test(t);
  const [loc, gd, b1, b2] = await Promise.allSettled([
    getJSON(`${FN_BASE}local-news?zip=${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }, 12000).then((n) => (n.articles || []).map((a) => ({ title: String(a.title || ''), source: a.source || '', link: a.link || '', at: a.published || null }))),
    duiGdelt(ctx),
    duiBing(town, z.state),
    county ? duiBing(county, z.state) : Promise.resolve([]),
  ]);
  const all = [].concat(...[loc, gd, b1, b2].map((r) => (r.status === 'fulfilled' ? r.value : [])))
    .filter((i) => i.title && /^https:\/\//.test(i.link) && isDui(i.title + ' ' + (i.about || '')) && placeRe.test(i.title + ' ' + (i.about || '')));
  const now = Date.now(), today = new Date(new Date(now - 8 * 36e5).toISOString().slice(0, 10) + 'T00:00:00Z');   // Pacific-ish calendar day
  // Dec 21: one story told twice (two outlets, two wordings) shows once: compare the headlines' own words,
  // leaving out the words every checkpoint story shares
  const DSTOP = new Set('the and for with from after before into that this was were are has have had his her their its at in on of to by dui dwi checkpoint checkpoints sobriety police department driver drivers license impaired motorists motorist'.split(' '));
  const dstem = (w) => w.replace(/(ings?|ed|es|s)$/, '').replace(/e$/, '');
  const dwords = (t) => new Set(String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 2 && !DSTOP.has(w)).map(dstem));
  const dsame = (x, y) => { let n = 0; x.forEach((w) => { if (y.has(w)) n++; }); return n >= 3 || (n >= 2 && n / Math.min(x.size || 1, y.size || 1) >= 0.6); };
  const kept = [], upcoming = [], recent = [];
  for (const i of all.sort((a, b) => (b.at || '').localeCompare(a.at || ''))) {
    const w = dwords(i.title); if (kept.some((k) => dsame(w, k))) continue; kept.push(w);
    const txt = i.title + ' ' + (i.about || ''), age = i.at ? now - Date.parse(i.at) : 0;
    const result = /\barrest|\bcited|\bcitations?\b|\bresults?\b|\bnets?\b|\byield|\bscreened|\bcontacted|\bimpounded|\btowed/i.test(i.title);
    const ahead = /\bplann|\bschedul|\bhold(ing|s)?\b|\bconduct(ing|s)?\b|\bwill (hold|conduct|be|host)|\bto (hold|conduct|host)\b|\bset for\b|\bslated|\bupcoming|\bannounc|\bthis weekend\b|\btonight\b|\bplans?\b/i.test(txt);
    if (ahead && !result) {
      const d = duiWhen(txt, i.at);
      if (d && +d + 864e5 < +today) continue;                         // already happened
      if (!d && age > 4 * 864e5) continue;                            // undated and old
      if (d && +d > +today + 14 * 864e5) continue;
      upcoming.push({ ...i, when: d ? d.toISOString().slice(0, 10) : null });
    } else if (age <= 3 * 864e5) recent.push({ ...i, result });
  }
  upcoming.sort((a, b) => (a.when || '9').localeCompare(b.when || '9'));
  const body = { zip, place: town, county, upcoming: upcoming.slice(0, 8), items: recent.slice(0, 8), at: new Date().toISOString() };
  if (dbg) body.sources = { local: loc.status + (loc.reason ? ' ' + loc.reason : ''), gdelt: gd.status + (gd.reason ? ' ' + gd.reason : '') + (gd.value ? ' ' + gd.value.length : ''), bingTown: b1.status + (b1.reason ? ' ' + b1.reason : '') + (b1.value ? ' ' + b1.value.length : ''), bingCounty: b2.status + (b2.reason ? ' ' + b2.reason : '') + (b2.value ? ' ' + b2.value.length : '') };
  if (dbg) body.raw = [].concat(b1.value || [], b2.value || []).map((i) => (i.at || '').slice(0, 10) + ' | ' + i.title + ' || ' + (i.about || '').slice(0, 160));
  return send(body, 1800);
}

async function mlcPolice(request, ctx, url) {
  const jres = (o, ttl) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': ttl ? `public, max-age=${ttl}` : 'no-store' } });
  const city = (url.searchParams.get('city') || '').toLowerCase();
  if (city !== 'san-jose') return jres({ supported: false }, 86400);
  const cache = caches.default, key = new Request(`${url.origin}/api/mlc-police?city=san-jose`, { method: 'GET' });
  const hit = await cache.match(key); if (hit) return hit;
  const pkg = await getJSON(SJ_CKAN + 'package_show?id=police-calls-for-service-quarterly', { Accept: 'application/json' });
  const res = (pkg.result.resources || []).filter((r) => r.datastore_active && /Police Calls \d{4} Q\d/.test(r.name)).sort((a, b) => a.name.localeCompare(b.name));
  // the newest quarter can be empty for its first days: walk back until rows appear
  let rows = [], used = null;
  for (let i = res.length - 1; i >= 0 && i >= res.length - 2 && !rows.length; i--) {
    const d = await getJSON(SJ_CKAN + 'datastore_search?resource_id=' + res[i].id + '&limit=1500&sort=_id%20desc', { Accept: 'application/json' }, 15000);
    rows = (d.result && d.result.records) || []; used = res[i];
  }
  if (!rows.length) return jres({ supported: true, city: 'San Jose', calls: [] }, 600);
  const day = rows.reduce((m, r) => (r.OFFENSE_DATE > m ? r.OFFENSE_DATE : m), '');
  const today = rows.filter((r) => r.OFFENSE_DATE === day);
  const tidy = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\s+/g, ' ').trim();
  const where = (a) => String(a || '').replace(/\[(\d+)\]-\[(\d+)\]/, '$1–$2 block').replace(/\s+/g, ' ').trim();
  const counts = {};
  today.forEach((r) => { const t = tidy(r.CALL_TYPE); if (!/^(Vehicle Stop|Pedestrian Stop)$/.test(t)) counts[t] = (counts[t] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([type, n]) => ({ type, n }));
  const urgent = today.filter((r) => r.PRIORITY === '1' || r.PRIORITY === '2')
    .sort((a, b) => String(b.OFFENSE_TIME).localeCompare(String(a.OFFENSE_TIME))).slice(0, 25)
    .map((r) => ({ time: String(r.OFFENSE_TIME || '').slice(0, 5), type: tidy(r.CALL_TYPE), where: where(r.ADDRESS), outcome: r.FINAL_DISPO || '', priority: +r.PRIORITY }));
  const stops = today.length - Object.values(counts).reduce((a, b) => a + b, 0);
  const out = { supported: true, city: 'San Jose', day, total: today.length, stops, top, urgent, source: 'https://data.sanjoseca.gov/dataset/police-calls-for-service-quarterly', updated: used && (used.last_modified || used.metadata_modified), at: new Date().toISOString() };
  const r2 = jres(out, 3600); ctx.waitUntil(cache.put(key, r2.clone())); return r2;
}

async function relayFunction(request, url) {
  const target = FN_BASE + url.pathname.slice('/__fn/'.length) + url.search;
  const headers = new Headers(request.headers);
  headers.set('origin', 'https://' + PRIMARY);
  headers.set('referer', 'https://' + PRIMARY + '/');
  headers.delete('host'); headers.delete('cookie');
  const init = { method: request.method, headers, redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = await request.arrayBuffer();
  const res = await fetch(target, init);
  const out = new Response(res.body, res);
  out.headers.delete('access-control-allow-origin');
  return out;
}

// HTML pages on the mirror get the badge and a noindex tag.
// mylocalcircle.us is a landing page with its own name, blue look and no sign-in. The pages are
// shared with localconnect.site, so the wording and logo are swapped here and public/assets/mlc/
// (blue.css, mlc.css, mlc.js) is added; localconnect.site never loads those files.
const MLC_VER = '20261230a';
function rebrand(html) {
  return html
    .replace(/localconnect<span>\.site<\/span>/g, 'mylocalcircle<span>.us</span>')
    .replace(/localconnect<span class="vip">\.site<\/span>/g, 'mylocalcircle<span class="vip">.us</span>')
    .replace(/(assets\/)(logo-192|logo-512|favicon-64|apple-touch-icon)\.png/g, '$1mlc/$2.png')
    .replace(/yourname\.localconnect\.site/g, 'yourname.mylocalcircle.us')
    .replace(/(?<![.\w$}-])localconnect\.site/g, 'mylocalcircle.us')
    .replace(/LocalConnect/g, 'My Local Circle')
    // mylocalcircle.us headline
    .replace('Your town, your <span class="hl-mark">free</span> web page, your neighbors.', 'Your town, your <span class="hl-mark">own</span> portal, your own toys &amp; widgets.')
    .replace('<p class="hl-kicker" data-reveal style="--d:0">Free for neighbors</p>', '<p class="hl-kicker mlc-kick" data-reveal style="--d:0"><span class="mlc-live" aria-hidden="true"></span>What’s happening round the corner</p><p class="mlc-tick" id="mlc-tick" aria-live="off" hidden></p>');
}

// HTML pages on the copy: new name and look, no sign-in, noindex.
async function markMirror(res, member) {
  const out = new Response(res.body, res);
    out.headers.set('x-robots-tag', MIRROR_IS_PUBLIC && !member ? 'all' : 'noindex, nofollow');
  if (!(out.headers.get('content-type') || '').includes('text/html')) return out;
  let html = rebrand(await out.text());
  // Scripts first (before anything else on the page runs), styles last (after the site's own sheets).
  // Neighborhood Matcher (Riddhant's) reads the live project here; its own file still names the development one.
  const matcherCfg = '<script>window.MATCHER_CONFIG={url:"https://pipzvzxcfvsxyiwmqpyv.supabase.co",key:"sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN"};</script>';
  // /mypage and members' pages (name.mylocalcircle.us): signing in is allowed there.
  const memberFlag = member ? '<script>window.MLC_MEMBER=' + JSON.stringify(member) + ';document.documentElement.classList.add("mlc-member","mlc-member-' + member + '");</script>' : '';
  const first = MIRROR_FETCH_SHIM + matcherCfg + memberFlag + '<script src="/assets/mlc/mlc.js?v=' + MLC_VER + '"></script><script src="/assets/mlc/alertbar.js?v=' + MLC_VER + '"></script><script src="/assets/mlc/fresh.js?v=' + MLC_VER + '"></script>';
      const last = (MIRROR_IS_PUBLIC && !member ? '' : '<meta name="robots" content="noindex, nofollow">') +
    '<link rel="stylesheet" href="/assets/mlc/blue.css?v=' + MLC_VER + '">' +
    '<link rel="stylesheet" href="/assets/mlc/mlc.css?v=' + MLC_VER + '">';
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + first) : first + html;
  html = html.includes('</head>') ? html.replace('</head>', last + '</head>') : last + html;
  const headers = new Headers(out.headers);
  headers.delete('content-length'); headers.delete('etag'); headers.delete('content-encoding');
  headers.set('cache-control', 'no-store');
  return new Response(html, { status: out.status, statusText: out.statusText, headers });
}

function privatePage(ip) {
  const safeIp = String(ip || 'unknown').replace(/[^0-9a-fA-F:.]/g, '');
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Private</title><body style="font:18px/1.5 system-ui,sans-serif;background:#E6F3FF;color:#1D2B4F;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">' +
    '<div><p>This site is private for now.</p>' +
    '<p style="font-size:15px;color:#4A5878">Your address: <strong>' + safeIp + '</strong><br>' +
    'If this is you, add it to LOCK_TO_IPS in Cloudflare.</p></div></body>';
}

// localconnect.site (and member pages) only open for visitors in these countries, as Cloudflare
// sees them. US territories count as the US. Addresses in ADMIN_IPS always get in.
const ALLOWED_COUNTRIES = ['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM', 'IN'];

function countryPage() {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>localconnect.site</title><body style="font:18px/1.5 system-ui,sans-serif;background:#EEF3EF;color:#14284B;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">' +
    '<div><p style="font-size:22px;font-weight:700;margin:0 0 8px">localconnect.site</p>' +
    '<p style="margin:0">This site is available in the United States and India.</p></div></body></html>';
}

// IP address -> { v: 4|6, n: BigInt }, or null if not an IP.
function parseIp(ip) {
  ip = ip.trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.some((p) => p > 255)) return null;
    return { v: 4, n: parts.reduce((acc, p) => (acc << 8n) + BigInt(p), 0n) };
  }
  if (ip.includes(':')) {
    const mapped = ip.match(/^::ffff:(\d{1,3}(\.\d{1,3}){3})$/i);
    if (mapped) return parseIp(mapped[1]);
    const halves = ip.split('::');
    if (halves.length > 2) return null;
    const head = halves[0] ? halves[0].split(':') : [];
    const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    const missing = 8 - head.length - tail.length;
    if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
    const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail];
    if (groups.some((g) => !/^[0-9a-f]{1,4}$/i.test(g))) return null;
    return { v: 6, n: groups.reduce((acc, g) => (acc << 16n) + BigInt(parseInt(g, 16)), 0n) };
  }
  return null;
}

// "1.2.3.4" or "1.2.0.0/16" (or IPv6) -> matcher, or null if malformed.
function parseRule(rule) {
  const [addr, bitsText] = rule.split('/');
  const ip = parseIp(addr);
  if (!ip) return null;
  const width = ip.v === 4 ? 32 : 128;
  const bits = bitsText === undefined ? width : Number(bitsText);
  if (!Number.isInteger(bits) || bits < 0 || bits > width) return null;
  const shift = BigInt(width - bits);
  return (visitor) => visitor && visitor.v === ip.v && (visitor.n >> shift) === (ip.n >> shift);
}

export function isAllowed(visitorIp, allowedList) {
  if (String(allowedList || '').trim() === '*') return true;
  const rules = String(allowedList || '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean)
    .map(parseRule)
    .filter(Boolean);
  const visitor = parseIp(visitorIp || '');
  return rules.some((match) => match(visitor));
}

// ---------- Access log ----------
// Visits, blocked visits and sign-in events go to public.access_log in Supabase (read on the
// admin page). Needs the secret LOG_KEY in Cloudflare (Settings -> Variables and Secrets);
// without it nothing is logged and the site works as before.
const SUPABASE_URL = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN'; // public key
const STATIC_FILE = /\.(css|js|mjs|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|json|txt|xml|webmanifest)$/i;
// Events the pages may report through POST /api/access, and their outcome.
const SITE_EVENTS = { sign_in: 'ok', sign_in_failed: 'failed', sign_up: 'ok', sign_up_failed: 'failed',
  sign_out: 'ok', password_reset_requested: 'ok', password_changed: 'ok' };
const ADMIN_EVENTS = { admin_sign_in: 'ok', admin_sign_in_failed: 'failed' };

function isPageLoad(request, url) {
  if (request.method !== 'GET' || STATIC_FILE.test(url.pathname)) return false;
  // Browsers say what they're loading; scripts and bots usually don't, so count those too.
  const dest = request.headers.get('sec-fetch-dest');
  return dest ? dest === 'document' : true;
}

function geoOf(request) {
  const cf = request.cf || {};
  return { country: cf.country, region: cf.region, city: cf.city, postal: cf.postalCode,
    latitude: cf.latitude, longitude: cf.longitude, timezone: cf.timezone,
    asn: cf.asn, network: cf.asOrganization };
}

export function logAccess(env, ctx, request, event, outcome, extra = {}) {
  if (!env.LOG_KEY) return;
  const url = new URL(request.url);
  const body = {
    p_key: env.LOG_KEY, p_event: event, p_outcome: outcome || 'ok', p_email: extra.email || null,
    p_ip: request.headers.get('CF-Connecting-IP'), p_geo: geoOf(request),
    p_user_agent: request.headers.get('user-agent'), p_host: url.hostname, p_path: url.pathname,
    p_referer: request.headers.get('referer'), p_detail: extra.detail || null,
  };
  const send = (token) => fetch(SUPABASE_URL + '/rest/v1/rpc/log_access', {
    method: 'POST',
    headers: Object.assign({ apikey: SUPABASE_KEY, 'content-type': 'application/json' },
      token ? { authorization: 'Bearer ' + token } : {}),
    body: JSON.stringify(body),
  });
  // With the member's sign-in token the entry is tied to their account; if the token
  // is no longer valid, log it without one.
  const job = send(extra.token).then((res) => (res.status === 401 && extra.token ? send(null) : res))
    .catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(job);
}

// POST /api/access {event, email?, detail?}: sign-in events reported by the page.
async function accessEndpoint(request, env, ctx, allowed) {
  if (request.method !== 'POST') return new Response('Use POST', { status: 405 });
  let data = {};
  try { data = await request.json(); } catch (e) { /* empty body */ }
  const event = String(data.event || '');
  if (!Object.prototype.hasOwnProperty.call(allowed, event)) return new Response('Unknown event', { status: 400 });
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || null;
  logAccess(env, ctx, request, event, allowed[event], {
    email: typeof data.email === 'string' ? data.email.slice(0, 254) : null,
    detail: typeof data.detail === 'string' ? data.detail.slice(0, 300) : null,
    token,
  });
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}

// Admin page: mandeepsr.us shows /admin/ and is always locked to ADMIN_IPS
// (or LOCK_TO_IPS / ALLOWED_IPS), even once the main site is public.
const ADMIN_HOSTS = ['mandeepsr.us', 'www.mandeepsr.us'];
// HandyMatch: its own homepage, served from public/handymatch/.
const HANDYMATCH_HOSTS = ['handymatch.us', 'www.handymatch.us'];

// Dec 22: address report. One call finds the address (Census geocoder, OpenStreetMap as fallback) and gathers what is known
// about that exact spot: county, tract, school districts, legislative districts, FEMA flood zone, elevation and, in
// California, the CAL FIRE fire hazard zone. Free public sources only; cached a day.
async function mlcAddr(request, ctx, url) {
  const jres = (o, ttl) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': ttl ? `public, max-age=${ttl}` : 'no-store' } });
  const q = (url.searchParams.get('q') || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  if (q.length < 5) return jres({ error: 'Enter a street address' }, 0);
  const cache = caches.default, key = new Request('https://cache.mlc/addr/v3/' + encodeURIComponent(q.toLowerCase()));
  const hit = await cache.match(key); if (hit) return hit;
  const UA = { 'User-Agent': 'mylocalcircle.us address report (contact via mylocalcircle.us)' };
  const get = async (u, ms = 9000, h = UA) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(u, { headers: h, signal: c.signal }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } finally { clearTimeout(t); }
  };
  const CEN = 'https://geocoding.geo.census.gov/geocoder/geographies/';
  const tail = '&benchmark=Public_AR_Current&vintage=Current_Current&layers=all&format=json';
  let src = 'census', addr = null, lat = null, lon = null, zip = '', city = '', state = '', geo = null;
  const c1 = await get(CEN + 'onelineaddress?address=' + encodeURIComponent(q) + tail, 12000);
  const m1 = c1 && c1.result && c1.result.addressMatches && c1.result.addressMatches[0];
  if (m1) {
    addr = m1.matchedAddress; lon = m1.coordinates.x; lat = m1.coordinates.y; geo = m1.geographies || {};
    const ac = m1.addressComponents || {}; zip = ac.zip || ''; city = ac.city || ''; state = ac.state || '';
  } else {
    src = 'osm';
    const n = await get('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=us&limit=1&q=' + encodeURIComponent(q));
    const n0 = n && n[0]; if (!n0) return jres({ error: 'We couldn’t find that address. Try the full street address with city and state, or a ZIP code.' }, 0);
    lat = +n0.lat; lon = +n0.lon;
    const a = n0.address || {}; zip = (a.postcode || '').slice(0, 5); city = a.city || a.town || a.village || a.hamlet || '';
    const ST = { California: 'CA' }; const stn = a['ISO3166-2-lvl4'] ? a['ISO3166-2-lvl4'].replace('US-', '') : (ST[a.state] || a.state || '');
    const street = [a.house_number, a.road].filter(Boolean).join(' ');
    addr = street ? [street, city, [stn, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ') : n0.display_name.replace(/, United States$/, '');
    state = stn.length === 2 ? stn : '';
    const c2 = await get(CEN + 'coordinates?x=' + lon + '&y=' + lat + tail, 12000);
    geo = (c2 && c2.result && c2.result.geographies) || {};
  }
  const first = (re) => { const k = Object.keys(geo || {}).find((x) => re.test(x)); const v = k && geo[k] && geo[k][0]; return v || null; };
  const cty = first(/^Counties$/), tr = first(/^Census Tracts$/), bg = first(/^Census Block Groups$/), st = first(/^States$/);
  const place = first(/^Incorporated Places$/) || first(/^Census Designated Places$/);
  const cd = first(/Congressional Districts$/), up = first(/Legislative Districts - Upper$/), lo = first(/Legislative Districts - Lower$/);
  const usd = first(/^Unified School Districts$/), esd = first(/^Elementary School Districts$/), ssd = first(/^Secondary School Districts$/);
  if (!state && st) state = st.STUSAB || '';
  const nm = (x) => x ? (x.NAME || x.BASENAME || '').trim() : '';
  const out = {
    q, source: src, address: addr, lat, lon, zip, city: city || nm(place), state,
    county: cty ? { geoid: cty.GEOID, name: nm(cty) } : null,
    place: place ? nm(place) : '', tract: tr ? { geoid: tr.GEOID, name: nm(tr) } : null, block_group: bg ? bg.GEOID : '',
    congress: nm(cd), state_senate: nm(up), state_assembly: nm(lo),
    schools: [usd, esd, ssd].filter(Boolean).map(nm),
  };
  // the spot itself: FEMA flood zone, ground elevation, CAL FIRE hazard zone (CA)
  const pt = `geometry=${lon},${lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&returnGeometry=false&f=json`;
  const jobs = [
    get('https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query?outFields=FLD_ZONE,ZONE_SUBTY,SFHA_TF,STATIC_BFE&' + pt, 16000)
      .then((r) => r || get('https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query?outFields=FLD_ZONE,ZONE_SUBTY,SFHA_TF,STATIC_BFE&' + pt, 12000)),
    get(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`, 8000),
  ];
  if (state === 'CA') {
    jobs.push(get('https://socogis.sonomacounty.ca.gov/map/rest/services/CALFIREPublic/State_Responsibility_Area_Fire_Hazard_Severity_Zones/FeatureServer/0/query?outFields=FHSZ_Description,SRA&' + pt, 9000));
    jobs.push(get('https://socogis.sonomacounty.ca.gov/map/rest/services/CALFIREPublic/Local_Responsibility_Area_Fire_Hazard_Severity_Zones/FeatureServer/0/query?outFields=FHSZ_Description,LRA&' + pt, 9000));
  }
  const [fz, el, sra, lra] = await Promise.all(jobs);
  if (fz && fz.features) {
    const a = fz.features[0] && fz.features[0].attributes;
    out.flood = a ? { zone: a.FLD_ZONE, sub: a.ZONE_SUBTY || '', sfha: a.SFHA_TF === 'T', bfe: a.STATIC_BFE > -9000 ? a.STATIC_BFE : null } : { zone: '', none: true };
  }
  if (el && el.elevation && el.elevation[0] != null && el.elevation[0] > -500) out.elev_ft = Math.round(el.elevation[0] * 3.28084);
  if (state === 'CA') {
    const f = (r) => r && r.features && r.features[0] && r.features[0].attributes;
    const s = f(sra), l = f(lra);
    out.fire = (s || l) ? { zone: (s || l).FHSZ_Description || '', area: s ? 'State responsibility area' : 'Local responsibility area' } : ((sra || lra) ? { zone: '' } : null);
  }
  const whole = out.flood && out.elev_ft != null && (state !== 'CA' || out.fire);
  const res = jres(out, whole ? 86400 : 0);
  if (whole) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// Dec 23: the comics panel. Three free sources:
//   xkcd by Randall Munroe (CC BY-NC 2.5) · Pepper&Carrot by David Revoy (CC BY 4.0) ·
//   classic Sunday strips in the public domain from Wikimedia Commons (Little Nemo 1905–1911, Krazy Kat before 1929).
async function mlcComic(url, ctx) {
  const src = url.searchParams.get('src') || 'xkcd', n = (url.searchParams.get('n') || '').replace(/\D/g, '').slice(0, 6);
  const J = (o, ttl) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + ttl } });
  const cached = async (k, ttl, make) => {
    const key = new Request('https://cache.mlc/comic2/' + k), hit = await caches.default.match(key);
    if (hit) return hit.json();
    const v = await make(); ctx.waitUntil(caches.default.put(key, J(v, ttl))); return v;
  };
  const UA = { 'User-Agent': 'mylocalcircle.us comics panel (https://mylocalcircle.us)' };
  const commons = async (cat) => {
    const out = []; let cont = '';
    for (let k = 0; k < 12; k++) {
      const r = await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle=Category:' + encodeURIComponent(cat) +
        '&prop=imageinfo&iiprop=url&iiurlwidth=1100' + cont, { headers: UA });
      if (!r.ok) break;
      const j = await r.json();
      Object.values((j.query && j.query.pages) || {}).forEach((p) => { const ii = p.imageinfo && p.imageinfo[0]; if (ii) out.push({ t: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''), img: ii.thumburl || ii.url, page: ii.descriptionurl }); });
      if (!j.continue) break;
      cont = '&' + Object.keys(j.continue).map((k2) => k2 + '=' + encodeURIComponent(j.continue[k2])).join('&');
    }
    return out;
  };
  if (src === 'world') {
    // Dec 23: comics from around the world.
    //  sw  Sandra and Woo (Germany/Indonesia), Oliver Knörzer & Powree, CC BY-NC-ND 3.0, list from its archive page
    //  mm  Max und Moritz (Germany, 1865), Wilhelm Busch, public domain (Wikimedia Commons)
    //  tp  Rodolphe Töpffer's picture stories (Switzerland, 1830s–40s), public domain (Wikimedia Commons)
    //  as  Ally Sloper by Marie Duval and others (Britain, 1860s–80s), public domain (Wikimedia Commons)
    const s = ['sw', 'mm', 'tp', 'as'].indexOf(url.searchParams.get('s')) >= 0 ? url.searchParams.get('s') : 'sw';
    if (s === 'sw') {
      const all = await cached('world/sw-list-v1', 604800, async () => {
        const r = await fetch('https://www.sandraandwoo.com/archive/', { headers: UA }); if (!r.ok) throw new Error('sw');
        const h = await r.text(), seen = {}, out = [];
        const re = /href="(https:\/\/www\.sandraandwoo\.com\/\d{4}\/\d\d\/\d\d\/(\d{4})-[^"]+)"[^>]*>\s*\[\d+\]\s*([^<]+)</g; let mm;
        while ((mm = re.exec(h))) { if (seen[mm[2]]) continue; seen[mm[2]] = 1; out.push({ u: mm[1], n: +mm[2], t: mm[3].replace(/&amp;/g, '&').replace(/&#8217;|&#039;/g, '’').replace(/&#8230;/g, '…').trim() }); }
        return out.sort((a, b) => a.n - b.n);
      });
      if (!all.length) throw new Error('sw');
      const i = Math.min(all.length, Math.max(1, +n || all.length)) - 1, it = all[i];
      const pg = await cached('world/sw/' + it.n, 2592000, async () => {
        const r = await fetch(it.u, { headers: UA }); if (!r.ok) throw new Error('sw page');
        const h = await r.text(), im = /<div id="comic"[\s\S]{0,600}?<img[^>]+src="([^"]+)"/i.exec(h) || /<img[^>]+src="(https:\/\/www\.sandraandwoo\.com\/comics\/[^"]+)"/i.exec(h);
        return { img: im ? im[1] : '' };
      });
      if (!pg.img) throw new Error('sw image');
      const img = pg.img.startsWith('/') ? 'https://www.sandraandwoo.com' + pg.img : pg.img.replace(/^http:/, 'https:');
      return J({ src, s, num: i + 1, total: all.length, title: '#' + it.n + ' ' + it.t, img, alt: it.t, flag: '🇩🇪', series: 'Sandra and Woo',
        link: it.u, credit: 'Sandra and Woo by Oliver Knörzer & Powree · CC BY-NC-ND 3.0' }, n ? 86400 : 21600);
    }
    const SETS = {
      mm: { flag: '🇩🇪', series: 'Max und Moritz (1865)', by: 'Wilhelm Busch', cats: ['Max_und_Moritz_(1865)'], keep: (t) => /Max und Moritz \(Busch\) \d+/.test(t) },
      tp: { flag: '🇨🇭', series: 'Rodolphe Töpffer', by: 'Rodolphe Töpffer', cats: ['Histoire_de_Mr_Vieux_Bois', 'Histoire_de_monsieur_Jabot', 'Docteur_Festus', "Histoire_d'Albert", 'Histoire_de_monsieur_Crépin', 'Monsieur_Pencil', 'Autour_de_la_table_-_histoire_de_M._Cryptogame_(1849)'], keep: () => true },
      as: { flag: '🇬🇧', series: 'Ally Sloper', by: 'Marie Duval, W. G. Baxter and others', cats: ['Ally_Sloper', "Ally_Sloper's_Half_Holiday"], keep: (t) => !/oncle de l'Europe/.test(t) }
    }, S = SETS[s];
    const list = await cached('world/' + s + '-v1', 604800, async () => {
      const out = [];
      for (const c of S.cats) { const story = c.replace(/_/g, ' ').replace(/ \(\d{4}\)$/, '').replace(/^Autour de la table - /, ''); (await commons(c)).filter((f) => S.keep(f.t)).sort((a, b) => a.t.localeCompare(b.t, 'en', { numeric: true })).forEach((f) => out.push(Object.assign(f, { story }))); }
      return out;
    });
    if (!list.length) throw new Error('world ' + s);
    const i = Math.min(list.length, Math.max(1, +n || 1)) - 1, c = list[i];
    return J({ src, s, num: i + 1, total: list.length, title: s === 'mm' ? 'Max und Moritz · page ' + (i + 1) : s === 'tp' ? c.story : c.t.replace(/^Marie Duval, Ally Sloper, /, ''), img: c.img, alt: c.t,
      flag: S.flag, series: S.series, link: c.page, credit: S.series + ' by ' + S.by + ' · public domain (Wikimedia Commons)' }, 86400);
  }
  if (src === 'xkcd') {
    const x = await cached('xkcd/' + (n || 'latest'), n ? 2592000 : 3600, async () => {
      const r = await fetch('https://xkcd.com/' + (n ? n + '/' : '') + 'info.0.json', { headers: UA }); if (!r.ok) throw new Error('xkcd');
      const j = await r.json(); return { num: j.num, title: j.safe_title || j.title, img: String(j.img || '').replace(/^http:/, 'https:'), alt: j.alt || '', date: [j.year, j.month, j.day].join('-') };
    });
    const latest = n ? (await cached('xkcd/latest', 3600, async () => { const r = await fetch('https://xkcd.com/info.0.json', { headers: UA }); const j = await r.json(); return { num: j.num }; })).num : x.num;
    return J({ src, num: x.num, total: latest, title: x.title, img: x.img, alt: x.alt, date: x.date, link: 'https://xkcd.com/' + x.num + '/', credit: 'xkcd by Randall Munroe · CC BY-NC 2.5' }, n ? 86400 : 1800);
  }
  if (src === 'pepper') {
    const eps = await cached('pepper/episodes', 86400, async () => {
      const r = await fetch('https://www.peppercarrot.com/0_sources/episodes.json', { headers: UA }); if (!r.ok) throw new Error('pepper');
      return (await r.json()).filter((e) => (e.translated_languages || []).indexOf('en') >= 0).map((e) => ({ name: e.name, pages: e.total_pages }));
    });
    const i = Math.min(eps.length, Math.max(1, +n || eps.length)) - 1, e = eps[i], num = e.name.slice(2, 4);
    const base = 'https://www.peppercarrot.com/0_sources/' + e.name + '/low-res/en_Pepper-and-Carrot_by-David-Revoy_E' + num + 'P';
    const pages = []; for (let p = 1; p <= e.pages; p++) pages.push(base + String(p).padStart(2, '0') + '.jpg');
    return J({ src, num: i + 1, total: eps.length, title: 'Episode ' + (+num) + ': ' + e.name.replace(/^ep\d+_/, '').replace(/-/g, ' '), cover: base + '00.jpg', pages, alt: '',
      link: 'https://www.peppercarrot.com/en/webcomic/' + e.name + '.html', credit: 'Pepper&Carrot by David Revoy · CC BY 4.0' }, 86400);
  }
  if (src === 'turnoff') {
    // turnoff.us by Daniel Stori (CC BY-NC-SA 4.0): tech and office humor. The list comes from its "show all" page;
    // each strip's picture is read from its own page the first time someone opens it, then kept 30 days.
    const all = await cached('turnoff/all-v1', 86400, async () => {
      const r = await fetch('https://turnoff.us/all', { headers: UA }); if (!r.ok) throw new Error('turnoff');
      const h = await r.text(), seen = {}, out = [];
      const re = /href="(?:https?:\/\/turnoff\.us)?\/geek\/([a-z0-9-]+)\/?"[^>]*>([^<]{2,140})</gi; let mm;
      while ((mm = re.exec(h))) { if (seen[mm[1]]) continue; seen[mm[1]] = 1; out.push({ s: mm[1], t: mm[2].replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').trim() }); }
      return out.reverse();                                     // oldest first, so the newest is the last number
    });
    if (!all.length) throw new Error('turnoff');
    const i = Math.min(all.length, Math.max(1, +n || all.length)) - 1, it = all[i];
    const pg = await cached('turnoff/p/' + it.s, 2592000, async () => {
      const r = await fetch('https://turnoff.us/geek/' + it.s + '/', { headers: UA }); if (!r.ok) throw new Error('turnoff page');
      const h = await r.text();
      const im = /<img[^>]+src="((?:https?:\/\/turnoff\.us)?\/image\/en\/[^"]+)"/i.exec(h) || /property="og:image" content="([^"]+)"/i.exec(h);
      const dt = /datetime="([^"]+)"/i.exec(h) || /(\w{3}, \d{1,2} \w{3} \d{4})/.exec(h);
      return { img: im ? (im[1].startsWith('/') ? 'https://turnoff.us' + im[1] : im[1].replace(/^http:/, 'https:')) : '', date: dt ? dt[1] : '' };
    });
    if (!pg.img) throw new Error('turnoff image');
    return J({ src, num: i + 1, total: all.length, title: it.t, img: pg.img, alt: it.t, date: pg.date, link: 'https://turnoff.us/geek/' + it.s + '/',
      credit: 'turnoff.us by Daniel Stori · CC BY-NC-SA 4.0' }, n ? 86400 : 3600);
  }
  // classic public-domain Sunday strips
  const list = await cached('classic/list-v1', 604800, async () => {
    const cats = ['Little_Nemo_in_Slumberland,_1905', 'Little_Nemo_in_Slumberland,_1906', 'Little_Nemo_in_Slumberland,_1907', 'Little_Nemo_in_Slumberland,_1908',
      'Little_Nemo_in_Slumberland,_1909', 'Little_Nemo_in_Slumberland,_1910', 'Little_Nemo_in_Slumberland,_1911', 'Krazy_Kat_comics'];
    const out = [];
    for (const c of cats) {
      const r = await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtype=file&gcmlimit=500&gcmtitle=Category:' + encodeURIComponent(c) +
        '&prop=imageinfo&iiprop=url&iiurlwidth=1100', { headers: UA });
      if (!r.ok) continue;
      const j = await r.json();
      Object.values((j.query && j.query.pages) || {}).forEach((p) => {
        const ii = p.imageinfo && p.imageinfo[0]; if (!ii || !/\.(jpe?g|png|gif)$/i.test(p.title)) return;
        const y = (/(1[89]\d\d)/.exec(p.title) || [])[1];
        const nemo = /Nemo/.test(c);
        if (!nemo && !(y && +y < 1929)) return;                     // Krazy Kat: only strips old enough to be public domain
        out.push({ t: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''), img: ii.thumburl || ii.url, page: ii.descriptionurl, by: nemo ? 'Winsor McCay' : 'George Herriman', series: nemo ? 'Little Nemo in Slumberland' : 'Krazy Kat', y: y || '' });
      });
    }
    out.sort((a, b) => (a.series + a.t).localeCompare(b.series + b.t));
    return out;
  });
  if (!list.length) throw new Error('classic');
  const day = Math.floor(Date.now() / 864e5), i = n ? Math.min(list.length, Math.max(1, +n)) - 1 : (day * 37) % list.length, c = list[i];
  const d = (/(\d{4})[-_ ](\d\d)[-_ ](\d\d)/.exec(c.t) || []);
  return J({ src: 'classic', num: i + 1, total: list.length, title: c.series + (d[1] ? ' · ' + d[1] + '-' + d[2] + '-' + d[3] : c.y ? ' · ' + c.y : ''), img: c.img, alt: c.t,
    link: c.page, credit: c.series + ' by ' + c.by + ' · public domain (Wikimedia Commons)' }, n ? 86400 : 3600);
}

// Dec 23: TomTom live traffic.
//  ttTile: the "traffic colors" layer (green = flowing, orange/red = slow), one 256px picture per map square, kept 3 minutes
//          at Cloudflare so every visitor shares it (TomTom free tier: 200K map squares a month).
//  ttIncidents: crashes, jams, roadworks and closures within ~10 miles of a ZIP, kept 30 minutes per ZIP (free tier is small).
async function ttTile(url, env, ctx) {
  const m = /^\/api\/mlc-tt-tile\/(\d{1,2})\/(\d+)\/(\d+)\.png$/.exec(url.pathname);
  if (!m || !env.TOMTOM_KEY || +m[1] < 6 || +m[1] > 18) return new Response(null, { status: env.TOMTOM_KEY ? 400 : 204 });
  const key = new Request('https://cache.mlc/tt-tile/' + m[1] + '/' + m[2] + '/' + m[3]);
  const hit = await caches.default.match(key); if (hit) return hit;
  const r = await fetch(`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/${m[1]}/${m[2]}/${m[3]}.png?tileSize=256&key=${env.TOMTOM_KEY}`);
  if (!r.ok) return new Response(null, { status: r.status === 429 ? 204 : 502 });
  const out = new Response(r.body, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=180' } });
  ctx.waitUntil(caches.default.put(key, out.clone()));
  return out;
}
async function ttIncidents(url, env, ctx) {
  const J = (o, ttl) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + ttl } });
  if (!env.TOMTOM_KEY) return J({ configured: false }, 300);
  const zip = (url.searchParams.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  if (zip.length !== 5) return J({ configured: true, error: 'zip' }, 60);
  const key = new Request('https://cache.mlc/tt-inc-v2/' + zip), hit = await caches.default.match(key); if (hit) return hit;
  const z = (await getJSON(`${SB_REST}map_areas?select=name,state,lat,lon&kind=eq.zcta&geoid=eq.Z${zip}`, { apikey: SB_PUB, Authorization: 'Bearer ' + SB_PUB }))[0];
  if (!z) return J({ configured: true, error: 'unknown ZIP' }, 3600);
  const lat = +z.lat, lon = +z.lon, dy = 10 / 69.05, dx = 10 / (69.17 * Math.cos(lat * Math.PI / 180));
  const fields = '{incidents{type,geometry{type,coordinates},properties{iconCategory,magnitudeOfDelay,events{description},startTime,endTime,from,to,length,delay,roadNumbers}}}';
  const u = 'https://api.tomtom.com/traffic/services/5/incidentDetails?key=' + env.TOMTOM_KEY + '&bbox=' + [lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(5)).join(',') +
    '&fields=' + encodeURIComponent(fields) + '&language=en-US&timeValidityFilter=present';
  const r = await fetch(u);
  if (!r.ok) return J({ configured: true, error: 'tomtom ' + r.status }, r.status === 429 ? 900 : 120);
  const j = await r.json();
  const CAT = { 0: 'Unknown', 1: 'Crash', 2: 'Fog', 3: 'Dangerous conditions', 4: 'Rain', 5: 'Ice', 6: 'Jam', 7: 'Lane closed', 8: 'Road closed', 9: 'Roadworks', 10: 'Wind', 11: 'Flooding', 14: 'Broken-down vehicle' };
  const SEV = ['Unknown', 'Minor', 'Moderate', 'Major', 'Closed'];
  const since = Date.now() - 30 * 864e5, all = (j.incidents || []).length;
  const list = (j.incidents || []).map((i) => {
    const p = i.properties || {}, g = i.geometry || {}, c = g.type === 'Point' ? g.coordinates : (g.coordinates || [])[Math.floor((g.coordinates || []).length / 2)] || [];
    return { lat: c[1], lon: c[0], cat: CAT[p.iconCategory] || 'Incident', code: p.iconCategory, sev: SEV[p.magnitudeOfDelay] || '', mag: p.magnitudeOfDelay || 0,
      desc: ((p.events || [])[0] || {}).description || '', from: p.from || '', to: p.to || '', roads: (p.roadNumbers || []).join(', '), delay: p.delay || 0, len: p.length || 0,
      start: p.startTime || '', end: p.endTime || '', mi: Math.round(milesApart(lat, lon, c[1], c[0]) * 10) / 10 };
  }).filter((x) => isFinite(x.lat) && (!x.start || Date.parse(x.start) >= since)).sort((a, b) => b.mag - a.mag || a.mi - b.mi);
  const out = J({ configured: true, place: z.name, state: z.state, at: new Date().toISOString(), days: 30, older: all - list.length, total: list.length,
    crashes: list.filter((x) => x.code === 1).length, jams: list.filter((x) => x.code === 6).length, closed: list.filter((x) => x.code === 8).length, incidents: list.slice(0, 80) }, 1800);
  ctx.waitUntil(caches.default.put(key, out.clone()));
  return out;
}

const TILE_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Range, If-Match, If-None-Match',
  'Access-Control-Expose-Headers': 'ETag, Content-Range, Content-Length, Accept-Ranges', 'Access-Control-Max-Age': '86400' };
async function tilesPass(request) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: TILE_CORS });
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: TILE_CORS });
  let r;
  try { r = await fetch(request); } catch (e) { r = null; }
  if (!r || r.status >= 520) return new Response('Tiles are not connected yet', { status: 503, headers: TILE_CORS });
  const out = new Response(r.body, r);
  Object.keys(TILE_CORS).forEach((k) => out.headers.set(k, TILE_CORS[k]));
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const host = new URL(request.url).hostname.toLowerCase();
    // The localconnect-m Worker's own workers.dev addresses get the same lock as mylocalcircle.us.
    const mirrorDev = /^([a-z0-9-]+-)?localconnect-m\.[a-z0-9-]+\.workers\.dev$/.test(host);
    if (host === 'www.' + MIRROR_DOMAIN) {
      const to = new URL(request.url); to.hostname = MIRROR_DOMAIN;
      return Response.redirect(to.toString(), 301);
    }
    // Dec 22: tiles.mylocalcircle.us is the R2 bucket's own address (map tiles: buildings, trails). The wildcard Worker route
    // catches it too, so pass it straight through to R2 and add the CORS headers the map needs for its range reads.
    if (host === 'tiles.' + MIRROR_DOMAIN) return tilesPass(request);
    // name.mylocalcircle.us: a claimed page (needs the wildcard DNS record and Worker route).
    const mSub = host.match(/^([a-z0-9-]+)\.mylocalcircle\.us$/);
    const isSub = !!mSub && mSub[1] !== 'www';
    if (host !== MIRROR_DOMAIN && !mirrorDev && !isSub) return handle(request, env, ctx);
    // mylocalcircle.us: only Mandeep's addresses, never indexed.
    const visitorIp = request.headers.get('CF-Connecting-IP');
    const lock = String(env.ADMIN_IPS || env.LOCK_TO_IPS || '').trim();
        if (!MIRROR_IS_PUBLIC && (lock === '*' || !isAllowed(visitorIp, lock))) {
      return new Response(privatePage(visitorIp), {
        status: 403,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
      });
    }
    if (new URL(request.url).pathname === '/robots.txt') {
            return new Response(MIRROR_IS_PUBLIC ? 'User-agent: *\nAllow: /\n' : 'User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    const mUrl = new URL(request.url);
    if (mUrl.pathname.startsWith('/__fn/') && /^\/__fn\/[a-z0-9-]+(\/.*)?$/.test(mUrl.pathname)) return relayFunction(request, mUrl);
    if (mUrl.pathname === '/api/mlc-ver') return new Response(JSON.stringify({ v: MLC_VER }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    // Dec 23: live traffic from TomTom (free tier). The key lives only in the Worker secret TOMTOM_KEY; visitors never see it.
    if (mUrl.pathname.startsWith('/api/mlc-tt-tile/') && request.method === 'GET') return ttTile(mUrl, env, ctx);
    if (mUrl.pathname === '/api/mlc-tt' && request.method === 'GET') {
      try { return await ttIncidents(mUrl, env, ctx); } catch (e) { return new Response(JSON.stringify({ configured: !!env.TOMTOM_KEY, error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-traffic' && request.method === 'GET') {
      try { return await mlcTraffic(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-police' && request.method === 'GET') {
      try { return await mlcPolice(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-quiz' && request.method === 'GET') {
      // Dec 23: quiz questions from the Open Trivia Database (CC BY-SA 4.0). One batch of 50 is kept for 30 minutes
      // (the database allows one request per 5 seconds), and each visitor gets 5 of them at random.
      // Dec 23: subjects: mix (any), geo = Geography (22), sci = Science & Nature (17), space = questions about space picked from
      // Science & Nature by keyword (the database has no space category of its own)
      const QC = { mix: '', geo: '&category=22', sci: '&category=17', space: '&category=17' };
      const cat = Object.prototype.hasOwnProperty.call(QC, mUrl.searchParams.get('cat')) ? mUrl.searchParams.get('cat') : 'mix';
      const key = new Request('https://cache.mlc/quiz/batch-v2-' + (cat === 'space' ? 'sci' : cat));
      let batch = null; const hit = await caches.default.match(key);
      if (hit) batch = await hit.json();
      if (!batch) {
        for (let k = 0; k < 2 && !batch; k++) {
          try {
            const r = await fetch('https://opentdb.com/api.php?amount=50&type=multiple&encode=url3986' + QC[cat]);
            const j = await r.json();
            if (j && j.response_code === 0 && j.results && j.results.length) batch = j.results;
            else if (k === 0) await new Promise((res) => setTimeout(res, 5500));
          } catch (e) { /* try once more */ }
        }
        if (batch) ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify(batch), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=1800' } })));
      }
      if (!batch) return new Response(JSON.stringify({ response_code: 5, results: [] }), { status: 503, headers: { 'content-type': 'application/json' } });
      let pool = batch;
      if (cat === 'space') {
        const SP = /planet|solar|moon|lunar|sun\b|star|galax|orbit|astronaut|nasa|space|comet|asteroid|mars|jupiter|saturn|venus|mercury|neptune|uranus|pluto|telescope|light.year|nebula|eclipse|cosmo|universe|rocket|apollo|satellite/i;
        pool = batch.filter((q) => SP.test(decodeURIComponent(q.question) + ' ' + decodeURIComponent(q.correct_answer)));
        if (pool.length < 5) {                                 // top up from a second, space-only batch kept apart
          const k2 = new Request('https://cache.mlc/quiz/space-v1'); const h2 = await caches.default.match(k2);
          let extra = h2 ? await h2.json() : null;
          if (!extra) {
            try {
              const r = await fetch('https://opentdb.com/api.php?amount=50&type=multiple&encode=url3986&category=17&difficulty=easy');
              const j = await r.json(); extra = (j.results || []).filter((q) => SP.test(decodeURIComponent(q.question) + ' ' + decodeURIComponent(q.correct_answer)));
              ctx.waitUntil(caches.default.put(k2, new Response(JSON.stringify(extra), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=86400' } })));
            } catch (e) { extra = []; }
          }
          pool = pool.concat(extra || []);
        }
        if (!pool.length) pool = batch;
      }
      const pick = pool.slice().sort(() => Math.random() - 0.5).slice(0, 5);
      return new Response(JSON.stringify({ response_code: 0, results: pick }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    if (mUrl.pathname === '/api/mlc-comic' && request.method === 'GET') {
      try { return await mlcComic(mUrl, ctx); } catch (e) { return new Response(JSON.stringify({ error: 'comic' }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-addr' && request.method === 'GET') {
      try { return await mlcAddr(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-hike-route' && request.method === 'GET') {
      try { return await mlcHikeRoute(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-video' && request.method === 'GET') {
      try { return await mlcVideo(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if ((mUrl.pathname === '/api/mlc-flood' || mUrl.pathname === '/api/mlc-dui') && request.method === 'GET') {
      try { return await (mUrl.pathname === '/api/mlc-flood' ? mlcFlood : mlcDui)(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (mUrl.pathname === '/api/mlc-wx' && request.method === 'GET') {
      try { return await mlcWeather(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (!isSub && request.method === 'GET' && /^\/privacy(\.html)?\/?$/.test(mUrl.pathname)) return mlcPrivacy();
    if (request.method === 'GET' && /^\/[0-9]{5}\/?$/.test(mUrl.pathname)) return portalPage(request, env);
    // Dec 20: members' pages (signed-up accounts) replace the edit-link pages. /@name goes to name.mylocalcircle.us.
    const at = request.method === 'GET' && mUrl.pathname.match(/^\/@([a-z0-9-]{3,30})\/?$/i);
    if (at) return Response.redirect('https://' + at[1].toLowerCase() + '.' + MIRROR_DOMAIN + '/', 302);
    if (isSub && request.method === 'GET' && (mUrl.pathname === '/' || mUrl.pathname === '/index.html')) {
      const pg = await env.ASSETS.fetch(new Request(new URL('/member.html', mUrl.origin), request));
      return markMirror(pg.status >= 300 && pg.status < 400 ? await env.ASSETS.fetch(new Request(new URL(pg.headers.get('location') || '/member', mUrl.origin))) : pg, 'page');
    }
    // /mypage: sign up, sign in and the My Page editor (the only place on mylocalcircle.us with accounts).
    if (!isSub && request.method === 'GET' && /^\/mypage\/?$/.test(mUrl.pathname)) {
      const home = await handle(new Request(new URL('/' + mUrl.search, mUrl.origin), request), env, ctx);
      return markMirror(home, 'edit');
    }
    if (mUrl.pathname === '/api/mlc-alerts' && request.method === 'GET') {
      try { return await mlcAlerts(request, ctx, mUrl); } catch (e) { return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json' } }); }
    }
    if (isSub) {
      if (mUrl.pathname === '/api/top-stories' && request.method === 'GET') return topStories(request, ctx, mUrl);
      // Name pages only need the shared scripts, styles and data files; anything else goes to the main address.
      if (request.method === 'GET' && /^\/(assets|data)\//.test(mUrl.pathname)) {
        const a = await env.ASSETS.fetch(request);
        const o = new Response(a.body, a); o.headers.set('x-robots-tag', 'noindex, nofollow'); return o;
      }
      return Response.redirect('https://' + MIRROR_DOMAIN + mUrl.pathname + mUrl.search, 302);
    }
    const res = await handle(request, env, ctx);
    // Redirects and empty replies pass through untouched.
    if (res.status === 204 || (res.status >= 300 && res.status < 400)) return res;
    return markMirror(res);
  },
};

// Dec 23: mylocalcircle.us privacy page (localconnect.site keeps its own privacy.html)
function mlcPrivacy() {
  const css = `*{box-sizing:border-box}body{margin:0;background:#F3F7FE;color:#1B2A44;font:16px/1.6 'Public Sans',system-ui,sans-serif}
header{background:#10203A;color:#fff;padding:18px 20px}header a{color:#fff;text-decoration:none;font:700 22px/1 'Fraunces',Georgia,serif}header a span{color:#7FB2F0}
main{max-width:760px;margin:0 auto;padding:28px 20px 48px}h1{font:700 34px/1.15 'Fraunces',Georgia,serif;margin:0 0 6px;color:#10203A}
.lead{font-size:18px;color:#33415C;margin:0 0 26px}section{background:#fff;border:1px solid #D6E2F5;border-radius:14px;padding:18px 20px;margin:0 0 16px}
h2{display:flex;align-items:center;gap:10px;margin:0 0 8px;font:700 19px/1.25 'Fraunces',Georgia,serif;color:#10203A}h2 i{font-style:normal;font-size:22px}
ul{margin:0;padding-left:20px}li{margin:6px 0}b{color:#10203A}.upd{color:#6B7A93;font-size:14px}a{color:#1E5BB8}
.big{background:#1E3A6E;color:#fff;border:0}.big h2{color:#fff}.big p{margin:0;font-size:17px}`;
  const body = `<header><a href="/">mylocalcircle<span>.us</span></a></header><main>
<h1>Privacy</h1><p class="lead">What My Local Circle keeps, what it doesn’t, and where your data lives.</p>
<section class="big"><h2><i>🔒</i> In short</h2><p>We don’t track you, show ads or sell data. Members’ account details are stored so their pages work. Everything else you set stays in your own browser.</p></section>
<section><h2><i>🚫</i> What we don’t keep</h2><ul>
<li><b>No visit logs.</b> We don’t record your IP address, browser or which pages you look at.</li>
<li><b>No cookies of ours</b> for visitors, and no ad or tracking scripts.</li>
<li><b>No searches tied to you.</b> When you look up a ZIP or an address, our server asks the public sources for you, so they don’t see your IP address, and the lookup isn’t saved against you.</li></ul></section>
<section><h2><i>👤</i> What we keep for members</h2><ul>
<li><b>Your account:</b> name, ZIP, email and password. The password is stored scrambled by our sign-in provider (Supabase); nobody can read it.</li>
<li><b>Your page:</b> whatever you put on yourname.mylocalcircle.us. It stays private until you publish it, and you can hide or delete it any time from My Page.</li>
<li><b>Property records</b> looked up from the Address report are cached by address for up to 180 days so the same lookup isn’t paid for twice. Owner names are never saved or shown, and the cache doesn’t record who asked.</li></ul></section>
<section><h2><i>💻</i> What stays in your browser</h2><p>These are saved on your device only and never sent to us:</p><ul>
<li>Your ZIP, widget layout and map pins</li><li>Choices such as Live speeds, comics and quiz topics</li><li>Your Spot-5 best times and recent addresses you typed into the Address report</li><li>Your sign-in session, if you’re a member</li></ul>
<p>To remove them, clear this site’s data in your browser settings.</p></section>
<section><h2><i>🔗</i> Set by other services</h2><ul>
<li><b>Cloudflare</b>, which runs the site, may set a short-lived security cookie to stop bots and keeps its own short-term request logs.</li>
<li><b>YouTube</b> videos use YouTube’s privacy-enhanced mode, but YouTube may still store data once you press play.</li>
<li><b>Waze</b> live map is Waze’s own page shown inside ours, with its own cookies.</li></ul>
<p>Their own privacy policies apply to what they keep.</p></section>
<section><h2><i>✉️</i> Questions</h2><p>Questions about your data, or want your account removed? Email <a href="mailto:m@handymatch.us">m@handymatch.us</a>.</p></section>
<p class="upd">Last updated December 23, 2026.</p></main>`;
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy · My Local Circle</title><link rel="icon" href="/assets/mlc/favicon-64.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Public+Sans:wght@400;600;700&display=swap"><style>' + css + '</style></head><body>' + body + '</body></html>',
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
}

async function handle(request, env, ctx) {
  {
    const visitorIp = request.headers.get('CF-Connecting-IP');
    const adminUrl = new URL(request.url);
    const adminHost = adminUrl.hostname.toLowerCase();
    if (ADMIN_HOSTS.includes(adminHost)) {
      const adminLock = String(env.ADMIN_IPS || env.LOCK_TO_IPS || env.ALLOWED_IPS || '').trim();
      if (adminLock === '*' || !isAllowed(visitorIp, adminLock)) {
        if (!STATIC_FILE.test(adminUrl.pathname)) logAccess(env, ctx, request, 'admin_blocked', 'blocked');
        return new Response(privatePage(visitorIp), {
          status: 403,
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
        });
      }
      if (adminHost.startsWith('www.')) {
        adminUrl.hostname = adminHost.slice(4);
        return Response.redirect(adminUrl.toString(), 301);
      }
      if (adminUrl.pathname === '/api/access') return accessEndpoint(request, env, ctx, ADMIN_EVENTS);
      if (adminUrl.pathname === '/' && isPageLoad(request, adminUrl)) logAccess(env, ctx, request, 'admin_page_view', 'ok');
      // "/" is the admin page; shared styles/scripts/fonts come from the site's assets.
      // "/marketing" is the marketing page (growth plan, flyer, share and invite tools).
      if (adminUrl.pathname === '/marketing/') return Response.redirect(new URL('/marketing', adminUrl).toString(), 301);
      const path = adminUrl.pathname === '/' ? '/admin/index.html'
        : adminUrl.pathname === '/marketing' ? '/admin/marketing/' : adminUrl.pathname;
      const res = await env.ASSETS.fetch(new Request(new URL(path, adminUrl), request));
      const out = new Response(res.body, res);
      out.headers.set('cache-control', 'no-store');
      out.headers.set('x-robots-tag', 'noindex, nofollow');
      out.headers.set('referrer-policy', 'no-referrer');
      return out;
    }
    // handymatch.us shows the HandyMatch homepage (public/handymatch/). Nothing else of the site opens there.
    if (HANDYMATCH_HOSTS.includes(adminHost)) {
      if (adminHost.startsWith('www.')) {
        adminUrl.hostname = adminHost.slice(4);
        return Response.redirect(adminUrl.toString(), 301);
      }
      if (adminUrl.pathname !== '/' && adminUrl.pathname !== '/index.html') {
        return Response.redirect(new URL('/', adminUrl).toString(), 302);
      }
      let res = await env.ASSETS.fetch(new Request(new URL('/handymatch/', adminUrl), request));
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('location'), adminUrl), request));
      }
      const out = new Response(res.body, res);
      out.headers.set('cache-control', 'no-cache');
      return out;
    }
    // Only localconnect.site (and its member subdomains, plus the workers.dev preview) serve the site.
    if (!(adminHost === PRIMARY || adminHost === MIRROR_DOMAIN || adminHost.endsWith('.' + PRIMARY) || adminHost.endsWith('.workers.dev'))) {
      return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    }
    // The admin files only open on the admin domain, and the HandyMatch page only on handymatch.us.
    if (adminUrl.pathname.startsWith('/admin/') || adminUrl.pathname.startsWith('/handymatch')) {
      return new Response('Not found', { status: 404 });
    }
    // While SITE_IS_PUBLIC is false, only the IPs in LOCK_TO_IPS (or the older ALLOWED_IPS) get in;
    // with neither set, everyone is blocked.
    const lock = String(env.LOCK_TO_IPS || env.ALLOWED_IPS || '').trim();
    // A few public files stay reachable while the site is private (PayPal loads the invoice logo).
    const PUBLIC_FILES = ['/assets/invoice-logo.png'];
    if (!SITE_IS_PUBLIC && !PUBLIC_FILES.includes(new URL(request.url).pathname) && !isAllowed(visitorIp, lock)) {
      if (!STATIC_FILE.test(adminUrl.pathname)) logAccess(env, ctx, request, 'blocked', 'blocked');
      return new Response(privatePage(visitorIp), {
        status: 403,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    const country = String((request.cf && request.cf.country) || '').toUpperCase();
    if (!ALLOWED_COUNTRIES.includes(country) && !PUBLIC_FILES.includes(adminUrl.pathname)
        && !isAllowed(visitorIp, String(env.ADMIN_IPS || '').trim())) {
      if (isPageLoad(request, adminUrl)) {
        logAccess(env, ctx, request, 'blocked', 'blocked', { detail: 'Country not allowed: ' + (country || 'unknown') });
      }
      return new Response(countryPage(), {
        status: 403,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();

    // www -> bare domain, so there's one site (and one sign-in).
    if (host === 'www.' + PRIMARY) {
      url.hostname = PRIMARY;
      return Response.redirect(url.toString(), 301);
    }

    // Headlines and topic articles: main site and member pages (member pages show Articles sections).
    if (url.pathname === '/api/top-stories' && request.method === 'GET') return topStories(request, ctx, url);

    // Public town pages, sitemap and robots.txt (main site only, not member pages).
    if (!/^[a-z0-9-]+\.localconnect\.site$/.test(host)) {
      const town = await handleTown(request, env, ctx, url);
      if (town) return town;
      // Rough location from the visitor's connection (Cloudflare), for pages made before a ZIP is set.
      if (url.pathname === '/api/whereami') {
        const cf = request.cf || {};
        return new Response(JSON.stringify({ city: cf.city || null, region: cf.country === 'US' ? (cf.regionCode || null) : null, postal: cf.country === 'US' ? (cf.postalCode || null) : null }),
          { headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } });
      }
    }
    if (url.pathname === '/api/access') return accessEndpoint(request, env, ctx, SITE_EVENTS);
    if (isPageLoad(request, url)) logAccess(env, ctx, request, 'page_view', 'ok');
    // <name>.localconnect.site: the member's page. Other paths (styles, scripts, images) are shared.
    // Plan invite links: localconnect.site/p/<token> (the token is checked by the database).
    if (/^\/p\/[A-Za-z0-9_-]{16,40}\/?$/.test(url.pathname)) {
      // Ask for /plan (not /plan.html): the asset server redirects .html names, which would drop the token from the address.
      let res = await env.ASSETS.fetch(new Request(new URL('/plan', url), request));
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('location'), url), request));
      }
      const out = new Response(res.body, res);
      out.headers.set('cache-control', 'no-cache');
      out.headers.set('referrer-policy', 'no-referrer');
      return out;
    }
    const sub = host.match(/^([a-z0-9-]+)\.localconnect\.site$/);
    if (sub && (url.pathname === '/' || url.pathname === '/index.html')) {
      const page = new URL('/member.html', url);
      const res = await env.ASSETS.fetch(new Request(page, request));
      const out = new Response(res.body, res);
      out.headers.set('cache-control', 'no-cache');
      return out;
    }
    const res = await env.ASSETS.fetch(request);
    // Pages always check for a newer version, so updates show on a normal refresh.
    // (style.css and app.js carry a ?v= tag in index.html for the same reason.)
    if ((res.headers.get('content-type') || '').includes('text/html')) {
      const fresh = new Response(res.body, res);
      fresh.headers.set('cache-control', 'no-cache');
      return fresh;
    }
    return res;
  }
}

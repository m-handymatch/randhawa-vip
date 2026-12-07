// Top 6 near the member's town from Google Places API (New): places to see, places to eat, and
// (Dec 7) dentists, optometrists / eye glasses and chiropractors,
// ranked by rating weighted by how many people rated them. Members only.
// Nothing from Google is stored; the browser keeps the answer for the visit.
// Needs the GOOGLE_MAPS_KEY secret (shared with doctor-google). Without it: { ready: false }.
import { createClient } from 'npm:@supabase/supabase-js@2';

const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
const KEY = Deno.env.get('GOOGLE_MAPS_KEY') || '';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const FIELDS = ['id', 'displayName', 'rating', 'userRatingCount', 'primaryTypeDisplayName', 'googleMapsUri',
  'shortFormattedAddress', 'businessStatus', 'location', 'priceLevel'].map((f) => 'places.' + f).join(',');

const QUERIES: Record<string, (town: string) => string> = {
  see: (t) => `top attractions and things to do in ${t}`,
  eat: (t) => `best restaurants in ${t}`,
  dentist: (t) => `dentist in ${t}`,
  eye: (t) => `optometrist eye exam and eye glasses in ${t}`,
  chiro: (t) => `chiropractor in ${t}`,
};
const HEALTH = new Set(['dentist', 'eye', 'chiro']);
// Kinds of places that aren't "things to do" even when Google lists them.
const NOT_SIGHTS = /\b(hotel|motel|lodging|inn|real estate|apartment|store|shop|bank|gas station|car dealer|insurance|lawyer|dentist|doctor|clinic|hospital|school|church)\b/i;

function miles(a: { latitude: number; longitude: number }, lat: number, lon: number) {
  const R = 3958.8, r = Math.PI / 180, dLat = (a.latitude - lat) * r, dLon = (a.longitude - lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat * r) * Math.cos(a.latitude * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await auth.auth.getUser(token);
  if (!u?.user) return json({ error: 'Please sign in' }, 401);
  if (!KEY) return json({ ready: false });

  const body = await req.json().catch(() => ({}));
  const kind = Object.prototype.hasOwnProperty.call(QUERIES, body.kind) ? String(body.kind) : 'see';
  const lat = Number(body.lat), lon = Number(body.lon);
  const city = String(body.city || '').slice(0, 60).trim(), state = String(body.state || '').slice(0, 30).trim();
  if (!city || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({ error: 'Missing town' }, 400);

  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS },
    body: JSON.stringify({
      textQuery: QUERIES[kind](state ? `${city}, ${state}` : city), languageCode: 'en', regionCode: 'US', pageSize: 20,
      locationBias: { circle: { center: { latitude: lat, longitude: lon }, radius: 16000 } },
    }),
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  if (!r?.ok) return json({ error: 'Google didn’t answer. Try again in a minute.', status: r?.status ?? 0 }, 502);
  const data = await r.json().catch(() => ({}));

  // Bayesian average: a 4.9 from 12 people doesn't beat a 4.7 from 2,000.
  const PRIOR = 4.2, WEIGHT = 40;
  const places = (data.places || [])
    .filter((p: any) => p.businessStatus !== 'CLOSED_PERMANENTLY' && p.businessStatus !== 'CLOSED_TEMPORARILY')
    .filter((p: any) => (p.userRatingCount || 0) >= (HEALTH.has(kind) ? 5 : 10) && p.rating)
    .filter((p: any) => kind !== 'see' || !NOT_SIGHTS.test(p.primaryTypeDisplayName?.text || ''))
    .map((p: any) => {
      const n = p.userRatingCount, dist = p.location ? miles(p.location, lat, lon) : null;
      return {
        name: p.displayName?.text || '', type: p.primaryTypeDisplayName?.text || '', rating: p.rating, reviews: n,
        url: p.googleMapsUri || '', place: p.shortFormattedAddress || '',
        dist: dist === null ? null : Math.round(dist * 10) / 10,
        price: typeof p.priceLevel === 'string' ? ({ PRICE_LEVEL_INEXPENSIVE: '$', PRICE_LEVEL_MODERATE: '$$', PRICE_LEVEL_EXPENSIVE: '$$$', PRICE_LEVEL_VERY_EXPENSIVE: '$$$$' } as Record<string, string>)[p.priceLevel] || '' : '',
        score: (p.rating * n + PRIOR * WEIGHT) / (n + WEIGHT),
      };
    })
    .filter((p: any) => p.name && (p.dist === null || p.dist <= 15))
    .sort((a: any, b: any) => b.score - a.score)
    .slice(0, 6)
    .map(({ score: _s, ...p }: any) => p);

  return json({ ready: true, kind, places });
});

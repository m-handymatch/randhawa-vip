// Shows a doctor's Google rating and reviews, fetched live from Google Places API (New) when a
// member opens the doctor. Only Google's place ID is stored (Google allows caching place IDs);
// the rating, review text and author details are never saved.
// Needs the GOOGLE_MAPS_KEY secret. Members only.
import postgres from 'npm:postgres@3.4.4';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 });
const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
const KEY = Deno.env.get('GOOGLE_MAPS_KEY') || '';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const FIELDS = 'id,displayName,formattedAddress,rating,userRatingCount,reviews,googleMapsUri';
const RESEARCH_DAYS = 30; // retry a "not found" search after this long

async function details(placeId: string) {
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
    headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS }, signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`Google ${r.status}`);
  return await r.json();
}

async function search(query: string, lat: number | null, lon: number | null) {
  const body: any = { textQuery: query, maxResultCount: 1 };
  if (lat != null && lon != null) body.locationBias = { circle: { center: { latitude: lat, longitude: lon }, radius: 3000 } };
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
    headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS.split(',').map((f) => 'places.' + f).join(',') },
  });
  if (!r.ok) throw new Error(`Google ${r.status}`);
  const j = await r.json();
  return (j.places || [])[0] || null;
}

function shape(p: any) {
  return {
    name: p.displayName?.text || null,
    address: p.formattedAddress || null,
    rating: p.rating ?? null,
    count: p.userRatingCount ?? 0,
    url: p.googleMapsUri || null,
    reviews: (p.reviews || []).slice(0, 5).map((r: any) => ({
      rating: r.rating ?? null,
      text: r.text?.text || r.originalText?.text || '',
      when: r.relativePublishTimeDescription || '',
      author: r.authorAttribution?.displayName || 'Google user',
      author_url: r.authorAttribution?.uri || null,
      author_photo: r.authorAttribution?.photoUri || null,
      url: r.googleMapsUri || null,
    })),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });
  if (!KEY) return json({ configured: false });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await auth.auth.getUser(token);
  if (!u?.user) return json({ error: 'sign in required' }, 401);

  const { npi } = await req.json().catch(() => ({}));
  if (!/^\d{10}$/.test(String(npi || ''))) return json({ error: 'bad npi' }, 400);

  try {
    const [saved] = await sql`select place_id, searched_at > now() - make_interval(days => ${RESEARCH_DAYS}) fresh from private.doctor_google_place where npi = ${npi}`;
    if (saved?.place_id) return json({ configured: true, place: shape(await details(saved.place_id)) });
    if (saved && saved.fresh) return json({ configured: true, place: null });

    // Search "Dr. First Last" at their nearest listed office
    const [d] = await sql`select d.first_name, d.last_name, l.address1, l.city, l.lat, l.lon
      from public.doctors d left join lateral (select * from public.doctor_locations x where x.npi = d.npi and x.address1 is not null order by x.address1 limit 1) l on true
      where d.npi = ${npi}`;
    if (!d) return json({ error: 'unknown doctor' }, 404);
    const q = ['Dr. ' + [d.first_name, d.last_name].filter(Boolean).join(' '), d.address1, d.city, 'CA'].filter(Boolean).join(', ');
    const p = await search(q, d.lat, d.lon);
    await sql`insert into private.doctor_google_place (npi, place_id, searched_at) values (${npi}, ${p?.id || null}, now())
      on conflict (npi) do update set place_id = excluded.place_id, searched_at = now()`;
    return json({ configured: true, place: p ? shape(p) : null });
  } catch (e) {
    return json({ configured: true, error: String(e).slice(0, 200) }, 502);
  }
});

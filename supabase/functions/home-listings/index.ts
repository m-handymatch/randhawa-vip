// Homes for sale near a member, from the RentCast API (/v1/listings/sale), cached per area for
// 3 days so the plan's monthly request budget lasts (private.take_rentcast_request).
// Stale-while-revalidate: old results are returned at once while a refresh runs in the background.
// Needs the RENTCAST_API_KEY secret. Members get fresh results; visitors only see what's already saved.
// Members' home ZIPs are also refreshed on a schedule every 4 days (private.refresh_home_listings).
// Every field RentCast returns is also kept per listing in private.listing_details, with a daily
// price log (private.listing_price_log), via private.save_listing_details. No extra RentCast calls.
import postgres from 'npm:postgres@3.4.4';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 });
const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
const KEY = Deno.env.get('RENTCAST_API_KEY') || '';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-member-token',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const FRESH_HOURS = 72;
const MILES = 10;

function trim(x: any) {
  return {
    id: x.id, address: x.addressLine1 || x.formattedAddress || null, unit: x.addressLine2 || null,
    city: x.city || null, zip: x.zipCode || null, lat: x.latitude ?? null, lon: x.longitude ?? null,
    type: x.propertyType || null, beds: x.bedrooms ?? null, baths: x.bathrooms ?? null, sqft: x.squareFootage ?? null,
    lot: x.lotSize ?? null, year: x.yearBuilt ?? null, price: x.price ?? null, listed: x.listedDate || null,
    days: x.daysOnMarket ?? null, hoa: x.hoa?.fee ?? null, mls: x.mlsNumber || null,
    agent: x.listingAgent?.name || null, agent_phone: x.listingAgent?.phone || null,
    office: x.listingOffice?.name || null, office_phone: x.listingOffice?.phone || null,
  };
}

async function fetchArea(lat: number, lon: number) {
  const u = new URL('https://api.rentcast.io/v1/listings/sale');
  u.searchParams.set('latitude', String(lat)); u.searchParams.set('longitude', String(lon));
  u.searchParams.set('radius', String(MILES)); u.searchParams.set('status', 'Active'); u.searchParams.set('limit', '200');
  const t0 = Date.now();
  const r = await fetch(u, { headers: { 'X-Api-Key': KEY, accept: 'application/json' }, signal: AbortSignal.timeout(50_000) });
  console.log('home-listings rentcast status', r.status, Date.now() - t0, 'ms');
  if (!r.ok) throw new Error(`RentCast ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const rows = await r.json();
  console.log('home-listings rows', Array.isArray(rows) ? rows.length : typeof rows, Date.now() - t0, 'ms');
  const raw = Array.isArray(rows) ? rows : [];
  const listings = raw.map(trim)
    .sort((a, b) => String(b.listed || '').localeCompare(String(a.listed || '')));
  return { listings, raw };
}

async function refresh(key: string, lat: number, lon: number) {
  const [{ ok }] = await sql`select private.take_rentcast_request() ok`;
  console.log('home-listings budget ok', ok);
  if (!ok) return { error: 'budget' };
  let got;
  try { got = await fetchArea(lat, lon); }
  catch (e) {
    console.error('home-listings', String(e));
    // A failed call shouldn't use up the month's budget
    await sql`update private.rentcast_usage set requests = greatest(requests - 1, 0) where month = to_char(now() at time zone 'America/Los_Angeles', 'YYYY-MM')`;
    throw e;
  }
  const { listings, raw } = got;
  await sql`insert into private.home_listings_cache (area_key, listings, total, fetched_at, updated_at)
    values (${key}, ${sql.json(listings)}, ${listings.length}, now(), now())
    on conflict (area_key) do update set listings = excluded.listings, total = excluded.total, fetched_at = now(), updated_at = now()`;
  // Keep every field RentCast sent, plus today's price, for reports and price history.
  try {
    const [{ n }] = await sql`select private.save_listing_details(${sql.json(raw)}) n`;
    console.log('home-listings details saved', n);
  } catch (e) {
    console.error('home-listings details', String(e)); // never block the listings themselves
  }
  return { listings, fetched_at: new Date().toISOString() };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });
  if (!KEY) return json({ configured: false, listings: [] });

  // Signed-in members use their profile ZIP; the server itself (loader key) can test or pre-warm any ZIP.
  let zip: string | null = null;
  let guest = false;
  const svcKey = req.headers.get('x-load-key');
  if (svcKey) {
    const [k] = await sql`select value from private.app_settings where key = 'doctor_load_key'`;
    if (!k || k.value !== svcKey) return json({ error: 'forbidden' }, 403);
    zip = String((await req.json().catch(() => ({}))).zip || '');
  } else {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = token ? await auth.auth.getUser(token) : { data: null };
    if (u?.user) {
      const [p] = await sql`select zip from public.profiles where id = ${u.user.id}`;
      zip = p?.zip || null;
    } else {
      // Visitors (not signed in): saved results for their ZIP only, never a new paid request.
      zip = String((await req.json().catch(() => ({}))).zip || '');
      guest = true;
      // mylocalcircle.us (Dec 29): a signed-in member looking at their own home ZIP can refresh it, like on localconnect.site
      const mt = req.headers.get('x-member-token') || '';
      const { data: m } = mt ? await auth.auth.getUser(mt) : { data: null };
      if (m?.user) {
        const [p] = await sql`select zip from public.profiles where id = ${m.user.id}`;
        if (p?.zip && p.zip === zip) guest = false;
      }
    }
  }
  if (!zip || !/^\d{5}$/.test(zip)) return json({ configured: true, listings: [], error: 'zip' });
  const [c] = await sql`select c.lat, c.lon from public.zip_zcta z join public.zcta_centroids c on c.zcta = z.zcta where z.zip = ${zip} limit 1`;
  if (!c) return json({ configured: true, listings: [], error: 'zip' });
  const key = `${zip}|${MILES}`;
  console.log('home-listings start', key);

  try {
    const [row] = await sql`select listings, fetched_at, fetched_at > now() - make_interval(hours => ${FRESH_HOURS}) fresh, updated_at > now() - interval '5 minutes' busy
      from private.home_listings_cache where area_key = ${key}`;
    if (row && row.fetched_at) {
      if (!row.fresh && !row.busy && !guest) {
        await sql`update private.home_listings_cache set updated_at = now() where area_key = ${key}`;
        // @ts-ignore EdgeRuntime is provided by Supabase
        EdgeRuntime.waitUntil(refresh(key, c.lat, c.lon).catch(() => {}));
      }
      return json({ configured: true, zip, miles: MILES, fetched_at: row.fetched_at, listings: row.listings });
    }
    if (guest) return json({ configured: true, zip, miles: MILES, listings: [], guest: true });
    const r = await refresh(key, c.lat, c.lon);
    if ('error' in r) return json({ configured: true, zip, miles: MILES, listings: [], error: r.error });
    return json({ configured: true, zip, miles: MILES, fetched_at: r.fetched_at, listings: r.listings });
  } catch (e) {
    return json({ configured: true, zip, listings: [], error: String(e).slice(0, 200) }, 502);
  }
});

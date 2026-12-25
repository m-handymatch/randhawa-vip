// Property tax and sale history for one address, from the RentCast property records API (/v1/properties).
// Kept per address for 180 days in private.property_records, so a home is paid for at most once in that time.
// Members (signed in) can start a new lookup, within the plan's monthly budget (private.take_rentcast_request).
// Visitors only see what's already saved. Owner names are never kept or returned.
// Dec 24: { kind: 'value' } asks instead for RentCast's value estimate (/v1/avm/value) with up to 5 comparable
// listings, kept for 30 days per address in the same row (value, value_at). Same member rule and monthly budget.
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
const FRESH_DAYS = 180, VALUE_DAYS = 30;

function keyOf(a: string) {
  return a.toUpperCase().replace(/[.,#]/g, ' ').replace(/\bUSA?$/, '').replace(/\s+/g, ' ').trim();
}
function trim(x: any) {
  const yrs = (o: any) => Object.values(o || {}).map((v: any) => v).filter(Boolean).sort((a: any, b: any) => (b.year || 0) - (a.year || 0));
  const hist = Object.values(x.history || {}).map((h: any) => ({ date: h.date || h.listedDate || h.removedDate || null, event: h.event || null, price: h.price ?? null }))
    .filter((h: any) => h.date).sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
  return {
    address: x.formattedAddress || null, apn: x.assessorID || null, county: x.county || null, legal: x.legalDescription || null,
    type: x.propertyType || null, beds: x.bedrooms ?? null, baths: x.bathrooms ?? null, sqft: x.squareFootage ?? null,
    lot: x.lotSize ?? null, year: x.yearBuilt ?? null, zoning: x.zoning || null, subdivision: x.subdivision || null,
    hoa: x.hoa?.fee ?? null, owner_occupied: x.ownerOccupied ?? null,
    last_sale_date: x.lastSaleDate || null, last_sale_price: x.lastSalePrice ?? null,
    features: x.features ? { floors: x.features.floorCount ?? null, garage: x.features.garage ?? null, garage_spaces: x.features.garageSpaces ?? null,
      pool: x.features.pool ?? null, fireplace: x.features.fireplace ?? null, cooling: x.features.coolingType || (x.features.cooling ? 'Yes' : null),
      heating: x.features.heatingType || (x.features.heating ? 'Yes' : null), roof: x.features.roofType || null, units: x.features.unitCount ?? null } : null,
    assessments: yrs(x.taxAssessments).map((a: any) => ({ year: a.year, value: a.value ?? null, land: a.land ?? null, improvements: a.improvements ?? null })),
    taxes: yrs(x.propertyTaxes).map((t: any) => ({ year: t.year, total: t.total ?? null })),
    history: hist,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });
  if (!KEY) return json({ configured: false });
  const body = await req.json().catch(() => ({}));
  const address = String(body.address || '').slice(0, 200).trim();
  if (address.length < 8) return json({ error: 'address' }, 400);
  const key = keyOf(address);
  const token = String(req.headers.get('x-member-token') || '');
  if (body.kind === 'value') return valueLookup(address, key, token, json);

  const [row] = await sql`select record, found, fetched_at, fetched_at > now() - make_interval(days => ${FRESH_DAYS}) fresh from private.property_records where addr_key = ${key} and fetched_at > 'epoch'::timestamptz`;   // value-only rows don't count
  if (row && row.fresh) return json({ configured: true, found: row.found, fetched_at: row.fetched_at, record: row.record });

  // A new lookup costs a paid request: members only.
  const { data: u } = token ? await auth.auth.getUser(token) : { data: null };
  if (!u?.user) return json({ configured: true, member_only: true, ...(row ? { found: row.found, fetched_at: row.fetched_at, record: row.record } : {}) });

  const [{ ok }] = await sql`select private.take_rentcast_request() ok`;
  if (!ok) return json({ configured: true, error: 'budget' });
  try {
    const url = new URL('https://api.rentcast.io/v1/properties');
    url.searchParams.set('address', address);
    const r = await fetch(url, { headers: { 'X-Api-Key': KEY, accept: 'application/json' }, signal: AbortSignal.timeout(25_000) });
    console.log('property-record status', r.status);
    let rec = null, found = false;
    if (r.ok) { const a = await r.json(); const x = Array.isArray(a) ? a[0] : a; if (x) { rec = trim(x); found = true; } }
    else if (r.status !== 404) throw new Error(`RentCast ${r.status}: ${(await r.text()).slice(0, 160)}`);
    await sql`insert into private.property_records (addr_key, record, found, fetched_at) values (${key}, ${rec ? sql.json(rec) : null}, ${found}, now())
      on conflict (addr_key) do update set record = excluded.record, found = excluded.found, fetched_at = now()`;
    return json({ configured: true, found, fetched_at: new Date().toISOString(), record: rec });
  } catch (e) {
    await sql`update private.rentcast_usage set requests = greatest(requests - 1, 0) where month = to_char(now() at time zone 'America/Los_Angeles', 'YYYY-MM')`;
    console.error('property-record', String(e));
    return json({ configured: true, error: 'lookup' }, 502);
  }
});

function trimValue(v: any) {
  const comps = (v.comparables || []).slice(0, 5).map((c: any) => ({
    address: c.formattedAddress || null, type: c.propertyType || null, beds: c.bedrooms ?? null, baths: c.bathrooms ?? null,
    sqft: c.squareFootage ?? null, year: c.yearBuilt ?? null, price: c.price ?? null, status: c.status || null,
    listed: c.listedDate || null, removed: c.removedDate || null, dom: c.daysOnMarket ?? null,
    mi: typeof c.distance === 'number' ? Math.round(c.distance * 100) / 100 : null, match: typeof c.correlation === 'number' ? Math.round(c.correlation * 100) : null,
  }));
  return { price: v.price ?? null, low: v.priceRangeLow ?? null, high: v.priceRangeHigh ?? null, comps };
}

async function valueLookup(address: string, key: string, token: string, json: (b: unknown, s?: number) => Response) {
  const [row] = await sql`select value, value_at, value_at > now() - make_interval(days => ${VALUE_DAYS}) fresh from private.property_records where addr_key = ${key}`;
  if (row && row.value_at && row.fresh) return json({ configured: true, kind: 'value', value_at: row.value_at, value: row.value, found: !!row.value });
  const { data: u } = token ? await auth.auth.getUser(token) : { data: null };
  if (!u?.user) return json({ configured: true, kind: 'value', member_only: true, ...(row?.value ? { value_at: row.value_at, value: row.value } : {}) });
  const [{ ok }] = await sql`select private.take_rentcast_request() ok`;
  if (!ok) return json({ configured: true, kind: 'value', error: 'budget' });
  try {
    const url = new URL('https://api.rentcast.io/v1/avm/value');
    url.searchParams.set('address', address);
    url.searchParams.set('compCount', '5');
    const r = await fetch(url, { headers: { 'X-Api-Key': KEY, accept: 'application/json' }, signal: AbortSignal.timeout(25_000) });
    console.log('property-value status', r.status);
    let val = null;
    if (r.ok) { const v = await r.json(); if (v && v.price) val = trimValue(v); }
    else if (r.status !== 404) throw new Error(`RentCast ${r.status}: ${(await r.text()).slice(0, 160)}`);
    await sql`insert into private.property_records (addr_key, found, fetched_at, value, value_at) values (${key}, false, 'epoch'::timestamptz, ${val ? sql.json(val) : null}, now())
      on conflict (addr_key) do update set value = excluded.value, value_at = now()`;
    return json({ configured: true, kind: 'value', value_at: new Date().toISOString(), value: val, found: !!val });
  } catch (e) {
    await sql`update private.rentcast_usage set requests = greatest(requests - 1, 0) where month = to_char(now() at time zone 'America/Los_Angeles', 'YYYY-MM')`;
    console.error('property-value', String(e));
    return json({ configured: true, kind: 'value', error: 'lookup' }, 502);
  }
}

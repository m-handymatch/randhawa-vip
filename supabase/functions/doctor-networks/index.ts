// Looks up a doctor (by NPI) in insurers' public provider directories (CMS-required
// Da Vinci Plan-Net FHIR APIs) and caches the answer in public.doctor_networks for 30 days.
// Members only: the caller must be signed in.
import postgres from 'npm:postgres@3.4.4';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const KAISER = 'https://kpx-service-bus.kp.org/service/hp/mhpo/healthplanproviderv1rc';
const HUMANA = 'https://fhir.humana.com/api';
const FRESH_DAYS = 30;

type Result = { payer: string; in_network: boolean; networks: string[]; accepting: string | null };

async function fhir(u: string, ms = 25_000) {
  const r = await fetch(u, { headers: { accept: 'application/fhir+json' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(u).host} ${r.status}`);
  return await r.json();
}

const tidy = (s: string) => s.replace(/_/g, ' ').replace(/\s+/g, ' ').replace(/\bCN\b$/, '').trim();

// Plan-Net "newpatients" extension: newpt (taking new patients), existptonly / existptfam
// (existing patients or their families only), nopt (not taking patients).
// If any listing says new patients are welcome, the doctor is taking new patients.
function accepting(roles: any[]): string | null {
  let yes = false, existing = false, no = false;
  for (const r of roles) for (const e of r.extension || []) {
    if (!String(e.url).endsWith('/newpatients')) continue;
    for (const x of e.extension || []) {
      const code = x.valueCodeableConcept?.coding?.[0]?.code;
      if (code === 'newpt') yes = true;
      else if (code === 'existptonly' || code === 'existptfam') existing = true;
      else if (code === 'nopt') no = true;
    }
  }
  return yes ? 'Taking new patients' : existing ? 'Existing patients only' : no ? 'Not taking new patients' : null;
}

async function kaiser(npi: string): Promise<Result> {
  const b = await fhir(`${KAISER}/PractitionerRole?practitioner.identifier=${npi}&_include=PractitionerRole:network&_count=50`);
  const entries = b.entry || [];
  const roles = entries.filter((e: any) => e.resource?.resourceType === 'PractitionerRole').map((e: any) => e.resource);
  const nets = new Set<string>();
  for (const e of entries) {
    const r = e.resource;
    if (r?.resourceType === 'Organization' && r.name) nets.add(tidy(r.name));
  }
  if (!nets.size) for (const r of roles) for (const x of r.extension || []) {
    const v = x.valueReference?.identifier?.value || x.valueReference?.display;
    if (String(x.url).endsWith('/network-reference') && v) nets.add(tidy(v));
  }
  return { payer: 'Kaiser Permanente', in_network: roles.length > 0, networks: [...nets].sort(), accepting: accepting(roles) };
}

async function humana(npi: string): Promise<Result> {
  const p = await fhir(`${HUMANA}/Practitioner?identifier=${npi}&_count=5`);
  const ids: string[] = (p.entry || []).map((e: any) => e.resource?.id).filter(Boolean).slice(0, 3);
  const roles: any[] = [];
  await Promise.all(ids.map(async (id) => {
    const b = await fhir(`${HUMANA}/PractitionerRole?practitioner=Practitioner/${id}&_count=50`, 35_000);
    for (const e of b.entry || []) if (e.resource?.resourceType === 'PractitionerRole') roles.push(e.resource);
  }));
  const nets = new Set<string>();
  for (const r of roles) for (const x of r.extension || []) {
    if (String(x.url).endsWith('/network-reference') && x.valueReference?.display) nets.add(tidy(x.valueReference.display));
  }
  return { payer: 'Humana', in_network: roles.length > 0 || ids.length > 0, networks: [...nets].sort(), accepting: accepting(roles) };
}

const PAYERS: Record<string, (npi: string) => Promise<Result>> = { 'Kaiser Permanente': kaiser, 'Humana': humana };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json' } });

  // Signed-in members, or the server itself (loader key) for checks and pre-warming
  const svcKey = req.headers.get('x-load-key');
  let ok = false;
  if (svcKey) {
    const [k] = await sql`select value from private.app_settings where key = 'doctor_load_key'`;
    ok = !!k && k.value === svcKey;
  } else {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await auth.auth.getUser(token);
    ok = !!u?.user;
  }
  if (!ok) return json({ error: 'sign in required' }, 401);

  const { npi, refresh } = await req.json().catch(() => ({}));
  if (!/^\d{10}$/.test(String(npi || ''))) return json({ error: 'bad npi' }, 400);
  const known = await sql`select 1 from public.doctors where npi = ${npi}`;
  if (!known.length) return json({ error: 'unknown doctor' }, 404);

  const cached = await sql`select payer, in_network, networks, accepting, checked_at from public.doctor_networks
    where npi = ${npi} and checked_at > now() - make_interval(days => ${FRESH_DAYS})`;
  const have = new Set(cached.map((r: any) => r.payer));
  const todo = Object.keys(PAYERS).filter((p) => refresh === true ? true : !have.has(p));

  const errors: string[] = [];
  const fresh = (await Promise.all(todo.map(async (p) => {
    try { return await PAYERS[p](npi); } catch (e) { errors.push(`${p}: ${String(e).slice(0, 120)}`); return null; }
  }))).filter(Boolean) as Result[];

  for (const r of fresh) {
    await sql`insert into public.doctor_networks (npi, payer, in_network, networks, accepting, checked_at)
      values (${npi}, ${r.payer}, ${r.in_network}, ${r.networks}, ${r.accepting}, now())
      on conflict (npi, payer) do update set in_network = excluded.in_network, networks = excluded.networks, accepting = excluded.accepting, checked_at = now()`;
  }
  const all = await sql`select payer, in_network, networks, accepting, checked_at from public.doctor_networks where npi = ${npi} order by payer`;
  return json({ npi, networks: all, errors });
});

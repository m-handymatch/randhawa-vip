// Loads California doctors, facilities and affiliations from the CMS Provider Data Catalog.
// pg_cron calls this every minute while work remains (private.kick_doctor_load); each call
// works for about a minute, then saves its place in private.doctor_load.
import postgres from 'npm:postgres@3.4.4';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 });
const API = 'https://data.cms.gov/provider-data/api/1/datastore/query/';
const PAGE = 1500;
const BUDGET_MS = 55_000;

type Job = { job: string; next_offset: number; total: number | null; gen: number; status: string; dataset: string | null };

// Yearly Medicare files get a new dataset ID each performance year ("PY 2024 ..."), so find the latest by title.
const YEARLY: Record<string, RegExp> = {
  group_survey: /^PY (\d{4}) Group Public Reporting: Patient Experience$/,
  quality_clinicians: /^PY (\d{4}) Clinician Public Reporting: MIPS Measures and Attestations$/,
};
async function latestDataset(job: string): Promise<{ id: string; year: number }> {
  const term = job === 'group_survey' ? 'Group Public Reporting Patient Experience' : 'Clinician Public Reporting MIPS Measures and Attestations';
  const r = await fetch(`https://data.cms.gov/provider-data/api/1/search?fulltext=${encodeURIComponent(term)}&page-size=50`, { signal: AbortSignal.timeout(30_000) });
  const j = await r.json();
  let best: { id: string; year: number } | null = null;
  for (const d of Object.values(j.results || {}) as any[]) {
    const m = String(d.title || '').match(YEARLY[job]);
    if (m && (!best || +m[1] > best.year)) best = { id: d.identifier, year: +m[1] };
  }
  if (!best) throw new Error('no dataset found for ' + job);
  return best;
}

const FAC: Record<string, { id: string; ccn: string; name: string; city: string; zip: string; type: string }> = {
  fac_hospital:   { id: 'xubh-q36u', ccn: 'facility_id', name: 'facility_name', city: 'citytown', zip: 'zip_code', type: 'Hospital' },
  fac_nursing:    { id: '4pq5-n9py', ccn: 'cms_certification_number_ccn', name: 'provider_name', city: 'citytown', zip: 'zip_code', type: 'Nursing home' },
  fac_homehealth: { id: '6jpm-sxkc', ccn: 'cms_certification_number_ccn', name: 'provider_name', city: 'citytown', zip: 'zip_code', type: 'Home health agency' },
  fac_hospice:    { id: 'yc9t-dgbk', ccn: 'cms_certification_number_ccn', name: 'facility_name', city: 'citytown', zip: 'zip_code', type: 'Hospice' },
  fac_dialysis:   { id: '23ew-n7w9', ccn: 'cms_certification_number_ccn', name: 'facility_name', city: 'citytown', zip: 'zip_code', type: 'Dialysis facility' },
  fac_irf:        { id: '7t8x-u3ir', ccn: 'cms_certification_number_ccn', name: 'provider_name', city: 'citytown', zip: 'zip_code', type: 'Inpatient rehabilitation facility' },
  fac_ltch:       { id: 'azum-44iv', ccn: 'cms_certification_number_ccn', name: 'provider_name', city: 'citytown', zip: 'zip_code', type: 'Long-term care hospital' },
};

const CLIN_PROPS = ['npi','provider_first_name','provider_middle_name','provider_last_name','suff','gndr','cred','med_sch','grd_yr','pri_spec','sec_spec_all','telehlth','facility_name','org_pac_id','num_org_mem','adr_ln_1','adr_ln_2','ln_2_sprs','citytown','state','zip_code','telephone_number','ind_assgn','adrs_id'];

function url(id: string, offset: number, opts: { props?: string[]; conds?: [string, string, string?][]; sorts?: string[] }) {
  const p = new URLSearchParams({ limit: String(PAGE), offset: String(offset), schema: 'false', count: 'true', keys: 'true' });
  (opts.props || []).forEach((x, i) => p.append(`properties[${i}]`, x));
  (opts.conds || []).forEach(([prop, val, op], i) => { p.append(`conditions[${i}][property]`, prop); p.append(`conditions[${i}][value]`, val); if (op) p.append(`conditions[${i}][operator]`, op); });
  (opts.sorts || []).forEach((x, i) => { p.append(`sorts[${i}][property]`, x); p.append(`sorts[${i}][order]`, 'asc'); });
  return `${API}${id}/0?${p}`;
}

async function getPage(u: string) {
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(30_000) });
      if (r.ok) return await r.json() as { results: Record<string, string>[]; count: number };
      if (r.status < 500) throw new Error(`CMS ${r.status}: ${(await r.text()).slice(0, 200)}`);
    } catch (e) { if (a === 2) throw e; }
    await new Promise((s) => setTimeout(s, 1500 * (a + 1)));
  }
  throw new Error('unreachable');
}

const t = (s?: string) => { const v = (s ?? '').trim(); return v === '' ? null : v; };
const SMALL = new Set(['of', 'and', 'the', 'for', 'at', 'in', 'on', 'de', 'la', 'del', 'y']);
const UPPER = new Set(['md', 'do', 'np', 'pa', 'llc', 'inc', 'pc', 'ii', 'iii', 'iv', 'ucsf', 'ucla', 'uc', 'usc', 'llp', 'pllc', 'ca', 'us', 'usa', 'mdpc', 'apc', 'amc', 'va', 'po']);
function title(s?: string) {
  const v = t(s); if (!v) return null;
  let first = true;
  return v.toLowerCase().replace(/[a-z0-9']+/g, (w) => {
    let out = UPPER.has(w) ? w.toUpperCase() : (!first && SMALL.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1);
    out = out.replace(/^([OD]')([a-z])/, (_m, a, b) => a + b.toUpperCase()).replace(/^(Mc)([a-z])/, (_m, a, b) => a + b.toUpperCase());
    first = false; return out;
  });
}

async function doFacilities(job: Job, rows: Record<string, string>[]) {
  const c = FAC[job.job];
  const recs = new Map<string, any>();
  for (const r of rows) {
    const ccn = t(r[c.ccn]); const name = t(r[c.name]);
    if (!ccn || !name) continue;
    recs.set(ccn, { ccn, name: title(name), facility_type: c.type, city: title(r[c.city]), state: t(r.state), zip5: (t(r[c.zip]) || '').slice(0, 5) || null, gen: job.gen });
  }
  if (!recs.size) return;
  const list = [...recs.values()];
  if (job.job === 'fac_hospital') {
    await sql`insert into public.facilities ${sql(list)} on conflict (ccn) do update set name = excluded.name, facility_type = excluded.facility_type, city = excluded.city, state = excluded.state, zip5 = excluded.zip5, gen = excluded.gen`;
  } else {
    // Hospitals win when a number appears in more than one list
    await sql`insert into public.facilities ${sql(list)} on conflict (ccn) do update set name = case when public.facilities.facility_type = 'Hospital' and public.facilities.gen = excluded.gen then public.facilities.name else excluded.name end,
      facility_type = case when public.facilities.facility_type = 'Hospital' and public.facilities.gen = excluded.gen then public.facilities.facility_type else excluded.facility_type end,
      city = excluded.city, state = excluded.state, zip5 = excluded.zip5, gen = excluded.gen`;
  }
}

async function doClinicians(job: Job, rows: Record<string, string>[]) {
  const docs = new Map<string, any>();
  const locs = new Map<string, any>();
  for (const r of rows) {
    const npi = t(r.npi); if (!npi) continue;
    const others = (t(r.sec_spec_all) || '').split(',').map((s) => title(s)).filter((s) => s) as string[];
    docs.set(npi, {
      npi, first_name: title(r.provider_first_name), middle_name: title(r.provider_middle_name), last_name: title(r.provider_last_name), suffix: t(r.suff),
      credential: t(r.cred), gender: t(r.gndr), med_school: title(r.med_sch), grad_year: Number(r.grd_yr) || null,
      specialty: title(r.pri_spec), other_specialties: others, telehealth: r.telehlth === 'Y', gen: job.gen, updated_at: new Date(),
    });
    const key = `${npi}|${r.adrs_id || ''}|${r.org_pac_id || ''}`;
    locs.set(key, {
      npi, adrs_id: r.adrs_id || '', org_pac_id: r.org_pac_id || '', group_name: title(r.facility_name), group_size: Number(r.num_org_mem) || null,
      address1: title(r.adr_ln_1), address2: r.ln_2_sprs === 'Y' ? null : title(r.adr_ln_2), city: title(r.citytown), state: t(r.state),
      zip5: (t(r.zip_code) || '').slice(0, 5) || null, phone: t(r.telephone_number), accepts_medicare_rate: r.ind_assgn === 'Y' ? true : r.ind_assgn === 'M' ? null : false, gen: job.gen,
    });
  }
  if (docs.size) await sql`insert into public.doctors ${sql([...docs.values()])} on conflict (npi) do update set first_name = excluded.first_name, middle_name = excluded.middle_name, last_name = excluded.last_name, suffix = excluded.suffix, credential = excluded.credential, gender = excluded.gender, med_school = excluded.med_school, grad_year = excluded.grad_year, specialty = excluded.specialty, other_specialties = excluded.other_specialties, telehealth = excluded.telehealth, gen = excluded.gen, updated_at = excluded.updated_at`;
  // lat/lon are filled by the doctor_locations_geo trigger
  if (locs.size) await sql`insert into public.doctor_locations ${sql([...locs.values()])} on conflict (npi, adrs_id, org_pac_id) do update set group_name = excluded.group_name, group_size = excluded.group_size, address1 = excluded.address1, address2 = excluded.address2, city = excluded.city, state = excluded.state, zip5 = excluded.zip5, phone = excluded.phone, accepts_medicare_rate = excluded.accepts_medicare_rate, gen = excluded.gen`;
}

async function doGroupSurvey(job: Job, rows: Record<string, string>[]) {
  const year = Number((job.dataset || '').split('|')[1]) || null;
  const recs = new Map<string, any>();
  for (const r of rows) {
    const id = t(r.org_pac_id), cd = t(r.measure_cd), title_ = t(r.measure_title);
    if (!id || !cd || !title_) continue;
    recs.set(`${id}|${cd}`, { org_pac_id: id, group_name: title(r.facility_name), measure_cd: cd,
      measure_title: title_.replace(/^CAHPS for MIPS SSM:\s*/i, ''), score: Number(r.prf_rate) || null, patients: Number(r.patient_count) || null, year, gen: job.gen });
  }
  if (recs.size) await sql`insert into public.group_patient_survey ${sql([...recs.values()])} on conflict (org_pac_id, measure_cd) do update set group_name = excluded.group_name, measure_title = excluded.measure_title, score = excluded.score, patients = excluded.patients, year = excluded.year, gen = excluded.gen`;
}

async function doQuality(job: Job, rows: Record<string, string>[]) {
  const year = Number((job.dataset || '').split('|')[1]) || null;
  const recs = new Map<string, any>();
  for (const r of rows) {
    const npi = t(r.npi), cd = t(r.measure_cd), stars = Number(r.star_value);
    if (!npi || !cd || !(stars >= 1 && stars <= 5)) continue;
    recs.set(`${npi}|${cd}`, { npi, measure_cd: cd, measure_title: t(r.measure_title) || cd, stars, rate: Number(r.prf_rate) || null, patients: Number(r.patient_count) || null, year, gen: job.gen });
  }
  if (!recs.size) return;
  // Keep only doctors we list (California)
  const npis = [...new Set([...recs.values()].map((x) => x.npi))];
  const known = new Set((await sql`select npi from public.doctors where npi = any(${npis})`).map((x: any) => x.npi));
  const keep = [...recs.values()].filter((x) => known.has(x.npi));
  if (keep.length) await sql`insert into public.doctor_quality ${sql(keep)} on conflict (npi, measure_cd) do update set measure_title = excluded.measure_title, stars = excluded.stars, rate = excluded.rate, patients = excluded.patients, year = excluded.year, gen = excluded.gen`;
}

async function doAffiliations(job: Job, rows: Record<string, string>[]) {
  const recs = new Map<string, any>();
  for (const r of rows) {
    const npi = t(r.npi); const ccn = t(r.facility_affiliations_certification_number);
    if (!npi || !ccn) continue;
    recs.set(`${npi}|${ccn}`, { npi, ccn, facility_type: t(r.facility_type), gen: job.gen });
  }
  if (recs.size) await sql`insert into public.doctor_facilities ${sql([...recs.values()])} on conflict (npi, ccn) do update set facility_type = excluded.facility_type, gen = excluded.gen`;
}

function pageUrl(job: Job, offset: number) {
  const f = FAC[job.job];
  const ds = (job.dataset || '').split('|')[0];
  if (job.job === 'group_survey') return url(ds, offset, { props: ['org_pac_id', 'facility_name', 'measure_cd', 'measure_title', 'prf_rate', 'patient_count'], sorts: ['org_pac_id', 'measure_cd'] });
  if (job.job === 'quality_clinicians') return url(ds, offset, { props: ['npi', 'measure_cd', 'measure_title', 'star_value', 'prf_rate', 'patient_count'], conds: [['star_value', '', '<>']], sorts: ['npi', 'measure_cd'] });
  if (f) return url(f.id, offset, { props: [f.ccn, f.name, f.city, f.zip, 'state'], sorts: [f.ccn] });
  if (job.job === 'clinicians_ca') return url('mj5m-pzi6', offset, { props: CLIN_PROPS, conds: [['state', 'CA']], sorts: ['npi', 'adrs_id', 'org_pac_id'] });
  // California facilities have certification numbers starting with 05
  return url('27ea-46a8', offset, { props: ['npi', 'facility_type', 'facility_affiliations_certification_number'], conds: [['facility_affiliations_certification_number', '05%', 'LIKE']], sorts: ['npi', 'facility_affiliations_certification_number'] });
}

async function finalize() {
  const [{ gen }] = await sql`select max(gen) gen from private.doctor_load`;
  await sql`delete from public.doctor_locations where gen < ${gen}`;
  await sql`delete from public.doctor_facilities where gen < ${gen}`;
  await sql`delete from public.doctors where gen < ${gen}`;
  await sql`delete from public.facilities where gen < ${gen}`;
  await sql`delete from public.doctor_quality where gen < ${gen}`;
  await sql`delete from public.group_patient_survey where gen < ${gen}`;
  await sql`analyze public.doctors, public.doctor_locations, public.doctor_facilities, public.facilities, public.doctor_quality, public.group_patient_survey`;
}

Deno.serve(async (req) => {
  const started = Date.now();
  const [{ value: key }] = await sql`select value from private.app_settings where key = 'doctor_load_key'`;
  if (!key || req.headers.get('x-load-key') !== key) return new Response('forbidden', { status: 403 });

  const log: string[] = [];
  while (Date.now() - started < BUDGET_MS) {
    // Claim the next unfinished job (one worker at a time)
    const claimed = await sql<Job[]>`update private.doctor_load set lock_until = now() + interval '3 minutes', status = 'running', started_at = coalesce(started_at, now()), updated_at = now()
      where job = (select job from private.doctor_load where status in ('pending','running') and (lock_until is null or lock_until < now()) order by sort limit 1)
      returning job, next_offset, total, gen, status, dataset`;
    if (!claimed.length) {
      const left = await sql`select count(*)::int n from private.doctor_load where status <> 'done'`;
      if (left[0].n === 0) {
        const [{ need }] = await sql`select not exists(select 1 from private.app_settings where key = 'doctor_finalized_gen' and value = (select max(gen)::text from private.doctor_load)) need`;
        if (need) { await finalize(); await sql`insert into private.app_settings (key, value) values ('doctor_finalized_gen', (select max(gen)::text from private.doctor_load)) on conflict (key) do update set value = excluded.value`; log.push('finalized'); }
      }
      break;
    }
    const job = claimed[0];
    try {
      // Yearly files: pick the newest dataset when a load starts
      if (YEARLY[job.job] && (job.next_offset === 0 || !job.dataset)) {
        const d = await latestDataset(job.job);
        job.dataset = `${d.id}|${d.year}`;
        await sql`update private.doctor_load set dataset = ${job.dataset} where job = ${job.job}`;
      }
      let offset = job.next_offset;
      while (Date.now() - started < BUDGET_MS) {
        const page = await getPage(pageUrl(job, offset));
        const rows = page.results || [];
        if (FAC[job.job]) await doFacilities(job, rows);
        else if (job.job === 'clinicians_ca') await doClinicians(job, rows);
        else if (job.job === 'group_survey') await doGroupSurvey(job, rows);
        else if (job.job === 'quality_clinicians') await doQuality(job, rows);
        else await doAffiliations(job, rows);
        offset += rows.length;
        const done = rows.length < PAGE || offset >= page.count;
        await sql`update private.doctor_load set next_offset = ${offset}, total = ${page.count}, status = ${done ? 'done' : 'running'}, finished_at = ${done ? new Date() : null}, lock_until = ${done ? null : new Date(Date.now() + 180_000)}, note = null, updated_at = now() where job = ${job.job}`;
        log.push(`${job.job} ${offset}/${page.count}`);
        if (done) break;
      }
      await sql`update private.doctor_load set lock_until = null where job = ${job.job} and status = 'running'`;
    } catch (e) {
      await sql`update private.doctor_load set note = ${String(e).slice(0, 500)}, lock_until = now() + interval '2 minutes', updated_at = now() where job = ${job.job}`;
      log.push(`${job.job} error ${String(e).slice(0, 200)}`);
      break;
    }
  }
  return new Response(JSON.stringify({ ms: Date.now() - started, log }), { headers: { 'content-type': 'application/json' } });
});

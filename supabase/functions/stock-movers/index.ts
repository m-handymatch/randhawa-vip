// mylocalcircle.us: Your money's top 5 winners and losers among the S&P 500 (Dec 29).
//  - Company list: the public S&P 500 list (github.com/datasets/s-and-p-500-companies), refreshed weekly.
//  - Prices and returns: Finnhub (key FINNHUB_KEY; free plan, 60 calls a minute). A one-a-minute background step reads
//    36 companies at a time into private.stock_px, so visitors only ever read saved numbers.
//  - Week and month: Finnhub's own returns lag by a day or two, so each day's move is kept in private.stock_day (45 days)
//    and added up here once there are 5 days / the whole month; until then Finnhub's figures are used and marked late.
// GET -> { day, wk, mo: { up: [5], dn: [5], n } , at }. Nothing about visitors is kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
function cors(origin: string | null): Record<string, string> {
  return { "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
async function key(): Promise<string> {
  const [v] = await sql`select decrypted_secret s from vault.decrypted_secrets where name = 'key:FINNHUB_KEY'`.catch(() => []);
  return String(v?.s || Deno.env.get("FINNHUB_KEY") || "").trim();
}
// the most recent weekday moment at hh:mm New York time
function lastET(h: number, m: number): Date {
  const now = new Date(), ny = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" })), t = new Date(ny);
  t.setHours(h, m, 0, 0);
  while (t > ny || t.getDay() === 0 || t.getDay() === 6) t.setDate(t.getDate() - 1);
  return new Date(now.getTime() - (ny.getTime() - t.getTime()));
}
function isOpen(): boolean {
  const ny = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" })), m = ny.getHours() * 60 + ny.getMinutes();
  return ny.getDay() > 0 && ny.getDay() < 6 && m >= 570 && m < 980;
}
function csvRow(l: string): string[] {
  return (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim());
}
async function companies() {
  const [c] = await sql`select fetched_at from private.legis_cache where state = 'STK:list'`;
  if (c && Date.now() - +new Date(c.fetched_at) < 7 * 864e5) return;
  const r = await fetch("https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv", { signal: AbortSignal.timeout(15000) });
  const L = r.ok ? (await r.text()).trim().split(/\r?\n/).slice(1).map(csvRow).filter((x) => /^[A-Z.]{1,6}$/.test(x[0]) && x[1]).map((x) => ({ sym: x[0], name: x[1] })) : [];
  if (L.length < 480) return;
  await sql`insert into private.stock_px ${sql(L, "sym", "name")} on conflict (sym) do update set name = excluded.name`;
  await sql`delete from private.stock_day where d < current_date - 45`;
  await sql`delete from private.stock_px where sym <> all(${L.map((x) => x.sym)})`;
  await sql`insert into private.legis_cache (state, fetched_at) values ('STK:list', now()) on conflict (state) do update set fetched_at = now()`;
}
const num = (v: unknown) => (v == null || !isFinite(+(v as number)) ? null : +(v as number));
async function step(): Promise<string> {
  const got = await sql`insert into private.legis_cache (state, fetched_at) values ('STK:lock', now()) on conflict (state) do update set fetched_at = now()
    where private.legis_cache.fetched_at < now() - interval '50 seconds' returning state`;
  if (!got.length) return "busy";
  const k = await key(); if (!k) return "no key";
  await companies().catch(() => {});
  const N = 36, qOld = isOpen() ? new Date(Date.now() - 10 * 60e3) : lastET(16, 20), mOld = new Date(Math.max(+lastET(18, 0), +lastET(6, 0)));
  const M = await sql`select sym from private.stock_px where m_at is null or m_at < ${mOld} order by m_at nulls first limit ${N}`;
  const Q = await sql`select sym from private.stock_px where q_at is null or q_at < ${qOld} order by q_at nulls first limit ${N}`;
  // both waiting: mostly prices, some returns; otherwise the whole minute goes to whichever is waiting
  const q = Q.slice(0, Math.max(N - 10, N - M.length)), m = M.slice(0, N - q.length);
  const get = async (u: string) => { const r = await fetch("https://finnhub.io/api/v1/" + u, { headers: { "X-Finnhub-Token": k }, signal: AbortSignal.timeout(10000) }).catch(() => null); return r && r.ok ? await r.json().catch(() => null) : null; };
  const jobs: (() => Promise<unknown>)[] = [];
  for (const { sym } of q) jobs.push(async () => {
    const j = await get("quote?symbol=" + encodeURIComponent(sym)); if (!j) return;
    if (!j.c || !j.t) return sql`update private.stock_px set q_at = now() where sym = ${sym}`;
    const d = new Date(j.t * 1000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    if (num(j.dp) != null) await sql`insert into private.stock_day (d, sym, pct) values (${d}, ${sym}, ${+j.dp}) on conflict (d, sym) do update set pct = excluded.pct`;
    return sql`update private.stock_px set price = ${+j.c}, day = ${num(j.dp)}, t = ${new Date(j.t * 1000)}, q_at = now() where sym = ${sym}`;
  });
  for (const { sym } of m) jobs.push(async () => {
    const j = await get("stock/metric?metric=price&symbol=" + encodeURIComponent(sym)); if (!j) return;
    const x = j.metric || {};
    return sql`update private.stock_px set wk = ${num(x["5DayPriceReturnDaily"])}, mo = ${num(x["monthToDatePriceReturnDaily"])}, m_at = now() where sym = ${sym}`;
  });
  for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map((f) => f().catch(() => null)));
  return q.length + " prices, " + m.length + " returns";
}
let memo: { at: number; v: unknown } | null = null;
async function movers() {
  if (memo && Date.now() - memo.at < 60e3) return memo.v;
  const R = await sql`select sym, name, price::float8 price, day::float8 "day", wk::float8 wk, mo::float8 mo, t, m_at from private.stock_px where price is not null`;
  // our own running totals: a day counts once most companies have a price for it
  const days = (await sql`select d::text d from private.stock_day group by d having count(*) > 400 order by d desc`).map((x) => x.d as string);
  const first = days[0] ? days[0].slice(0, 7) + "-01" : "";
  let wkOwn = false, moOwn = false;
  const sum = async (list: string[]) => new Map((await sql`select sym, ((exp(sum(ln(1 + pct / 100))) - 1) * 100)::float8 p from private.stock_day where d = any(${list}::text[]::date[]) and pct > -100 group by sym having count(*) = ${list.length}`).map((x) => [x.sym, x.p]));
  // a fault here falls back to Finnhub's figures instead of emptying the panel
  const own = async (k: "wk" | "mo", list: string[]) => { const m = await sum(list).catch((e) => { console.error(e); return new Map(); }); if (m.size < 400) return false; for (const r of R) r[k] = m.get(r.sym) ?? null; return true; };
  if (days.length >= 5) wkOwn = await own("wk", days.slice(0, 5));
  if (first && days[days.length - 1] < first) moOwn = await own("mo", days.filter((d) => d >= first));
  const newest = Math.max(0, ...R.map((r) => +new Date(r.t))), fresh = R.filter((r) => +new Date(r.t) > newest - 18 * 3600e3);
  const top = (k: string, L: typeof R) => {
    // one spot per company: Fox, Alphabet and News Corp are listed twice (two share classes); the first class is kept
    const base = (r: (typeof R)[number]) => r.name.replace(/\s*\(Class [A-Z]\)/i, ""), one = new Map<string, (typeof R)[number]>();
    for (const r of L) if (r[k] != null && (!one.has(base(r)) || r.name < one.get(base(r))!.name)) one.set(base(r), r);
    const S = [...one.values()].sort((a, b) => b[k] - a[k]), o = (r: (typeof R)[number]) => ({ sym: r.sym, name: base(r), price: r.price, pct: r[k] });
    return { up: S.filter((r) => r[k] > 0).slice(0, 5).map(o), dn: S.filter((r) => r[k] < 0).slice(-5).reverse().map(o), n: S.length };
  };
  const v = { day: top("day", fresh), wk: { ...top("wk", R), late: !wkOwn }, mo: { ...top("mo", R), late: !moOwn }, total: R.length, at: newest ? new Date(newest).toISOString() : null, credit: "Finnhub · S&P 500 companies" };
  memo = { at: Date.now(), v };
  return v;
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: h });
  try {
    // the once-a-minute background step; a lock lets it run at most once per 50 seconds however often it is asked for
    if (new URL(req.url).searchParams.get("step")) return new Response(JSON.stringify({ did: await step() }), { headers: { ...h, "Content-Type": "application/json", "Cache-Control": "no-store" } });
    return new Response(JSON.stringify(await movers()), { headers: { ...h, "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } });
  } catch (e) {
    console.error(e); return new Response(JSON.stringify({ error: "unavailable" }), { status: 503, headers: { ...h, "Content-Type": "application/json" } });
  }
});

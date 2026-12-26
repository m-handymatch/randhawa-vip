// mylocalcircle.us: extra context for "How Congress hits your pocket", for one bill and the visitor's state.
// - local: federal money the related agency already spends in the state this fiscal year (USAspending.gov API, public, no key)
// - coverage: news and opinion articles that mention the bill, for bigger bills (Google News search feed, public RSS)
// - cbo: the dollar summary from CBO's cost estimate page, saved for good in private.cbo_estimates and served from there.
//   CBO's site currently turns automated readers away (a "please enable JS" check), so nothing is saved yet; each estimate is
//   tried at most once a day. ?bulk=1 (called every 10 minutes by pg_cron) refreshes CBO's list of estimates for the current Congress
//   and, while CBO's pages can be read, saves up to 60 a batch; while they can't, it checks one page a day and does nothing else.
// The bill's own facts (summary, cost estimate, votes) come from legis-bill. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const UA = { "User-Agent": "mylocalcircle.us bill context (https://mylocalcircle.us/privacy)" };
// Congress.gov policy area → the main federal agency that spends money in that area
const AGENCY: Record<string, string> = {
  "Health": "Department of Health and Human Services", "Social Welfare": "Department of Health and Human Services",
  "Education": "Department of Education", "Transportation and Public Works": "Department of Transportation",
  "Agriculture and Food": "Department of Agriculture", "Armed Forces and National Security": "Department of Defense",
  "Housing and Community Development": "Department of Housing and Urban Development", "Energy": "Department of Energy",
  "Environmental Protection": "Environmental Protection Agency", "Public Lands and Natural Resources": "Department of the Interior",
  "Native Americans": "Department of the Interior", "Crime and Law Enforcement": "Department of Justice",
  "Labor and Employment": "Department of Labor", "Commerce": "Department of Commerce", "Emergency Management": "Department of Homeland Security",
  "Immigration": "Department of Homeland Security", "International Affairs": "Department of State", "Water Resources Development": "Department of Defense",
  "Science, Technology, Communications": "National Aeronautics and Space Administration", "Economics and Public Finance": "Department of the Treasury",
};
const STATES: Record<string, string> = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts",
  MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee",
  TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico" };
const memo: Record<string, { at: number; v: unknown }> = {};

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const safeUrl = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{3,500}$/.test(u) ? u : null);

// the last full federal fiscal year (Oct 1 – Sep 30), so the figure isn't a partial year
function fiscalYear(d = new Date()) { const y = (d.getUTCMonth() >= 9 ? d.getUTCFullYear() + 1 : d.getUTCFullYear()) - 1; return { fy: y, start: (y - 1) + "-10-01", end: y + "-09-30" }; }

async function local(area: string, st: string) {
  const agency = AGENCY[area]; if (!agency || !STATES[st]) return null;
  const k = "l:" + agency + ":" + st; if (memo[k] && Date.now() - memo[k].at < 24 * 3600e3) return memo[k].v;
  const f = fiscalYear(), body = { scope: "place_of_performance", geo_layer: "state", geo_layer_filters: [st],
    filters: { time_period: [{ start_date: f.start, end_date: f.end }], agencies: [{ type: "awarding", tier: "toptier", name: agency }] } };
  const j = await fetch("https://api.usaspending.gov/api/v2/search/spending_by_geography/", { method: "POST", headers: { ...UA, "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }).then((r) => r.json()).catch(() => null);
  const row = (j?.results || [])[0]; if (!row) return null;
  const v = { agency, state: st, state_name: STATES[st], fiscal_year: f.fy, amount: Math.round(Number(row.aggregated_amount) || 0), per_person: Math.round(Number(row.per_capita) || 0),
    url: "https://www.usaspending.gov/search", note: "Contracts, grants, loans and other awards in the last full fiscal year, by place of performance" };
  memo[k] = { at: Date.now(), v }; return v;
}

async function coverage(q: string) {
  const k = "c:" + q; if (memo[k] && Date.now() - memo[k].at < 6 * 3600e3) return memo[k].v;
  // Google News search feed (public RSS; the site's headlines come from Google News too)
  const r = await fetch("https://news.google.com/rss/search?q=" + encodeURIComponent(q + " when:180d") + "&hl=en-US&gl=US&ceid=US:en", { headers: UA, signal: AbortSignal.timeout(12000) }).catch(() => null);
  if (!r || !r.ok) { console.error("bill-extras news", r ? r.status : "no answer"); return []; }
  const x = await r.text(), dec = (t: string) => t.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
  const seen = new Set<string>(), out: { title: string; url: string; source: string; date: string | null; opinion: boolean }[] = [];
  for (const it of x.split("<item>").slice(1)) {
    const url = safeUrl(dec((it.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || "")), src = dec((it.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || "");
    let title = dec((it.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ""); if (src && title.endsWith(" - " + src)) title = title.slice(0, -(src.length + 3));
    const at = (it.match(/<pubDate>([^<]+)<\/pubDate>/) || [])[1];
    if (!url || !title || seen.has(src)) continue;   // one article per outlet, for a spread of sources
    seen.add(src);
    out.push({ title: title.slice(0, 180), url, source: src.slice(0, 60), date: at ? new Date(at).toISOString().slice(0, 10) : null,
      opinion: /\b(opinion|op-ed|editorial|commentary|column|letters?)\b/i.test(title) });
    if (out.length >= 8) break;
  }
  memo[k] = { at: Date.now(), v: out }; return out;
}

async function readCbo(u: string): Promise<{ ok: boolean; sentence: string | null; insignificant: boolean } | null> {
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r || !r.ok) return null;
  const html = await r.text();
  if (/enable JS|disable any ad blocker/i.test(html)) return null;
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
  // the first sentence that gives a dollar amount, e.g. "CBO estimates that implementing the bill would cost $12 million over the 2026-2030 period"
  const m = text.match(/[^.]{0,220}\$\s?[\d.,]+\s*(million|billion|trillion)[^.]{0,220}\./i);
  const none = /(would not|no significant|insignificant|negligible) (effect|cost|budgetary)/i.test(text);
  return { ok: true, sentence: m ? m[0].trim().slice(0, 420) : null, insignificant: !m && none };
}
async function cbo(u: string) {
  const [row] = await sql`select status, sentence, insignificant, fetched_at, tried_at > now() - interval '1 day' recent from private.cbo_estimates where url = ${u}`;
  if (row?.status === "ok") return { ok: true, sentence: row.sentence, insignificant: row.insignificant, checked: row.fetched_at };
  if (row?.recent) return null;
  const v = await readCbo(u).catch(() => null);
  if (v) await sql`insert into private.cbo_estimates (url, status, sentence, insignificant, tried_at, fetched_at) values (${u}, 'ok', ${v.sentence}, ${v.insignificant}, now(), now())
    on conflict (url) do update set status = 'ok', sentence = excluded.sentence, insignificant = excluded.insignificant, tried_at = now(), fetched_at = now()`;
  else await sql`insert into private.cbo_estimates (url, status, tried_at) values (${u}, 'blocked', now()) on conflict (url) do update set status = 'blocked', tried_at = now()`;
  return v ? { ...v, checked: new Date().toISOString() } : null;
}
// one batch of the bulk load: CBO's list of cost estimates for the current Congress, then up to 25 not yet saved
async function bulk() {
  const [st] = await sql`select state, last_try > now() - interval '23 hours' recent from private.cbo_runs where id = 1`;
  if (st?.state === "blocked" && st.recent) return { waiting: true, note: "CBO blocked automated reading at the last daily check" };
  const [run] = await sql`update private.cbo_runs set last_bulk = now() where id = 1 and (last_bulk is null or last_bulk < now() - interval '5 minutes') returning last_bulk`;
  if (!run) return { busy: true };
  const cong = Math.floor((new Date().getUTCFullYear() - 1789) / 2) + 1;
  const rss = await fetch("https://www.cbo.gov/rss/" + cong + "congress-cost-estimates.xml", { headers: UA, signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const items = rss.split("<item").slice(1).map((it) => ({
    url: ((it.match(/<Link>\s*(https:\/\/www\.cbo\.gov\/publication\/\d+)\s*<\/Link>/i) || [])[1] || ""),
    title: ((it.match(/<Title>([\s\S]*?)<\/Title>/i) || [])[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "").trim().slice(0, 300),
    bill: ((it.match(/<Bill_Number>([\s\S]*?)<\/Bill_Number>/i) || [])[1] || "").trim().slice(0, 40),
    date: ((it.match(/<Date>([^<]+)<\/Date>/i) || [])[1] || ""),
  })).filter((x) => x.url);
  for (const x of items) {
    const d = Date.parse(x.date);
    await sql`insert into private.cbo_estimates (url, bill, title, published) values (${x.url}, ${x.bill || null}, ${x.title || null}, ${isFinite(d) ? new Date(d).toISOString().slice(0, 10) : null})
      on conflict (url) do update set bill = coalesce(excluded.bill, private.cbo_estimates.bill), title = coalesce(excluded.title, private.cbo_estimates.title), published = coalesce(excluded.published, private.cbo_estimates.published)`;
  }
  const todo = await sql`select url from private.cbo_estimates where status <> 'ok' order by published desc nulls last limit 60`;
  let saved = 0, blocked = 0;
  const t0 = Date.now();
  for (const t of todo) {
    if (Date.now() - t0 > 110e3) break;
    const v = await readCbo(t.url).catch(() => null);
    if (v) { saved++; await sql`update private.cbo_estimates set status = 'ok', sentence = ${v.sentence}, insignificant = ${v.insignificant}, tried_at = now(), fetched_at = now() where url = ${t.url}`; }
    else { blocked++; await sql`update private.cbo_estimates set status = 'blocked', tried_at = now() where url = ${t.url}`; if (!saved) break; }   // first page blocked: stop, try again tomorrow
    await new Promise((r) => setTimeout(r, 1500));   // gentle on CBO's site
  }
  await sql`update private.cbo_runs set state = ${saved > 0 ? "open" : "blocked"}, last_try = now() where id = 1`;
  const [left] = await sql`select count(*)::int n from private.cbo_estimates where status <> 'ok'`;
  return { listed: items.length, saved, blocked, remaining: left.n, open: saved > 0 };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const q = new URL(req.url).searchParams;
  if (q.get("bulk") === "1") return new Response(JSON.stringify(await bulk().catch((e) => ({ error: String(e) }))), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const area = (q.get("area") || "").slice(0, 80), st = (q.get("st") || "").toUpperCase().slice(0, 2);
  const title = (q.get("title") || "").replace(/["<>]/g, "").trim().slice(0, 120), num = (q.get("num") || "").replace(/[^\w. ]/g, "").slice(0, 20), big = q.get("big") === "1";
  // a short bill name ("ROTOR Act") is searchable; "To amend title II of…" is not, so long generic titles only search the bill number
  const name = /^(to |a bill |a resolution |providing |expressing )/i.test(title) || title.length > 70 ? "" : title;
  const query = name ? '"' + name + '"' : num ? '"' + num + '"' : "";
  const cu = q.get("cbo") || "", cboOk = /^https:\/\/www\.cbo\.gov\/publication\/\d{4,7}$/.test(cu);
  const [loc, cov, cb] = await Promise.all([area && st ? local(area, st).catch(() => null) : null, big && query ? coverage(query).catch(() => []) : [], cboOk ? cbo(cu).catch(() => null) : null]);
  return new Response(JSON.stringify({ local: loc, coverage: cov, searched: big ? query : null, cbo: cb }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
});

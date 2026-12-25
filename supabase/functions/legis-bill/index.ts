// mylocalcircle.us: facts about one bill for the "Bill details" panel: sponsors (with party), recorded votes,
// and for federal bills the Congressional Research Service summary and Congressional Budget Office cost estimates.
//
// LegiScan (LEGISCAN_KEY, CC BY 4.0): getBill + up to 2 getRollCall per bill, cached 3 days in private.legis_bill and
// counted against the same monthly cap as legis-new (private.take_legis_request).
// Congress.gov (CONGRESS_KEY, optional, public domain): summaries and CBO estimates; skipped when the key isn't set.
// Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const LKEY = Deno.env.get("LEGISCAN_KEY") || "", CKEY = Deno.env.get("CONGRESS_KEY") || "";
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const FRESH_HOURS = 72;
const CG_TYPE: Record<string, string> = { HB: "hr", SB: "s", HR: "hres", SR: "sres", HJR: "hjres", SJR: "sjres", HCR: "hconres", SCR: "sconres" };

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const json = (b: unknown, origin: string | null, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=1800" } });
const safeUrl = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{3,400}$/.test(u) ? u : null);
const strip = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

async function ls(op: string, id: number) {
  const [{ ok }] = await sql`select private.take_legis_request() ok`;
  if (!ok) return null;
  const r = await fetch(`https://api.legiscan.com/?key=${encodeURIComponent(LKEY)}&op=${op}&id=${id}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r || !r.ok) return null;
  const j = await r.json().catch(() => null);
  return j && j.status === "OK" ? j : null;
}

// deno-lint-ignore no-explicit-any
async function congressFacts(b: any) {
  if (!CKEY || b.state !== "US") return null;
  const m = String(b.bill_number || "").toUpperCase().match(/^(HB|SB|HR|SR|HJR|SJR|HCR|SCR)(\d+)$/);
  const yr = Number(String(b.session?.year_start || "").slice(0, 4)) || new Date().getFullYear();
  if (!m) return null;
  const cong = Math.floor((yr - 1789) / 2) + 1, path = `${cong}/${CG_TYPE[m[1]]}/${m[2]}`;
  const get = (p: string) => fetch(`https://api.congress.gov/v3/bill/${p}?format=json&api_key=${encodeURIComponent(CKEY)}`, { signal: AbortSignal.timeout(15000) })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [bill, sums] = await Promise.all([get(path), get(path + "/summaries")]);
  // deno-lint-ignore no-explicit-any
  const s = ((sums?.summaries || []) as any[]).sort((a, c) => String(c.updateDate || c.actionDate || "").localeCompare(String(a.updateDate || a.actionDate || "")))[0];
  // deno-lint-ignore no-explicit-any
  const cbo = ((bill?.bill?.cboCostEstimates || []) as any[]).slice(0, 3).map((c) => ({ title: String(c.title || "").slice(0, 200), date: c.pubDate || null,
    note: strip(String(c.description || "")).slice(0, 400), url: safeUrl(c.url) }));
  return {
    summary: s ? { text: strip(String(s.text || "")).slice(0, 1600), stage: String(s.actionDesc || "").slice(0, 80), date: s.actionDate || s.updateDate || null } : null,
    cbo, page: `https://www.congress.gov/bill/${cong}${cong % 10 === 1 && cong % 100 !== 11 ? "st" : cong % 10 === 2 && cong % 100 !== 12 ? "nd" : cong % 10 === 3 && cong % 100 !== 13 ? "rd" : "th"}-congress/${{ hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution", hjres: "house-joint-resolution", sjres: "senate-joint-resolution", hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution" }[CG_TYPE[m[1]]]}/${m[2]}`,
  };
}

async function build(id: number) {
  const g = await ls("getBill", id);
  if (!g?.bill) return null;
  const b = g.bill;
  // deno-lint-ignore no-explicit-any
  const sponsors = ((b.sponsors || []) as any[]).map((p) => ({ name: String(p.name || "").slice(0, 80), party: String(p.party || "").slice(0, 3), role: p.sponsor_type_id === 1 ? "Sponsor" : "Cosponsor", district: String(p.district || "").slice(0, 20) }));
  const parties: Record<string, number> = {};
  sponsors.forEach((p) => { if (p.party) parties[p.party] = (parties[p.party] || 0) + 1; });
  // deno-lint-ignore no-explicit-any
  const rcs = ((b.votes || []) as any[]).sort((a, c) => String(c.date || "").localeCompare(String(a.date || ""))).slice(0, 2);
  const votes = [];
  for (const v of rcs) {
    const rc = await ls("getRollCall", v.roll_call_id);
    const r = rc?.roll_call || v;
    votes.push({ date: r.date || v.date || null, chamber: r.chamber === "H" ? "House" : r.chamber === "S" ? "Senate" : (r.chamber || ""), desc: String(r.desc || v.desc || "").slice(0, 160),
      yea: r.yea ?? null, nay: r.nay ?? null, nv: r.nv ?? null, absent: r.absent ?? null, passed: r.passed === 1 || v.passed === 1 });
  }
  const data = {
    id, state: b.state, number: b.bill_number, title: String(b.title || "").slice(0, 300), description: String(b.description || "").slice(0, 600),
    status_date: b.status_date || null, url: safeUrl(b.url), official: safeUrl(b.state_link),
    sponsors: sponsors.slice(0, 12), sponsor_count: sponsors.length, parties, votes,
    congress: await congressFacts(b).catch(() => null),
  };
  await sql`insert into private.legis_bill (bill_id, fetched_at, data) values (${id}, now(), ${sql.json(data)})
    on conflict (bill_id) do update set fetched_at = now(), data = excluded.data`;
  return data;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  if (!LKEY) return json({ configured: false }, origin);
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return json({ error: "id" }, origin, 400);
  const [row] = await sql`select data, fetched_at > now() - make_interval(hours => ${FRESH_HOURS}) fresh from private.legis_bill where bill_id = ${id}`;
  if (row?.fresh) return json({ configured: true, congress_key: !!CKEY, bill: row.data }, origin);
  const data = await build(id).catch((e) => { console.error("legis-bill", String(e)); return null; });
  return json({ configured: true, congress_key: !!CKEY, bill: data || row?.data || null, stale: !data && !!row }, origin);
});

// mylocalcircle.us: facts about one bill for the Politics panel: sponsors (with party), recorded votes, subjects,
// and for federal bills the Congressional Research Service summary and Congressional Budget Office cost estimates.
//
// LegiScan (LEGISCAN_KEY, CC BY 4.0): getBill + up to 2 getRollCall per bill, cached 3 days in private.legis_bill and
// counted against the same monthly cap as legis-new (private.take_legis_request).
// Congress.gov (CONGRESS_KEY, public domain): ids like "cg:119/hr/2001" are answered from Congress.gov alone.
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

const cg = (p: string) => fetch(`https://api.congress.gov/v3/${p}${p.includes("?") ? "&" : "?"}format=json&api_key=${encodeURIComponent(CKEY)}`, { signal: AbortSignal.timeout(15000) })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);

// deno-lint-ignore no-explicit-any
async function congressFacts(b: any) {
  if (!CKEY || b.state !== "US") return null;
  const m = String(b.bill_number || "").toUpperCase().match(/^(HB|SB|HR|SR|HJR|SJR|HCR|SCR)(\d+)$/);
  const yr = Number(String(b.session?.year_start || "").slice(0, 4)) || new Date().getFullYear();
  if (!m) return null;
  const cong = Math.floor((yr - 1789) / 2) + 1, path = `bill/${cong}/${CG_TYPE[m[1]]}/${m[2]}`;
  const [bill, sums] = await Promise.all([cg(path), cg(path + "/summaries")]);
  // deno-lint-ignore no-explicit-any
  const s = ((sums?.summaries || []) as any[]).sort((a, c) => String(c.updateDate || c.actionDate || "").localeCompare(String(a.updateDate || a.actionDate || "")))[0];
  // deno-lint-ignore no-explicit-any
  const cbo = ((bill?.bill?.cboCostEstimates || []) as any[]).slice(0, 3).map((c) => ({ title: String(c.title || "").slice(0, 200), date: c.pubDate || null,
    note: strip(String(c.description || "")).slice(0, 400), url: safeUrl(c.url) }));
  return {
    summary: s ? { text: strip(String(s.text || "")).slice(0, 1600), stage: String(s.actionDesc || "").slice(0, 80), date: s.actionDate || s.updateDate || null } : null,
    cbo, page: `https://www.congress.gov/bill/${ordn(cong)}-congress/${CG_PATH2[CG_TYPE[m[1]]]}/${m[2]}`,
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
    // deno-lint-ignore no-explicit-any
    subjects: ((b.subjects || []) as any[]).map((x) => String(x.subject_name || "").slice(0, 80)).filter(Boolean).slice(0, 12),
    latest: b.history && b.history.length ? { date: b.history[b.history.length - 1].date || null, text: String(b.history[b.history.length - 1].action || "").slice(0, 200) } : null,
    congress: await congressFacts(b).catch(() => null),
  };
  await sql`insert into private.legis_bill (bill_id, fetched_at, data) values (${id}, now(), ${sql.json(data)})
    on conflict (bill_id) do update set fetched_at = now(), data = excluded.data`;
  return data;
}

const CG_PATH2: Record<string, string> = { hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution", hjres: "house-joint-resolution",
  sjres: "senate-joint-resolution", hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution" };
const CG_LABEL2: Record<string, string> = { hr: "H.R.", s: "S.", hres: "H.Res.", sres: "S.Res.", hjres: "H.J.Res.", sjres: "S.J.Res.", hconres: "H.Con.Res.", sconres: "S.Con.Res." };
function ordn(n: number) { return n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"); }

async function buildCg(key: string) {
  const [congress, type, number] = key.split("/"), base = `bill/${congress}/${type}/${number}`;
  const [bj, cj, sj, aj, tj] = await Promise.all([cg(base), cg(base + "/cosponsors?limit=250"), cg(base + "/summaries"), cg(base + "/actions?limit=250"), cg(base + "/subjects?limit=60")]);
  const b = bj?.bill; if (!b) return null;
  // deno-lint-ignore no-explicit-any
  const lead = ((b.sponsors || []) as any[]).map((p) => ({ name: String(p.fullName || p.name || "").replace(/^(Rep\.|Sen\.)\s*/, "").replace(/\s*\[[^\]]*\]$/, "").slice(0, 80), party: String(p.party || "").slice(0, 3), role: "Sponsor", district: [p.state, p.district].filter(Boolean).join("-") }));
  // deno-lint-ignore no-explicit-any
  const co = ((cj?.cosponsors || []) as any[]).map((p) => ({ name: String(p.fullName || "").replace(/^(Rep\.|Sen\.)\s*/, "").replace(/\s*\[[^\]]*\]$/, "").slice(0, 80), party: String(p.party || "").slice(0, 3), role: "Cosponsor", district: [p.state, p.district].filter(Boolean).join("-") }));
  const sponsors = lead.concat(co), parties: Record<string, number> = {};
  sponsors.forEach((p) => { if (p.party) parties[p.party] = (parties[p.party] || 0) + 1; });
  // recorded votes from the actions; House votes get totals and the party split from the House roll-call endpoint
  // deno-lint-ignore no-explicit-any
  const rv: any[] = [];
  // deno-lint-ignore no-explicit-any
  for (const a of (aj?.actions || []) as any[]) for (const v of a.recordedVotes || []) rv.push({ ...v, text: a.text });
  rv.sort((a, c) => String(c.date || "").localeCompare(String(a.date || "")));
  const seenRoll = new Set<string>(), votes = [];
  for (const v of rv) {
    const k = `${v.chamber}|${v.rollNumber}|${v.sessionNumber}`; if (seenRoll.has(k)) continue; seenRoll.add(k);
    if (votes.length >= 2) break;
    const out: Record<string, unknown> = { date: v.date || null, chamber: v.chamber || "", desc: String(v.text || "").slice(0, 160), yea: null, nay: null, nv: null, passed: /passed|agreed to/i.test(String(v.text || "")), link: safeUrl(v.url) };
    if (/house/i.test(String(v.chamber)) && v.rollNumber && v.sessionNumber) {
      const hv = await cg(`house-vote/${v.congress || congress}/${v.sessionNumber}/${v.rollNumber}`);
      const h = hv?.houseRollCallVote || hv?.houseVote || null;
      // deno-lint-ignore no-explicit-any
      const pt = ((h?.votePartyTotal || []) as any[]).map((t) => ({ party: String(t.voteParty || t.party?.type || t.party?.name || "").slice(0, 12), yea: t.yeaTotal ?? null, nay: t.nayTotal ?? null, nv: (t.notVotingTotal ?? 0) + (t.presentTotal ?? 0) }));
      if (pt.length) {
        out.parties = pt;
        out.yea = pt.reduce((x, t) => x + (Number(t.yea) || 0), 0); out.nay = pt.reduce((x, t) => x + (Number(t.nay) || 0), 0); out.nv = pt.reduce((x, t) => x + (Number(t.nv) || 0), 0);
      }
      if (h?.result) out.passed = /passed|agreed/i.test(String(h.result));
    }
    votes.push(out);
  }
  // deno-lint-ignore no-explicit-any
  const s = ((sj?.summaries || []) as any[]).sort((a, c) => String(c.updateDate || c.actionDate || "").localeCompare(String(a.updateDate || a.actionDate || "")))[0];
  // deno-lint-ignore no-explicit-any
  const cbo = ((b.cboCostEstimates || []) as any[]).slice(0, 3).map((c) => ({ title: String(c.title || "").slice(0, 200), date: c.pubDate || null, note: strip(String(c.description || "")).slice(0, 400), url: safeUrl(c.url) }));
  const page = `https://www.congress.gov/bill/${ordn(Number(congress))}-congress/${CG_PATH2[type]}/${number}`;
  const data = {
    id: "cg:" + key, state: "US", number: `${CG_LABEL2[type] || type.toUpperCase()} ${number}`, title: String(b.title || "").slice(0, 300), description: "",
    status_date: b.latestAction?.actionDate || null, url: page, official: page, sponsors: sponsors.slice(0, 12), sponsor_count: sponsors.length, parties, votes,
    congress: { summary: s ? { text: strip(String(s.text || "")).slice(0, 1600), stage: String(s.actionDesc || "").slice(0, 80), date: s.actionDate || s.updateDate || null } : null, cbo, page },
    source: "congress.gov",
    policy_area: String(b.policyArea?.name || tj?.subjects?.policyArea?.name || "").slice(0, 80) || null,
    // deno-lint-ignore no-explicit-any
    subjects: ((tj?.subjects?.legislativeSubjects || []) as any[]).map((x) => String(x.name || "").slice(0, 80)).filter(Boolean).slice(0, 12),
    latest: b.latestAction ? { date: b.latestAction.actionDate || null, text: String(b.latestAction.text || "").slice(0, 200) } : null,
  };
  await sql`insert into private.legis_bill_cg (bill_key, fetched_at, data) values (${key}, now(), ${sql.json(data)})
    on conflict (bill_key) do update set fetched_at = now(), data = excluded.data`;
  return data;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const raw = new URL(req.url).searchParams.get("id") || "";
  if (raw.startsWith("cg:")) {
    const key = raw.slice(3).toLowerCase();
    if (!CKEY) return json({ configured: false }, origin);
    if (!/^\d{2,3}\/(hr|s|hres|sres|hjres|sjres|hconres|sconres)\/\d{1,5}$/.test(key)) return json({ error: "id" }, origin, 400);
    const [row] = await sql`select data, fetched_at > now() - make_interval(hours => ${FRESH_HOURS}) fresh from private.legis_bill_cg where bill_key = ${key}`;
    if (row?.fresh && row.data && "subjects" in row.data) return json({ configured: true, congress_key: true, bill: row.data }, origin);
    const data = await buildCg(key).catch((e) => { console.error("legis-bill cg", String(e)); return null; });
    return json({ configured: true, congress_key: true, bill: data || row?.data || null, stale: !data && !!row }, origin);
  }
  if (!LKEY) return json({ configured: false }, origin);
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return json({ error: "id" }, origin, 400);
  const [row] = await sql`select data, fetched_at > now() - make_interval(hours => ${FRESH_HOURS}) fresh from private.legis_bill where bill_id = ${id}`;
  if (row?.fresh && row.data && "subjects" in row.data) return json({ configured: true, congress_key: !!CKEY, bill: row.data }, origin);
  const data = await build(id).catch((e) => { console.error("legis-bill", String(e)); return null; });
  return json({ configured: true, congress_key: !!CKEY, bill: data || row?.data || null, stale: !data && !!row }, origin);
});


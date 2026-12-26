// mylocalcircle.us: "This year's health breakthroughs" for the Health videos & charts panel.
// Sources (U.S. government, free to reuse):
//  - FDA "Novel Drug Approvals" for the current year (the FDA's own table: drug, active ingredient, date, approved use)
// (NIH Research Matters was tried too, but nih.gov refuses requests from cloud servers, so it's left out.)
// Kept in memory for 12 hours per function instance. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us", "https://localconnect.site"]);
const UA = { "User-Agent": "mylocalcircle.us health panel (https://mylocalcircle.us/privacy)" };
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", reg: "\u00ae", trade: "\u2122", eacute: "\u00e9", ouml: "\u00f6", uuml: "\u00fc" };
const dec = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const text = (h: string) => dec(String(h || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<sup[\s\S]*?<\/sup>/gi, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

let memo: { at: number; year: number; body: unknown } | null = null;

async function fdaApprovals(year: number) {
  const r = await fetch("https://www.fda.gov/drugs/novel-drug-approvals-fda/novel-drug-approvals-" + year, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("fda " + r.status);
  const html = await r.text();
  const table = (html.match(/<table[\s\S]*?<\/table>/i) || [""])[0];
  return (table.match(/<tr[\s\S]*?<\/tr>/gi) || []).map((tr) => (tr.match(/<td[\s\S]*?<\/td>/gi) || []).map(text)).filter((c) => c.length >= 5 && /^\d+\.?$/.test(c[0].trim()))
    .map((c) => ({ n: parseInt(c[0], 10), name: c[1], ingredient: c[2], date: c[3], use: c[4].replace(/\s*Drug Trials Snapshot\s*$/i, "").replace(/\s*Press Release\s*$/i, "") }))
    .sort((a, b) => b.n - a.n);
}
Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  const year = new Date().getUTCFullYear();
  if (!memo || memo.year !== year || Date.now() - memo.at > 12 * 3600e3) {
    const drugs = await fdaApprovals(year).catch((e) => (console.error(String(e)), []));
    const body = { year, drugs, fdaUrl: "https://www.fda.gov/drugs/novel-drug-approvals-fda/novel-drug-approvals-" + year };
    if (drugs.length || !memo) memo = { at: Date.now(), year, body };
  }
  return new Response(JSON.stringify(memo.body), { headers: { ...h, "Cache-Control": "public, max-age=3600" } });
});

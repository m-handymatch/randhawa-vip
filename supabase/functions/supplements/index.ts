// mylocalcircle.us: "Supplements, the facts" panel.
// Sources (both U.S. government, free to reuse):
//  - NIH Office of Dietary Supplements consumer fact sheets, through ODS's official API (ods.od.nih.gov/api):
//    what it does, how much adults need, food sources, whether it can be harmful, medicine interactions.
//  - FDA recalls (official RSS feed), keeping only dietary-supplement recalls and warnings from the last 4 months.
// Each fact sheet is parsed once a day per function instance. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us", "https://localconnect.site"]);
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}

// ODS fact sheet names (the API's resourcename); ones the API doesn't know are dropped at run time
const NAMES = ["VitaminD", "VitaminB12", "Calcium", "Iron", "Magnesium", "Omega3FattyAcids", "Zinc", "VitaminC", "Folate", "VitaminA",
  "VitaminE", "VitaminK", "Potassium", "Probiotics", "VitaminB6", "Iodine", "Selenium", "Niacin", "Riboflavin", "Thiamin", "Biotin",
  "Choline", "Chromium", "Copper", "Manganese", "Molybdenum", "PantothenicAcid", "Phosphorus", "Ashwagandha", "MVMS", "Fluoride",
  "WeightLoss", "ExerciseAndAthleticPerformance", "Carnitine", "Boron"];

const UA = { "User-Agent": "mylocalcircle.us supplements panel (https://mylocalcircle.us/privacy)" };
const memo: Record<string, { at: number; v: Sheet | null }> = {};
let fdaMemo: { at: number; v: unknown[] } | null = null;
type Sheet = { name: string; title: string; url: string; reviewed: string | null; what: string; amounts: string[][]; amountNote: string;
  foods: string; harmful: string; interacts: string; kinds: string };

const ENT: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c",
  ndash: "\u2013", mdash: "\u2014", micro: "\u00b5", mu: "\u00b5", deg: "\u00b0", frac12: "\u00bd", frac14: "\u00bc", hellip: "\u2026", reg: "\u00ae", trade: "\u2122",
  eacute: "\u00e9", times: "\u00d7", le: "\u2264", ge: "\u2265", middot: "\u00b7", bull: "\u2022", shy: "" };
function unesc(s: string) {
  for (let i = 0; i < 2; i++) s = s.replace(/&amp;/g, "&");          // the API's content is escaped twice
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+\d*);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}
function text(html: string) {
  return unesc(html.replace(/<sup[\s\S]*?<\/sup>/gi, "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\[\d+(?:[-,]\d+)*\]/g, "").replace(/\s+/g, " ").trim();
}
function firstSentences(t: string, n = 2, max = 320) {
  const parts = t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t];
  let out = parts.slice(0, n).join("").trim();
  if (out.length > max) out = out.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return out;
}

async function sheet(name: string): Promise<Sheet | null> {
  const hit = memo[name]; if (hit && Date.now() - hit.at < 24 * 3600e3) return hit.v;
  const r = await fetch("https://ods.od.nih.gov/api/?resourcename=" + encodeURIComponent(name) + "&readinglevel=Consumer&outputformat=XML", { headers: UA, signal: AbortSignal.timeout(10000) });
  if (!r.ok) { memo[name] = { at: Date.now(), v: null }; return null; }
  const x = await r.text();
  const tag = (t: string) => ((x.match(new RegExp("<" + t + ">([\\s\\S]*?)</" + t + ">")) || [])[1] || "").trim();
  const title = text(tag("Title")), url = tag("URL"), reviewed = tag("Reviewed") || null, html = unesc(tag("Content"));
  if (!title || !html) { memo[name] = { at: Date.now(), v: null }; return null; }
  // sections start at headings; the headings are questions ("What is …?", "How much … do I need?")
  const secs: { q: string; body: string }[] = [];
  html.split(/<h[23][^>]*>/i).slice(1).forEach((chunk) => {
    const q = text(chunk.split(/<\/h[23]>/i)[0] || ""); const body = chunk.split(/<\/h[23]>/i).slice(1).join(" ");
    if (q) secs.push({ q, body });
  });
  const find = (re: RegExp) => secs.find((s) => re.test(s.q));
  const para = (s?: { body: string }) => s ? firstSentences(text((s.body.match(/<p[\s\S]*?<\/p>/i) || [s.body])[0])) : "";
  const howMuch = find(/how much/i);
  let amounts: string[][] = [], amountNote = "";
  if (howMuch) {
    const rows = (howMuch.body.match(/<tr[\s\S]*?<\/tr>/gi) || []).map((tr) => (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(text)).filter((c) => c.length >= 2 && c[0]);
    const adult = rows.filter((c) => /adult|19|men|women|pregnan|breastfeed|51|71/i.test(c[0]));
    amounts = (adult.length ? adult : rows.slice(1)).slice(0, 6).map((c) => [c[0], c[1]]);
    amountNote = para(howMuch);
  }
  const v: Sheet = {
    name, title, url, reviewed, what: para(find(/^what (is|are)\b/i) || secs[0]), amounts, amountNote,
    foods: para(find(/foods? provide|food sources|what foods/i)), kinds: para(find(/kinds of .*supplements|supplements are available/i)),
    harmful: para(find(/harmful|safe|side effects|risks/i)), interacts: para(find(/interact/i)),
  };
  memo[name] = { at: Date.now(), v };
  return v;
}

async function fdaAlerts() {
  if (fdaMemo && Date.now() - fdaMemo.at < 3 * 3600e3) return fdaMemo.v;
  const r = await fetch("https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/recalls/rss.xml", { headers: UA, signal: AbortSignal.timeout(10000) }).catch(() => null);
  const out: { title: string; link: string | null; at: string | null }[] = [];
  if (r && r.ok) {
    const x = await r.text(), now = Date.now();
    x.split("<item>").slice(1).forEach((e) => {
      const g = (t: string) => unesc(((e.match(new RegExp("<" + t + ">([\\s\\S]*?)</" + t + ">")) || [])[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "")).trim();
      const title = text(g("title")), desc = text(g("description")), link = g("link"), at = Date.parse(g("pubDate"));
      if (/dietary supplement|supplement/i.test(title + " " + desc) && (!isFinite(at) || now - at < 120 * 864e5))
        out.push({ title, link: /^https:\/\/www\.fda\.gov\//.test(link) ? link : null, at: isFinite(at) ? new Date(at).toISOString() : null });
    });
  }
  fdaMemo = { at: Date.now(), v: out.slice(0, 8) };
  return fdaMemo.v;
}

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  const u = new URL(req.url);
  if (u.searchParams.has("fdacheck")) {
    const r = await fetch("https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/recalls/rss.xml", { headers: UA, signal: AbortSignal.timeout(10000) }).catch((e) => ({ ok: false, status: String(e) } as unknown as Response));
    const t = r.ok ? await r.text() : "";
    const titles = t.split("<item>").slice(1, 40).map((e) => text(((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "")));
    return new Response(JSON.stringify({ status: r.status, items: titles.length, supp: titles.filter((x) => /supplement/i.test(x)), sample: titles.slice(0, 5) }), { headers: h });
  }
  if (u.searchParams.has("probe")) {
    const r = await Promise.all(NAMES.map(async (n) => { const s = await sheet(n).catch(() => null); return { n, ok: !!s, title: s?.title || null, amounts: s?.amounts.length || 0, harmful: !!s?.harmful, interacts: !!s?.interacts }; }));
    return new Response(JSON.stringify(r), { headers: { ...h, "Cache-Control": "no-store" } });
  }
  if (u.searchParams.get("one")) {
    const s = await sheet(u.searchParams.get("one")!).catch(() => null);
    return new Response(JSON.stringify({ sheet: s }), { headers: { ...h, "Cache-Control": "public, max-age=3600" } });
  }
  // the panel: 8 random fact sheets, plus FDA supplement alerts
  const pick = NAMES.slice().sort(() => Math.random() - 0.5).slice(0, 10);
  const [sheets, fda] = await Promise.all([Promise.all(pick.map((n) => sheet(n).catch(() => null))), fdaAlerts().catch(() => [])]);
  return new Response(JSON.stringify({ sheets: sheets.filter(Boolean).slice(0, 8), fda, names: NAMES.length, source: "NIH Office of Dietary Supplements; U.S. FDA" }),
    { headers: { ...h, "Cache-Control": "no-store" } });
});

// mylocalcircle.us recipe box: fills private.recipe_pool from sources that are free to use.
//   ?books=N  public-domain recipes (books.json: based.cooking, Public Domain Recipes, and cookbooks of 1911-1925 from Project Gutenberg), 300 at a time
//   ?wiki=1   the Wikibooks Cookbook (CC BY-SA 4.0) through its official API, one page after another; works through private.recipe_queue and re-reads the title list monthly
// Finite work, run by the scheduler; one run at a time. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { text, sentences } from "./parse.mjs";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });
const UA = { "User-Agent": "mylocalcircle.us recipe box (https://mylocalcircle.us/privacy)" };
const API = "https://en.wikibooks.org/w/api.php?format=json&maxlag=5&";
const J = (b: unknown) => new Response(JSON.stringify(b), { headers: { "Content-Type": "application/json" } });
const clean = (s: string) => text(s).replace(/(\d)\s*\+\s*(?=\d+\s*⁄)/g, "$1 ").replace(/1\s*⁄\s*2(?!\d)/g, "½").replace(/1\s*⁄\s*4(?!\d)/g, "¼").replace(/3\s*⁄\s*4(?!\d)/g, "¾").replace(/1\s*⁄\s*3(?!\d)/g, "⅓").replace(/2\s*⁄\s*3(?!\d)/g, "⅔").replace(/1\s*⁄\s*8(?!\d)/g, "⅛").replace(/(\d)\s+([½¼¾⅓⅔⅛])/g, "$1$2").trim();

function part(html: string, re: RegExp): string {
  const hs = [...html.matchAll(/<h([2-4])[^>]*>([\s\S]*?)<\/h\1>/g)], i = hs.findIndex((h) => re.test(clean(h[2])));
  if (i < 0) return "";
  const next = hs.slice(i + 1).find((h) => h[1] <= hs[i][1]);
  return html.slice(hs[i].index! + hs[i][0].length, next ? next.index : undefined).replace(/<span class="mw-editsection"[\s\S]*?<\/span>\s*<\/span>/g, "").replace(/<(style|script|figure)[\s\S]*?<\/\1>/g, "");
}
const lis = (p: string) => [...p.matchAll(/<li\b[^>]*>([\s\S]*?)(?=<li\b|<\/li>|<\/[ou]l>|<[ou]l\b)/g)].map((m) => clean(m[1])).filter((s) => s.length > 1 && s.length < 700);
function table(p: string): string[] {
  const out: string[] = [];
  for (const t of p.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)) for (const r of t[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const c = [...r[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((x) => clean(x[1])).filter((x) => x && !/%$/.test(x) && !/^(n\/?a|-|–|—)$/i.test(x));
    if (c.length < 1 || /^(total|formula|ingredients?)\b/i.test(c[0]) || c[0].length > 160) continue;
    out.push(/^[\d½¼¾⅓⅔⅛]/.test(c[0]) ? c.join(" ") : c[0] + (c.length > 1 ? ": " + c[1] + (c.length > 2 ? " (" + c.slice(2, 4).join(", ") + ")" : "") : ""));
  }
  return out;
}
async function page(title: string) {
  const r = await fetch(API + "action=parse&prop=text%7Ccategories&disablelimitreport=1&redirects=1&page=" + encodeURIComponent(title), { headers: UA, signal: AbortSignal.timeout(12000) });
  if (r.status === 429 || r.status >= 500) throw new Error("busy " + r.status);
  const j = await r.json(); if (j.error?.code === "maxlag") throw new Error("busy lag"); if (!j.parse) return null;
  const html: string = j.parse.text["*"], name = String(j.parse.title), cats = ((j.parse.categories || []) as { "*": string }[]).map((c) => c["*"].replace(/_/g, " "));
  if (!name.startsWith("Cookbook:") || cats.some((c) => /cannabis|incomplete recipes|disambiguation|stubs?$/i.test(c)) || /cannabis|marijuana|hashish|weed butter/i.test(name + " " + html.replace(/<[^>]+>/g, " "))) return null;
  const pi = part(html, /^ingredients?/i), ps = part(html, /^(procedures?|directions?|methods?|preparations?|instructions?|steps|cooking|assembly)\b/i);
  const ingredients = [...table(pi), ...lis(pi.replace(/<table[\s\S]*?<\/table>/g, ""))].filter((s) => s.length < 260);
  let steps = lis(ps); if (!steps.length) steps = [...ps.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].flatMap((m) => sentences(clean(m[1]))).filter((s: string) => s.length > 8);
  if (ingredients.length < 3 || !steps.length || steps.join(" ").length < 30) return null;
  const box = (k: RegExp) => { for (const m of html.matchAll(/<th[^>]*infobox-label[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) if (k.test(clean(m[1]))) return clean(m[2]).slice(0, 80); return ""; };
  const sv = box(/^(servings|yield)/i), tm = box(/^time/i);
  return { page: name, source: "wikibooks", title: name.replace(/^Cookbook:/, ""), ingredients: ingredients.slice(0, 40), steps: steps.slice(0, 30),
    ...(sv || tm ? { serves: [sv && (/^\d/.test(sv) && !/[a-z]/i.test(sv) ? "Serves " + sv : sv), tm].filter(Boolean).join(" · ") } : {}),
    tags: cats.filter((c) => /recipes?( |$)/i.test(c) && !/^recipes( |$)(with|without|$)|metric|navigation|using/i.test(c)).map((c) => c.replace(/^recipes for /i, "").replace(/ recipes$/i, "")).slice(0, 8),
    url: "https://en.wikibooks.org/wiki/" + encodeURIComponent(name.replace(/ /g, "_")), credit: "Wikibooks Cookbook contributors", license: "CC BY-SA 4.0", license_url: "https://creativecommons.org/licenses/by-sa/4.0/" };
}
async function titles() {
  let cont = "", n = 0;
  for (let i = 0; i < 20; i++) {
    const j = await fetch(API + "action=query&list=categorymembers&cmtitle=Category:Recipes&cmnamespace=102&cmlimit=500" + (cont ? "&cmcontinue=" + encodeURIComponent(cont) : ""), { headers: UA, signal: AbortSignal.timeout(15000) }).then((r) => r.json());
    const L = ((j?.query?.categorymembers || []) as { title: string }[]).map((m) => m.title).filter((t) => t.startsWith("Cookbook:"));
    if (L.length) await sql`insert into private.recipe_queue (page) select unnest(${L}::text[]) on conflict do nothing`;
    n += L.length; cont = j?.continue?.cmcontinue || ""; if (!cont) break;
  }
  return n;
}
Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams, t0 = Date.now();
  if (q.has("books")) {
    const B = await fetch("https://raw.githubusercontent.com/m-handymatch/randhawa-vip/m-site/supabase/functions/recipe-import/books.json", { signal: AbortSignal.timeout(20000) }).then((r) => r.json()) as { page: string; data: Record<string, unknown> }[], at = Math.max(0, Number(q.get("books")) || 0) * 300, P = B.slice(at, at + 300);
    if (!P.length) return J({ done: true, total: B.length });
    const have = await sql`select count(*)::int c from private.recipe_pool where page = any(${P.map((x) => x.page)}::text[])`;
    if (have[0].c < P.length || q.has("again")) await sql`insert into private.recipe_pool (page, data) select x->>'page', x from jsonb_array_elements(${sql.json(P.map((x) => x.data) as never)}) x on conflict (page) do update set data = excluded.data`;
    return J({ from: at, n: P.length, total: B.length });
  }
  if (!q.has("wiki")) return J({ ok: true });
  // one run at a time
  const lock = await sql`update private.recipe_state set busy_until = now() + interval '55 seconds' where id = 1 and busy_until < now() returning listed_at`;
  if (!lock.length) return J({ busy: true });
  let ok = 0, skip = 0, err = "";
  try {
    if (!lock[0].listed_at || Date.now() - new Date(lock[0].listed_at).getTime() > 30 * 864e5) { const n = await titles(); if (n > 3000) await sql`update private.recipe_state set listed_at = now() where id = 1`; }
    const L = await sql`select page from private.recipe_queue where state = 'new' and tries < 3 order by tries, page limit 90`;
    for (const { page: t } of L) {
      if (Date.now() - t0 > 45000) break;
      try {
        const r = await page(t);
        if (r) { await sql`insert into private.recipe_pool (page, data) values (${t}, ${sql.json({ ...r, page: t } as never)}) on conflict (page) do update set data = excluded.data`; ok++; } else skip++;
        await sql`update private.recipe_queue set state = ${r ? "ok" : "skip"}, at = now() where page = ${t}`;
      } catch (e) { err = String(e).slice(0, 160); await sql`update private.recipe_queue set tries = tries + 1, at = now() where page = ${t}`; if (/busy/.test(err)) break; }
    }
  } catch (e) { err = String(e).slice(0, 200); } finally { await sql`update private.recipe_state set busy_until = now(), note = ${JSON.stringify({ ok, skip, err, s: Math.round((Date.now() - t0) / 1000) })} where id = 1`; }
  return J({ ok, skip, err });
});
